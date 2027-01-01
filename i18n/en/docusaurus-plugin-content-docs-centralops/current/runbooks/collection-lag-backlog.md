---
sidebar_position: 3
title: "Events arriving hours late"
description: "Collection with no errors, but events hours behind: confirm the backlog, measure how much is disposable, and choose between filtering at the source, waiting, or skipping."
---

# Events arriving hours late

This runbook covers a specific symptom: **collection is working, with no errors, and yet events reach the destination hours late**.

It is different from "the integration stopped collecting" (see [Active integration is not collecting](./scheduler-stuck.md)) and different from "the destination is slow" (see [High latency](./slo-burn.md)). Here collection moves — just slower than the clock.

## When to use {#quando-usar}

- An analyst notices that the alerts in the destination have timestamps from **hours ago**, even though they keep arriving.
- The integration card in **Pipeline Health** shows **Last collection seconds ago** and **Data lag of hours**.
- The card turned yellow with **Backlog** flagged.
- The `collector_cycles_skipped_locked_total` metric is rising steadily.

## The signature of the problem {#a-assinatura-do-problema}

Each collection cycle has an **event cap**. It exists so that a spike does not trap the collector in an endless cycle. When the source volume is bigger than that cap, cycle after cycle, the collector advances — but too slowly.

The incident that gave rise to this runbook (July 2026, Wazuh integration):

| Signal | Value |
|---|---|
| Events accumulated waiting for collection | **2,906,255** |
| Of those, discarded right afterward by routing | **97.6%** |
| Position of the collection cursor | **15 hours** back |
| Advance speed | **0.47×** the clock — the lag grew ~32 min/hour |
| Status on screen | **Healthy**, lag 0 s |

Collection was spending each cycle's budget carrying events that the routing rule threw away right after. The cap was on the wrong side of the funnel.

:::danger[A lag that grows never resolves itself]
At 0.47× the clock, the collector **loses 32 minutes every hour**. Waiting does not help: without intervention, the 15-hour lag would be 24 hours the next day. If step 2 shows a speed below 1×, treat it as an incident, not as a queue that drains.
:::

## Step 1: confirm it is data lag, not collection lag {#passo-1-confirme-que-é-atraso-de-dado-não-de-coleta}

Open **Overview → Pipeline health** and look at the two numbers on the card:

| Last collection | Data lag | Reading |
|---|---|---|
| Seconds | Seconds or minutes | Everything is up to date. The reported delay is elsewhere — see [High latency](./slo-burn.md). |
| Seconds | **Hours** | **This is the runbook.** Collection runs and does not beat the volume. |
| Minutes or more | Any | Collection stopped or is failing. See [Active integration is not collecting](./scheduler-stuck.md). |
| Seconds | the line does not appear | Not measurable for this source (the collection position is not a date). Go on to step 2 anyway, using the **Backlog** label. |

:::warning[A recent last collection is not a certificate of health]
"Last collection" measures **when the platform last talked to the vendor without error**. A cycle that fetched yesterday's events and ended well resets this number just the same. That is exactly why a collector 15 hours behind spent weeks showing **0 s / Healthy**.
:::

## Step 2: confirm the backlog and measure the speed {#passo-2-confirme-o-acúmulo-e-meça-a-velocidade}

A high **Data lag**, by itself, **does not prove a backlog**: a stream with no events in the period keeps its collection position still on purpose, and that is normal. What proves a backlog is the combination with the cycle cap.

1. Check whether the card shows **Backlog**. Flagged = the last cycle ended at the cap, that is, queue was left over.
2. Note the **Data lag** and repeat the reading **one hour later**:
   - **Decreased** → the collector is recovering. Estimate the remaining time and decide whether you can wait.
   - **Same** → the collector is tied with the source. It will never catch up on its own.
   - **Increased** → the collector is losing ground. Go to step 3 now.
3. If you have access to metrics, confirm with the same pair:
   - `collector_watermark_lag_seconds` — the curve of the real lag; it is its slope that matters, not the value.
   - `increase(collector_cycles_skipped_locked_total[1h])` — cycles skipped because the previous one was still running. Consistently greater than zero means **the cycle now takes longer than the scheduled interval**, which is the operational definition of "can't keep up".

:::note[Skipped cycles are protection, not loss]
When a cycle takes longer than the scheduled interval, the next one is **skipped**. This is correct: the running cycle advances the collection position and the next one resumes from where it stops. Before this lock, two or three cycles ran at the same time over the **same** position, fetching **the same events** — duplicate work that advanced nothing and also pressured the source, making each cycle slower.
:::

