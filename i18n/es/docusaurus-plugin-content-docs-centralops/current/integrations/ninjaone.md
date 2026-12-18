---
sidebar_position: 10
title: NinjaOne
description: "Recolecta las actividades de NinjaOne RMM: condiciones disparadas, acciones en dispositivos, scripts, parches y acciones de técnicos, mediante OAuth cada 5 minutos."
---

# NinjaOne

Conecta NinjaOne RMM a CentralOps para recolectar las **actividades**: condiciones de monitoreo disparadas, acciones ejecutadas en dispositivos, scripts, instalación de parches y acciones de los técnicos en la consola.

## Cuándo usarla {#quando-usar}

- **Unir el RMM al SOC.** Un script ejecutado por un técnico en un servidor a las 3 a. m. es contexto para un alerta del EDR en el mismo host.
- **Ver acciones administrativas.** Quién ejecutó qué, en qué dispositivo.
- **Traer condiciones de salud** (disco, servicio detenido) al mismo flujo de los eventos de seguridad.

## Cómo funciona {#como-funciona}

| Ítem | Valor |
|---|---|
| Stream | `activities` (tipo de evento `ninjaone.activity`) |
| Endpoint | `GET https://app.ninjarmm.com/v2/activities`, 200 elementos por página |
| Autenticación | OAuth 2.0 `client_credentials` en `https://app.ninjarmm.com/ws/oauth/token`, scopes `monitoring management`. El token se renueva solo |
| Frecuencia | cada 5 minutos |
| Posición de la recolección | el mayor `id` ya leído (`after=<id>`), más un piso de hora (`activityTimeAfter`) fijado en la primera recolección |
| Duplicados | descartados por el `id` |
| Primera recolección | la última hora |
| Tope por ciclo | 13 páginas (2.600 actividades). El ciclo siguiente continúa desde el último `id` |
| Throttling | HTTP 429 respeta el `Retry-After` |

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En NinjaOne:** crear la aplicación de API exige un administrador del sistema.

## Requisitos previos {#pré-requisitos}

