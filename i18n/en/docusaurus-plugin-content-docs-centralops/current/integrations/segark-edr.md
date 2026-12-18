---
sidebar_position: 4
title: SEGARK EDR
description: Collect detections and endpoint telemetry from SEGARK EDR through the SIEM collection API, with a revocable service account, and normalize everything to OCSF 1.8.
---

# SEGARK EDR

Connect the SEGARK EDR platform to CentralOps to collect **detections** (with the process, the file, the MITRE ATT&CK technique, the verdict and the ML fields) and, if you want, **endpoint telemetry**: executed processes, file activity, network connections and DNS queries.

The source is the platform's own **SIEM collection API** (`/api/integrations/v1`), read-only, authenticated by a **service account** that the administrator creates and revokes in the console. The account sees only its own organization, only the scopes and feeds granted and, optionally, only from CentralOps' IP. Every read is recorded in the platform's audit trail.

## How it works {#como-funciona}

```
Console SEGARK EDR ──► GET /api/integrations/v1/alerts  ──(Bearer, polling 1 min)──► stream alerts
                   └─► GET /api/integrations/v1/events?feed=<feed> ─────────────────► stream <feed>
```

| Stream | Account scope | OCSF 1.8 |
|---|---|---|
| `alerts` | `alerts:read` | Detection Finding (2004) |
| `process_events` | `events:read` + feed `process_events` | Process Activity (1007) |
| `file_events` | `events:read` + feed `file_events` | File System Activity (1001) |
| `network_connections` | `events:read` + feed `network_connections` | Network Activity (4001) |
| `dns_events` | `events:read` + feed `dns_events` | DNS Activity (4003) |

- **UTC windows.** The API receives `from` (inclusive) and `to` (exclusive) and returns pages with `next_cursor`. CentralOps reads each window until `next_cursor: null` and only then moves forward. The window ends **60 seconds before now**, so it does not miss a row that was still being written.
- **Detections.** The API returns the **current state** of each detection, by `updated_at`. When a detection changes (status, case, new occurrence) it comes back with a new `updated_at` and goes through the pipeline again: it is an update, with the same `finding_info.uid`. Each window restarts **2 minutes before** the end of the previous one, as the platform recommends; whatever already went out in that overlap is skipped by the `id:updated_at` key.
- **Telemetry.** Ordered by receipt (`received_at`), in windows of up to 1 hour, with no overlap.
- **First collection.** The last 24 hours of detections and the last hour of telemetry.
- **Cap per cycle.** Up to 20 pages per stream and cycle (4,000 detections or 10,000 events). If a backlog remains, the cursor keeps the next page and **Pipeline Health** shows the stream as *backlog*.
- **Throttling.** On HTTP 429 or 503, CentralOps waits for the `Retry-After` within the cycle when it is short (up to 30 s, 3 attempts). Beyond that, the cycle ends at the last page read and resumes later; nothing that was read is discarded.

## Prerequisites {#pré-requisitos}

- A SEGARK EDR platform with the SIEM collection API (`/api/integrations/v1`). The `detection` block (process, file, verdict, ML) and the events' `device_os` come in platform versions that already export them; in earlier versions, collection works with the fields in the list and the mapping simply does not fill in what did not arrive.
- An **administrator** user in the console, to create the service account.
- HTTPS egress from CentralOps to the console URL. The console must be accessed over **HTTPS**: CentralOps rejects `http://` so as not to send the token in the clear.

## Step 1: Create the service account in the console {#passo-1-criar-a-conta-de-serviço-no-console}

1. In the SEGARK EDR console, open **Administration → Integrations** and create a service account, for example `centralops`.
2. Choose the scopes:
   - **`alerts:read`** for detections.
   - **`events:read`** only if you will collect telemetry. In that case, enter the **feed list** with the exact name that appears in *Historical events*: `process_events`, `file_events`, `network_connections`, `dns_events`. Grant only the ones you will collect.
3. Optional, recommended: restrict the **IP/CIDR allowlist** to CentralOps' egress IP (e.g.: `192.0.2.10/32`).
4. Set the **validity** (1 to 365 days). Note the date: before it expires, create a new account, swap the token in CentralOps and only then revoke the old one.
5. Copy the **token** (it starts with `oedrsvc_`). It is shown **only once**; the platform stores only the hash.

## Step 2: Create the integration in CentralOps {#passo-2-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect → Integrations** and add a **SEGARK EDR** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Console URL | The console address, **without a path**: `https://edr.example.com` (with the port, if it is not 443). |
   | Service account token | The token from Step 1. It is kept in CentralOps' secrets store, encrypted, and never appears in a log, error or connection test. |
   | Collected streams (optional) | Comma-separated: `alerts`, `process_events`, `file_events`, `network_connections`, `dns_events`. Empty = `alerts` only. |
   | Verify SSL | Leave it on. Turn it off only if the console uses its own certificate that CentralOps does not trust. |

3. Click **test the connection**. The test reads a 1-item page, from the last 5 minutes, from **each** enabled stream, and passes only if all of them respond. A stream without the scope or without the feed in the allowlist shows up with the reason the platform returned.
4. Save. Each enabled stream runs every minute; disabled ones make no calls.

## What is collected {#o-que-é-coletado}

### Detections → Detection Finding (2004) {#detecções--detection-finding-2004}

