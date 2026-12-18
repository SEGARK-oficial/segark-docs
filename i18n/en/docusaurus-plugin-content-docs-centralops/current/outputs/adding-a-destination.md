---
sidebar_position: 11
title: Destinations — catalog and available types
description: "The CentralOps destination catalog: which types exist, how the administrator adds a destination through the interface and how delivery and resending work."
---

# Destinations: catalog and available types

A **destination** is where CentralOps sends already-normalized events after collecting them: a SIEM, a Syslog server, a data lake, etc. Each destination appears in the platform's **catalog** with a readable name and the fields you need to fill in to connect it.

This page explains, for the administrator, what the destination catalog offers, which types exist today and how to configure a destination through the web interface. The **Route -> Destinations** screen only appears for administrators.

## When to use {#quando-usar}

- **Forward alerts to the customer's SIEM** — you want normalized events to reach the Elasticsearch/OpenSearch used by the SOC team for search and dashboards.
- **Serve a legacy logging system** — the operation still depends on an old Syslog server, and you need to deliver events in that format.
- **Keep a long-term copy for auditing** — you want to store events in an object repository (data lake) for retention and future investigations.

## How the catalog works {#como-funciona-o-catálogo}

The catalog is the list of **destination types** the platform knows how to talk to. Each type already comes with:

- A **readable name** (for example, "Elasticsearch / OpenSearch") that appears when you add a destination.
- That type's own **configuration form** — the fields change depending on the destination (a cluster URL and an index for Elasticsearch; an address and a port for Syslog).
- The **capabilities** the type supports, such as batch sending, secure connection (TLS) and removal of events by identifier to fulfill privacy requests.

You do not need to write anything: you choose the type from the catalog, fill in the fields and save. The platform takes care of formatting and sending the events in the format each service expects.

## Available destination types {#tipos-de-destino-disponíveis}

| Type | What it is for | Typical fields |
|------|----------------|----------------|
| **Elasticsearch / OpenSearch** | Send events to the customer's SIEM for search and dashboards. | Cluster URL, target index, authentication method, secure connection (TLS). |
| **Syslog (RFC 3164)** | Forward events to a Syslog server, including legacy systems. | Server address, port, secure connection (TLS). |
| **Object repository / data lake** | Store a copy of events for long-term retention and auditing. | Repository location and access credential. |

> The exact list shown in the catalog depends on the installed version and on what the platform team enabled in your environment. If a type you need does not appear, talk to the platform administrator.

## How to add a destination (administrator) {#como-adicionar-um-destino-administrador}

1. Open the **Route -> Destinations** menu.
2. Start creating a new destination.
3. **Choose the type** from the catalog (for example, Elasticsearch / OpenSearch or Syslog).
4. **Fill in the fields** of that type's form. Sensitive credentials (API key, username and password) are stored securely by the platform; you do not see the value after it is saved.
5. Check whether the connection should use **TLS** (recommended for any destination exposed on the network).
6. **Save** the destination. From then on it is available to receive events according to the rules defined in **Route -> Routes**.
7. Open the newly created destination and use **Test connection** to validate address, port and credential. The test sends no event.

After it is saved, the destination appears on the **Destinations** screen itself with its status. To start sending events to it, configure a rule that points to it in **Route -> Routes**.

:::caution[Test after saving, not before]
The **Test connection** button is on the destination's page, not on the creation form. Saving a destination does no harm: as long as no route points to it, nothing is delivered. So save, test, and only then create the route.
:::

### Price per GB (optional) {#preço-por-gb-opcional}

The form has a **Cost (FinOps)** block with two fields that **do not interfere with delivery** — no event changes path, format or speed because of them:

| Field | What to enter |
|-------|----------------|
| **Price per GB** | How much this destination charges per GB ingested (the contract value with the SIEM, the lake, etc.). |
| **Currency** | The three-letter code of that price's currency (for example, `USD` or `BRL`). |

The price only serves to convert volume into money on the **Volume & cost reduction** card: without it, the platform still shows how many bytes were avoided, but has no way to say how much that is worth. Converting into a monetary value is an **Enterprise** feature.

Leaving the field blank breaks nothing, and the card does not lie because of it: instead of showing "zero" — which would read as "we saved nothing" — it warns that the **price per GB is not configured** on the destination. If you want the number in money, fill in the price on each destination that charges by volume.

See [Volume & cost reduction](./reducao-de-volume.md) to understand what goes into this calculation.

## Delivery, resending and failure protection {#entrega-reenvio-e-proteção-contra-falhas}

You do not need to manage any of this manually, but it is useful to know what the platform does behind the scenes:

- **Batch sending** — events are sent in groups, not one by one, for better performance.
- **Resend queue** — if an event is rejected by the destination (for example, invalid credential or event too large), it goes to a resend queue instead of being lost. You track it and can reprocess this queue from the **Destinations** screen.
- **Protection against an unstable destination** — if a destination starts failing repeatedly, the platform pauses sending to it for a while and tries again later, avoiding an accumulation of errors.
- **Removal by identifier** — to fulfill privacy requests (LGPD), some destination types allow deleting specific events that have already been delivered.

## Troubleshooting {#resolução-de-problemas}

| Symptom in the interface | Probable cause | What to do |
|----------------------|----------------|-------------|
| "Test connection" fails with an authentication error | Incorrect API key, username or password. | Check the credentials and save again. |
| "Test connection" fails with a connection error / timeout | Wrong address or port, or the destination is unreachable over the network. | Check the address and port; confirm with the destination's owner that it is reachable. |
| Certificate-related error when using TLS | The destination's certificate is not trusted in the environment. | Confirm with the platform administrator; certificate adjustments are made in the environment. |
| Events stuck in the resend queue | The destination rejected the events or became unavailable. | Fix the cause (credential, format, availability) and reprocess the resend queue on the **Destinations** screen. |
| The resend queue does not reach zero right after you click reprocess | Normal with a large queue. Reprocessing works in batches of 500 events and reschedules the rest on its own, so it does not exceed the task's time limit. Watch the number: it should drop with each batch. |
| The resend queue **grows** during a reprocess | The destination is still refusing or unavailable. Reprocessing yields to new traffic when it finds the destination under protection, so the queue only starts dropping again after the root cause is resolved. Fix the destination first, use **Test connection** to confirm, and only then reprocess. |

## Adding a new destination type to the catalog {#adicionar-um-novo-tipo-de-destino-ao-catálogo}

Adding a new destination **type** to the catalog (for example, a service that is not in the list above yet) is not done through the interface. It is work for the platform team, which implements the connector and makes it available in a new version.

If you need to deliver events to a service that does not appear in the catalog, talk to the platform administrator to evaluate adding it. Configuring a destination of an **existing** type, on the other hand, is something you do yourself, on the **Route -> Destinations** screen, as described above.
