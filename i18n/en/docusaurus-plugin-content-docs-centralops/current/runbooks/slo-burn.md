---
sidebar_position: 4
title: "High latency: data arriving late"
description: "What to check when data takes a long time to reach destinations, what the latency card really measures, and how to react through the interface"
---

# High latency: data arriving late

This page helps when data is taking a long time to show up at the destination. Before investigating, you need to separate two things that are often confused, and that are **not** the same number:

| Concept | What it is | Does CentralOps measure it? |
|---|---|---|
| **End to end** | From the moment the event happens in the source product until it appears at the destination | **No.** It remains a legitimate business target ("the on-call team needs to see the alert within X minutes"), but today no platform screen shows this number |
| **Batch delivery to the destination** | How long CentralOps took to push an already-built batch to the destination | **Yes.** It is the **average latency (s)** card in **Route -> Destinations** |

:::warning[The card is not end to end]
The **average latency (s)** card's clock starts at **sending** the batch and stops when the destination responds. It includes splitting the batch into pieces and all retries. It does **not** include the time the event spent waiting at the source, nor collection, nor normalization.

The value is in **seconds**, not minutes. A card showing `2` means "batch delivery took 2 seconds", not "the data is 2 minutes late".
:::

In practice: if the team complains about end-to-end delay, the card alone neither confirms nor refutes the complaint. It answers a narrower question, "is the bottleneck on the way out to this destination?", and that is how it should be used.

## When to use {#quando-usar}

Use this guide in these day-to-day scenarios:

- A customer or internal team **reported that data is arriving late** at a destination (for example, the SIEM or data lake) and you need to find out whether the bottleneck is collection, normalization, or delivery.
- A specific destination shows an **average latency (s)** far above the others in **Route -> Destinations**.
- A destination's **resend queue** is growing, a sign that deliveries are failing or slow.

## How to read the latency card {#como-ler-o-cartão-de-latência}

Each destination has its own delivery latency, and one slow destination does not mean all are slow. As a starting point for reading the **average latency (s)** card:

| Destination's average latency | Reading |
|---|---|
| Below **2 s** | Normal. The destination accepts batches effortlessly |
| **2 to 10 s** | Acceptable for large batches or naturally slower destinations. Watch the trend |
| **10 to 30 s** | Investigate. It is usually a batch split into many pieces, a destination returning errors and forcing a retry, or a really slow destination |
| Above **30 s** | Strong sign of retries or a heavily split batch. Do not conclude "timed out" just from this number: the 30 s limit is **per piece sent**, and the number here is the sum of the whole batch. A batch in five fast pieces exceeds 30 s without any timeout having been hit |

:::note[These ranges are an initial reference, not a factory SLO]
The platform ships with no latency limit configured, and there is no automatic alert on this number. A destination that always delivers in 6 seconds is not defective. Measure each destination's baseline during a normal week and treat as a problem the **deviation from its own baseline**, not crossing the ranges above.
:::

To check the current value:

1. Open the **Route -> Destinations** menu and click the destination you want to investigate.
2. Look at the **average latency (s)** card: it is the batch delivery time for that destination.
3. Repeat for the other destinations and see whether one has far higher latency.

:::warning[A chart starting from zero is not a destination that became slow]
Until the update in which this measurement started being recorded, the latency series never received a single point: the card was permanently empty, for all destinations. The history before the update remains empty and will **not** be backfilled.

After updating, the chart starts from zero and grows only with new deliveries. A line rising from nothing in the first few days is the series filling up, not the destination degrading. Only compare against the baseline after accumulating a few days of data.
:::

:::note[The indicator is per destination]
Latency is measured **per destination**, at the moment of delivery. There is no
single "overall latency" number on the Pipeline Health screen. Compare the
destinations with each other, which is what points to the bottleneck.
:::

## Diagnosis step by step {#passo-a-passo-do-diagnóstico}

### 1. Confirm whether delivery is slow {#1-confirme-se-a-entrega-está-lenta}

