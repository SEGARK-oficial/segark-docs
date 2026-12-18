---
sidebar_position: 10
title: NinjaOne
description: "Collect NinjaOne RMM activities: triggered conditions, device actions, scripts, patches, and technician actions, via OAuth every 5 minutes."
---

# NinjaOne

Connect NinjaOne RMM to CentralOps to collect **activities**: monitoring conditions that fired, actions run on devices, scripts, patch installations, and technician actions in the console.

## When to use it {#quando-usar}

- **Bring the RMM into the SOC.** A script run by a technician on a server at 3 a.m. is context for an EDR alert on the same host.
- **See administrative actions.** Who ran what, on which device.
- **Bring health conditions** (disk, stopped service) into the same flow as security events.

## How it works {#como-funciona}

| Item | Value |
|---|---|
| Stream | `activities` (event type `ninjaone.activity`) |
| Endpoint | `GET https://app.ninjarmm.com/v2/activities`, 200 items per page |
| Authentication | OAuth 2.0 `client_credentials` at `https://app.ninjarmm.com/ws/oauth/token`, scopes `monitoring management`. The token is renewed automatically |
| Frequency | every 5 minutes |
| Collection position | the highest `id` already read (`after=<id>`), plus a time floor (`activityTimeAfter`) fixed on the first collection |
| Duplicates | discarded by `id` |
| First collection | the last hour |
| Cap per cycle | 13 pages (2,600 activities). The next cycle continues from the last `id` |
| Throttling | HTTP 429 honors `Retry-After` |

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In NinjaOne:** creating the API application requires a system administrator.

## Prerequisites {#pré-requisitos}

- **Instance at `app.ninjarmm.com`.** Collection and token renewal use this fixed address (see [Known limitations](#limitações-conhecidas)).
- **Administrator** access in CentralOps.

## Step 1: Create the API application in NinjaOne {#passo-1-criar-a-aplicação-de-api-no-ninjaone}

1. In the NinjaOne console, go to **Administration → Apps → API → Client App IDs** and click **Add**.
2. Under **Application Platform**, choose **API Services (machine-to-machine)**.
3. Give it a name, for example `CentralOps`.
4. Under **Scopes**, select **Monitoring** and **Management**. CentralOps only reads (`GET /v2/activities`), but the token request includes both scopes; without both, the token is rejected.
5. Under **Allowed Grant Types**, select **Client Credentials**.
6. Save and copy the **Client ID** and the **Client Secret**. The secret is not shown again.

## Step 2: Create the integration in CentralOps {#passo-2-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **NinjaOne** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Client ID | The Client ID from Step 1. |
   | Client Secret | The Client Secret from Step 1. It is stored encrypted. |
   | Base URL | `https://app.ninjarmm.com` |

3. Click **test the connection**. The test requests a token at `<Base URL>/ws/oauth/token` with the scopes `monitoring management`. It validates the Client ID, the secret, and the scopes.
4. Save. Collection starts on the next cycle (within 5 minutes).

## What is collected {#o-que-é-coletado}

Each activity becomes an event normalized to OCSF 1.8, class **API Activity (6003)**, activity **Create (1)**, with the original in `raw`.

| OCSF field | Source |
|---|---|
| `time` | `activityTime` (epoch in seconds, converted to milliseconds) |
| `message` | `subject` |
| `severity_id` | `severity`, compared exactly with `critical` → 5, `high` → 4, `medium` → 3, `low` → 2, `info`/`informational` → 1, `none` → 0. Any other value → 1 |
| `severity` | `severity`, as NinjaOne sends it |
| `status_id` / `status` | `1` / `Other` on all activities |
| `actor.user.name` / `actor.user.uid` | `user.name` / `user.id` |
| `device.name` / `device.hostname` / `device.uid` | `device.systemName` / `device.dnsName` / `device.id` |
| `metadata.product.feature.name` | `activityType` (e.g., `CONDITION`, `ACTION`) |
| `metadata.uid` | `id` |

The full text (`message`), the state (`status`, `statusCode`), and the source (`sourceName`) stay in `raw`.

### Example {#exemplo}

Raw activity (synthetic data):

```json
{
  "id": 987654,
  "activityTime": 1792503727.0,
  "deviceId": 412,
  "severity": "high",
  "priority": "HIGH",
  "seriesUid": "3e2d1c0b-9a8f-7e6d-5c4b-3a2f1e0d9c8b",
  "activityType": "CONDITION",
  "statusCode": "TRIGGERED",
  "status": "TRIGGERED",
  "sourceName": "Disk space",
  "subject": "Disk C: free space below 10%",
  "message": "Free space on C: is 6.2% (12 GB)",
  "type": "Condition",
  "user": {
    "id": 77,
    "name": "ana.souza@example.com"
  },
  "device": {
    "id": 412,
    "systemName": "SRV-FILE01",
    "dnsName": "srv-file01.corp.example.com"
  }
}
```

Normalized event:

```json
{
  "normalized": {
    "class_uid": 6003,
    "class_name": "API Activity",
    "category_uid": 6,
    "category_name": "Application Activity",
    "activity_id": 1,
    "activity_name": "Create",
    "type_uid": 600301,
    "time": 1792503727000,
    "severity_id": 4,
    "severity": "high",
    "status_id": 1,
    "status": "Other",
    "message": "Disk C: free space below 10%",
    "actor": {
      "user": {
        "name": "ana.souza@example.com",
        "uid": 77
      }
    },
    "device": {
      "name": "SRV-FILE01",
      "hostname": "srv-file01.corp.example.com",
      "uid": 412
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "NinjaOne",
        "vendor_name": "NinjaOne",
        "feature": {
          "name": "CONDITION"
        }
      },
      "uid": 987654
    }
  }
}
```

## Troubleshooting {#solução-de-problemas}

**The test fails with a token error.** Wrong Client ID or secret, the *Client Credentials* grant type not selected, or one of the scopes (Monitoring, Management) missing from the application.

**The test passes, but the stream stays in a 401 error.** The Base URL points to a regional instance (for example, the one in Europe). The test used the URL from the form, but collection requests the token at `app.ninjarmm.com`, where the application does not exist. There is currently no workaround: see Known limitations.

**"Backlog" in Pipeline Health.** The cycle read 2,600 activities and a queue remained. Common on the first load of a large environment; it drains over the following cycles.

## Known limitations {#limitações-conhecidas}

- **Only instances at `app.ninjarmm.com`.** The *Base URL* field applies only to the connection test. Token renewal and collection use `app.ninjarmm.com` hardcoded, so regional instances pass the test and fail on collection.
- **Case-sensitive severity.** The mapping compares the exact text, in lowercase. A value outside the list (including in uppercase) becomes `severity_id` 1. Check with a real event in [live capture](../operations/live-capture.md) and adjust the mapping in **Normalize -> Mappings** if needed.
- **Every activity comes out as API Activity / Create** with `status` `Other`. To filter by type, use `metadata.product.feature.name` (the `activityType`).
- **No data lag indicator.** The position is an `id`, with no timestamp. In **Pipeline Health**, this stream shows only the last collection and the "Backlog".
- **Historical re-collection (backfill) does not honor the requested period.** The collector starts from the default window (last hour).