| API field | OCSF |
|---|---|
| `id` | `finding_info.uid` and `metadata.uid` |
| `title` | `finding_info.title` and `message` |
| `severity` (`critical`…`informational`, `unknown`) | `severity_id` 5…1, 0 |
| `status` | `status_id`: `new` 1, `in_progress` 2, `resolved` 4, `false_positive` 99 (*Other*, with `status` = `False Positive`) |
| `status`, `first_seen`, `last_seen` | `activity_id`: closed → Close (3); new with no repeat (`first_seen` = `last_seen`) → Create (1); the rest → Update (2) |
| `updated_at` | `time` and `finding_info.modified_time` |
| `created_at` (or `first_seen`), `first_seen`, `last_seen` | `finding_info.created_time`, `first_seen_time`, `last_seen_time`; `start_time`, `end_time` |
| `mitre` (`T1059.004`, `TA0011`…) | `finding_info.attacks[]`: `technique.uid` + `sub_technique.uid`, or `tactic.uid`. ID only: the name is not invented |
| `source`, `detection.threat.type`, `category` | `finding_info.types` |
| `detection.threat.rule_id` or `policy_id` | `finding_info.analytic.uid` (`name` = `policy_id`; `type_id` 4 *Learning* for ML, 1 *Rule* for rules) |
| `device_id`, `hostname`, `device_os` | `device.uid`, `device.hostname`/`name`, `device.os` (Linux 200, Windows 100) |
| `detection.process` (`pid`, `guid`, `cmdline`, `path`, `sha256`, `user`, `uid`) | `evidences[].process` (`pid`, `uid` = process_guid, `cmd_line`, `file.path`, `file.hashes` SHA-256, `user`) |
| `detection.parent` (`pid`, `guid`, `cmdline`, `path`) | `evidences[].process.parent_process` (`uid` = parent_guid) |
| `detection.file` (`path`, `sha256`) | `evidences[].file` |
| `resolution` | `status_detail` |
| `policy_id` | `metadata.event_code` |
| `detection.ml.*`, `detection.threat.*`, `case_id`, `category`, `group_key`, `external_id`, `event_id`, `closed_at` | `unmapped.segark_edr.*` (`ml_score`, `ml_band`, `ml_model`, `ml_mode`, `ml_extractor`, `engine_verdict`, `threat_source`, `threat_type`, `threat_name`, `rule_id`, `reputation_score`, `blocked`, `detect_only`…), only when they exist |

In OCSF 1.8, the Detection Finding carries the process and the file in `evidences`. The `process_guid` is the same one as in telemetry (`process.uid` in Process Activity): in the SIEM, the detection joins with the process tree through this field.

### Telemetry {#telemetria}

| Feed | Class | Activity | Main fields |
|---|---|---|---|
| `process_events` | Process Activity (1007) | `execve` (Linux) and `start` (Windows) → Launch; `exit` → Terminate; image load → Other | `process.pid`, `uid` (process_guid), `cmd_line`, `file.path`, `user`; `parent_process` and `actor.process` (pid and parent_guid) |
| `file_events` | File System Activity (1001) | `create` Create, `modify` Update, `delete` Delete, `rename` Rename, `setattr` Set Attributes, `open`/`append` Open, `link` Other | `file.path`, `file_result.path` (rename/link destination), `actor.process` |
| `network_connections` | Network Activity (4001) | Traffic (the row summarizes identical connections with bytes summed) | `connection_info` (direction, protocol), `src_endpoint`/`dst_endpoint` by direction, `traffic.bytes_in/out`, `tls.sni` |
| `dns_events` | DNS Activity (4003) | Query | `query.hostname`, `query.type`, `dst_endpoint.ip` (resolver) |

In all of them: `time` = `observed_at` (when the agent saw it), `metadata.logged_time` = `received_at` (when the platform recorded it), `metadata.uid` = `event_id`, `count` = identical events merged by the agent, `severity_id` 1 (*Informational*). `uid` 4294967295 (unknown on the agent) is not exported.

Other platform feeds (accounts, security policies, containers, syslog, FIM) have no mapping in this version and cannot be turned on.

## Integration security {#segurança-da-integração}

- **Token only in the header** `Authorization: Bearer`, never in the URL, log, error message or connection test result.
- **HTTPS only, no redirect.** The URL goes through CentralOps' URL policy (no path, no embedded credential, host allowlist when configured) and redirects are rejected.
- **Read-only.** The service account does not open a console session nor access cases, evidence, users or remote actions.
- **Explicit time zone.** Every API timestamp comes in UTC with `Z`. If the field that positions the cursor arrives without a time zone, collection stops with an error that names the field, instead of assuming UTC.

## Troubleshooting {#solução-de-problemas}

| Message | What to do |
|---|---|
| `token inválido, expirado ou revogado` | The account expired or was revoked. Create another in the console and swap the token. |
| `acesso negado (service account scope denied)` | The stream's scope is missing: `alerts:read` for `alerts`, `events:read` for telemetry. |
| `acesso negado (feed is outside the service account allowlist)` | The stream's feed is not in the service account's feed list. |
| `acesso negado (service account source network denied)` | CentralOps' egress IP is not in the account's allowlist. |
| `API de integração não encontrada` | Enter the console URL without `/api` and check that the platform version has the collection API. |
| `use https://` | The console must be accessed over HTTPS. |
| `fluxo desconhecido` | Use only the names in the table above, comma-separated. |
| Stream in *backlog* in Pipeline Health | More than 20 pages per minute: CentralOps is catching up. If it persists, collect fewer feeds or reduce what the agent exports. |
