---
title: Ports and firewall
sidebar_position: 3
description: Port matrix for the SEGARK EDR platform and agents, egress during installation, port 443 for the agents and sample firewall rules for ufw and firewalld.
---

# Ports and firewall rules

The general rule: **agents always start the connection**. The platform does not open connections to the endpoints, and the database is never exposed.

## Port matrix {#matriz-de-portas}

| Port | Protocol | Source → destination | Purpose | Expose? |
|---|---|---|---|---|
| `9080` | TCP · TLS | Agents → platform | Registration, telemetry, policies, actions, agent updates and the one-line installer | **Yes**, to the endpoint network |
| `9443` | TCP · TLS | Analyst browser → platform | Web console and API | Only on `127.0.0.1` by default. See below |
| `443` | TCP · HTTPS | Platform → `dl.segark.com` | Agent packages and detection content | Egress |
| `443` | TCP · HTTPS | Server → GitHub, Docker Hub, PyPI, npm | Platform installation and upgrades. See below | Egress, only during installation and upgrades |
| `123` | UDP · NTP | Platform and agents → your NTP server | Time sync | Egress |
| `5432` | TCP | Internal | PostgreSQL | **Never**. It stays on an internal Docker network |
| `8123` | TCP | Internal | ClickHouse | **Never** |
| `3000` | TCP | Local | Grafana (optional, observability pack) | Only `127.0.0.1` |

`9080` and `9443` are the defaults and can be changed in `.env` (`OPENEDR_AGENT_PORT` and `OPENEDR_CONSOLE_PORT`).

### Egress during installation and upgrades {#saida-instalacao}

To install or upgrade the platform, the server downloads the code and builds the images. Allow outbound HTTPS (443) to:

| Destination | What for |
|---|---|
| `github.com` | Download the version's code (`git clone`, `git fetch`) |
| `ghcr.io` | Signer image |
| Docker Hub | Base images for PostgreSQL, ClickHouse, nginx, Python and Node.js |
| PyPI | Backend dependencies, when building the image |
| npm registry | Console dependencies, when building the image |

In normal use, the platform only needs egress to `dl.segark.com`. On an isolated network, turn the download off and import the release bundles by hand: see [Beta tracks and isolated network](instalacao/plataforma.md#rede-isolada).

### Use port 443 for the agents {#porta-443}

If the endpoint network only allows egress on `443`, publish the gateway on that port. Do it **before** you generate the install commands in the console and install the agents. In `.env`:

```ini
OPENEDR_AGENT_PORT=443
OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br
```

The URL can have no port or `:443`. Then run `docker compose up -d` and open `443` in the firewall instead of `9080`.

Watch out for:

- **Installation that already has agents**: each agent keeps the URL with the old port in its own config. Changing the port cuts those agents off until you reinstall them with a command or installer generated after the change. To avoid losing any, keep both ports published during the transition.
- **Load balancer or proxy in front**: the agents pin the public key of the gateway certificate. The load balancer must pass TLS through without terminating it (TCP/TLS passthrough). If it terminates TLS, the agents reject the connection.
- **Free port**: port `443` on the server must not be in use by another service, such as a web server.

### Console access {#acesso-ao-console}

The console listens only on `127.0.0.1:9443`. To reach it from another machine, choose one option:

- **SSH tunnel** (recommended to start): `ssh -L 9443:127.0.0.1:9443 user@edr-server` and open `https://localhost:9443`.
- **Admin network**: set `OPENEDR_CONSOLE_BIND=0.0.0.0` in `.env` and restrict port `9443` in the firewall to the analyst network or the VPN.

Never publish the console on the internet without an access control layer in front of it.

### Local network with satellites (optional) {#rede-local-com-satélites-opcional}

In branch offices with a limited link, an endpoint can act as a satellite and pass traffic and updates on to its neighbors:

| Port | Service | Source → destination |
|---|---|---|
| `8444` | Relay | Branch agents → satellite |
| `8443` | Update cache | Branch agents → satellite |

## Sample rules on the platform server {#exemplos-de-regras-no-servidor-da-plataforma}

Replace `10.0.0.0/8` with your endpoint network and `10.20.0.0/24` with the analyst network.

### ufw (Ubuntu, Debian) {#ufw-ubuntu-debian}

```bash
sudo ufw allow from 10.0.0.0/8 to any port 9080 proto tcp comment 'SEGARK EDR agents'
# only if the console is exposed (OPENEDR_CONSOLE_BIND=0.0.0.0):
sudo ufw allow from 10.20.0.0/24 to any port 9443 proto tcp comment 'SEGARK EDR console'
```

### firewalld (Rocky, RHEL, openSUSE) {#firewalld-rocky-rhel-opensuse}

```bash
sudo firewall-cmd --permanent --new-zone=edr-agents
sudo firewall-cmd --permanent --zone=edr-agents --add-source=10.0.0.0/8
sudo firewall-cmd --permanent --zone=edr-agents --add-port=9080/tcp
sudo firewall-cmd --reload
```

:::caution[Docker and the host firewall]
Docker writes its own NAT rules and can publish ports around ufw and firewalld. Check with `sudo nft list ruleset` (or `iptables -L DOCKER-USER`) and, if you need to restrict sources, use the `DOCKER-USER` chain.
:::

## On the endpoints {#nos-endpoints}

The agent only needs TCP **egress** to the platform, on the agent port. No inbound port is opened on the endpoint.

When a host is **isolated**, the agent blocks all traffic except to the platform and to the configured management networks (`OPENEDR_ISOLATION_MANAGEMENT_CIDRS`). Include the network you manage servers from, so you do not lose SSH during an isolation.

## Proxy and TLS inspection {#proxy-e-inspeção-tls}

The agent pins the public key of the gateway certificate. A proxy that intercepts TLS between the agent and the platform breaks the connection: let agent port traffic through without inspection.
