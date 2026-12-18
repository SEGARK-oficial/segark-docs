---
sidebar_position: 4
title: Backfill (historical recollection)
description: Re-collect old events from an integration to cover gaps or bring in history, preserving the original time, with pause, resume and speed adjustment.
---

# Backfill (historical recollection)

Backfill re-collects old events from an integration and reprocesses them through the platform, as if they had arrived at that moment. Use it to fill periods when collection was stopped or to bring in history for a newly added integration.

The original date and time of each event are preserved — backfill does not "stamp" events with the current time.

## When to use {#quando-usar}

### Case 1: an integration's collection was stopped {#caso-1-a-coleta-de-uma-integração-ficou-parada}

The Sophos integration stopped collecting for 2 hours (for example, expired credentials). After fixing access, you want to recover the events from those 2 hours that did not come in.

**What to do:** run a backfill covering the period when collection was stopped.

### Case 2: new integration, but you want the recent history {#caso-2-integração-nova-mas-você-quer-o-histórico-recente}

You just added the Sophos integration today, but you need the events from the last 7 days to have context in investigations.

**What to do:** run a backfill covering the last 7 days.

### Case 3: bring in history for a period under investigation {#caso-3-trazer-histórico-para-um-período-sob-investigação}

During an inquiry, you realize you need a vendor's events for a specific interval last month that have not been collected yet.

**What to do:** run a backfill only for the relevant date range.

## How to start a backfill {#como-iniciar-um-backfill}

1. Go to the **Collect -> Integrations** menu.
2. Open the integration you want to re-collect history from.
3. Start a backfill on the integration's own screen.
4. Enter the interval and the speed (see below) and confirm the start.

> Backfill is an administrator operation. If you do not see the option on the integration screen, ask a platform administrator.

### Date range {#intervalo-de-datas}

| Field | What to enter |
| --- | --- |
| Start date/time | From when to re-collect events. |
| End date/time | Until when to re-collect events. |

- **Limit in the past:** depends on how long the vendor keeps history. Sophos, for example, usually keeps about 90 days. You cannot re-collect beyond what the vendor still makes available.
- **Future:** choosing dates in the future is not allowed.

### Recollection speed {#velocidade-da-recoleta}

You set the maximum recollection speed (how many requests per second the platform makes to the vendor):

- **Slower:** collects more slowly, but puts less pressure on the vendor's API. A good choice if the vendor is sensitive to volume.
- **Faster:** finishes sooner, but increases the risk of the vendor rejecting requests for too many calls.
- **Default:** an intermediate, balanced value.

