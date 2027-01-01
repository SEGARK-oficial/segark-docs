---
sidebar_position: 8
title: Push ingestion (edge-collector)
description: Use a Vector or Fluent Bit edge-collector to send events in real time to CentralOps over HTTPS, with an ingestion token, Splunk HEC, and OpenTelemetry.
---

# Push ingestion (edge-collector)

Some security sources don't have a polling API — they **push events** to you in real time. CentralOps receives these events through an **edge-collector** (Vector or Fluent Bit) that you run close to the source and that forwards them over HTTPS to CentralOps.

## When to use {#quando-usar}

- **Real-time events from FortiGate or Windows Event Log.** Instead of waiting for scheduled collections, you receive events as they happen.
- **Reduce detection latency.** Events reach CentralOps less than 20 seconds after being generated, allowing a faster response.
- **Collect from sources without an API.** Products such as FortiGate (syslog) and Windows Event Log (WEC/WEF) only send data via native push.

If the product isn't in the catalog but exports JSON, use the [generic source](./custom-json.md): you create the stream, CentralOps creates the mapping, and the transport is this same one.

Does the device speak syslog? You do not need the edge-collector. Send straight to the [syslog receiver](./syslog-receiver.md) or install the [collection agent](./collection-agent.md) in the client's network.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the push integration (**Collect -> Integrations** menu), issues and rotates tokens.
- **Infrastructure operator:** configures the edge-collector (Vector or Fluent Bit) close to the source, using the provided endpoint and token.
- **Other profiles:** follow collection in **Overview -> Pipeline health** and search events at the destination, as with any other source.

## Step 1: Create the integration in CentralOps {#passo-1-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click to add a new integration.
3. Choose **Fortinet FortiGate** or **Windows Event Log (WEC)** from the list.
4. Fill in the fields:

   | Field | What to enter |
   |---|---|
   | **Name** | A name to identify this connection (e.g., "FortiGate - SP Branch"). |
   | **Organization** | Select the organization the integration applies to. |

5. Save the integration. You don't need to provide polling credentials — only a name and organization.

## Step 2: Generate the ingestion token {#passo-2-gerar-o-token-de-ingestão}

1. On the integration's screen, open the **Overview** tab and find the **Push ingestion** panel.
2. Click **Issue token** to generate a new token.
3. The token is shown **only once**. Copy it and keep it somewhere safe (you will need to configure it in the edge-collector).

   :::warning[Copy the token right away]

   After you close the panel, the token will not be shown again. If you need it later, use **Rotate token** (which invalidates the previous one and issues a new one).

   :::

## Step 3: Configure the edge-collector {#passo-3-configurar-o-edge-collector}

The **Push ingestion** panel shows a configuration snippet ready to copy into your edge-collector.

**Example with Vector:**

```toml
[sources.fortinet_syslog]
type = "syslog"
address = "0.0.0.0:514"
protocol = "udp"

[sinks.centralops_push]
type = "http"
uri = "https://sua-url/api/ingest/traffic"
encoding.codec = "json"
method = "post"
headers.Authorization = "Bearer coi_3_xxxxxxxxxxxxx"
```

Replace:
- `sua-url` with your CentralOps URL.
- `coi_3_xxxxxxxxxxxxx` with the token you copied in Step 2.
- The stream (`fortinet-fortigate`, `windows-event-log`, etc.) must match the integration.

For Vector or Fluent Bit installation instructions, see the specific documentation:

- [Fortinet FortiGate](./fortinet-fortigate.md)
- [Windows Event Log (WEC)](./windows-event-log.md)

## Step 4: Verify ingestion {#passo-4-verificar-a-ingestão}

As soon as the edge-collector starts sending events:

1. Open **Collect -> Integrations** and select the integration.
2. In the **Push ingestion** panel, you will see:
   - **Ingestion rate** — events received in the last few minutes.

   Events wait in the data-plane log, never in a CentralOps queue; processing lag appears in its metrics.

3. After ~20 seconds, the events should appear at the destination your routes send them to.

