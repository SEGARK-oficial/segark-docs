---
title: Overview · SEGARK EDR
sidebar_label: Overview
slug: /
sidebar_position: 1
description: What SEGARK EDR is, how the platform and the agent fit together, how data flows, the free license for up to 50 endpoints and where to start.
---

# SEGARK EDR

SEGARK EDR detects attacks on servers, helps you investigate what happened and responds on the host itself: it isolates the host, kills processes and quarantines files. It runs entirely in your environment.

This documentation is for the people who install and operate it: system and network administrators and SecOps teams.

:::warning[Beta]
SEGARK EDR is in beta, in the early access program. Features marked as **lab** are off by default. The [Releases](https://www.segark.com/en/releases#edr) page shows the status of each feature.
:::

## The two parts {#as-duas-partes}

| Part | What it does | Where it runs |
|---|---|---|
| **Platform** | Web console, API and the gateway the agents connect to. Stores alerts, telemetry and the audit trail. | One of your servers, with Docker Compose. |
| **Agent** | Collects system events, detects threats by signature and by behavior, applies policies and runs response actions. | Each protected Linux server. The Windows agent is a pre-release, for evaluation only ([details](instalacao/agente-windows.md)). |

## How data flows {#como-os-dados-circulam}

- The agent connects to the platform over TLS, on the **agent port** (default `9080`). The platform never opens a connection to the agent.
- Alerts and telemetry stay on the platform, in your environment. Default retention is 90 days.
- The platform downloads agent packages and detection content updates from the SEGARK distribution server (`dl.segark.com`), authenticated by your license.
- Nothing from your environment is sent to SEGARK unless an administrator turns on [intelligence sharing](https://www.segark.com/en/privacy#inteligencia).

## Source code {#código-fonte}

The platform source code is published on GitHub at [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), under the Elastic License 2.0. Versions are listed under [Releases](https://github.com/SEGARK-oficial/segark-edr/releases) and the changes in each one are in [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md). The [installation](instalacao/plataforma.md) starts from that repository.

## License {#licença}

Every installation uses a SEGARK license, including the free one, which covers up to 50 endpoints. Create an account at [segark.com](https://www.segark.com), generate the license in the portal and import it in the console under **Administração › Licença** (Administration › License).

The license is what lets the platform download the agent and the detection content, with no configuration. Without an imported license, no agent can enroll and the platform downloads no agent version. Import the license before installing the first agent ([first login](instalacao/primeiro-acesso.md#licenca)).

Going over the seat limit only stops **new** agents from registering. Agents that are already registered stay protected.

## Where to start {#por-onde-começar}

1. Check the [server](requisitos/servidor.md) and [endpoint](requisitos/endpoints.md) requirements.
2. Open the [ports and firewall rules](rede/portas-e-firewall.md).
3. [Install the platform](instalacao/plataforma.md) and do the [first login](instalacao/primeiro-acesso.md).
4. [Install the agent](instalacao/agente-linux.md) on your servers.
5. Turn on [behavioral detection](operacao/deteccao-comportamental.md) in shadow mode on a pilot group and measure the noise before promoting rules to alerts.
