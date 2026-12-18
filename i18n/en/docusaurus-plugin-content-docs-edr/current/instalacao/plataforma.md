---
title: Install the platform
sidebar_position: 1
description: "Step-by-step installation of the SEGARK EDR platform with Docker Compose: secrets, keys, gateway certificate, .env, first administrator and agent versions."
---

# Install the platform

:::tip[Early access partner?]
In the early access program, SEGARK runs a dedicated instance for you. Skip to the [first login](instalacao/primeiro-acesso.md).
:::

The platform source code is published in the [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr) repository, under the Elastic License 2.0. Each version has a tag and a page under [Releases](https://github.com/SEGARK-oficial/segark-edr/releases), and what changed in each one is in [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md).

Before you start, have at hand:

- a Linux server, `x86_64` or `arm64`, with Docker Engine and the Compose plugin ([requirements](requisitos/servidor.md));
- the DNS name of the gateway, for example `edr.suaempresa.com.br`;
- your SEGARK license, generated in the portal (the free one covers up to 50 endpoints);
- internet access during the installation ([what to allow](rede/portas-e-firewall.md#saida-instalacao)).

The console is in Portuguese. Screen names below are given as they appear in the console, with a translation.

## 1. Download the version {#1-baixar-a-versão}

```bash
git clone --branch v1.0.1 https://github.com/SEGARK-oficial/segark-edr.git
cd segark-edr/deploy
```

All the following commands run in this `deploy/` folder.

## 2. Generate the configuration, secrets and keys {#2-gerar-a-configuração-os-segredos-e-as-chaves}

```bash
docker build -t openedr/backend:dev ../backend
cp .env.example .env && chmod 600 .env

# signer image
SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1
docker pull "$SIGNER_IMAGE" && echo "SIGNER_IMAGE=$SIGNER_IMAGE" >> .env

# database, session and MFA secrets
docker run --rm --network none openedr/backend:dev python -m openedr.cli gen-secrets >> .env

# signing keys for policies, actions and updates
(umask 077; docker run --rm --network none "$SIGNER_IMAGE" gen-keys > signer-keys.offline)
grep -E '^OPENEDR_SIGNER_' signer-keys.offline >> .env
```

`gen-keys` writes everything to the file `signer-keys.offline`, which only your user can read. Only the `OPENEDR_SIGNER_` lines go into `.env`.

:::danger[Move signer-keys.offline to your vault and delete it from the server]
Besides the keys that already went into `.env`, `signer-keys.offline` holds the seeds of the **reserve keys**, marked `# KEEP OFFLINE`. The agents already trust them, and they are used when a signing key has to be replaced. This file is the only copy of the seeds:

1. Copy `signer-keys.offline` to a password vault or other storage outside the server.
2. Check that the copy opens.
3. Delete the file from the server: `rm signer-keys.offline`.

Keep a copy of `.env` in the vault as well. Losing `OPENEDR_MFA_KEY` forces every user to enroll their authenticator again.
:::

In production, pin the signer image by digest (`SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer@sha256:…`), listed in the notes of each release.

## 3. Issue the gateway certificate and edit `.env` {#certificado}

The script creates a CA of its own for the installation, the gateway certificate and a reserve key, and prints two **pins** (the primary key and the reserve key). The commands below save the pins to a file and edit the lines that already exist in `.env`:

```bash
./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br > pins.txt
PRIMARY=$(sed -n 's/^spki_pin_primary=//p' pins.txt); RESERVE=$(sed -n 's/^spki_pin_reserve=//p' pins.txt)
sed -i "s|^OPENEDR_PUBLIC_GATEWAY_URL=.*|OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br:9080|" .env
sed -i "s|^OPENEDR_SPKI_PINS=.*|OPENEDR_SPKI_PINS=[\"$PRIMARY\",\"$RESERVE\"]|" .env
sed -i "s|^OPENEDR_NGINX_USER=.*|OPENEDR_NGINX_USER=$(id -u):$(id -g)|" .env
```

- Replace `edr.suaempresa.com.br` with your gateway name on both lines. If the agents will also reach the server by IP, pass the IP as the third argument of `gen-server-cert.sh`.
- `OPENEDR_NGINX_USER` makes nginx run as your user. The key `pki/out/server.key` has mode `0600`: without this line, on Linux nginx cannot read the key and keeps restarting.
- Port `9080` is the default. If you want the agents to use `443`, decide now, before installing any agent: see [Use port 443](rede/portas-e-firewall.md#porta-443).

:::danger[Keep the pki/out folder]
The agents pin the `server.key` key. If it is lost, no agent connects again. Copy the whole `pki/out` folder to the vault, together with `.env`. Then remove `ca.key` and `reserve.key` from the server: the platform only uses `ca.crt`, `server.crt` and `server.key`. The two come back to the server only to [renew the certificate](operacao/certificado.md), which is valid for 397 days.
:::

## 4. Review `.env` {#4-revisar-o-env}

Most of `.env` is already done. What you edit:

| Variable | What to set |
|---|---|
| `OPENEDR_PUBLIC_GATEWAY_URL` | Address the agents use, with the port. Set in step 3. |
| `OPENEDR_SPKI_PINS` | The two certificate pins. Set in step 3. |
| `OPENEDR_NGINX_USER` | `uid:gid` of the owner of `pki/out`. Set in step 3. |
| `SIGNER_IMAGE` | Signer image of the installed version. When upgrading, replace this line, do not add another. |
| `OPENEDR_ISOLATION_MANAGEMENT_CIDRS` | Recommended. Networks you manage the servers from, which stay reachable on an isolated host. Example: `["10.20.0.0/24"]`. |
| `OPENEDR_AGENT_PORT`, `OPENEDR_AGENT_BIND`, `OPENEDR_CONSOLE_PORT`, `OPENEDR_CONSOLE_BIND` | Only to change the ports or expose the console. See [Ports and firewall](rede/portas-e-firewall.md). |
| `OPENEDR_EDGE_SUBNET` | Only if the default range `172.31.250.0/24` is already used on your network. |
| `OPENEDR_AGENT_RELEASE_INDEX_URL`, `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` | Leave empty. They change only for the beta tracks or on an isolated network (step 7). |

Do not edit by hand the lines generated by `gen-secrets` and `gen-keys`: the PostgreSQL and ClickHouse passwords, `OPENEDR_CONSOLE_JWT_SECRET`, `OPENEDR_MFA_KEY`, `OPENEDR_TERMINAL_JWT_*`, `OPENEDR_REVOCATION_AUTHZ_KEY`, `OPENEDR_INTEL_*` and every `OPENEDR_SIGNER_*`. Leave the rest of the file as it is.

## 5. Start the stack and create the administrator {#5-subir-a-pilha-e-criar-o-administrador}

```bash
docker compose up -d
docker compose run --rm migrate python -m openedr.cli bootstrap \
    --tenant-slug suaempresa --tenant-name "Sua Empresa" --admin-username admin
```

Use your company's identifier and name. `bootstrap` prints the login of the first administrator, in the form `<user>@<company>` (here, `admin@suaempresa`), and a **one-time password**. The password is shown only this once: write it down before you close the terminal.

There is no default account. `bootstrap` only runs on an empty platform: if users already exist, it refuses.

## 6. Check {#6-conferir}

```bash
docker compose ps                                   # all "healthy" or "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API ready
```

![docker compose ps output with all services healthy](/img/edr/instalacao/compose-ps.png)

If `nginx` keeps restarting, check `OPENEDR_NGINX_USER` (step 3).

## 7. Agent versions and detection content {#versoes-do-agente}

There is nothing to configure. The platform downloads the agent packages and the detection content from the SEGARK distribution server (`dl.segark.com`) with the license imported in the console, and checks every package with the SEGARK release keys, which are built into the platform.

Without an imported license, no agent can enroll (enrollment is refused with `409 license_required`) and no agent version is downloaded. The order is:

1. Import the license at [first login](instalacao/primeiro-acesso.md#licenca).
2. In **Implantação** (Deployment), open **Versões, links e opções avançadas de implantação** (versions, links and advanced options) and click **Sincronizar agora** (Sync now) on the **Importação automática de versões** card. If you don't, the platform downloads on its own within 1 hour.
3. [Install the agent](instalacao/agente-linux.md).

### Beta tracks and isolated network {#rede-isolada}

There are only two alternatives to the default. To receive beta versions, set in `.env`:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=https://dl.segark.com/v1/agent-beta/index.json
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=https://dl.segark.com/v1/content-beta/index.json
```

On a server without internet access, turn the download off:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=off
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=off
```

Then, on a machine with internet access, download the release bundles (`https://dl.segark.com/v1/bundle/<track>/<release>.tar`) and import them in the console, under **Administração › Licença** (Administration › License), **Operações offline** (offline operations) tab, card **Importar pacote de versões (sem internet)**, or from the command line:

```bash
docker compose run --rm -v "$PWD/<file>.tar:/tmp/bundle.tar:ro" release-sync \
    python -m openedr.cli release-bundle /tmp/bundle.tar
```

Every bundle is checked with the same SEGARK release keys used online. The license is also imported offline, on the same tab.

After changing `.env`, run `docker compose up -d`.

Continue to the [first login](instalacao/primeiro-acesso.md).