If nothing appears after a few minutes, check the [Troubleshooting](#solução-de-problemas) section.

## Token security {#segurança-do-token}

- The token is the **only credential needed** for the edge-collector to send events — no user session is required.
- CentralOps stores only a **hash** of the token, never the readable value.
- Each token is **unique per integration** — compromising one token only affects that integration.
- Use **Rotate token** to invalidate an old token and issue a new one with no downtime (the edge-collector may be using the old one while you do this operation).

## Data flow and latency {#fluxo-de-dados-e-latência}

Events follow this path:

```
Fonte (FortiGate/Windows Event Log)
  → Edge-collector (Vector/Fluent Bit)
    → POST HTTPS para {sua-url}/api/ingest/<stream>
      → CentralOps normaliza e roteiza (mesma pipeline das fontes de polling)
        → Eventos normalizados (ou Quarentena se houver erro de normalização)
          → Destinos configurados (Splunk, S3, Kafka, etc.)
```

**Typical latency:**

- From the generated event to the edge-collector: depends on the protocol (syslog is practically immediate).
- From the edge-collector to CentralOps: ~2–5 seconds (HTTPS + TLS handshake).
- From CentralOps to the destinations: a few seconds (processing reads the log continuously).
- **Total: ~20 seconds** under normal conditions.

## Overload protection {#proteção-contra-sobrecarga}

A push event is only acknowledged after being durably written:

- The `200` (or `207`) response goes out **after** the batch was written to the data-plane log (Kafka), with confirmation from the replicas. A `200` means the event is stored, even if processing is stopped.
- If the data-plane is unavailable, the request is **refused with `503`** and a `Retry-After` header. Nothing from that batch is written.
- The edge-collector retries on its own: Vector and Fluent Bit treat `503` as a temporary failure and keep the events in their disk buffer until CentralOps accepts again.
- Processing reads the log at its own pace. If it lags, events wait in the log (24 hours by default) instead of being refused. Increasing the number of processors increases push throughput.

Example of an accepted response:

```json
{
  "accepted": 100
}
```

If the edge-collector receives `503` frequently, the data-plane is down or unstable. In that case:
- Confirm that the edge-collector's disk buffer has space to hold the events during the wait.
- Talk to the platform administrator: broker health and processing lag appear in the data-plane metrics.

## Batch size {#tamanho-do-lote}

| Limit | Value | If you exceed it |
|---|---|---|
| Request body, after decompression | 16 MiB | `413`, nothing is written |
| Events per request | 20,000 | `413`, nothing is written |
| One event | 1 MiB | Only that event is refused; the others go in |

Do you have your own proxy in front of CentralOps? Allow the same size on `/api/ingest/`. On nginx, use `client_max_body_size 16m;`, because its default is 1 MiB.

In NDJSON, send one event per line, separated by `\n`.

## Resend without duplicates {#reenviar-sem-duplicar}

CentralOps drops repeated events. Out of the box it compares the content, and that has a side effect: two identical lines that really happened become a single event.

If that matters to you, send the `X-CentralOps-Batch-Id` header with one id per batch:

```bash
curl -XPOST "https://sua-url/api/ingest/traffic" \
  -H "Authorization: Bearer coi_3_xxxxxxxxxxxxx" \
  -H "Content-Type: application/x-ndjson" \
  -H "X-CentralOps-Batch-Id: 5f0c2e9a-1b7d-4c1e-9a53-0d8f6b1c2e77" \
  --data-binary @lote.ndjson
```

- Identical lines inside the batch count as different events.
- Need to resend? Use the same id, with the same events in the same order. Nothing is duplicated.
- New batch, new id. A UUID works. If you reuse an id with other content, those events are dropped as repeats.

The id takes 1 to 64 characters: letters, numbers, dot, hyphen, and underscore. The response returns the value in `batch_id`. On the Splunk HEC, OpenTelemetry, and Firehose routes the header is ignored.

CentralOps remembers events for one hour, in memory. A resend after that, or after the processor restarts, may create duplicates.

## Other formats: Splunk HEC and OpenTelemetry {#outros-formatos-splunk-hec-e-opentelemetry}

Besides JSON/NDJSON, the same ingestion token accepts two formats that many agents already speak. The guarantees are the same: a success response only after the batch is written, `503` with `Retry-After` when it isn't, and a body with `Content-Encoding: gzip` is accepted.

| Format | URL to configure in the agent | Authentication |
| --- | --- | --- |
| Splunk HEC (events) | `https://<host>/api/ingest/hec/<stream>` (the agent appends `/services/collector/event`) | `Authorization: Splunk <ingestion token>` |
| Splunk HEC (raw, one line per event) | `https://<host>/api/ingest/hec/<stream>/services/collector/raw` | `Authorization: Splunk <ingestion token>` |
| OTLP/HTTP logs (JSON or protobuf) | `https://<host>/api/ingest/otlp/<stream>` (the exporter appends `/v1/logs`) | `Authorization: Bearer <ingestion token>` |

- **HEC:** the `event` field becomes the event (object) or `message` (text). `host`, `source`, `sourcetype`, `index`, `time`, and `fields` are kept in `_hec`. The `/services/collector/health` healthcheck responds like Splunk's.
- **OTLP:** each log record becomes an event. A map body becomes the event's fields; a text body becomes `message`. Attributes, resource, scope, severity, times, and trace are kept in `_otlp`.

## Quick test with curl {#teste-rápido-com-curl}

To confirm the token works:

```bash
curl -XPOST "https://sua-url/api/ingest/traffic" \
  -H "Authorization: Bearer coi_3_xxxxxxxxxxxxx" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary '{"srcip":"10.0.0.1","action":"accept"}'
```

Expected response:

```json
{
  "accepted": 1
}
```

If you receive `401` or `403`, the token is invalid or expired — rotate it to generate a new one.

## What is collected {#o-que-é-coletado}

Each push integration collects specific event types:

| Integration | Event types | Reference |
|---|---|---|
| **Fortinet FortiGate** | Firewall logs (traffic, threats, sessions) | [Fortinet FortiGate](./fortinet-fortigate.md) |
| **Windows Event Log (WEC)** | Windows events (security, system, application) | [Windows Event Log](./windows-event-log.md) |

Events are normalized to the standard CentralOps format, so they can be searched and correlated with the other sources. If a field can't be converted, the event goes to **Quarantine** (**Normalize -> Quarantine** menu), where you can review and reprocess it.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| **Edge-collector can't connect** | Incorrect URL or a firewall blocking HTTPS to CentralOps | Confirm the URL is correct and complete (with `https://`). Check whether a firewall is blocking port 443 to CentralOps. Test: `curl -v https://sua-url/api/ingest/traffic`. |
| **401 or 403 error when sending** | Token invalid, expired, or already rotated | Confirm the token in the integration. If it was recently rotated, update the edge-collector with the new token. |
| **413 error when sending** | Batch above the limit, or a proxy on the way with a lower limit | Make the batch smaller in the edge-collector or raise the proxy limit. See [Batch size](#tamanho-do-lote). |
| **Buffer too high (many drops)** | Edge-collector sending faster than CentralOps processes | Reduce the ingestion rate in the edge-collector (batch size, flush interval). Check whether the destinations (Splunk, S3, Kafka) are slow in **Route -> Destinations**. |
| **No events appearing** | Edge-collector isn't sending or events are in quarantine | Confirm the edge-collector is running and sending (the `curl` test above). If the test returns `"accepted":1`, but events don't appear in **Detect -> Saved queries**, check **Normalize -> Quarantine**. |
| **Many events in quarantine** | Normalization or field mapping problem | Open **Normalize -> Quarantine**, select an event from the push integration, and see the reason for the error. Fix the field mapping in the integration if necessary. |

## Next steps {#próximos-passos}

- **Configure the specific edge-collector:** see [Fortinet FortiGate](./fortinet-fortigate.md) or [Windows Event Log](./windows-event-log.md).
- **Are events appearing?** See [Quarantine](../operations/quarantine.md) to understand how to handle events that weren't normalized.
- **Monitor the integration's health:** open **Overview -> Pipeline health** for detailed metrics.
- **Route events to destinations:** use the [Routing](../outputs/routing.md) screen to define where events go after being normalized.
