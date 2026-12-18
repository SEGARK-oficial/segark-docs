---
title: Endpoint requirements
sidebar_position: 2
description: Distributions, kernels and architectures supported by the SEGARK EDR Linux agent, what changes on old kernels or without BTF, and the status of the Windows agent.
---

# Endpoint requirements

## Linux {#linux}

| Item | Requirement |
|---|---|
| Architecture | `x86_64` or `aarch64` |
| Init | systemd as PID 1 |
| C library | glibc 2.17 or newer (musl, as in Alpine, is not supported) |
| Kernel | 4.18 or newer, **with BTF** (`/sys/kernel/btf/vmlinux`) |
| Recommended | kernel 5.11 or newer, cgroup v2 and nftables (see [restrictions on old kernels](#restrições-medidas-em-kernels-antigos)) |
| Disk | 2048 MiB free on the `/opt` filesystem. The installer checks and stops if there is not enough space |
| Access | `root` or `sudo` to install |

The sensor uses eBPF: there is no kernel module to compile, and the agent keeps working when the kernel is updated.

To check a host before installing:

```bash
uname -r -m                          # kernel e arquitetura
ls -l /sys/kernel/btf/vmlinux        # BTF presente?
stat -fc %T /sys/fs/cgroup           # cgroup2fs = cgroup v2; tmpfs = v1 ou híbrido
df -m /opt                           # espaço livre no /opt, em MiB
```

### Distributions {#distribuições}

| Status | Distributions |
|---|---|
| Tested (`x86_64`) | Ubuntu 22.04, 24.04 and 26.04 · Debian 11 and 12 · Rocky Linux 9 · Amazon Linux 2023 · openSUSE Leap 15.6 · Proxmox VE |
| Tested (`aarch64`) | Ubuntu 24.04 |
| Tested, with restrictions | Ubuntu 20.04 · Red Hat Enterprise Linux 8.10 · Rocky Linux 8 |
| Not tested | Red Hat Enterprise Linux 9 (binary-compatible with Rocky Linux 9) · other `aarch64` distributions |
| Not supported | Debian 10 · CentOS/RHEL 7 |

Tests are manual and are not a certification.

### Restrictions measured on old kernels {#restrições-medidas-em-kernels-antigos}

Measured with the current agent, on a real host: Red Hat Enterprise Linux 8.10 (kernel 4.18) and Ubuntu 20.04 (kernel 5.4). Rocky Linux 8 uses the same kernel as RHEL 8: plan for the same restrictions.

On both systems the agent installs and the [behavioral engine](operacao/deteccao-comportamental.md) runs in shadow mode and raises alerts. What is left out:

| | RHEL 8.10 / Rocky Linux 8 (4.18) | Ubuntu 20.04 (5.4) |
|---|---|---|
| Sensor file and mount events | **No**: a kernel below 5.11 lacks the feature the sensor uses | **No**, for the same reason |
| Sensor networking | **Reduced**: with cgroup v1, the RHEL 8 default, the per-cgroup network hooks do not attach | **Reduced**: with hybrid cgroup, the Ubuntu 20.04 default, the same hooks do not attach |
| Effect on detection | Rules that depend on the TCP connection, such as reverse shell rules, do not fire. DNS and TLS collection through those hooks is left out | Same. IPv6 TLS capture and one of the file-change detections are also left out |
| Agent self-protection | **Reduced**: in testing, kernel-level blocking did not load on this kernel. The agent only blocks ordinary writes to its own files; the rest (signals, stop, injection) raises an alert, without blocking | **Reduced**, same: kernel 5.4 has no way to deny tampering |
| Disk | Some RHEL 8 cloud images leave `/` at 2 GB on LVM, and `/opt` lives on it: the installer fails for lack of space. Grow the volume before installing | — |

Fixes are in progress for file and mount events and for networking on hybrid cgroup. This page will change when they ship in a release.

To see how many sensor programs came up on a host, see [Sensor coverage](solucao-de-problemas/agente-linux.md#cobertura-do-sensor).

### Kernel without BTF {#kernel-sem-btf}

Without BTF, the installer stops with code `39` and installs nothing. You can:

1. update to a kernel with BTF (the recommended path);
2. provide the exact kernel's BTF file with `SENSOR_BTF_PATH=/caminho/arquivo`;
3. install without the eBPF sensor using `--allow-degraded`. In this mode the agent has reduced visibility.

## Windows {#windows}

The Windows agent is in **pre-release**: pre-release versions ship the MSI installer, but there is no stable version, and kernel-level protection is not yet available. x64 only. See [Windows agent](instalacao/agente-windows.md).
