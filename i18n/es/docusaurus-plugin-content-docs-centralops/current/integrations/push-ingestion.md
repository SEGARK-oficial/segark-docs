---
sidebar_position: 8
title: Ingesta push (edge-collector)
description: Usa un edge-collector Vector o Fluent Bit para enviar eventos en tiempo real a CentralOps por HTTPS, con token de ingesta, Splunk HEC y OpenTelemetry.
---

# Ingesta push (edge-collector)

Algunas fuentes de seguridad no tienen una API de polling: **empujan los eventos** hacia ti en tiempo real. CentralOps recibe esos eventos a través de un **edge-collector** (Vector o Fluent Bit) que ejecutas cerca de la fuente y que los reenvía por HTTPS a CentralOps.

## Cuándo usarla {#quando-usar}

- **Eventos en tiempo real de FortiGate o Windows Event Log.** En lugar de esperar recolecciones programadas, recibes los eventos a medida que ocurren.
- **Reducir la latencia de detección.** Los eventos llegan a CentralOps en menos de 20 segundos tras ser generados, lo que permite una respuesta más rápida.
- **Recolectar de fuentes sin API.** Productos como FortiGate (syslog) y Windows Event Log (WEC/WEF) solo envían datos mediante push nativo.

Si el producto no está en el catálogo pero exporta JSON, usa la [fuente genérica](./custom-json.md): creas el stream, CentralOps crea el mapping, y el transporte es este mismo.

¿Un equipo que solo habla syslog y ningún lugar donde ejecutar un agente? El [receptor syslog nativo](./syslog-receiver.md) escucha en 514/6514 directamente y escribe en el mismo log de esta integración.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración push (menú **Recolecta -> Integraciones**), emite y rota tokens.
- **Operador de infraestructura:** configura el edge-collector (Vector o Fluent Bit) cerca de la fuente, usando el endpoint y el token proporcionados.
- **Demás perfiles:** dan seguimiento a la recolección en **Visión general -> Salud del pipeline** y buscan los eventos en el destino, como con cualquier otra fuente.

## Paso 1: Crear la integración en CentralOps {#passo-1-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic para agregar una nueva integración.
3. Elige **Fortinet FortiGate** o **Windows Event Log (WEC)** en la lista.
4. Completa los campos:

   | Campo | Qué informar |
   |---|---|
   | **Nombre** | Un nombre para identificar esta conexión (ej.: "FortiGate - Sucursal SP"). |
   | **Organización** | Selecciona la organización para la que vale la integración. |

5. Guarda la integración. No es necesario proporcionar credenciales de polling: solo nombre y organización.

## Paso 2: Generar el token de ingesta {#passo-2-gerar-o-token-de-ingestão}

1. En la pantalla de la integración, abre la pestaña **Visión general** y localiza el panel **Ingesta push**.
2. Haz clic en **Emitir token** para generar un nuevo token.
3. El token se muestra **una sola vez**. Cópialo y guárdalo en un lugar seguro (lo necesitarás para configurar el edge-collector).

   :::warning[Copia el token en el momento]

   Después de cerrar el panel, el token no se volverá a mostrar. Si lo necesitas más adelante, usa **Rotar token** (que invalida el anterior y emite uno nuevo).

   :::

## Paso 3: Configurar el edge-collector {#passo-3-configurar-o-edge-collector}

El panel **Ingesta push** muestra un snippet de configuración listo para copiar en tu edge-collector.

**Ejemplo con Vector:**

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

Reemplaza:
- `sua-url` por la URL de tu CentralOps.
- `coi_3_xxxxxxxxxxxxx` por el token que copiaste en el Paso 2.
- El stream (`fortinet-fortigate`, `windows-event-log`, etc.) debe corresponder a la integración.

Para las instrucciones de instalación de Vector o Fluent Bit, consulta la documentación específica:

- [Fortinet FortiGate](./fortinet-fortigate.md)
- [Windows Event Log (WEC)](./windows-event-log.md)

## Paso 4: Verificar la ingesta {#passo-4-verificar-a-ingestão}

Apenas el edge-collector empiece a enviar eventos:

1. Abre **Recolecta -> Integraciones** y selecciona la integración.
2. En el panel **Ingesta push**, verás:
   - **Tasa de ingesta** — eventos recibidos en los últimos minutos.

   Los eventos esperan en el log del data-plane, nunca en una cola de CentralOps; el retraso del procesamiento aparece en las métricas de este.

3. Tras ~20 segundos, los eventos deben aparecer en el destino hacia el que tus rutas los envían.

