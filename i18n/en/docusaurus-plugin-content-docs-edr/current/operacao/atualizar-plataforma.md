---
title: Update the platform
sidebar_position: 11
description: Step-by-step guide to move the SEGARK EDR platform to a new version, with backup, signer swap, and verification, and how to roll back to the previous version.
---

# Update the platform

This page covers the platform (console, API, gateway, signer). The agent and the detection content have their own cycle, described in [Updates](operacao/atualizacoes.md).

Each version is a `vX.Y.Z` tag of the [segark-edr](https://github.com/SEGARK-oficial/segark-edr) repository. Before you start, read the version's entry in the [update history](changelog.md) and in the [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md): it tells you what changes and what to do before updating.

All commands run in the `deploy/` folder of the installation. The example updates from `v1.0.0` to `v1.0.1`: replace them with the numbers of your update.

## 1. Make a backup {#1-fazer-um-backup}

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

Write down the SHA-256 that the script prints. This backup is your way back if something goes wrong. Details in [Backup and restore](operacao/backup.md).

## 2. Switch to the new version {#2-trocar-para-a-versão-nova}

```bash
git fetch --tags && git checkout v1.0.1
git diff v1.0.0 v1.0.1 -- .env.example
```

The `.env` file and the `pki/out` folder are not part of the repository: `checkout` does not touch them. `git diff` shows the new settings in the version. If any appear, copy them into `.env`.

## 3. Build the new images {#3-montar-as-imagens-novas}

```bash
docker build -t openedr/backend:dev ../backend
docker compose build nginx
```

The second command builds the console image.

## 4. Swap the signer image {#4-trocar-a-imagem-do-assinador}

```bash
sed -i "s|^SIGNER_IMAGE=.*|SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1|" .env
docker pull "$(sed -n 's/^SIGNER_IMAGE=//p' .env | tail -n 1)"
```

Replace the `SIGNER_IMAGE` line; do not add another one at the end of `.env`. An old signer next to a new API refuses what the API asks it to sign. If you pin the image by digest, use the digest from the release notes.

## 5. Start the new version {#5-subir-a-versão-nova}

```bash
docker compose stop signer
docker compose up -d
```

The old signer is stopped first. `up -d` first runs the database migration and then starts all services.

## 6. Verify {#6-conferir}

```bash
docker compose ps                                   # todos "healthy" ou "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API pronta
```

Agents reconnect on their own. Open the console and check the devices and recent alerts.

## Roll back to the previous version {#voltar-à-versão-anterior}

The images can go back, but the database cannot always do so: the new version's migration may not be reversible. The safe way back is:

1. Return to the previous tag (`git checkout v1.0.0`), build the images, and swap `SIGNER_IMAGE` as in steps 3 and 4.
2. Restore the backup you made in step 1, as described in [Backup and restore](operacao/backup.md#restaurar).

## From 1.0.0 to 1.0.1 {#de-100-para-101}

- The `OPENEDR_AGENT_RELEASE_INDEX_URL` and `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` lines with the `stable` tracks from `dl.segark.com`, which the previous version of this guide told you to fill in, are still accepted. You can delete them: 1.0.1 already uses those tracks without any configuration.
- If your `.env` has `OPENEDR_AGENT_RELEASE_GITHUB_REPO` filled in, delete the line: 1.0.1 does not start with it.
- The previous version of this guide discarded the seeds of the signer's backup keys. If your installation followed that guide, the seeds were not kept: contact support before you need to replace a signing key.
- If `nginx` keeps restarting, set `OPENEDR_NGINX_USER` as in step 3 of the [installation](instalacao/plataforma.md).
