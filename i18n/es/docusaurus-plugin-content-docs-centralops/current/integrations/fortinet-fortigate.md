---
sidebar_position: 9
title: Fortinet FortiGate
description: Recibe eventos de tráfico y seguridad de Fortinet FortiGate en CentralOps por syslog, con un edge-collector Vector y un token de ingesta, paso a paso.
---

# Fortinet FortiGate

Conecta Fortinet FortiGate a CentralOps para recolectar eventos de tráfico y seguridad de red en tiempo real. FortiGate envía eventos por syslog a un edge-collector (Vector), que los valida y los encamina a CentralOps de forma segura y resiliente.

## Cuándo usar {#quando-usar}

- **Centralizar los eventos de tráfico del firewall.** Trae los logs de negociación de paquetes, bloqueos, aceptados y actividades de aplicación de FortiGate para correlacionarlos con alertas de endpoints.
- **Investigar actividades de red sospechosas.** Busca patrones de origen, destino, puerto y protocolo sin salir de CentralOps.
- **Encaminar a SIEM y respuesta.** Una vez recolectados, los eventos siguen por las reglas de enrutamiento hacia tus destinos (SIEM, data lake, automatización de respuesta).

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea la integración y emite el token (menú **Recolecta -> Integraciones**).
- **Administrador de infraestructura:** configura Vector cerca de FortiGate y valida la conectividad.
- **Demás perfiles:** visualizan los eventos ya recolectados (menú **Detecta -> Queries guardadas**).

## Requisitos previos {#pré-requisitos}

Antes de empezar, asegúrate de tener:

- Acceso de **administrador en FortiGate** para configurar syslog.
- Acceso de **administrador en CentralOps**, para crear la integración.
- Un servidor o contenedor con **Docker** y **Docker Compose** para ejecutar el edge-collector Vector.
- **Conectividad de red:** Vector debe alcanzar FortiGate en el puerto **UDP 5514** (syslog) y CentralOps en el puerto **443** (HTTPS para el envío).

## Paso 1: Crear la integración en CentralOps {#passo-1-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic para agregar una nueva integración.
3. Elige **Fortinet FortiGate** en la lista de plataformas y avanza.
4. Completa el campo siguiente:

   | Campo | Qué informar |
   |---|---|
   | Nombre | Un nombre para identificar esta conexión, por ejemplo "FortiGate - Casa matriz". |

5. La integración no necesita credenciales: FortiGate usa autenticación por token en el ingest.
6. Guarda la integración.

## Paso 2: Emitir el token de ingesta {#passo-2-emitir-o-token-de-ingestão}

Después de guardar, la integración muestra un panel **"Ingestión push"** con el token de autenticación.

1. Haz clic en **"Emitir nuevo token"** (si no hay uno activo).
2. Copia el token completo y guárdalo con seguridad.

:::warning[Guarda el token con seguridad]
El token es una credencial sensible. Revócalo y emite uno nuevo si sospechas que fue comprometido.
:::

## Paso 3: Ejecutar el edge-collector Vector {#passo-3-rodar-o-edge-collector-vector}

Vector es un colector liviano que corre cerca de FortiGate, recibe syslog y lo encamina a CentralOps.

### Preparar las variables de entorno {#preparar-as-variáveis-de-ambiente}

En una máquina con Docker y Docker Compose, crea un archivo `.env` con:

```env
CENTRALOPS_INGEST_URL=https://seu-dominio/api/ingest/traffic
CENTRALOPS_INGEST_TOKEN=<token copiado no Passo 2>
```

Sustituye `seu-dominio` por la URL de tu CentralOps y pega el token exacto.

### Iniciar Vector {#iniciar-o-vector}

En la misma carpeta del `.env`, ejecuta:

```bash
docker compose -f compose/edge/docker-compose.edge.yml up -d
```

Confirma que el contenedor arrancó:

```bash
docker compose ps
```

Vector ahora escucha syslog en el **UDP 5514** y está listo.

## Paso 4: Configurar el syslog de FortiGate {#passo-4-configurar-o-syslog-do-fortigate}

Accede a la consola de administración de FortiGate y configura el servidor syslog apuntando a Vector.

```
config log syslogd setting
  set status enable
  set server "<IP_DO_VECTOR>"
  set port 5514
  set format default
end
```

