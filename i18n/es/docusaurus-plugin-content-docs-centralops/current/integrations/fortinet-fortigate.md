---
sidebar_position: 9
title: Fortinet FortiGate
description: Envía los logs de FortiGate a CentralOps por syslog, directo o con un colector Vector en tu red, con la zona horaria correcta y los campos ya normalizados.
---

# Fortinet FortiGate

FortiGate envía los logs por syslog. Hay tres caminos hasta CentralOps, y todos generan el mismo evento al final.

| | Directo | Con el agente | Con Vector |
|---|---|---|---|
| Cómo funciona | FortiGate envía al [receptor syslog](./syslog-receiver.md) | FortiGate envía al [agente de recolección](./collection-agent.md) en la red del cliente, que lo reenvía por HTTPS | FortiGate envía a un Vector en tu red, que lo reenvía por HTTPS |
| Qué instalar | Nada | Un paquete `.deb` o `.rpm` | Un contenedor con Vector |
| Si se cae el enlace con CentralOps | En UDP, el evento se pierde | El agente lo guarda en disco y lo reenvía | Vector lo guarda en disco y lo reenvía |
| Elígelo cuando | FortiGate llega a CentralOps por la red interna o una VPN | El camino pasa por internet o el enlace es inestable | Ya usas Vector |

## Antes de empezar {#antes-de-começar}

- Acceso de administrador en FortiGate y en CentralOps.
- FortiGate con la hora sincronizada por NTP.
- **Directo:** puerto 514 (UDP o TCP) abierto desde FortiGate hasta CentralOps.
- **Con el agente:** el [agente instalado](./collection-agent.md) y el puerto 514 abierto desde FortiGate hasta él.
- **Con Vector:** una máquina con Docker, puerto UDP 5514 abierto desde FortiGate hasta ella y salida HTTPS (443) desde ella hasta CentralOps.

## Paso 1: Crear la integración {#passo-1-criar-a-integração}

1. En **Recolecta -> Integraciones**, agrega una integración.
2. Elige **Fortinet FortiGate**.
3. Ponle un nombre, por ejemplo "FortiGate - Central", y elige la organización.
4. Guarda. No hay credencial que completar.

## Paso 2, directo: Registrar la fuente {#passo-2-direto-cadastrar-a-fonte}

En la página de la integración, abre **Fuentes syslog** y registra:

| Campo | Qué informar |
|---|---|
| Nombre | Un nombre para reconocer el equipo |
| CIDR de origen | La IP con la que FortiGate llega a CentralOps, por ejemplo `10.0.5.1/32` |
| Transporte | UDP o TCP, igual al que vas a configurar en FortiGate |
| Stream por defecto | `traffic` |
| Zona horaria del equipo | La zona de FortiGate, por ejemplo `America/Sao_Paulo` |

Después apunta FortiGate a CentralOps:

```
config log syslogd setting
  set status enable
  set server "<IP_DE_CENTRALOPS>"
  set port 514
  set mode udp
  set format default
end
```

Para enviar por TCP, cambia `udp` por `reliable`. Si el receptor usa otro puerto en el servidor, cambia también el `514`.

