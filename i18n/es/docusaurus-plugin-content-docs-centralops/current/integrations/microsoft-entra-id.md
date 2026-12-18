---
sidebar_position: 8
title: Microsoft Entra ID
description: Recolecta los logs de sign-in y la auditoría de directorio de Microsoft Entra ID (Azure AD) por Microsoft Graph, con el permiso AuditLog.Read.All.
---

# Microsoft Entra ID

Conecta Microsoft Entra ID (antes Azure AD) a CentralOps para recolectar dos flujos de identidad por Microsoft Graph: los **logs de sign-in** (quién entró, desde dónde, en qué aplicación, si falló) y la **auditoría de directorio** (quién creó un usuario, cambió un rol, modificó una aplicación).

Esta integración recolecta logs de identidad. Para usar Entra ID como inicio de sesión en el propio CentralOps, mira [SSO con Entra ID](../administration/sso-entra.md).

## Cuándo usarla {#quando-usar}

- **Detectar un ataque a contraseñas.** Ráfaga de fallas de inicio de sesión para muchos usuarios desde la misma IP, o para un usuario desde muchas IPs.
- **Vigilar roles privilegiados.** `Add member to role` para *Global Administrator*, creación de credencial en una aplicación.
- **Correlacionar identidad con endpoint.** Unir el inicio de sesión de un usuario con las alertas de Defender o de Sophos del mismo dispositivo.

## Cómo funciona {#como-funciona}

| Stream | Endpoint (Graph v1.0) | Tipo de evento | Posición de la recolección | Clase OCSF |
|---|---|---|---|---|
| `signins` | `GET /auditLogs/signIns` | `entra_id.signin` | `createdDateTime` | Authentication (3002) |
| `audit` | `GET /auditLogs/directoryAudits` | `entra_id.audit` | `activityDateTime` | Account Change (3001) |

- **Frecuencia:** cada 5 minutos por stream, en la cola de prioridad.
- **Consulta:** `$filter=<campo> ge <posición>` con `$top=1000`, siguiendo el `@odata.nextLink` hasta el final.
- **Duplicados:** el filtro `ge` devuelve de nuevo los eventos del instante de inicio de la ventana. CentralOps recuerda los `id` de ese instante y los omite; la deduplicación por `id` cubre el resto.
- **Primera recolección:** la última hora.
- **Tope por ciclo:** 25 páginas (25.000 eventos) por stream. Al llegar al tope, el ciclo graba el `@odata.nextLink` y el siguiente continúa desde ahí. Si Graph rechaza un enlace guardado (enlace vencido), la recolección vuelve al filtro por hora sin perder la posición.
- **Throttling:** HTTP 429 respeta el `Retry-After` de Graph.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En Entra ID:** registrar la aplicación exige *Application Developer* o superior. Dar el consentimiento de administrador exige *Privileged Role Administrator* o *Global Administrator*.

## Requisitos previos {#pré-requisitos}

- **Licencia Microsoft Entra ID P1 o P2** en el tenant para el stream `signins`. Sin ella, Graph rechaza la lectura de los logs de sign-in. La auditoría de directorio no depende de esa licencia.
- Acceso de **administrador en CentralOps**.

## Paso 1: Registrar la aplicación {#passo-1-registrar-a-aplicação}

Si ya tienes la aplicación de la [integración Microsoft Defender](./microsoft-defender.md), puedes reutilizarla: agrega el permiso del Paso 2 y usa el mismo Client ID y secreto.