Sustituye `<IP_DO_VECTOR>` por la dirección IP o el nombre del host de la máquina donde Vector está corriendo. El formato **debe ser "default"**: así FortiGate envía pares clave=valor que Vector puede parsear.

:::info[Probar la conectividad]
Si FortiGate no logra alcanzar a Vector, confirma:
- IP o nombre de host correctos.
- El firewall permite la salida UDP 5514 desde FortiGate.
- Vector está corriendo (`docker compose ps`).
:::

## Paso 5: Verificar la recolección {#passo-5-verificar-a-coleta}

### Desde el panel de la integración {#via-painel-da-integração}

1. Vuelve a CentralOps, menú **Recolecta -> Integraciones**, selecciona la integración de FortiGate.
2. En el panel **"Ingestión push"**, sigue la **profundidad de la cola**: debe subir cuando llegan eventos y luego bajar ~20 segundos después (mientras Vector envía a CentralOps).

### Desde la búsqueda de eventos {#via-busca-de-eventos}

1. Accede a **Detecta -> Queries guardadas**.
2. Busca eventos con `type: network_activity` o `source: fortigate`.
3. Si no aparece nada, consulta la sección [Solución de problemas](#solução-de-problemas).

## Qué se recolecta {#o-que-é-coletado}

Cada evento de tráfico de FortiGate se normaliza al estándar **OCSF Network Activity** con campos como:

| Campo | Descripción | Ejemplo |
|---|---|---|
| **srcip** | IP de origen | `192.168.1.50` |
| **dstip** | IP de destino | `8.8.8.8` |
| **srcport** | Puerto de origen | `54321` |
| **dstport** | Puerto de destino | `443` |
| **action** | Acción del firewall | `accept`, `deny` |
| **service** | Nombre del servicio | `https`, `dns` |
| **app** | Aplicación / categoría | `web-application` |
| **sentbyte** | Bytes enviados | `1024` |
| **rcvdbyte** | Bytes recibidos | `2048` |
| **devname** | Interfaz de salida | `port1`, `wan1` |
| **user** | Usuario asociado (si está autenticado) | `domain\usuario` |
| **timestamp** | Hora del evento | `2026-06-26T10:30:00Z` |

CentralOps convierte automáticamente a OCSF. Si un evento no puede normalizarse (por ejemplo, campo timestamp inválido), va a la **Cuarentena** (menú **Normaliza -> Cuarentena**) para revisarlo.

:::note[Timestamp obligatorio]
Vector agrega un timestamp ISO-8601 automáticamente. Confirma que FortiGate esté sincronizado con NTP.
:::

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| **Error 401 (Unauthorized) en Vector** | Token inválido o expirado | Vuelve al paso 2, emite un nuevo token en el panel de la integración y actualiza el `.env`. Reinicia Vector: `docker compose restart`. |
| **Vector no recibe syslog (ningún evento entrando)** | FortiGate no logra alcanzar a Vector, o el firewall bloquea UDP 5514 | Confirma la IP/nombre de host en FortiGate. Prueba la conectividad: `telnet <IP_DO_VECTOR> 5514` (o `nc -u` para UDP). Si está bloqueado, libéralo en el firewall. |
| **Eventos en la cuarentena** | Formato o timestamp inválido | Confirma que FortiGate tenga el formato "default" (pares key=value). Verifica la sincronización NTP de FortiGate. Abre **Normaliza -> Cuarentena** para ver el contenido rechazado. |
| **La cola de ingesta no se drena (crece continuamente)** | CentralOps no disponible o URL equivocada | Confirma la URL en el `.env` (sin errores de tipeo). Prueba con `curl`: `curl -X POST -H "Authorization: Bearer <token>" -d '{}' https://seu-dominio/api/ingest/traffic`. Si no responde, habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **¿Aparecen eventos?** Consulta el [Dashboard](../operations/dashboard.md).
- **¿Hay algo en la cuarentena?** Consulta la [Cuarentena](../operations/quarantine.md).
- **¿Redirigir a otros destinos?** Consulta [Enrutamiento](../outputs/routing.md).
- **¿Agregar otro proveedor?** Consulta la [visión general de Integraciones](./overview.md).
