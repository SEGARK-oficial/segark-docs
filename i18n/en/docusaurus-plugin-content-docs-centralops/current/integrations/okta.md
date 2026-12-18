---
sidebar_position: 9
title: Okta
description: "Collect the Okta System Log in CentralOps with an API token: logins, MFA challenges and failures, user lifecycle, and administrator actions."
---

# Okta

Connect an Okta org to CentralOps to collect the **System Log**: logins, MFA challenges and failures, user creation and deactivation, policy changes, and administrator actions.

## When to use {#quando-usar}

- **Detect MFA fatigue.** Many `user.mfa.okta_verify.deny_push` events for the same user in a short time.
- **Spot password attacks.** `user.session.start` with `outcome.result = FAILURE` coming from the same IP.
- **Watch administration.** `user.account.privilege.grant`, `policy.lifecycle.update`, `system.api_token.create`.

## How it works {#como-funciona}

| Item | Value |
|---|---|
| Stream | `system_log` (event type `okta.system_log`) |
| Endpoint | `GET <Org URL>/api/v1/logs`, *polling* mode (`sortOrder=ASCENDING`, no `until`), 200 events per page |
| Authentication | `Authorization: SSWS <token>` header |
| Frequency | every 2 minutes |
| Collection position | the entire URL of the `rel="next"` link that Okta returns. The start time (`since`) is only used on the first collection |
| Duplicates | discarded by `uuid` |
| First collection | the last hour |
| Per-cycle cap | 50 pages (10,000 events). The next cycle continues from the next link |
| Throttling | HTTP 429 waits until Okta's `X-Rate-Limit-Reset` |

In polling mode, Okta orders by the moment it recorded the event and always returns a next link. This catches events recorded late without losing any. If Okta rejects a stored link, collection goes back to the start time stored with it and dedupe absorbs the re-read.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In Okta:** creating the token requires an administrator. The token has the same permissions as whoever created it.

## Prerequisites {#pré-requisitos}

- The **URL of your Okta org** (e.g., `https://example.okta.com`).
- A **service administrator** in Okta to own the token. We recommend a dedicated account with the **Read-Only Administrator** role, which reads the System Log and changes nothing.

## Step 1: Create the API token {#passo-1-criar-o-token-de-api}

1. Sign in to the Okta Admin Console with the service account.
2. Go to **Security → API → Tokens → Create token**.
3. Give it a name, for example `centralops`, and copy the token value. It does not appear again.

:::warning[The token lives and dies with the administrator]

The token has the permissions of the administrator who created it and is revoked if that account is deactivated. A token created under someone's personal account stops working when that person leaves the company. Okta also expires tokens that go 30 days without use, which does not happen while the integration is collecting.

:::

## Step 2: Create the integration in CentralOps {#passo-2-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add an **Okta** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Org URL | The org URL, with `https://` (e.g., `https://example.okta.com`). A custom domain also works. |
   | API Token (SSWS) | The token from Step 1. It is stored encrypted. |

3. Click **test the connection**. The test runs `GET /api/v1/logs?limit=1` with the token. It validates the token and the System Log read access. Responses:
   - `Conexão OK — token válido.`
   - `Falha (HTTP 401). Verifique o API Token.` (or 403): wrong token, revoked, or without permission.
   - `Falha (HTTP <outro>). Verifique a Org URL.`: wrong URL.
4. Save. Collection starts in the next cycle (up to 2 minutes).

## What is collected {#o-que-é-coletado}

Each System Log event becomes an event normalized to OCSF 1.8, class **Authentication (3002)**, activity **Logon (1)**, with the original in `raw`.

