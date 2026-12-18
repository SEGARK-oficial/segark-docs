---
sidebar_position: 2
title: Organizations
description: "Create organizations in CentralOps to isolate the data of each customer or department: integrations, destinations, users, retention, and LGPD/GDPR deletion."
---

# Organizations

An **organization** is an isolated space inside CentralOps. Each organization has its own data, and what belongs to one never appears to another, even when everything runs on the same platform.

This screen is available only to platform administrators.

## When to use {#quando-usar}

- **An MSSP serving several customers.** You run a SOC for 50 different customers and need each one to see only its own alerts, integrations, and destinations — without building 50 separate environments.
- **Separate departments of the same company.** Sales, Finance, and HR use the same platform, but each area manages its own integrations without seeing the others' data.
- **Close out a contract safely.** A customer canceled. You need to erase all of their data in a traceable way, without affecting the others.

## What an organization groups {#o-que-uma-organização-agrupa}

Each organization has, independently:

| Item | What it is |
|------|---------|
| Integrations | The credentials and connections with that customer's vendors. |
| Destinations | The configured outputs where events are sent (Wazuh, Splunk, S3, etc.). |
| Routing | The normalization and event delivery rules. |
| Users | The team of that customer or department. |
| Action history | The record of who did what and when. |
| Retention policy | How long each type of data is kept. |

The data of Organization A is **completely invisible** to Organization B.

## Access the screen {#acessar-a-tela}

In the side menu, go to **Administration -> Organizations**.

The screen shows a table with all the organizations:

| Column | Description |
|--------|-----------|
| Name | The organization's name (e.g., "Acme Corp"). |
| Identifier | A short, unique nickname used internally (e.g., "acme-corp"). |
| Users | How many people belong to the organization. |
| Integrations | How many integrations are active. |
| Created at | Creation date. |
| Actions | Edit or delete. |

## Create an organization {#criar-uma-organização}

1. On the **Administration -> Organizations** screen, click the button to create a new organization.
2. Fill in the form:
   - **Name**: the name of the customer or department (e.g., "Acme Corporation").
   - **Identifier**: a short, unique nickname. It is suggested automatically from the name, but you can adjust it. Use only lowercase letters and hyphens, with no spaces.
   - **Description** (optional): a note to help you find your way around (e.g., "Financial customer, critical for LGPD").
3. Confirm the creation.

The organization appears immediately in the list.

## Add users to an organization {#adicionar-usuários-a-uma-organização}

Each user belongs to one organization and sees only its data.

1. Create the user as usual in **Administration -> Users** (see [Users](./users-and-roles.md)).
2. In the registration, select the organization they belong to.
3. Save.

From then on, that user sees only the data of that organization.

### Move a user to another organization {#mover-um-usuário-para-outra-organização}

There is no "move user" button between organizations. The recommended path is to recreate the account at the destination:

1. Deactivate the account in the source organization.
2. Create a new account for the person in the destination organization.
3. Send them the password reset link.

## Set data retention per organization {#definir-a-retenção-de-dados-por-organização}

Each organization can keep data for different periods.

1. In the list, click the organization to open its details.
2. Open the retention policy editor.
3. Adjust the period (in days) for each type of data:

| Data type | Suggested default |
|--------------|-----------------|
| Quarantine | 7 days |
| New fields detected (Drift) | 90 days |
| History | 30 days |
| Search results | 7 days |
| Action history | 365 days (legal minimum) |

Validation rules:

- Minimum of 1 day and maximum of 3650 days (10 years) per type.
- The action history **can never go below 365 days**, as required for compliance.

How disposal works:

- Events older than the defined period are removed automatically.
- Cleanup runs once a day, overnight.
- Example: if quarantine is set to 14 days, events older than 14 days are deleted.

## Delete an organization's data (LGPD/GDPR) {#apagar-os-dados-de-uma-organização-lgpdgdpr}

When a customer cancels the contract and requests the deletion of their data, the administrator can trigger a complete deletion.

