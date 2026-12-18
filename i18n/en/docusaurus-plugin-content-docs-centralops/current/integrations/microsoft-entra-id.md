---
sidebar_position: 8
title: Microsoft Entra ID
description: Collect Microsoft Entra ID (Azure AD) sign-in logs and directory audit through Microsoft Graph, with the AuditLog.Read.All permission.
---

# Microsoft Entra ID

Connect Microsoft Entra ID (formerly Azure AD) to CentralOps to collect two identity streams through Microsoft Graph: the **sign-in logs** (who signed in, from where, to which application, whether it failed) and the **directory audit** (who created a user, changed a role, modified an application).

This integration collects identity logs. To use Entra ID as the login for CentralOps itself, see [SSO with Entra ID](../administration/sso-entra.md).

## When to use {#quando-usar}

- **Detect password attacks.** A burst of login failures for many users from the same IP, or for one user from many IPs.
- **Watch privileged roles.** `Add member to role` for *Global Administrator*, credential creation on an application.
- **Correlate identity with endpoint.** Join a user's login with the Defender or Sophos alerts from the same device.

## How it works {#como-funciona}

| Stream | Endpoint (Graph v1.0) | Event type | Collection position | OCSF class |
|---|---|---|---|---|
| `signins` | `GET /auditLogs/signIns` | `entra_id.signin` | `createdDateTime` | Authentication (3002) |
| `audit` | `GET /auditLogs/directoryAudits` | `entra_id.audit` | `activityDateTime` | Account Change (3001) |

- **Frequency:** every 5 minutes per stream, in the priority queue.
- **Query:** `$filter=<field> ge <position>` with `$top=1000`, following `@odata.nextLink` to the end.
- **Duplicates:** the `ge` filter returns the events from the window's starting instant again. CentralOps remembers the `id`s from that instant and skips them; deduplication by `id` covers the rest.
- **First collection:** the last hour.
- **Per-cycle cap:** 25 pages (25,000 events) per stream. When the cap is hit, the cycle saves the `@odata.nextLink` and the next one continues from there. If Graph rejects a saved link (expired link), collection goes back to the time filter without losing its position.
- **Throttling:** HTTP 429 honors Graph's `Retry-After`.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In Entra ID:** registering the application requires *Application Developer* or higher. Granting admin consent requires *Privileged Role Administrator* or *Global Administrator*.

## Prerequisites {#pré-requisitos}

- **Microsoft Entra ID P1 or P2 license** in the tenant for the `signins` stream. Without it, Graph refuses to read the sign-in logs. The directory audit does not depend on this license.
- **Administrator** access in CentralOps.

## Step 1: Register the application {#passo-1-registrar-a-aplicação}

If you already have the application from the [Microsoft Defender integration](./microsoft-defender.md), you can reuse it: add the permission from Step 2 and use the same Client ID and secret.

