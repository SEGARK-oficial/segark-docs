---
sidebar_position: 9
title: Observability (OTel)
description: "The two CentralOps observability surfaces: the in-app one, with no configuration, and the SRE one via OpenTelemetry, with metrics, traces, and logs over OTLP."
---

# Observability

CentralOps exposes observability on **two independent surfaces**:

- **Surface A — in-app (customer).** It comes ready to use, **with no configuration**. It is the
  operations view inside the product (data flow, pipeline health, dashboard).
- **Surface B — ops/SRE (OpenTelemetry).** **Opt-in.** OTel-native instrumentation
  (metrics + traces + logs) exported via **OTLP-push**, vendor-neutral: you plug in your
  own observability backend (Prometheus/Grafana, Loki, Tempo/Jaeger, Datadog, Zabbix…).

The two are decoupled: Surface A always works; you turn on B when the
SRE team wants to correlate everything in the company's monitoring stack.

---

## Surface A — what comes ready (no config) {#superfície-a--o-que-já-vem-pronto-sem-config}

Nothing to install. Available in the UI and in the health endpoints:

- **Route → [Data flow](./fluxo-de-dados.md)** (`/flow`) — Sources → Routing →
  Destinations map with throughput, per-destination health, and the **volume reduction & cost** card.
- **Overview → [Pipeline health](./pipeline-health.md)** (`/pipeline-health`) —
  mapping rate, quarantine, OCSF compliance.
- **Health/liveness:** `GET /readyz` (db/redis readiness — it does **not** report version or
  edition) and `GET /healthz`.

This rich per-vendor/stream breakdown lives in **Redis** with a TTL of ~3h (short-lived
series), separate from Surface B — so it does not depend on OTel.

---

## Surface B — OpenTelemetry (ops/SRE) {#superfície-b--opentelemetry-opssre}

### What you get {#o-que-você-ganha}

- **OTLP-push metrics.** Each child process (worker/dispatcher/beat) **pushes** its
  series at every interval — there is no scrape. It works behind NAT/egress-only.
- **Distributed traces.** The entire flow of an event — `collect → normalize → dispatch`
  → per-destination — with `traceparent` (W3C) propagated across the Celery boundary.
- **Logs correlated** by `trace_id`/`span_id` (a **separate** toggle, `OTEL_LOGS_ENABLED`,
  because the volume is high).
- **Vendor-neutral.** You export to **one** OTel Collector; the Collector does the *fan-out*
  to whichever backends you want. No vendor coupling in CentralOps. You can also
  export **directly** to a backend that receives OTLP — see
  [Export directly, without a Collector](#exportar-direto-sem-collector).
- **API traces** (optional, `OTEL_API_TRACING_ENABLED`): push ingestion, MCP, and console,
  as the `centralops-api` service.

### Step by step to turn it on {#passo-a-passo-para-ligar}

:::danger[The endpoint is MANDATORY when `OTEL_ENABLED=true`]

Turning on `OTEL_ENABLED=true` **without** an `OTEL_EXPORTER_OTLP_ENDPOINT` with a scheme
(`http://` or `https://`) makes OTel **turn itself off** with **one** warning:

```
OTEL_ENABLED=true mas nenhum endpoint OTLP com scheme
(OTEL_EXPORTER_OTLP_ENDPOINT vazio/sem http[s]://) — métricas OTel DESLIGADAS neste processo
```

This is **deliberate** (fail-safe): without an absolute endpoint, the SDK would build a relative URL
`/v1/metrics` and the exporter would fail on **every** cycle (`No scheme supplied`), polluting the log.
If YOUR compose/Helm defines `OTEL_EXPORTER_OTLP_ENDPOINT=` **empty**, that counts as
"present but empty" → OTel turns off. **Always set a real endpoint** when enabling OTel.

:::

**1) Have the OTel extras in the image.** The published images are already built with
`INSTALL_OTEL=true` (default). On a minimal custom build that passed `--build-arg
INSTALL_OTEL=false`, reinstall: `pip install -r backend/requirements-otel.txt`. Without the
packages, OTel degrades to a no-op (a single warning, the pipeline carries on).

