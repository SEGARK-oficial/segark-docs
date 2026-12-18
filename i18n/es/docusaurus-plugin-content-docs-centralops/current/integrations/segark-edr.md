---
sidebar_position: 4
title: SEGARK EDR
description: Recolecta detecciones y telemetría de endpoint de SEGARK EDR mediante la API de recolección para SIEM, con cuenta de servicio revocable, y normaliza todo a OCSF 1.8.
---

# SEGARK EDR

Conecta la plataforma de SEGARK EDR a CentralOps para recolectar las **detecciones** (con el proceso, el archivo, la técnica MITRE ATT&CK, el veredicto y los campos de ML) y, si quieres, la **telemetría de endpoint**: procesos ejecutados, actividad de archivos, conexiones de red y consultas DNS.

La fuente es la **API de recolección para SIEM** de la propia plataforma (`/api/integrations/v1`), de solo lectura, autenticada por una **cuenta de servicio** que el administrador crea y revoca en la consola. La cuenta ve solo su organización, solo los alcances y feeds concedidos y, opcionalmente, solo desde la IP de CentralOps. Toda lectura queda en la pista de auditoría de la plataforma.

## Cómo funciona {#como-funciona}

```
Console SEGARK EDR ──► GET /api/integrations/v1/alerts  ──(Bearer, polling 1 min)──► stream alerts
                   └─► GET /api/integrations/v1/events?feed=<feed> ─────────────────► stream <feed>
```

| Stream | Alcance de la cuenta | OCSF 1.8 |
|---|---|---|
| `alerts` | `alerts:read` | Detection Finding (2004) |
| `process_events` | `events:read` + feed `process_events` | Process Activity (1007) |
| `file_events` | `events:read` + feed `file_events` | File System Activity (1001) |
| `network_connections` | `events:read` + feed `network_connections` | Network Activity (4001) |
| `dns_events` | `events:read` + feed `dns_events` | DNS Activity (4003) |

- **Ventanas UTC.** La API recibe `from` (inclusivo) y `to` (exclusivo) y devuelve páginas con `next_cursor`. CentralOps lee cada ventana hasta `next_cursor: null` y solo entonces avanza. La ventana termina **60 segundos antes de ahora**, para no perder una línea que aún se estaba grabando.
- **Detecciones.** La API devuelve el **estado actual** de cada detección, por `updated_at`. Cuando una detección cambia (estado, caso, nueva ocurrencia) vuelve con un `updated_at` nuevo y sale de nuevo en el pipeline: es una actualización, con el mismo `finding_info.uid`. Cada ventana reinicia **2 minutos antes** del fin de la anterior, como recomienda la plataforma; lo que ya salió en esa superposición se omite por la clave `id:updated_at`.
- **Telemetría.** Ordenada por recepción (`received_at`), en ventanas de hasta 1 hora, sin superposición.
- **Primera recolección.** Últimas 24 horas de detecciones y última hora de telemetría.
- **Tope por ciclo.** Hasta 20 páginas por stream y ciclo (4.000 detecciones o 10.000 eventos). Si queda backlog, el cursor guarda la página siguiente y la **Salud del Pipeline** muestra el stream en *backlog*.
- **Throttling.** Ante HTTP 429 o 503, CentralOps espera el `Retry-After` dentro del ciclo cuando es corto (hasta 30 s, 3 intentos). Si lo supera, el ciclo termina en la última página leída y se reanuda después; nada de lo leído se descarta.

## Requisitos previos {#pré-requisitos}

- Plataforma de SEGARK EDR con la API de recolección para SIEM (`/api/integrations/v1`). El bloque `detection` (proceso, archivo, veredicto, ML) y el `device_os` de los eventos vienen en versiones de la plataforma que ya los exportan; en versiones anteriores la recolección funciona con los campos de la lista y el mapping simplemente no completa lo que no llegó.
- Un usuario **administrador** en la consola, para crear la cuenta de servicio.
- Salida HTTPS de CentralOps hacia la URL de la consola. La consola debe accederse por **HTTPS**: CentralOps rechaza `http://` para no transitar el token en claro.

## Paso 1: Crear la cuenta de servicio en la consola {#passo-1-criar-a-conta-de-serviço-no-console}

