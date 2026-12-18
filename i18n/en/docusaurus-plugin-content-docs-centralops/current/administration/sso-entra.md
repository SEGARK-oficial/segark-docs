---
sidebar_position: 5
title: SSO with Microsoft Entra ID
description: "Set up sign-in with a Microsoft Entra ID work account in CentralOps: app registration, App Roles mapped to roles and user synchronization."
---

# SSO with Microsoft Entra ID

CentralOps lets your team sign in to the platform with their **Microsoft work account** (Microsoft Entra ID), by clicking **"Sign in with Microsoft"** on the login screen. Each person's role (Admin, Engineer, Operator or Viewer) can be set automatically from Entra, and the CentralOps account can be created on first sign-in.

Everything is configured by an administrator in two stages: first a registration on the Microsoft side (in Entra), then filling in a configuration screen inside CentralOps.

## When to use {#quando-usar}

- **Centralize SOC access on the corporate identity.** Instead of manually creating and managing a username/password for each analyst, the team signs in with the same Microsoft account they already use day to day, with Entra's MFA and policies applied.
- **Grant the right role automatically.** When you assign analysts to roles in Entra, the matching role in CentralOps is applied at each sign-in — with no manual permission adjustment in the platform.
- **Turn off access along with offboarding.** When someone leaves the company and loses access in Entra, you can turn on synchronization so the account is also deactivated in CentralOps, ending sessions and tokens.

## Overview of what you will do {#visão-geral-do-que-você-vai-fazer}

1. **In the Entra portal (Microsoft side):** register CentralOps as an application and define the roles (App Roles).
2. **In CentralOps (through the interface):** fill in the credentials and the role rules in **Administration → Settings**, **Identity & SSO** tab.

---

## Step 1 — Register CentralOps in Entra {#passo-1--registrar-o-centralops-no-entra}

You need administrator access in Entra for this stage.

1. In the **Entra admin center**, go to **App registrations → New registration**.
2. Give it a name (e.g.: `CentralOps`) and choose **Accounts in this organizational directory only** (single-tenant).
3. Under **Redirect URI**, choose the **Web** platform and enter CentralOps' return address. It ends in `/api/auth/sso/callback` and must be **HTTPS** — for example `https://centralops.suaempresa.com/api/auth/sso/callback`. This address must be exactly the same as the one you will fill in in CentralOps (the **Redirect URI** field in Step 2).
4. Click **Register** and note the **Application (client) ID** and the **Directory (tenant) ID** — you will paste them into CentralOps.
5. Go to **Certificates & secrets → New client secret**, generate the secret and **copy the value immediately** (it only appears once).

## Step 2 — Define the roles in Entra (App Roles) {#passo-2--definir-os-papéis-no-entra-app-roles}

Roles control what each person can do in CentralOps. The recommended approach is to create **App Roles** in Entra (instead of groups), because they arrive cleanly and readably at sign-in.

1. In the application registration, go to **App roles → Create app role** and create a role for each access level. Suggested values:

   | Display name | Value (used in the mapping) |
   |---|---|
   | CentralOps Admin | `CentralOpsAdmin` |
   | CentralOps Engineer | `CentralOpsEngineer` |
   | CentralOps Operator | `CentralOpsOperator` |
   | CentralOps Viewer | `CentralOpsViewer` |

2. Under **Enterprise applications → CentralOps → Users and groups**, assign each analyst (or a group) to the appropriate role. Anyone who does not receive any App Role signs in with the **default role** you define in CentralOps.

Keep the values from the **Value** column — you will use them in the role map in Step 3.

## Step 3 — Configure CentralOps through the interface {#passo-3--configurar-o-centralops-pela-interface}

As an administrator, go to the **Administration → Settings** menu and open the **Identity & SSO** tab. Fill in the fields below and click **Save configuration**. Changes take effect at the next sign-in — there is no need to restart anything.

### Screen fields {#campos-da-tela}

| Field on screen | What to enter |
|---|---|
| **Enable sign-in via Microsoft Entra** | Check to show the "Sign in with Microsoft" button on the login screen. |
| **Tenant ID (Directory)** | The Directory (tenant) ID noted in Step 1. |
| **Client ID (Application)** | The Application (client) ID noted in Step 1. |
| **Client secret** | The value of the secret generated in Step 1. It is stored encrypted and never shown back — leave it blank later to keep the current one. |
| **Redirect URI** | The same return address registered in Step 1 (HTTPS). |
| **Default role** | Role applied when the person has no matching App Role (e.g.: Viewer). |
| **Allowed email domains** | List of comma-separated domains that can sign in. Leave blank to accept any domain in the tenant. |
| **App Roles → local role map** | Links each Entra **Value** (Step 2) to a CentralOps role. See the example below. |
| **Global scope by default** | Check so that accounts created via SSO see **all organizations** — the typical case of an internal SOC that monitors all customers. |
| **JIT provisioning** | Check to **create the account on first sign-in**. If unchecked, the account must already exist beforehand (see "User synchronization"). |
| **Button label** | Text shown on the login screen button (default: "Sign in with Microsoft"). |
| **Post-login redirect** | Where the person is taken after signing in (default: the home page). |

