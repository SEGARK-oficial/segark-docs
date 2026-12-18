---
sidebar_position: 2
title: Destinations (catalog and how to configure)
description: "Where CentralOps sends your events: destination types, when to use each one, and how to create, test, monitor, and rotate credentials through the interface."
---

# Destinations

A **Destination** is a place where CentralOps sends your already-normalized events: a SIEM (Splunk, Sentinel, Elasticsearch), a message bus (Kafka), a data lake (S3), a Syslog server, or a local file. Each destination is independent — you can create it, test the connection, follow its health, rotate the credential, and reprocess failed events, all through the interface.

Destinations is an administrator screen. You find it in the **Route → Destinations** menu.

---

## When to use {#quando-usar}

- **Mirror your alerts in the SIEM your team already operates.** If the SOC lives inside Splunk or Microsoft Sentinel, create a destination for that SIEM and the normalized events start arriving there automatically, in the format the tool expects.
- **Keep everything long-term for audit and compliance.** Create an S3 (or compatible) destination to archive the full event history cheaply, meeting retention and retroactive investigation requirements.
- **Distribute the same event to several teams at once.** You can have several active destinations — for example, Splunk for the SOC, Kafka for the data team, and S3 for the archive — and CentralOps sends to all of them simultaneously.

---

## How to choose the right destination {#como-escolher-o-destino-certo}

Use this table to decide which destination type to create:

| You want to... | Use the type |
|--------------|-----------|
| Send to the Splunk that is already your main SIEM | **Splunk HEC** |
| Send to Microsoft Sentinel / Defender / Azure | **Microsoft Sentinel** |
| Send to Elasticsearch or OpenSearch | **Elasticsearch / OpenSearch** |
| Insert into a high-volume columnar analytics database | **ClickHouse** |
| Forward to CrowdStrike Falcon Next-Gen SIEM | **CrowdStrike Falcon Next-Gen SIEM** |
| Search logs at long-term scale in CrowdStrike LogScale | **CrowdStrike Falcon LogScale** |
| Archive long-term for compliance and historical investigation | **Amazon S3** (or compatible: MinIO, R2, Ceph) |
| Publish events to a bus for other teams to consume | **Kafka** |
| Send to an observability stack (OpenTelemetry) | **OpenTelemetry (OTLP)** |
| Forward to a legacy SIEM or to Wazuh Manager via Syslog | **Syslog RFC 3164** or **Syslog RFC 5424** |
| Generate a local file for testing, backup, or staging | **JSONL file** |
| Integrate with SOAR, automation, or custom webhooks | **Generic webhook** |
| Centralize security logs in Datadog observability | **Datadog (Logs)** |
| Send to Google's SIEM (Chronicle) | **Google SecOps (Chronicle)** |
| Archive in standardized OCSF format in the AWS data lake | **Amazon Security Lake** |

You don't have to choose just one. It is common to have Splunk for day-to-day operations and S3 for retention, running at the same time.

---

## Catalog of available destinations {#catálogo-de-destinos-disponíveis}

All the types below are ready to use. When creating a destination, you choose the type from a list and the interface shows only the fields for that type.

### Splunk HEC {#splunk-hec}

Sends events to Splunk (Enterprise or Cloud) through the HTTP Event Collector.

- **When to use:** your team already operates Splunk as its main SIEM.
- **What you enter:** HEC address (URL), index, sourcetype, and whether the connection uses TLS.
- **Credential:** the HEC token.

### Elasticsearch / OpenSearch {#elasticsearch--opensearch}

Ingests events into an Elasticsearch or OpenSearch cluster.

- **When to use:** you search and build dashboards in Elastic/OpenSearch (or Kibana).
- **What you enter:** cluster address, index, and the authentication type.
- **Credential:** the API key (when key authentication is selected).
- **Highlights:** avoids duplicating events on resends and allows deleting events by criteria, meeting deletion requests (LGPD).

### ClickHouse {#clickhouse}

Inserts events into a columnar analytics database (ClickHouse OSS, ClickHouse Cloud, or compatible) through the HTTP interface.