| OCSF field | Source |
|---|---|
| `time` | `published` |
| `metadata.event_code` | `eventType` (e.g., `user.session.start`) |
| `message` | `displayMessage` |
| `severity_id` | `severity`: `DEBUG`/`INFO` → 1, `WARN` → 3, `ERROR` → 5 |
| `severity` | `severity`, as Okta sends it (e.g., `WARN`) |
| `status_id` | `outcome.result`: `SUCCESS`/`ALLOW`/`CHALLENGE` → 1 (success), `FAILURE`/`DENY` → 2 (failure), others (`SKIPPED`, `UNKNOWN`) → 0 |
| `status` / `status_detail` | `outcome.result` / `outcome.reason` |
| `user.name` / `user.uid` / `user.full_name` | `actor.alternateId` / `actor.id` / `actor.displayName` |
| `src_endpoint.ip` | `client.ipAddress` |
| `metadata.uid` | `uuid` |
| `observables` | user and IP |

The action targets (`target[]`), the user agent, the geolocation, and the security context (`securityContext`) stay in `raw`.

### Example {#exemplo}

Raw event (synthetic data):

```json
{
  "uuid": "9a8b7c6d-5e4f-11ef-a1b2-0123456789ab",
  "published": "2026-10-20T13:42:07.312Z",
  "eventType": "user.session.start",
  "version": "0",
  "severity": "WARN",
  "displayMessage": "User login to Okta",
  "actor": {
    "id": "00u1a2b3c4d5e6f7g8h9",
    "type": "User",
    "alternateId": "ana.souza@example.com",
    "displayName": "Ana Souza"
  },
  "client": {
    "ipAddress": "198.51.100.17",
    "userAgent": {
      "rawUserAgent": "Mozilla/5.0",
      "os": "Windows 10",
      "browser": "CHROME"
    },
    "zone": "null"
  },
  "outcome": {
    "result": "FAILURE",
    "reason": "VERIFICATION_ERROR"
  },
  "authenticationContext": {
    "authenticationStep": 0,
    "externalSessionId": "unknown"
  },
  "securityContext": {
    "asNumber": 64496,
    "isProxy": false
  },
  "target": null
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
    "time": 1792503727312,
    "severity_id": 3,
    "severity": "WARN",
    "status_id": 2,
    "status": "FAILURE",
    "status_detail": "VERIFICATION_ERROR",
    "message": "User login to Okta",
    "user": {
      "name": "ana.souza@example.com",
      "uid": "00u1a2b3c4d5e6f7g8h9",
      "full_name": "Ana Souza"
    },
    "src_endpoint": {
      "ip": "198.51.100.17"
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Okta",
        "vendor_name": "Okta"
      },
      "uid": "9a8b7c6d-5e4f-11ef-a1b2-0123456789ab",
      "event_code": "user.session.start"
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
        "value": "198.51.100.17"
      }
    ]
  }
}
```

## Troubleshooting {#solução-de-problemas}

**The test fails with HTTP 401.** Token copied wrong, revoked, or the administrator who owns it was deactivated. Create another one (Step 1) and update the *API Token* field.

**The test fails with HTTP 403.** The administrator who owns the token does not have permission to read the System Log. Give them the Read-Only Administrator role and create the token again.

**Events arrive minutes late during peak hours.** Collection reads 10,000 events per 2-minute cycle. Above that, "Backlog" appears in **Pipeline Health**, and the delay drains over the following cycles.

**Frequent 429 errors.** The `/api/v1/logs` rate limit applies to the whole org, shared with any other tool that reads the System Log (another SIEM, scripts). Collection waits for the time Okta indicates and resumes.

## Known limitations {#limitações-conhecidas}

- **Every event comes out as Authentication / Logon**, including user and policy changes. To filter by type, use `metadata.event_code` (the `eventType`).
- **`user` is who performed the action** (`actor`), not who was affected. For an administrator action on another user, the target is in `raw.target`.
- **SSWS token only.** An OAuth application with the `okta.logs.read` scope is not supported.
- **No data-lag indicator.** The collection position is an opaque link, with no timestamp. In **Pipeline Health**, this stream shows only the last collection and the "Backlog".
- **Historical re-collection (backfill) does not respect the requested period.** The collector starts from the default window (last hour).
