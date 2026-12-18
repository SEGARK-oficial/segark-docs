---
sidebar_position: 1
title: Deploy with Docker Compose
description: "Bring up CentralOps on a single host with Docker Compose: API, Celery workers, Redis, Postgres, Redpanda and Nginx frontend, with prerequisites and verification."
---

# Deploy with Docker Compose

The fastest way to run CentralOps is with **Docker Compose**. It brings up everything the
platform needs — API, collection workers (Celery), scheduler, Redis, Postgres, and the
frontend (Nginx) — on a single host. Ideal for **evaluation, development, and
single-host production**.

:::tip[When to use]

- **Docker Compose** (this page): 1 server, get started fast.
- **[Kubernetes / Helm](./kubernetes.md)**: production at scale, multi-node, HA.

:::

## Prerequisites {#pré-requisitos}

- **Docker** 24+ and the **Docker Compose** v2 plugin (`docker compose version`).
- **4 vCPU, 8 GB of RAM and 100 GB on SSD**, on a dedicated host, for up to 30
  integrations. Requirements for larger volumes, storage and virtual machines
  are in **[Sizing and prerequisites](deployment/dimensionamento.md)**.
- Free ports on the host: **3000** (HTTP) and **3443** (HTTPS).

## Step by step {#passo-a-passo}

### 1. Get the code {#1-obtenha-o-código}

```bash
git clone https://github.com/SEGARK-oficial/CentralOps.git
cd CentralOps
```

### 2. Configure the environment {#2-configure-o-ambiente}

`docker compose` reads the `.env` **from the compose file's directory** (`compose/`) — not from
the repository root. Copy the example there and adjust the secrets:

```bash
cp compose/.env.example compose/.env
```

Set in `compose/.env` (compose **refuses to start** without the first two):

