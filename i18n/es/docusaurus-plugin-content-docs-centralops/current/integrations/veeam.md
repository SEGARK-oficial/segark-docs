---
sidebar_position: 11
title: Veeam Backup & Replication
description: Recolecta las sesiones de job de Veeam Backup & Replication (respaldo, réplica y restore) mediante la REST API de VBR, cada 5 minutos, para que el SOC vea las fallas.
---

# Veeam Backup & Replication

Conecta un servidor Veeam Backup & Replication (VBR) a CentralOps para recolectar las **sesiones de job**: cada ejecución de respaldo, réplica o restore, con resultado y mensaje. El respaldo es la última línea de defensa contra el ransomware. Una sesión que falla, un job que deja de ejecutarse o un restore fuera de hora son señales que el SOC necesita ver, y que normalmente quedan solo en la consola de VBR.

## Cuándo usarla {#quando-usar}

- **Ver respaldos fallando.** Sesiones con resultado `Failed` o `Warning`.
- **Detectar un restore inesperado.** Sesiones de restore fuera de una ventana de cambio.
- **Correlacionar con un incidente.** Un respaldo que falla en el mismo servidor en el que el EDR reportó cifrado de archivos.

## Cómo funciona {#como-funciona}

| Ítem | Valor |
|---|---|
| Stream | `sessions` (tipo de evento `veeam.session`) |
| Endpoint | `GET <URL del VBR>/api/v1/sessions` con `createdAfterFilter`, `orderColumn=CreationTime`, `orderAsc=true`, `skip` y `limit=200` |
| Autenticación | `POST <URL del VBR>/api/oauth2/token` con `grant_type=password` (usuario y contraseña). Un token por ciclo |
| Header obligatorio | `x-api-version` en toda llamada (campo *Versión de la API*) |
| Frecuencia | cada 5 minutos |
| Posición de la recolección | el mayor `creationTime` leído, retrocedido 2 segundos, más el `skip` cuando el ciclo se detiene a la mitad |
| Duplicados | descartados por el `id` de la sesión. CentralOps también recuerda las sesiones de los 2 segundos de solapamiento y no las reenvía |
| Primera recolección | sesiones creadas en la última hora |
| Tope por ciclo | 50 páginas (10.000 sesiones). El ciclo siguiente continúa en la misma ventana, en el siguiente `skip` |

Si VBR borra sesiones antiguas (retención) entre dos ciclos y el `skip` guardado supera el total, la recolección reinicia la ventana desde el principio en lugar de saltarse sesiones.

:::warning[Cada sesión se recolecta una vez, en el estado en que estaba]

El filtro es por la hora de **creación** de la sesión. Una sesión se recolecta en el primer ciclo después de crearse y no vuelve cuando termina. Como la recolección se ejecuta cada 5 minutos, un respaldo que tarda 40 minutos llega como `state: Working` y `result: None`, y su falla, minutos después, no se recolecta. Las sesiones cortas y las de la primera carga llegan ya terminadas, con el resultado final.

:::

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En VBR:** asignar un rol a un usuario exige un *Veeam Backup Administrator*.

## Requisitos previos {#pré-requisitos}

- **REST API de VBR accesible** desde los workers de CentralOps, por defecto en el puerto **9419** (`https://<servidor>:9419`).
- La **versión de VBR**, para elegir el `x-api-version`.
- Acceso de **administrador en CentralOps**.

## Paso 1: Crear el usuario de lectura en VBR {#passo-1-criar-o-usuário-de-leitura-no-vbr}

1. Crea una cuenta para CentralOps, local en el servidor VBR o de dominio.
2. En la consola de VBR, ve a **menú principal → Users and Roles → Add** y asigna a la cuenta el rol **Veeam Backup Viewer**. Es un rol de solo lectura, y la REST API habilita para él el listado de sesiones.
3. Si el MFA está activado en VBR, marca la cuenta como **cuenta de servicio**. CentralOps se autentica solo con usuario y contraseña.

