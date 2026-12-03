---
title: Install the platform
sidebar_position: 1
description: Step-by-step installation of the SEGARK EDR platform with Docker Compose.
---

# Install the platform

:::tip[Early access partner?]
In the early access program, SEGARK runs a dedicated instance for you. Skip to the [first login](instalacao/primeiro-acesso.md).
:::

The platform source code is published in the [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr) repository, under the Elastic License 2.0. Each version has a tag and a page under [Releases](https://github.com/SEGARK-oficial/segark-edr/releases), and what changed in each one is in [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md).

:::caution[x86_64 only for now]
The signer images currently exist only for `linux/amd64`. On an ARM server (or a Mac with Apple Silicon), `docker pull` fails with `no matching manifest for linux/arm64`. See the [server requirements](requisitos/servidor.md).
:::

## 1. Download the version

```bash
git clone --branch v1.0.0 https://github.com/SEGARK-oficial/segark-edr.git
cd segark-edr/deploy
```

All the following commands run in this `deploy/` folder.

## 2. Generate the configuration and secrets

```bash
cp .env.example .env && chmod 600 .env
docker build -t openedr/backend:dev ../backend

SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.0
docker pull "$SIGNER_IMAGE" && echo "SIGNER_IMAGE=$SIGNER_IMAGE" >> .env

# database, session and MFA secrets
docker run --rm --network none openedr/backend:dev python -m openedr.cli gen-secrets >> .env

# signing keys for policies, actions and updates
docker run --rm --network none "$SIGNER_IMAGE" gen-keys | grep -E '^OPENEDR_SIGNER_' >> .env
```

:::danger[Keep the backup keys off the server]
`gen-keys` also prints seeds marked `# KEEP OFFLINE`. These are the backup keys the agents already accept. Store them in a password vault, **never** in `.env` or on the server. Do the same with a copy of `.env`: losing `OPENEDR_MFA_KEY` forces every user to enroll their authenticator again.
:::

## 3. Issue the gateway certificate

```bash
./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br [server-IP]
```

The script prints two **pins** (the primary key and the backup key). Put them in `.env`, along with the public address of the gateway:

```ini
OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br:9080
OPENEDR_SPKI_PINS=["<primary pin>","<backup pin>"]
```

Port `9080` is the default. If you want the agents to use `443`, decide now, before installing any agent: see [Use port 443](rede/portas-e-firewall.md#porta-443).

## 4. Point updates to SEGARK

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=https://dl.segark.com/v1/agent-stable/index.json
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=https://dl.segark.com/v1/content-stable/index.json
```

No token is needed: the platform uses its own license to download.

## 5. Start the stack and create the administrator

```bash
docker compose up -d
docker compose run --rm migrate python -m openedr.cli bootstrap \
    --tenant-slug suaempresa --tenant-name "Sua Empresa" --admin-username admin
```

`bootstrap` prints a **one-time password** for `admin@suaempresa`. There is no default account.

## 6. Check

```bash
docker compose ps                                   # all "healthy" or "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API ready
```

![docker compose ps output with all services healthy](/img/edr/instalacao/compose-ps.png)

Continue to the [first login](instalacao/primeiro-acesso.md).
