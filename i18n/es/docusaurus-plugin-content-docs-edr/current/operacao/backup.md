---
title: Backup y restauración
sidebar_position: 9
description: "Backup cifrado de la plataforma de SEGARK EDR: qué queda fuera y va a la bóveda (.env, pki/out), copia fuera del servidor y restauración en una pila vacía."
---

# Backup y restauración

El backup incluye la base de datos (PostgreSQL), la telemetría y las alertas (ClickHouse) y la pista de auditoría, con un manifiesto SHA-256. Contiene datos sensibles: **cífralo siempre y guárdalo fuera del servidor**.

## Qué queda fuera del backup {#o-que-fica-fora-do-backup}

`backup.sh` no copia los ítems de abajo. Sin el `.env` y la carpeta `pki/out`, la restauración no devuelve la plataforma:

| Qué | Para qué sirve | Dónde guardarlo |
|---|---|---|
| `deploy/.env` | Secretos de la base de datos, de las sesiones y del MFA, y las claves del firmador. Sin la `OPENEDR_MFA_KEY` original, todos los usuarios vuelven a registrar el autenticador. | Bóveda, después de la instalación y de cada cambio |
| `deploy/pki/out` (`server.key`, `reserve.key`, `ca.key`, certificados) | Los agentes fijan la `server.key`. Sin ella, ningún agente se conecta a la plataforma restaurada. | Bóveda. Mira [Certificado del gateway](operacao/certificado.md) |
| `signer-keys.offline` | Semillas de las claves de reserva del firmador. | Bóveda. No debe existir en el servidor |
| Volumen `openedr_collected-files` | Archivos recolectados de los hosts por acciones de respuesta. | Cópialo con el mismo cuidado que la base de datos |

El volumen de paquetes del agente también queda fuera. Después de restaurar, la plataforma vuelve a descargar las versiones del servidor de distribución.

## Preparar la clave (una vez, fuera del servidor) {#preparar-a-chave-uma-vez-fora-do-servidor}

En una máquina que no sea el servidor de la plataforma:

```bash
./backup/gen-backup-recipient.sh ~/segark-edr-backup-key
```

El script genera `backup-recipient.key` (protegida con contraseña) y `backup-recipient.crt`. Copia al servidor **solo** `backup-recipient.crt`, por ejemplo en `deploy/backup-recipient.crt`. La clave privada nunca debe quedar en el servidor de la plataforma.

## Hacer el backup {#fazer-o-backup}

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

El resultado es un archivo `<fecha>.tar.cms` (cifrado) y el `<fecha>.tar.cms.sha256`. La copia en texto claro se borra al final. `--copy-to` acepta una carpeta local (otro disco, un recurso compartido montado) o `usuario@host:/ruta` por SSH, y verifica la copia con el SHA-256.

Prográmalo en cron o en un timer de systemd. En cada ejecución, anota el SHA-256 que imprime el script en un lugar fuera del servidor: se pide en la restauración.

También puedes definir `BACKUP_RECIPIENT_CERT` y `BACKUP_COPY_TO` en el `.env` en vez de pasar las opciones.

## Restaurar {#restaurar}

La restauración se hace en una pila vacía, con la misma versión de la plataforma que hizo el backup.

1. En un servidor nuevo, descarga la misma versión y monta las imágenes (pasos 1 y 2 de la [instalación](instalacao/plataforma.md), hasta el `docker pull` del firmador). **No** ejecutes `gen-secrets`, `gen-keys` ni `gen-server-cert.sh`.
2. Devuelve el `.env` y la carpeta `pki/out` desde la bóveda a `deploy/`. Ejecuta `chmod 600 .env`.
3. Levanta la pila, **sin** ejecutar el `bootstrap`:

   ```bash
   docker compose up -d
   ```

4. Trae la clave privada del backup al servidor solo durante la restauración y restaura:

   ```bash
   ./backup/restore.sh --decrypt-with /caminho/seguro/backup-recipient.key \
       --expect-sha256 <SHA-256 anotado no backup> /var/backups/segark-edr/<data>.tar.cms
   ```

   El script pide la contraseña de la clave. Rechaza el archivo si el SHA-256 o el manifiesto no coinciden.

5. Verifica la pista de auditoría:

   ```bash
   docker compose run --rm migrate python -m openedr.cli verify-audit
   ```

6. Borra la clave privada del servidor.

Los agentes retoman la sesión solos, sin nuevo registro.

Un backup sin cifrar (hecho sin `--encrypt-to`) es una carpeta y se restaura con `./backup/restore.sh /var/backups/segark-edr/<data>`.

:::caution[Restaurar en el mismo servidor]
La pila debe estar vacía. `docker compose down -v` borra todos los volúmenes de la pila, incluido el de archivos recolectados: copia ese volumen antes. Después sigue desde el paso 3.
:::
