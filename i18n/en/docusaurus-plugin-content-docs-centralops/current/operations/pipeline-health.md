---
sidebar_position: 6
title: Pipeline health
description: "Track collection by integration and delivery by destination: events per minute, lag, quarantine, and the retry queue, so you can act before losing data."
---

# Pipeline health

The **Pipeline health** screen shows, in a single panel, whether events are being **collected** from your integrations and **delivered** to the configured destinations, so you can detect problems before they turn into data loss.

You can find it in the **Overview → Pipeline health** menu.

## When to use it {#quando-usar}

- **Morning SOC round**: open the screen at the start of the shift to confirm that all collection and all delivery are healthy before starting the day.
- **"I stopped seeing events from a vendor"**: an analyst notices that alerts from a product have disappeared and needs to know whether the problem is in collection (stopped integration) or in delivery (destination down).
- **Risk of data loss**: a destination's retry queue is growing and the team needs to decide whether to act now or escalate to the administrator.

## Overview {#visão-geral}

The panel has **two sections**:

1. **Health by integration**: one card per integration with events per minute, lag, new fields detected, quarantined events, and status.
2. **Health by destination**: a list with the state and metrics of each configured output.

Both sections reflect collection over the last minute and the history of the last 24 hours.

## Health by integration {#saúde-por-integração}

### What each card shows {#o-que-cada-card-mostra}

| Field | Description |
|-------|-----------|
| **Name** | Name of the integration (e.g., "Sophos - Acme"). |
| **Status** | Healthy, Degraded, Unavailable, or Waiting for first collection. |
| **Events/min** | Average rate of events collected in the last 5 minutes (empty = no collection yet). |
| **Last collection** | How long ago the platform **last talked to the vendor** without error (`—` = never collected). It answers "is collection running?" and nothing more. |
| **Data lag** | How old the **most recent event that collection has already brought in** is. It answers "is what I am seeing from now or from yesterday?". **The row does not appear** when it cannot be measured (see below). |
| **Backlog** | Yellow label next to the status. It means the last cycle ended at the **per-cycle event ceiling**, that is, there was a queue left over for the next cycle. |
| **New fields (24h)** | How many FIELDS the vendor sent in the last 24h that the mapping does not use yet. It is not a count of events with errors. It is a sign that available context is being discarded. See [New fields (drift)](../pipelines/drift.md). |
| **Quarantine (24h)** | Events held back because of mapping failure, validation failure, or sensitive-data masking. |

### "When it ran" and "how old the data is" are different things {#quando-rodou-e-de-quando-é-o-dado-são-coisas-diferentes}

These are the two most confused numbers on the screen, and the difference between them is the origin of a real incident.

| | **Last collection** | **Data lag** |
|---|---|---|
| Question it answers | "Did the platform talk to the vendor just now?" | "How far into the vendor's past have we gotten?" |
| Resets to zero when… | Any cycle ends without error, **even if that cycle processed events from yesterday** | Only when collection actually catches up with the vendor's present |
| Gets high when… | Collection stopped, failed, or is paused | Collection is running, but **cannot keep up with the volume** |

:::warning[A collector 15 hours behind has already appeared as "Healthy"]
In July 2026, a Wazuh integration was processing events created **15 hours earlier** and the card showed **0 s lag** and **Healthy** status, because each cycle ended without error, and that was all the number measured. The SOC only found out when an analyst noticed the odd timestamps of the alerts at the destination.

**Data lag** exists precisely to close this blind spot. If it is in hours while Last collection is in seconds, collection **is working and yet you are seeing the past**. The full guide is in [Events arriving hours late](../runbooks/collection-lag-backlog.md).
:::

:::note[A missing row does not mean "up to date"]
The **Data lag** row **disappears from the card** when the platform cannot measure it: the vendor uses a position marker that is not a date (opaque pagination), or no cycle has recorded a position yet.