1. En la consola de SEGARK EDR, abre **Administración → Integraciones** y crea una cuenta de servicio, por ejemplo `centralops`.
2. Elige los alcances:
   - **`alerts:read`** para las detecciones.
   - **`events:read`** solo si vas a recolectar telemetría. En ese caso informa la **lista de feeds** con el nombre exacto que aparece en *Eventos históricos*: `process_events`, `file_events`, `network_connections`, `dns_events`. Concede solo los que vayas a recolectar.
3. Opcional, recomendado: restringe la **allowlist de IP/CIDR** a la IP de salida de CentralOps (ej.: `192.0.2.10/32`).
4. Define la **vigencia** (1 a 365 días). Anota la fecha: antes de que venza, crea una cuenta nueva, cambia el token en CentralOps y solo entonces revoca la antigua.
5. Copia el **token** (empieza con `oedrsvc_`). Se muestra **una única vez**; la plataforma guarda solo el hash.

## Paso 2: Crear la integración en CentralOps {#passo-2-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta → Integraciones** y agrega una integración **SEGARK EDR**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | URL de la consola | La dirección de la consola, **sin ruta**: `https://edr.example.com` (con el puerto, si no es 443). |
   | Token de la cuenta de servicio | El token del Paso 1. Queda en el almacén de secretos de CentralOps, cifrado, y nunca aparece en logs, errores ni en la prueba de conexión. |
   | Flujos recolectados (opcional) | Separados por coma: `alerts`, `process_events`, `file_events`, `network_connections`, `dns_events`. Vacío = solo `alerts`. |
   | Verificar SSL | Déjalo activado. Desactívalo solo si la consola usa un certificado propio en el que CentralOps no confía. |

3. Haz clic en **probar la conexión**. La prueba lee una página de 1 ítem, de los últimos 5 minutos, de **cada** flujo activado, y pasa solo si todos responden. Un flujo sin el alcance o sin el feed en la allowlist aparece con la razón que devolvió la plataforma.
4. Guarda. Cada flujo activado corre cada minuto; los desactivados no hacen ninguna llamada.

## Qué se recolecta {#o-que-é-coletado}

### Detecciones → Detection Finding (2004) {#detecções--detection-finding-2004}

| Campo de la API | OCSF |
|---|---|
| `id` | `finding_info.uid` y `metadata.uid` |
| `title` | `finding_info.title` y `message` |
| `severity` (`critical`…`informational`, `unknown`) | `severity_id` 5…1, 0 |
| `status` | `status_id`: `new` 1, `in_progress` 2, `resolved` 4, `false_positive` 99 (*Other*, con `status` = `False Positive`) |
| `status`, `first_seen`, `last_seen` | `activity_id`: cerrada → Close (3); nueva sin repetición (`first_seen` = `last_seen`) → Create (1); el resto → Update (2) |
| `updated_at` | `time` y `finding_info.modified_time` |
| `created_at` (o `first_seen`), `first_seen`, `last_seen` | `finding_info.created_time`, `first_seen_time`, `last_seen_time`; `start_time`, `end_time` |
| `mitre` (`T1059.004`, `TA0011`…) | `finding_info.attacks[]`: `technique.uid` + `sub_technique.uid`, o `tactic.uid`. Solo el ID: el nombre no se inventa |
| `source`, `detection.threat.type`, `category` | `finding_info.types` |
| `detection.threat.rule_id` o `policy_id` | `finding_info.analytic.uid` (`name` = `policy_id`; `type_id` 4 *Learning* para ML, 1 *Rule* para reglas) |
| `device_id`, `hostname`, `device_os` | `device.uid`, `device.hostname`/`name`, `device.os` (Linux 200, Windows 100) |
| `detection.process` (`pid`, `guid`, `cmdline`, `path`, `sha256`, `user`, `uid`) | `evidences[].process` (`pid`, `uid` = process_guid, `cmd_line`, `file.path`, `file.hashes` SHA-256, `user`) |
| `detection.parent` (`pid`, `guid`, `cmdline`, `path`) | `evidences[].process.parent_process` (`uid` = parent_guid) |
| `detection.file` (`path`, `sha256`) | `evidences[].file` |
| `resolution` | `status_detail` |
| `policy_id` | `metadata.event_code` |
| `detection.ml.*`, `detection.threat.*`, `case_id`, `category`, `group_key`, `external_id`, `event_id`, `closed_at` | `unmapped.segark_edr.*` (`ml_score`, `ml_band`, `ml_model`, `ml_mode`, `ml_extractor`, `engine_verdict`, `threat_source`, `threat_type`, `threat_name`, `rule_id`, `reputation_score`, `blocked`, `detect_only`…), solo cuando existen |

