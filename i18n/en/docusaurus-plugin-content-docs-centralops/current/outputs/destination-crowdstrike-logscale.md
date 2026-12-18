---
sidebar_position: 13
title: "Destination: CrowdStrike Falcon LogScale"
description: Send normalized events to CrowdStrike Falcon LogScale with an HEC URL and an ingest token, configuring everything on the CentralOps Destinations screen.
---

# Destination: CrowdStrike Falcon LogScale

The **CrowdStrike Falcon LogScale** destination delivers the events already normalized by CentralOps directly to your LogScale (formerly Humio), using a high-performance data ingest. You create and manage everything through the interface, on the Destinations screen.

This screen only appears for platform administrators.

## When to use {#quando-usar}

- **Index events in LogScale for real-time searches.** Collect from multiple integrations (Falcon, Sophos, Wazuh) and aggregate them all in LogScale to search, filter, and build dashboards in one place.
- **Correlate CrowdStrike threats with other data.** Events leave CentralOps already normalized and enriched, ready for LogScale to correlate with your alerts and behavioral analytics.
- **Maintain a scalable repository of security logs.** LogScale was designed for high scale. You redirect your normalized events and leave retention and search under LogScale's control.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

To create the destination, have the following at hand:

- **LogScale ingest URL** — the HEC endpoint of your LogScale environment. You find it in the LogScale console (for example, `https://cloud.us.humio.com/api/v1/ingest/hec` for US cloud). Whoever administers LogScale provides this address.
- **Ingest token** — a credential generated in LogScale. CentralOps stores this token encrypted; it never appears on screen after being saved.
- **Source type (sourcetype)** — optional. Helps LogScale categorize your events.
- **Source (source)** — optional. Assigns the origin of the data (host or integration).

> The token and the ingest URL are generated in LogScale by the team that administers that environment. In CentralOps you only enter these values when creating the destination.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Collect -> Integrations** to confirm that your sources are already collecting, then go to **Route -> Destinations**.
2. Use the option to create a new destination.
3. Choose the **CrowdStrike Falcon LogScale** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A name that helps identify this destination (e.g., "LogScale Production"). |
| **Endpoint** | The full HEC ingest URL (e.g., `https://cloud.us.humio.com/api/v1/ingest/hec`). |
| **Credential — ingest_token** | The ingest token copied from LogScale. It is encrypted after saving. |
| **Sourcetype** | The source type events will be tagged with in LogScale (optional). |
| **Source** | Identifies the origin of the data in LogScale (optional). |
| **Additional headers** | Custom HTTP headers, if needed (optional). |
| **Verify TLS** | Keep it on to ensure a secure connection. |

### About TLS verification and own certificates {#sobre-a-verificação-tls-e-certificados-próprios}

Keep **Verify TLS** on whenever possible — it ensures that CentralOps is really talking to your LogScale.

If LogScale uses its own certificate (self-signed or from an internal authority), trust in that certificate is defined by the infrastructure team at deploy time. If the secure connection fails because of the certificate, talk to the platform administrator so they can register the correct certificate. You do not need to deal with certificate files through the interface.

### Test and save {#testar-e-salvar}

Before saving, use the **Test connection** button. CentralOps checks, all at once:

- whether it can reach the ingest endpoint;
- whether the token is accepted by LogScale;
- whether the event format is accepted.

If the test passes, save. The destination is immediately **active** (green badge) and starts receiving the events routed to it.

> The connection test replaces any manual check: there is no need to verify connectivity outside the platform.

## How events are delivered {#como-os-eventos-são-entregues}

You do not need to configure anything about the internal workings — it already comes tuned for efficient delivery to LogScale. It is worth only understanding the behavior:

- **Batch delivery.** Events are grouped and sent in blocks, which is more efficient than sending one by one.
- **Automatic retry.** If LogScale refuses or becomes unavailable for a moment, CentralOps retries on its own, waiting a bit longer between each attempt.
- **Protection against an unstable destination.** If LogScale starts failing persistently, CentralOps pauses sending for a short period and automatically tries again, avoiding flooding a destination that has a problem.
- **At-least-once delivery.** In a crash at the wrong moment, an event may arrive duplicated in LogScale. Each event carries a unique identifier, so you can remove duplicates in LogScale itself with a search on that identifier.

The fine-grained parameters of this behavior (batch size, number of retries, limits of the protection against an unstable destination) are defined by the infrastructure team at deploy time. If you need to adjust them, talk to the platform administrator.

## Monitor the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route -> Destinations** and select the LogScale destination.

The health badge shows the current situation:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally, with no items in the resend queue. |
| Yellow | Events arriving, but there are items stuck in the resend queue. |
| Red | Sending paused by the protection against an unstable destination, or LogScale unavailable. |
| Gray | Destination disabled. |

In the destination view you follow real-time metrics:

- **Events per second** — delivery pace over the last hour.
- **Volume** — how much data is going out over the last hour.
- **Average latency** — how long LogScale takes to respond.
- **Items in the resend queue (24h)** — how many events were refused in the last day.

To see the events that could not be delivered, open the **resend queue** in the destination view. Each item shows the event identifier, the reason for refusal reported by LogScale, the time, and the exact content that was rejected — useful for understanding and fixing the cause.

For a broader view of how data travels through the platform to the destinations, use **Route -> Data flow** and **Overview -> Pipeline health**.

## Fix common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **Cannot connect to LogScale** | Is the URL complete, with `https://` and the correct path? Is LogScale up? If there is a firewall between the networks, the infrastructure team needs to open access. |
| **Token refused (authentication error — 401 or 403)** | Was the token pasted in full? It may have been revoked or expired in LogScale. Ask the LogScale team to confirm or generate a new one, and update the destination. |
| **Events refused for invalid format** | Open the resend queue and see the refused content. Usually it is an event larger than the accepted limit or an unusual field. Adjust in LogScale and the next sends go through again. |
| **Sending paused / "too many requests"** | LogScale may be overloaded or have reached its ingest quota. The protection against an unstable destination tries again on its own after a short interval; if it persists, contact the LogScale team to review capacity or quota. |
| **Secure certificate (TLS) failure** | Happens when LogScale uses its own certificate that the platform does not yet recognize. That trust is configured at deploy time — talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route -> Destinations**, select LogScale, and see the events-per-second metrics.
- **Investigate refused events:** open the resend queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