1. En el [portal de Entra](https://entra.microsoft.com), ve a **Identidad → Aplicaciones → Registros de aplicaciones → Nuevo registro**.
2. Nombre: por ejemplo `CentralOps Entra ID`. Tipos de cuenta: **solo este directorio organizativo**. Haz clic en **Registrar**.
3. Anota el **ID de aplicación (cliente)** y el **ID de directorio (inquilino)**.
4. En **Certificados y secretos → Secretos de cliente → Nuevo secreto de cliente**, crea un secreto y copia el **Valor** al instante (no vuelve a aparecer). Anota la fecha de vencimiento.

## Paso 2: Dar el permiso AuditLog.Read.All {#passo-2-dar-a-permissão-auditlogreadall}

1. En la aplicación, abre **Permisos de API → Agregar un permiso → Microsoft Graph → Permisos de aplicación** (no delegados).
2. Selecciona **`AuditLog.Read.All`**. Cubre los dos streams y es el menor permiso que Graph acepta para ellos.
3. Haz clic en **Conceder consentimiento de administrador para &lt;su organización&gt;** y confirma. El estado debe quedar en verde.

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Microsoft Entra ID**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Tenant ID | El ID de directorio (inquilino). |
   | Client ID | El ID de aplicación (cliente). |
   | Client Secret | El Valor del secreto. Queda guardado cifrado. |

3. Haz clic en **probar la conexión**. La prueba pide un token a Entra (`client_credentials`, scope `https://graph.microsoft.com/.default`).

   :::note[La prueba valida el secreto, no el permiso]

   El token se emite incluso sin `AuditLog.Read.All` o sin consentimiento. Un permiso faltante solo aparece en el primer ciclo de recolección, como error 403. Verifica el Paso 4.

   :::

4. Guarda. La recolección empieza en el próximo ciclo (hasta 5 minutos).

## Paso 4: Verificar la primera recolección {#passo-4-conferir-a-primeira-coleta}

En **Recolecta -> Recolectores**, los streams `signins` y `audit` deben mostrar eventos. Un stream en error con 403 indica un permiso sin consentimiento o, solo en `signins`, falta de licencia P1/P2.

## Qué se recolecta {#o-que-é-coletado}

### Sign-ins (`signins`) {#sign-ins-signins}

Clase **Authentication (3002)**, actividad **Logon (1)**.

| Campo OCSF | Origen |
|---|---|
| `time` | `createdDateTime` |
| `user.name` / `user.uid` / `user.full_name` | `userPrincipalName` / `userId` / `userDisplayName` |
| `src_endpoint.ip` | `ipAddress` |
| `device.os.name` | `deviceDetail.operatingSystem` |
| `message` | `appDisplayName` (la aplicación a la que se accedió) |
| `status` | `status.failureReason` (texto de Microsoft) |
| `metadata.uid` | `id` |
| `severity_id` | `1` en todos los eventos |

El éxito o la falla del inicio de sesión no se traduce a `status_id`. Usa `raw.status.errorCode`: `0` es éxito, cualquier otro valor es el código `AADSTS` de la falla (ej.: `50126`, contraseña inválida). Riesgo, acceso condicional, ubicación y aplicación cliente quedan en el `raw` (`riskLevelDuringSignIn`, `conditionalAccessStatus`, `location`, `clientAppUsed`).

#### Ejemplo {#exemplo}

Evento bruto (datos sintéticos):

```json
{
  "id": "5e3f9a1c-7b2d-4e8f-a6c0-1d2e3f4a5b6c",
  "createdDateTime": "2026-10-20T13:42:07Z",
  "userDisplayName": "Ana Souza",
  "userPrincipalName": "ana.souza@example.com",
  "userId": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
  "appId": "00000002-0000-0ff1-ce00-000000000000",
  "appDisplayName": "Office 365 Exchange Online",
  "ipAddress": "203.0.113.24",
  "clientAppUsed": "Browser",
  "isInteractive": true,
  "conditionalAccessStatus": "failure",
  "status": {
    "errorCode": 50126,
    "failureReason": "Error validating credentials due to invalid username or password.",
    "additionalDetails": null
  },
  "deviceDetail": {
    "deviceId": "",
    "operatingSystem": "Windows10",
    "browser": "Edge 130.0.0"
  },
  "location": {
    "city": "Sao Paulo",
    "state": "Sao Paulo",
    "countryOrRegion": "BR"
  }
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
    "time": 1792503727000,
    "severity_id": 1,
    "severity": "Informational",
    "status": "Error validating credentials due to invalid username or password.",
    "message": "Office 365 Exchange Online",
    "user": {
      "name": "ana.souza@example.com",
      "uid": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
      "full_name": "Ana Souza"
    },
    "src_endpoint": {
      "ip": "203.0.113.24"
    },
    "device": {
      "os": {
        "name": "Windows10"
      }
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Microsoft Entra ID",
        "vendor_name": "Microsoft"
      },
      "uid": "5e3f9a1c-7b2d-4e8f-a6c0-1d2e3f4a5b6c"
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
        "value": "203.0.113.24"
      }
    ]
  }
}
```

### Auditoría de directorio (`audit`) {#auditoria-de-diretório-audit}

Clase **Account Change (3001)**, actividad `0` en todos los eventos.

| Campo OCSF | Origen |
|---|---|
| `time` | `activityDateTime` |
| `message` | `activityDisplayName` (ej.: `Add member to role`) |
| `status` / `status_detail` | `result` / `resultReason` |
| `actor.user.name` / `actor.user.uid` | `initiatedBy.user.userPrincipalName` / `initiatedBy.user.id` |
| `src_endpoint.ip` | `initiatedBy.user.ipAddress` |
| `user.name` | el **primer** objetivo: `targetResources[0].userPrincipalName` o `displayName` |
| `metadata.log_name` | `category` (ej.: `RoleManagement`, `UserManagement`) |
| `metadata.uid` | `id` |

Lo que cambió (`targetResources[].modifiedProperties`) queda en el `raw`.

#### Ejemplo {#exemplo-1}

Evento bruto (datos sintéticos):

```json
{
  "id": "Directory_2b6c1e7a-9f3d-4a8b-b5c2-0d1e2f3a4b5c_ABCDE_12345678",
  "category": "RoleManagement",
  "correlationId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "result": "success",
  "resultReason": "",
  "activityDisplayName": "Add member to role",
  "activityDateTime": "2026-10-20T13:45:11Z",
  "loggedByService": "Core Directory",
  "operationType": "Assign",
  "initiatedBy": {
    "user": {
      "id": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f",
      "userPrincipalName": "ana.souza@example.com",
      "ipAddress": "203.0.113.24"
    },
    "app": null
  },
  "targetResources": [
    {
      "id": "4d3c2b1a-0f9e-8d7c-6b5a-4f3e2d1c0b9a",
      "displayName": null,
      "type": "User",
      "userPrincipalName": "bruno.lima@example.com",
      "modifiedProperties": [
        {
          "displayName": "Role.DisplayName",
          "oldValue": null,
          "newValue": "\"Global Administrator\""
        }
      ]
    }
  ]
}
```

Evento normalizado:

```json
{
  "normalized": {
    "class_uid": 3001,
    "class_name": "Account Change",
    "category_uid": 3,
    "category_name": "Identity & Access Management",
    "activity_id": 0,
    "type_uid": 300100,
    "time": 1792503911000,
    "severity_id": 1,
    "severity": "Informational",
    "status": "success",
    "status_detail": "",
    "message": "Add member to role",
    "actor": {
      "user": {
        "name": "ana.souza@example.com",
        "uid": "8c7d6e5f-4a3b-2c1d-0e9f-8a7b6c5d4e3f"
      }
    },
    "src_endpoint": {
      "ip": "203.0.113.24"
    },
    "user": {
      "name": "bruno.lima@example.com"
    },
    "metadata": {
      "version": "1.8.0",
      "product": {
        "name": "Microsoft Entra ID",
        "vendor_name": "Microsoft"
      },
      "uid": "Directory_2b6c1e7a-9f3d-4a8b-b5c2-0d1e2f3a4b5c_ABCDE_12345678",
      "log_name": "RoleManagement"
    },
    "observables": [
      {
        "name": "actor",
        "type": "User Name",
        "type_id": 4,
        "value": "ana.souza@example.com"
      },
      {
        "name": "src_ip",
        "type": "IP Address",
        "type_id": 2,
        "value": "203.0.113.24"
      }
    ]
  }
}
```

## Solución de problemas {#solução-de-problemas}

**La prueba falla con `AADSTS7000215` o `AADSTS7000222`.** El secreto es incorrecto o venció. Genera otro (Paso 1, ítem 4) y actualiza el campo *Client Secret*.

**La prueba pasa, pero los streams quedan en error 403.** Falta `AuditLog.Read.All` como permiso **de aplicación** o falta el consentimiento de administrador (Paso 2).

**Solo `signins` falla con 403, y `audit` funciona.** El tenant no tiene licencia P1/P2. La respuesta de Graph cita `Authentication_RequestFromNonPremiumTenantOrB2CTenant`.

**Faltan inicios de sesión que aparecen en el portal.** El endpoint v1.0 devuelve los sign-ins interactivos de usuario y los federados con éxito. Los sign-ins **no interactivos**, de **service principal** y de **identidad administrada**, que el portal muestra en pestañas separadas, no llegan por esta integración.

**"Backlog" en el stream `signins`.** El ciclo leyó 25.000 eventos y quedó cola, común en tenants grandes en la primera carga y en horas pico. Se drena en los ciclos siguientes.

## Limitaciones conocidas {#limitações-conhecidas}

- **Solo sign-ins interactivos** (mira Solución de problemas).
- **El éxito o la falla del inicio de sesión queda en texto** (`status`), sin `status_id`. Las reglas deben usar `raw.status.errorCode`.
- **La auditoría iniciada por una aplicación** (`initiatedBy.app`) llega sin `actor.user`; la aplicación queda en el `raw`.
- **Solo el primer objetivo** de una auditoría va a `user`. Los demás quedan en el `raw`.
- **La recolección histórica (backfill) no respeta el período pedido.** El recolector empieza desde la ventana predeterminada (última hora). La retención de los logs en el propio Entra también limita lo que existe para buscar.