## Step 3: find out how much of the volume is disposable {#passo-3-descubra-quanto-do-volume-é-descartável}

This is the question that decides the rest. If most of what is being collected is discarded right after, you do not have a capacity problem — you have a problem of **where the discard happens**.

1. Open **Route → Routes** and read the rules that apply to this integration.
2. Identify the ones that **discard** by severity, type, or vendor.
3. Estimate the proportion: if a rule discards everything below a given severity, that is the slice being carried for nothing. In the incident, it was 97.6%.

What you find here points the way:

| You found | Path |
|---|---|
| Most of the volume is discarded by routing | **Step 4** — collection filter. It is the right lever and the fastest. |
| Almost everything collected is delivered | The bottleneck is capacity, not waste. Contact the platform administrator to assess collector sizing. |
| The source had a one-off spike (import, mass scan) | It may just be a matter of waiting — as long as step 2 shows the lag **decreasing**. |

## Step 4: turn on the collection filter {#passo-4-ligue-o-filtro-de-coleta}

Push the cut that routing already makes into the query to the vendor. Each cycle's cap is then spent on events that will actually be delivered.

The procedure, the Wazuh level table, and the fidelity caveats are in **[Collection filter](../pipelines/collection-filters.md)**. In short:

1. **Collect → Integrations**, open the integration to edit, **Collection filters** section.
2. Configure the filter mirroring the discard rule you already have (for Wazuh: minimum level **7** is equivalent to discarding Informational and Low severity).
3. Save. It takes effect from the next cycle.
4. Go back to Pipeline Health and follow the **Backlog** label: when it disappears, collection has caught up with the present.

:::warning[After turning on the filter, stop measuring success by Data lag]
It drops while the backlog drains — and then **stops, or goes up again**, even with collection up to date. The collection position advances to the last event **that passed the filter**, and a cycle with no event above the cut keeps the position still on purpose. An aggressive filter produces exactly this sparse stream.

That is why the criterion becomes the **Backlog** label: it appears when the last cycle ended at the cap, that is, when **work was left for the next cycle**. When it disappears, collection has caught up with the present.

