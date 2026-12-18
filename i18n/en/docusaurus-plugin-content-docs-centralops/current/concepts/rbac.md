---
sidebar_position: 2
title: RBAC (Access control)
description: "The CentralOps Viewer, Operator, Engineer, and Admin roles: what each one can do, scope by organization and subtree, and MSSP assignment examples."
---

# RBAC — Role-based access control

CentralOps controls what each user can see and do through **roles**. Each user receives a role, and the role defines the set of permissions — from view-only to administering the entire platform. There are four roles, with progressive permissions: **Viewer**, **Operator**, **Engineer**, and **Admin**.

## When to use {#quando-usar}

- **Onboarding a new SOC analyst**: give a triage analyst only the Viewer role, so they can investigate alerts and events without the risk of changing rules or pausing collections.
- **On-call shift that cleans the pipeline**: an on-call technician needs to discard and reprocess quarantined events and pause an integration with a problem, but should not touch normalization rules — the Operator role covers exactly that.
- **Separation of duties for audit/compliance**: ensure that only the Admin creates destinations, configures routing, and manages users, keeping the rest of the team at the least privilege necessary and with everything recorded in history.

## Scope by organization and subtree {#escopo-por-organização-e-subárvore}

CentralOps supports multi-customer environments with organization hierarchies. Each user's data visibility and permissions are controlled by their **organization scope** and by the type of relationship (own node vs. subtree).

### Three main personas: {#três-personas-principais}

**Global Admin (platform)**
- No organization defined (`is_global=True` or empty `organization_id`)
- Sees and manages **all organizations** and all platform operations
- Can create, edit, and delete organizations
- Can create and manage other global admins
- Responsible for infrastructure, global compliance, and platform-level permissions
- Use case: infrastructure team or central administrator

**MSP/Reseller Admin (subtree)**
- Scoped to a parent organization (reseller or MSP) with subtree visibility
- Sees and manages the parent organization **and all its children** (customers, sub-resellers, etc.)
- Can create users within their subtree
- **Cannot** create or delete organizations (a platform action)
- **Cannot** grant the global admin role to anyone
- **Cannot** manage self-managed (partner-managed) integrations
- Use case: managed security service provider (MSSP) or reseller supporting multiple customers

**Organization Admin (tenant-admin)**
- Scoped to a specific organization (leaf or isolated node) — only sees that organization
- Manages users and settings **only for their own organization**
- **Cannot** create, edit, or delete organizations
- **Cannot** grant the global admin role to anyone
- **Cannot** manage self-managed (partner-managed) integrations
- Ideal for: a customer that has autonomy over their own users and policies

**SOC Analyst with Global Visibility**
- A user with the Operator or Engineer role + `is_global=True`
- Read access to **all organizations**, but no ability to create/edit
- Used for correlation, cross-tenant investigation, and centralized analysis
- Creates an audit entry if they touch sensitive data (even with read access)

### Visibility rule: {#regra-de-visibilidade}

- A user scoped to an organization **sees only that organization** (and its children, if applicable)
- Attempts to access data from other organizations are blocked with a 403 error (access denied)
- This restriction applies to all endpoints: mappings, integrations, quarantine, history, etc.
- Isolation is enforced in the backend — it cannot be bypassed through the UI

## Roles and permissions matrix {#matriz-de-papéis-e-permissões}

The table shows what each role can do. "✓" = allowed; "—" = not allowed.