In **Route -> Destinations**, open each destination and look at the **average latency (s)**, always comparing with that destination's baseline. A few seconds is expected; tens of seconds indicate retries. If the number is within normal for all destinations, delivery is **not** the bottleneck: the reported delay is before it, in collection or normalization, and you should go straight to step 3.

### 2. Find which destination is slow {#2-descubra-qual-destino-está-lento}

Compare each destination's **average latency (s)**:

- If only **one destination** stands out (for example, the SIEM at 25 s while the others stay at 1 to 2 s), the problem is concentrated in that destination. Go to the **The destination is slow** section.
- If **all destinations** are slow at the same time, the bottleneck is probably not any of them. Continue to the next step.

### 3. Find which stage is slow {#3-descubra-qual-etapa-está-lenta}

An event's journey has three stages, and only the last one is timed. For the first two you work with indirect signals:

| Stage | Available signal | Where to look |
|---|---|---|
| **Collection** | Time of the last successful collection, the **Data delay** (how old the most recent event brought in is), and recurring errors | **Collect -> Integrations** and **Overview -> Pipeline health** |
| **Normalization** | Events held in quarantine, new unmapped fields, error in the last run | **Overview -> Pipeline health** and **Normalize -> Mappings** |
| **Delivery to the destination** | Timed batch duration, in seconds | **Route -> Destinations** (admin only) |

:::note[There is no normalization stopwatch]
The **Pipeline Health** screen does not show "how long normalization took". It shows when the last successful collection was, the delay accumulated since then, the most recent error, the new fields detected, and how many events went to quarantine in the last 24 hours. Use these signals to infer where the time is going; do not look for a duration number the platform does not collect.
:::

## Causes and what to do {#causas-e-o-que-fazer}

### Cause 1: the source's collection is slow {#causa-1-a-coleta-da-origem-está-lenta}

Collection gets slow when the source product responds slowly, returns a very large volume of events at once, or is limiting the number of requests.

How to identify:

- In **Collect -> Integrations**, open the suspect integration and check the status and the time of the last collection. Slow collections or recurring errors indicate a problem at the source.
- In **Overview -> Pipeline health**, compare the two delays on the card. **Last collection in seconds with Data delay in hours** is the signature of a collection that runs without error and still does not beat the volume. In that case go straight to [Events arriving hours later](./collection-lag-backlog.md).

What you can do through the interface:

- **Source responding slowly:** increase the integration's collection interval, if this option is available on the integration screen. This reduces pressure on the source. Remember the side effect: data starts arriving with a larger gap between collections.
- **Very high event volume:** check with the customer/source whether the volume is expected. If a good part of this volume is discarded by routing rules, the cut is in the wrong place. Push it to the query made to the vendor with the [collection filter](../pipelines/collection-filters.md). When possible, also reduce what is sent from the source product itself (vendor-side filters).

When to escalate:

- If the source is applying a request limit and you cannot resolve it by adjusting the collection interval, **open a ticket for the infrastructure team**. Fine control of the collection pace is defined by the platform and is not exposed in the interface.

### Cause 2: normalization is slow {#causa-2-a-normalização-está-lenta}

Normalization gets slow when a product's mapping has many chained conditional rules or heavy transformations, making each event take longer to convert.

How to identify:

- In **Overview -> Pipeline health**, look for the combination: collection up to date (recent last collection, no accumulated delay) and normal delivery on the **average latency (s)** card, but the destination receiving less than expected. Quarantine rising in the same window reinforces the hypothesis that the problem is in conversion, not transport.

What you can do through the interface:

1. Open the **Normalize -> Mappings** menu and select the affected product's mapping.
2. In the mapping editor, **simplify the rules**: consolidate chained conditions into more direct rules and remove transformations that are not essential.
3. For fields that do not need transformation, use a default value instead of a long chain of conditions.
4. Before publishing, use the option to **test the mapping with a sample event** on the Mappings screen itself to confirm the result is still correct.

