---
sidebar_position: 1
title: Users and roles
description: Create accounts, assign the Viewer, Operator, Engineer or Admin roles, reset passwords and deactivate users in CentralOps, revoking sessions and API tokens.
---

# Users and roles

Create accounts, assign roles, reset passwords and deactivate users — all through the CentralOps interface, on the **Administration → Users** screen.

**Audience**: platform administrators only.

## When to use {#quando-usar}

- **Onboarding a new analyst**: an analyst joined the SOC team and needs CentralOps access on day one, with the right role for what they will do.
- **Immediate offboarding**: an employee left the company and you need to cut access right away — revoking open sessions and active API tokens.
- **Privilege adjustment**: an operator proved competent at normalization and will start editing mappings; you need to promote their role from Operator to Engineer.

## Access user administration {#acessar-a-administração-de-usuários}

Go to the **Administration → Users** menu.

## The users screen {#a-tela-de-usuários}

The list shows a table with:

| Column | Description |
|--------|-----------|
| Email | Address used to log in. |
| Role | Viewer, Operator, Engineer or Admin. |
| Organization | The organization the user belongs to. |
| Status | Active or deactivated. |
| Last login | Date and time of the last access, or "never". |
| Actions | Edit, reset password, deactivate. |

## Create a new user {#criar-um-novo-usuário}

### Step 1: open the new user form {#passo-1-abrir-o-formulário-de-novo-usuário}

On the **Administration → Users** screen, click the button to add a new user.

### Step 2: fill in the details {#passo-2-preencher-os-dados}

Enter:

- **Email**: the user's login address (for example, `nome@empresa.com`).
- **Role**: choose from the selector (Viewer, Operator, Engineer or Admin).
- **Organization**: leave the default or select another organization.

The platform automatically generates a random initial password. It is shown only once — note it down or copy it if you will share it directly.

### Step 3: create and share access {#passo-3-criar-e-compartilhar-o-acesso}

1. Confirm the user's creation.
2. The platform generates a **password reset link**.
3. Copy that link.
4. Share it with the new user through the channel you prefer (email, message, etc.).
5. When they open the link, the user sets their own password.

#### When email sending is configured {#quando-o-envio-de-e-mail-está-configurado}

If the platform is configured to send emails, it sends the reset link to the new user automatically — you do not need to share it manually.

> Email sending configuration is defined by the infrastructure team at deploy time. If you need to enable or change it, talk to the platform administrator.

## Change a user's role {#alterar-o-papel-de-um-usuário}

1. Find the user in the list (use the email search field at the top).
2. Open the user row's **actions** and choose to edit the role.
3. Select the new role: Viewer, Operator, Engineer or Admin.
4. Save.

**How the change takes effect:**

- The new role applies as soon as the user performs any new action on the platform.
- The user's current session is not interrupted — they are not logged out. The new permissions already apply to the next action they perform.

## Reset a user's password {#resetar-a-senha-de-um-usuário}

Use this when the user forgets their password or needs to change it.

1. Open the user row's **actions** and choose to reset the password.
2. The platform generates a reset link.
3. Copy the link and share it with the user.
4. When they open the link, the user sets a new password.

The reset link has limited validity (by default, **1 hour**). If it expires, just generate a new one through the same action.

> The link's validity period is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Deactivate a user {#desativar-um-usuário}

Use this when someone leaves the company or loses the right to access.

1. Open the user row's **actions** and choose to deactivate.
2. Confirm in the warning message ("the user will no longer be able to log in").

**What happens on deactivation:**

- The user's active sessions are ended immediately.
- The user can no longer log in.
- The audit history of their actions is preserved.
- The user's **API Tokens** are also revoked right away — they do not remain valid after deactivation.

### Reactivate a user {#reativar-um-usuário}

If the person returns:

1. Open the user row's **actions** and choose to activate.
2. The user can log in again.

## Roles and permissions {#papéis-e-permissões}

For the full permission matrix, see [Roles and permissions (RBAC)](../concepts/rbac.md).

Summary:

| Role | What it can do |
|-------|------------------|
| **Viewer** | Reads events already delivered, but does not run LIVE searches against the source. Views alerts and investigations read-only. |
| **Operator** | Runs LIVE queries/hunts; discards/reprocesses quarantine; pauses integrations. |
| **Engineer** | Everything the Operator can do, plus: saves queries, creates schedules and edits mappings. |
| **Admin** | Everything, plus: blocks IPs/hashes, creates destinations/routing, manages users and organizations. |

## Best practices {#boas-práticas}

### Least privilege possible {#menor-privilégio-possível}

- Start a new employee as **Viewer** or **Operator**.
- Promote to **Engineer** after they show mastery of normalization tasks.
- Reserve **Admin** only for those responsible for infrastructure and compliance.

### People joining and leaving {#entrada-e-saída-de-pessoas}

- **Joining**: create the account on day one and share the password reset link.
- **Leaving**: deactivate the account as soon as the departure is confirmed — this ends sessions and revokes API Tokens immediately.
- **Periodic review**: every 90 days, for example, check for inactive accounts that can be removed.

### Passwords {#senhas}

- An occasional reset through the interface is enough for day-to-day use.
- Passwords are stored securely by the platform.

## SSO accounts (Microsoft Entra) {#contas-via-sso-microsoft-entra}

If the platform is integrated with [SSO with Microsoft Entra](./sso-entra.md), federated users sign in without needing a local password.

**Characteristics:**

- **No local password**: the account can be created automatically on the user's first login, when that automatic creation is enabled.
- **Role synchronized on every login**: the user's role comes from Entra, which is the source of truth — it is reconciled on every access.
- **Global access to multiple organizations**: administrators can configure SSO accounts to have access to multiple organizations (useful for an internal SOC that monitors several customers). See the [SSO with Microsoft Entra](./sso-entra.md) page for details.
- **Offboarding through Entra**: deactivating the user in Entra blocks login to CentralOps; deactivating the account in CentralOps revokes API Tokens and sessions.

## Limitations {#limitações}

- **No delegation**: an Admin cannot delegate user management to another Admin.

## Next steps {#próximos-passos}

- **Set up login with Entra?** See [SSO with Microsoft Entra](./sso-entra.md).
- **Create a separate organization for a customer?** See [Organizations](./organizations.md).
- **Manage integration credentials?** See [Integrations](./platform-config.md).
- **Audit who accessed what?** See [History and audit](../operations/history-audit.md).
