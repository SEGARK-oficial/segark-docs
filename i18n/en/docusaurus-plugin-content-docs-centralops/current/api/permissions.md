---
sidebar_position: 3
title: Permissions and scope
description: What your token can do, how to restrict it by scope, and why an empty response doesn't always mean there is no data.
---

# Permissions and scope

What a token can do comes from three things, applied in this order:

1. **The role** of whoever issued the token. It sets the ceiling.
2. **The token's scopes**. They cut below the ceiling, never above it.
3. **The organization scope** of the owner. It defines which tenants they see data from.

Getting any of the three wrong produces a different error, and the difference matters when debugging. Insufficient role and scope give `403`. A wrong organization scope usually gives `403` too, but on some reads it gives **`200` with an empty list**, which is much more misleading.

## The four roles {#os-quatro-papéis}

You cannot create a custom role. These are the four, fixed in the code. Fine granularity comes from the token's scopes, explained below.

| Role | Idea | Permissions |
|-------|-------|------------|
| `viewer` | Read-only | 7 |
| `operator` | Runs day-to-day operations, doesn't change rules | 14 |
| `engineer` | Works on normalization and detection | 20 |
| `admin` | Everything, including users and credentials | 24 |

## The complete matrix {#a-matriz-completa}

This table is generated from the code, not written by hand.

| Permission | Viewer | Operator | Engineer | Admin | What it allows |
|---|:--:|:--:|:--:|:--:|---|
| `integration.read` | yes | yes | yes | yes | View integrations and the collection state |
| `integration.pause` | no | yes | yes | yes | Exists in the enum, but **no endpoint uses it**. Turning collection on and off is done by the integration's `PUT`, which requires `integration.write`. |
| `integration.reset` | no | yes | yes | yes | Reset the collection cursor |
| `integration.write` | no | no | no | yes | Create, edit, and delete an integration, including its credential |
| `mapping.read` | yes | yes | yes | yes | View mappings and versions |
| `mapping.write` | no | no | yes | yes | Edit a mapping and publish a version |
| `mapping.rollback` | no | no | yes | yes | Go back to a previous version |
| `quarantine.read` | yes | yes | yes | yes | View events that normalization rejected |
| `quarantine.discard` | no | yes | yes | yes | Discard and reprocess quarantine |
| `drift.read` | yes | yes | yes | yes | View new fields detected |
| `drift.ignore` | no | yes | yes | yes | Mark a field as ignored |
| `drift.mark_mapped` | no | no | yes | yes | Mark a field as already mapped |
| `drift.delete` | no | no | yes | yes | Delete a detected-field entry |
| `destination.read` | yes | yes | yes | yes | View destinations, health, and DLQ count |
| `route.read` | yes | yes | yes | yes | View routing rules |
| `audit.read` | yes | yes | yes | yes | Covers **one** endpoint: the audit of a mapping. The platform trail requires `user.manage`. |
| `query.run` | no | yes | yes | yes | Run a live query on the customer's source |
| `query.save` | no | no | yes | yes | Save a query and a schedule |
| `correlation.preview` | no | no | yes | yes | No Core endpoint consumes it. Correlation rules are Enterprise. |
| `mcp.use` | no | yes | yes | yes | Authenticate to the [MCP server](mcp.md) (`/api/mcp`) with your own key. It does not allow any action: each tool requires the permission of the REST route it calls. |
| `internal.tenant.read` | no | yes | yes | yes | Tenant resolution between services |
| `user.manage` | no | no | no | yes | Create, edit, and remove users |
| `org.manage` | no | no | no | yes | Delete an organization's DATA. Creating, editing, and deleting the organization itself require `user.manage`, and creating or deleting also require global scope. |
| `secret.read` | no | no | no | yes | Read a credential reference stored in the vault |

:::caution[Three permissions cost money or touch customer data]
`query.run` runs a query on the vendor's source, which can generate cost and load on the customer's environment. `correlation.preview` reads real event samples. `secret.read` reaches a credential reference.

Don't put any of the three on an automation token that doesn't need them, even if the owner's role has them.
:::

Writing destinations and writing routes still require `user.manage`, with no permission of their own. Only the **read** of these two areas was split into `destination.read` and `route.read`, precisely so that a monitor doesn't need a token capable of administering accounts.

## Restrict the token by scope {#restringir-o-token-por-scope}

By default, a token inherits **all** the permissions of the owner's role. If an admin creates a token without thinking, that token can delete a user.

To restrict it, send `scopes` at creation:

```bash
curl -X POST https://centralops.example.com/api/v1/tokens \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "monitor-somente-leitura",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["destination.read", "route.read", "integration.read"]
  }'
```

The effective permission is the **intersection** of the token's scopes and the permissions of the owner's role:

```
efetiva = scopes do token ∩ permissões do papel
```

Two practical consequences:

- Requesting a scope the role doesn't have **grants nothing** at the time of use. A viewer with a token `scopes: ["user.manage"]` still lacks `user.manage` on every request.
- If the owner is demoted later, the token shrinks along with them, immediately. There is no permission frozen at the time of issuance.

:::danger[Scope restriction does not contain whoever holds the token]
Issuing a token only requires being authenticated, with no specific permission. A token restricted to `["mapping.read"]` can call `POST /api/v1/tokens` and create **another** token, with no scope at all, which comes out with the owner's entire role.

In other words, scope restriction protects against accidental use and against a leak the attacker doesn't notice. It is **not** a containment boundary: whoever holds the restricted token can get an unrestricted token in one call.

If you need real containment, it is the owner's role that needs to be small. Use a service account with the minimum role instead of restricting an admin token by scope.
:::

:::caution[The intersection has one known exception: `secret.read`]
The visibility of credential fields in integration reads is decided by looking directly at the owner's role, without going through the scope calculation.