En OCSF 1.8 la Detection Finding lleva el proceso y el archivo en `evidences`. El `process_guid` es el mismo de la telemetría (`process.uid` en Process Activity): en el SIEM, la detección se une con el árbol de procesos por ese campo.

### Telemetría {#telemetria}

| Feed | Clase | Actividad | Campos principales |
|---|---|---|---|
| `process_events` | Process Activity (1007) | `execve` (Linux) y `start` (Windows) → Launch; `exit` → Terminate; carga de imagen → Other | `process.pid`, `uid` (process_guid), `cmd_line`, `file.path`, `user`; `parent_process` y `actor.process` (pid y parent_guid) |
| `file_events` | File System Activity (1001) | `create` Create, `modify` Update, `delete` Delete, `rename` Rename, `setattr` Set Attributes, `open`/`append` Open, `link` Other | `file.path`, `file_result.path` (destino de rename/link), `actor.process` |
| `network_connections` | Network Activity (4001) | Traffic (la línea resume conexiones iguales con bytes sumados) | `connection_info` (dirección, protocolo), `src_endpoint`/`dst_endpoint` según la dirección, `traffic.bytes_in/out`, `tls.sni` |
| `dns_events` | DNS Activity (4003) | Query | `query.hostname`, `query.type`, `dst_endpoint.ip` (resolvedor) |

En todos: `time` = `observed_at` (cuándo lo vio el agente), `metadata.logged_time` = `received_at` (cuándo lo grabó la plataforma), `metadata.uid` = `event_id`, `count` = eventos iguales fusionados por el agente, `severity_id` 1 (*Informational*). El `uid` 4294967295 (desconocido en el agente) no se exporta.

Otros feeds de la plataforma (cuentas, políticas de seguridad, contenedores, syslog, FIM) no tienen mapping en esta versión y no se pueden activar.

## Seguridad de la integración {#segurança-da-integração}

- **Token solo en el header** `Authorization: Bearer`, nunca en la URL, el log, el mensaje de error ni el resultado de la prueba de conexión.
- **Solo HTTPS, sin redirect.** La URL pasa por la política de URL de CentralOps (sin ruta, sin credencial incrustada, allowlist de hosts cuando está configurada) y el redireccionamiento se rechaza.
- **Solo lectura.** La cuenta de servicio no abre sesión en la consola ni accede a casos, evidencias, usuarios o acciones remotas.
- **Zona horaria explícita.** Todo instante de la API viene en UTC con `Z`. Si el campo que posiciona el cursor llega sin zona horaria, la recolección se detiene con un error que nombra el campo, en lugar de suponer UTC.

## Solución de problemas {#solução-de-problemas}

| Mensaje | Qué hacer |
|---|---|
| `token inválido, expirado ou revogado` | La cuenta venció o fue revocada. Crea otra en la consola y cambia el token. |
| `acesso negado (service account scope denied)` | Falta el alcance del flujo: `alerts:read` para `alerts`, `events:read` para telemetría. |
| `acesso negado (feed is outside the service account allowlist)` | El feed del flujo no está en la lista de feeds de la cuenta de servicio. |
| `acesso negado (service account source network denied)` | La IP de salida de CentralOps no está en la allowlist de la cuenta. |
| `API de integração não encontrada` | Informa la URL de la consola sin `/api` y verifica que la versión de la plataforma tenga la API de recolección. |
| `use https://` | La consola debe accederse por HTTPS. |
| `fluxo desconhecido` | Usa solo los nombres de la tabla de arriba, separados por coma. |
| Stream en *backlog* en la Salud del Pipeline | Más de 20 páginas por minuto: CentralOps se está poniendo al día. Si persiste, recolecta menos feeds o reduce lo que exporta el agente. |
