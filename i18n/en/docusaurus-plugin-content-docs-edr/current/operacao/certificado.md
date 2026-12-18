---
title: Gateway certificate
sidebar_position: 10
description: Where to keep the SEGARK EDR gateway certificate keys, how to check the validity, and how to renew with the same key without disconnecting agents.
---

# Gateway certificate

The gateway and the console use the certificate that `gen-server-cert.sh` created in the [installation](instalacao/plataforma.md), in the `deploy/pki/out` folder. Agents pin this certificate's public key (pins in `OPENEDR_SPKI_PINS`). That is why the key cannot change without planning.

## What is in `pki/out` {#o-que-há-em-pkiout}

| File | What it is for | Where it lives |
|---|---|---|
| `ca.crt` | Certificate of the installation's own CA. It goes to the agents in the installation package. | Server and vault |
| `server.crt` | Gateway and console certificate. Valid for 397 days. | Server and vault |
| `server.key` | Gateway key. This is the key the agents pin. | Server and vault |
| `reserve.key` | Reserve key. Agents already accept its pin. | Vault only |
| `ca.key` | CA key. Needed only to renew the certificate. | Vault only |

Keep the whole folder in the vault, together with the `.env`. On the server, leave only `ca.crt`, `server.crt`, and `server.key`.

:::danger[Never delete or regenerate server.key]
Agents only accept this key and the reserve one. If `server.key` is lost or replaced, no agent will connect again.
:::

## Check the validity {#ver-a-validade}

```bash
openssl x509 -in pki/out/server.crt -noout -enddate
```

Schedule the renewal with some margin, for example one month before the printed date.

## Renew {#renovar}

Renewal generates a new `server.crt` with the **same** key. The pins do not change and the agents notice nothing.

1. Bring `ca.key` and `reserve.key` back from the vault into `deploy/pki/out`. Without them, the script creates a new CA and a new reserve, and the renewed certificate no longer matches what the agents know.
2. Run the same command as in the installation, with the same DNS name (and the same IP, if you passed one), in the same `pki/out` folder:

   ```bash
   ./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br
   ```

3. Check that the two printed pins are the same as `OPENEDR_SPKI_PINS` in the `.env`.
4. Reload the certificate:

   ```bash
   docker compose restart nginx
   ```

5. Update the `pki/out` copy in the vault and remove `ca.key` and `reserve.key` from the server again.

## Change the gateway key {#trocar-a-chave-do-gateway}

Changing the key (switching to the reserve) is a different procedure from renewal: the new reserve must reach all agents before the switch. Follow the "TLS and SPKI pins" section of [`docs/OPERATIONS.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/docs/OPERATIONS.md#tls-and-spki-pins) and talk to support before you start.
