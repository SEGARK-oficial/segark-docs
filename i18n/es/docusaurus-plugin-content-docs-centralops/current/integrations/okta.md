---
sidebar_position: 9
title: Okta
description: "Recolecta el System Log de Okta en CentralOps con un token de API: inicios de sesión, desafíos y fallas de MFA, ciclo de vida de usuarios y acciones de administrador."
---

# Okta

Conecta una org de Okta a CentralOps para recolectar el **System Log**: inicios de sesión, desafíos y fallas de MFA, creación y desactivación de usuarios, cambios de política y acciones de administrador.

## Cuándo usar {#quando-usar}

- **Detectar fatiga de MFA.** Muchos `user.mfa.okta_verify.deny_push` para el mismo usuario en poco tiempo.
- **Ver ataques a contraseñas.** `user.session.start` con `outcome.result = FAILURE` provenientes de una misma IP.
- **Vigilar la administración.** `user.account.privilege.grant`, `policy.lifecycle.update`, `system.api_token.create`.

## Cómo funciona {#como-funciona}

| Ítem | Valor |
|---|---|
| Stream | `system_log` (tipo de evento `okta.system_log`) |
| Endpoint | `GET <Org URL>/api/v1/logs`, modo *polling* (`sortOrder=ASCENDING`, sin `until`), 200 eventos por página |
| Autenticación | header `Authorization: SSWS <token>` |
| Frecuencia | cada 2 minutos |
| Posición de la recolección | la URL completa del enlace `rel="next"` que devuelve Okta. La hora de inicio (`since`) solo se usa en la primera recolección |
| Duplicados | descartados por el `uuid` |
| Primera recolección | la última hora |
| Tope por ciclo | 50 páginas (10.000 eventos). El ciclo siguiente continúa desde el próximo enlace |
| Throttling | HTTP 429 espera hasta el `X-Rate-Limit-Reset` de Okta |

En modo polling, Okta ordena por el momento en que grabó el evento y siempre devuelve un próximo enlace. Esto captura eventos grabados con retraso sin perder ninguno. Si Okta rechaza un enlace guardado, la recolección vuelve a la hora de inicio guardada junto con él y la deduplicación absorbe la relectura.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En Okta:** crear el token requiere un administrador. El token tiene los mismos permisos de quien lo creó.

## Requisitos previos {#pré-requisitos}

- La **URL de tu org de Okta** (ej.: `https://example.okta.com`).
- Un **administrador de servicio** en Okta que sea dueño del token. Recomendamos una cuenta dedicada con el rol **Read-Only Administrator**, que lee el System Log y no modifica nada.

## Paso 1: Crear el token de API {#passo-1-criar-o-token-de-api}

1. Entra a la Admin Console de Okta con la cuenta de servicio.
2. Ve a **Security → API → Tokens → Create token**.
3. Ponle un nombre, por ejemplo `centralops`, y copia el valor del token. No vuelve a aparecer.

:::warning[El token vive y muere con el administrador]

El token tiene los permisos del administrador que lo creó y se revoca si esa cuenta se desactiva. Un token creado en la cuenta personal de alguien deja de funcionar cuando esa persona se va de la empresa. Okta también expira los tokens que pasan 30 días sin uso, lo que no ocurre mientras la integración esté recolectando.

:::

## Paso 2: Crear la integración en CentralOps {#passo-2-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Okta**.
2. Completa:

   | Campo | Qué indicar |
   |---|---|
   | Org URL | La URL de la org, con `https://` (ej.: `https://example.okta.com`). Un dominio propio también sirve. |
   | API Token (SSWS) | El token del Paso 1. Se guarda cifrado. |

3. Haz clic en **probar la conexión**. La prueba hace `GET /api/v1/logs?limit=1` con el token. Valida el token y la lectura del System Log. Respuestas:
   - `Conexão OK — token válido.`
   - `Falha (HTTP 401). Verifique o API Token.` (o 403): token incorrecto, revocado o sin permiso.
   - `Falha (HTTP <outro>). Verifique a Org URL.`: URL incorrecta.
4. Guarda. La recolección empieza en el siguiente ciclo (hasta 2 minutos).

## Qué se recolecta {#o-que-é-coletado}

Cada evento del System Log se convierte en un evento normalizado en OCSF 1.8, clase **Authentication (3002)**, actividad **Logon (1)**, con el original en `raw`.

