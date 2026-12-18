---
sidebar_position: 1
title: Outputs and Routing (overview)
description: How CentralOps delivers the same event to multiple destinations (SIEMs, data lakes, brokers) with routing, PII redaction, and a per-destination resend queue.
---

# Outputs and Routing (overview)

CentralOps is a security data pipeline that collects events from many tools, standardizes those events, and delivers them to one or more **destinations** (SIEMs, data lakes, message brokers). Instead of sending everything to a single fixed place, you decide — by rule — which event goes to which destination.

The path of an event is always the same: **Collect → Normalization → Routing → Destinations**.

**Who does what:**

| Role | What they can do |
|-------|------------------|
| Administrator | Create and edit destinations and routing rules. |
| Operator | Pause and resume destinations, monitor health. |
| Other profiles | View health and delivery history. |

## When to use {#quando-usar}

- **Reduce SIEM cost.** You pay a lot per volume in the SIEM, so you want to send only critical alerts there and push verbose events (file activity, network flow) to a cheaper data lake, keeping everything retained for later investigation.
- **Switch SIEMs without risk.** You are migrating from your current SIEM to a new one and want to start by sending a small fraction of events to the new destination, validate, and gradually increase until you cut over 100%.
- **Serve multiple customers (MSSP).** Each customer has their own destination and their own credentials, and one customer can never see another's data or destinations.

## The four pipeline stages {#as-quatro-etapas-do-pipeline}

### 1. Collection {#1-coleta}

Collectors fetch events from the source tools (for example, Sophos Central and Wazuh). You monitor and configure collectors in the **Collect → Collectors** menu and register sources in **Collect → Integrations**.

### 2. Normalization {#2-normalização}

Events from any source are converted to a single, standardized format. Along with the event go **internal metadata** (platform, severity, event type, source) that routing uses later to decide the path. You manage the conversion rules in the **Normalize → Mappings** menu.

### 3. Routing {#3-roteamento}

For each event, the system decides:

- **Which destinations** will receive it (it can be more than one — the same event is sent simultaneously to several destinations).
- **Which PII redaction** to apply before sending (it can differ per destination).
- Whether the event should be **dropped** (to cut noise or save money).

The rules live in the **Route → Routes** menu (admin only).

### 4. Destinations {#4-destinos}

Each destination is independent:

- It has its **own configuration** (address, credentials, format).
- It has its **own delivery queue**, with automatic retries and a **resend queue** for whatever did not go through the first time.
- It reports its **own health** (status, throughput, latency, errors).
- If one destination becomes unstable, it **does not affect the others**.

Destinations live in the **Route → Destinations** menu (admin only).

## Available destination types {#tipos-de-destino-disponíveis}

CentralOps delivers to the destination types below. When you create a destination, you choose the type and the form asks for the right fields for it.

| Destination type | What it is for |
|-----------------|----------------|
| Splunk (HEC) | Send to a Splunk index. |
| Elasticsearch | Send to an Elastic index. |
| Amazon S3 | Archive to an S3 bucket (great for data lake / long retention). |
| Microsoft Sentinel | Send to Sentinel via an ingestion table. |
| Apache Kafka | Publish to a Kafka topic. |
| OpenTelemetry (OTLP) | Send to a compatible telemetry collector. |
| Syslog | Send via Syslog (RFC 3164 and RFC 5424 formats). |
| JSONL file | Write to a local file, one event per line. |
| Generic webhook | Integrate with SOAR, automation, or custom HTTP endpoints. |
| Datadog (Logs) | Centralize security observability in Datadog. |
| Google SecOps (Chronicle) | Send to Google's SIEM. |
| Amazon Security Lake | Archive in standardized OCSF format on AWS. |

:::note[Default Wazuh destination]
The **Wazuh** destination comes ready to use and delivers exactly as in the previous version of the product, with no change in behavior. It appears in the destination list like any other. See [Wazuh destination](./destination-wazuh-syslog.md).
:::

For the full list with details on each type, see the [Destination Catalog](./destinations.md).

## Key concepts {#conceitos-principais}

### Destination {#destino}

A destination is where events arrive. When you register it, you provide:

| Item | What it is |
|------|---------|
| Type | The destination type (Splunk, Elastic, S3, etc.). |
| Configuration | Address, credentials, and format. Credentials are stored encrypted and never appear in plain text on screen. |
| Delivery | How the destination batches and resends events (see below). |
| Connection test | A button that validates the credentials and confirms the destination is reachable before you save. |

#### Delivery options {#opções-de-entrega}

Each destination has delivery settings in its own form. In product terms, they control:

| Setting | What it does |
|--------|-----------|
| Batch size | How many events to gather before sending at once. |
| Automatic retries | How many times to resend when there is a temporary failure. |
| Timeout | How long to wait for the destination's response before considering it a failure. |
| Concurrent sends | How many batches can be in transit at the same time (increasing it speeds things up, within what the destination can handle). |
| Protection against an unstable destination | If the destination starts failing a lot, the system pauses sending for a while and tries again later, instead of insisting and making things worse. |

:::tip
Each destination has its **own resend queue**. If a destination rejects an event, it goes to the resend queue **of that destination** — it is not lost and does not get in the way of the other destinations.
:::

### Routing rule {#regra-de-roteamento}

A rule says which events go to which destinations. You build rules in the **Route → Routes** menu (admin only). Each rule has:

| Field | What it does |
|-------|-----------|
| Priority | The order in which rules are evaluated (the lower number is evaluated first). |
| Condition | The filter that defines which events the rule applies to (for example, Sophos events with high severity). |
| Action | Send the event to the chosen destinations, or drop it. |
| Destinations | Which destinations receive the event. |
| Final rule | If checked, the event stops at this rule. If not, the event is copied and continues to be evaluated by the following rules (this is how you send the same event to several destinations). |
| Gradual percentage (canary) | Applies the rule to only a fraction of events (for example, 10%). Used to roll out a change gradually. |
| Protect detection | **On by default.** While it is on, the rule is never sampled, suppressed, or has its raw event dropped — the three levers below are simply ignored on it. |
| Sampling % | Delivers only this fraction of events to the rule's destinations. 100 = delivers everything (the default). |
| Suppression | Lets through only N "identical" events per time window and saves the excess. Off by default. |
| Drop the raw event | Removes the vendor's original payload from **this** rule's delivery, preserving the normalized event (OCSF). Off by default. |

These last four rows form the rule's savings block and go together: while **Protect detection** is on — and it is on in every new rule —, enabling sampling, suppression, or raw-event dropping **does nothing**. The details of each one are in the [Routing Guide](./routing.md).

**Example rule set:**

1. **Priority 10** — high-severity events go to Wazuh **and** Sentinel at the same time; it is not a final rule, so the event continues.
2. **Priority 20** — file activity events are dropped (noise cut).
3. **Priority 30** — any other event goes to Wazuh (a final catch-all rule, so nothing is lost).

To build rules step by step, see the [Routing Guide](./routing.md). To roll out a change gradually, see [Gradual routing (canary)](./routing-canary.md).

### PII redaction per rule {#redação-de-pii-por-regra}

Each rule can hide or remove sensitive fields (such as username or source IP) **before** sending to the destination. Because redaction is per rule, the same event can arrive:

- **Complete** at the data lake (S3), so you have the full data stored.
- **Masked** at the SIEM, where you do not need the sensitive data in clear text.

This lets you keep the full data in a cheap destination and send a reduced version to the expensive one. See [PII redaction](./pii-redaction.md).

### Per-destination resend queue {#fila-de-reenvio-por-destino}

When a destination rejects an event, it is not discarded: it goes to the **resend queue** of that destination. How it is handled depends on the reason:

| Situation | What happens |
|----------|----------------|
| Event too large for the destination | It is rejected and stays in the resend queue. To make it fit, cut the raw payload in the mapping (`raw_reduction` block) or turn on **Drop the raw event** in the rule that feeds that destination. Both levers only apply to **new** events: what is already in the queue keeps the payload as it was written, and reprocessing does not shrink it — it will be rejected again. PII redaction is **not** the way to do this: it is for compliance, it is *fail-closed*, and it can stop delivery instead of shrinking the event. See [Volume and cost reduction](./reducao-de-volume.md). |
| Invalid or expired credential | Retrying is pointless; the event stays held until you fix the credential. |
| Temporary destination failure (overload, momentary unavailability) | The system retries on its own, waiting a bit longer between each attempt. |

Events held at **normalization** go to **Normalize → Quarantine**. What a **destination rejected**, on the other hand, stays in that destination's resend queue, in **Route → Destinations** — these are two different queues, with different causes.

### Health of each destination {#saúde-de-cada-destino}

Each destination has its own health panel, with:

- **Status**: healthy, degraded, or inactive.
- **Throughput**: events per second and data volume.
- **Success and error rate**: percentage of events accepted and rejected.
- **Queue**: queue size and whether it is building up.
- **Last success and last error**: when each happened.

To see a destination's panel, go to **Route → Destinations**, open the destination, and view the health tab. For the overview of the whole pipeline, use **Overview → Pipeline health**. See also [Observability](./observability.md).

