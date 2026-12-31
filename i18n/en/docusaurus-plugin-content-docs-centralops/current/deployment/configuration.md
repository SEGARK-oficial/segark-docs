---
sidebar_position: 3
title: Configuration (environment variables)
description: Reference for CentralOps environment variables — what is required, what has a safe default, and what to tune per environment.
---

# Configuration

CentralOps is configured through **environment variables**. In Docker Compose they come from
`compose/.env`; in Kubernetes, from a `Secret`/`ConfigMap`.

The repository ships two example files, with distinct roles:

| File | Role |
| --- | --- |
| `compose/.env.example` | **Quickstart** — what you copy and edit to bring the stack up. |
| `.env.example` (root) | **Full reference** — for lookup. Variables that do not appear in the compose file (rate limit, auth lockout, PII, Vault/KMS, session, trusted proxies) are documented only here. |

:::caution[The `.env` lives in `compose/`, not in the root]
Compose reads the `.env` from the compose file's directory. A `.env` created in the
repository root is **silently ignored** — the stack comes up using the defaults as if the
file did not exist. Always copy with `cp compose/.env.example compose/.env`.
:::

:::info[Required minimum]
To run in production you only need **`POSTGRES_PASSWORD`** and, ideally, an
**`APP_MASTER_KEY`** that you define yourself. Everything else has a safe default.
:::

## Essentials {#essenciais}

| Variable | Default | Description |
|---|---|---|
| `APP_MASTER_KEY` | *(generated and persisted in `/app/data/app_master_key`)* | Master encryption key for secrets (≥ 32 characters). **Set it yourself** in production and store it safely — losing it makes the secrets unreadable. |
| `APP_ENV` | `production` | `production` requires HTTPS/secure cookie; use `development` for local dev without TLS. |
| `APP_COMPANY_NAME` | `Sua Empresa` | Name shown in the interface. |
| `APP_COMPANY_PORTAL_NAME` | `Portal de Login` | Subtitle of the login screen. |

## Database (Postgres) {#banco-de-dados-postgres}

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_PASSWORD` | *(empty — **required**)* | Postgres password. Without a value, compose refuses to start. |
| `POSTGRES_USER` | `centralops` | Database user. |
| `POSTGRES_DB` | `centralops` | Database name. |
| `DATABASE_URL` | *(derived from the vars above)* | Override only to use an **external/managed Postgres** (RDS, Neon…) or to go back to SQLite in dev: `sqlite:////app/data/app.db`. |

Docker Compose brings up a **Postgres 16** with a named volume by default. In serious
production, prefer a managed Postgres and point `DATABASE_URL` at it.

## HTTPS and network (Nginx) {#https-e-rede-nginx}

| Variable | Default | Description |
|---|---|---|
| `ENABLE_HTTPS` | `0` | `1` enables Nginx with TLS. If no certificate is provided in `certs/`, a self-signed one is generated. |
| `NGINX_SERVER_NAME` | `_` | Value of `server_name` in Nginx (use your domain in production, e.g. `centralops.suaempresa.com`). |

## Session and security {#sessão-e-segurança}

| Variable | Default | Description |
|---|---|---|
| `SESSION_SECURE_COOKIE` | `true` | Use `true` when the main access is HTTPS (required with `APP_ENV=production`). |
| `DEBUG_REQUESTS` | `0` | `1` writes `debug_requests.log` with the calls to external APIs (diagnostics; turn it off in production). |

## Integration secrets {#segredos-das-integrações}

Each integration's credentials are encrypted at rest. The default cipher provider is
**`local_fernet`** (AES derived from `APP_MASTER_KEY`). Details and rotation in
**[Secrets and master key](../administration/secrets-and-master-key.md)**.

## Volume reduction and privacy {#redução-de-volume-e-privacidade}

These control whether the pipeline may **drop** data and whether it **masks** PII. All of them ship
enabled — what decides whether they act is each **route**'s configuration, which starts
neutral (no sampling, no suppression, no dropping).

| Variable | Default | Description |
|---|---|---|
| `PII_REDACTION_ENABLED` | `true` | Lets a route mask sensitive fields before delivery. With no masking rule on the route, nothing changes. If turned off and a route requires masking, the events are **not** delivered in clear text — they are diverted to internal delivery. |
| `REDUCTION_TRIM_ENABLED` | `true` | Counts the bytes saved by trimming the raw payload. It does not turn trimming on — that comes from the mapping. |
| `REDUCTION_SAMPLE_ENABLED` | `true` | Allows per-route sampling. Without a `sample_percent` below 100 on a route, nothing is dropped. |
| `REDUCTION_SUPPRESS_ENABLED` | `true` | Allows suppression by signature. Without a suppression key on the route, nothing is dropped. |
| `REDUCTION_AGGREGATE_ENABLED` | `false` | Log-to-metric aggregation per destination. **The only one that ships off**: it is the one that destroys the fidelity of the individual event. |
| `COST_METERING_ENABLED` | `true` | Measures collected/delivered/avoided volume. Prerequisite for the levers above. |