| Area | Action | Viewer | Operator | Engineer | Admin |
|------|------|--------|----------|----------|-------|
| **Mappings** | View mappings | ✓ | ✓ | ✓ | ✓ |
| | Edit mappings and create versions | — | — | ✓ | ✓ |
| | Roll back to a previous version | — | — | ✓ | ✓ |
| **Integrations (collection)** | View integrations | ✓ | ✓ | ✓ | ✓ |
| | Create/edit integrations and credentials | — | — | — | ✓ |
| | Pause/resume collection | — | ✓ | ✓ | ✓ |
| **Quarantine** | View quarantined events | ✓ | ✓ | ✓ | ✓ |
| | Discard and reprocess events | — | ✓ | ✓ | ✓ |
| **New fields detected (Drift)** | View detected fields | ✓ | ✓ | ✓ | ✓ |
| | Mark a field as "ignore" | — | ✓ | ✓ | ✓ |
| | Mark a field as "already mapped" | — | — | ✓ | ✓ |
| | Delete a detected field entry | — | — | ✓ | ✓ |
| **Destinations** | View destinations | ✓ | ✓ | ✓ | ✓ |
| | Create/edit destinations | — | — | — | ✓ |
| **Routing** | View routing rules | ✓ | ✓ | ✓ | ✓ |
| | Create/edit routing rules | — | — | — | ✓ |
| **Live capture** | Start and stop a capture session | — | — | — | ✓ |
| | View the captured events | — | — | — | ✓ |
| | Export the session as CSV/NDJSON | — | — | — | ✓ |
| **History** | Query the audit history | ✓ | ✓ | ✓ | ✓ |
| **Searches and queries** | View already delivered events (no live search) | ✓ | ✓ | ✓ | ✓ |
| | Run a LIVE query/hunt on the source (query.run) | — | ✓ | ✓ | ✓ |
| | Triage detections (open/acknowledge/close) | — | ✓ | ✓ | ✓ |
| | Save queries, schedules, and correlations (query.save) | — | — | ✓ | ✓ |
| | Create/edit/delete correlation rules | — | — | ✓ | ✓ |
| **Destructive actions** | Block IP/hash (ACTION_BLOCK) | — | — | — | ✓ |
| **AI assistants (MCP)** | Connect an assistant through the MCP server with your own key (mcp.use) | — | ✓ | ✓ | ✓ |
| **Administration** | Manage users | — | — | — | ✓ |
| | Manage organizations | — | — | — | ✓* |
| | View stored credentials | — | — | — | ✓ |

*Note: creating, editing, and deleting organizations is a **platform action** that requires **Global Admin** (no organization scope). An Organization Admin can manage users within their scope, but cannot create or delete organizations.

**Note on live capture**: capture records the real content of production events, so all three capabilities are **Admin-only** — Viewer and Operator can access neither the screen nor the export. Each export is recorded in the **Audit history** (who exported, which session, and when), and the file comes out with personal data **masked by default**. See [Live capture](../operations/live-capture.md).

## What each role does {#o-que-cada-papel-faz}

### Viewer {#viewer}

**For whom**: an analyst who investigates alerts and events but does not perform actions.

**Can**:
- View the Dashboard, indicators, and alerts.
- View details of quarantined events (read-only).
- View newly detected fields (read-only).
- Query the Audit history.
- Maintain the catalog of curated queries in **Detect → Saved queries** (read-only, without triggering a live search on the source).
- View destinations, routing rules, and mappings (read-only).

**Cannot**:
- Run a LIVE query/hunt on the source (needs Operator) — this triggers collection on the customer and costs $.
- Triage detections or triage live results (needs Operator).
- Save queries, create schedules, or correlation rules (needs Engineer).
- Discard quarantine (needs Operator).
- Edit mappings (needs Engineer).
- Create destinations or routing rules (needs Admin).

**Example**: a SOC analyst who only does alert triage, changing nothing.

### Operator {#operator}

**For whom**: a technician who monitors the pipeline and performs routine actions.

**Can** (everything a Viewer can, plus):
- Run a LIVE query/hunt on the source (pull alerts from the customer — costs $).
- Triage detections: open, acknowledge, or close.
- Discard quarantined events.
- Reprocess quarantined events (after the mapping has been fixed).
- Pause and resume collection of an integration.
- Mark newly detected fields as "ignore".

**Cannot**:
- Save queries, create schedules, or correlation rules (needs Engineer).
- Edit mappings (needs Engineer).
- Block IP/hash (needs Admin).
- Create destinations or routing rules (needs Admin).
- Open live capture, view the captured events, or export them (needs Admin).
- Manage users (needs Admin).

**Example**: an on-call person who follows alerts and cleans the quarantine, without touching normalization or routing rules.

### Engineer {#engineer}

**For whom**: a security specialist who customizes event normalization.

**Can** (everything an Operator can, plus):
- Save queries and create search schedules.
- Create, edit, and delete correlation rules (threshold — cross-source detections).
- Edit mappings in the mapping editor, create versions, and roll back to a previous version.
- Mark newly detected fields as "already mapped".
- Delete detected field entries.

**Cannot**:
- Block IP/hash (needs Admin).
- Create/edit destinations or routing rules (needs Admin).
- Use live capture to check a mapping against real traffic — the screen is Admin-only. Ask an Admin to run the capture and share the export with you.
- Manage collection integrations — create, delete, change credentials (needs Admin).
- Manage users (needs Admin).

**Example**: a security engineer who adjusts normalization rules whenever a vendor changes the event format.

### Admin {#admin}

**For whom**: the person responsible for the platform, compliance, and operational security. The Admin also operates everything through the interface.