- **When to use:** you index a high volume of events for columnar analysis/querying (SIEM/observability data lake).
- **What you enter:** URL, database, table, user, and whether you want to ignore fields with no matching column.
- **Credential:** the ClickHouse user's password.
- **Details:** see [Destination: ClickHouse](./destination-clickhouse.md).

### CrowdStrike Falcon Next-Gen SIEM {#crowdstrike-falcon-next-gen-siem}

Forwards events to Falcon Next-Gen SIEM through a HEC connector.

- **When to use:** you operate Falcon NG-SIEM and want the normalized events there for detection and correlation.
- **What you enter:** the HEC connector URL (generated in the Falcon console) and, optionally, sourcetype/source.
- **Credential:** Falcon's ingestion (HEC) token.
- **Details:** see [Destination: CrowdStrike Falcon Next-Gen SIEM](./destination-crowdstrike-ngsiem.md).

### CrowdStrike Falcon LogScale {#crowdstrike-falcon-logscale}

Forwards events to Falcon LogScale (formerly Humio) through a HEC-compatible endpoint.

- **When to use:** you use LogScale for long-term, large-scale log search.
- **What you enter:** the LogScale ingestion URL (depends on your region/cloud) and, optionally, sourcetype/source.
- **Credential:** the LogScale ingestion token.
- **Details:** see [Destination: CrowdStrike Falcon LogScale](./destination-crowdstrike-logscale.md).

### Amazon S3 {#amazon-s3}

Object storage for a data lake or long-term archive. Works with AWS S3 and compatible services (MinIO, Cloudflare R2, Ceph).

- **When to use:** long-term retention, compliance, and low-cost historical investigation.
- **What you enter:** bucket name, region, folder prefix, and whether you want compression.
- **Credential:** the secret access key (or none, when the environment uses an access role from the cloud itself).
- **Highlights:** compression to reduce cost and deletion of events by criteria (LGPD).

### Microsoft Sentinel {#microsoft-sentinel}

Ingests into Microsoft Sentinel through the logs ingestion API.

- **When to use:** your security platform is Microsoft Defender / Azure / Sentinel.
- **What you enter:** the ingestion endpoint, the data collection rule (DCR) identifier, the stream name, and the Entra ID application details (tenant and client).
- **Credential:** the application secret (client secret).

### Kafka {#kafka}

Publishes events to an Apache Kafka topic.

- **When to use:** other teams consume the events from a message bus.
- **What you enter:** the bootstrap servers, the topic, the security protocol, and the user.
- **Credential:** the SASL password (when SASL authentication is enabled).

### OpenTelemetry (OTLP) {#opentelemetry-otlp}

Sends events as logs in the OpenTelemetry (OTLP/HTTP) standard to observability stacks.

- **When to use:** you centralize logs and metrics in an observability stack (OpenTelemetry Collector and similar).
- **What you enter:** the collector endpoint and, optionally, headers and resource attributes.
- **Credential:** usually none (authentication, when it exists, goes in the headers).

### Syslog RFC 3164 {#syslog-rfc-3164}

Forwards via Syslog in the classic (BSD) format, with the content in JSON.

- **When to use:** integration with Wazuh Manager or another traditional Syslog receiver.
- **What you enter:** host, port, and whether the connection uses TLS.
- **Credential:** none.

### Syslog RFC 5424 {#syslog-rfc-5424}

Forwards via Syslog in the modern format, with structured data.

- **When to use:** integration with SIEMs such as QRadar, ArcSight, or modern syslog-ng.
- **What you enter:** host, port, and whether the connection uses TLS.
- **Credential:** none.

### JSONL file {#arquivo-jsonl}

Writes events to a local file, one line per event.

- **When to use:** testing, backup, or a staging area.
- **What you enter:** the folder where the files are written.
- **Credential:** none.

### Generic webhook {#webhook-genérico}

Sends events via HTTP POST to any endpoint (SOAR, automation, ad-hoc integrations).

