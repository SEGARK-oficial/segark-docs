---
sidebar_position: 12
title: Receptor syslog nativo
description: Apunta firewall, Linux o WEC directo a CentralOps en UDP/TCP 514 o TLS 6514, sin edge-collector, con fuente por CIDR y parseo de RFC 5424, CEF y LEEF.
---

# Receptor syslog nativo

La [ingestión push](./push-ingestion.md) recibe JSON por HTTPS desde un edge-collector. El **receptor syslog** es el camino sin agente: el equipo habla syslog directo con CentralOps, el receptor parsea (RFC 3164, RFC 5424 con structured-data, CEF y LEEF) y escribe en el **mismo log** (tópico `raw`) de la integración push. De ahí en adelante el pipeline no sabe por dónde entró el evento.

:::tip[Cuándo usar cada uno]
**Receptor nativo**: POC, equipos que solo hablan syslog (FortiGate, ASA, PAN-OS, pfSense, Linux `rsyslog`), entornos sin lugar para ejecutar un agente. **Edge-collector (Vector)**: escala (muchas fuentes, muchos GB/día), buffer en disco en el borde, o cuando ya tienes un colector en la red. Los dos conviven — la integración es la misma.
:::

## Cómo funciona {#como-funciona}

1. El receptor escucha **UDP 514**, **TCP 514** y **TLS 6514** (puertos configurables).
2. Cada mensaje se asigna a una **fuente** por la IP de origen: la fuente es un CIDR registrado en una integración push (`fortinet_fortigate`, `windows_event_log` o la [fuente genérica](./custom-json.md)). El CIDR más específico gana; el puerto y el transporte pueden restringir más.
3. Sin fuente para la IP, el mensaje se **descarta y se cuenta** (`collector_syslog_received_total{outcome="unknown_source"}`). El puerto 514 no tiene encabezado de autenticación: la red es la credencial, y aceptar de cualquier IP sería aceptar de todo internet. Por eso `0.0.0.0/0` se rechaza en el registro.
4. El **clasificador** de la fuente decide el `stream` según el contenido. Si ninguna regla coincide, vale el stream predeterminado de la fuente.
5. El evento parseado recibe el sello `_ingest` (id por contenido, `received_at`, `transport: "syslog"`, `peer`) y va al tópico `raw` de la integración, con confirmación del broker. Si el broker está caído, el lote queda en memoria (con tope) y se vuelve a escribir en el siguiente intento.

## Levantar el receptor {#subir-o-receptor}

En el `docker-compose`, el servicio es opcional y vive en el perfil `syslog`:

```bash
docker compose --profile syslog up -d syslog-receiver
```

Variables:

| Variable | Predeterminado | Qué hace |
|---|---|---|
| `SYSLOG_UDP_PORT` / `SYSLOG_TCP_PORT` | `514` | Puerto publicado; `0` desactiva el listener |
| `SYSLOG_TLS_PORT` | `6514` | Solo se abre con `SYSLOG_TLS_CERT` y `SYSLOG_TLS_KEY` |
| `SYSLOG_TLS_CA` | vacío | Si se define, activa **mTLS**: solo quien presenta un certificado firmado por esa CA habla con el puerto |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | En cuánto tiempo una fuente nueva o modificada empieza a valer |
| `SYSLOG_MAX_LINE_BYTES` | `65536` | Las líneas mayores se truncan y se cuentan |

El receptor es **una réplica**: el puerto UDP no se puede compartir entre procesos. Para escalar, pon un balanceador L4 delante o usa el edge-collector.

## Registrar una fuente {#cadastrar-uma-fonte}

En la página de la integración push, el panel **Fuentes syslog** pide:

| Campo | Qué es |
|---|---|
| CIDR de origen | `203.0.113.7/32` para un equipo, `10.0.5.0/24` para una red. Obligatorio y nunca abierto. |
| Puerto / transporte | Opcionales. Sirven para separar dos fuentes que comparten la red (p. ej.: firewall en UDP 514, servidores en TCP 1514). |
| Stream predeterminado | Adónde va lo que ninguna regla clasifica. Para la fuente genérica, crea los streams antes. |
| Reglas de clasificación | Lista ordenada de `when → stream`. La primera que coincide gana. |

