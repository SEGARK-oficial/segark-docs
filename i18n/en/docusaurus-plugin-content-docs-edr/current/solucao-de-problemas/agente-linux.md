---
title: Linux agent
sidebar_position: 1
description: Installer exit codes, diagnostics, sensor coverage, behavioral engine, and common problems with the Linux agent.
---

# Troubleshooting: Linux agent

## First step: the diagnostic bundle {#primeiro-passo-o-pacote-de-diagnóstico}

```bash
sudo /opt/sensor-spl/bin/sensor-diagnose
```

It generates a bundle in `/var/lib/sensor-spl/diagnose` with configuration, state, versions, and the last lines of the journal. This is the file support will ask for. It is also generated automatically when the installation fails, and you can collect it from the console with the **Collect diagnostics** action.

Other useful commands:

```bash
systemctl status 'sensor-*'                                          # estado dos serviços
journalctl -u 'sensor-*' --since '1 hour ago'                        # logs recentes
sudo /opt/sensor-spl/bin/sensor-installer verify                     # confere os arquivos instalados
sudo /opt/sensor-spl/bin/sensor-installer preflight                  # reavalia os requisitos do host
sudo /opt/sensor-spl/bin/sensor-updater status --config /etc/sensor-spl/updater.json
```

## Installer exit codes {#códigos-de-saída-do-instalador}