The **Authority** and **Scopes** fields already come filled in with default values. Only change **Authority** in Microsoft sovereign clouds (US Gov / China); otherwise, leave it as is.

### Role map example {#exemplo-de-mapa-de-papéis}

In the **App Roles → local role map** field, enter an object that links each Entra value to a CentralOps role:

```
{
  "CentralOpsAdmin": "admin",
  "CentralOpsEngineer": "engineer",
  "CentralOpsOperator": "operator",
  "CentralOpsViewer": "viewer"
}
```

### Validate and activate {#validar-e-ativar}

1. Click **Test connection** to check that the credentials are correct.
2. Click **Save configuration**.
3. From then on, the login screen shows the **"Sign in with Microsoft"** button.

## How roles are applied at each sign-in {#como-os-papéis-são-aplicados-a-cada-login}

- When **JIT provisioning** is on, the account is created automatically on first access, without a password — the person always signs in through Microsoft.
- At each sign-in, email, name and role are **updated from Entra** — Entra is the source of truth. If you reorganize roles there, the change is reflected at the next access.
- If a person has more than one App Role, the one with the **highest privilege** applies.
- **Global scope** gives visibility into all organizations. It is always granted to Admin accounts and, if you check **Global scope by default**, to the other SSO accounts as well. To understand roles in detail, see [Users and roles](./users-and-roles.md).

## User synchronization with Entra (optional) {#sincronização-de-usuários-com-o-entra-opcional}

On the same **Identity & SSO** screen, the **User Synchronization (Graph)** section lets you keep the CentralOps user list aligned with who is assigned to the application in Entra, without depending only on sign-in.

| Option | What it does |
|---|---|
| **Synchronization active** | Turns on periodic synchronization of users assigned to the application in Entra. |
| **Automatic deprovisioning** | When someone is no longer assigned to the application in Entra, the account is **deactivated** in CentralOps and its sessions and tokens are revoked — useful for automatic offboarding. |

Use this section when you want people joining and leaving in Entra to be reflected in the platform automatically, instead of depending on each person's next sign-in.

## Security and emergency access {#segurança-e-acesso-de-emergência}

- **Local login keeps working.** Even with SSO active, it is still possible to sign in with username and password. **Keep at least one local administrator** so you are not locked out if Entra becomes unavailable ("break-glass" access).
- **Immediate offboarding.** Deactivating an account on the **Administration → Users** screen immediately revokes that person's sessions and API tokens — they do not survive deactivation.
- **Email conflict.** If the email coming from Entra already belongs to another account, sign-in is refused instead of silently linking the accounts. In that case, resolve the duplicate account manually in **Administration → Users**.

## Troubleshooting {#solução-de-problemas}

When something goes wrong, the error shows back up on the login screen. Use the table below to identify the cause and where to fix it — almost everything is resolved in **Administration → Settings → Identity & SSO**.

| What happened | Probable cause | What to do |
|---|---|---|
| The "Sign in with Microsoft" button does not appear, or sign-in does not start | SSO off or incomplete | Check that **Enable sign-in via Microsoft Entra** is checked and that Tenant ID, Client ID, Client secret and Redirect URI are filled in. |
| Sign-in fails when contacting Microsoft | The platform cannot reach Entra | Outbound connectivity problem on the platform. Talk to the platform administrator. |
| Microsoft refuses the person's access | The person is not assigned to the application in Entra | In Entra, confirm that the user (or group) is assigned to the application and to an App Role. |
| Sign-in expired midway | The flow took too long or the browser lost the session | Ask them to try again. |
| Sign-in is refused by validation | Tenant, Client ID or Redirect URI do not match | Review **Tenant ID**, **Client ID** and **Redirect URI** on the configuration screen — the Redirect URI must be identical to the one in Entra. |
| "Domain not allowed" | The email is outside the domain list | Adjust **Allowed email domains** (or leave blank to accept any domain in the tenant). |
| "Email already in use" | The email already belongs to another account | Resolve the duplicate account in **Administration → Users**. |
| "Account not provisioned" | JIT is off and the account does not exist | Turn on **JIT provisioning** or create the account first in **Administration → Users**. |
| "Account deactivated" | The account was deactivated in CentralOps | Reactivate the person in **Administration → Users**. |

## Next steps {#próximos-passos}

- Understand access levels and global scope in detail: [Users and roles](./users-and-roles.md).
- Manage people and accounts: **Administration → Users** menu.