- **Instancia en `app.ninjarmm.com`.** La recolección y la renovación del token usan esa dirección fija (consulta [Limitaciones conocidas](#limitações-conhecidas)).
- Acceso de **administrador en CentralOps**.

## Paso 1: Crear la aplicación de API en NinjaOne {#passo-1-criar-a-aplicação-de-api-no-ninjaone}

1. En la consola de NinjaOne, ve a **Administration → Apps → API → Client App IDs** y haz clic en **Add**.
2. En **Application Platform**, elige **API Services (machine-to-machine)**.
3. Ponle un nombre, por ejemplo `CentralOps`.
4. En **Scopes**, marca **Monitoring** y **Management**. CentralOps solo lee (`GET /v2/activities`), pero la solicitud de token incluye los dos scopes; sin los dos, el token se rechaza.
5. En **Allowed Grant Types**, marca **Client Credentials**.
6. Guarda y copia el **Client ID** y el **Client Secret**. El secreto no vuelve a aparecer.

## Paso 2: Crear la integración en CentralOps {#passo-2-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **NinjaOne**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Client ID | El Client ID del Paso 1. |
   | Client Secret | El Client Secret del Paso 1. Se guarda cifrado. |
   | Base URL | `https://app.ninjarmm.com` |

3. Haz clic en **probar la conexión**. La prueba pide un token en `<Base URL>/ws/oauth/token` con los scopes `monitoring management`. Valida el Client ID, el secreto y los scopes.
4. Guarda. La recolección empieza en el próximo ciclo (hasta 5 minutos).

## Qué se recolecta {#o-que-é-coletado}

Cada actividad se convierte en un evento normalizado en OCSF 1.8, clase **API Activity (6003)**, actividad **Create (1)**, con el original en `raw`.

| Campo OCSF | Origen |
|---|---|
| `time` | `activityTime` (epoch en segundos, convertido a milisegundos) |
| `message` | `subject` |
| `severity_id` | `severity`, comparado exactamente con `critical` → 5, `high` → 4, `medium` → 3, `low` → 2, `info`/`informational` → 1, `none` → 0. Otro valor → 1 |
| `severity` | `severity`, como lo envía NinjaOne |
| `status_id` / `status` | `1` / `Other` en todas las actividades |
| `actor.user.name` / `actor.user.uid` | `user.name` / `user.id` |
| `device.name` / `device.hostname` / `device.uid` | `device.systemName` / `device.dnsName` / `device.id` |
| `metadata.product.feature.name` | `activityType` (ej.: `CONDITION`, `ACTION`) |
| `metadata.uid` | `id` |

El texto completo (`message`), el estado (`status`, `statusCode`) y el origen (`sourceName`) quedan en `raw`.

### Ejemplo {#exemplo}

Actividad bruta (datos sintéticos):

```json
{
  "id": 987654,
  "activityTime": 1792503727.0,
  "deviceId": 412,
  "severity": "high",
  "priority": "HIGH",
  "seriesUid": "3e2d1c0b-9a8f-7e6d-5c4b-3a2f1e0d9c8b",
  "activityType": "CONDITION",
  "statusCode": "TRIGGERED",
  "status": "TRIGGERED",
  "sourceName": "Disk space",
  "subject": "Disk C: free space below 10%",
  "message": "Free space on C: is 6.2% (12 GB)",
  "type": "Condition",
  "user": {
    "id": 77,
    "name": "ana.souza@example.com"
  },
  "device": {
    "id": 412,
    "systemName": "SRV-FILE01",
    "dnsName": "srv-file01.corp.example.com"
  }
}
```

Evento normalizado:

```json
{
  "normalized": {
    "class_uid": 6003,
    "class_name": "API Activity",
    "category_uid": 6,
    "category_name": "Application Activity",
    "activity_id": 1,
    "activity_name": "Create",
    "type_uid": 600301,
    "time": 1792503727000,
    "severity_id": 4,
    "severity": "high",
    "status_id": 1,
    "status": "Other",
    "message": "Disk C: free space below 10%",
    "actor": {
      "user": {
        "name": "ana.souza@example.com",
        "uid": 77
      }
    },
    "device": {
      "name": "SRV-FILE01",
      "hostname": "srv-file01.corp.example.com",
      "uid": 412
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "NinjaOne",
        "vendor_name": "NinjaOne",
        "feature": {
          "name": "CONDITION"
        }
      },
      "uid": 987654
    }
  }
}
```

## Solución de problemas {#solução-de-problemas}

**La prueba falla con error de token.** Client ID o secreto incorrectos, grant type *Client Credentials* sin marcar, o falta uno de los scopes (Monitoring, Management) en la aplicación.

**La prueba pasa, pero el stream queda en error 401.** La Base URL apunta a una instancia regional (por ejemplo, la de Europa). La prueba usó la URL del formulario, pero la recolección pide el token en `app.ninjarmm.com`, donde la aplicación no existe. Hoy no hay solución alternativa: consulta Limitaciones conocidas.

**"Backlog" en Salud del Pipeline.** El ciclo leyó 2.600 actividades y quedó cola. Es común en la primera carga de un entorno grande; se drena en los ciclos siguientes.

## Limitaciones conocidas {#limitações-conhecidas}

- **Solo instancias en `app.ninjarmm.com`.** El campo *Base URL* vale solo para la prueba de conexión. La renovación del token y la recolección usan `app.ninjarmm.com` fijo, así que las instancias regionales pasan la prueba y fallan en la recolección.
- **Severidad sensible a mayúsculas.** El mapeo compara el texto exacto, en minúsculas. Un valor fuera de la lista (incluso en mayúsculas) se convierte en `severity_id` 1. Compruébalo con un evento real en la [captura en vivo](../operations/live-capture.md) y ajusta el mapeo en **Normaliza -> Mapeos** si lo necesitas.
- **Toda actividad sale como API Activity / Create** con `status` `Other`. Para filtrar por tipo, usa `metadata.product.feature.name` (el `activityType`).
- **Sin indicador de retraso de los datos.** La posición es un `id`, sin hora. En **Salud del Pipeline**, este stream muestra solo la última recolección y el "Backlog".
- **La recolección histórica (backfill) no respeta el período pedido.** El recolector empieza desde la ventana predeterminada (la última hora).
