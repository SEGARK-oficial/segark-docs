---
title: Server requirements
sidebar_position: 1
description: "What the SEGARK EDR platform server needs before installation: Linux with Docker Compose v2, a DNS name, NTP, HTTPS egress and the services it runs."
---

# Platform server requirements

The platform runs on **one Linux server with Docker Compose**. One installation serves one company: each company has its own stack, with separate data, keys and certificates.

## Software {#software}

| Item | Requirement |
|---|---|
| Operating system | 64-bit Linux with Docker Engine. |
| Architecture | `x86_64` (`linux/amd64`) or `arm64` (`linux/arm64`). |
| Orchestration | Docker Compose v2 (the `docker compose` command). Kubernetes and Helm are not supported. |
| DNS name | A name the agents resolve to the server, for example `edr.suaempresa.com.br`. The gateway certificate is issued for it. |
| Time | Clock synchronized by NTP. Agents reject differences larger than 5 minutes. |
| Internet egress | During installation and every platform upgrade: HTTPS to `github.com`, `ghcr.io`, Docker Hub, PyPI and the npm registry, to download the code and build the images. Always: HTTPS to `dl.segark.com`, to download agent packages and detection content. See [Ports and firewall](rede/portas-e-firewall.md#saida-instalacao). |

## What runs on the server {#o-que-roda-no-servidor}

| Service | Role | Memory limit |
|---|---|---|
| PostgreSQL 15 | Devices, users, policies, actions and audit | 2 GB |
| ClickHouse 24.3 | Telemetry and alerts (data lake) | 4 GB |
| Gateway | Receives the agents | 1 GB (2 vCPUs) |
| API | Serves the console | 768 MB (1 vCPU) |
| Signer | Signs policies, actions and updates | 256 MB |
| nginx, relay, version sync | TLS edge and support services | 256 MB each |

The memory limits add up to about **9 GB**, not counting the operating system.

## Sizing {#dimensionamento}

:::caution[Being validated]
We have not published official CPU, memory and disk numbers per fleet size yet. Internal load testing showed that above about 9,000 telemetry rows per second, write latency goes over 1 second. Measure on your hardware before sizing for production.
:::

| Fleet | vCPU | RAM | Disk (90-day retention) |
|---|---|---|---|
| Pilot, up to 50 endpoints | _to be defined_ | _to be defined_ | _to be defined_ |
| Up to 500 endpoints | _to be defined_ | _to be defined_ | _to be defined_ |

Use SSD for the ClickHouse volume and keep the backup volume on another disk.

## Before you continue {#antes-de-seguir}

- [ ] x86_64 or arm64 server with Docker and Compose v2
- [ ] Gateway DNS name created
- [ ] NTP working
- [ ] HTTPS egress allowed to `dl.segark.com` and, during installation, to `github.com`, `ghcr.io`, Docker Hub, PyPI and the npm registry
- [ ] License generated in the SEGARK portal
