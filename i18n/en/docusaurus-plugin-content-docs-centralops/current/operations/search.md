---
sidebar_position: 4
title: Where to search events
description: Why event search happens at the destination and not in the console, what Detections, Saved queries, and Federated search offer, and how to query.
---

# Where to search events

:::warning[The console does not search events]
In the Community edition there is **no event search screen**. CentralOps is the pipeline: it collects, standardizes, and **delivers**. What stores the event and answers queries is the **destination** where you routed it (your SIEM, data lake, or bucket). That is where search happens.

What the console offers:

- **Detect → Detections**: what the rules fired.
- **Detect → Saved queries**: a **catalog** of query definitions, so the team can curate and reuse the text of searches. It does not run queries or display events.
- **Detect → Federated search** (**Enterprise** only): queries the destinations where the data is, without moving it.

The "Investigations" and "Response" screens, mentioned in old versions of this documentation, never existed.
:::

This page explains **where** to search for each thing and how to build queries that take advantage of normalization: since everything arrives at the destination in the same schema, a query written once serves events from any vendor.

:::info[Federated live search (multi-vendor)]
Event search covers **events already delivered** to your destinations. If you need to run a **live search** directly on your integrations (Sophos, Wazuh, CrowdStrike, Defender, etc.) in a federated and asynchronous way, see [Federated search](./federated-search.md).
:::

## When to use it {#quando-usar}

- **Investigate an indicator of compromise (IOC)**: a suspicious hash, IP, or domain arrived and you need to see all the events related to it in the last few days.
- **Confirm delivery to the SIEM**: a critical alert was generated and you want to confirm that it really reached Splunk, Sentinel, or the expected destination — and was not held in the retry queue.
- **Build a host timeline**: during an incident response, you need all the events from the same affected machine within the incident window, to export and attach to the case.

## Required permissions {#permissões-necessárias}

:::note[Running a LIVE query requires Operator or higher]
Event search lets you look up events **already delivered to your destinations** with filters and keywords. If your role is Viewer, you can see the already collected results without restriction.

However, **running a LIVE search on the source** (which triggers collection at the customer and costs $) requires the **Operator** role or higher. If you try to search and receive a 403 error, your account is a Viewer. Ask the administrator to promote you to Operator.
:::

:::note[Saving a query requires Engineer or higher]
Saving a search to reuse later, or scheduling a search to run automatically, requires the **Engineer** role or higher. Viewer and Operator can run searches, but not save them.
:::

## How to build a search {#como-montar-uma-busca}

The screen has three main areas:

1. **Search field** (at the top) — where you type the terms. It offers suggestions as you write.
2. **Quick filters** (left side) — checkboxes to refine without typing.
3. **Results** (main area) — the list of events found, paginated.

### Quick filters {#filtros-rápidos}

Instead of typing, you can click the filters on the left side. Each selected filter narrows the result further (it works as an "and also"):

- **Severity**: Critical, High, Medium, Low.
- **Source platform**: where the event came from (for example, Sophos or Wazuh).
- **Delivery destination**: where the event was sent (Wazuh, Splunk, S3, Elastic, Sentinel, Kafka, and others configured).
- **Route**: the name of the routing rule that processed the event.
- **Delivery status**: whether the event was accepted, sent successfully, or ended up in the retry queue.
- **Period**: last 24 hours, 7 days, 30 days, or a custom range.

The list of destinations that appears as a filter reflects the destinations the administrator configured on the platform.

### Search terms {#termos-de-busca}

In the search field you combine conditions in the `field:value` format. Use the connectors to refine:

| Connector | What it is for | Example |
|----------|----------------|---------|
| `:` | Equal to | `severidade:critica` |
| `AND` | Meets both conditions | `severidade:critica AND destino:splunk` |
| `OR` | Meets at least one | `severidade:critica OR severidade:alta` |
| `NOT` | Excludes what matches | `NOT severidade:baixa` |
| `[X TO Y]` | Range (dates or numbers) | `data:[2026-04-27 TO 2026-04-28]` |
| `*` | Wildcard (any continuation) | `titulo:"trojan*"` |
| `~` | Regular expression (administrators only) | `titulo:~"trojan.*"` |

The `~` connector (regular expression) is only available to administrators. If your profile does not have this permission, the feature is not accessible in search.

### Fields you can filter {#campos-que-você-pode-filtrar}

| Field | What it represents |
|-------|------------------|
| **Severity** | Critical, High, Medium, or Low |
| **Source platform** | Where the event came from (for example, Sophos, Wazuh) |
| **Destination** | Where the event was sent (Wazuh, Splunk, S3, Elastic, Sentinel, Kafka...) |
| **Route** | Name of the routing rule that processed the event |
| **Delivery status** | Accepted, sent, or in the retry queue |
| **Title** | Title or description of the event |
| **Date** | Date and time the event was received |
| **Source host** | Name of the affected machine |
| **Source IP** | Affected IP address |

