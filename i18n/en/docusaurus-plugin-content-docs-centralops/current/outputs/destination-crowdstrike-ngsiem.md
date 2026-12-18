---
sidebar_position: 12
title: "Destination: CrowdStrike Falcon Next-Gen SIEM"
description: Send normalized events to CrowdStrike Falcon Next-Gen SIEM through the HEC connector, in NDJSON and in batches, with a URL and token on the Destinations screen.
---

# Destination: CrowdStrike Falcon Next-Gen SIEM

The **CrowdStrike Falcon Next-Gen SIEM** destination delivers the events already normalized by CentralOps directly to your Falcon Next-Gen SIEM, using the HEC (HTTP Event Collector) connector. You create and manage everything through the interface, on the Destinations screen.

This screen only appears to platform administrators.

:::note[Don't confuse it with the CrowdStrike integration]
CrowdStrike has two roles in CentralOps:
- **Integration (source):** collects detections from Falcon into CentralOps. See [CrowdStrike Falcon](../integrations/crowdstrike.md).
- **Destination:** sends normalized events from CentralOps to Falcon Next-Gen SIEM. This document.
:::

## When to use {#quando-usar}

- **Centralize events in Falcon Next-Gen SIEM.** You collect from Sophos, Wazuh, and other sources and want all events to arrive normalized in Falcon for analysis and correlation in one place.
- **Feed Falcon's native detection.** Events leave CentralOps already normalized and enriched, ready for Falcon's detection and correlation rules.
- **Maintain a continuous feed of third-party data.** You have multiple security sources and want Falcon to centralize them with your endpoint data.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

To create the destination, have on hand:

- **Falcon HEC connector URL** — the URL you get from **Next-Gen SIEM → Data connectors → HEC**. Example: `https://api.crowdstrike.com/data-collection/v1/...`.
- **HEC ingestion token** — the credential generated in the same place in Falcon. CentralOps stores this token encrypted; it never appears on screen after being saved.

> The HEC URL and token are generated in Falcon by the team that administers that environment. In CentralOps you just enter these values when creating the destination.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Route → Destinations**.
2. Use the option to create a new destination.
3. Choose the **CrowdStrike Falcon Next-Gen SIEM** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A name that helps identify this destination (e.g., "Falcon Next-Gen SIEM - Acme"). |
| **Endpoint** | The full HEC connector URL, as shown in Falcon (e.g., `https://api.crowdstrike.com/data-collection/v1/...`). |
| **Credential — ingest_token** | The ingestion token copied from Falcon. It stays encrypted after saving. |
| **Sourcetype** | The type events will be tagged with in Falcon (default: `centralops`). |
| **Source** | Identifies the data's origin (optional). |
| **Additional headers** | Any extra HTTP header needed (optional). |
| **Verify TLS** | Keep enabled to ensure a secure connection (default: on). |

### About TLS verification and custom certificates {#sobre-a-verificação-tls-e-certificados-próprios}

Keep **Verify TLS** enabled whenever possible — it ensures CentralOps is really talking to your Falcon.

If your environment uses a custom certificate (self-signed or from an internal authority), trust in that certificate is defined by the infrastructure team at deploy time. If the secure connection fails because of the certificate, talk to the platform administrator.

### Test and save {#testar-e-salvar}

Before saving, use the **Test connection** button. CentralOps checks, all at once:

- whether it can reach the HEC endpoint in Falcon;
- whether the token is accepted by Falcon;
- whether the event format is accepted.

If the test passes, save. The destination becomes **active** right away (green badge) and starts receiving the events routed to it.

## How events are delivered {#como-os-eventos-são-entregues}

You don't need to configure anything about the internal workings — it already comes tuned for efficient delivery. It is only worth understanding the behavior:

- **NDJSON format in HEC.** Events are sent as JSON Lines (one JSON per line), wrapped in the HEC format Falcon expects.
- **Batched delivery.** Events are grouped and sent in blocks, which is more efficient.
- **Automatic retry.** If Falcon rejects or becomes unavailable for a moment, CentralOps retries on its own.
- **Per-item isolation.** If an event fails individually, it is isolated; the others continue to be delivered.
- **At-least-once delivery.** In a crash at the wrong moment, an event may arrive duplicated. Each event carries a unique identifier.

The fine parameters of this behavior are defined by the infrastructure team. If you need to adjust them, talk to the platform administrator.

## Follow the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route → Destinations** and select the CrowdStrike Falcon Next-Gen SIEM destination.

The health badge shows the current situation:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally, with no items in the retry queue. |
| Yellow | Events arriving, but there are items stuck in the retry queue. |
| Red | Delivery paused or Falcon unavailable. |
| Gray | Destination disabled. |

In the destination view you follow real-time metrics:

- **Events per second** — delivery pace over the last hour.
- **Volume** — how much data is going out over the last hour.
- **Average latency** — how long Falcon takes to respond.
- **Items in the retry queue (24h)** — how many events were rejected in the last day.

To see the events that couldn't be delivered, open the **retry queue** in the destination view. Each item shows the event identifier, the reason for rejection, the time, and the exact content — useful for understanding and fixing the cause.

## Resolve common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **Doesn't connect to Falcon** | Is the endpoint complete and correct as copied from Falcon? Is Falcon up? If there is a firewall between the networks, the infrastructure team needs to allow access. |
| **Token rejected (401 or 403 error)** | Was the token pasted in full? It may have been revoked or expired in Falcon. Ask the Falcon team to confirm or generate a new one, and update the destination. |
| **Invalid endpoint** | Check that you copied the full HEC connector URL (**Next-Gen SIEM → Data connectors → HEC**), not a different Falcon URL. |
| **Events rejected for invalid format** | Open the retry queue and see the rejected content. It may be an event larger than the accepted limit or an incompatible field. Adjust it on the platform and the next deliveries will go through again. |
| **Secure certificate (TLS) failure** | Happens when Falcon uses a custom certificate that the platform doesn't recognize yet. That trust is configured at deploy time — talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route → Destinations**, select Falcon Next-Gen SIEM, and see the events-per-second metrics.
- **Investigate rejected events:** open the retry queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