| Code | Cause | What to do |
|---|---|---|
| `1` | Not Linux | — |
| `2` | Did not run as root | Run with `sudo` |
| `5` | Less than 2048 MiB free on the file system of `/opt` | See [Low space on /opt](#pouco-espaço-no-opt) |
| `9` | Unsupported architecture, or no version published for it | Check `uname -m`: only `x86_64` and `aarch64` |
| `13` | Integrity failure (hash or signature) | Do not retry. Generate a new command; if it repeats, contact support |
| `21` | glibc older than 2.17 | System too old |
| `29` | PID 1 is not systemd | Not supported |
| `30` | A command is missing (`curl`/`wget`, `tar`, `sha256sum`…) | Install what the message indicates |
| `31` | Low disk space | Free up space in the temporary directory |
| `33` | Platform unreachable or link refused | See below |
| `38` | Kernel without eBPF sensor support (older than 4.18) | Update the kernel or use `--allow-degraded` |
| `39` | Kernel without BTF | See [Endpoint requirements](requisitos/endpoints.md#kernel-sem-btf) |

### Code 33 {#código-33}

The message states the exact cause. The most common ones:

- **DNS or connection refused**: the host cannot reach the gateway. Test `nc -vz edr.suaempresa.com.br 9080` and check the firewall ([Ports and firewall](rede/portas-e-firewall.md)).
- **TLS or pin**: a proxy is inspecting TLS along the path, or the gateway certificate was replaced without updating the pins.
- **Link expired, revoked, or already used**: generate another command. Each download installs only one host.
- **No license seat** (HTTP 409): the license reached its limit. Free up seats or expand the license in the portal.

### Low space on /opt {#pouco-espaço-no-opt}

The installer requires 2048 MiB free on the file system where `/opt` lives. The message says how much there is:

```text
disk: 1389 MiB livres em /opt; necessário 2048 MiB
```

Some RHEL 8 cloud images leave `/` with 2 GB on LVM, and `/opt` sits on it. Check and expand the volume before installing:

```bash
df -m /opt                      # espaço livre, em MiB, e o volume onde o /opt está
sudo vgs                        # espaço livre em cada grupo de volumes (VFree)
sudo lvs                        # nome do grupo e do volume
```

If the volume group has free space, expand the volume and the file system in one step, using the names that `lvs` showed:

```bash
sudo lvextend -r -L +4G /dev/<grupo>/<volume>
```

If the group has no space, add a disk to the group or mount a dedicated volume at `/opt`. Then run the installation again; if code `33` says the link was already used, generate another command in the console.

## The host does not show as online {#o-host-não-aparece-online}

1. `systemctl status sensor-agentd`: is the service running?
2. `journalctl -u sensor-agentd -n 100`: look for connection or certificate errors.
3. Check the time: `timedatectl`. A difference greater than 5 minutes drops the session.
4. Test the agent port from the host.

## High CPU usage {#consumo-alto-de-cpu}

Programs that touch many files (backup, compilation, databases) generate a lot of events. Create path exclusions in the policy of the group for those servers, always in audit mode first.

## Sensor coverage {#cobertura-do-sensor}

The eBPF sensor loads a set of programs into the kernel. On an old kernel, some of them do not load, and the sensor continues with the rest: the host stays online but sees less.

In the console: device, **Diagnostics** tab, **Agent health** card, **eBPF sensor** row, with **Loaded programs** and **Attached programs**.

On the host, the sensor records coverage at each start:

```bash
journalctl -u sensor-ebpf -b -o cat | grep -E '^\[(COVERAGE|COVERAGE-WARN|PROBE)\]'
```

How to read it:

- `[COVERAGE]` shows the totals: `programs` (the expected ones), `loaded`, `attached`, `skipped` (usually for features that only load when an enabled rule uses them: this is normal), `load_failed`, and `attach_failed`.
- `[COVERAGE-WARN]` lists each program that did not load, with the reason. Without this line, everything expected loaded.
- `[PROBE] variante=` tells the event channel: `Ringbuf` on newer kernels, `Compat` on those without ring buffer (Ubuntu 20.04, for example).

Common causes, based on what appears in the reason:

| In the reason | Cause | What changes |
|---|---|---|
| `file`: `nenhuma variante de 'file' utilizavel`; `mount`: `failed to create map` | Kernel without per-task storage (`BPF_MAP_TYPE_TASK_STORAGE`, from 5.11): RHEL/Rocky 8, Ubuntu 20.04 | No file and mount events from the sensor |
| `bpf_prog_attach failed` in `dns`, `tls`, `sock`, or `cgroup_connect4`/`cgroup_connect6` | cgroup v1 or hybrid | Reduced network visibility: rules that depend on the TCP connection do not fire |
| `perf_event_open do uprobe negado (EACCES)` | The sensor unit lost the capability to attach uprobes (a local drop-in, for example) | No authentication (PAM) events |

To find out which cgroup the host uses:

```bash
stat -fc %T /sys/fs/cgroup      # cgroup2fs = v2; tmpfs = v1 ou híbrido
ls -d /sys/fs/cgroup/unified    # existe no modo híbrido
```

What each restriction means per system is in [Endpoint requirements](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos). If a host on a new kernel shows programs that do not load, generate the [diagnostic bundle](#primeiro-passo-o-pacote-de-diagnóstico) and contact support.

## Behavioral engine {#motor-comportamental}

The state of each host's [behavioral engine](operacao/deteccao-comportamental.md) appears on the device, **Activity › Timeline** tab, **Behavioral engine (shadow mode)** card. It shows what the agent reports in its status: effective mode and policy mode, loaded rules, rejected policies, dropped events and observations, failures.

On the host:

```bash
journalctl -u sensor-ebpf -o cat | grep '\[COMPORTAMENTO\]' | tail -n 20
```

At startup the sensor logs the bundle and the mode, for example `[COMPORTAMENTO] pacote builtin:<id> (… regras Linux); modo off pela política`. With shadow mode on, you see `[COMPORTAMENTO] motor em sombra: … regras Linux`.

| On the card | Likely cause | What to do |
|---|---|---|
| "The agent has not reported the behavioral engine state yet" | Agent older than the engine | [Update the agent](operacao/atualizacoes.md) |
| **Policy mode** Off, although the published version is in Shadow | The policy has not reached the host yet, or was rejected | Check **Applied policy** and **Rejected policies** on the same card. After receiving the policy, the sensor applies it within a few seconds |
| **Rejected policies** greater than zero | The agent rejected an engine policy version and kept the previous one | Collect the diagnostics and contact support |
| **Rules in alert / with mode in another version**: the second number greater than zero | A promoted rule changed version in the bundle and went back to shadow | [Promote the new version](operacao/deteccao-comportamental.md#quando-uma-regra-muda-de-versão) with a new measurement |
| **Observations emitted / dropped**: drops growing | A noisy rule hit the cap of 60 per minute on the host | See the per-rule count on the same card and [turn the rule off](operacao/deteccao-comportamental.md#2-desligar-uma-regra-ruidosa) if needed |
| **Events evaluated / dropped (queue full)**: drops growing | The host generates more events than the engine can evaluate | Collect the diagnostics and contact support |
| **Contained engine failures** greater than zero | The engine failed and restarted empty. After 5 failures it stays off until the sensor restarts | Collect the diagnostics and contact support |
| A rule never fires on an old kernel | The sensor does not receive the events it depends on | See [sensor coverage](#cobertura-do-sensor) |
