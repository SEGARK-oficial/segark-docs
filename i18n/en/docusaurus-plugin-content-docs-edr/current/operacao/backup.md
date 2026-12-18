---
title: Backup and restore
sidebar_position: 9
description: "Encrypted backup of the SEGARK EDR platform: what stays out and goes to the vault (.env, pki/out), an off-server copy and restoring onto an empty stack."
---

# Backup and restore

The backup covers the database (PostgreSQL), telemetry and alerts (ClickHouse) and the audit trail, with a SHA-256 manifest. It contains sensitive data: **always encrypt it and store it off the server**.

## What is not in the backup {#o-que-fica-fora-do-backup}

`backup.sh` does not copy the items below. Without the `.env` and the `pki/out` folder, a restore does not bring the platform back:

| What | What it is for | Where to store it |
|---|---|---|
| `deploy/.env` | Database, session and MFA secrets, and the signer keys. Without the original `OPENEDR_MFA_KEY`, every user has to re-enroll their authenticator. | Vault, after installation and after every change |
| `deploy/pki/out` (`server.key`, `reserve.key`, `ca.key`, certificates) | Agents pin the `server.key`. Without it, no agent connects to the restored platform. | Vault. See [Gateway certificate](operacao/certificado.md) |
| `signer-keys.offline` | Seeds of the signer's reserve keys. | Vault. It must not exist on the server |
| Volume `openedr_collected-files` | Files collected from hosts by response actions. | Copy it with the same care as the database |

The agent package volume is also left out. After a restore, the platform downloads the versions again from the distribution server.

## Prepare the key (once, off the server) {#preparar-a-chave-uma-vez-fora-do-servidor}

On a machine that is not the platform server:

```bash
./backup/gen-backup-recipient.sh ~/segark-edr-backup-key
```

The script generates `backup-recipient.key` (password-protected) and `backup-recipient.crt`. Copy **only** `backup-recipient.crt` to the server, for example to `deploy/backup-recipient.crt`. The private key must never stay on the platform server.

## Take the backup {#fazer-o-backup}

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

The result is a `<date>.tar.cms` file (encrypted) and `<date>.tar.cms.sha256`. The plain-text copy is deleted at the end. `--copy-to` accepts a local folder (another disk, a mounted share) or `user@host:/path` over SSH, and verifies the copy with SHA-256.

Schedule it in cron or a systemd timer. On every run, record the SHA-256 the script prints somewhere off the server: it is required for the restore.

You can also set `BACKUP_RECIPIENT_CERT` and `BACKUP_COPY_TO` in the `.env` instead of passing the options.

## Restore {#restaurar}

Restore onto an empty stack, running the same platform version that made the backup.

1. On a new server, download the same version and load the images (steps 1 and 2 of the [installation](instalacao/plataforma.md), up to the signer's `docker pull`). Do **not** run `gen-secrets`, `gen-keys` or `gen-server-cert.sh`.
2. Return the `.env` and the `pki/out` folder from the vault to `deploy/`. Run `chmod 600 .env`.
3. Bring the stack up, **without** running `bootstrap`:

   ```bash
   docker compose up -d
   ```

4. Bring the backup's private key to the server only for the duration of the restore, then restore:

   ```bash
   ./backup/restore.sh --decrypt-with /caminho/seguro/backup-recipient.key \
       --expect-sha256 <SHA-256 anotado no backup> /var/backups/segark-edr/<data>.tar.cms
   ```

   The script asks for the key's password. It rejects the file if the SHA-256 or the manifest do not match.

5. Check the audit trail:

   ```bash
   docker compose run --rm migrate python -m openedr.cli verify-audit
   ```

6. Delete the private key from the server.

Agents resume their session on their own, with no new enrollment.

An unencrypted backup (taken without `--encrypt-to`) is a folder and is restored with `./backup/restore.sh /var/backups/segark-edr/<date>`.

:::caution[Restoring on the same server]
The stack must be empty. `docker compose down -v` deletes all of the stack's volumes, including the collected-files volume: copy that volume first. Then continue from step 3.
:::
