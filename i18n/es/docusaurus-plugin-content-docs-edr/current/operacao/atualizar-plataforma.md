---
title: Actualizar la plataforma
sidebar_position: 11
description: Paso a paso para llevar la plataforma de SEGARK EDR a una versión nueva, con respaldo, cambio del firmador y verificación, y cómo volver a la versión anterior.
---

# Actualizar la plataforma

Esta página trata sobre la plataforma (consola, API, gateway, firmador). El agente y el contenido de detección tienen su propio ciclo, descrito en [Actualizaciones](operacao/atualizacoes.md).

Cada versión es una etiqueta `vX.Y.Z` del repositorio [segark-edr](https://github.com/SEGARK-oficial/segark-edr). Antes de empezar, lee la entrada de la versión en el [historial de actualizaciones](changelog.md) y en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md): indica qué cambia y qué hacer antes de actualizar.

Todos los comandos se ejecutan en la carpeta `deploy/` de la instalación. El ejemplo actualiza de la `v1.0.0` a la `v1.0.1`: sustituye por los números de tu actualización.

## 1. Hacer un respaldo {#1-fazer-um-backup}

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

Anota el SHA-256 que imprime el script. Ese respaldo es el camino de regreso si algo sale mal. Detalles en [Respaldo y restauración](operacao/backup.md).

## 2. Cambiar a la versión nueva {#2-trocar-para-a-versão-nova}

```bash
git fetch --tags && git checkout v1.0.1
git diff v1.0.0 v1.0.1 -- .env.example
```

El `.env` y la carpeta `pki/out` no forman parte del repositorio: el `checkout` no los toca. El `git diff` muestra las configuraciones nuevas de la versión. Si aparece alguna, cópiala al `.env`.

## 3. Construir las imágenes nuevas {#3-montar-as-imagens-novas}

```bash
docker build -t openedr/backend:dev ../backend
docker compose build nginx
```

El segundo comando construye la imagen de la consola.

## 4. Cambiar la imagen del firmador {#4-trocar-a-imagem-do-assinador}

```bash
sed -i "s|^SIGNER_IMAGE=.*|SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1|" .env
docker pull "$(sed -n 's/^SIGNER_IMAGE=//p' .env | tail -n 1)"
```

Cambia la línea `SIGNER_IMAGE`, no agregues otra al final del `.env`. Un firmador antiguo junto a una API nueva rechaza lo que ella le pide firmar. Si fijas la imagen por el digest, usa el digest de las notas de la release.

## 5. Levantar la versión nueva {#5-subir-a-versão-nova}

```bash
docker compose stop signer
docker compose up -d
```

El firmador antiguo se detiene antes. El `up -d` ejecuta primero la migración de la base de datos y después levanta todos los servicios.

## 6. Verificar {#6-conferir}

```bash
docker compose ps                                   # todos "healthy" ou "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API pronta
```

Los agentes se reconectan solos. Abre la consola y revisa los dispositivos y las alertas recientes.

## Volver a la versión anterior {#voltar-à-versão-anterior}

Las imágenes pueden retroceder, pero la base de datos no siempre: la migración de la versión nueva puede no tener vuelta atrás. El regreso seguro es:

1. Volver a la etiqueta anterior (`git checkout v1.0.0`), construir las imágenes y cambiar la `SIGNER_IMAGE` como en los pasos 3 y 4.
2. Restaurar el respaldo hecho en el paso 1, como en [Respaldo y restauración](operacao/backup.md#restaurar).

## De 1.0.0 a 1.0.1 {#de-100-para-101}

- Las líneas `OPENEDR_AGENT_RELEASE_INDEX_URL` y `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` con los canales `stable` de `dl.segark.com`, que la versión anterior de esta guía indicaba completar, siguen siendo aceptadas. Puedes borrarlas: la 1.0.1 ya usa esos canales sin configuración.
- Si el `.env` tiene `OPENEDR_AGENT_RELEASE_GITHUB_REPO` completada, borra la línea: la 1.0.1 no arranca con ella.
- La versión anterior de esta guía descartaba las semillas de las claves de reserva del firmador. Si tu instalación siguió esa guía, las semillas no se guardaron: habla con soporte antes de necesitar cambiar una clave de firma.
- Si `nginx` queda reiniciándose, define `OPENEDR_NGINX_USER` como en el paso 3 de la [instalación](instalacao/plataforma.md).