**Can** (everything, plus):
- Block an IP or hash (destructive action).
- Create, edit, and delete destinations (Syslog, Splunk HEC, Elastic, S3, Sentinel, Kafka, OTLP, among others).
- Configure the credentials of each destination and test the connection.
- Create, edit, and delete routing rules, including simultaneous sending to several destinations and removal of sensitive data (PII) per rule.
- Start and stop [live capture](../operations/live-capture.md) sessions, inspect the recorded events, and export them as CSV/NDJSON (the export comes out masked by default and is recorded in History).
- Create, delete, and deactivate users and change each one's role (within the organization scope).
- Manage organizations — **only if Global Admin** (no organization scope).
- Configure data retention.
- View stored credentials (integration and destination credentials). These credentials are stored encrypted.
- Perform data removal to comply with LGPD/GDPR.

**Scope restrictions**:
- An **Organization Admin** (scoped to a specific org) manages users and settings only for that organization, cannot create/delete organizations, cannot grant `is_global=True` to anyone, and cannot manage self-managed integrations.
- A **Global Admin** (no scope or `is_global=True`) can perform all of the above actions, including managing the full hierarchy of organizations.

> The platform encryption key is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

**Example**: the platform administrator, responsible for compliance, auditing, and the output of data to external destinations.

## Search and correlation permissions (Operator and up) {#permissões-de-busca-e-correlação-operator-em-diante}

Starting with the Operator role, two types of permission govern everything involving queries, investigation, and detection:

### query.run — Run live searches and triage detections (Operator+) {#queryrun--rodar-buscas-ao-vivo-e-triar-detecções-operator}

- **Run a live query**: pull alerts/events directly from the source (Wazuh, Sophos, CrowdStrike, Defender, etc.). It touches the end customer and incurs cost.
- **Triage detections**: open, acknowledge, or close a detection that came from automated analysis (saved query, correlation, or scheduled query).
- **List and detail correlation rules**: read the catalog (not create/edit).

Who has `query.run`: **Operator**, Engineer, Admin.

### query.save — Save queries, schedules, and correlations (Engineer+) {#querysave--salvar-queries-agendamentos-e-correlações-engineer}

- **Save a query**: persist a federated (multi-source) search for future reuse.
- **Create schedules**: run a saved query at recurring times, generating automated detections.
- **CRUD of correlation rules**: create, edit, and delete threshold rules to detect cross-source patterns (e.g., "5 events from the same IP in 5 minutes").

Who has `query.save`: **Engineer**, Admin.

Both permissions are **org-scoped fail-closed**: an Engineer in organization A cannot query or create a correlation for organization B, even if both are on the same instance (multi-tenant).

### mcp.use — Connect an AI assistant through the MCP server (Operator+) {#mcpuse--conectar-um-assistente-de-ia-pelo-servidor-mcp-operator}

- **What it grants**: authenticating to the `/api/mcp` endpoint (MCP protocol) with your own API key and using CentralOps tools from an assistant (Claude, Cursor, etc.).
- **What it does NOT grant**: any action. Each tool calls the REST API on behalf of the analyst, so a write tool still requires the permission of the route it calls (`mapping.write`, `quarantine.discard`...). An Operator with `mcp.use` does not publish a mapping through the assistant — they get the same `403` they would get through REST.
- **Revoke**: revoke the analyst's API key (or deactivate the user). A token with restricted scopes must include `mcp.use` to get in.
- The server is **off by default**; a platform admin turns it on in Settings › Assistants (MCP). See [MCP server](../api/mcp.md).

Who has `mcp.use`: **Operator**, Engineer, Admin.

## Assignment examples {#exemplos-de-atribuição}

### Small company (about 10 people) {#empresa-pequena-cerca-de-10-pessoas}

| Role | People | Profile |
|-------|---------|--------|
| Admin | 2 | Infrastructure lead + security lead |
| Engineer | 3 | Incident response team that adjusts mappings |
| Operator | 3 | 24/7 monitoring |
| Viewer | 2 | External auditor, read-only |

### Managed security service provider (MSSP, 50+ customers) {#provedor-de-serviços-gerenciados-mssp-50-clientes}

| Role | Quantity | Profile |
|-------|-----------|--------|
| Global admin | 1 | Manages the organization hierarchy, destinations, and global routing |
| Reseller/MSP admin | 1 per reseller | Admin user scoped to the reseller organization, sees the customer subtree |
| Organization admin | 1 per customer | Admin user with scope restricted to a specific organization (does not see others) |
| Engineer | 2-3 per organization | Customize the organization's mappings |
| Operator | 5-10 per organization | Monitoring |
| Viewer | as needed | Queries and analysis |

