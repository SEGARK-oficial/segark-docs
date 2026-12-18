---
sidebar_position: 1
title: Collectors
description: How CentralOps continuously pulls events from your vendors, what to monitor in the interface, and what the platform does when collection fails.
---

# Collectors

**Collectors** are what keeps CentralOps continuously pulling events from your security integrations (Sophos, Microsoft Defender, NinjaOne, and others), automatically. You do not trigger collection manually: each integration has its own pace, and the platform fetches new events in the background, at the interval configured for that source.

This page explains what collectors do, when collection happens, and where you can follow everything in the interface.

## When to use {#quando-usar}

You come to this area mainly to **monitor and diagnose** event collection. Typical SOC scenarios:

- **A vendor's alerts stopped arriving.** You notice you have not seen new events from an integration for a while and need to confirm whether collection is running or the credential expired.
- **An investigation points to a "silent" vendor.** During an analysis you notice a gap in the data from a source and want to check whether there was a collection error in that period.
- **Daily health triage.** At the start of the shift you quickly check that all integrations are collecting normally, before relying on the dashboards.

## How collection works {#como-a-coleta-funciona}

In product language, without going into infrastructure:

| Step | What happens |
|-------|----------------|
| Continuous collection | The platform queries each vendor's API in parallel, at intervals defined per integration (from about 1 minute for real-time detections, alerts, and SIEM indexes, to a few minutes for audit logs). Examples: Sophos, Microsoft Defender, Wazuh Indexer, NinjaOne, Sentinel. |
| Only what is new | Each collection continues from where the previous one stopped, so the platform fetches only the events it has not yet seen, instead of starting over. |
| Duplicate removal | If the same event arrives more than once, the repeated copy is discarded automatically. |
| Always-valid credentials | For integrations that use the vendor's login, the platform renews the access credentials by itself, so you do not need to reconnect each time. |

The result of this step is the raw events, which go on to normalization, routing, and finally the configured destinations.

### Collect less, when it makes sense {#coletar-menos-quando-faz-sentido}

By default the platform collects **everything** the vendor offers in that stream, and what is not of interest is discarded later, in routing. This works well until the source volume gets larger than collection can carry: then the collector spends each cycle bringing in events that will be thrown away right after, and starts to fall behind.

For that case, some integrations let you restrict the **query itself** made to the vendor. See [Collection filter](./collection-filters.md).

### Real-time collection vs. batch collection {#coleta-em-tempo-real-x-coleta-em-lote}

The platform treats sources with different priorities:

- **Real time**: detections and alerts (for example, Sophos alerts, Defender incidents). They are collected at the shortest intervals so they reach your workflow as soon as possible.
- **Audit and history**: activities and audit logs (for example, NinjaOne activities). They are collected less often, since a delay of a few minutes does not hinder analysis.

## What you monitor in the interface {#o-que-você-acompanha-na-interface}

### Status of each integration {#status-de-cada-integração}

In the **Collect -> Integrations** menu you see the list of connected sources and the state of each. When an integration goes into error (for example, an expired or invalid credential), it is flagged and the administrator is notified to reconnect.

### Collection health {#saúde-da-coleta}

In the **Overview -> Pipeline health** menu you monitor whether collection is flowing:

- Whether there is a buildup of events waiting for processing (a sign that input is faster than background processing).
- Integration error alerts, with the affected source.
- Indicators that turn red when an integration has a persistent problem.

Use this screen as the first stop when you suspect a vendor stopped sending data.

### Collectors {#coletores-1}

In the **Collect -> Collectors** menu you see the collection overview per integration: which ones are active, when the last collection happened, and how many events came in. It is the consolidated view for day-to-day triage.

## What the platform does when something goes wrong {#o-que-a-plataforma-faz-quando-algo-dá-errado}

You do not need to intervene in most failures, because the platform already handles the common cases:

- **Temporary error** (vendor rate limit, timeout): collection is retried automatically shortly after, without losing events.
- **Permanent error** (invalid or expired credential): the integration goes into an error state, the health indicator turns red, and the administrator is alerted to reconnect.
- **Platform restart**: collections in progress finish in an orderly way and the stopping point is preserved, so there is no data loss.

## Historical collection (recollection) {#coleta-histórica-recoleta}

When you need to bring in events from a past period, for example after connecting a new integration or to fill a gap identified in an investigation, you can request a **historical recollection** of that source. CentralOps applies the same duplicate removal, so reprocessing an interval does not generate repeated events.

## Sizing and performance {#dimensionamento-e-desempenho}

Collection capacity (how many events the platform processes in parallel) is defined by the infrastructure team at deploy time. If you notice a constant buildup of events on the **Overview -> Pipeline health** screen even in normal operation, talk to the platform administrator to assess sizing. There is no scaling action in the user interface.

## Next steps {#próximos-passos}

- **Monitor pipeline health:** menu **Overview -> Pipeline health**.
- **Collection arriving hours late:** see [Events arriving hours later](../runbooks/collection-lag-backlog.md).
- **View and manage connected integrations:** menu **Collect -> Integrations**.
- **Understand how events are normalized:** see [Normalization](../normalization/overview.md).
- **Understand where events go after collection:** see [Destinations](../outputs/destinations.md) and [Routing](../outputs/routing.md).
