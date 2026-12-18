---
title: Instalar el agente Linux
sidebar_position: 3
description: Instala el agente de SEGARK EDR en servidores Linux con el comando de una línea generado en la consola, verifica el registro del host y consulta cómo desinstalar.
---

# Instalar el agente Linux

La forma más simple es el **comando de una línea** que genera la consola. Descarga el agente desde tu propia plataforma, verifica la firma y registra el host.

## 1. Generar el comando {#1-gerar-o-comando}

En la consola, abre **Implantación** (con **Linux** seleccionado). Hay dos caminos:

- **Rápido:** en la tarjeta **Instalar el agente en Linux**, haz clic en **Obtener el comando de instalación**. El comando es válido por hasta 30 días, sin límite de instalaciones: quien lo tenga registra hosts en tu tenant, así que trátalo como un secreto. Si se filtra, usa **Invalidar todos los comandos ya generados** en la misma tarjeta.
- **Personalizado**, para separar lotes por grupo y tags, o para limitar la vigencia y las descargas:
  1. Elige un **token de registro**, o crea uno en **Nuevo token de registro** (en la sección **Tokens de registro (avanzado)**).
  2. Abre **Versiones, enlaces y opciones avanzadas de implantación** y, en la tarjeta **Comando personalizado (token, vigencia y límite)**, ponle un nombre al enlace, elige la vigencia (de 1 a 720 horas, por defecto 72) y, si quieres, un límite de descargas.
  3. Haz clic en **Generar comando de instalación**.

Copia el comando (curl o wget).

:::caution[El comando aparece una sola vez]
La plataforma guarda solo el hash del enlace. Si pierdes el comando, genera otro.
:::

![Pantalla Implantación con el comando de instalación generado](/img/edr/agente-linux/gerar-comando.png)

## 2. Ejecutar en el servidor {#2-rodar-no-servidor}

Pega el comando en una terminal con `sudo`. Para probar antes sin cambiar nada, agrega `--dry-run` después de `"$F"`:

```bash
... && sudo sh "$F" --dry-run; ...
```

El script verifica el sistema (arquitectura, systemd, glibc, kernel, espacio en disco), valida la firma del paquete, instala y espera hasta 90 segundos por el registro.

Cada descarga lleva una credencial de un solo uso: **ejecuta el comando en cada host**, no copies el archivo descargado a otros.

| Opción | Efecto |
|---|---|
| `--dry-run` | Descarga y verifica todo, sin instalar |
| `--no-start` | Instala sin iniciar el agente |
| `--force` | Reinstala |
| `--reconfigure` | Reescribe la configuración local del agente |
| `--allow-degraded` | Instala sin el sensor eBPF en un kernel sin soporte |

### Hosts sin acceso al gateway durante la instalación {#hosts-sem-acesso-ao-gateway-na-instalação}

En **Implantación**, usa **Descargar instalador completo**: un `.sh` autocontenido con los paquetes de las dos arquitecturas. Cópialo al host y ejecútalo con `sudo sh`.

## 3. Verificar {#3-conferir}

```bash
systemctl status 'sensor-*'
sudo /opt/sensor-spl/bin/sensor-installer verify
```

En la consola, el host aparece en **Dispositivos** como online.

![Lista de dispositivos con los hosts online](/img/edr/agente-linux/dispositivo-online.png)

## Qué queda en el host {#o-que-fica-no-host}

| Elemento | Ruta |
|---|---|
| Binarios | `/opt/sensor-spl/bin` |
| Configuración | `/etc/sensor-spl/` (`agentd.json`, `updater.json`, `isolation.json`) |
| Estado | `/var/lib/sensor-spl/` |
| Logs | `journalctl -u 'sensor-*'` y `/var/log/sensor-spl` |
| Servicios | `sensor-agentd`, `sensor-ebpf`, `sensor-fanotify`, `sensor-responder`, `sensor-isolation`, `sensor-updater` |

## Desinstalar {#desinstalar}

```bash
sudo /opt/sensor-spl/bin/sensor-installer uninstall          # para os serviços, libera o isolamento e avisa a plataforma
sudo /opt/sensor-spl/bin/sensor-installer uninstall --purge  # também apaga configuração, estado e logs
```

La protección contra manipulación exige un **token de mantenimiento**, emitido en la consola para ese host. Esto impide que alguien con acceso al servidor elimine el agente sin dejar rastro.

Si la instalación falla, consulta [Solución de problemas del agente](solucao-de-problemas/agente-linux.md).
