---
sidebar_position: 2
title: Authentication
description: How to create a CentralOps token, use it in the header, and what happens when it expires, is revoked, or exceeds the request limit.
---

# Authentication

The API uses a token in the `Authorization` header. There is no code exchange and no refresh token: the token is the entire credential, on every request.

(There is a `POST /api/auth/login` with username and password, but it serves the console: it returns a session cookie. For automation, use a token.)

```bash
curl -H "Authorization: Bearer copsk_SEU_TOKEN_AQUI" \
     https://centralops.example.com/api/integrations/
```

The trailing slash is not decoration. Without it the server returns `307` to the slash version, and the `curl` above, without `-L`, hands you an empty body with no error at all. See [Conventions](conventions.md#barra-no-final-da-url).

The token always starts with `copsk_`. If yours does not, it is not a management token. See the comparison of the two families in the [overview](overview.md#dois-tipos-de-token-e-eles-não-se-substituem).

:::danger[Write `Bearer` with a capital B]
The scheme comparison is literal, with no case normalization. `Bearer copsk_...` works. `bearer copsk_...` does **not**: the server does not recognize it as a token, tries to authenticate by cookie, finds none, and returns `401` saying authentication is missing. The message does not mention the scheme, so it looks like an invalid token.

This really bites because several HTTP libraries normalize headers to lowercase. The header name (`authorization`) can be lowercase with no problem; what cannot be lowercase is the word `Bearer` inside the value.

To complete the trap, the ingestion endpoint accepts the scheme in any case. The two paths of the same product handle this differently, so working on one does not guarantee working on the other.
:::

## Create a token {#criar-um-token}

### In the console {#pelo-console}

1. Open your user menu and go to **API tokens**.
2. Click create and give it a name that says what it is for. "zabbix-production" helps more than "token1" on the day you need to revoke it.
3. Choose the expiration.
4. Decide whether the token inherits your permissions or is restricted to specific scopes. Read [Permissions and scope](permissions.md) before choosing, because the default is to inherit everything.
5. Copy the token.

### Through the API {#pela-api}

Creating a personal token requires no permission other than being authenticated. Any user, including a `viewer`, issues tokens for themselves without approval. Issuing a **service account** token is different: it requires `user.manage`.

```bash
curl -X POST https://centralops.example.com/api/v1/tokens \
  -H "Authorization: Bearer copsk_SEU_TOKEN_ATUAL" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "zabbix-producao",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["destination.read", "route.read", "integration.read"]
  }'
```

Accepted fields:

| Field | Required | What it does |
|-------|-------------|-----------|
| `name` | yes | Identifies the token in the listing and when revoking. Maximum of 100 characters, and **unique per owner**. |
| `expires_at` | no | Date and time at which the token stops working. Must be in the future. |
| `is_eternal` | no | `true` creates a token with no expiration. Cannot be sent together with `expires_at`. |
| `scopes` | no | Restricts the token to a subset of the owner's permissions. Without it, the token inherits everything. |

:::caution[The `service_account_id` field appears in the schema but does not work here]
`ApiTokenCreate` declares `service_account_id`, so it shows up in OpenAPI and in any client generated from it. Sending that field to `POST /api/v1/tokens` returns `400` with `api_token.service_account_id_not_allowed`.

To issue a service account token, use `POST /api/v1/service-accounts/{id}/tokens`, where the id comes from the path. There, if you send the field in the body, it is ignored in favor of the path.

And a service account token cannot create tokens through `POST /api/v1/tokens`: the response is `400` pointing to the right endpoint.
:::

:::danger[Omitting the expiration does not create a short-lived token, it creates an eternal one]
If you send only the `name`, with no `expires_at` and no `is_eternal`, the token is created **with no expiration**. This behavior exists so as not to break older clients that do not know the `is_eternal` field, and it is silent: the response warns of nothing.

Always send `expires_at`, or send `is_eternal: true` on purpose, so that the choice is on record.
:::

Sending `is_eternal: true` and `expires_at` in the same request is an error. Choose one of the two.

## The response appears only once {#a-resposta-aparece-uma-vez-só}

```json
{
  "token": "copsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "api_token": {
    "id": 12,
    "name": "zabbix-producao",
    "token_prefix": "copsk_xxxxx",
    "expires_at": "2027-01-01T00:00:00",
    "is_eternal": false
  }
}
```

The `token` field is the full value, and it **cannot be recovered later**. CentralOps stores an Argon2id hash, not the token. If you lose it, revoke it and create another.

What appears in the listings is the `token_prefix`, the first 12 characters. It lets you tell which token is which without exposing the secret.

## List, revoke, and check {#listar-revogar-e-conferir}

```bash
# Listar os seus tokens (mostra o prefixo, nunca o valor)
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens

# Revogar. Efeito imediato, sem período de carência.
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/12

# Ver a lista de scopes que existem para restringir
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/scopes
```

Revoking returns `204` with no body. From then on, any call with that token receives `401`.

:::caution[The name stays taken after revoking]
Revoking does not delete the row, it only records the revocation date. The unique-name-per-owner restriction still applies to it.

This breaks the most natural rotation, which is to create the new one with the same name and only then revoke the old one: creation fails with `400` because the name already exists. Two ways out:

- Revoke the old one first, accepting the window without a token. Even so the name stays taken, so you still need a new name.
- Better: put the date in the name, like `zabbix-2026-08`, and the rotation never runs into this.
:::

## Service accounts {#contas-de-serviço}

A personal token dies along with the account of whoever created it. If the person leaves the company and the user is deactivated, every automation that depended on that token stops working, and the reason is not obvious to whoever is on call.

For automation that needs to survive a team change, use a **service account**. It is not a person, does not sign in to the console, and exists only to carry tokens.

```bash
# Criar a conta, sempre dizendo a que organização ela pertence
curl -X POST https://centralops.example.com/api/v1/service-accounts \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name": "monitoramento-zabbix", "role": "viewer", "organization_id": 7}'

# Emitir um token para ela
curl -X POST https://centralops.example.com/api/v1/service-accounts/3/tokens \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name": "zabbix-prod", "expires_at": "2027-01-01T00:00:00Z"}'
```

:::danger[A service account without `organization_id` sees nothing]
The `organization_id` field is optional in the schema, and omitting it creates a **platform** account, with no organization.

The result is not "sees everything", it is the opposite. Authentication materializes the account with global scope turned off, and a non-administrative role with no organization resolves to an empty set of organizations. The token authenticates with `200`, and every listing comes back empty. You will look for the error in the permissions, and it is here.

Always state the organization, unless you are deliberately creating an administrative platform account.
:::

Deactivating the service account invalidates all of its tokens at once. The response becomes `401` with `Invalid or expired API token`, the same message as for a wrong token: from the response you cannot tell a deactivated account from an invalid token.

## Cookie and Bearer in the same request {#cookie-e-bearer-na-mesma-requisição}

The console authenticates by session cookie. The API authenticates by Bearer. If both arrive together, **Bearer wins**.

This matters when you test the API in a logged-in browser: you think you are testing the token, but you may be testing your admin cookie. Test from the terminal, or in an incognito window.

The Bearer flow does not return `set-cookie`. It is stateless, and each request carries the entire credential.

## Authentication errors {#erros-de-autenticação}

| Status | `detail` | What happened |
|--------|----------|-----------------|
| `401` | `Invalid or expired API token` | Wrong, revoked, or expired token. |
| `401` | `User is inactive` | The token is valid, but the owning user was deactivated. |
| `401` | `Invalid or expired API token` | The service account that owns the token was deactivated. The resolver discards the token before reaching a specific message, so the response is the same as for an invalid token. |
| `403` | varies | The token authenticated, but permission is missing or the resource belongs to another organization. See [Permissions and scope](permissions.md). |
| `429` | `Token rate limit exceeded` | Too many requests. See below. |

The `401`s on the Bearer path come back with the header `WWW-Authenticate: Bearer realm="centralops"`. The `401`s from a cookie session do not carry this header, so its presence is a useful signal of which authentication path responded.

:::caution[An invalid `copsk_` token does not fall back to the cookie]
If the header carries a token that starts with `copsk_` and it is not valid, the response is an immediate `401`. The system does not try the cookie as an alternative, on purpose: falling back to the cookie would make a broken token look like it works, and you would only find out in production, when there was no cookie at all.
:::

## Rate limit {#limite-de-requisições}

**60 requests per minute, per token.** A single sliding window, counted per token and not per user: each token has its own budget.

This number is fixed in the code. There is no environment variable that adjusts it.

When exceeded, the response is `429` with the `Retry-After` header in seconds. Respect `Retry-After` instead of retrying in a tight loop: insisting only pushes the window forward.

Sixty per minute leaves room for a monitor that polls every 5 or 10 seconds, and is tight for sweeping resources one by one. If you need the state of 40 destinations, use the endpoint that returns all of them at once instead of 40 calls: beyond the limit, each request has a real CPU cost on the server, explained in [Conventions](conventions.md#limite-de-requisições).

## Storing the token {#guardando-o-token}

The token gives the same access as the person (or service account) that issued it. Treat it like a password:

- Environment variable or secrets vault, never in code or in the repository.
- One token per consumer. Sharing one token among three systems means revoking one takes down all three.
- Short expiration and scheduled renewal instead of an eternal token.
- The smallest set of scopes that does the job. The [Permissions and scope](permissions.md) page shows how.