It disappears instead of showing `0` or `—` on purpose: both read as "everything is up to date", which is exactly the lie that caused the incident above. A missing row means **"I don't know"**, and the **Backlog** label keeps appearing even in these cases, since it is the only signal available for these sources.
:::

### Integration with several streams: the worst one counts {#integração-com-vários-fluxos-vale-o-pior}

An integration can collect more than one stream (for example, detections and audit). The card's **Data lag** and **Backlog** are always those of the **worst stream**: the most delayed one, and "yes" if any of them hit the ceiling.

It is neither an average nor a sum, and the reason is practical: in an average, a stream 15 hours behind disappears behind three streams that are up to date, which is the exact shape of the incident. The card answers "is this integration's pipeline up to date?", and the answer is no if any stream is not.

**Last collection**, by contrast, is that of the stream that collected **most recently**. They are different questions: one asks "did any collection finish just now?", the other "how far have we gotten?".

### How to read the status {#como-ler-o-status}

The status is decided **in order**: the first rule that applies wins, and the following ones are not even evaluated.

| Order | Status | When it appears |
|---|---|---|
| 1 | **Waiting for first collection (gray)** | The integration has never collected successfully. There is no metric to judge. |
| 2 | **Unavailable (red)** | The last **successful collection** was **more than 5 minutes ago**, **or** there were **3 or more consecutive** collection failures. |
| 3 | **Degraded (yellow)** | **Confirmed backlog** (both conditions below), **or** there is a **recorded error**. In both cases collection has not stopped, but something is not right. |
| 4 | **Healthy (green)** | None of the cases above. |

Since evaluation follows this order, an integration that has a recorded error **and** a collection delay above 5 minutes appears as **Unavailable**, never as Degraded.

### Confirmed backlog requires BOTH conditions {#backlog-confirmado-exige-as-duas-condições}

For the card to turn yellow because of backlog, both things must be true at the same time:

1. The last cycle ended at the **per-cycle event ceiling** (a queue was left), **and**
2. the **Data lag of that same stream** is above **30 minutes**.

Neither one alone is enough, and this is not rigor for its own sake:

- **High data lag, ceiling not reached** = a stream with no events in the period. The marker stays still on purpose, and that is normal. If this turned the card yellow, half the fleet (every quiet stream) would be yellow and the indicator would be ignored by the first week.
- **Ceiling reached, no data lag** = a spike that the ceiling absorbed within the window, that is, the ceiling doing exactly what it exists to do.

The 30 minutes correspond to about **ten consecutive cycles hitting the ceiling without regaining ground**. A spike that drains in one or two cycles lights up nothing. The collector in the incident that originated the indicator was 15 hours behind, thirty times the limit.

:::info[Backlog is yellow, not red, and the difference is your reaction]
**Red** means "stopped collecting", and the reaction is credentials, network, token.
**Yellow because of backlog** means "collecting, but late", and the reaction is different: reduce what is collected with a [collection filter](../pipelines/collection-filters.md), or ask the platform administrator for more capacity.

A stream that is **stopped and late** falls first under rule 2 (failures or collection delay) and appears red anyway.
:::

There are therefore **two time limits** on the screen, and they measure different things: **5 minutes** of Last collection ("stopped collecting") and **30 minutes** of Data lag ("is falling behind"), the latter only counting together with the ceiling being reached.

:::info[Quarantine and new fields do not change the card color]
The **Drift (24h)** counters, the new fields, and **Quarantine (24h)** appear on the card, but they are **informational**: neither one enters the status calculation. A quarantined event, by itself, does not turn the card yellow; a thousand new fields do not turn the card red.

This matters especially now: new-field detection now compares **path by path** within the event, and the counter went up significantly in several integrations. If a card turned yellow or red, the cause is collection delay, a collection error, or confirmed backlog, not the number of new fields.
:::

### Filter integrations {#filtrar-integrações}

Use the buttons above the cards:

- **All**: shows all of them (default).
- **Healthy**: only the green ones.
- **With problems**: groups everything that is not green: Degraded, Unavailable, and Waiting for first collection.

### Investigate an integration with a problem {#investigar-uma-integração-com-problema}

1. Click the integration's card to open the details panel.
2. In the panel you see:
   - The last recorded error (e.g., "401 Unauthorized", "429 Too Many Requests").
   - The collection chart for the last 24 hours.
   - The history of new fields and quarantine.
   - The actions to **pause** or **resume** collection.
   - The action to **test the connection** again.

**Example: stopped integration**

1. The card is red: **Last collection** is over 5 minutes, or there were 3 consecutive failures.
2. Open the details and read the last error.
3. If it is **"401 Unauthorized"**, the credentials expired. Go to the **Collect → Integrations** menu ([Integrations](../integrations/overview.md)), open the integration, and update the credentials.
4. If it is **"429 Too Many Requests"**, the vendor rate-limited the calls. The collection frequency is set in the integration's configuration; reduce it if the error persists.
5. Use **test the connection**. If it passes, it was a transient error: click **resume**.

## Health by destination {#saúde-por-destino}

### What a destination is {#o-que-é-um-destino}

A destination is an output configured to receive the routed events: Wazuh, Splunk, Elastic, Syslog, S3, among others.

Each destination is **independent**: the failure of one does not affect the others. While a destination is down, events are kept in the **retry queue** and are delivered as soon as it comes back, with no loss.

### What the destination list shows {#o-que-a-lista-de-destinos-mostra}

Open the **Health by destination** section to see each output:

| Field | Description |
|-------|-----------|
| **Name** | Name of the destination (e.g., "Default Wazuh", "Splunk Prod"). |
| **Status** | Healthy, degraded, with problems, or disabled. |
| **Events/s** | Events sent per second in the last hour. |
| **Volume** | Throughput in bytes per minute in the last hour. |
| **Retry queue** | Number of events waiting to be redelivered after a failure. |
| **Destination protection** | Indicates whether automatic protection against an unstable destination is active. |

### How to read the status {#como-ler-o-status-1}

- **Healthy (green)**: destination connected, normal send rate, no recent failures.
- **Degraded (yellow)**: high latency, a growing retry queue, or sporadic disconnections.
- **With problems (red)**: destination down, persistent failures, or many events in the retry queue.
- **Disabled (gray)**: destination disabled; it does not receive events.

### Protection against an unstable destination and the retry queue {#proteção-contra-destino-instável-e-fila-de-reenvio}

When a destination starts failing repeatedly, CentralOps automatically activates **protection against an unstable destination**: instead of insisting on a destination that is down, new events are diverted to the **retry queue**.

- While protection is active, events keep flowing safely to the retry queue, without being lost.
- CentralOps tests the destination periodically on its own. When it starts responding again, protection is turned off and the events in the retry queue are delivered automatically.
- You do not need to turn this protection on or off, because it is automatic. Your job is to fix the root cause (credential, certificate, network) so the destination comes back.

### Investigate a destination with a problem {#investigar-um-destino-com-problema}

1. Click the destination's card to open the details.
2. In the panel you see:
   - The latest failures, with error message and time.
   - The redelivery rate.
   - The send history for the last 24 hours.
   - The action to **reprocess the retry queue**.
   - The actions to **disable** or **enable** the destination.

**Example: destination down**

1. The destination is red and marked as disconnected.
2. Open the details and read the error (e.g., "Connection refused", "TLS certificate expired").
3. If it is a Splunk-type destination, confirm the token and the destination address with the owner.
4. If it is a network, certificate, or firewall problem between CentralOps and the destination, talk to the platform administrator or the network team; those adjustments are outside the CentralOps interface.
5. Once it is fixed, protection is turned off automatically within a few seconds. Use **reprocess the retry queue** to deliver the events that accumulated.

## Step-by-step use cases {#casos-de-uso-passo-a-passo}

