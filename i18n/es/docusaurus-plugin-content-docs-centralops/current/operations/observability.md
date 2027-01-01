---
sidebar_position: 9
title: Observabilidad (OTel)
description: "Las dos superficies de observabilidad de CentralOps: la in-app, sin configuración, y la de SRE mediante OpenTelemetry, con métricas, traces y logs por OTLP."
---

# Observabilidad

CentralOps expone observabilidad en **dos superficies independientes**:

- **Superficie A — in-app (cliente).** Ya viene lista, **sin ninguna configuración**. Es la
  visión de operación dentro del producto (flujo de datos, salud del pipeline, dashboard).
- **Superficie B — ops/SRE (OpenTelemetry).** **Opt-in.** Instrumentación OTel-native
  (métricas + traces + logs) exportada mediante **OTLP-push**, vendor-neutral: conectas tu
  backend de observabilidad (Prometheus/Grafana, Loki, Tempo/Jaeger, Datadog, Zabbix…).

Las dos están desacopladas: la Superficie A siempre funciona; la B la activas cuando el equipo de
SRE quiera correlacionar todo en el stack de monitoreo de la empresa.

---

## Superficie A — lo que ya viene listo (sin config) {#superfície-a--o-que-já-vem-pronto-sem-config}

Nada que instalar. Disponible en la UI y en los endpoints de salud:

- **Enruta → [Flujo de datos](./fluxo-de-dados.md)** (`/flow`) — mapa Fuentes → Enrutamiento →
  Destinos con throughput, salud por destino y la tarjeta de **reducción de volumen y costo**.
- **Visión general → [Salud del pipeline](./pipeline-health.md)** (`/pipeline-health`) —
  tasa de mapeo, cuarentena, conformidad OCSF.
- **Health/liveness:** `GET /readyz` (disponibilidad de db/redis — **no** informa versión ni
  edición) y `GET /healthz`.

Ese desglose rico por vendor/stream vive en **Redis** con TTL de ~3h (serie de corta
duración), separado de la Superficie B — por eso no depende de OTel.

---

## Superficie B — OpenTelemetry (ops/SRE) {#superfície-b--opentelemetry-opssre}

### Qué obtienes {#o-que-você-ganha}

- **Métricas OTLP-push.** Cada proceso hijo (worker/dispatcher/beat) **empuja** sus
  series en cada intervalo — no hay scrape. Funciona detrás de NAT/egress-only.
- **Traces distribuidos.** El flujo completo de un evento — `collect → normalize → dispatch`
  → por destino — con `traceparent` (W3C) propagado a través del boundary de Celery.
- **Logs correlacionados** por `trace_id`/`span_id` (toggle **separado**, `OTEL_LOGS_ENABLED`,
  porque el volumen es alto).
- **Vendor-neutral.** Exportas a **un** OTel Collector; el Collector hace el *fan-out*
  hacia los backends que quieras. Ningún acoplamiento a proveedor en CentralOps. También se puede
  exportar **directo** a un backend que reciba OTLP — consulta
  [Exportar directo, sin Collector](#exportar-direto-sem-collector).
- **Traces de la API** (opcional, `OTEL_API_TRACING_ENABLED`): ingesta push, MCP y consola,
  como el servicio `centralops-api`.

### Paso a paso para activarlo {#passo-a-passo-para-ligar}

:::danger[El endpoint es OBLIGATORIO cuando `OTEL_ENABLED=true`]

Activar `OTEL_ENABLED=true` **sin** un `OTEL_EXPORTER_OTLP_ENDPOINT` con scheme
(`http://` o `https://`) hace que OTel se **autodesactive** con **un** warning:

```
OTEL_ENABLED=true mas nenhum endpoint OTLP com scheme
(OTEL_EXPORTER_OTLP_ENDPOINT vazio/sem http[s]://) — métricas OTel DESLIGADAS neste processo
```

Esto es **intencional** (fail-safe): sin un endpoint absoluto, el SDK armaría una URL relativa
`/v1/metrics` y el exporter fallaría en **cada** ciclo (`No scheme supplied`), contaminando el log.
Si TU compose/Helm define `OTEL_EXPORTER_OTLP_ENDPOINT=` **vacío**, cuenta como
"presente pero vacío" → OTel se desactiva. **Siempre define un endpoint real** al activar OTel.

:::

**1) Ten los extras de OTel en la imagen.** Las imágenes publicadas ya se construyen con
`INSTALL_OTEL=true` (default). En una build propia mínima que pasó `--build-arg
INSTALL_OTEL=false`, reinstala: `pip install -r backend/requirements-otel.txt`. Sin los
paquetes, OTel degrada a no-op (un warning único, el pipeline sigue).

