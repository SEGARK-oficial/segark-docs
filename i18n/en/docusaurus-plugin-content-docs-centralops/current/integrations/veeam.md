---
sidebar_position: 11
title: Veeam Backup & Replication
description: Collect Veeam Backup & Replication job sessions (backup, replica, and restore) through the VBR REST API, every 5 minutes, so the SOC can see failures.
---

# Veeam Backup & Replication

Connect a Veeam Backup & Replication (VBR) server to CentralOps to collect **job sessions**: each backup, replica, or restore run, with result and message. Backup is the last line of defense against ransomware. A session that fails, a job that stops running, or a restore at an odd hour are signals the SOC needs to see, and that normally stay only in the VBR console.

## When to use {#quando-usar}

- **See failing backups.** Sessions with a `Failed` or `Warning` result.
- **Notice an unexpected restore.** Restore sessions outside a change window.
- **Correlate with an incident.** A backup failing on the same server where the EDR flagged file encryption.

## How it works {#como-funciona}

| Item | Value |
|---|---|
| Stream | `sessions` (event type `veeam.session`) |
| Endpoint | `GET <URL do VBR>/api/v1/sessions` with `createdAfterFilter`, `orderColumn=CreationTime`, `orderAsc=true`, `skip`, and `limit=200` |
| Authentication | `POST <URL do VBR>/api/oauth2/token` with `grant_type=password` (user and password). One token per cycle |
| Required header | `x-api-version` on every call (the *API version* field) |
| Frequency | every 5 minutes |
| Collection position | the highest `creationTime` read, moved back 2 seconds, plus the `skip` when the cycle stops midway |
| Duplicates | discarded by the session `id`. CentralOps also remembers the sessions from the 2-second overlap and does not resend them |
| First collection | sessions created in the last hour |
| Per-cycle cap | 50 pages (10,000 sessions). The next cycle continues from the same window, at the next `skip` |

If VBR deletes old sessions (retention) between two cycles and the stored `skip` goes beyond the total, collection restarts the window from the beginning instead of skipping sessions.

:::warning[Each session is collected once, in the state it was in]

The filter is by the session's **creation** time. A session is collected in the first cycle after it is created and does not come back when it ends. Since collection runs every 5 minutes, a backup that takes 40 minutes arrives as `state: Working` and `result: None`, and its failure, minutes later, is not collected. Short sessions and those from the first load arrive already finished, with the final result.

:::

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In VBR:** assigning a role to a user requires a *Veeam Backup Administrator*.

## Prerequisites {#pré-requisitos}

- **VBR REST API reachable** from the CentralOps workers, by default on port **9419** (`https://<servidor>:9419`).
- The **VBR version**, to choose the `x-api-version`.
- **Administrator** access in CentralOps.

## Step 1: Create the read-only user in VBR {#passo-1-criar-o-usuário-de-leitura-no-vbr}

1. Create an account for CentralOps, local on the VBR server or a domain account.
2. In the VBR console, go to **main menu → Users and Roles → Add** and give the account the **Veeam Backup Viewer** role. It is a read-only role, and the REST API allows session listing for it.
3. If MFA is on in VBR, mark the account as a **service account**. CentralOps authenticates with user and password only.

## Step 2: Choose the API version {#passo-2-escolher-a-versão-da-api}

VBR requires the `x-api-version` header on every call. Choose the revision your version accepts:

| VBR version | *API version* field values |
|---|---|
| 12.x | `1.1-rev0`, `1.1-rev1`, `1.1-rev2`, `1.2-rev0`, `1.2-rev1` |
| 13.x | `1.3-rev1` (and the earlier ones) |

Leaving it empty uses `1.2-rev0` (VBR 12.2 or newer). Newer servers accept older revisions; the reverse is not true.

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Veeam Backup & Replication** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | VBR server URL | Host and port of the REST API (e.g., `https://vbr.example.com:9419`). |
   | User | The account from Step 1. Domain account: `DOMINIO\usuario`. |
   | Password | The account's password. It is stored encrypted. |
   | API version (x-api-version) | The revision from Step 2. Empty = `1.2-rev0`. |
   | Verify SSL | Turn off only if VBR uses the self-signed certificate that ships by default. |

3. Click **test connection**. The test requests a token and lists one session. Responses:
   - `Conexão OK — token válido e sessões acessíveis.`
   - `Falha na autenticação (HTTP 400/401/403). Verifique usuário/senha.`
   - `Falha na autenticação (HTTP <outro>). Verifique a URL e o x-api-version (...)`
   - `Autenticou, mas /api/v1/sessions falhou (HTTP ...). Verifique o x-api-version (...) e as permissões do usuário.`
   - `Não foi possível conectar: ...`: network, port, or certificate.
4. Save. Collection starts in the next cycle (up to 5 minutes).

## What is collected {#o-que-é-coletado}

Each session becomes an event normalized in OCSF 1.8, class **Scheduled Job Activity (1006)**, activity **Start (6)**, with the original in `raw`.

| OCSF field | Source |
|---|---|
| `time` | `endTime`; without it (session in progress), `creationTime` |
| `start_time` / `end_time` | `creationTime` / `endTime` |
| `job.name` | `name`; without it, `jobId` |
| `job.desc`, `metadata.event_code` | `sessionType` (e.g., `BackupJob`) |
| `job.run_state` / `job.run_state_id` | `state`: `Pending`/`Idle` → 1, `Starting`/`Resuming`/`Queued` → 2, `Working`/`InProgress` → 3, `Stopping`/`Stopped` → 4, other → 99 |
| `severity_id` / `severity` | `result.result`: `Success`/`None` → 1 Informational, `Warning` → 3 Medium, `Failed` → 4 High |
| `status_id` / `status` | `result.result`: `Success` → 1, `Failed` → 2, `Warning` → 99, `None` → 0 |
| `message`, `status_detail` | `result.message` |
| `metadata.correlation_uid` | `jobId`; without it, `parentSessionId` |
| `metadata.uid` | `id` |
| `unmapped.*` | `jobId`, `sessionType`, `progressPercent`, `usn`, `resourceId`, `resourceReference` |
| `observables` | the session `id` and `jobId` |

### Example {#exemplo}

Raw session (synthetic data), as it arrives when it had already finished at collection time:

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

Normalized event:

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

## Troubleshooting {#solução-de-problemas}

**`Não foi possível conectar` with a certificate error.** VBR is using the self-signed certificate that ships by default. Install a trusted certificate in VBR or turn off *Verify SSL*.

**`Não foi possível conectar` with a timeout.** Port 9419 is not reachable from CentralOps (Windows firewall on the VBR server or the network firewall).

**`Falha na autenticação (HTTP 400)`.** Wrong user or password. For a domain account, use `DOMINIO\usuario`. An account with MFA is also refused (Step 1, item 3).

**`Autenticou, mas /api/v1/sessions falhou`.** The `x-api-version` is newer than VBR accepts, or the account has no role in VBR. Try an earlier revision.

**Failed backups do not show up as `Failed`.** This is the limitation described in the warning in [How it works](#como-funciona): the session was collected while it was running.

## Known limitations {#limitações-conhecidas}

- **Session collected once, in the state at collection time.** The final result of long sessions does not arrive.
- **`Start` activity on all sessions**, including those already finished. Use `job.run_state` and `status` to know at which point the session was.
- **One VBR server per integration.** For several servers, create one integration for each.
- **Historical re-collection (backfill) does not respect the requested period.** The collector starts from the default window (last hour).
