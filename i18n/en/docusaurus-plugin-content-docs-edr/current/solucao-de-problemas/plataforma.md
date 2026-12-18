---
title: Platform
sidebar_position: 2
description: "SEGARK EDR platform troubleshooting: service health, logs, and common causes such as nginx restarting, the 409 license_required error, and the 503 error."
---

# Troubleshooting: platform

## Service health {#saúde-dos-serviços}

```bash
docker compose ps
curl -sk https://127.0.0.1:9443/api/health/ready     # API
```

| Check | What it indicates |
|---|---|
| `/health/ready` (gateway, inside the Docker network) | PostgreSQL is reachable. Agents can register and receive actions |
| `/health/ready/datalake` (gateway, inside the Docker network) | ClickHouse is reachable. Telemetry is being written |
| `/api/health/ready` (API) | Console is working |

## Logs {#logs}

```bash
docker compose logs --tail 200 gateway
docker compose logs --tail 200 api
```

Logs are JSON, one line per event, with a request identifier. Passwords and tokens appear masked.

## Common problems {#problemas-comuns}

| Symptom | Likely cause | What to do |
|---|---|---|
| A service won't start and the log mentions a secret | Secret missing, too short, or an example value in `.env` | On a new installation, generate it with `gen-secrets` and restart. On a platform already in use, restore the `.env` value kept in the vault: changing the database password by hand prevents the services from connecting |
| `nginx` restarting endlessly, console and agents unresponsive | nginx can't read `pki/out/server.key` (permission `0600`) | Set `OPENEDR_NGINX_USER` to the `uid:gid` of the owner of `pki/out`, as in [installation step 3](instalacao/plataforma.md#certificado), and run `docker compose up -d nginx`. Check with `docker compose logs nginx` |
| Agents don't register, `409 license_required` error | No license imported, or the license is invalid or expired | Import the license in **Administration › License**. Agents already registered are not affected |
| **Deployment** shows "Not ready" and no agent version available | The license hasn't been imported yet, or the platform hasn't downloaded the versions yet | Import the license. Then, in **Deployment › Versions, links and advanced deployment options**, click **Sync now** on the **Automatic version import** card (or wait up to 1 hour). If no version appears, check the result on that card, the HTTPS egress to `dl.segark.com`, and `docker compose logs release-sync`. There is no download address to configure |
| Console down, agents working | Only the API is down | `docker compose logs api` and `docker compose up -d api` |
| Agents receive a 503 error | ClickHouse is down or out of disk | Agents keep their queue for up to 14 days: nothing is lost. Free up disk space and check `docker compose logs clickhouse` |
| Agents don't update | Egress to `dl.segark.com` blocked or license expired | Test the HTTPS egress and check **Administration › License** |
| Nobody can sign in after a restore | `OPENEDR_MFA_KEY` differs from the original | Restore the `.env` from the vault. Without the key, everyone re-enrolls MFA |

## Before contacting support {#antes-de-chamar-o-suporte}

Gather the output of `docker compose ps`, the last 200 log lines of the affected service and, if it is an agent, the `sensor-diagnose` package. Write to support@segark.com.
