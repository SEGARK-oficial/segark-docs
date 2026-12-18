---
sidebar_position: 1
title: Dashboard
description: "Near-real-time indicators for collection, normalization, routing, and delivery: pipeline funnel, EPS, quarantine, and resend queue per destination."
---

# Dashboard

The Dashboard is the first screen of the platform (**Overview -> Dashboard** menu). It gathers in one place the indicators that show whether events are **arriving** from your sources, being **normalized** correctly, and being **delivered** to the configured destinations.

The screen tracks two ends of the flow:

- **Input (collection):** health of the integrations, event ingestion rate, and events held back for correction.
- **Output (delivery):** active destinations, delivery rate per destination, and events that could not be delivered and are waiting to be resent.

A Viewer sees all the indicators. An administrator also sees the shortcuts to reprocess resends, adjust routing, and operate destinations.

## When to use {#quando-usar}

- **SOC morning check-in:** at the start of the shift, open the Dashboard to answer "did events keep flowing overnight?" and "did any source stop sending data?".
- **During an incident:** quickly confirm whether an event spike is real (and not a collection failure) and whether events are reaching the destinations where the team investigates.
- **Delivery check:** after configuring or changing a destination, check that events are flowing again and that the resend queue is not growing.

## Input indicators (collection) {#indicadores-de-entrada-coleta}

### Pipeline funnel {#funil-do-pipeline}

An end-to-end view of the flow: how many events were **collected**, **normalized**, **routed**, and **delivered** in the current window. A sharp drop between two stages shows where to investigate — for example, many events collected but few normalized point to Quarantine; many routed but few delivered point to a destination with a problem.

The indicator cards summarize the same story:

| Indicator | What it shows |
|---|---|
| **Ingestion (EPS)** | Events per second coming in from your sources. |
| **Mapping coverage** | Ratio between the fields the mapping uses and the total observed (used + newly detected). A dip right after an update usually means the vendor started sending new fields, not that the mapping got worse. |
| **Quarantine 24h** | Rate (or volume) of events held back due to normalization errors. |
| **Routed (/min)** | Events processed by the routing rules and the percentage dropped. |
| **Destinations** | How many destinations are healthy relative to the total. |
| **Active sources** | How many integrations are collecting and how many show errors. |

### Event rate {#taxa-de-eventos}

A chart with the volume of events processed per minute over the last 24 hours. Spikes may indicate an attack in progress or a historical re-collection (re-collection of old data) that has just started.

### Collection health {#saúde-da-coleta}

A summary of the state of your integrations. Click to open the per-source breakdown in **Collect -> Integrations**.

| Color | Situation |
|---|---|
| Green | All sources active and collecting normally |
| Yellow | At least one source with a minor problem (e.g., rate limit reached, credential close to expiring) |
| Red | An important source stopped for several minutes |

### Events in quarantine {#eventos-em-quarentena}

The number of events held back because they could not be interpreted or mapped (for example, after a vendor API change). Click to open the **Normalize -> Quarantine** screen and work through the queue.

| Color | Range | Reading |
|---|---|---|
| Green | 0 | No errors; the mappings are working |
| Yellow | Few events | Review the mapping if the number keeps rising |
| Red | Many events | Probably a change in the source format; handle with priority |

More details in [Quarantine](./quarantine.md). This queue is different from the output resend queue described below.

### Latest normalized events {#últimos-eventos-normalizados}

A list of the most recent events, with time, source, severity, and a short title. Click an item to expand it and see the full event content (read-only).

## Output indicators (delivery) {#indicadores-de-saída-entrega}

### Destinations and aggregate health {#destinos-e-saúde-agregada}

Shows how many destinations are active and the overall delivery state. Click to open **Route -> Destinations**, where each destination has its own indicator. (The **Destinations** screen appears only for administrators.)

| State | What it means |
|---|---|
| Healthy | Connection OK and no failures in the last 24h |
| Degraded | Connection OK, but there are events waiting to be resent |
| Unavailable | Destination temporarily blocked by the unstable-destination protection, after repeated failures |
| Disabled | Inactive destination |