## Quick setup {#configuração-rápida}

### 1. Create a destination {#1-criar-um-destino}

1. Go to **Route → Destinations** and start creating a new destination.
2. Choose the type from the list — the interface asks only for the fields needed for that type.
3. Fill in the address, credentials, and format.
4. Use the **Connection test** to confirm it is reachable.
5. Save.

### 2. Create a routing rule {#2-criar-uma-regra-de-roteamento}

1. Go to **Route → Routes** and start a new rule.
2. Give it a clear name (for example, "Sophos critical to Sentinel").
3. Set the priority.
4. Set the condition (for example, Sophos events with high severity).
5. Choose the destinations.
6. Mark it as a final rule if it is exclusive.
7. Save.

### 3. Check health {#3-conferir-a-saúde}

1. Go to **Overview → Pipeline health** to see the status of each destination.
2. For details on a specific destination (throughput, queue, recent errors), open it in **Route → Destinations**.

## What happens when an event is processed {#o-que-acontece-quando-um-evento-é-processado}

In product terms, without technical details:

1. **Collection** — the collector fetches the event from the source tool.
2. **Normalization** — the event is converted to the standard format and gets the internal metadata that routing uses.
3. **Routing** — the rules are evaluated by priority and define which destinations the event goes to and which redaction to apply to each.
4. **Delivery** — for each destination, the event is grouped into a batch, formatted in that destination's format, and sent in the background, with retries on temporary failure.
5. **Result** — accepted events show up in the destination's throughput; rejected events go to the resend queue and are visible in **Normalize → Quarantine**.

## Detailed use cases {#casos-de-uso-detalhados}

### Cost-effective tiering {#tiering-econômico}

- Critical alerts (high severity) go to the **SIEM** (Sentinel), with short retention and masked data.
- Verbose events (file activity, network flow) go to the **data lake** (S3), with long retention and complete data.
- Everything else goes to the default **Wazuh**, as a safeguard.

Result: you reduce spending on the expensive SIEM and keep everything retained in cheap storage.

### Gradual SIEM migration {#migração-gradual-de-siem}

- Start by sending a small fraction of events to the new SIEM (for example, 10%), keeping the rest on the current destination.
- Monitor the health of the new destination and increase the fraction little by little.
- When you are confident, cut 100% over to the new destination.

All of this is done by adjusting the rule's gradual percentage — without redoing the configuration. See [Gradual routing (canary)](./routing-canary.md).

### Per-customer isolation (MSSP) {#isolamento-por-cliente-mssp}

- Each customer has their own destination, with their own credentials.
- A customer never sees another's destinations or rules.

## Troubleshooting {#resolução-de-problemas}

### The event does not reach the destination {#o-evento-não-chega-ao-destino}

1. In **Route → Routes**, review the rule's condition — does it really match the event you expect?
2. In **Route → Destinations**, open the destination and use the **Connection test**.
3. In **Overview → Pipeline health**, check whether the destination's queue is building up.
4. In **Normalize → Quarantine**, see whether the event was held and why.

### The destination queue is growing {#a-fila-do-destino-está-crescendo}

The queue grows when delivery is slower than the arrival of events.

1. Open the destination in **Route → Destinations** and check the queue size in the health tab.
2. Increase the **concurrent sends** in the destination's delivery settings, within what the destination can handle.
3. Check whether the destination is responding: use the **Connection test** on the destination itself to confirm it is reachable and responding quickly.

### The resend queue is growing {#a-fila-de-reenvio-está-crescendo}

Many events are being rejected.

1. In **Route → Destinations**, open the destination and view the resend queue, grouped by error type. (Quarantine is something else: it holds **normalization** failures, not destination rejections, and has no filter by destination.)
2. If the events are too large, cut the raw payload in the mapping (`raw_reduction` block) or turn on **Drop the raw event** in that destination's rule. It only applies to new events — what is already in the queue does not shrink when reprocessed. Do not resort to PII redaction for this — see [Volume and cost reduction](./reducao-de-volume.md).
3. If it is a credential failure, use the destination's **Connection test** and update the credential.

## Next steps {#próximos-passos}

- [Destination Catalog](./destinations.md) — all types and their fields.
- [Wazuh destination](./destination-wazuh-syslog.md) — configure the default destination.
- [Splunk HEC](./destination-splunk-hec.md) — configure Splunk.
- [Routing Guide](./routing.md) — build routing rules.
- [PII redaction](./pii-redaction.md) — hide sensitive data per rule.
- [Observability](./observability.md) — monitor delivery health.
- [Normalization](../normalization/overview.md) — how events are standardized.