Si no aparece nada tras algunos minutos, revisa la sección [Solución de problemas](#solução-de-problemas).

## Seguridad del token {#segurança-do-token}

- El token es la **única credencial necesaria** para que el edge-collector envíe eventos; no se necesita sesión de usuario.
- CentralOps almacena solo un **hash** del token, nunca el valor legible.
- Cada token es **único por integración**: comprometer un token solo afecta a esa integración.
- Usa **Rotar token** para invalidar un token antiguo y emitir uno nuevo sin downtime (el edge-collector puede estar usando el antiguo mientras haces esta operación).

## Flujo de datos y latencia {#fluxo-de-dados-e-latência}

Los eventos siguen este camino:

```
Fonte (FortiGate/Windows Event Log)
  → Edge-collector (Vector/Fluent Bit)
    → POST HTTPS para {sua-url}/api/ingest/<stream>
      → CentralOps normaliza e roteiza (mesma pipeline das fontes de polling)
        → Eventos normalizados (ou Quarentena se houver erro de normalização)
          → Destinos configurados (Splunk, S3, Kafka, etc.)
```

**Latencia típica:**

- Del evento generado hasta el edge-collector: depende del protocolo (syslog es prácticamente inmediato).
- Del edge-collector hasta CentralOps: ~2–5 segundos (HTTPS + TLS handshake).
- De CentralOps hasta los destinos: algunos segundos (el procesamiento lee el log continuamente).
- **Total: ~20 segundos** en condiciones normales.

## Protección contra sobrecarga {#proteção-contra-sobrecarga}

Un evento push solo se confirma después de grabarse de forma durable:

- La respuesta `200` (o `207`) sale **después** de que el lote fue grabado en el log del data-plane (Kafka), con confirmación de las réplicas. Un `200` significa que el evento está guardado, aunque el procesamiento esté detenido.
- Si el data-plane no está disponible, la solicitud es **rechazada con `503`** y un encabezado `Retry-After`. No se graba nada de ese lote.
- El edge-collector reintenta por sí solo: Vector y Fluent Bit tratan `503` como una falla temporal y guardan los eventos en su buffer de disco hasta que CentralOps vuelva a aceptar.
- El procesamiento lee el log a su propio ritmo. Si se atrasa, los eventos esperan en el log (24 horas por defecto) en lugar de ser rechazados. Aumentar el número de procesadores aumenta el caudal de push.

Ejemplo de respuesta aceptada:

```json
{
  "accepted": 100
}
```

Si el edge-collector recibe `503` con frecuencia, el data-plane está caído o inestable. En ese caso:
- Confirma que el buffer de disco del edge-collector tenga espacio para retener los eventos durante la espera.
- Habla con el administrador de la plataforma: la salud del broker y el retraso del procesamiento aparecen en las métricas del data-plane.

## Tamaño del lote {#tamanho-do-lote}

| Límite | Valor | Si lo superas |
|---|---|---|
| Cuerpo de la solicitud, ya descomprimido | 16 MiB | `413`, no se graba nada |
| Eventos por solicitud | 20.000 | `413`, no se graba nada |
| Un evento | 1 MiB | Solo ese se rechaza; los demás entran |

¿Tienes un proxy propio delante de CentralOps? Permite el mismo tamaño en `/api/ingest/`. En nginx, usa `client_max_body_size 16m;`, porque su valor predeterminado es 1 MiB.

En NDJSON, envía un evento por línea, separado por `\n`.

## Reenviar sin duplicar {#reenviar-sem-duplicar}

CentralOps descarta los eventos repetidos. Sin configurar nada, compara el contenido, y eso tiene un efecto secundario: dos líneas idénticas que ocurrieron de verdad se convierten en un solo evento.

Si eso te importa, envía el encabezado `X-CentralOps-Batch-Id` con un id para cada lote:

```bash
curl -XPOST "https://sua-url/api/ingest/traffic" \
  -H "Authorization: Bearer coi_3_xxxxxxxxxxxxx" \
  -H "Content-Type: application/x-ndjson" \
  -H "X-CentralOps-Batch-Id: 5f0c2e9a-1b7d-4c1e-9a53-0d8f6b1c2e77" \
  --data-binary @lote.ndjson
```

- Las líneas iguales dentro del lote cuentan como eventos distintos.
- ¿Tienes que reenviar? Usa el mismo id, con los mismos eventos en el mismo orden. Nada se duplica.
- Lote nuevo, id nuevo. Un UUID sirve. Si repites el id con otro contenido, los eventos se descartan como repetidos.

El id acepta de 1 a 64 caracteres: letras, números, punto, guion y guion bajo. La respuesta devuelve el valor en `batch_id`. En las rutas de Splunk HEC, OpenTelemetry y Firehose el encabezado se ignora.

CentralOps recuerda los eventos durante una hora, en memoria. Un reenvío después de eso, o después de reiniciar el procesador, puede duplicar.

## Otros formatos: Splunk HEC y OpenTelemetry {#outros-formatos-splunk-hec-e-opentelemetry}

Además de JSON/NDJSON, el mismo token de ingesta acepta dos formatos que muchos agentes ya hablan. Las garantías son las mismas: respuesta de éxito solo después de que el lote está grabado, `503` con `Retry-After` cuando no lo está, y se acepta un cuerpo con `Content-Encoding: gzip`.

| Formato | URL a configurar en el agente | Autenticación |
| --- | --- | --- |
| Splunk HEC (eventos) | `https://<host>/api/ingest/hec/<stream>` (el agente agrega `/services/collector/event`) | `Authorization: Splunk <token de ingesta>` |
| Splunk HEC (raw, una línea por evento) | `https://<host>/api/ingest/hec/<stream>/services/collector/raw` | `Authorization: Splunk <token de ingesta>` |
| OTLP/HTTP logs (JSON o protobuf) | `https://<host>/api/ingest/otlp/<stream>` (el exporter agrega `/v1/logs`) | `Authorization: Bearer <token de ingesta>` |

- **HEC:** el campo `event` se convierte en el evento (objeto) o `message` (texto). `host`, `source`, `sourcetype`, `index`, `time` y `fields` quedan en `_hec`. El healthcheck `/services/collector/health` responde como el de Splunk.
- **OTLP:** cada log record se convierte en un evento. Un cuerpo en forma de mapa se convierte en los campos del evento; un cuerpo en texto se convierte en `message`. Los atributos, el recurso, el scope, la severidad, los tiempos y el trace quedan en `_otlp`.

## Prueba rápida con curl {#teste-rápido-com-curl}

Para confirmar que el token funciona:

```bash
curl -XPOST "https://sua-url/api/ingest/traffic" \
  -H "Authorization: Bearer coi_3_xxxxxxxxxxxxx" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary '{"srcip":"10.0.0.1","action":"accept"}'
```

Respuesta esperada:

```json
{
  "accepted": 1
}
```

Si recibes `401` o `403`, el token es inválido o expiró: rótalo para generar uno nuevo.

## Qué se recolecta {#o-que-é-coletado}

Cada integración push recolecta tipos específicos de eventos:

| Integración | Tipos de evento | Referencia |
|---|---|---|
| **Fortinet FortiGate** | Logs de firewall (tráfico, amenazas, sesiones) | [Fortinet FortiGate](./fortinet-fortigate.md) |
| **Windows Event Log (WEC)** | Eventos de Windows (seguridad, sistema, aplicación) | [Windows Event Log](./windows-event-log.md) |

Los eventos se normalizan al formato estándar de CentralOps, de modo que pueden buscarse y correlacionarse con las demás fuentes. Si un campo no puede convertirse, el evento va a la **Cuarentena** (menú **Normaliza -> Cuarentena**), donde puedes revisarlo y reprocesarlo.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| **El edge-collector no logra conectarse** | URL incorrecta o firewall bloqueando HTTPS hacia CentralOps | Confirma que la URL sea correcta y completa (con `https://`). Verifica si hay un firewall bloqueando el puerto 443 hacia CentralOps. Prueba: `curl -v https://sua-url/api/ingest/traffic`. |
| **Error 401 o 403 al enviar** | Token inválido, expirado o ya rotado | Confirma el token en la integración. Si fue rotado recientemente, actualiza el edge-collector con el nuevo token. |
| **Error 413 al enviar** | Lote mayor que el límite, o un proxy en el camino con un límite menor | Reduce el lote en el edge-collector o aumenta el límite del proxy. Consulta [Tamaño del lote](#tamanho-do-lote). |
| **Buffer muy alto (muchos drops)** | El edge-collector envía más rápido de lo que CentralOps procesa | Reduce la tasa de ingesta en el edge-collector (batch size, flush interval). Verifica si los destinos (Splunk, S3, Kafka) están lentos en **Enruta -> Destinos**. |
| **No aparece ningún evento** | El edge-collector no está enviando o los eventos están en cuarentena | Confirma que el edge-collector esté en ejecución y enviando (el `curl` de la prueba anterior). Si la prueba devuelve `"accepted":1`, pero los eventos no aparecen en **Detecta -> Queries guardadas**, revisa **Normaliza -> Cuarentena**. |
| **Muchos eventos en cuarentena** | Problema de normalización o de mapeo de campos | Abre **Normaliza -> Cuarentena**, selecciona un evento de la integración push y ve el motivo del error. Corrige el mapeo de campos en la integración si es necesario. |

## Próximos pasos {#próximos-passos}

- **Configurar el edge-collector específico:** consulta [Fortinet FortiGate](./fortinet-fortigate.md) o [Windows Event Log](./windows-event-log.md).
- **¿Los eventos están apareciendo?** Consulta la [Cuarentena](../operations/quarantine.md) para entender cómo tratar los eventos no normalizados.
- **Monitorear la salud de la integración:** abre **Visión general -> Salud del pipeline** para métricas detalladas.
- **Enrutar eventos a destinos:** usa la pantalla de [Enrutamiento](../outputs/routing.md) para definir a dónde van los eventos una vez normalizados.
