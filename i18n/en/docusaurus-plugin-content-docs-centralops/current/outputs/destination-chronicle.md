---
sidebar_position: 19
title: "Destination: Google SecOps (Chronicle)"
description: Send normalized events to Google SecOps (Chronicle) in batches through the API, with Project ID, Customer ID, region and UDM log type, and track delivery.
---

# Destination: Google SecOps (Chronicle)

The **Google SecOps (Chronicle)** destination forwards your normalized events to Chronicle, Google's cloud SIEM. Use it when your infrastructure or your customers are centralized on the Google Cloud platform and you need a modern, cloud-native SIEM.

This screen only appears for platform administrators.

## When to use {#quando-usar}

- **GCP-native SIEM.** You already use Google Cloud Platform and want a SIEM that integrates naturally with VPC, Cloud Logging, Cloud Audit and other Google solutions.
- **Mandatory in Google environments.** Your customer or regulation requires security data to stay in Google Cloud (e.g.: a contract with a specific cloud provider).
- **Correlation with Google Cloud Security Command Center (SCC).** Chronicle integrates with SCC for a unified view of security in Google Cloud.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

- **GCP Project ID** — the ID of the Google Cloud project that hosts the Chronicle instance.
- **Customer/Instance ID** — a GUID that identifies the Chronicle instance within the project (generated when you create the Chronicle instance).
- **Region** (default: `us`) — where Chronicle resides:
  - `us` — United States.
  - `europe` — Europe.
  - `asia-southeast1` — Asia/Pacific.
  - See the [Chronicle documentation](https://cloud.google.com/chronicle/docs) for your region.
- **Log type** (default: `UDM`) — the destination log type in Chronicle:
  - `UDM` — Unified Data Model (recommended; supports the OCSF schema).
  - `OKTA`, `WINEVTLOG`, or other custom types configured in your Chronicle.
- **Service Account JSON** — an OAuth2 credential to authenticate to Google Cloud. It needs the `cloud-platform` scope.

> The service account and the Chronicle instance are provisioned by the GCP team. In CentralOps you only enter the identifiers and upload the JSON.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Route → Destinations**.
2. Use the option to create a new destination.
3. Choose the **Google SecOps (Chronicle)** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A clear name (e.g.: "Chronicle Prod", "Google SIEM"). |
| **GCP Project** | The Google Cloud project ID (e.g.: `my-project-12345`). |
| **Instance ID** | The Chronicle instance GUID (e.g.: `550e8400-e29b-41d4-a716-446655440000`). |
| **Region** | The Chronicle region (`us`, `europe`, `asia-southeast1`, etc.). |
| **Location** | The resource location, usually the same as the region. |
| **Log Type** | The destination log type (`UDM` is the default for OCSF). |
| **Forwarder** | Forwarder name (optional; leave blank if you do not use one). |
| **Service Account JSON** | Place the service account JSON file (encrypted). |

### Prepare the credential {#preparar-a-credencial}

1. In the Google Cloud console, navigate to **IAM & Admin → Service Accounts**.
2. Select or create a service account with the `roles/chronicle.logsWriter` permission (or the equivalent for your Chronicle instance).
3. Generate a JSON key and download the file.
4. In CentralOps, paste the full JSON content into the credential.

### Test and save {#testar-e-salvar}

Before saving, use the **Test connection** button. CentralOps checks:

- whether it can load the service account JSON;
- whether it can obtain an OAuth2 token;
- whether it can reach Chronicle in the specified region/project.

If the test passes, save. The destination becomes **active** (green badge).

## How events are delivered {#como-os-eventos-são-entregues}

- **Batch sending.** Events are grouped for efficiency (API limit: ~4 MB per request).
- **Base64 OCSF format.** The normalized event is base64-encoded and sent inside a Chronicle `logs:import` payload. Chronicle decodes it and injects it into its data model.
- **Automatic retry.** Transient failures (timeouts, 5xx, 429) trigger automatic resending.
- **At-least-once delivery.** In case of an outage, an event may arrive duplicated in Chronicle. Use the unique ID in `_centralops.event_id` to deduplicate.
- **Protection against an unstable destination.** If Chronicle fails persistently, CentralOps pauses sending and resumes automatically.

## Track the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route → Destinations** and select your Chronicle destination.

The health badge shows:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally. |
| Yellow | Events arriving, but there are items in the resend queue. |
| Red | Sending paused or Chronicle unavailable. |
| Gray | Destination disabled. |

In the destination view you track:

- **Events per second** — delivery rate over the last hour.
- **Average latency** — Chronicle's response time.
- **Items in the resend queue (24h)** — rejected events.

To see what was not delivered, open the **resend queue**. Each item shows the reason (e.g.: "service account expired", "HTTP 403") and the content, useful for debugging.

## Resolve common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **"Service account JSON missing"** | The credential was not resolved. Confirm that the JSON was stored in the vault. Use the test connection button. |
| **"Invalid credential" / "401 Unauthorized"** | The JSON is corrupted, expired or the service account lacks the `roles/chronicle.logsWriter` permission. Check in the Google Cloud console. |
| **"Project/Instance not found"** | Confirm that the Project ID and Instance ID are correct. See them in the Chronicle console. |
| **"Invalid region"** | The region must be `us`, `europe`, `asia-southeast1` or another value valid for Chronicle. See the [documentation](https://cloud.google.com/chronicle/docs). |
| **"Test passes, but events do not arrive"** | The log type may be incorrect or disabled in Chronicle. Confirm in **Route → Destinations** that the type is correct. If it persists, contact Chronicle support. |
| **google-auth not installed** | The backend environment needs the `google-auth` library. Ask the platform administrator to install it with `pip install -r requirements-sinks.txt`. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route → Destinations**, select Chronicle and view the events-per-second metrics.
- **Investigate rejected events:** open the resend queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