| Campo OCSF | Origen |
|---|---|
| `time` | `published` |
| `metadata.event_code` | `eventType` (ej.: `user.session.start`) |
| `message` | `displayMessage` |
| `severity_id` | `severity`: `DEBUG`/`INFO` → 1, `WARN` → 3, `ERROR` → 5 |
| `severity` | `severity`, tal como lo envía Okta (ej.: `WARN`) |
| `status_id` | `outcome.result`: `SUCCESS`/`ALLOW`/`CHALLENGE` → 1 (éxito), `FAILURE`/`DENY` → 2 (falla), otros (`SKIPPED`, `UNKNOWN`) → 0 |
| `status` / `status_detail` | `outcome.result` / `outcome.reason` |
| `user.name` / `user.uid` / `user.full_name` | `actor.alternateId` / `actor.id` / `actor.displayName` |
| `src_endpoint.ip` | `client.ipAddress` |
| `metadata.uid` | `uuid` |
| `observables` | usuario e IP |

Los objetivos de la acción (`target[]`), el agente de usuario, la geolocalización y el contexto de seguridad (`securityContext`) quedan en `raw`.

### Ejemplo {#exemplo}

Evento en bruto (datos sintéticos):

```json
{
  "uuid": "9a8b7c6d-5e4f-11ef-a1b2-0123456789ab",
  "published": "2026-10-20T13:42:07.312Z",
  "eventType": "user.session.start",
  "version": "0",
  "severity": "WARN",
  "displayMessage": "User login to Okta",
  "actor": {
    "id": "00u1a2b3c4d5e6f7g8h9",
    "type": "User",
    "alternateId": "ana.souza@example.com",
    "displayName": "Ana Souza"
  },
  "client": {
    "ipAddress": "198.51.100.17",
    "userAgent": {
      "rawUserAgent": "Mozilla/5.0",
      "os": "Windows 10",
      "browser": "CHROME"
    },
    "zone": "null"
  },
  "outcome": {
    "result": "FAILURE",
    "reason": "VERIFICATION_ERROR"
  },
  "authenticationContext": {
    "authenticationStep": 0,
    "externalSessionId": "unknown"
  },
  "securityContext": {
    "asNumber": 64496,
    "isProxy": false
  },
  "target": null
}
```

Evento normalizado:

```json
{
  "normalized": {
    "class_uid": 3002,
    "class_name": "Authentication",
    "category_uid": 3,
    "category_name": "Identity & Access Management",
    "activity_id": 1,
    "activity_name": "Logon",
    "type_uid": 300201,
    "time": 1792503727312,
    "severity_id": 3,
    "severity": "WARN",
    "status_id": 2,
    "status": "FAILURE",
    "status_detail": "VERIFICATION_ERROR",
    "message": "User login to Okta",
    "user": {
      "name": "ana.souza@example.com",
      "uid": "00u1a2b3c4d5e6f7g8h9",
      "full_name": "Ana Souza"
    },
    "src_endpoint": {
      "ip": "198.51.100.17"
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Okta",
        "vendor_name": "Okta"
      },
      "uid": "9a8b7c6d-5e4f-11ef-a1b2-0123456789ab",
      "event_code": "user.session.start"
    },
    "observables": [
      {
        "name": "user",
        "type": "User Name",
        "type_id": 4,
        "value": "ana.souza@example.com"
      },
      {
        "name": "src_ip",
        "type": "IP Address",
        "type_id": 2,
        "value": "198.51.100.17"
      }
    ]
  }
}
```

## Solución de problemas {#solução-de-problemas}

**La prueba falla con HTTP 401.** Token copiado mal, revocado, o el administrador dueño del token fue desactivado. Crea otro (Paso 1) y actualiza el campo *API Token*.

**La prueba falla con HTTP 403.** El administrador dueño del token no tiene permiso para leer el System Log. Dale el rol Read-Only Administrator y crea el token de nuevo.

**Los eventos llegan con minutos de retraso en horas pico.** La recolección lee 10.000 eventos por ciclo de 2 minutos. Por encima de eso aparece "Backlog" en **Salud del pipeline**, y el retraso se drena en los ciclos siguientes.

**Errores 429 frecuentes.** El límite de tasa de `/api/v1/logs` es de la org completa, compartido con cualquier otra herramienta que lea el System Log (otro SIEM, scripts). La recolección espera el tiempo que indica Okta y se reanuda.

## Limitaciones conocidas {#limitações-conhecidas}

- **Todo evento sale como Authentication / Logon**, incluso los cambios de usuario y de política. Para filtrar por tipo, usa `metadata.event_code` (el `eventType`).
- **`user` es quien hizo la acción** (`actor`), no quien la sufrió. En una acción de administrador sobre otro usuario, el objetivo está en `raw.target`.
- **Solo token SSWS.** Una aplicación OAuth con alcance `okta.logs.read` no está soportada.
- **Sin indicador de retraso de los datos.** La posición de la recolección es un enlace opaco, sin hora. En **Salud del pipeline**, este stream muestra solo la última recolección y el "Backlog".
- **La recolección histórica (backfill) no respeta el período solicitado.** El colector empieza desde la ventana predeterminada (última hora).