`when` acepta un **detector de fábrica** por nombre o una expresión [JMESPath](https://jmespath.org) sobre la línea parseada:

| Detector | Coincide con |
|---|---|
| `@fortigate` | syslog key=value de FortiGate (`devname=`, `logid=`) |
| `@paloalto` | CSV de PAN-OS (`,TRAFFIC,`, `,THREAT,`, `,SYSTEM,`, `,CONFIG,`) |
| `@cisco_asa` | `%ASA-n-nnnnnn` / `%FTD-` |
| `@pfsense` | `filterlog` de pfSense/OPNsense |
| `@linux_auth` | `sshd`, `sudo`, `su`, `login`, facility `auth`/`authpriv` |
| `@windows_vector` | Windows Event Log reenviado por Vector/NXLog (`EventID`, `Microsoft-Windows-Security-Auditing`) |

Los campos disponibles para JMESPath son los de la salida del parser: `format`, `pri`, `facility`, `facility_name`, `severity`, `severity_name`, `timestamp`, `host`, `app`, `procid`, `msgid`, `sd` (structured-data, por id), `msg`, `cef`/`leef` (cuando están presentes) y `raw`. Ejemplos: `app == 'haproxy'`, `contains(msg, 'DENY')`, `sd."meta@1234".env == 'prod'`.

Antes de guardar, usa **Probar una línea**: pega exactamente lo que envía el equipo y verás el formato reconocido, los campos extraídos y el stream elegido (`POST /api/syslog/classify-test`).

Vía API: `GET/POST /api/syslog/sources`, `PATCH/DELETE /api/syslog/sources/{id}`, `GET /api/syslog/classifiers` (detectores con la expresión real).

## Configurar el equipo {#configurar-o-aparelho}

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) o `@` para UDP. Para TLS, `omfwd` con `StreamDriver="gtls"` en el 6514.
- **FortiGate**: `config log syslogd setting` → `set server <ip>`, `set mode udp` (o `reliable` para TCP), formato `default`. Crea la fuente con `@fortigate → traffic`.
- **Windows**: el receptor no habla WEF; usa Vector/NXLog en el colector WEC con salida syslog, o el camino HTTPS de la [integración WEC](./windows-event-log.md).

## Qué llega al mapping {#o-que-chega-ao-mapping}

Un evento RFC 5424 se convierte, por ejemplo, en:

```json
{
  "format": "rfc5424", "pri": 165, "facility": 20, "facility_name": "local4",
  "severity": 5, "severity_name": "notice", "version": 1,
  "timestamp": "2026-09-06T01:02:03.123Z", "host": "fw01", "app": "evntslog",
  "procid": "1234", "msgid": "ID47",
  "sd": {"exampleSDID@32473": {"iut": "3", "eventSource": "App"}},
  "msg": "An application event", "raw": "<165>1 2026-09-06T01:02:03.123Z fw01 ...",
  "_ingest": {"id": "…", "received_at": "…", "stream": "traffic", "transport": "udp", "peer": "10.0.5.7"}
}
```

En RFC 3164 no hay año ni zona horaria: el receptor asume el año en curso y UTC y marca `ts_inferred: true`. Apunta `normalized.time` a `timestamp` y, si el equipo tiene un reloj confiable, prefiere su campo (`date`/`time` de FortiGate, por ejemplo). Una línea que no coincide con ningún formato **no se descarta**: llega como `format: "unknown"` con `msg` y `raw` intactos, para que veas qué envía el equipo.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable |
|---|---|
| `unknown_source` creciendo en la métrica | Fuente no registrada, CIDR equivocado, o un NAT cambió la IP de origen. El log del receptor indica la IP (1 aviso por IP por minuto). |
| `unclassified` creciendo | La regla apunta a un stream que fue borrado. Corrige la fuente. |
| Llega por UDP pero no por TCP | Firewall entre el equipo y el receptor; o el equipo envía octet-count y el puerto está detrás de un proxy que no reenvía TCP crudo. |
| TLS no se abre | Faltó `SYSLOG_TLS_CERT`/`KEY` en el servicio; el log dice "puerto TLS NO abierto". |