**2) Levanta un OTel Collector.** El repositorio incluye un **stack de referencia** listo en
[`compose/observability/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability)
(Collector + Prometheus + Loki + Tempo + Grafana). Consulta [Consumir la telemetría](#consumir-a-telemetria-collector--backends).

**3) Define el env de los servicios `collector-*`** (workers, dispatcher, beat). En Compose, en
`compose/.env`:

```dotenv
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318   # OBRIGATÓRIO (com scheme)
# opcionais:
OTEL_LOGS_ENABLED=true                # liga também o sinal de LOGS (volume alto)
OTEL_TRACES_SAMPLER_RATIO=1.0         # head-sampling 0..1 (1.0 = tudo; tail-sampling no Collector)
OTEL_SERVICE_NAME=centralops-collector
```

Si el Collector está en **otra red/host**, usa la IP del host + el puerto publicado
(ej.: `http://<IP-DO-HOST>:4318`), no el DNS de servicio.

**4) Recrea los servicios:**

```bash
docker compose -f compose/docker-compose.yml up -d
```

En **Helm**, los mismos valores se convierten en config del chart (`config.otelEnabled`,
`config.otelExporterOtlpEndpoint`, `config.otelLogsEnabled`).

**5) Valida** — consulta [Validación](#validação).

### Variables de entorno {#variáveis-de-ambiente}

Definidas en el env de los servicios `collector-*`. Valores predeterminados en `backend/app/core/config.py`.

| Variable | Predeterminado (código) | Qué hace |
|---|---|---|
| `OTEL_ENABLED` | `false` | Activa las señales OTel. OFF ⇒ **no-op total**, cero overhead. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `""` | Endpoint OTLP/HTTP del Collector (ej.: `http://otel-collector:4318`). **Obligatorio con scheme** cuando `OTEL_ENABLED=true` (consulta el fail-safe anterior). |
| `OTEL_SERVICE_NAME` | `centralops-collector` | `service.name` en el Resource (correlación en el backend de ops). |
| `OTEL_METRIC_EXPORT_INTERVAL_MS` | `60000` | Intervalo del push de métricas (por proceso). |
| `OTEL_TRACES_SAMPLER_RATIO` | `1.0` | Head-sampling (0..1). 1.0 emite todo; deja que el **tail-sampling** del Collector decida qué retener (100% de error/DLQ, muestrea el éxito). |
| `OTEL_LOGS_ENABLED` | `false` | Toggle **separado** de la señal de LOGS. Requiere también `OTEL_ENABLED=true`. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `""` (= `http/protobuf`) | `http/protobuf` (puerto 4318) o `grpc` (puerto 4317). `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_PROTOCOL` prevalecen sobre el global. `http/json` cae a `http/protobuf`; un valor desconocido desactiva la señal con un aviso. |
| `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` | `""` | Endpoint **por señal**: prevalece sobre `OTEL_EXPORTER_OTLP_ENDPOINT` y se usa tal cual viene (URL completa en HTTP). Envía cada señal a un backend distinto. |
| `OTEL_API_TRACING_ENABLED` | `false` | Traces de la API HTTP (servicio de la API, no de los `collector-*`). Requiere `OTEL_ENABLED=true`. |
| `OTEL_API_SERVICE_NAME` | `centralops-api` | `service.name` de la API — separada de los workers en el mapa de servicios. |
| `OTEL_API_EXCLUDED_URLS` | `/livez$,/readyz$,/assets/` | Regex (separadas por coma) de URLs de la API que no generan trace. |

Leídas **directamente por el SDK**, solo por variable de entorno (no por el `.env` de la aplicación):
`OTEL_EXPORTER_OTLP_HEADERS` (autenticación del backend — es un secreto), `..._CERTIFICATE`,
`..._CLIENT_CERTIFICATE`/`..._CLIENT_KEY` (mTLS), `..._COMPRESSION`, `..._TIMEOUT`,
`OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` y `OTEL_RESOURCE_ATTRIBUTES`.

:::note[Los valores predeterminados de `docker-compose.yml` difieren del código]

Para dev, el compose sobrescribe dos: `OTEL_METRIC_EXPORT_INTERVAL_MS=15000` (push cada
15 s, más reactivo) y `OTEL_TRACES_SAMPLER_RATIO=0` (no emite traces por defecto — actívalo
subiendo el ratio). Ajusta en tu `compose/.env` según la necesidad.

:::

### Modelo push — qué debes saber (gotchas) {#modelo-push--o-que-saber-gotchas}

- **Descarte silencioso.** Si el Collector (`:4318`) está fuera de línea, el SDK **descarta**
  métricas/traces silenciosamente. La exportación es asíncrona — **no rompe la recolección**, y el log
  `OTel ... activo` aparece de todos modos (solo confirma que la instrumentación arrancó, no que el
  Collector esté recibiendo).
- **No existe la serie `up`.** En el modelo push no hay scrape → no hay `up{job=...}`. Usa
  **`collector_up`** (heartbeat reexportado en cada ciclo, con label `role` =
  `worker`/`dispatcher`/`beat`) o `target_info` como señal de *liveness* en dashboards y
  alertas. También es como sigues la **salud del Beat** (`collector_up{role="beat"}`).
- **Ventana de `rate()`.** Con push cada 15–60 s, usa `rate(...[5m])` — `rate(...[1m])`
  puede devolver cero (menos de 2 muestras en la ventana).
- **Prometheus necesita las flags de remote-write** (consulta abajo) — sin ellas, rechaza el push.
- **Las fallas de exportación se cuentan.** `collector_otel_export_failures_total{signal}` sube con cada
  lote que el backend rechazó o no recibió — es la señal de que la telemetría se está perdiendo
  (el log `OTel ... activo` no lo prueba).
- **El apagado vacía el buffer.** El hijo prefork de Celery sale por `os._exit()` y omite el
  `atexit` del SDK; CentralOps vacía spans, logs y el último intervalo de métricas en
  `worker_process_shutdown` (y al final del dispatcher Kafka).
- **Un lote desviado a la DLQ es un error en el span**, incluso sin excepción (interruptor abierto, destino
  ausente, rechazo por el sink): estado `ERROR` + `error.type` + `centralops.dlq=true`.
- **Ningún secreto sale por OTLP.** Los logs exportados (mensaje, `extra`, excepción), las excepciones
  registradas en el span y la URL de las solicitudes de la API pasan por la misma redacción de
  stdout (PAT, token de Vault, `clave=valor` sensible, `Bearer`, credencial en URL).

### Exportar directo, sin Collector {#exportar-direto-sem-collector}

CentralOps sigue la especificación de configuración OTLP, así que el **mismo** binario habla con
un Collector o directamente con un backend que recibe OTLP. Para desarrollo y entornos
pequeños, directo funciona bien. En producción, el proyecto OpenTelemetry recomienda un Collector
**junto** al servicio: es quien hace *tail-sampling* (retener el 100% de los errores), cola y retry
más allá de lo que aguanta el SDK, *fan-out* hacia varios backends y filtrado central de datos. Sin
él, el único control de volumen de traces es el head-sampling (`OTEL_TRACES_SAMPLER_RATIO`).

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

**Zabbix 8.0.** El receptor OTLP de Zabbix 8 es el *APM collector* del **proxy**, que solo habla
**gRPC** (puerto 4317) y escribe en ClickHouse:

```dotenv
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_PROTOCOL=grpc
OTEL_EXPORTER_OTLP_ENDPOINT=http://<proxy-zabbix>:4317   # https:// = TLS
```

:::caution[Zabbix 8.0.0 + ClickHouse 26.3/26.4]

En Zabbix 8.0.0 el proxy envía el timestamp en un formato que ClickHouse 26.3 y 26.4 rechazan,
y como el insert es asíncrono el proxy no registra el error: los datos desaparecen (issue ZBX-28212
en el rastreador de Zabbix). Con ClickHouse 26.9 funciona. Revisa
`system.asynchronous_insert_log` en ClickHouse antes de confiar en ese camino; como
alternativa, un Collector con el exporter `clickhouse` escribe directamente en las tablas `otel_*`.

:::

---

## Consumir la telemetría (Collector → backends) {#consumir-a-telemetria-collector--backends}

CentralOps empuja **todo** mediante OTLP a **un** Collector, que hace el *fan-out*:

```
collector-* (OTLP/HTTP :4318) → otel-collector → fan-out:
  métricas : prometheusremotewrite → Prometheus  :9090/api/v1/write
  logs     : otlphttp/loki         → Loki         :3100/otlp
  traces   : tail_sampling → batch → Tempo/Jaeger/Datadog
```

### Stack de referencia (listo para levantar) {#stack-de-referência-pronto-para-subir}

El repo incluye Collector + Prometheus + Loki + Tempo + Grafana en
[`compose/observability/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability),
con la config del Collector en `otel-collector-config.yaml` y dashboards de Grafana ya
aprovisionados:

```bash
cd compose/observability
cp .env.example .env    # ajuste hosts/portas se necessário
docker compose up -d
```

Después, apunta `OTEL_EXPORTER_OTLP_ENDPOINT` de los servicios `collector-*` a ese
Collector (`http://otel-collector:4318` en la misma red Docker, o `http://<host>:4318`).

### Alertas listas {#alertas-prontos}

El stack de referencia ya trae las reglas de alerta y Alertmanager. **De fábrica no se avisa a nadie**: las alertas solo aparecen en la pantalla de Prometheus hasta que elijas un canal.

Para recibirlas por correo, Telegram o Teams:

1. En `compose/observability/alertmanager.yml`, descomenta el canal que quieras y cambia el nombre en las dos líneas marcadas con `CANAL`.
2. Guarda la contraseña o el token en `compose/observability/secrets/`, en el archivo que pide el canal (`smtp`, `telegram` o `teams`). Solo el contenedor necesita leerlo:

   ```bash
   cd compose/observability
   sudo chown 65534 secrets/telegram && sudo chmod 600 secrets/telegram
   ```

3. Levanta Alertmanager y envía una alerta de prueba:

   ```bash
   docker compose up -d alertmanager
   docker compose exec alertmanager amtool alert add TesteDeCanal severity=critical \
     --annotation=summary="teste de canal" --alertmanager.url=http://localhost:9093
   ```

Una alerta crítica se repite cada 4 horas mientras dure; un aviso, cada 24 horas.

Las que más importan en el día a día:

| Alerta | Qué quiere decir | Nivel |
|---|---|---|
| `CentralOpsCollectionStopped` | Una recolección falló en todos los intentos de la última hora | Crítica |
| `CentralOpsCollectionLagHigh` | Una recolección lleva más de 1 hora de retraso y no alcanza el volumen | Aviso |
| `CentralOpsParkedNearRetention` | Hay un lote esperando un destino hace más de 5 días, y se borra a los 7 | Crítica |
| `CentralOpsParkedBacklog` | Hay lotes esperando un destino hace 30 minutos | Aviso |
| `CentralOpsRawProcessingToDLQ` | Hay eventos que se detuvieron antes de llegar a un destino | Crítica |
| `CentralOpsDLQGrowing` | Un destino está rechazando eventos | Aviso |
| `CentralOpsSyslogDroppingEvents` | El receptor syslog está perdiendo eventos | Crítica |
| `CentralOpsSyslogSpoolFilling` | El disco del receptor syslog pasó del 70% | Aviso |
| `CentralOpsSyslogReceiverSilent` | El receptor syslog dejó de dar señales de vida | Crítica |
| `CentralOpsEdgeAgentSilent` | Un [agente de recolección](../integrations/collection-agent.md) lleva más de 10 minutos sin dar señal | Crítica |
| `CentralOpsEdgeAgentDroppingEvents` | Un agente de recolección perdió eventos en los últimos 15 minutos | Crítica |

La lista completa está en [`compose/observability/alerts/`](https://github.com/SEGARK-oficial/CentralOps/tree/main/compose/observability/alerts). ¿Ya tienes un Prometheus? Copia esas reglas y apunta su `alerting:` a Alertmanager. En Helm, activa `monitoring.prometheusRule.enabled` (necesita Prometheus Operator).

### Snippets por destino {#snippets-por-destino}

Fragmentos para pegar en los `exporters:` + `service.pipelines:` de la config del Collector. Cambia
los `<PLACEHOLDER>`.

**Prometheus — métricas (remote-write, producción):**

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

Flags **obligatorias** en Prometheus (de lo contrario rechaza el push con 404):

```
--web.enable-remote-write-receiver
--enable-feature=otlp-write-receiver
--storage.tsdb.retention.time=15d
```

**Grafana Loki — logs (Loki 3.x, OTLP nativo):**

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

**Datadog** (métricas + traces + logs en un solo exporter):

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

:::tip[Redes/proyectos Docker separados]

Si los stacks de CentralOps y de monitoreo están en **proyectos distintos** (redes Docker
separadas), el Collector **no** alcanza `prometheus`/`loki` por DNS de servicio — usa la
**IP del host** + los puertos publicados (ej.: `http://<IP-DO-HOST>:9090/api/v1/write`).

:::

---

## Validación {#validação}

1. **La instrumentación arrancó** — en el log de los `collector-*`:

   ```bash
   docker compose -f compose/docker-compose.yml logs collector-worker-priority | grep -i "OTel"
   # OTel metrics ativo (OTLP-push, N instrumentos, interval=..., endpoint=http://otel-collector:4318)
   # OTel tracing ativo (resource=centralops-collector, endpoint=...)
   ```

   Si en cambio aparece `... DESLIGADO ... OTEL_EXPORTER_OTLP_ENDPOINT vazio/sem
   http[s]://`, caíste en el fail-safe — **define el endpoint** (sección anterior).

2. **Métricas llegando** — en Prometheus/Grafana, consulta
   `sum by (role) (collector_up)` (debe haber 1+ por rol) y
   `rate(collector_events_in_total[5m])`.

3. **Traces** — dispara una recolección y busca un trace `collect.cycle` → `dispatch.*` en
   Tempo/Jaeger.

4. **Logs** (si activaste `OTEL_LOGS_ENABLED`) — filtra por `service.name="centralops-collector"`
   en Loki/Datadog.

### Métricas principales {#métricas-principais}

Algunos instrumentos útiles para dashboards y alertas (catálogo completo en
`backend/app/collectors/otel_metrics.py`):

| Métrica | Tipo | Para qué |
|---|---|---|
| `collector_up{role}` | gauge | Liveness por rol (worker/dispatcher/**beat**). Ausencia ⇒ el proceso cayó. |
| `collector_events_in_total{org_id,integration_id}` | counter | Volumen de ingesta (eventos IN). |
| `collector_bytes_in_total` | counter | Volumen de ingesta (bytes IN). |
| `collector_events_sent_total{destination_id,kind}` | counter | Entregados por destino. |
| `collector_dispatch_failures_total{target,reason}` | counter | Fallas de entrega. |
| `collector_dlq_total{destination_id,error_kind}` | counter | Eventos que fueron a la DLQ. |
| `collector_destination_breaker_state{destination_id}` | gauge | Circuit-breaker por destino (1 = abierto). Agrega con `max by (destination_id)`. |
| `collector_dataplane_consumer_lag{partition}` | gauge | Lag del consumer Kafka (data-plane). |
| `collector_quarantine_total` | counter | Eventos en cuarentena. |
| `collector_watermark_lag_seconds{integration_id,stream}` | gauge | **Retraso real** de la recolección: `ahora − posición del cursor en la línea de tiempo del proveedor`. Es la única señal que delata a un recolector que corre sin errores y aun así está horas atrasado. Solo existe para fuentes con cursor por fecha. |
| `collector_cycles_skipped_locked_total{integration_id,stream}` | counter | Ciclos omitidos porque el ciclo anterior del mismo flujo seguía corriendo. Subiendo de forma sostenida ⇒ el ciclo pasó a durar más que el intervalo programado, es decir, hay acumulación. |
| `collector_cycles_total{integration_id,stream,outcome}` | counter | Ciclos de recolección por resultado: `ok`, `capped` (llegó al tope), `stalled` (no avanzó) y `error`. |
| `collector_parked_head_age_seconds` | gauge | Edad del lote más antiguo que espera un destino. |
| `collector_syslog_dropped_total{reason}` | counter | Eventos que perdió el receptor syslog, con el motivo. |
| `collector_syslog_spool_used_ratio` | gauge | Cuánto del disco del receptor syslog está en uso, de 0 a 1. |
| `collector_edge_agent_events_total{agent_id,outcome}` | counter | Eventos entregados por cada agente de recolección. `unknown_source` son los de un equipo sin fuente. |
| `collector_edge_agent_last_seen_timestamp_seconds{agent_id}` | gauge | Hora de la última señal del agente. |

:::tip[Una fuente callada no es una fuente atrasada]
No crees una alerta solo con `collector_watermark_lag_seconds`. Cuando la fuente no tiene eventos nuevos, ese número sube aunque la recolección esté al día, y terminas ignorando el aviso. La regla `CentralOpsCollectionLagHigh` solo se dispara cuando, además del retraso, algún ciclo de la última hora llegó al tope, no avanzó o falló. `collector_cursor_lag_seconds` tampoco sirve: marca cero incluso en un colector con horas de retraso. Más en [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).
:::

---

## Próximos pasos {#próximos-passos}

- **[Flujo de datos](./fluxo-de-dados.md)** y **[Salud del Pipeline](./pipeline-health.md)** — la
  Superficie A (in-app), sin configuración.
- **[Runbooks](../runbooks/migration-and-boot.md)** — diagnóstico cuando algo se traba en el arranque
  o en la entrega.
- `compose/observability/README.md` (en el repositorio) — detalles del stack de referencia.