Ve al [Paso 3](#passo-3-conferir).

## Paso 2, con el agente: Registrar la fuente {#passo-2-com-o-agente-cadastrar-a-fonte}

1. Sigue [Agente de recolección](./collection-agent.md) hasta que aparezca **En línea**.
2. En la página de la integración, en **Fuentes syslog**, registra la fuente como en el camino directo y, en **Por dónde llega**, elige el agente. El CIDR es la IP de FortiGate en la red del cliente.
3. Apunta FortiGate con los mismos comandos del camino directo, cambiando el servidor por la IP del agente.

Ve al [Paso 3](#passo-3-conferir).

## Paso 2, con Vector: Levantar el colector {#passo-2-com-vector-subir-o-coletor}

1. En la página de la integración, en **Ingesta push**, haz clic en **Emitir token**. El token aparece una sola vez: cópialo en ese momento.
2. En la máquina de Vector, con una copia del repositorio de CentralOps, crea el `.env` y levanta el contenedor:

```bash
cd compose/edge
cat > .env <<'EOF'
CENTRALOPS_INGEST_URL=https://centralops.example.com/api/ingest/traffic
CENTRALOPS_INGEST_TOKEN=<token del paso anterior>
EOF
docker compose -f docker-compose.edge.yml up -d
docker compose -f docker-compose.edge.yml logs -f
```

3. Apunta FortiGate a Vector:

```
config log syslogd setting
  set status enable
  set server "<IP_DE_VECTOR>"
  set port 5514
  set mode udp
  set format default
end
```

:::note[Mantén `format default`]
CentralOps lee los pares `clave=valor` de ese formato. En CEF, los campos de red llegan vacíos.
:::

## Paso 3: Comprobar {#passo-3-conferir}

1. Genera tráfico en FortiGate, por ejemplo abriendo un sitio desde su red.
2. En **Configuraciones -> Captura en vivo**, inicia una captura filtrando por Fortinet.
3. Mira si el evento aparece con IP, puertos y la hora correcta.

En el camino directo, **Probar una línea** (en el panel **Fuentes syslog**) muestra cómo lee CentralOps una línea antes de tocar FortiGate.

## Qué llega {#o-que-chega}

Cada log se convierte en un evento OCSF **Network Activity (4001)**. Puertos, protocolo y bytes salen como número.

| Campo de FortiGate | Qué es | Campo normalizado |
|---|---|---|
| `srcip` | IP de origen | `normalized.src_endpoint.ip` |
| `srcport` | Puerto de origen | `normalized.src_endpoint.port` |
| `srcintf` | Interfaz de entrada | `normalized.src_endpoint.interface_name` |
| `dstip` | IP de destino | `normalized.dst_endpoint.ip` |
| `dstport` | Puerto de destino | `normalized.dst_endpoint.port` |
| `dstintf` | Interfaz de salida | `normalized.dst_endpoint.interface_name` |
| `action` | Acción del firewall (`accept`, `deny`) | `normalized.action` |
| `proto` | Número de protocolo | `normalized.connection_info.protocol_num` |
| `sentbyte` | Bytes enviados | `normalized.traffic.bytes_out` |
| `rcvdbyte` | Bytes recibidos | `normalized.traffic.bytes_in` |
| `app` | Aplicación. Sin ella, usa `service` | `normalized.app_name` |
| `user` | Usuario, si está autenticado | `normalized.actor.user.name` |
| `subtype` | Tipo de log | `normalized.metadata.event_code` |
| `logid` | Código de log | `normalized.metadata.log_name` |

### De dónde sale la hora del evento {#de-onde-vem-a-hora-do-evento}

CentralOps usa el primero que encuentre:

1. `eventtime`, que envían las versiones actuales de FortiOS.
2. `date` y `time`, con la zona del campo `tz`. Si no hay `tz`, vale la zona registrada en la fuente.
3. La hora del encabezado syslog.
4. La hora en que CentralOps recibió el evento.

:::note[¿Ya editaste el mapping de FortiGate?]
Quien usa el mapping de fábrica recibe esta versión solo al actualizar a la 2.31.0. Un mapping editado no se modifica: compáralo con el de fábrica y trae lo que falte.
:::

## Solución de problemas {#solução-de-problemas}

| Síntoma | Qué hacer |
|---|---|
| No llega nada por el camino directo | Mira el log del receptor (`docker compose logs syslog-receiver`). Muestra la IP rechazada cuando la fuente no está registrada. Compárala con el CIDR: un NAT en el camino cambia la IP. |
| No llega nada por el agente | Abre el agente en la pantalla y mira **Orígenes sin registrar**. Consulta su [solución de problemas](./collection-agent.md#solução-de-problemas). |
| No llega nada a Vector | Revisa la IP en FortiGate y que UDP 5514 esté abierto. `tcpdump -ni any udp port 5514` en la máquina de Vector muestra si llegan los paquetes. |
| Vector muestra error 401 | Token incorrecto, revocado o rotado. Emite otro, actualiza el `.env` y ejecuta `up -d` de nuevo. |
| IP, puerto y acción vacíos | FortiGate está en otro formato, como CEF. Vuelve a `set format default`. |
| Hora equivocada por algunas horas | Registra la **Zona horaria del equipo** en la fuente y revisa el NTP de FortiGate. |
| Eventos en la cuarentena | Abre **Normaliza -> Cuarentena** y mira el motivo en el evento. |

## Próximos pasos {#próximos-passos}

- [Rutas](../outputs/routing.md): elige adónde van los eventos.
- [Receptor syslog](./syslog-receiver.md): TLS, límites y cola en disco.
- [Cuarentena](../operations/quarantine.md): qué hacer con los eventos que no se normalizan.