:::warning[The levers can drop data]
Sampling and suppression **delete** events to save volume. The fail-safe is the route's
**Protect detection** option, on by default, which overrides all three levers on that
route. See [Routing](../outputs/routing.md).
:::

## New field detection (drift) {#detecção-de-campos-novos-drift}

| Variable | Default | Description |
|---|---|---|
| `DRIFT_SAMPLE_RATE` | `0.1` | Fraction of events inspected in steady state. `0` turns it off. |
| `DRIFT_LEARNING_EVENTS` | `200` | The first N events of a new combination are inspected at 100%, so a newly connected source shows up with its full schema. |
| `DRIFT_SAMPLE_VALUE_MODE` | `masked` | What to store in the "Sample value" column: `masked` stores only the FORMAT (`<ipv4>`, `<email>`); `raw` stores the customer's value; `none` stores nothing. **Privacy control** — an unmapped field is where user, host, and IP end up. |

## Redis memory {#memória-do-redis}

| Variable | Default | Description |
|---|---|---|
| `REDIS_MAXMEMORY` | `512mb` | Cap for the cache instance. Redis only holds control state (cursors, locks, tokens, circuit breaker) and does not grow with event volume. See [Redis full](../runbooks/redis-capacity.md). |

## Data-plane: dedupe and parking {#data-plane-dedupe-e-estacionamento}

| Variable | Default | Description |
|---|---|---|
| `RAW_DEDUPE_WINDOW_SECONDS` | `3600` | How long the processor remembers an event in order to drop the repeated copy. |
| `RAW_DEDUPE_WINDOW_MAX_IDS` | `200000` | How many events it remembers per partition of the `raw` topic (~100 bytes each). |
| `KAFKA_PARKED_RETENTION_MS` | `604800000` (7 days) | How long a batch waits in parking for a destination that is down. Once the period passes, the batch is deleted. |
| `KAFKA_PARKED_HOLD_SECONDS` | `30` | Interval between attempts to deliver a parked batch while the destination is still down. |
| `KAFKA_PARKED_MAX_INFLIGHT` | `8` | How many parking partitions drain at the same time. A slow destination does not hold back the recovery of the others while there is a free slot. |
| `KAFKA_PARKED_INFLIGHT_PER_PARTITION` | `4` | How many requests the drain keeps going at once, per partition. |
| `KAFKA_PARKED_COALESCE_MAX_EVENTS` | `500` | Most events the drain joins into one request. `1` turns joining off. |
| `KAFKA_PARKED_COALESCE_MAX_BYTES` | `1048576` (1 MiB) | Largest size of that request. |

In Helm, the drain settings are under `dataPlane.dispatcher.tuning`. When to use each one: [If the waiting queue shrinks slowly](../runbooks/destination-down.md#se-a-fila-de-espera-cai-devagar).

## Daily counts per integration

| Variable | Default | Description |
|---|---|---|
| `INTEGRATION_DAILY_COUNTS_RETENTION_DAYS` | `120` | Days kept of the [daily counts per integration](../api/reference.md#contagem-diaria). Anything below 90 becomes 90. |

## Server AWS identity {#identidade-aws-do-servidor}

Only for AWS integrations with the server outside AWS. Inside AWS (EC2, EKS), the machine's role is enough and these variables stay empty. The step-by-step is in [AWS: give access to CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor).

| Variable | Default | Description |
|---|---|---|
| `AWS_ACCESS_KEY_ID` | *(empty)* | Access key of the server's IAM user. That user only needs `sts:AssumeRole` on the customers' roles. |
| `AWS_SECRET_ACCESS_KEY` | *(empty)* | That user's secret key. |
| `AWS_TRUST_PRINCIPAL_ARN` | *(discovered)* | The ARN the panel shows as the CentralOps principal and that goes into the role template. Empty = discovered by AWS. Fill it in if the server's role has a path (`role/path/Name`). |

:::caution[On Docker Compose, the `.env` is not enough]
These variables only reach the API and the workers with the `docker-compose.override.yml` described in [Server AWS credentials](./docker-compose.md#credenciais-aws-do-servidor).
:::

## Best practices {#boas-práticas}

- **Pin versions:** use an immutable image tag (e.g. `v1.0.0`) in production, not `latest`.
- **External APP_MASTER_KEY:** define it through a Secret and back it up — it is the key to everything.
- **HTTPS always:** `ENABLE_HTTPS=1` + `SESSION_SECURE_COOKIE=true` + `NGINX_SERVER_NAME` with your domain.
- **Managed Postgres** in production (backup, HA, and patching handled by the provider).