> Filter by organization: visible only to administrators who operate multiple organizations.

Additional fields that come from your data (created during normalization) also start appearing in the suggestions after the first collection.

## Practical examples {#exemplos-práticos}

### Critical events from a platform delivered to a destination {#eventos-críticos-de-uma-plataforma-entregues-a-um-destino}

> "All critical Sophos events delivered to Splunk."

```
severidade:critica AND plataforma:sophos AND destino:splunk
```

### Search by word in the title {#busca-por-palavra-no-título}

> "Events with 'ransomware' in the title."

```
titulo:"ransomware"
```

### Search by time range {#busca-por-intervalo-de-tempo}

> "Events between yesterday and today."

You can use the **Period** filter on the side and choose a custom range, entering the start and end date. Or type directly in the search field:

```
data:[2026-04-26 TO 2026-04-27]
```

### Exclude results {#excluir-resultados}

> "Critical events that are not tests."

```
severidade:critica NOT titulo:"*test*"
```

### Confirm successful delivery {#confirmar-entrega-com-sucesso}

> "Critical events successfully delivered to Wazuh."

```
severidade:critica AND destino:wazuh AND status:enviado
```

### Search with multiple conditions {#busca-com-várias-condições}

> "Critical or high Sophos events from the last 7 days, delivered to Splunk or S3, except those that ended up in the retry queue."

```
(severidade:critica OR severidade:alta) AND plataforma:sophos AND (destino:splunk OR destino:s3) AND NOT status:reenvio
```

## Save a search {#salvar-uma-busca}

When you build a complex search that you will repeat, give it a name and save it to reuse later.

1. Build the search in the field.
2. Use the option to save the search on the screen itself.
3. Give it a descriptive name, for example "Ransomware last 24h for the SOC".

The query definitions curated by the team are gathered under **Detect → Saved queries**. It is a catalog: you keep the query text and its documentation there, to reapply at the destination without rewriting from scratch.

## Schedule a search {#agendar-uma-busca}

> Available to Engineer or higher profiles, and to administrators.

You can ask a search to run automatically at set intervals (for example, daily at 08:00) and receive the result by email when there is a match.

Schedules are managed in the **Detect → Schedules** menu (visible only to administrators). There you define the name, the search, and the frequency.

## Export results {#exportar-resultados}

Use the download option on the screen to download the search result in one of these formats:

- **CSV** — opens in a spreadsheet (Excel, Google Sheets).
- **JSON** — events in structured format.
- **PDF** — formatted report.

It is useful for sharing with SOC leadership, attaching to an investigation case, or keeping for audit and compliance.

## What to expect from the results {#o-que-esperar-dos-resultados}

| Behavior | Detail |
|---------------|---------|
| **Search window** | Search covers recent events (about 7 days). For older data, see below. |
| **Limit per search** | There is a limit on events returned per search. If the search is too broad and exceeds the limit, the screen shows a warning — refine the filters (period, severity, destination) to reach what you are looking for. |
| **Advanced aggregations** | Event search does not do sums, charts, or statistics. For this kind of analysis, use the native dashboard of the destination the events were sent to — for example, Kibana when the destination is Elastic, or the Splunk interface when the destination is Splunk. The list of configured destinations is at **Route → Destinations** (visible only to administrators). |

### Data older than the search window {#dados-anteriores-à-janela-de-busca}

Event search reaches only the most recent events. To query older events, access them directly at the long-term destination the administrator configured (for example, an S3 bucket or an Elastic cluster). Long-term retention (months or years) depends on a storage destination being configured — destination configuration is at **Route → Destinations** (visible only to administrators).

> The exact search window time and the long-term retention are set by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.

## Common use cases {#casos-de-uso-comuns}

| Case | How to build the search |
|------|---------------------|
| **IOC investigation** | `titulo:"*hash-suspeito*" OR ip_origem:"1.2.3.4"` combined with the expected destination |
| **Look for tests/false positives** | `plataforma:sophos AND severidade:critica AND titulo:"*test*"` |
| **Host timeline** | `host_origem:nome-do-host AND data:[now-7d TO now]` |
| **Compliance report** | `severidade:critica AND data:[2026-04-01 TO 2026-04-30]` and then export |
| **Delivery that failed** | filter by status "in the retry queue" and by destination — shows events that have not yet reached that destination |

## Next steps {#próximos-passos}

- **Want to triage the detections generated by rules and searches?** Go to **Detect → Detections** ([Detections](./detections.md)).
- **Need to store and reuse the text of a query?** Go to **Detect → Saved queries**.
- **Want to schedule a recurring search?** Go to **Detect → Schedules** (administrators only).
- **Need to review where events go?** Administrators find the configuration at **Route → Destinations** and **Route → Routes**.
- **Is the data you are looking for in an external destination?** Consult that destination's native dashboard (for example, Kibana for Elastic, Splunk for Splunk).