> The **unstable-destination protection** automatically pauses sending to a destination that keeps failing, so errors do not pile up. When the destination responds again, sending resumes.

### Delivery rate per destination {#taxa-de-entrega-por-destino}

A table with the most active destinations in the last 24h, showing the destination name and type (for example, Wazuh, Splunk, Sentinel, S3), the volume delivered, and the current state. Click a destination to see the health details and the resend queue.

### Resend queue {#fila-de-reenvio}

The total number of events that **could not be delivered** to a destination and are waiting for a new attempt.

| Color | Range | Reading |
|---|---|---|
| Green | 0 | Everything is being delivered normally |
| Yellow | Few events accumulated | Check the affected destination and drain the queue |
| Red | Many events accumulated | Investigate with priority (expired credential, destination down, network) |

Click to open the queue and filter by destination and error type (for example, invalid credential, timeout exceeded, destination temporarily blocked).

### Active routes {#rotas-ativas}

Shows how many routing rules are active and the volume of events that passed through each in the last 24h. If there are no active rules, events go to the destination marked as the organization's default — and, in its absence, go to the resend queue instead of being lost.

Click to open **Route -> Routes**, where you can adjust the conditions and destinations of each route. (The **Routes** and **Data flow** screens appear only for administrators.)

> There is no global on/off switch for routing: route rules are always the dispatch path for events. What you turn on or off is each individual route, on the **Route -> Routes** screen.

## Workflows {#fluxos-de-trabalho}

### Quick input investigation {#investigação-rápida-de-entrada}

1. Open **Overview -> Dashboard**.
2. Look at the **pipeline funnel** and the **event rate** and check for unexpected spikes or drops.
3. Check **Collection health** to identify the source with the problem.
4. Review **Latest normalized events** to identify the source and the pattern.
5. If many events are in quarantine, go to [Quarantine](./quarantine.md).
6. To investigate specific events, search in the destination that received them. See [where to search events](./search.md).

### Delivery check {#verificação-de-entrega}

1. Look at **Destinations and aggregate health**. Is any destination unavailable?
2. If so:
   - Open **Route -> Destinations** and select the destination.
   - Use the test connection action to validate connectivity and the credential.
   - If the test fails, rotate the credential or contact the destination owner. See [Operate destinations](../outputs/destination-operations.md).
3. If the resend queue is above zero:
   - Open the queue and identify the predominant error type.
   - Invalid credential: rotate the destination credential.
   - Timeout or blocked destination: wait for the automatic resume and test the destination again.
   - Then reprocess the resend queue on the Destinations screen. See [Operate destinations](../outputs/destination-operations.md).

### Continuous monitoring {#monitoramento-contínuo}

- **Start of shift:** check the **pipeline funnel** and **collection health** to know whether events flowed normally overnight; for detection triage, go to **Detect -> Detections**.
- **Throughout the day:** check that the event rate is within normal range, that all destinations are healthy, and that the resend queue is not growing.
- **Warning sign:** if the resend queue starts to grow or destinations move to Degraded/Unavailable, investigate immediately — it is usually an expired credential, the network, or a destination that is down.

## Limitations {#limitações}

- The Dashboard shows only the **last 24 hours**. For other time windows, search in the destination. See [where to search events](./search.md).
- Data is updated approximately **every minute**, not instant real time.
- Aggregations are per source (input) and per destination (output). For custom breakdowns, for example by vendor or by organization, search in the destination. See [where to search events](./search.md).

## Next steps {#próximos-passos}

- **Many events in quarantine?** Go to [Quarantine](./quarantine.md) and then to the [normalization troubleshooting guide](../normalization/troubleshooting.md).
- **Destination unavailable or resend queue growing?** Go to [Operate destinations](../outputs/destination-operations.md).
- **Adjust routing rules?** Go to [Routing](../outputs/routing.md).
- **Advanced search and history?** See [where to search events](./search.md).