- **When to use:** integration with an orchestration, automation, or SOAR tool; webhooks on custom platforms.
- **What you enter:** endpoint URL, HTTP method (POST or PUT), authentication mode (none, Bearer, or Basic), packaging format (array of events or NDJSON), body type (standard envelope or normalized events), custom headers, and whether the TLS certificate is validated.
- **Credential:** Bearer token or a username and password pair (Basic auth), depending on the chosen mode.
- **Highlights:** flexible authentication, multiple packaging formats, support for custom headers.

### Datadog (Logs) {#datadog-logs}

Ingests events into Datadog for observability and security analysis.

- **When to use:** you already operate observability in Datadog and want to centralize security logs there.
- **What you enter:** Datadog site (datadoghq.com, datadoghq.eu, or a custom endpoint), service name, source identifier (ddsource), and tags for context.
- **Credential:** the Datadog API key (DD-API-KEY).
- **Highlights:** native integration with Datadog dashboards and alerts.

### Google SecOps (Chronicle) {#google-secops-chronicle}

Sends events to Google's SIEM through the logs ingestion API.

- **When to use:** you use Google SecOps (Chronicle) as your SIEM or threat analysis platform.
- **What you enter:** project ID, instance identifier, region, log location, log type, and forwarder identifier.
- **Credential:** JSON service account file (authenticates via OAuth2).
- **Highlights:** threat analysis integrated with Chronicle, automatic enrichment.

### Amazon Security Lake {#amazon-security-lake}

Archives events in Parquet OCSF format in the AWS security data lake.

- **When to use:** enterprise-level centralized retention, historical investigation, and compliance with the OCSF standard.
- **What you enter:** S3 bucket name, AWS account ID, region, source identifier, compression (Zstandard or Snappy).
- **Credential:** AWS secret access key (or none, when the environment uses an access role from the EC2/ECS instance itself).
- **Prerequisite:** the custom source must be registered in Security Lake.
- **Highlights:** standardized format (OCSF) compatible with analysis in various tools, with no practical retention limit.

---

## How to create a destination {#como-criar-um-destino}

1. Go to **Route → Destinations**.
2. Click the button to create a new destination.
3. Give it a **name** that identifies the destination (for example, "Splunk Production").
4. Choose the **type** from the list — the interface adjusts the fields according to the selected type.
5. Fill in the **connection fields** that appear (address, index, topic, bucket, etc.).
6. If the type requires a **credential**, type it in the indicated field. The credential is encrypted when saved and **never displayed back** — the screen only indicates that a credential is stored.
7. Save.

When you save, the destination appears in the list. From there you can test the connection and follow its health.

### Delivery settings (optional) {#ajustes-de-entrega-opcional}

Each destination has a **delivery policy** with default values that work well in most cases. You only need to touch this if you want to optimize for a specific scenario:

| Setting | What it is for |
|--------|----------------|
| **Batch size** | How many events CentralOps groups before sending. Larger batches reduce the number of requests; smaller ones reduce latency. |
| **Automatic retry** | How many times to try again, with increasing wait, when the destination fails temporarily. |
| **Protection against an unstable destination** | Automatically pauses sending when the destination accumulates consecutive failures and resumes on its own after a while, avoiding hammering a destination that is down. |
| **Simulation mode (shadow)** | CentralOps formats and validates the events, but **does not send**. Useful to preview before actually activating. |
| **Ordered delivery (ordered)** | Events reach the destination in the order they entered the pipeline, even after an outage. Turn it on only if the destination correlates by arrival order, like Wazuh's sequence and frequency rules. In exchange, the destination receives one batch at a time and, after an outage, only receives new data when the backlog has finished going out. |

Leave the fields blank to use the type's defaults.

:::note
Some more advanced processing settings (concurrency, queue limits, send timeout) are defined by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.
:::

:::caution[Fields that still have no effect]
The **storage tier** (hot/cold) and **retention days** fields are informational in this version: you can fill them in to record the intent, but they **do not yet execute** a storage change or automatic expiration. Treat them as an annotation until this feature is released.
:::

### Automatic routing {#roteamento-automático}