**2) Bring up an OTel Collector.** The repository ships a ready-made **reference stack** in
[`compose/observability/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability)
(Collector + Prometheus + Loki + Tempo + Grafana). See [Consume the telemetry](#consumir-a-telemetria-collector--backends).

**3) Set the env of the `collector-*` services** (workers, dispatcher, beat). In Compose, in
`compose/.env`:

```dotenv
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318   # OBRIGATÓRIO (com scheme)
# opcionais:
OTEL_LOGS_ENABLED=true                # liga também o sinal de LOGS (volume alto)
OTEL_TRACES_SAMPLER_RATIO=1.0         # head-sampling 0..1 (1.0 = tudo; tail-sampling no Collector)
OTEL_SERVICE_NAME=centralops-collector
```

If the Collector is on **another network/host**, use the host IP + the published port
(e.g., `http://<IP-DO-HOST>:4318`), not the service DNS.

**4) Recreate the services:**

```bash
docker compose -f compose/docker-compose.yml up -d
```

On **Helm**, the same values become chart config (`config.otelEnabled`,
`config.otelExporterOtlpEndpoint`, `config.otelLogsEnabled`).

**5) Validate** — see [Validation](#validação).

### Environment variables {#variáveis-de-ambiente}

Set in the env of the `collector-*` services. Defaults in `backend/app/core/config.py`.

| Variable | Default (code) | What it does |
|---|---|---|
| `OTEL_ENABLED` | `false` | Turns on the OTel signals. OFF ⇒ **total no-op**, zero overhead. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `""` | The Collector's OTLP/HTTP endpoint (e.g., `http://otel-collector:4318`). **Mandatory with a scheme** when `OTEL_ENABLED=true` (see the fail-safe above). |
| `OTEL_SERVICE_NAME` | `centralops-collector` | `service.name` in the Resource (correlation in the ops backend). |
| `OTEL_METRIC_EXPORT_INTERVAL_MS` | `60000` | Metrics push interval (per process). |
| `OTEL_TRACES_SAMPLER_RATIO` | `1.0` | Head-sampling (0..1). 1.0 emits everything; let **tail-sampling** in the Collector decide what to keep (100% of errors/DLQ, sample the successes). |
| `OTEL_LOGS_ENABLED` | `false` | **Separate** toggle for the LOGS signal. Also requires `OTEL_ENABLED=true`. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `""` (= `http/protobuf`) | `http/protobuf` (port 4318) or `grpc` (port 4317). `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_PROTOCOL` override the global one. `http/json` falls back to `http/protobuf`; an unknown value turns the signal off with a warning. |
| `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` | `""` | **Per-signal** endpoint: it overrides `OTEL_EXPORTER_OTLP_ENDPOINT` and is used as given (full URL over HTTP). Sends each signal to a different backend. |
| `OTEL_API_TRACING_ENABLED` | `false` | HTTP API traces (the API service, not the `collector-*`). Requires `OTEL_ENABLED=true`. |
| `OTEL_API_SERVICE_NAME` | `centralops-api` | `service.name` of the API — separate from the workers in the service map. |
| `OTEL_API_EXCLUDED_URLS` | `/livez$,/readyz$,/assets/` | Regex (comma-separated) of API URLs that do not generate a trace. |

Read **directly by the SDK**, only through an environment variable (not through the application's `.env`):
`OTEL_EXPORTER_OTLP_HEADERS` (backend authentication — it is a secret), `..._CERTIFICATE`,
`..._CLIENT_CERTIFICATE`/`..._CLIENT_KEY` (mTLS), `..._COMPRESSION`, `..._TIMEOUT`,
`OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE`, and `OTEL_RESOURCE_ATTRIBUTES`.

:::note[The `docker-compose.yml` defaults differ from the code]

For dev, the compose overrides two: `OTEL_METRIC_EXPORT_INTERVAL_MS=15000` (push every
15 s, more responsive) and `OTEL_TRACES_SAMPLER_RATIO=0` (does not emit traces by default — turn it on by
raising the ratio). Adjust in your `compose/.env` as needed.

:::

### Push model — what to know (gotchas) {#modelo-push--o-que-saber-gotchas}

- **Silent drop.** If the Collector (`:4318`) is down, the SDK **drops**
  metrics/traces silently. Export is asynchronous — it **does not break collection**, and the
  `OTel ... ativo` log appears anyway (it only confirms that the instrumentation came up, not that the
  Collector is receiving).
- **The `up` series does not exist.** In the push model there is no scrape → there is no `up{job=...}`. Use
  **`collector_up`** (a heartbeat re-exported every cycle, with a `role` label =
  `worker`/`dispatcher`/`beat`) or `target_info` as a *liveness* signal in dashboards and
  alerts. It is also how you track **Beat health** (`collector_up{role="beat"}`).
- **`rate()` window.** With a push every 15–60 s, use `rate(...[5m])` — `rate(...[1m])`
  may return zero (fewer than 2 samples in the window).
- **Prometheus needs the remote-write flags** (see below) — without them, it rejects the push.
- **Export failure is counted.** `collector_otel_export_failures_total{signal}` goes up for each
  batch that the backend rejected or did not receive — it is the signal that telemetry is being lost
  (the `OTel ... ativo` log does not prove this).
- **Shutdown flushes the buffer.** The Celery prefork child exits through `os._exit()` and skips the
  SDK's `atexit`; CentralOps flushes spans, logs, and the last metrics interval on
  `worker_process_shutdown` (and at the end of the Kafka dispatcher).
- **A batch diverted to the DLQ is an error on the span**, even without an exception (open circuit breaker, missing
  destination, rejection by the sink): status `ERROR` + `error.type` + `centralops.dlq=true`.
- **No secret leaves through OTLP.** Exported logs (message, `extra`, exception), exceptions
  recorded on spans, and the URL of API requests go through the same redaction as stdout (PAT,
  Vault token, sensitive `key=value`, `Bearer`, credential in URL).

### Export directly, without a Collector {#exportar-direto-sem-collector}

CentralOps follows the OTLP configuration specification, so the **same** binary talks to
a Collector or directly to a backend that receives OTLP. For development and small
environments, direct works fine. In production, the OpenTelemetry project recommends a Collector
**next to** the service: it does *tail-sampling* (keeping 100% of errors), queuing, and retry
beyond what the SDK can handle, *fan-out* to several backends, and central data filtering. Without
it, the only control over trace volume is head-sampling (`OTEL_TRACES_SAMPLER_RATIO`).

```dotenv
# backend SaaS que recebe OTLP/HTTP com chave de API
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_ENDPOINT=https://<backend>:4318
OTEL_EXPORTER_OTLP_HEADERS=<cabeçalho>=<chave>        # segredo: injete via secret
OTEL_EXPORTER_OTLP_COMPRESSION=gzip

# cada sinal num lugar (ex.: métricas no receptor OTLP do Prometheus, traces no Tempo)
OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://prometheus:9090/api/v1/otlp/v1/metrics
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://tempo:4318/v1/traces
```

**Zabbix 8.0.** The Zabbix 8 OTLP receiver is the *APM collector* of the **proxy**, which only speaks
**gRPC** (port 4317) and writes to ClickHouse:

```dotenv
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_PROTOCOL=grpc
OTEL_EXPORTER_OTLP_ENDPOINT=http://<proxy-zabbix>:4317   # https:// = TLS
```

:::caution[Zabbix 8.0.0 + ClickHouse 26.3/26.4]

In Zabbix 8.0.0 the proxy sends the timestamp in a format that ClickHouse 26.3 and 26.4 reject,
and since the insert is asynchronous the proxy does not log the error: the data vanishes (issue ZBX-28212
in the Zabbix tracker). With ClickHouse 26.9 it works. Check
`system.asynchronous_insert_log` in ClickHouse before trusting this path; as an
alternative, a Collector with the `clickhouse` exporter writes directly to the `otel_*` tables.

:::

---

## Consume the telemetry (Collector → backends) {#consumir-a-telemetria-collector--backends}

CentralOps pushes **everything** via OTLP to **one** Collector, which does the *fan-out*:

```
collector-* (OTLP/HTTP :4318) → otel-collector → fan-out:
  métricas : prometheusremotewrite → Prometheus  :9090/api/v1/write
  logs     : otlphttp/loki         → Loki         :3100/otlp
  traces   : tail_sampling → batch → Tempo/Jaeger/Datadog
```

### Reference stack (ready to bring up) {#stack-de-referência-pronto-para-subir}

The repo ships Collector + Prometheus + Loki + Tempo + Grafana in
[`compose/observability/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability),
with the Collector config in `otel-collector-config.yaml` and Grafana dashboards already
provisioned:

```bash
cd compose/observability
cp .env.example .env    # ajuste hosts/portas se necessário
docker compose up -d
```

Then, point the `OTEL_EXPORTER_OTLP_ENDPOINT` of the `collector-*` services to that
Collector (`http://otel-collector:4318` on the same Docker network, or `http://<host>:4318`).

### Ready-made alerts {#alertas-prontos}

The reference stack ships with the alert rules and Alertmanager. **Out of the box nobody is notified**: alerts only show up on the Prometheus screen until you pick a channel.

To get them by email, Telegram, or Teams:

1. In `compose/observability/alertmanager.yml`, uncomment the channel you want and change the name on the two lines marked `CANAL`.
2. Save the password or token in `compose/observability/secrets/`, in the file the channel asks for (`smtp`, `telegram`, or `teams`). Only the container needs to read it:

   ```bash
   cd compose/observability
   sudo chown 65534 secrets/telegram && sudo chmod 600 secrets/telegram
   ```

3. Start Alertmanager and send a test alert:

   ```bash
   docker compose up -d alertmanager
   docker compose exec alertmanager amtool alert add TesteDeCanal severity=critical \
     --annotation=summary="teste de canal" --alertmanager.url=http://localhost:9093
   ```

A critical alert repeats every 4 hours while it lasts; a warning, every 24 hours.

The ones that matter most day to day:

| Alert | What it means | Level |
|---|---|---|
| `CentralOpsCollectionStopped` | A collection failed on every attempt in the last hour | Critical |
| `CentralOpsCollectionLagHigh` | A collection is more than 1 hour behind and cannot keep up with the volume | Warning |
| `CentralOpsParkedNearRetention` | A batch has been waiting for a destination for more than 5 days, and is deleted at 7 | Critical |
| `CentralOpsParkedBacklog` | Batches have been waiting for a destination for 30 minutes | Warning |
| `CentralOpsRawProcessingToDLQ` | Events stopped before reaching a destination | Critical |
| `CentralOpsDLQGrowing` | A destination is refusing events | Warning |
| `CentralOpsSyslogDroppingEvents` | The syslog receiver is losing events | Critical |
| `CentralOpsSyslogSpoolFilling` | The syslog receiver's disk is above 70% | Warning |
| `CentralOpsSyslogReceiverSilent` | The syslog receiver stopped showing signs of life | Critical |
| `CentralOpsEdgeAgentSilent` | A [collection agent](../integrations/collection-agent.md) has sent no signal for more than 10 minutes | Critical |
| `CentralOpsEdgeAgentDroppingEvents` | A collection agent lost events in the last 15 minutes | Critical |

The full list is in [`compose/observability/alerts/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability/alerts). Already have a Prometheus? Copy these rules into it and point its `alerting:` at Alertmanager. In Helm, turn on `monitoring.prometheusRule.enabled` (it needs the Prometheus Operator).

### Snippets per destination {#snippets-por-destino}

Snippets to paste into the `exporters:` + `service.pipelines:` of the Collector config. Replace
the `<PLACEHOLDER>`s.

**Prometheus — metrics (remote-write, production):**

```yaml
exporters:
  prometheusremotewrite:
    endpoint: http://<prometheus-host>:9090/api/v1/write   # <PLACEHOLDER>
    tls: { insecure: true }
service:
  pipelines:
    metrics:
      exporters: [prometheusremotewrite]
```

**Mandatory** flags on Prometheus (otherwise it rejects the push with 404):

```
--web.enable-remote-write-receiver
--enable-feature=otlp-write-receiver
--storage.tsdb.retention.time=15d
```

**Grafana Loki — logs (Loki 3.x, native OTLP):**

```yaml
exporters:
  otlphttp/loki:
    endpoint: http://<loki-host>:3100/otlp     # <PLACEHOLDER>
    tls: { insecure: true }
service:
  pipelines:
    logs:
      exporters: [otlphttp/loki]
```

**Grafana Tempo / Jaeger — traces:**

```yaml
exporters:
  otlphttp/tempo:
    endpoint: http://<tempo-host>:4318          # <PLACEHOLDER>
    tls: { insecure: true }
service:
  pipelines:
    traces:
      exporters: [otlphttp/tempo]               # mantenha tail_sampling + batch nos processors
```

**Datadog** (metrics + traces + logs in a single exporter):

```yaml
exporters:
  datadog:
    api:
      site: datadoghq.com
      key: <DD_API_KEY>                          # <PLACEHOLDER> (use um secret)
service:
  pipelines:
    metrics: { exporters: [datadog] }
    traces:  { exporters: [datadog] }
    logs:    { exporters: [datadog] }
```

:::tip[Separate Docker networks/projects]

If the CentralOps and monitoring stacks are in **distinct projects** (separate
Docker networks), the Collector does **not** reach `prometheus`/`loki` through service DNS — use the
**host IP** + published ports (e.g., `http://<IP-DO-HOST>:9090/api/v1/write`).

:::

---

## Validation {#validação}

1. **Instrumentation came up** — in the `collector-*` log:

   ```bash
   docker compose -f compose/docker-compose.yml logs collector-worker-priority | grep -i "OTel"
   # OTel metrics ativo (OTLP-push, N instrumentos, interval=..., endpoint=http://otel-collector:4318)
   # OTel tracing ativo (resource=centralops-collector, endpoint=...)
   ```

   If instead you see `... DESLIGADO ... OTEL_EXPORTER_OTLP_ENDPOINT vazio/sem
   http[s]://`, you hit the fail-safe — **set the endpoint** (section above).

2. **Metrics arriving** — in Prometheus/Grafana, query
   `sum by (role) (collector_up)` (there should be 1+ per role) and
   `rate(collector_events_in_total[5m])`.

3. **Traces** — trigger a collection and look for a `collect.cycle` → `dispatch.*` trace in
   Tempo/Jaeger.

4. **Logs** (if you turned on `OTEL_LOGS_ENABLED`) — filter by `service.name="centralops-collector"`
   in Loki/Datadog.

### Main metrics {#métricas-principais}

A few useful instruments for dashboards and alerts (full catalog in
`backend/app/collectors/otel_metrics.py`):

| Metric | Type | What for |
|---|---|---|
| `collector_up{role}` | gauge | Liveness per role (worker/dispatcher/**beat**). Absence ⇒ the process went down. |
| `collector_events_in_total{org_id,integration_id}` | counter | Ingestion volume (events IN). |
| `collector_bytes_in_total` | counter | Ingestion volume (bytes IN). |
| `collector_events_sent_total{destination_id,kind}` | counter | Delivered per destination. |
| `collector_dispatch_failures_total{target,reason}` | counter | Delivery failures. |
| `collector_dlq_total{destination_id,error_kind}` | counter | Events that went to the DLQ. |
| `collector_destination_breaker_state{destination_id}` | gauge | Circuit breaker per destination (1 = open). Aggregate with `max by (destination_id)`. |
| `collector_dataplane_consumer_lag{partition}` | gauge | Kafka consumer lag (data plane). |
| `collector_quarantine_total` | counter | Events in quarantine. |
| `collector_watermark_lag_seconds{integration_id,stream}` | gauge | **Real lag** of collection: `now − cursor position on the vendor's timeline`. It is the only signal that exposes a collector that runs without errors and is still hours behind. It only exists for sources with a date-based cursor. |
| `collector_cycles_skipped_locked_total{integration_id,stream}` | counter | Cycles skipped because the previous cycle of the same flow was still running. Rising steadily ⇒ the cycle now takes longer than the scheduled interval, that is, there is a backlog. |
| `collector_cycles_total{integration_id,stream,outcome}` | counter | Collection cycles by result: `ok`, `capped` (hit the cap), `stalled` (did not advance), and `error`. |
| `collector_parked_head_age_seconds` | gauge | Age of the oldest batch waiting for a destination. |
| `collector_syslog_dropped_total{reason}` | counter | Events the syslog receiver lost, with the reason. |
| `collector_syslog_spool_used_ratio` | gauge | How much of the syslog receiver's disk is in use, from 0 to 1. |
| `collector_edge_agent_events_total{agent_id,outcome}` | counter | Events delivered by each collection agent. `unknown_source` are the ones from a device with no source. |
| `collector_edge_agent_last_seen_timestamp_seconds{agent_id}` | gauge | Time of the agent's last signal. |

:::tip[A quiet source is not a late source]
Do not build an alert on `collector_watermark_lag_seconds` alone. When the source has no new events, that number grows even with collection up to date, and you end up ignoring the alert. The `CentralOpsCollectionLagHigh` rule only fires when, besides the lag, some cycle in the last hour hit the cap, did not advance, or failed. `collector_cursor_lag_seconds` does not work either: it reads zero even on a collector that is hours behind. More in [Events arriving hours late](../runbooks/collection-lag-backlog.md).
:::

---

## Next steps {#próximos-passos}

- **[Data flow](./fluxo-de-dados.md)** and **[Pipeline Health](./pipeline-health.md)** —
  Surface A (in-app), with no configuration.
- **[Runbooks](../runbooks/migration-and-boot.md)** — diagnostics when something gets stuck on boot
  or on delivery.
- `compose/observability/README.md` (in the repository) — details of the reference stack.
