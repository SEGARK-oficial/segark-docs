---
sidebar_position: 4
title: "Destination: Splunk HEC"
description: Send normalized events to Splunk through the HTTP Event Collector, with address, token, and index, in batches with retry, from the Destinations screen.
---

# Destination: Splunk HEC

The **Splunk HEC** destination delivers the events already normalized by CentralOps directly to your Splunk, using Splunk's high-performance ingestion channel (HTTP Event Collector). You create and manage everything through the interface, on the Destinations screen.

This screen is only visible to platform administrators.

## When to use it {#quando-usar}

- **Centralize several collectors into a single SIEM.** You collect from Sophos Central, Wazuh, and other sources in different regions and want all events to arrive normalized at the same Splunk so you can investigate and build dashboards in one place.
- **Feed correlation and enrichment in Splunk.** Events leave CentralOps already normalized and enriched, ready for Splunk to correlate with your existing alerts and rules.
- **Keep a dedicated index for compliance.** You need to retain a large volume of logs (for example, for PCI-DSS or LGPD) and want to direct the events to a long-retention index in Splunk.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

To create the destination, have the following at hand:

- **HEC address in Splunk**: the URL and port of your instance (for example, `https://splunk.exemplo.com:8088`). Whoever administers Splunk provides this address.
- **HEC token**: a credential generated in Splunk. CentralOps stores this token encrypted; it never appears on screen after it is saved.
- **Target index** (optional), the Splunk index where the events should land. If you leave it blank, CentralOps uses the token's own default index.

> The HEC token and address are generated in Splunk by the team that administers that environment. In CentralOps you only enter those values when you create the destination.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Collect -> Integrations** to confirm that your sources are already collecting, then go to **Route -> Destinations**.
2. Use the option to create a new destination.
3. Choose the **Splunk HEC** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A name that helps identify this destination (e.g., "Splunk Production"). |
| **URL** | The full HEC address, with `https://` and the port (e.g., `https://splunk.exemplo.com:8088`). |
| **HEC token** | The token copied from Splunk. It is encrypted after saving. |
| **Index** | The target index in Splunk. Leave empty to use the token's default index. |
| **Sourcetype** | The source type the events will be tagged with in Splunk (optional). |
| **Source** | Identifies the source of the data in Splunk (optional). |
| **Host** | Identifies which collector sent the data (optional). |
| **Verify TLS** | Keep it enabled to ensure a secure connection. |

### About TLS verification and custom certificates {#sobre-a-verificação-tls-e-certificados-próprios}

Keep **Verify TLS** enabled whenever possible, it ensures that CentralOps is really talking to your Splunk.

If your Splunk uses its own certificate (self-signed or from an internal authority), trust in that certificate is set by the infrastructure team at deploy time. If the secure connection fails because of the certificate, talk to the platform administrator so they can register the correct certificate. You do not need to handle certificate files through the interface.

### Save the destination {#salvar-o-destino}

Click **Save** to create the destination. It becomes **active** right away (green badge) and starts receiving the events routed to it.

### Test the connection {#testar-a-conexão}

After creating the destination, open the details page and use the **Test** button (play icon) in the header. CentralOps checks:

- connectivity to the Splunk HEC instance;
- whether Splunk accepts the token;
- whether the event format is accepted.

If the test passes, the connection is OK. If it fails, the detailed report helps identify the problem.

> The connection test validates the configuration without sending real data, use it before enabling routing to this destination in production.

## How events are delivered {#como-os-eventos-são-entregues}

You do not need to configure anything about the internal behavior, it already comes tuned for efficient delivery to Splunk. It is worth understanding the behavior:

- **Batched delivery.** Events are grouped and sent in blocks, which is more efficient than sending them one by one.
- **Automatic retry.** If Splunk rejects them or is unavailable for a moment, CentralOps tries to resend on its own, waiting a little longer between each attempt.
- **Protection against an unstable destination.** If Splunk starts failing persistently, CentralOps pauses sending for a short period and automatically tries again, avoiding flooding a destination that has a problem.
- **At-least-once delivery.** If a failure hits at the wrong moment, an event may arrive duplicated in Splunk. Each event carries a unique identifier, so you can remove duplicates in Splunk itself with a search by that identifier.

The fine-tuning parameters of this behavior (batch size, number of attempts, limits of the protection against an unstable destination) are set by the infrastructure team at deploy time. If you need to adjust them, talk to the platform administrator.

## Track the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route -> Destinations** and select the Splunk HEC destination.

The health badge shows the current situation:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally, with no items in the retry queue. |
| Yellow | Events arriving, but there are items stuck in the retry queue. |
| Red | Sending paused by the protection against an unstable destination, or Splunk unavailable. |
| Gray | Destination disabled. |

In the destination view you can follow metrics in real time:

- **Events per second**: delivery rate over the last hour.
- **Volume**: how much data is going out over the last hour.
- **Average latency**: how long Splunk takes to respond.
- **Items in the retry queue (24h)**: how many events were rejected in the last day.

To see the events that could not be delivered, open the **retry queue** in the destination view. Each item shows the event identifier, the reason for rejection reported by Splunk, the time, and the exact content that was rejected, useful for understanding and fixing the cause.

For a broader view of how data travels through the platform to the destinations, use **Route -> Data flow** and **Overview -> Pipeline health**.

## Solve common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **Cannot connect to Splunk** | Is the URL complete, with `https://` and the correct port? Is Splunk up? If there is a firewall between the networks, the infrastructure team needs to allow access to the HEC port. |
| **Token rejected (authentication error)** | Was the token pasted in full? It may have been revoked or expired in Splunk. Ask the Splunk team to confirm or generate a new one, and update the destination. |
| **Events rejected for invalid format** | Open the retry queue and look at the rejected content. It is usually an index that does not exist or is disabled in Splunk, or an event larger than the accepted limit. Adjust it in Splunk and the next sends go through again. |
| **Sending paused / "too many requests"** | Splunk may be overloaded or may have reached the token's ingestion quota. The protection against an unstable destination tries again on its own after a short interval; if it persists, contact the Splunk team to review capacity or quota. |
| **Secure certificate (TLS) failure** | It happens when Splunk uses its own certificate that the platform does not yet recognize. This trust is configured at deploy time, talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route -> Destinations**, select Splunk HEC, and check the events-per-second metrics.
- **Investigate rejected events:** open the retry queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
