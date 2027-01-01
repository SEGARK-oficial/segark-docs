---
sidebar_position: 12
title: Receptor syslog nativo
description: Apunta firewall, Linux o WEC directo a CentralOps en UDP/TCP 514 o TLS 6514, sin edge-collector, con fuente por CIDR y parseo de RFC 5424, CEF y LEEF.
---

# Receptor syslog nativo

La [ingestión push](./push-ingestion.md) recibe JSON por HTTPS desde un edge-collector. El **receptor syslog** es el camino sin agente: el equipo habla syslog directo con CentralOps, el receptor parsea (RFC 3164, RFC 5424 con structured-data, CEF y LEEF) y escribe en el **mismo log** (tópico `raw`) de la integración push. De ahí en adelante el pipeline no sabe por dónde entró el evento.

:::tip[Cuándo usar cada uno]
**Receptor nativo**: el equipo llega a CentralOps por la red interna o por VPN. **[Agente de recolección](./collection-agent.md)**: el camino pasa por internet o la conexión se cae. Está en la red del cliente, guarda en disco y entrega por HTTPS. **[Vector](./push-ingestion.md)**: la fuente no es syslog. Los tres usan la misma integración y pueden convivir.
:::

## Cómo funciona {#como-funciona}

1. El receptor escucha **UDP 514**, **TCP 514** y **TLS 6514** (puertos configurables).
2. Cada mensaje se asigna a una **fuente** por la IP de origen: la fuente es un CIDR registrado en una integración push (`fortinet_fortigate`, `windows_event_log` o la [fuente genérica](./custom-json.md)). El CIDR más específico gana; el puerto y el transporte pueden restringir más.
3. Sin fuente para la IP, el mensaje se **descarta y se cuenta** (`collector_syslog_received_total{outcome="unknown_source"}`); en TCP y TLS la conexión ni siquiera se abre. El puerto 514 no tiene encabezado de autenticación: la red es la credencial, y aceptar de cualquier IP sería aceptar de todo internet. Por eso `0.0.0.0/0` se rechaza en el registro.
4. El **clasificador** de la fuente decide el `stream` según el contenido. Si ninguna regla coincide, vale el stream predeterminado de la fuente.
5. El evento parseado recibe el sello `_ingest` (un id propio, `received_at`, `transport` con `udp`, `tcp` o `tls`, `peer`) y va al tópico `raw` de la integración, con confirmación del broker. Dos líneas iguales cuentan como dos eventos. Si el broker se cae, los eventos esperan en disco: consulta [Si el broker se cae](#se-o-broker-cair).

## Levantar el receptor {#subir-o-receptor}

En Docker Compose, `syslog-receiver` **se levanta por defecto** con el resto del stack. Mientras no haya una fuente registrada, rechaza todo lo que llega. Para no levantarlo, usa `SYSLOG_RECEIVER_REPLICAS=0` en el `.env`.

:::warning[¿El puerto 514 ya está en uso en el servidor?]
Si el servidor ya ejecuta un `rsyslog` escuchando en 514, Docker no puede publicar el puerto y el servicio no se levanta. Cambia `SYSLOG_UDP_PORT` y `SYSLOG_TCP_PORT` en el `.env`, por ejemplo a `5514`.
:::

| Variable | Predeterminado | Qué hace |
|---|---|---|
| `SYSLOG_RECEIVER_REPLICAS` | `1` | `0` no levanta el servicio |
| `SYSLOG_UDP_PORT` / `SYSLOG_TCP_PORT` | `514` | Puerto publicado en el servidor; `0` desactiva el listener |
| `SYSLOG_TLS_PORT` | `6514` | Puerto publicado; solo se abre con certificado y clave |
| `SYSLOG_TLS_CERT` / `SYSLOG_TLS_KEY` | vacío | Ruta **dentro del contenedor**. La carpeta `certs/` del proyecto aparece como `/certs`. Un certificado renovado vale en la próxima conexión, sin reiniciar |
| `SYSLOG_TLS_CA` | vacío | Exige a **todos** un certificado firmado por esa CA. Para un certificado por cliente, usa el campo de la fuente |
| `SYSLOG_MAX_CONNECTIONS` / `SYSLOG_MAX_CONNECTIONS_PER_IP` | `300` / `100` | Conexiones TCP/TLS simultáneas por puerto y por IP |
| `SYSLOG_RECEIVER_MEMORY_LIMIT` | `512m` | Cada conexión TLS cuesta cerca de 0,4 MB: auméntalo junto con el límite de conexiones |
| `SYSLOG_RECEIVER_CPUS` | `1.0` | Tope de CPU |
| `SYSLOG_QUEUE_MAX_BYTES` / `SYSLOG_QUEUE_MAX_EVENTS` | `33554432` (32 MB) / `50000` | Cuánto cabe en memoria. Vale lo que se llene primero |
| `SYSLOG_SPOOL_MAX_BYTES` | `1073741824` (1 GB) | Cuánto cabe en disco. `0` desactiva el disco |
| `SYSLOG_UDP_RCVBUF_BYTES` | `8388608` (8 MB) | Búfer de recepción UDP. El servidor puede limitarlo: consulta [Ráfagas en UDP](#rajadas-em-udp) |
| `SYSLOG_WORKERS` | `1` | Procesos del receptor. Solo ayuda cuando varias fuentes envían al mismo tiempo |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | En cuánto tiempo una fuente nueva o modificada empieza a valer |

Los mensajes de más de 65.536 bytes se cortan en ese tamaño y se cuentan.

### Si el broker se cae {#se-o-broker-cair}

El receptor sigue recibiendo. Los eventos van al disco, en el volumen `syslog-spool`, y salen en el orden en que llegaron cuando el broker vuelve.

Si el disco también se llena, UDP descarta los eventos nuevos y cuenta cada uno en `collector_syslog_dropped_total`. En TCP y TLS el receptor deja de leer, y quien retiene los eventos es el equipo. Si tu red envía mucho volumen, aumenta `SYSLOG_SPOOL_MAX_BYTES`.

Lo que está en disco sobrevive a una caída del receptor. Lo que estaba solo en memoria se pierde. En Kubernetes, el disco pertenece al pod: si el pod se elimina con el broker caído, se pierde lo que guardaba.

### Ráfagas en UDP {#rajadas-em-udp}

UDP no avisa cuando pierde un paquete. Para aguantar ráfagas, el receptor pide al sistema un búfer de 8 MB, pero Linux suele traer un límite mucho menor y el log del receptor avisa cuando eso ocurre. Sube el límite en el servidor:

```bash
echo 'net.core.rmem_max=8388608' | sudo tee /etc/sysctl.d/90-centralops-syslog.conf
sudo sysctl --system
docker compose -f compose/docker-compose.yml restart syslog-receiver
```

En nuestro banco de pruebas, con 1 CPU y 512 MB, el receptor recibió 5 mil eventos por segundo en UDP sin perder ninguno, incluso con el broker detenido durante 30 segundos. Con 10 mil por segundo perdió entre 0,5% y 7%. Cerca de ese volumen, usa TCP, más réplicas o un [agente](./collection-agent.md).

### En Kubernetes {#no-kubernetes}

El chart levanta el receptor con **dos réplicas**. El Service nace `ClusterIP`, que no recibe nada de fuera del clúster. Para los equipos, usa:

```yaml
syslogReceiver:
  service:
    type: LoadBalancer
    loadBalancerSourceRanges: ["203.0.113.0/24"]
  tls:
    existingSecret: syslog-tls   # Secret kubernetes.io/tls; sin él, el 6514 no se abre
```

El Service usa `externalTrafficPolicy: Local` para preservar la IP de origen, que es lo que identifica la fuente. UDP y TCP en el mismo LoadBalancer exigen Kubernetes 1.26+ y soporte del proveedor; si el tuyo no lo acepta, pon en cero `ports.udp` o `ports.tcp`.

### Escala {#escala}

En Compose es una réplica por servidor, porque el puerto publicado no se puede compartir. Para alta disponibilidad, usa el chart, o más de un servidor detrás de un balanceador L4 **que preserve la IP de origen**. Si el enlace entre el equipo y CentralOps se cae con frecuencia, usa el [agente](./collection-agent.md): guarda los eventos del lado de la fuente.

### Exponerlo a internet {#expor-à-internet}

- Usa **solo TLS**: `SYSLOG_UDP_PORT=0` y `SYSLOG_TCP_PORT=0`. UDP y TCP plano viajan sin cifrado, y el origen de un paquete UDP se puede falsificar.
- Abre el puerto solo a las IP de origen conocidas, en el firewall de la nube o del borde. Los puertos publicados por Docker no pasan por las reglas de `ufw`.
- Exige un **certificado de cliente** en cada fuente.

El receptor cierra la conexión de una IP no registrada antes del handshake TLS, pero eso no reemplaza al firewall.

## Registrar una fuente {#cadastrar-uma-fonte}

En la página de la integración push, el panel **Fuentes syslog** pide:

| Campo | Qué es |
|---|---|
| Por dónde llega | Directo a CentralOps o por un [agente](./collection-agent.md) del cliente. Con agente, no hay puerto ni certificado que completar. |
| CIDR de origen | `203.0.113.7/32` para un equipo, `10.0.5.0/24` para una red. Obligatorio. `0.0.0.0/0` solo se acepta con agente. |
| Puerto / transporte | Opcionales. Sirven para separar dos fuentes que comparten la red (p. ej.: firewall en UDP, servidores en TLS). El puerto es el del contenedor, `514` o `6514`, aunque publiques otro en el servidor. |
| Certificado de cliente | Opcional, solo con transporte TLS. Pega el certificado en PEM, sin la clave privada. Consulta [Dos clientes en la misma IP](#dois-clientes-no-mesmo-ip). |
| Stream por defecto | Adónde va lo que ninguna regla clasifica. Para la fuente genérica, crea los streams antes. |
| Zona horaria del equipo | Opcional. Nombre IANA, como `America/Sao_Paulo`. Solo vale para horas que llegan sin zona. Vacío = UTC. Consulta [Hora y zona horaria](#horário-e-fuso). |
| Reglas de clasificación | Lista ordenada de `when → stream`. La primera que coincide gana. |

Para cambiar una fuente, haz clic en el lápiz de su fila. Si tiene certificado de cliente, deja el campo vacío para mantener el actual. El cambio vale en hasta 15 segundos.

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

### Dos clientes en la misma IP {#dois-clientes-no-mesmo-ip}

Las consolas en la nube envían los eventos de varios clientes desde las mismas IP. Entonces la IP no dice de quién es el evento, y el registro rechaza dos fuentes iguales (`409 syslog.origin_in_use`). Da a cada cliente un **certificado propio** y pégalo en su fuente: todos usan el mismo puerto y el certificado decide. Quien no presenta el certificado correcto es rechazado, nunca entregado a otro cliente.

Si las dos fuentes ya existen, desactiva una mientras registras los certificados.

Si son dos redes internas con la misma dirección, instala un [agente](./collection-agent.md) en cada cliente. Cada agente tiene sus propias fuentes, y la misma red puede aparecer en los dos.

## Configurar el equipo {#configurar-o-aparelho}

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) o `@` para UDP. Para TLS, `omfwd` con `StreamDriver="gtls"` en el 6514.
- **FortiGate**: consulta la [guía de FortiGate](./fortinet-fortigate.md).
- **Kaspersky**: consulta la [guía de Kaspersky](./kaspersky.md).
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

Un mensaje con salto de línea interno queda entero cuando empieza con `<PRI>`, el estándar de syslog: la línea siguiente sin `<PRI>` se trata como continuación. Un equipo que no envía `<PRI>` tiene un mensaje por línea.

### Hora y zona horaria {#horário-e-fuso}

El syslog antiguo (RFC 3164) no dice el año ni la zona horaria. El receptor usa el año en curso y la **Zona horaria del equipo** registrada en la fuente, y marca el evento con `ts_inferred: true`. Sin zona registrada, lee la hora como UTC: un equipo con la hora de Brasilia aparece tres horas antes de la hora real.

También se reconocen los encabezados de Cisco ASA (con año) y de Cisco IOS (con número de secuencia).

En el mapping, apunta `normalized.time` a `timestamp`. Si el equipo envía su propio reloj en el evento, prefiere ese campo. El mapping de FortiGate ya lo hace.

Una línea que no coincide con ningún formato llega como `format: "unknown"`, con `msg` y `raw` intactos, para que veas qué envía el equipo.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable |
|---|---|
| `unknown_source` creciendo en la métrica | Fuente no registrada, CIDR equivocado, o un NAT cambió la IP de origen. El log del receptor indica la IP (1 aviso por IP por minuto). |
| `unclassified` creciendo | La regla apunta a un stream que fue borrado. Corrige la fuente. |
| Llega por UDP pero no por TCP | Firewall entre el equipo y el receptor; o el equipo envía octet-count y el puerto está detrás de un proxy que no reenvía TCP crudo. |
| `connection_limit` creciendo | El equipo abre una conexión por mensaje, o hay más remitentes que el límite. Aumenta `SYSLOG_MAX_CONNECTIONS*` y la memoria. |
| `tls_failed` creciendo | Certificado de cliente ausente, vencido o distinto del registrado. El log del receptor indica la IP. |
| Dos fuentes iguales, eventos solo en una | Registro antiguo con el mismo origen: vale la fuente más antigua, con error en el log. Usa certificados. |
| TLS no se abre | Faltó `SYSLOG_TLS_CERT`/`KEY` en el servicio; el log dice "porta TLS NÃO aberta". |
| Eventos con horas de diferencia | Falta la **Zona horaria del equipo** en la fuente. Consulta [Hora y zona horaria](#horário-e-fuso). |
| `collector_syslog_dropped_total` creciendo | El campo `reason` dice dónde. `kernel`: ráfaga mayor que el búfer de UDP o CPU al límite. `spool_full` o `queue_full`: broker caído o lento y sin espacio para guardar. |
| El log avisa que el búfer de UDP quedó menor que el pedido | Sube `net.core.rmem_max` en el servidor. Consulta [Ráfagas en UDP](#rajadas-em-udp). |
