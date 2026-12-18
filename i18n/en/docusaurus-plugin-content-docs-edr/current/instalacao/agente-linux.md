---
title: Install the Linux agent
sidebar_position: 3
description: Install the SEGARK EDR agent on Linux servers with the one-line command generated in the console, check the host registration, and learn how to uninstall.
---

# Install the Linux agent

The simplest way is the **one-line command** that the console generates. It downloads the agent from your own platform, verifies the signature, and registers the host.

## 1. Generate the command {#1-gerar-o-comando}

In the console, open **Deployment** (with **Linux** selected). There are two paths:

- **Quick:** on the **Install the agent on Linux** card, click **Get the install command**. The command is valid for up to 30 days, with no limit on installations: anyone who has it registers hosts in your tenant, so treat it as a secret. If it leaks, use **Invalidate all commands already generated** on the same card.
- **Custom**, to separate batches by group and tags, or to limit validity and downloads:
  1. Choose a **registration token**, or create one under **New registration token** (in the **Registration tokens (advanced)** section).
  2. Open **Versions, links, and advanced deployment options** and, on the **Custom command (token, validity, and limit)** card, give the link a name, choose the validity (from 1 to 720 hours, default 72), and, if you want, a download limit.
  3. Click **Generate install command**.

Copy the command (curl or wget).

:::caution[The command appears only once]
The platform stores only the hash of the link. If you lose the command, generate another one.
:::

![Deployment screen with the generated install command](/img/edr/agente-linux/gerar-comando.png)

## 2. Run it on the server {#2-rodar-no-servidor}

Paste the command into a terminal with `sudo`. To test first without changing anything, add `--dry-run` after `"$F"`:

```bash
... && sudo sh "$F" --dry-run; ...
```

The script checks the system (architecture, systemd, glibc, kernel, disk space), validates the package signature, installs, and waits up to 90 seconds for registration.

Each download carries a single-use credential: **run the command on each host**, and do not copy the downloaded file to other hosts.

| Option | Effect |
|---|---|
| `--dry-run` | Downloads and checks everything, without installing |
| `--no-start` | Installs without starting the agent |
| `--force` | Reinstalls |
| `--reconfigure` | Rewrites the agent's local configuration |
| `--allow-degraded` | Installs without the eBPF sensor on an unsupported kernel |

### Hosts without access to the gateway during installation {#hosts-sem-acesso-ao-gateway-na-instalação}

In **Deployment**, use **Download full installer**: a self-contained `.sh` with the packages for both architectures. Copy it to the host and run it with `sudo sh`.

## 3. Verify {#3-conferir}

```bash
systemctl status 'sensor-*'
sudo /opt/sensor-spl/bin/sensor-installer verify
```

In the console, the host appears under **Devices** as online.

![Device list with the hosts online](/img/edr/agente-linux/dispositivo-online.png)

## What stays on the host {#o-que-fica-no-host}

| Item | Path |
|---|---|
| Binaries | `/opt/sensor-spl/bin` |
| Configuration | `/etc/sensor-spl/` (`agentd.json`, `updater.json`, `isolation.json`) |
| State | `/var/lib/sensor-spl/` |
| Logs | `journalctl -u 'sensor-*'` and `/var/log/sensor-spl` |
| Services | `sensor-agentd`, `sensor-ebpf`, `sensor-fanotify`, `sensor-responder`, `sensor-isolation`, `sensor-updater` |

## Uninstall {#desinstalar}

```bash
sudo /opt/sensor-spl/bin/sensor-installer uninstall          # para os serviços, libera o isolamento e avisa a plataforma
sudo /opt/sensor-spl/bin/sensor-installer uninstall --purge  # também apaga configuração, estado e logs
```

Tamper protection requires a **maintenance token**, issued in the console for that host. This prevents someone with access to the server from removing the agent without leaving a trace.

If the installation fails, see [Agent troubleshooting](solucao-de-problemas/agente-linux.md).
