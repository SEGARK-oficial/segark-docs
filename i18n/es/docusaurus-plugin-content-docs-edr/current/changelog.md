---
title: Historial de cambios
sidebar_position: 99
description: Novedades, correcciones y cambios incompatibles de cada versión de la plataforma de SEGARK EDR, con la imagen del firmador y el enlace a las notas.
---

# Historial de cambios

Aquí está el resumen de cada versión de la plataforma. La lista completa de cambios está en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) del repositorio y en cada [release](https://github.com/SEGARK-oficial/segark-edr/releases).

Cuando corresponda, cada entrada incluye:

- **Novedades**
- **Correcciones**
- **Cambios incompatibles**, con lo que hay que hacer antes de actualizar

La hoja de ruta está en la página [Versiones](https://www.segark.com/releases#edr) del sitio. Para instalar una versión nueva, siga [Actualizar la plataforma](operacao/atualizar-plataforma.md) (en portugués).

## 1.0.1 (2026-12-03)

- Imágenes de la plataforma y del firmador para `x86_64` y `arm64`. Firmador: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- El servidor de distribución (`dl.segark.com`, pistas estables) y las claves de release de SEGARK vienen integrados en la plataforma: ya no hay dirección de índice ni clave que configurar. Las únicas opciones son las pistas beta, u `off` en una red aislada.
- La [instalación](instalacao/plataforma.md) guarda las semillas de las claves de reserva del firmador en el archivo `signer-keys.offline`, para llevarlo a la bóveda. También edita las líneas del `.env` en lugar de duplicarlas y define `OPENEDR_NGINX_USER`, para que nginx pueda leer la clave del certificado en Linux.
- Procedimiento de [actualización de la plataforma](operacao/atualizar-plataforma.md) (en portugués), con lo que hay que hacer al venir de la 1.0.0.
- Notas completas: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03)

- Primera versión pública del código fuente de la plataforma, en el repositorio [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), bajo la Elastic License 2.0.
- Firmador: imagen `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Notas completas: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