In practice, an admin's token restricted to `["integration.read"]` still sees the fields protected by `secret.read` in those responses. The restriction doesn't apply there.
:::

To see the list of valid scopes:

```bash
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/scopes
```

:::danger[An empty scopes list is not "no permissions", it is "all"]
The backend treats `scopes: []` the same as not sending the field. In both cases the token comes out with the entire role.

If the intent was a token with no power at all, `[]` does the exact opposite, silently. Either list at least one scope, or don't use the field and assume the token inherits everything.
:::

## Organization scope {#escopo-de-organização}

Besides "what it can do", there is "over which organizations". Two properties of the owner decide:

| Role | Sees all organizations when |
|-------|--------------------------------------|
| `admin` | `is_global = true` **or** empty `organization_id` |
| `viewer`, `operator`, `engineer` | only with `is_global = true` |

An admin with a defined organization and `is_global = false` is an **organization admin**: they administer their own organization, not the platform.

A viewer, operator, or engineer with `is_global = true` is the analyst who monitors all customers with their own role's permissions, without administrative power.

:::caution[Seeing child organizations is an Enterprise feature]
In the Community edition, whoever doesn't have global scope sees **only their own organization**, and none of the children. Subtree visibility, which is the MSP and reseller use case, depends on a resolver that the Enterprise package registers.

The degradation produces no error: the same automation running against a Community instance simply returns fewer rows. It under-exposes instead of leaking, which is the safe side, but nothing warns you that data was missing.
:::

### The empty response that looks like "there is no data" {#a-resposta-vazia-que-parece-não-tem-dado}

This is the pitfall that costs the most time, and it produces no error at all.

When a global-scope token calls a tenant-data endpoint **without naming the organization**, the system doesn't aggregate all the tenants. It resolves to the owner's own organization. For a platform admin that organization is empty, and the response comes back `200` with an empty result.

(Global scope and empty organization are not the same thing: a user with `is_global = true` can have a defined organization, and then the response comes from that organization, not from all of them.)

You read "0 results" and conclude there is no data. In fact, the question didn't name the customer.

```bash
# Token global, sem dizer a organização: volta vazio
curl -H "Authorization: Bearer $TOKEN" \
     "https://centralops.example.com/api/mappings/samples?vendor=sophos&event_type=detections"

# Mesma pergunta, nomeando o tenant: volta o dado
curl -H "Authorization: Bearer $TOKEN" \
     "https://centralops.example.com/api/mappings/samples?vendor=sophos&event_type=detections&org_id=7"
```

Note two details that cost one attempt each: `event_type` is required on this endpoint (without it the response is `422`, not an empty list), and the organization parameter here is called **`org_id`**, not `organization_id`.

The practical rule: if you use a global token and a tenant-data read came back empty, **name the organization before concluding anything**.

The names are not uniform across the API. Some endpoints use `organization_id`, others `org_id`, and the same resource may use one name in the query and another in the body. The [reference](reference.md) and the OpenAPI schema give the right name per endpoint. A wrongly named parameter is usually silently ignored.

### Crossing organizations {#cruzar-organizações}

A token scoped to one organization that tries to read another's data is blocked in the backend, and there is no path through the interface that bypasses it.

The response, however, is **not always `403`**. Several endpoints return `404` on purpose, so as not to confirm that the resource exists. When handling errors in automation, consider both.

## Discover what the token can do {#descobrir-o-que-o-token-pode}

Here comes a limitation worth knowing before wasting time: **no endpoint answers "what can this token do".** The two obvious candidates answer something else.

| Endpoint | What it actually returns |
|----------|------------------------------|
| `GET /api/auth/permissions` | The entire role × permission matrix. A reference table, the same for everyone. It doesn't look at your token. |
| `GET /api/auth/me` | The profile and permissions **of the token's owner**, by their role. It ignores the scopes of the credential you used. |

The second one is truly misleading. A token restricted to `["mapping.read"]`, issued by an admin, makes `/api/auth/me` respond with all 23 permissions. A client that configures itself by reading this response will enable functions that get `403` on first use.

Until this changes, treat the scopes you requested at creation as the source of truth, and validate with a real call to the endpoint you care about before putting the automation into production.

:::danger[Creation does not reject a scope outside the role]
`POST /api/v1/tokens` only validates that each scope exists. It does **not** check whether it fits the owner's role.

A viewer who requests `scopes: ["user.manage"]` receives `201 Created`, with the scope stored. The token doesn't gain the power (the intersection with the role still applies on every request), but nothing warns you at issuance: you find out at the `403`, in production.

Check against the matrix above before issuing.
:::

A robustness detail that also surprises: if the token's scopes field becomes corrupted in the database, the system reads it as "no restriction" and the token becomes worth the entire role. The failure **escalates** the credential instead of degrading it. It is one more reason for the owner's role to be as small as possible, instead of trusting only scope restriction.

## Choosing the right profile {#escolhendo-o-perfil-certo}

| You want | Role | Suggested scopes |
|-----------|-------|------------------|
| Monitor health, without touching anything | `viewer` | `destination.read`, `route.read`, `integration.read` |
| Monitor and unblock a stalled collector | `operator` | above, plus `integration.reset`, `integration.pause` |
| Clear quarantine on call | `operator` | `quarantine.read`, `quarantine.discard` |
| Publish a mapping via pipeline | `engineer` | `mapping.read`, `mapping.write` |
| Inventory and audit of mappings | `viewer` | `audit.read`, `integration.read`, `mapping.read` |
| Platform audit trail | `admin` | no restriction possible: requires `user.manage` |

For the monitoring case, [Recipes](recipes.md) has the complete step by step with a periodic collection example.