### Morning round {#ronda-matinal}

1. Open **Overview → Pipeline health**.
2. Are all integrations green? Collection is running.
3. Glance at the **Data lag** of each card, even the green ones: it is the number that tells you whether what you are seeing is from now. Minutes are fine; hours **with the Backlog label**, investigate. Hours **without** Backlog means a source with no events in the period, which is normal on streams with a [collection filter](../pipelines/collection-filters.md) turned on.
4. Are all destinations green? There is no risk of losing events.
5. Any yellow or red: click the card to investigate.

### "Events are arriving hours late" {#os-eventos-estão-chegando-com-horas-de-atraso}

1. Compare the two lags on the card: **Last collection** in seconds and **Data lag** in hours is the classic signature, where collection runs but cannot keep up with the volume.
2. Check whether the card shows **Backlog**. If it does, the collector ends each cycle at the ceiling and a queue is left over.
3. If so, the way forward is to reduce the volume collected at the source (see [Collection filter](../pipelines/collection-filters.md)) or ask the administrator for more capacity.
4. The full diagnosis, with the step by step and the emergency lever, is in [Events arriving hours late](../runbooks/collection-lag-backlog.md).

### "I don't see events in Wazuh" {#não-vejo-eventos-no-wazuh}

1. Check whether the source integration is green (collecting).
2. **If it is collecting but Wazuh is not receiving:**
   - Check whether the Wazuh destination is green.
   - If it is red, protection is probably active, the retry queue is full, or there is a certificate problem.
   - Fix the cause and use **reprocess the retry queue**.
3. **If the integration is red (not collecting):**
   - Look at the last error (401? 429? timeout?).
   - Test the connection. If it fails because of credentials, update them in **Collect → Integrations**.

### "Events in quarantine" {#eventos-em-quarentena}

1. The integration card shows "Quarantine (24h)" greater than zero.
2. Open the details to see the recent events.
3. Common cause: a required field of the normalization schema was missing, or the vendor sent an invalid value.
4. Go to the **Normalize → Quarantine** menu to review, reprocess, or discard these events. See [Quarantine](./quarantine.md).

### "A destination's retry queue is growing" {#a-fila-de-reenvio-de-um-destino-está-crescendo}

1. The destination is yellow or red and the retry queue passed 100 events.
2. Open the details to see the latest failures.
3. If protection against an unstable destination is active: fix the cause at the destination (expired token? wrong address?) and wait for protection to turn itself off.
4. If protection is not active but the queue keeps growing, the destination may be slow or limiting the receive rate. This kind of adjustment to timeout and send limit is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.
5. Use **reprocess the retry queue** when the destination is healthy again.

## Limitations {#limitações}

- **Refresh**: metrics refresh every 1 to 2 minutes; it is not real time.
- **History**: the card shows only the last 24 hours. For long-term trends, export the events to an analytics destination.
- **Data lag**: it exists only for sources whose collection position is a date. Sources with opaque pagination simply do not show this row; this is not a defect.
- **No lag history**: Data lag is the value **right now**. The screen does not keep its curve; to follow the trend, use the exported metric `collector_watermark_lag_seconds` (see [Observability](./observability.md)).
- **Access**: operators see all metrics. Administrators also see the detailed errors and the corrective actions.

## Next steps {#próximos-passos}

- **Integration with a problem?** Go to **Collect → Integrations** ([Integrations](../integrations/overview.md)).
- **Events arriving hours late?** See [Events arriving hours late](../runbooks/collection-lag-backlog.md) and [Collection filter](../pipelines/collection-filters.md).
- **Event in quarantine?** Go to **Normalize → Quarantine** ([Quarantine](./quarantine.md)).
- **Want to route events selectively?** Go to **Route → Routes** ([Routing](../outputs/routing.md)).
- **Want to set up new destinations?** Go to **Route → Destinations** ([Destinations](../outputs/destinations.md)).
