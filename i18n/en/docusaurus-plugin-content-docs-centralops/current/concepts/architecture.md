---
sidebar_position: 1
title: How CentralOps works
description: Understand the three stages of CentralOps (collect, normalize, and deliver), where to follow each one in the interface, and where to look when something is delayed or fails.
---

# How CentralOps works

CentralOps receives security events from your vendors, standardizes those events into a single format, and delivers them to the destinations you choose. All operation is done through the web interface — the infrastructure parts run automatically in the background, maintained by the platform team.

## When to use {#quando-usar}

- **Understand where a delay comes from.** Alerts are arriving slowly and you want to know whether the problem is in collection from the vendor, in standardization, or in delivery to the destination.
- **Explain the flow to a new colleague.** You need to show, in product language, the path an event takes from the source to Wazuh, Splunk, or another destination.
- **Know where to look when something fails.** Before opening a ticket, you want to identify at which stage the event stopped (collection, resend queue, quarantine, or newly detected fields).

## The three stages {#os-três-estágios}

Every event goes through three moments. Each stage has its own screen where you follow what is happening.

| Stage | What happens | Where to follow it in the interface |
|---------|----------------|------------------------------|
| **1. Collect** | CentralOps fetches events from the vendors' APIs (for example, Sophos Central) continuously, without reprocessing what has already been seen. | **Collect -> Integrations** and **Collect -> Collectors** menus |
| **2. Normalize** | Each raw event is converted to the platform's standard format, applying the mapping rules you defined. | **Normalize -> Mappings** menu |
| **3. Deliver** | The standardized event is routed and sent to the configured destinations. The same event can go to several destinations at once, be discarded on purpose, or fall into the default route. | **Route -> Data flow** and **Route -> Destinations** menus (administrator only) |

You manage all of this through the interface. The background processing that moves events between stages is sized and maintained by the infrastructure team — you do not need to configure it. If you want to know which service handles each stage, see [What each service does](../deployment/servicos.md).

## Stage 1 — Collect {#estágio-1--coletar}

CentralOps connects to your vendors' APIs and fetches new events in short cycles (every few minutes), automatically. When you create a new integration, collection is scheduled on its own within seconds, with no extra action.

Important points:

- Collection continues from where it left off: CentralOps remembers the last event already received from each integration and does not reprocess what has already been collected.
- Real-time events (such as alerts) are prioritized over heavier collections (such as auditing and historical re-collection), so a large job does not delay urgent alerts.
- Duplicates are removed automatically: if the same event is fetched more than once, it enters only once.

**Where to follow it:** the **Collect -> Integrations** menu shows each integration with its status (healthy, attention, error) and the date of the last collection. The **Collect -> Collectors** menu details collection activity per vendor.

## Stage 2 — Normalize {#estágio-2--normalizar}

Each raw event arrives in a different format, specific to each vendor. Normalization converts all of them to a single standard format, using the mapping rules (the mapping editor) that you maintain. This way, a Sophos alert and a Microsoft Defender one become comparable and searchable in the same way.

When normalization finds a problem, CentralOps never discards the event silently. It flags it on one of two screens:

- **Quarantine** (**Normalize -> Quarantine** menu) — events that did not pass validation, for example because of a missing required field. You review, fix the rule, and reprocess.
- **New fields detected** (**Normalize -> Drift** menu) — fields that the vendor started sending and that the current rules do not cover yet. The event is still delivered, but with less context until you adjust the mapping.

**Where to follow it:** the **Normalize -> Mappings** menu for the rules, and the **Pipeline health** screen (in the **Overview** group) for the processing rate.

## Stage 3 — Deliver {#estágio-3--entregar}

Once standardized, the event is evaluated by routing rules and sent to the configured destinations. This is the stage with the most flexibility:

- **Simultaneous sending to several destinations.** The same event can be delivered, for example, to Wazuh and Splunk at the same time.
- **Intentional discard.** Noise events can be discarded on purpose to control cost and volume, according to the rules you define.
- **Default destination.** Every event that does not fit any rule goes to the destination marked as default. Without a default destination, it goes to the resend queue as "no route". No event is lost for lack of a rule.

If a destination becomes unavailable, events are not lost. Short failures are retried automatically. If the destination stays down, its batches are **parked** in the data plane and leave on their own, in order, when it comes back (up to 7 days, by default); the destination's **Health** tab shows how many are waiting. A destination that is down does not delay the others. Events that the destination **refuses outright** (credential, format, size) go to its **resend queue**, which you reprocess with the **Reprocess** button in **Route -> Destinations** after fixing the cause. There is also an unstable-destination protection, which reduces pressure on a destination with repeated failures.

**Where to follow it:**

- **Route -> Data flow** menu (administrator only) — a complete view of the path of events, from vendors to each destination, with live volume.
- **Route -> Routes** menu (administrator only) — the rules that decide where each event goes.
- **Route -> Destinations** menu (administrator only) — the configured destinations and the status of each, including the resend queue.

### Supported destinations {#destinos-suportados}

CentralOps delivers to several destination types. Each one is configured on the **Route -> Destinations** screen (administrator only):

- Wazuh Manager and other Syslog receivers (this is the default destination)
- Splunk
- Elasticsearch
- Microsoft Sentinel
- Amazon S3 (data lake)
- Apache Kafka
- File / JSONL stream
- OpenTelemetry (observability)

For the details of routing and of each destination, see [Routing](../outputs/routing.md) and [Destinations](../outputs/destinations.md).

## Beyond collection: real-time analysis and correlation {#além-da-coleta-análise-em-tempo-real-e-correlação}