Note that these are two different things on the same screen: the **label** reflects only the cap; the **card turning yellow** requires the pair — cap reached **and** lag above 30 minutes on the same stream. A stream can show the label without the yellow card (small backlog, being drained) and can have high lag **without** the label (silent source, not delayed collection). Details in [Collection filter](../pipelines/collection-filters.md#confira-se-surtiu-efeito).
:::

:::warning[The filter does not recover the past and does not return what it skips]
The filter acts on the following queries. The backlog that already exists **still has to be drained** — the filter only makes the draining much faster, because each cycle now brings only what matters.

And whatever is filtered **never enters the platform**: it does not appear in live capture, does not generate a new field in Drift, and is not available for a future route. The events remain in the source Wazuh. Read the fidelity section in [Collection filter](../pipelines/collection-filters.md) before turning it on.
:::

## Step 5 (emergency): skip the backlog {#passo-5-emergência-pular-o-backlog}

Reserved for when the lag is too big to drain and **seeing the present is worth more than recovering the past** — for example, an on-call shift blind to what is happening right now.

**There is a button for this — do not touch the database or Redis.** In **Collect → Collectors**, find the row for that integration and that stream, click **Reset**, and confirm at **Reset cursor?**. It is a **platform administrator** action; for other profiles the call is refused.

The button deletes the collection position in **both** places where it lives — the database (source of truth, used on cold boot) and Redis (fast path, read every cycle) — in a single operation. This is exactly the pair that must go down together: a cycle that still found the old position in Redis would rewrite it into the database on top, and the reset would have been useless.

:::danger[Reset deletes more than the collection position]
It removes the **entire** state row of that `(integration, stream)`, not just the cursor. Gone with it are the **accumulated total of collected events**, the time of the **last successful collection**, the **last error**, and the **consecutive failures** count.

Until the next cycle writes the row again, the stream **disappears from the Collectors screen** and, if it is the only stream of that integration, the card in Pipeline Health goes back to **Unknown** — the "never collected" state. Before clicking, write down the numbers you plan to compare later.
:::

:::warning[It does not jump to the present — it restarts at the vendor's default lookback]
Re-collection does **not** start from "now". With no saved position, the collector restarts from that vendor's default point: in Wazuh (detections), **1 hour ago**.

Two consequences:

- **What is left behind is everything between the old position and that 1 hour** — that interval stops being collected.
- **The last hour is read again.** If the position was already close to the present, that hour had already been delivered: deduplication absorbs the repeats as long as the event is within the configured dedupe window, but some may be resent to the destination. In this runbook's scenario — collector hours behind — there is no overlap: that hour had not been collected yet.
:::

:::note[If Redis is down at that moment, the reset "succeeds" with no effect]
The Redis cleanup is **best-effort**: if it is unavailable at that instant, the API still responds with success and the screen still shows **Cursor reset**, but the old position survives on the hot path and the next cycle resumes from where it was.

The same goes for a cycle that was already running when you clicked: when it finishes, it writes its own position over it. Reset does not interrupt a cycle in progress.

How to tell: after the next cycle, the **Data lag** must have dropped to at most about one hour. If it stays at the previous hours, the reset did not take — repeat it, preferably right after a cycle ends.
:::

After skipping:

1. Confirm in Pipeline Health that the **Data lag** dropped to **about one hour or less** (and not to zero — see above for where re-collection restarts).
2. **Turn on the collection filter** (step 4) before anything else. Without it, the backlog builds up again for the same reason and you will have to skip again.
3. If the skipped period is needed later, it only comes back through **[backfill](../pipelines/backfill.md) with the filter off** — and a backfill of an interval of hours at high volume is not fast. Plan it outside peak hours.

## If an alert brought you here {#se-você-chegou-aqui-por-um-alerta}

- `CentralOpsCollectionStopped`: open the integration and read the last error. Fix the credential, the permission, or the network. Do not use **Reset** before that: it restarts from a recent point and skips what was not read.
- `CentralOpsCollectionLagHigh`: follow steps 1 to 4 on this page.
- `CentralOpsRawProcessorLagHigh`: processing cannot keep up with the input. Add `collector-raw-processor` replicas. Events wait for up to 24 hours.
- `CentralOpsRawProcessingRetrying`: check that Postgres, Redis, and Kafka are up. Nothing is lost while the queue lasts (24 hours).
- `CentralOpsSyslogDroppingEvents`, `CentralOpsSyslogSpoolFilling`: see [If the broker goes down](../integrations/syslog-receiver.md#se-o-broker-cair) and [UDP bursts](../integrations/syslog-receiver.md#rajadas-em-udp).
- `CentralOpsSyslogReceiverSilent`: check that the `syslog-receiver` container is up and read its log.
- `CentralOpsEdgeAgentSilent`: check that the agent's server is on, has network, and can reach CentralOps over HTTPS. On it, read `journalctl -u centralops-agent`. What it already received is stored on disk.
- `CentralOpsEdgeAgentDroppingEvents`: open the agent on the screen and look at the queue. If it is full, the problem is the connection to CentralOps. If it is empty, it was a UDP burst: use TCP on the device. See [What can be lost](../integrations/collection-agent.md#o-que-pode-se-perder).

Two causes of stopped collection were fixed in 2.31.0: an event that is too large and an expired search in Sophos. If one of them stopped your collection, upgrade and do not use **Reset**. It resumes where it left off.

## How to prevent it {#como-prevenir}

- **Include Data lag in the morning check, always read together with the Backlog label.** It is the only number that exposes a collector that runs without errors and is in the past — but by itself it does not distinguish that from a source that is simply silent, and on a stream with a collection filter silence is normal. See [Pipeline Health](../operations/pipeline-health.md).
- **Whenever you create a routing rule that discards a lot of volume, ask whether the cut fits in collection.** Discarding in routing saves delivery; filtering in collection saves transport. If the discard is large, the right saving is the second.
- **Turn on the ready-made alerts.** They tell a late collection apart from a source that is just quiet. See [Ready-made alerts](../operations/observability.md#alertas-prontos).
- **After connecting a new high-volume source**, check the Data lag in the first 24 hours: that is when the mismatch between volume and cycle cap shows up.

## Next steps {#próximos-passos}

- **[Collection filter](../pipelines/collection-filters.md)** — the lever that solves the common case.
- **[Pipeline Health](../operations/pipeline-health.md)** — what each indicator on the card measures.
- **[Active integration is not collecting](./scheduler-stuck.md)** — when collection has truly stopped.
- **[High latency](./slo-burn.md)** — when the bottleneck is in delivery to the destination.