1. In the list, click the organization and choose the action to request data deletion.
2. The system asks for a security confirmation.
3. Type the confirmation text exactly as requested (including the organization's identifier).
4. Enter the reason (e.g., "Customer canceled on 2026-04-25").
5. Confirm.

The deletion runs in the background and goes through the states **pending**, **in progress**, and **completed**. You can follow its progress in **Overview -> History**, filtering by the data deletion actions.

### What is deleted {#o-que-é-apagado}

- The organization's integrations and credentials.
- The mappings.
- The events (raw, normalized, and in quarantine).
- The users.
- The organization itself.

### What is NOT deleted {#o-que-não-é-apagado}

- **Legal trail of the deletion**: the record that the deletion took place is preserved for compliance purposes (LGPD, art. 15), even after the data is removed.
- **Events already delivered to external destinations**: whatever has already been sent to Wazuh, Splunk, or another destination stays there. To erase it, you must do so directly at the destination.

## Customer identity in external destinations {#identidade-do-cliente-em-destinos-externos}

When an organization's events are sent to external destinations (such as Wazuh or DFIR-IRIS), the platform associates each organization with the corresponding identity at that destination. This association ensures that events reach the right customer in the destination system.

In most cases you do not need to set up this link manually: when you configure a destination for an organization, the association is created and maintained automatically. Event delivery does not depend on this external configuration — if it does not exist yet, events continue to be collected, normalized, and routed normally to the configured destinations.

### DFIR-IRIS (optional) {#dfir-iris-opcional}

The DFIR-IRIS integration is **optional**. It is used to associate each organization with the corresponding customer in IRIS, but it **does not block event delivery**: if it is not configured, everything keeps working for the other destinations.

The connection to IRIS (address and access key) is defined by the infrastructure team at deploy time. If you need to enable or change this connection, talk to the platform administrator.

With the connection enabled, you can trigger the IRIS synchronization on the organization's details screen. The platform finds the customer with the same name in IRIS and starts using that association when sending events.

## Automatically managed organizations {#organizações-gerenciadas-automaticamente}

In some environments, part of the organizations is created and maintained **automatically** by the platform, based on a synchronization with a partner system (for example, in environments integrated with Sophos Partner).

What changes in practice for the administrator:

| Organization type | Origin | What you can do |
|---------------------|--------|------------------------|
| Automatically managed | Created and updated by synchronization with the partner system. | View. Do not edit or delete through the interface — the changes would be overwritten on the next synchronization. |
| Manually created | Created by you on this screen. | Edit, configure, and delete normally through the interface. |

In the organization list, automatically managed ones are identified as such. When this mode is not active on your instance, all organizations are manual and fully under your control.

### Take an organization out of the partner (and give it back) {#tirar-uma-organização-do-parceiro-e-devolver}

An organization managed by Sophos Partner collects with the partner's credential. For it to start collecting with the **customer's own credential**, use **Detach from partner** (on the organization's row or on the partner screen, under Partner Tenants). The platform asks for the `client_id` and `client_secret` created in the customer's Sophos Central, checks with Sophos that the credential belongs to that same tenant, and only then, in a single operation:

- the integration starts using the customer's credential;
- the organization stops being managed by the partner, leaves the reseller's hierarchy, and becomes active;
- the tenant shows up as **Detached** on the partner screen, and synchronization no longer reactivates or deactivates it.

The organization's name, identifier, and IRIS association do not change. To go back, use **Link to partner**: the integration goes back to using the partner's credential, the customer's credential is discarded, and the tenant becomes **Approved**. Both actions require a global administrator and are recorded in the audit trail.

Through the command line, in the Enterprise environment:

```bash
CENTRALOPS_CLIENT_SECRET='<secret do cliente>' centralops-ee-admin org-detach --org-id <id da organização> --client-id '<client id do cliente>' --apply
```

Without `--apply` the command only validates (including the credential) and does not write anything. If the customer's credential has already been saved in the integration, `--use-stored-credential` reuses it in place of `--client-id` (it is checked the same way).

:::caution
Do not save your own credential by editing the integration of an organization managed by the partner: the platform refuses, because that credential would never be used. Detach the organization.
:::

## Hierarchy and resellers (MSP) {#hierarquia-e-resellers-msp}

The platform allows an organization to become a **reseller** and manage other child organizations in a hierarchy. This model is ideal for MSPs (Managed Service Providers) that resell the platform to several end customers.

### What a reseller is {#o-que-é-um-reseller}

A reseller is an organization that:

- Manages one or more child organizations (tenants).
- Each child inherits the reseller's credentials to collect data from partner sources (such as Sophos Partner).
- The reseller's administrators can have visibility into the child organizations, according to the permissions defined.
- The hierarchy is traceable: you always know who the parent of each organization is.

### How to enable reseller for an organization {#como-ativar-o-reseller-de-uma-organização}

Making an organization a reseller is a **platform administrator action** — it is not self-service. The platform owner must enable it manually.

When enabled, the reseller:

1. Gains the ability to manage child organizations through synchronization with the partner system.
2. Receives a **maximum quota of child tenants** — a limit that prevents uncontrolled growth. For example: "this reseller can create up to 50 child organizations".
3. If the quota is reached, new creations are rejected until the quota is increased.

The quota is configurable (including unlimited) and is set by the platform administrator at the time of activation.

### Hierarchy and permissions {#hierarquia-e-permissões}

When the hierarchy is enabled:

- A platform **global administrator** sees all organizations at any level.
- A **reseller administrator** sees only their own reseller and its child organizations.
- A **tenant administrator** sees only their own organization.

This segmentation ensures that each level only accesses what belongs to it.

## Automatic provisioning (Sophos Partner) {#provisionamento-automático-sophos-partner}

When the Sophos Partner integration is active, the platform can **automatically create a tenant administrator** at the moment a new child organization is materialized and approved.

### What happens {#o-que-acontece}

1. A new tenant is synchronized from Sophos Partner and awaits approval.
2. You approve the tenant through the interface.
3. The platform automatically creates (if enabled):
   - A user account with the **tenant administrator** role.
   - The account is in a **pending** state — it has no password set.
   - The tenant administrator activates the account through an email invitation or via SSO/SCIM.

### How to enable {#como-ativar}

Activation is **opt-in** and controlled by the platform administrator. By default, auto-provisioning is disabled (fail-safe).

When enabled, the operation is:

- **Idempotent**: if you activate the same organization again, the account is not duplicated — the system reuses the existing one.
- **Best-effort**: if something fails while creating the account, the tenant synchronization continues — the account can be created manually later.
- **Secure**: the account created is always a local tenant administrator (not global), with no permission to escalate or touch other organizations.

### User activation {#ativação-do-usuário}

The user activates the account through:

- **Invitation email**: receives a link to set a password.
- **SSO/SCIM**: on first login with their corporate credentials, the account is automatically activated.

## Creating and deleting organizations {#criação-e-exclusão-de-organizações}

Creating or deleting an organization is a **platform action**, restricted to **platform global administrators**. A reseller or tenant administrator cannot create or delete organizations — they can only view, edit settings, and manage users within the hierarchy that already exists.

## Current limitations {#limitações-atuais}

The items below do not exist yet and are on the roadmap. Do not count on them today:

- **Data residency by region**: the platform does not offer pinning data to specific regions or sharding by geography.
- **User or event quotas**: there is no maximum limit on users or event volume per organization.
- **Regionalized observability**: metrics and logs are not segregated by reseller or region.

## Security and isolation {#segurança-e-isolamento}

- **Data isolation**: each query sees only the data of the user's organization. There is no leakage between organizations.
- **Permissions respected**: a user in one organization cannot assign permissions in another.
- **Traceability**: every change to an organization is recorded, with author and time, in the action history.
- **Anti-escalation**: reseller or tenant administrators cannot elevate themselves to platform privileges, nor access data outside their hierarchy.

## Next steps {#próximos-passos}

- **Manage the organization's users?** See [Users](./users-and-roles.md).
- **The organization's integrations?** Go to **Collect -> Integrations**.
- **Destinations and routing?** Go to **Route -> Destinations** or see [Routing](../outputs/routing.md).
- **Data retention?** See [Compliance > Retention](../compliance/retention.md).