In addition to collecting, normalizing, and delivering events, CentralOps offers tools to search and correlate data without having to re-ingest it:

### Federated search (Query) {#busca-federada-query}

You can search events live across multiple security sources at the same time, without re-collection. The platform talks directly to the integrations' APIs (Sophos, CrowdStrike, Microsoft Defender, Wazuh) and to your S3 data lake (if configured), gathering results from each into a structured dialog.

When to use it:

- Investigate an urgent incident without waiting for the scheduled collection.
- Correlate events from multiple sources during the same period.
- Query historical data stored in the data lake without re-importing.

Where to use it: **Detect -> Federated search** menu.

**Detections:** interesting results from federated search (or automatic triggers from correlation rules) become detections — items that you triaged as relevant (open, confirmed, closed). Each detection tracks which source it came from, the severity, how many times the pattern appeared, and for how long it should be suppressed.

Where to see them: **Detect -> Detections** menu.

### Cross-source correlation (Correlation rules) {#correlação-cross-source-regras-de-correlação}

You can define rules that look for patterns across multiple sources — for example, "alert if the same machine appears in more than 5 Sophos events in 5 minutes". Correlation runs automatically, in the background, over the collected events. When a rule matches, a detection is generated.

Today, **threshold** correlation is supported: "X events with field Y in time window Z". More complex correlations (sequence, aggregation) are on the roadmap.

Where to use it: **Detect -> Correlation** menu.

## Where to look when something is slow or failing {#onde-olhar-quando-algo-está-lento-ou-falhando}

The **Overview -> Pipeline health** screen is the first place to diagnose flow problems. It shows, in a single panel:

- The status of each integration (healthy, attention, error), the last collection, and the event rate per minute.
- The state of background processing (online or delayed).
- The accumulation of waiting events — when something grows continuously, it is a sign of a bottleneck.

Use the table below to identify where the problem is:

| Symptom | Likely stage | Where to investigate |
|---------|------------------|-----------------|
| Events take a long time to appear; growing accumulation in collection | Collection | **Overview -> Pipeline health** and **Collect -> Integrations** |
| Events falling into quarantine | Normalization | **Normalize -> Quarantine** |
| Many new fields flagged | Normalization | **Normalize -> Drift** |
| A destination is not receiving; warning of parked batches or growing resend queue | Delivery | **Route -> Destinations** and **Route -> Routes** |

> If the accumulation keeps growing even with no errors on the screens above, it may be a lack of capacity in the background processing. That sizing is managed by the infrastructure team — record what you saw on the **Pipeline Health** screen and talk to the platform administrator.

## Monitoring and observability {#acompanhamento-e-observabilidade}

CentralOps shows what is happening in two ways:

- **Inside the product.** The **Overview -> Pipeline health** screen gathers throughput per destination, delivery attempts (success and failure), and the overall state of the pipeline. This is what you use day to day.
- **Integration with your observability platform.** CentralOps can also send metrics and event tracing (from the start to the end of the flow) to an external tool, such as Datadog, Grafana, or Honeycomb. This connection is defined by the infrastructure team at deploy time. If you need to enable or change it, talk to the platform administrator.

## Pipeline guarantees {#garantias-do-pipeline}

- **Collecting again does not duplicate within the dedupe window.** Each event receives an identifier, and the processor discards what it has already seen in the last hour (up to 200 thousand events per partition of the `raw` topic). Outside that window, or right after a processor restarts, the event may be delivered again.
- **At-least-once delivery.** A batch is only considered delivered when the destination confirms it or when it is written to the resend queue. After a network failure or a restart, the same event may arrive twice. Elasticsearch, S3/Security Lake, and webhook with an idempotency key eliminate these duplicates; Syslog/Wazuh, Splunk HEC, Sentinel, ClickHouse, and LogScale may receive them.
- **Order only when requested.** By default delivery is parallel: batches for the same destination go out at the same time, and those that waited for a destination that was down arrive after the new ones. Use the event's own timestamp, not the order of arrival. Route choice does not change because of this: priority, final route, and catch-all are decided event by event before delivery. For a destination that correlates by arrival order (Wazuh sequence and frequency rules), turn on **Ordered delivery** in its delivery policy.
- **Failure stays visible.** An event that does not reach the destination appears in **Quarantine** (validation failure), in the destination's **resend queue** (destination down or rejection), or stays held, with an error in the integration's health, until the cause is fixed (for example, an invalid route). Known exception: when a single cycle generates more quarantine events than the per-reason cap, the excess is counted in the metric but not stored.

## Next steps {#próximos-passos}

- **Follow the health of the flow** -> [Pipeline health](../operations/pipeline-health.md)
- **Define where events go** -> [Routing](../outputs/routing.md)
- **Configure destinations** -> [Destinations](../outputs/destinations.md)
- **Search events live across multiple sources** -> [Federated search](../operations/federated-search.md)
- **Query historical data from the data lake** -> [Lake search (search-in-place)](../operations/federated-search.md)
- **Define correlation rules** -> [Correlation rules](../operations/correlation-rules.md)
- **Historical event re-collection** -> [Historical re-collection](../pipelines/backfill.md)
- **Handle newly detected fields** -> [Drift](../pipelines/drift.md)

---

## Note: version 1.7 (legacy) {#nota-versão-17-legado}

In versions prior to 2.0, CentralOps sent events only to the Wazuh Manager. The `Sophos -> Normalize -> Wazuh` path worked this way. Starting with 2.0, this became just one of the possible flows: the default route still sends everything to Wazuh, but you can add other destinations and routing rules.