> Caching of repeated transformations to speed up normalization is on the roadmap. It is not yet available: do not count on this feature today.

### Cause 3: the destination is slow {#causa-3-o-destino-está-lento}

This is the most common cause when only one destination appears delayed. It happens when the destination is limiting reception (rejecting batches for excess), is overloaded, or does not respond. When the send queue for that destination grows, events pile up.

CentralOps has automatic protections for this:

- A **protection against unstable destinations**, which temporarily pauses sending when the destination stops responding, preventing one problematic destination's queue from contaminating the others.
- A **resend queue**, where events that could not be delivered go, so they can be resent when the destination returns to normal.

How to identify (admin only):

- In **Route -> Destinations**, locate the slow destination and check the health/delay indicator and the size of the send queue. A destination with a growing queue and delayed deliveries is the culprit.

What you can do through the interface (admin only):

1. In **Route -> Destinations**, confirm whether the **protection against unstable destinations** is active for that destination. This indicates that CentralOps has already detected instability and is holding the send.
2. When the destination responds again, **reprocess the resend queue** on the Destinations screen to resend the events that accumulated.
3. Contact the destination's owner (for example, the SIEM or data lake administrator) to check the reception limit and capacity. Often the solution is on the destination's side: increase ingestion capacity or lift the limit.

When to escalate:

- Adjusting the send pace to a destination, dedicating processing capacity to a specific destination (isolation), or increasing background processing capacity are **infrastructure team actions**. If a destination's queue does not go down even with the destination responding, **open a ticket for infrastructure/SRE** describing which destination is affected and since when.

## When latency suddenly rises {#quando-a-latência-sobe-de-repente}

If a destination's **average latency (s)** was stable (for example, around 1 second) and shot up at once (for example, to 25 seconds), follow this script:

1. **Confirm the scope:** in **Route -> Destinations**, see whether the delay is in one destination or all.
2. **Check collection:** in **Collect -> Integrations**, check whether any integration started failing or a volume of events far above normal came in (new customer, traffic spike).
3. **Check the destinations:** in **Route -> Destinations** (admin), see whether any destination became unavailable or started limiting reception. This is the sign that the **protection against unstable destinations** was triggered.
4. **Stabilize:** when the destination is back, **reprocess the resend queue** on the Destinations screen to drain the buildup.
5. **Escalate if necessary:** if the delay comes from overall volume or a processing bottleneck, and not from a single unstable destination, **open a ticket for the infrastructure team**. Increasing collection and background processing capacity is a platform action, done outside the interface.

> Increasing the amount of background processing (workers) and the platform's capacity is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## How to prevent it {#como-prevenir}

- **Note the baseline:** record each destination's typical **average latency (s)** over a normal week. It is against this number that comparing makes sense later; the ranges on this page are just a starting point.
- **Follow the trend:** regularly check the **average latency (s)** per destination in **Route -> Destinations** to notice degradation before it becomes an incident. There is no automatic latency alert on the platform; checking is manual, or done outside it by the infrastructure team, on top of the exported metrics.
- **Do not promise an end-to-end target that nobody measures:** if the contract or internal agreement speaks of "event visible in the SIEM within X minutes", agree now on how that number will be verified. Today it does not come from any CentralOps screen.
- **Plan capacity:** if the event volume grows consistently, anticipate the capacity increase with the infrastructure team.
- **Validate new destinations:** before putting a new destination into production, validate it in a test environment to understand its behavior under load.

## Next steps {#próximos-passos}

- **Monitor latency per destination:** go to **Route -> Destinations**. For the overall processing health, see [Pipeline Health](../operations/pipeline-health.md).
- **Check collection:** go to [Collectors](../pipelines/collectors.md).
- **Adjust a mapping:** go to [Mappings](../normalization/overview.md).
- **Configure destinations:** go to [Destinations](../outputs/destinations.md) (admin only).
- **Event routing:** go to [Routing](../outputs/routing.md) (admin only).