- **`POSTGRES_PASSWORD`** — Postgres password (required).
- **`REDIS_PASSWORD`** — Redis password; Redis AUTH is always required (required).
- **`APP_MASTER_KEY`** — master encryption key (≥ 32 characters). **Required**
  with `APP_ENV=production` (the example's default): without it the container **aborts boot**.
  Generate it with `openssl rand -hex 32` (below). Automatic generation (persisted in
  `/app/data/app_master_key`) only exists in dev/test, with `APP_ENV=development`.

Generate strong secrets:

```bash
openssl rand -base64 24   # POSTGRES_PASSWORD e REDIS_PASSWORD
openssl rand -hex 32      # APP_MASTER_KEY
```

For production with HTTPS, keep `APP_ENV=production` (the example's default — forces
`SESSION_SECURE_COOKIE=true`). The full reference is in
**[Configuration](./configuration.md)**.

### 3. Bring up the stack {#3-suba-a-stack}

From the **repository root**, pointing to the file in `compose/`:

```bash
docker compose -f compose/docker-compose.yml up --build -d
```

The first build compiles the backend and the frontend — later startups are almost
instant.

### 4. Access {#4-acesse}

- **HTTP:** `http://localhost:3000`
- **HTTPS:** `https://localhost:3443`

If `certs/tls.crt` and `certs/tls.key` do not exist, the container **generates a
self-signed certificate** automatically (the browser will warn you; accept it to test). For your own
certificate, mount the files in `certs/`.

### 5. Check health {#5-verifique-a-saúde}

Real readiness (Postgres + Redis) is verified by the **container healthcheck** — the
API's `/readyz` is not published at the edge. Check the state of the services:

```bash
docker compose -f compose/docker-compose.yml ps
```

The `centralops` (API) and `frontend` services should show as **`healthy`**. To read
the readiness JSON directly from the API:

```bash
docker compose -f compose/docker-compose.yml exec centralops \
  curl -fsS http://127.0.0.1:8000/readyz
# {"status":"ready","checks":{"db":"ok","redis":"ok"}}
```

With everything `healthy`, go on to
**[First Login](../getting-started/first-login.md)** to create the administrator
account.

## PgBouncer (optional) {#pgbouncer-opcional}

Each application process opens up to 40 connections to Postgres, and compose runs about 30 processes. Under load, the total can exceed the default Postgres limit (100 connections). To put PgBouncer in front, add to `compose/.env`:

```bash
COMPOSE_PROFILES=pgbouncer
DATABASE_URL=postgresql+psycopg2://centralops:<senha>@pgbouncer:5432/centralops
DATABASE_MIGRATION_URL=postgresql+psycopg2://centralops:<senha>@postgres:5432/centralops
```

The application then talks to PgBouncer, and the boot migration keeps going straight to Postgres. The password must not depend on URL-encoding.

## Server AWS credentials {#credenciais-aws-do-servidor}

You only need this if you will use AWS integrations and the server runs outside AWS (how to create the user is in [AWS: give access to CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor)).

The `AWS_*` variables **do not reach the containers** just by being in `compose/.env`. Compose uses that file to fill in its own YAML, and the services do not declare these variables. Without them, the **AWS role access** panel warns **CentralOps AWS identity not found**.

1. Add the credentials to `compose/.env`:

   ```dotenv
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=...
   # opcional: o ARN que o painel mostra como principal
   AWS_TRUST_PRINCIPAL_ARN=
   ```

2. Create the file `compose/docker-compose.override.yml`, next to `docker-compose.yml`. It delivers the variables to the API and the collection workers:

   ```yaml
   x-aws-env: &aws-env
     AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID:-}
     AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY:-}
     AWS_TRUST_PRINCIPAL_ARN: ${AWS_TRUST_PRINCIPAL_ARN:-}

   services:
     centralops:
       environment: *aws-env
     collector-worker-priority:
       environment: *aws-env
     collector-worker-bulk:
       environment: *aws-env
     collector-worker-maintenance:
       environment: *aws-env
     collector-worker-query:
       environment: *aws-env
   ```

3. Recreate the services, including the override:

   ```bash
   docker compose -f compose/docker-compose.yml -f compose/docker-compose.override.yml up -d
   ```

4. Open a new AWS integration: the panel should show the user's ARN as the principal.

:::warning[The override only applies if it is part of the command]

Compose only loads `docker-compose.override.yml` on its own when you run from inside `compose/` without `-f`. The commands on this page use `-f compose/docker-compose.yml`, and then the override is left out: an `up -d` like that recreates the containers **without** the credentials, and AWS collection stops. Include `-f compose/docker-compose.override.yml` in every command, or make the file permanent with `COMPOSE_FILE=docker-compose.yml:docker-compose.override.yml` in `compose/.env` (on the Enterprise edition, `docker-compose.yml:docker-compose.ee.yml:docker-compose.override.yml`) and run from inside `compose/`, without `-f`.

:::

## Run prebuilt images (no build) {#rodar-imagens-prontas-sem-build}

The official images are published to the GitHub Container Registry with every release:
`ghcr.io/segark-oficial/centralops` (API) and `ghcr.io/segark-oficial/centralops-frontend`
(frontend). To bring up the stack **without compiling locally**, point compose at them in
`compose/.env`:

```dotenv
IMAGE_NAME=ghcr.io/segark-oficial/centralops
IMAGE_TAG=v1.0.0   # fixe uma tag de release; evite `latest` em produção
```

And bring it up pulling the images instead of building:

```bash
docker compose -f compose/docker-compose.yml pull
docker compose -f compose/docker-compose.yml up -d
```

:::note

The stack needs several services (API, frontend, workers, Redpanda, Postgres, Redis) — there
is no single image that runs everything in one container. `compose/docker-compose.yml` is
what orchestrates the set, whether building (step 3) or pulling the prebuilt images. The
role of each service is in **[What each service does](./servicos.md)**.

:::

## Basic operations {#operação-básica}

Running from the repository root (all commands point to `compose/docker-compose.yml`):

:::warning[Enterprise installation? Include the overlay in EVERY command]

If your stack runs the **Enterprise** edition
([Upgrade to Enterprise](../editions/upgrade.md)), **every** `docker compose` command
on this page must also include `-f compose/docker-compose.ee.yml` — for example:
`docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml up -d`.
An `up -d`/`pull` with only the base file **silently downgrades the stack to
Community** (the EE image and the license keyring mount are removed).
Alternative: make the overlay permanent with
`COMPOSE_FILE=docker-compose.yml:docker-compose.ee.yml` in `compose/.env` and run the
commands from inside `compose/`, without `-f`.

:::

| Action | Command |
|---|---|
| View API logs | `docker compose -f compose/docker-compose.yml logs -f centralops` |
| View frontend logs | `docker compose -f compose/docker-compose.yml logs -f frontend` |
| Stop | `docker compose -f compose/docker-compose.yml down` |
| Update images | `docker compose -f compose/docker-compose.yml pull && docker compose -f compose/docker-compose.yml up -d` |
| Database backup | `docker compose -f compose/docker-compose.yml exec postgres pg_dump -U centralops centralops > backup.sql` |

## Next steps {#próximos-passos}

- **[Configuration](./configuration.md)** — all environment variables.
- **[First Login](../getting-started/first-login.md)** — create the admin and the team.
- **[Quickstart](../getting-started/quickstart.md)** — connect the first source.
