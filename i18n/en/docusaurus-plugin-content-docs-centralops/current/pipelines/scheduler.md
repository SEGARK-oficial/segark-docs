---
sidebar_position: 2
title: Collection scheduling
description: How CentralOps schedules the automatic collection of each integration, how to track its status, and how to pause or resume an integration under maintenance.
---

# Collection scheduling

CentralOps collects events from your security vendors automatically, at regular intervals. You do not need to press any button for an active integration to keep bringing in data: the platform fetches new events on its own, continuously and in the background.

This page explains what this scheduling is, how to track the collection status, and how to pause or resume an integration's collection when you need to.

## When to use it {#quando-usar}

- **Maintenance window at the vendor.** The vendor's portal (for example Sophos or Microsoft Defender) is going into maintenance and you want to avoid collection errors during that period. Pause the integration and resume it when the maintenance ends.
- **Investigate noise or cost.** An integration started generating an unexpected volume of events and you want to stop data from coming in while you analyze the cause, without removing the integration.
- **Check a newly created integration.** You just connected a vendor and want to confirm that the first collection happened and that events are arriving before moving on to routing and mapping setup.

## How automatic collection works {#como-a-coleta-automática-funciona}

As soon as you create and activate an integration, CentralOps starts fetching new events from it in regular cycles. Each vendor has its own collection pace, defined by the platform to balance data freshness and stability. In general:

- High-priority vendors (such as Sophos alerts and Defender incidents) are queried more often, within a few minutes.
- Heavier or lower-urgency sources are queried at longer intervals.

The collection frequency for each vendor is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

On each collection, the platform stores the point where it stopped, so that the next cycle continues from where the previous one ended and does not bring repeated events.

## Track the collection status {#acompanhar-o-status-da-coleta}

To see whether an integration is collecting normally:

1. Open the **Collect -> Integrations** menu.
2. Find the integration in the list and look at the status indicator and the time of the last collection.

What the signals mean:

| Signal on screen | What it means | What to do |
|---|---|---|
| Recent collection, no errors | The integration is healthy and bringing in events at the expected interval. | Nothing. |
| "Waiting for first collection" | The integration was created recently and has not yet completed the first cycle. | Wait a few minutes and refresh the screen. |
| No recent collection / delayed collection | The cycles stopped running at the expected pace. | See the problems section below. |
| Authentication or connection error | The vendor credentials expired or the connection failed. | Review the integration credentials on the **Integrations** screen itself. |

For a more complete view of processing health (not just collection), use the **Overview -> Pipeline health** menu.

## Pause an integration's collection {#pausar-a-coleta-de-uma-integração}

Pausing stops that integration's collection cycles without deleting it. The configuration and credentials are preserved.

1. Open the **Collect -> Integrations** menu.
2. Click the integration you want to pause.
3. Use the **pause** collection action on the integration screen.

While paused, the integration stops fetching new events. Events already collected remain available as usual.

## Resume collection {#retomar-a-coleta}

1. Open the **Collect -> Integrations** menu.
2. Click the paused integration.
3. Use the **resume** collection action.

Collection returns to the normal intervals within moments. The first cycle after resuming fetches the events accumulated since the pause, without bringing duplicates.

## Scheduled queries {#queries-agendadas}

Besides the automatic collection from vendors, administrators can schedule **queries that run at set times** — for example, a "high-risk logins" search run every two hours. Scheduled queries are **vendor-neutral**: they run through each integration's native dialect (OpenSearch DSL for Wazuh, FQL for CrowdStrike, KQL for Defender, etc.), with no tie to a specific vendor.

When a scheduled query finds results, it generates a **first-class Detection** — a queryable alert, with a triage status (open, acknowledged, or closed), configurable severity, and automatic noise deduplication. You can also enable email notifications for immediate results.

To create or manage these scheduled runs, use the **Detect → Schedules** menu (available to administrators only). The alerts produced by scheduled queries follow the configured routing rules — see the Routing page to understand how to direct them to the right destinations. To review the generated Detections, open the **Detect → Detections** menu.

### What reaches the destinations {#o-que-chega-aos-destinos}

