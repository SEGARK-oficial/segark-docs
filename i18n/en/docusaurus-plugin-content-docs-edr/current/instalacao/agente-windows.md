---
title: Windows agent
sidebar_position: 4
description: "SEGARK EDR Windows agent in pre-release: what the MSI already covers (ETW, AMSI, quarantine, isolation) and how to install it for lab evaluation."
---

# Windows agent

:::warning[Pre-release: for evaluation only]
The Windows agent currently ships only in pre-release versions, with an MSI installer. There is no stable version, and it has not yet been validated on a customer host. Use it in a lab, not in production.
:::

## What already exists {#o-que-já-existe}

The MSI installs the agent in **user mode**:

- telemetry through ETW;
- script inspection through AMSI;
- file scanning and quarantine;
- network isolation through Windows Firewall;
- [behavioral engine](operacao/deteccao-comportamental.md) in shadow and alert mode, using the same policy as Linux (no automatic response);
- [PE machine learning model](operacao/machine-learning.md), alert only.

**Kernel protection is not available yet**: the agent driver has only a test signature, and the MSI in pre-release versions does not install it.

Tested in the lab and in continuous integration: Windows 11, Windows Server 2022, and Windows Server 2025. x64 only.

## Install for evaluation {#instalar-para-avaliação}

You need the administrator role in the console.

1. In the console, open **Deployment** and choose **Windows**.
2. On the **Windows agent** card, check the selected version and click **Download MSI**. The card shows the file's SHA-256 and any pending items.
3. On the **Install the agent on Windows** card, click **Get the install command**. To choose the enrollment token, the expiry, and the usage limit, open **Versions, links, and advanced deployment options**, use the **Custom msiexec line (token, expiry, and limit)** card, and click **Generate install command**. The console shows the `msiexec` line only once: copy it before closing.
4. On the host, open an elevated prompt (Administrator) in the MSI folder and paste the line.

The MSI is the same for all customers and carries no credential. The tenant, group, and tags come from the link, and each host receives a single-use enrollment credential. The installer pins the gateway certificate and does not use the system certificate authorities.

If anything fails, the MSI rolls back the installation. The reason is in the log that the line itself writes, in the folder where you ran it; the token is not written to the log.

For multiple machines, distribute the MSI with your software distribution tool and use the same line. When you revoke the link in the console, new installations using it stop working; agents already installed keep running.

The host must be able to reach the gateway on the agent port, as on Linux. See [Ports and firewall](rede/portas-e-firewall.md).
