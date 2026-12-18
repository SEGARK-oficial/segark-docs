---
title: Plataforma
sidebar_position: 2
description: "Solución de problemas de la plataforma de SEGARK EDR: salud de los servicios, logs y causas comunes como nginx reiniciándose, error 409 license_required y error 503."
---

# Solución de problemas: plataforma

## Salud de los servicios {#saúde-dos-serviços}

```bash
docker compose ps
curl -sk https://127.0.0.1:9443/api/health/ready     # API
```

| Verificación | Qué indica |
|---|---|
| `/health/ready` (gateway, dentro de la red de Docker) | PostgreSQL accesible. Los agentes pueden registrarse y recibir acciones |
| `/health/ready/datalake` (gateway, dentro de la red de Docker) | ClickHouse accesible. La telemetría se está grabando |
| `/api/health/ready` (API) | Consola funcionando |

## Logs {#logs}

```bash
docker compose logs --tail 200 gateway
docker compose logs --tail 200 api
```

Los logs son JSON, una línea por evento, con un identificador de solicitud. Las contraseñas y los tokens aparecen enmascarados.

## Problemas comunes {#problemas-comuns}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Un servicio no arranca y el log menciona un secreto | Secreto ausente, corto o de ejemplo en el `.env` | En una instalación nueva, genéralo con `gen-secrets` y reinicia. En una plataforma en uso, restituye el valor del `.env` guardado en la bóveda: cambiar la contraseña de la base de datos a mano impide que los servicios se conecten |
| `nginx` reiniciándose sin parar, consola y agentes sin respuesta | nginx no puede leer `pki/out/server.key` (permiso `0600`) | Define `OPENEDR_NGINX_USER` con el `uid:gid` del dueño de `pki/out`, como en el [paso 3 de la instalación](instalacao/plataforma.md#certificado), y ejecuta `docker compose up -d nginx`. Verifica con `docker compose logs nginx` |
| Los agentes no se registran, error `409 license_required` | Ninguna licencia importada, o licencia inválida o vencida | Importa la licencia en **Administración › Licencia**. Los agentes ya registrados no se ven afectados |
| **Implementación** muestra "No está listo" y ninguna versión del agente disponible | La licencia aún no fue importada, o la plataforma aún no descargó las versiones | Importa la licencia. Luego, en **Implementación › Versiones, enlaces y opciones avanzadas de implementación**, haz clic en **Sincronizar ahora** en la tarjeta **Importación automática de versiones** (o espera hasta 1 hora). Si no aparece ninguna versión, verifica el resultado en esa tarjeta, la salida HTTPS hacia `dl.segark.com` y `docker compose logs release-sync`. No hay dirección de descarga que configurar |
| Consola caída, agentes funcionando | Solo cayó la API | `docker compose logs api` y `docker compose up -d api` |
| Los agentes reciben error 503 | ClickHouse caído o sin disco | Los agentes guardan la cola hasta 14 días: no se pierde nada. Libera disco y revisa `docker compose logs clickhouse` |
| Los agentes no se actualizan | Salida hacia `dl.segark.com` bloqueada o licencia expirada | Prueba la salida HTTPS y revisa **Administración › Licencia** |
| Nadie puede entrar después de restaurar | `OPENEDR_MFA_KEY` distinta de la original | Restaura el `.env` de la bóveda. Sin la clave, todos deben volver a registrar el MFA |

## Antes de contactar al soporte {#antes-de-chamar-o-suporte}

Reúne la salida de `docker compose ps`, las últimas 200 líneas de log del servicio con problema y, si se trata de un agente, el paquete de `sensor-diagnose`. Escribe a support@segark.com.