## Paso 2: Elegir la versión de la API {#passo-2-escolher-a-versão-da-api}

VBR exige el header `x-api-version` en toda llamada. Elige la revisión que acepta tu versión:

| Versión de VBR | Valores del campo *Versión de la API* |
|---|---|
| 12.x | `1.1-rev0`, `1.1-rev1`, `1.1-rev2`, `1.2-rev0`, `1.2-rev1` |
| 13.x | `1.3-rev1` (y las anteriores) |

Si lo dejas vacío, se usa `1.2-rev0` (VBR 12.2 o más reciente). Los servidores nuevos aceptan revisiones antiguas; lo contrario no.

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Veeam Backup & Replication**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | URL del servidor VBR | Host y puerto de la REST API (p. ej.: `https://vbr.example.com:9419`). |
   | Usuario | La cuenta del Paso 1. Cuenta de dominio: `DOMINIO\usuario`. |
   | Contraseña | La contraseña de la cuenta. Se guarda cifrada. |
   | Versión de la API (x-api-version) | La revisión del Paso 2. Vacío = `1.2-rev0`. |
   | Verificar SSL | Desactívalo solo si VBR usa el certificado autofirmado que viene de fábrica. |

3. Haz clic en **probar la conexión**. La prueba pide un token y lista una sesión. Respuestas:
   - `Conexão OK — token válido e sessões acessíveis.`
   - `Falha na autenticação (HTTP 400/401/403). Verifique usuário/senha.`
   - `Falha na autenticação (HTTP <outro>). Verifique a URL e o x-api-version (...)`
   - `Autenticou, mas /api/v1/sessions falhou (HTTP ...). Verifique o x-api-version (...) e as permissões do usuário.`
   - `Não foi possível conectar: ...`: red, puerto o certificado.
4. Guarda. La recolección empieza en el próximo ciclo (hasta 5 minutos).

## Qué se recolecta {#o-que-é-coletado}

Cada sesión se convierte en un evento normalizado en OCSF 1.8, clase **Scheduled Job Activity (1006)**, actividad **Start (6)**, con el original en `raw`.

| Campo OCSF | Origen |
|---|---|
| `time` | `endTime`; sin él (sesión en curso), `creationTime` |
| `start_time` / `end_time` | `creationTime` / `endTime` |
| `job.name` | `name`; sin él, `jobId` |
| `job.desc`, `metadata.event_code` | `sessionType` (p. ej.: `BackupJob`) |
| `job.run_state` / `job.run_state_id` | `state`: `Pending`/`Idle` → 1, `Starting`/`Resuming`/`Queued` → 2, `Working`/`InProgress` → 3, `Stopping`/`Stopped` → 4, otro → 99 |
| `severity_id` / `severity` | `result.result`: `Success`/`None` → 1 Informational, `Warning` → 3 Medium, `Failed` → 4 High |
| `status_id` / `status` | `result.result`: `Success` → 1, `Failed` → 2, `Warning` → 99, `None` → 0 |
| `message`, `status_detail` | `result.message` |
| `metadata.correlation_uid` | `jobId`; sin él, `parentSessionId` |
| `metadata.uid` | `id` |
| `unmapped.*` | `jobId`, `sessionType`, `progressPercent`, `usn`, `resourceId`, `resourceReference` |
| `observables` | `id` de la sesión y `jobId` |

### Ejemplo {#exemplo}

Sesión en bruto (datos sintéticos), tal como llega cuando ya había terminado en el momento de la recolección:

```json
{
  "id": "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f",
  "name": "Backup Job - Servidores de arquivos",
  "jobId": "a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d",
  "sessionType": "BackupJob",
  "creationTime": "2026-10-20T02:00:03.517+00:00",
  "endTime": "2026-10-20T02:41:55.204+00:00",
  "state": "Stopped",
  "progressPercent": 100,
  "result": {
    "result": "Failed",
    "message": "Processing SRV-FILE01 Error: The network path was not found.",
    "isCanceled": false
  },
  "resourceId": "b9c8d7e6-f5a4-4b3c-2d1e-0f9a8b7c6d5e",
  "resourceReference": "/api/v1/jobs/a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d",
  "parentSessionId": null,
  "usn": 104233
}
```

Evento normalizado:

```json
{
  "normalized": {
    "class_uid": 1006,
    "class_name": "Scheduled Job Activity",
    "category_uid": 1,
    "category_name": "System Activity",
    "activity_id": 6,
    "activity_name": "Start",
    "type_uid": 100606,
    "time": 1792464115204,
    "start_time": 1792461603517,
    "end_time": 1792464115204,
    "metadata": {
      "original_time": "2026-10-20T02:00:03.517+00:00",
      "version": "1.8.0",
      "product": {
        "name": "Veeam Backup & Replication",
        "vendor_name": "Veeam"
      },
      "uid": "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f",
      "event_code": "BackupJob",
      "correlation_uid": "a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d"
    },
    "severity_id": 4,
    "severity": "High",
    "status_id": 2,
    "status": "Failed",
    "status_detail": "Processing SRV-FILE01 Error: The network path was not found.",
    "message": "Processing SRV-FILE01 Error: The network path was not found.",
    "job": {
      "name": "Backup Job - Servidores de arquivos",
      "desc": "BackupJob",
      "last_run_time": 1792461603517,
      "run_state_id": 4,
      "run_state": "Stopped"
    },
    "device": {
      "type_id": 1,
      "type": "Server"
    },
    "unmapped": {
      "job_id": "a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d",
      "session_type": "BackupJob",
      "progress_percent": 100,
      "usn": 104233,
      "resource_id": "b9c8d7e6-f5a4-4b3c-2d1e-0f9a8b7c6d5e",
      "resource_reference": "/api/v1/jobs/a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d"
    },
    "observables": [
      {
        "name": "session_uid",
        "type": "Resource UID",
        "type_id": 10,
        "value": "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f"
      },
      {
        "name": "job_uid",
        "type": "Resource UID",
        "type_id": 10,
        "value": "a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d"
      }
    ]
  }
}
```

## Solución de problemas {#solução-de-problemas}

**`Não foi possível conectar` con error de certificado.** VBR usa el certificado autofirmado de fábrica. Instala un certificado de confianza en VBR o desactiva *Verificar SSL*.

**`Não foi possível conectar` con timeout.** El puerto 9419 no es accesible desde CentralOps (firewall de Windows en el servidor VBR o de la red).

**`Falha na autenticação (HTTP 400)`.** Usuario o contraseña incorrectos. Para una cuenta de dominio, usa `DOMINIO\usuario`. Una cuenta con MFA también se rechaza (Paso 1, ítem 3).

**`Autenticou, mas /api/v1/sessions falhou`.** El `x-api-version` es más nuevo de lo que VBR acepta, o la cuenta no tiene rol en VBR. Prueba una revisión anterior.

**Los respaldos con falla no aparecen como `Failed`.** Es la limitación descrita en el aviso de [Cómo funciona](#como-funciona): la sesión se recolectó mientras se ejecutaba.

## Limitaciones conocidas {#limitações-conhecidas}

- **Sesión recolectada una vez, en el estado de la hora de la recolección.** El resultado final de las sesiones largas no llega.
- **Actividad `Start` en todas las sesiones**, incluso las ya terminadas. Usa `job.run_state` y `status` para saber en qué punto estaba la sesión.
- **Un servidor VBR por integración.** Para varios servidores, crea una integración para cada uno.
- **La recolección histórica (backfill) no respeta el período solicitado.** El colector empieza desde la ventana predeterminada (última hora).