## How to assign roles {#como-atribuir-papéis}

> The screens below only appear for users with the Admin role.

### Create a new user with a role {#criar-um-novo-usuário-com-papel}

1. Open the **Administration → Users** menu.
2. Start creating a new user.
3. Fill in the email and select the role.
4. Confirm the creation. The platform generates temporary access.
5. Share with the user the link to set their password.

### Change the role of an existing user {#alterar-o-papel-de-um-usuário-existente}

1. Open the **Administration → Users** menu.
2. Find the user in the list.
3. Open the user's edit screen and change the role.
4. Save the change.

The change takes effect immediately. The user's active session continues, but their next access already uses the new role.

## Service accounts (automation tokens) {#contas-de-serviço-tokens-de-automação}

**Service accounts** are tokens used by automations (with no human user behind them), created and managed in the **Administration → Service accounts** menu.

An automation token **never has more permissions than the user who created it**, and can be configured with even more restricted access than that user's. This way, even if the token leaks, the possible damage is limited to the scope you defined.

**Example**: integrations with CI/CD pipelines, third-party webhooks, and end-to-end automations, without depending on a person's credential.

To create and manage tokens, go to the **Administration → Service accounts** menu.

### Monitoring token (read-only) {#token-de-monitoramento-somente-leitura}

For external monitoring — Zabbix, a health check script, a third-party
dashboard — restrict the token to read scopes instead of inheriting the
permissions of the account:

| Scope | Grants |
|-------|--------|
| `destination.read` | list destinations, health, DLQ count, metrics, and circuit breaker state |
| `route.read` | list routes, topology, flow, and health/metrics per route |

A token with these two scopes **reads** the state of the pipeline and gets 403 on
any write — create/edit/delete a destination or route, reprocess the DLQ, rotate
a credential — and also on `Administration → Users`. If the token leaks, the reach
is read access to configuration and operational indicators.

Two reads stay **outside** these scopes because they expose another class of data,
and continue to require Admin: the **live tap** of a destination (shows what is
flowing at that moment) and the **credential access history**.

If the same profile also needs to **unblock a stalled collector**, add
`integration.reset` (Operator and up). It zeroes the collection cursor, which causes
the window to be re-collected and may generate temporary duplication until the
deduplication TTL expires — that is why it is not among the read scopes.

## Can I create custom roles? {#posso-criar-papéis-personalizados}

No, and in most cases you do not need to. The four roles are fixed, but fine-grained control exists in another layer.

**For automation, use token scopes.** When creating a token (for a user or a service account), choose **Restrict to specific scopes** and check only what that automation needs. The effective permission is the intersection between the owner's role and the checked scopes, so an Engineer's token can end up with a single scope, `quarantine.read`. This is more granular than any custom role would be: there are 20 scopes freely combinable, per token, without affecting anyone else.

:::warning[Restricting without checking anything does not restrict]
A token in restricted mode with zero scopes checked is equivalent to inheriting the entire role. The console blocks this submission precisely because the result would be the opposite of what was intended.
:::

**To separate customers, use organization scope.** A scoped user only sees their own organization (and, in Enterprise, its subtree). This already solves the "this person only handles customer X" case without inventing a new role.

**What a custom role would solve** is a permission cut that none of the four roles gives and that needs to apply to a PERSON, durably, in every session of theirs. For example: "can roll back a mapping but not edit". Today this is approximated by choosing the role immediately above and auditing usage.

Custom roles would require a roles table, a join table with permissions, migration of the four current ones, and replacing the in-memory lookup with a database query on the path of every authenticated request, in addition to reflecting this in the SSO role mapping (`entra_role_map`). It is an architecture change in the security core, not configuration: if your case is not covered by the two alternatives above, open an issue describing the missing cut.

## Security considerations {#considerações-de-segurança}

- **Least privilege**: always assign the lowest role that lets the person do their job.
- **Auditing**: every permission change is recorded and can be queried on the History screen.
- **Isolation between organizations**: an Engineer in organization A cannot access the mappings of organization B, even if both are on the same instance. An Admin of organization A cannot create/delete organizations or grant global privileges.
- **Credentials**: only the Admin can see the values of stored credentials (for integrations and destinations). These credentials are stored encrypted.
- **Bounded delegation**: an Admin scoped to an organization can never elevate another user above their own permission ceiling. Platform actions (creating/deleting organizations, granting `is_global=True`) require Global Admin.
