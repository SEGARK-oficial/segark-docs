---
title: Requisitos de los endpoints
sidebar_position: 2
description: Distribuciones, kernels y arquitecturas compatibles con el agente Linux de SEGARK EDR, qué cambia en kernels antiguos o sin BTF y la situación del agente Windows.
---

# Requisitos de los endpoints

## Linux {#linux}

| Ítem | Requisito |
|---|---|
| Arquitectura | `x86_64` o `aarch64` |
| Init | systemd como PID 1 |
| Biblioteca C | glibc 2.17 o más nueva (musl, como en Alpine, no es compatible) |
| Kernel | 4.18 o más nuevo, **con BTF** (`/sys/kernel/btf/vmlinux`) |
| Recomendado | kernel 5.11 o más nuevo, cgroup v2 y nftables (mira las [restricciones en los kernels antiguos](#restrições-medidas-em-kernels-antigos)) |
| Disco | 2048 MiB libres en el sistema de archivos de `/opt`. El instalador lo verifica y se detiene si falta espacio |
| Acceso | `root` o `sudo` para instalar |

El sensor usa eBPF: no hay módulo de kernel que compilar, y el agente sigue funcionando cuando se actualiza el kernel.

Para verificar un host antes de instalar:

```bash
uname -r -m                          # kernel e arquitetura
ls -l /sys/kernel/btf/vmlinux        # BTF presente?
stat -fc %T /sys/fs/cgroup           # cgroup2fs = cgroup v2; tmpfs = v1 ou híbrido
df -m /opt                           # espaço livre no /opt, em MiB
```

### Distribuciones {#distribuições}

| Situación | Distribuciones |
|---|---|
| Probadas (`x86_64`) | Ubuntu 22.04, 24.04 y 26.04 · Debian 11 y 12 · Rocky Linux 9 · Amazon Linux 2023 · openSUSE Leap 15.6 · Proxmox VE |
| Probadas (`aarch64`) | Ubuntu 24.04 |
| Probadas, con restricciones | Ubuntu 20.04 · Red Hat Enterprise Linux 8.10 · Rocky Linux 8 |
| No probadas | Red Hat Enterprise Linux 9 (compatible en binario con Rocky Linux 9) · otras distribuciones `aarch64` |
| No compatibles | Debian 10 · CentOS/RHEL 7 |

Las pruebas son manuales y no constituyen una certificación.

### Restricciones medidas en kernels antiguos {#restrições-medidas-em-kernels-antigos}

Medido con el agente actual, en un host real: Red Hat Enterprise Linux 8.10 (kernel 4.18) y Ubuntu 20.04 (kernel 5.4). Rocky Linux 8 usa el mismo kernel que RHEL 8: planifica con las mismas restricciones.

En los dos sistemas el agente se instala y el [motor de comportamiento](operacao/deteccao-comportamental.md) corre en sombra y alerta. Lo que queda fuera:

| | RHEL 8.10 / Rocky Linux 8 (4.18) | Ubuntu 20.04 (5.4) |
|---|---|---|
| Eventos de archivo y de montaje del sensor | **No**: el kernel anterior a 5.11 no tiene la función que usa el sensor | **No**, por el mismo motivo |
| Red en el sensor | **Reducida**: con cgroup v1, el valor por defecto de RHEL 8, los ganchos de red por cgroup no se adjuntan | **Reducida**: con cgroup híbrido, el valor por defecto de Ubuntu 20.04, los mismos ganchos no se adjuntan |
| Efecto en la detección | Las reglas que dependen de la conexión TCP, como las de shell reverso, no se disparan. La recolección de DNS y de TLS por esos ganchos queda fuera | Igual. También quedan fuera la captura de TLS en IPv6 y una de las detecciones de alteración de archivos |
| Autoprotección del agente | **Reducida**: en la medición, el bloqueo en el kernel no se cargó en este kernel. El agente solo bloquea la escritura común en sus propios archivos; el resto (señales, detención, inyección) genera alerta, sin bloqueo | **Reducida**, igual: el kernel 5.4 no tiene cómo denegar la manipulación |
| Disco | Algunas imágenes de nube de RHEL 8 dejan `/` con 2 GB en LVM, y `/opt` queda dentro de él: el instalador reprueba por falta de espacio. Amplía el volumen antes de instalar | — |

Hay correcciones en curso para los eventos de archivo y de montaje y para la red en cgroup híbrido. Esta página cambiará cuando salgan en una versión.

Para ver cuántos programas del sensor subieron en un host, mira [Cobertura del sensor](solucao-de-problemas/agente-linux.md#cobertura-do-sensor).

### Kernel sin BTF {#kernel-sem-btf}

Sin BTF el instalador se detiene con el código `39` y no instala nada. Puedes:

1. actualizar a un kernel con BTF (el camino recomendado);
2. proporcionar el archivo BTF del kernel exacto con `SENSOR_BTF_PATH=/caminho/arquivo`;
3. instalar sin el sensor eBPF con `--allow-degraded`. En ese modo el agente tiene visibilidad reducida.

## Windows {#windows}

El agente Windows está en **pre-release**: las versiones de prelanzamiento traen el instalador MSI, pero no hay versión estable, y la protección en kernel aún no está disponible. Solo x64. Mira [Agente Windows](instalacao/agente-windows.md).