Each run with results emits, through the same routing path as collected events, up to three types of OCSF 1.8 event, all with the **same severity** configured on the query:

| Event | OCSF class | What it carries |
|--------|-------------|---------------|
| Job run | Scheduled Job Activity (1006) | That the query ran, how many rows came back, the window queried, and the trail to the result (`query_id`, `search_result_id`). The rows go in `raw`, truncated by bytes. |
| Summary finding | Detection Finding (2004) | The whole table mapped to OCSF inside `normalized.evidences[]`, with `count` = number of rows and the sum of the telemetry events in `unmapped.events_total`. |
| Per-row finding | Detection Finding (2004) | One event per row, with `device`, `actor`, and `process` at the class level. This is the form that a SIEM that flattens JSON (such as Wazuh) can index field by field. |

The **finding shape** is chosen per query (`finding_shape`): `both` (default) emits the summary and one event per row; `per_row` only the per-row events; `summary` only the summary. Above `QUERY_FINDING_MAX_ROWS_PER_RUN` rows (200 by default) the excess is declared in the events (`rows_over_cap`), never silently dropped.

In the `both` and `per_row` shapes, the **Detection is per row**: the deduplication key includes the row identity (host, user, process, hash), so the same entity found in the next run increments the existing Detection and goes out as an *Update*, while a new entity is born as a *Create*. The suppression window covers at least two schedule cadences.

The query's SQL text is not included in the events by default; `QUERY_EVENT_INCLUDE_STATEMENT=true` includes it in the run event.

### Track a schedule's health {#acompanhar-a-saúde-de-um-agendamento}

Each scheduled query has a **health** indicator that shows whether it is working:

| Status | What it means |
|--------|-----------------|
| **Healthy** | The query ran successfully in the last cycle. |
| **Degraded** | The query failed once or a few times, but remains scheduled (e.g., temporary rate limit). |
| **Failing** | The query fails consecutively (e.g., expired credentials, invalid query). |

If a scheduled query stays in **Failing**, review the integration credentials or the search syntax. A query with consecutive failures does not generate Detections — it is silent and requires attention.

### Organization isolation {#isolamento-de-organização}

When a scheduled query finds results and has the **notify by email** flag enabled (field `notify_on_results`), CentralOps sends the notification only to the **emails registered in the query's organization**. A query from tenant A does not notify emails of organization B — this ensures that a result does not leak between tenants in multi-tenant environments.

## Troubleshooting {#resolução-de-problemas}

### An integration shows as "No recent collection" {#uma-integração-aparece-como-sem-coleta-recente}

1. Open **Collect -> Integrations** and confirm the integration is not **paused**. If it is, resume collection.
2. Check whether there is an authentication or connection error notice on the integration. If there is, review the vendor credentials.
3. Open **Overview -> Pipeline health** to check whether the delay affects only this integration or processing as a whole.
4. If the integration still does not collect even though it is active and has valid credentials, contact the platform administrator or support.

### The first collection does not happen after creating the integration {#a-primeira-coleta-não-acontece-após-criar-a-integração}

The first collection can take a few minutes. Refresh the **Integrations** screen and confirm the status. If it stays in "Waiting for first collection" for a long time, review the integration credentials and, if it persists, contact the platform administrator.

### Events arrive very late {#eventos-chegam-muito-atrasados}

When many events arrive at once, there can be a small processing delay. Track it in **Overview -> Pipeline health**; the delay usually normalizes on its own. If it persists, talk to the platform administrator.

## Best practices {#boas-práticas}

- To temporarily stop a source, **pause the integration** instead of removing it — that way you preserve the configuration and resume with one click.
- Before pausing, confirm with your team that the source can go without collecting during that period, so as not to create gaps in investigations.
- Use **Overview -> Pipeline health** as a daily dashboard to spot early any integration that stops collecting.

## Next steps {#próximos-passos}

- **Manage integrations and credentials:** **Collect -> Integrations** menu.
- **Schedule recurring queries (admin):** **Detect -> Schedules** menu.
- **Track processing health:** **Overview -> Pipeline health** menu.
- **Direct events to the right destinations (admin):** see the Routing page.