If you do not know the best value, start with the default and adjust based on behavior (see [Adjusting the speed](#ajustar-a-velocidade)).

## What you see during the backfill {#o-que-você-vê-durante-o-backfill}

After you start it, the recollection runs in the background. You can close the page: it keeps going even without you watching.

While it runs, the platform:

1. Collects the vendor's events within the chosen interval, respecting the defined speed.
2. Normalizes each event with the integration's current mapping. Events that cannot be normalized go to **Quarantine**.
3. Delivers the normalized events to the destinations, following the same rules as normal collection (see [Destinations and delivery](#destinos-e-entrega)).

At the end, the platform indicates that the backfill is complete and how many events were imported.

## Tracking progress {#acompanhar-o-progresso}

Track the recollection on the **Overview -> Pipeline health** screen. There you see, for the backfill in progress:

- Whether it is still running or has already finished.
- How many events have already been imported and the percentage complete.
- The import rate and an estimate of the time to finish.

You do not need any external tool or technical access to the environment: everything you need to monitor the backfill is on that screen.

### How long it usually takes {#quanto-tempo-costuma-levar}

Duration depends on three main factors:

- **Size of the interval:** the longer the period, the longer it takes (7 days take about 7 times as long as 1 day).
- **Chosen speed:** a lower speed makes the recollection proportionally slower.
- **The vendor itself:** some vendor APIs respond more slowly, which is outside the platform's control.

As a reference, re-collecting 7 days from an integration with a low volume of events (a few hundred in total) usually takes a few minutes at the default speed.

## Pausing and resuming {#pausar-e-retomar}

You can pause a backfill in progress at any time and resume it later:

- When you **pause**, the recollection stops immediately, without discarding what has already been collected.
- The platform keeps the exact point where it stopped.
- When you **resume**, it continues from where it had stopped, without repeating what was already re-collected.

This is useful, for example, to pause a large recollection during peak hours and resume it later.

## Adjusting the speed {#ajustar-a-velocidade}

If needed, you can increase or reduce the recollection speed while it is happening.

| Situation | What to do |
| --- | --- |
| The vendor is accepting requests well and you are in a hurry | Increase the speed to finish sooner. |
| The vendor started rejecting requests for too many calls | Reduce the speed to ease the pressure. |
| The recollection is slower than expected | Increase the speed a bit; if it does not improve, the bottleneck may be the vendor itself. |

When the vendor temporarily rejects requests because of volume, the platform slows down and retries automatically — you do not need to do anything other than, if you wish, reduce the speed.

## Reprocessing history with a new mapping {#reprocessar-histórico-com-um-novo-mapeamento}

A common scenario is to bring in history and then want to reapply an updated mapping to those events.

1. Run the backfill for the desired period.
2. Adjust the integration's mapping in **Normalize -> Mappings**. New events use the updated mapping automatically.
3. If history events ended up in **Quarantine** (due to a normalization failure), reprocess them in **Normalize -> Quarantine** after adjusting the mapping.

> History events that **have already been normalized** with a previous mapping are not automatically reapplied when you change the mapping. Bulk reprocessing of already-normalized events is **not yet available in the interface** — do not count on this step today. If you need to guarantee a specific mapping across all of the history, adjust the mapping **before** starting the backfill.

## Re-collecting from several integrations at the same time {#recolher-de-várias-integrações-ao-mesmo-tempo}

You can run backfills for different integrations in parallel. Start the recollection on each integration separately, on its respective screen under **Collect -> Integrations**. They run independently and do not compete with each other.

## Backfill honors the collection filter {#o-backfill-honra-o-filtro-de-coleta}

If the integration has a [collection filter](./collection-filters.md) turned on, **the historical recollection applies the same filter**. A backfill is not a back door to bring in what the filter cuts.

This is intentional: without this rule, the recollection would come back full of events that routing discards right after, spending the entire job on what you decided not to collect.

To deliberately recover a period that the filter skipped, the path is explicit:

1. **Turn off** the integration's collection filter.
2. Run the backfill for the desired period.
3. **Turn the filter back on**.

While the filter is off, current collection also goes back to bringing in everything — plan the window.

## Destinations and delivery {#destinos-e-entrega}

Backfill follows exactly the same delivery rules as normal collection:

- Events are delivered to the same destinations configured for the integration.
- When routing rules are defined, events can be sent simultaneously to several destinations, according to those rules.
- The same sensitive data (PII) redaction rules as normal collection apply to the backfill.

To understand how destinations and routing work, see [Routing and Destinations](../outputs/routing.md).

## If something goes wrong {#se-algo-der-errado}

| Symptom | What to check / do |
| --- | --- |
| The backfill stopped before completing | Check the status in **Overview -> Pipeline health**. Pause and resume the recollection. If it keeps stopping, reduce the speed. If it persists, talk to platform support. |
| The recollection is very slow | Increase the speed a bit. If it does not improve, the bottleneck is probably the vendor's API — wait or talk to support. |
| The vendor is rejecting requests for too many calls | Reduce the recollection speed. The platform already retries automatically; reducing the pace avoids new rejections. |
| Many backfill events landed in Quarantine | Review the integration's mapping in **Normalize -> Mappings** and reprocess the events in **Normalize -> Quarantine**. |

## Next steps {#próximos-passos}

- **Track progress?** Go to [Pipeline Health](../operations/pipeline-health.md).
- **Events in quarantine?** Go to [Quarantine](../operations/quarantine.md).
- **Adjust the mapping?** Go to [Mappings](../normalization/overview.md).