1. In the [Entra portal](https://entra.microsoft.com), go to **Identity → Applications → App registrations → New registration**.
2. Name: for example `CentralOps Entra ID`. Account types: **this organizational directory only**. Click **Register**.
3. Note the **Application (client) ID** and the **Directory (tenant) ID**.
4. Under **Certificates & secrets → Client secrets → New client secret**, create a secret and copy the **Value** right away (it does not appear again). Note the expiration date.

## Step 2: Grant the AuditLog.Read.All permission {#passo-2-dar-a-permissão-auditlogreadall}

1. In the application, open **API permissions → Add a permission → Microsoft Graph → Application permissions** (not delegated).
2. Select **`AuditLog.Read.All`**. It covers both streams and is the smallest permission Graph accepts for them.
3. Click **Grant admin consent for &lt;your organization&gt;** and confirm. The status should turn green.

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Microsoft Entra ID** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Tenant ID | The directory (tenant) ID. |
   | Client ID | The application (client) ID. |
   | Client Secret | The secret's Value. It is stored encrypted. |

3. Click **test connection**. The test asks Entra for a token (`client_credentials`, scope `https://graph.microsoft.com/.default`).

   :::note[The test validates the secret, not the permission]

   The token is issued even without `AuditLog.Read.All` or without consent. A missing permission only shows up in the first collection cycle, as a 403 error. Check Step 4.

   :::

4. Save. Collection starts in the next cycle (up to 5 minutes).

## Step 4: Check the first collection {#passo-4-conferir-a-primeira-coleta}

In **Collect -> Collectors**, the `signins` and `audit` streams should show events. A stream in error with 403 indicates a permission without consent or, only for `signins`, a missing P1/P2 license.

## What is collected {#o-que-é-coletado}

### Sign-ins (`signins`) {#sign-ins-signins}

Class **Authentication (3002)**, activity **Logon (1)**.

| OCSF field | Source |
|---|---|
| `time` | `createdDateTime` |
| `user.name` / `user.uid` / `user.full_name` | `userPrincipalName` / `userId` / `userDisplayName` |
| `src_endpoint.ip` | `ipAddress` |
| `device.os.name` | `deviceDetail.operatingSystem` |
| `message` | `appDisplayName` (the application accessed) |
| `status` | `status.failureReason` (Microsoft's text) |
| `metadata.uid` | `id` |
| `severity_id` | `1` on every event |

Login success or failure is not translated into `status_id`. Use `raw.status.errorCode`: `0` is success, any other value is the failure's `AADSTS` code (e.g., `50126`, invalid password). Risk, conditional access, location and client application stay in `raw` (`riskLevelDuringSignIn`, `conditionalAccessStatus`, `location`, `clientAppUsed`).

#### Example {#exemplo}

Raw event (synthetic data):

```json
{
  "id": "5e3f9a1c-7b2d-4e8f-a6c0-1d2e3f4a5b6c",
  "createdDateTime": "2026-10-20T13:42:07Z",
  "userDisplayName": "Ana Souza",
  "userPrincipalName": "ana.souza@example.com",
  "userId": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
  "appId": "00000002-0000-0ff1-ce00-000000000000",
  "appDisplayName": "Office 365 Exchange Online",
  "ipAddress": "203.0.113.24",
  "clientAppUsed": "Browser",
  "isInteractive": true,
  "conditionalAccessStatus": "failure",
  "status": {
    "errorCode": 50126,
    "failureReason": "Error validating credentials due to invalid username or password.",
    "additionalDetails": null
  },
  "deviceDetail": {
    "deviceId": "",
    "operatingSystem": "Windows10",
    "browser": "Edge 130.0.0"
  },
  "location": {
    "city": "Sao Paulo",
    "state": "Sao Paulo",
    "countryOrRegion": "BR"
  }
}
```

Normalized event:

```json
{
  "normalized": {
    "class_uid": 3002,
    "class_name": "Authentication",
    "category_uid": 3,
    "category_name": "Identity & Access Management",
    "activity_id": 1,
    "activity_name": "Logon",
    "type_uid": 300201,
    "time": 1792503727000,
    "severity_id": 1,
    "severity": "Informational",
    "status": "Error validating credentials due to invalid username or password.",
    "message": "Office 365 Exchange Online",
    "user": {
      "name": "ana.souza@example.com",
      "uid": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
      "full_name": "Ana Souza"
    },
    "src_endpoint": {
      "ip": "203.0.113.24"
    },
    "device": {
      "os": {
        "name": "Windows10"
      }
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Microsoft Entra ID",
        "vendor_name": "Microsoft"
      },
      "uid": "5e3f9a1c-7b2d-4e8f-a6c0-1d2e3f4a5b6c"
    },
    "observables": [
      {
        "name": "user",
        "type": "User Name",
        "type_id": 4,
        "value": "ana.souza@example.com"
      },
      {
        "name": "src_ip",
        "type": "IP Address",
        "type_id": 2,
        "value": "203.0.113.24"
      }
    ]
  }
}
```

### Directory audit (`audit`) {#auditoria-de-diretório-audit}

Class **Account Change (3001)**, activity `0` on every event.

| OCSF field | Source |
|---|---|
| `time` | `activityDateTime` |
| `message` | `activityDisplayName` (e.g., `Add member to role`) |
| `status` / `status_detail` | `result` / `resultReason` |
| `actor.user.name` / `actor.user.uid` | `initiatedBy.user.userPrincipalName` / `initiatedBy.user.id` |
| `src_endpoint.ip` | `initiatedBy.user.ipAddress` |
| `user.name` | the **first** target: `targetResources[0].userPrincipalName` or `displayName` |
| `metadata.log_name` | `category` (e.g., `RoleManagement`, `UserManagement`) |
| `metadata.uid` | `id` |

What changed (`targetResources[].modifiedProperties`) stays in `raw`.

#### Example {#exemplo-1}

Raw event (synthetic data):

```json
{
  "id": "Directory_2b6c1e7a-9f3d-4a8b-b5c2-0d1e2f3a4b5c_ABCDE_12345678",
  "category": "RoleManagement",
  "correlationId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "result": "success",
  "resultReason": "",
  "activityDisplayName": "Add member to role",
  "activityDateTime": "2026-10-20T13:45:11Z",
  "loggedByService": "Core Directory",
  "operationType": "Assign",
  "initiatedBy": {
    "user": {
      "id": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
      "userPrincipalName": "ana.souza@example.com",
      "ipAddress": "203.0.113.24"
    },
    "app": null
  },
  "targetResources": [
    {
      "id": "4d3c2b1a-0f9e-8d7c-6b5a-4f3e2d1c0b9a",
      "displayName": null,
      "type": "User",
      "userPrincipalName": "bruno.lima@example.com",
      "modifiedProperties": [
        {
          "displayName": "Role.DisplayName",
          "oldValue": null,
          "newValue": "\"Global Administrator\""
        }
      ]
    }
  ]
}
```

Normalized event:

```json
{
  "normalized": {
    "class_uid": 3001,
    "class_name": "Account Change",
    "category_uid": 3,
    "category_name": "Identity & Access Management",
    "activity_id": 0,
    "type_uid": 300100,
    "time": 1792503911000,
    "severity_id": 1,
    "severity": "Informational",
    "status": "success",
    "status_detail": "",
    "message": "Add member to role",
    "actor": {
      "user": {
        "name": "ana.souza@example.com",
        "uid": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f"
      }
    },
    "src_endpoint": {
      "ip": "203.0.113.24"
    },
    "user": {
      "name": "bruno.lima@example.com"
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Microsoft Entra ID",
        "vendor_name": "Microsoft"
      },
      "uid": "Directory_2b6c1e7a-9f3d-4a8b-b5c2-0d1e2f3a4b5c_ABCDE_12345678",
      "log_name": "RoleManagement"
    },
    "observables": [
      {
        "name": "actor",
        "type": "User Name",
        "type_id": 4,
        "value": "ana.souza@example.com"
      },
      {
        "name": "src_ip",
        "type": "IP Address",
        "type_id": 2,
        "value": "203.0.113.24"
      }
    ]
  }
}
```

## Troubleshooting {#solução-de-problemas}

**The test fails with `AADSTS7000215` or `AADSTS7000222`.** The secret is wrong or has expired. Generate another one (Step 1, item 4) and update the *Client Secret* field.

**The test passes, but the streams stay in 403 error.** `AuditLog.Read.All` is missing as an **application** permission, or admin consent is missing (Step 2).

**Only `signins` fails with 403, and `audit` works.** The tenant does not have a P1/P2 license. Graph's response mentions `Authentication_RequestFromNonPremiumTenantOrB2CTenant`.

**Logins that appear in the portal are missing.** The v1.0 endpoint returns interactive user sign-ins and successful federated ones. **Non-interactive**, **service principal** and **managed identity** sign-ins, which the portal shows in separate tabs, do not arrive through this integration.

**"Backlog" on the `signins` stream.** The cycle read 25,000 events and a queue remained, common in large tenants on the first load and at peak hours. It drains in the following cycles.

## Known limitations {#limitações-conhecidas}

- **Interactive sign-ins only** (see Troubleshooting).
- **Login success or failure is in text** (`status`), with no `status_id`. Rules should use `raw.status.errorCode`.
- **Application-initiated audit** (`initiatedBy.app`) arrives without `actor.user`; the application stays in `raw`.
- **Only the first target** of an audit goes to `user`. The others stay in `raw`.
- **Historical recollection (backfill) does not honor the requested period.** The collector starts from the default window (last hour). Log retention in Entra itself also limits what exists to fetch.
