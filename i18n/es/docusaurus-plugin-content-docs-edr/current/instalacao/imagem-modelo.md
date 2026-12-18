---
title: Imagen modelo (golden image)
sidebar_position: 5
description: Prepara una imagen modelo de VM con el agente Linux y prepare-image, para que cada copia se registre en el primer arranque como un dispositivo nuevo del tenant.
---

# Imagen modelo (golden image)

Una imagen modelo es una máquina que se prepara una vez y se copia muchas veces: plantilla de VM, imagen de nube, máster de VDI. El agente en la imagen **nunca se registra**. Cada copia se registra en el primer arranque, como un dispositivo nuevo de tu tenant.

Sin esta preparación, todas las copias llevan la misma identidad del agente y la plataforma las trata como clones: solo una sigue hablando con la consola.

:::info[Versión del agente]
El flujo de abajo necesita el agente Linux **3.3.0-dev.776** o más nuevo. En versiones anteriores, la imagen que se vuelve a encender para mantenimiento se registra y las copias necesitan un `machine-id` regenerado a mano.
:::

## 1. Elegir el token de las copias {#1-escolher-o-token-das-cópias}

Cada copia se registra con un token que queda en la imagen. Usa un token **reutilizable**, con usos y vigencia suficientes para todas las copias:

| Credencial | ¿Sirve para la imagen? |
|---|---|
| Comando de una línea (enlace de instalación) | **No.** Es de un solo uso: instala la imagen, pero las copias no pueden reutilizarlo. |
| Archivo de onboarding de los paquetes deb/rpm | Para un lote de copias justo después de sellar: su token vale como máximo 7 días. |
| **Token de registro** | **Sí**, para una imagen que se queda meses en el catálogo. |

Para crear el token de registro: en la consola, en **Implantação** (Implantación), abre la sección **Tokens de registro (avançado)** (Tokens de registro, avanzado) y usa **Novo token de registro** (Nuevo token de registro). Elige:

- el **grupo** de las copias;
- un **límite de usos** de al menos el número de copias;
- una **vigencia** mayor que la vida de la imagen (hasta 365 días, limitada por la configuración **Validade máxima dos tokens de instalação** (Vigencia máxima de los tokens de instalación)).

Copia el token y guárdalo en la imagen en un archivo que solo root pueda leer:

```bash
sudo install -m 0600 /dev/null /root/imagem.token
sudoedit /root/imagem.token        # cole o token e salve
```

## 2. Preparar y sellar la imagen {#2-preparar-e-selar-a-imagem}

1. [Instala el agente](instalacao/agente-linux.md) en la máquina que se convertirá en la imagen, como en cualquier host. Se registra una vez, lo que sirve para comprobar la instalación.
2. Sella la imagen:

   ```bash
   sudo /opt/sensor-spl/bin/sensor-installer prepare-image --enroll-token-file /root/imagem.token
   sudo rm -f /root/imagem.token
   sudo poweroff
   ```

3. Captura la imagen **sin volver a encender la máquina**.
4. En la consola, elimina el dispositivo de la máquina modelo: no vuelve a reportarse.

`prepare-image`:

- detiene el agente y borra su identidad (credencial, clave del dispositivo, colas);
- deja el token para las copias;
- registra quién es la imagen (nombre del host y las tarjetas de red), para que no se registre si se vuelve a encender;
- vacía `/etc/machine-id`, para que systemd genere uno nuevo en cada copia. Si tu herramienta de imágenes ya regenera el `machine-id` (sysprep, cloud-init, `virt-sysprep`), usa `--keep-machine-id`.

Si instalaste con el archivo de onboarding de los paquetes, puedes usar su token: `prepare-image --from-onboarding /etc/openedr-agent/onboarding.json`.

## 3. Primer arranque de cada copia {#3-primeiro-boot-de-cada-cópia}

Cada copia arranca con un `machine-id` propio, y el agente se registra con el token. En unos instantes aparece en la consola como un dispositivo nuevo, en el grupo del token.

| La máquina | El agente |
|---|---|
| Copia: otro nombre de host u otra tarjeta de red, con `machine-id` propio | Se registra y borra el token |
| Copia con el mismo `machine-id` de la imagen | **No se registra** hasta que se regenere el `machine-id`. Ejecuta `sudo systemd-machine-id-setup` con `/etc/machine-id` vacío, o deja que la herramienta de la nube lo regenere. El agente lo detecta en hasta 30 s. |
| La propia imagen, vuelta a encender | No se registra |

El agente se mantiene activo mientras espera, y `systemctl status sensor-agentd` indica el motivo.

## 4. Mantenimiento de la imagen {#4-manutenção-da-imagem}

Cuando se vuelve a encender para actualizar paquetes, la imagen sigue sin registrarse. El arranque genera otro `machine-id`, así que ejecuta `prepare-image` de nuevo antes de capturar.

La imagen sin registro no recibe actualizaciones del agente desde la consola: actualiza con el paquete (apt/dnf) o reinstala el agente antes de sellar.

Si el token vence o se revoca, las copias nuevas arrancan sin registrarse. Crea otro token, enciende la imagen, ejecuta `prepare-image` con él y captura de nuevo. Revocar el token no afecta a las copias ya registradas.

## Límites {#limites}

- **VDI no persistente** (la máquina vuelve a la imagen en cada cierre de sesión o arranque): cada arranque es una copia nueva y se vuelve un dispositivo nuevo. Elimina en la consola los dispositivos que queden sin conexión.
- **Windows:** esta guía es para el agente Linux.
- Una imagen capturada **sin** `prepare-image` lleva la misma identidad a todas las copias. La consola marca los clones y tú decides cuál se queda.