When you create a destination, CentralOps already includes it in the event flow automatically — you don't need to configure anything to start receiving events in it. If you want fine control over which events go to which destinations, use the **Route → Routes** screen (also administrator-only).

---

## Test the connection {#testar-a-conexão}

Before trusting a new destination, test the connection. This validates the credential and connectivity **without** having to wait for real events.

1. In the **Destinations** list, find the destination.
2. Trigger the **test connection** option next to it.
3. The result appears right away:
   - **Success:** the destination responded and the interface shows the latency (for example, "connected, 42 ms").
   - **Failure:** the interface shows the specific reason (for example, "timed out while connecting").

The test uses the credential only in memory and doesn't send events.

### Preview the format (simulation) {#pré-visualizar-o-formato-simulação}

If you want to see **exactly how the event goes out** to that destination before turning it on, use the **simulation mode (shadow)** in the delivery policy. CentralOps formats a sample event in the destination's format and shows the result, without actually sending anything.

---

## Follow the health {#acompanhar-a-saúde}

The **Destinations** screen shows the health of all destinations at once, with events per second, volume, and the state of each one:

| State | What it means | What to do |
|--------|-----------------|-------------|
| **Healthy** | All good, no recent failures | No action |
| **Degraded** | Working, but there are events that weren't accepted in the last 24 h | Open the destination and review the retry queue |
| **Unstable** | Sending was paused by the protection against an unstable destination (many consecutive failures) | Wait for automatic recovery or review the credential and the destination's availability |
| **Disabled** | The destination is turned off | Re-enable it, if that is the case |
| **Unavailable** | The health couldn't be read at the moment | Try again; if it persists, talk to the platform administrator |

### Retry queue (events that weren't accepted) {#fila-de-reenvio-eventos-que-não-foram-aceitos}

When a destination rejects or can't receive an event, it goes to that destination's **retry queue**. By opening the destination, you see the stuck events, grouped by failure reason, and can **reprocess them** (try sending again) directly through the interface.

### Recent events and metrics {#eventos-recentes-e-métricas}

In each destination's detail you also find:

- **Recent events** that passed through that destination, for a quick check.
- **Metrics over time:** events per second, volume, rejections, and average latency.

---

## Credentials {#credenciais}

A destination's credential (token, password, key) is always **encrypted** and never displayed back — the screen only indicates that it exists.

| Action | When to use | How to do it |
|------|-------------|------------|
| **Rotate the credential** | Periodic renewal or expired token | In the destination's detail, enter the new credential. Delivery starts using the new one without interruption. |
| **Revoke the credential** | The credential was compromised | Revoke it through the interface. The destination is disabled and stops receiving events until you register a new credential. |

Every read, rotation, or revocation of a credential is recorded in the destination's history, for audit.

---

## History and traceability {#histórico-e-rastreabilidade}

- **Change history:** each destination keeps a record of creation, editing, and deletion. Credentials never appear in clear text in this history.
- **Event traceability:** you can check which destinations a specific event passed through and the delivery result at each one. This trail is available for a limited period (a few days).

---

## Common problems {#problemas-comuns}

| Symptom | Likely cause | What to do |
|---------|----------------|-------------|
| The test passes, but events don't arrive | Destination disabled or without a route | Check the state on the Destinations screen; adjust routing in **Route → Routes** |
| The retry queue grows and the destination becomes "unstable" | Expired credential or destination down | Test the connection; rotate the credential if needed; check whether the destination is available |
| Event too large error | The event exceeded the size the destination accepts | Reduce the batch size or adjust normalization |
| Authentication error | Invalid or revoked token | Rotate the credential and check the destination's history |
| High latency | The destination is slow or overloaded | Check the destination's performance; fine concurrency adjustments are made by the infrastructure team |
| Duplicated events | Resend after a temporary failure on destinations that guarantee "at least once" | Expected; deduplication is up to the final destination |

---

## Next steps {#próximos-passos}

- **Control which events go to each destination:** [Routing](./routing.md)
- **Adjust normalization before delivery:** [Mapping and Normalization](../normalization/overview.md)
- **See delivery metrics and traces:** [Observability](./observability.md)
