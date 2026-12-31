---
sidebar_position: 3
title: Configuración (variables de entorno)
description: Referencia de las variables de entorno de CentralOps — qué es obligatorio, qué tiene un valor predeterminado seguro y qué ajustar por entorno.
---

# Configuración

CentralOps se configura mediante **variables de entorno**. En Docker Compose vienen de
`compose/.env`; en Kubernetes, de un `Secret`/`ConfigMap`.

El repositorio incluye dos archivos de ejemplo, con funciones distintas:

| Archivo | Función |
| --- | --- |
| `compose/.env.example` | **Quickstart** — lo que copias y editas para levantar el stack. |
| `.env.example` (raíz) | **Referencia completa** — para consulta. Las variables que no aparecen en el compose (rate limit, lockout de auth, PII, Vault/KMS, sesión, proxies de confianza) solo están documentadas aquí. |

:::caution[El `.env` va en `compose/`, no en la raíz]
Compose lee el `.env` del directorio del archivo compose. Un `.env` creado en la raíz del
repositorio se **ignora en silencio**: el stack arranca con los valores predeterminados como si el
archivo no existiera. Copia siempre con `cp compose/.env.example compose/.env`.
:::

:::info[Mínimo obligatorio]
Para levantar en producción solo necesitas **`POSTGRES_PASSWORD`** y, idealmente, una
**`APP_MASTER_KEY`** definida por ti. Lo demás tiene un valor predeterminado seguro.
:::

## Esenciales {#essenciais}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `APP_MASTER_KEY` | *(generada y persistida en `/app/data/app_master_key`)* | Clave maestra de cifrado de los secretos (≥ 32 caracteres). **Defínela tú** en producción y guárdala con seguridad: perderla vuelve ilegibles los secretos. |
| `APP_ENV` | `production` | `production` exige HTTPS/cookie segura; usa `development` para desarrollo local sin TLS. |
| `APP_COMPANY_NAME` | `Sua Empresa` | Nombre que se muestra en la interfaz. |
| `APP_COMPANY_PORTAL_NAME` | `Portal de Login` | Subtítulo de la pantalla de inicio de sesión. |

## Base de datos (Postgres) {#banco-de-dados-postgres}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `POSTGRES_PASSWORD` | *(vacío — **obligatoria**)* | Contraseña de Postgres. Sin valor, el compose se niega a arrancar. |
| `POSTGRES_USER` | `centralops` | Usuario de la base de datos. |
| `POSTGRES_DB` | `centralops` | Nombre de la base de datos. |
| `DATABASE_URL` | *(derivada de las variables anteriores)* | Sobrescríbela solo para usar un **Postgres externo/gestionado** (RDS, Neon…) o volver a SQLite en desarrollo: `sqlite:////app/data/app.db`. |

Docker Compose levanta un **Postgres 16** con volumen con nombre por defecto. En una producción
seria, prefiere un Postgres gestionado y apunta `DATABASE_URL` hacia él.

## HTTPS y red (Nginx) {#https-e-rede-nginx}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `ENABLE_HTTPS` | `0` | `1` habilita Nginx con TLS. Si no aportas un certificado en `certs/`, se genera uno autofirmado. |
| `NGINX_SERVER_NAME` | `_` | Valor de `server_name` en Nginx (usa tu dominio en producción, p. ej.: `centralops.suaempresa.com`). |

## Sesión y seguridad {#sessão-e-segurança}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `SESSION_SECURE_COOKIE` | `true` | Usa `true` cuando el acceso principal sea por HTTPS (obligatorio con `APP_ENV=production`). |
| `DEBUG_REQUESTS` | `0` | `1` escribe `debug_requests.log` con las llamadas a APIs externas (diagnóstico; desactívalo en producción). |

## Secretos de las integraciones {#segredos-das-integrações}

Las credenciales de cada integración se cifran en reposo. El proveedor de cifrado predeterminado es
**`local_fernet`** (AES derivado de la `APP_MASTER_KEY`). Detalles y rotación en
**[Secretos y clave maestra](../administration/secrets-and-master-key.md)**.

## Reducción de volumen y privacidad {#redução-de-volume-e-privacidade}

Estas controlan si el pipeline puede **descartar** datos y si **enmascara** PII. Todas vienen
activadas de fábrica: lo que decide si actúan es la configuración de cada **ruta**, que nace
neutra (sin muestreo, sin supresión, sin descarte).

| Variable | Predeterminado | Descripción |
|---|---|---|
| `PII_REDACTION_ENABLED` | `true` | Permite que una ruta enmascare campos sensibles antes de la entrega. Sin regla de enmascaramiento en la ruta, nada cambia. Si se desactiva y una ruta exige enmascaramiento, los eventos **no** se entregan en claro: se desvían a la entrega interna. |
| `REDUCTION_TRIM_ENABLED` | `true` | Contabiliza los bytes ahorrados por la poda del payload sin procesar. No activa la poda: esta viene del mapeo. |
| `REDUCTION_SAMPLE_ENABLED` | `true` | Permite el muestreo por ruta. Sin `sample_percent` inferior a 100 en una ruta, no se descarta nada. |
| `REDUCTION_SUPPRESS_ENABLED` | `true` | Permite la supresión por firma. Sin clave de supresión en la ruta, no se descarta nada. |
| `REDUCTION_AGGREGATE_ENABLED` | `false` | Agregación log→métrica por destino. **El único que viene desactivado**: es el que destruye la fidelidad del evento individual. |
| `COST_METERING_ENABLED` | `true` | Mide el volumen recolectado/entregado/evitado. Es requisito de las palancas anteriores. |

:::warning[Las palancas pueden descartar datos]
El muestreo y la supresión **eliminan** eventos para ahorrar volumen. El fail-safe es la opción
**Proteger detección** de la ruta, activada por defecto, que anula las tres palancas en esa
ruta. Consulta [Enrutamiento](../outputs/routing.md).
:::

## Detección de campos nuevos (drift) {#detecção-de-campos-novos-drift}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `DRIFT_SAMPLE_RATE` | `0.1` | Fracción de los eventos inspeccionada en régimen estable. `0` lo desactiva. |
| `DRIFT_LEARNING_EVENTS` | `200` | Los primeros N eventos de una combinación nueva se inspeccionan al 100%, para que una fuente recién conectada aparezca con el schema completo. |
| `DRIFT_SAMPLE_VALUE_MODE` | `masked` | Qué guardar en la columna "Valor de muestra": `masked` guarda solo el FORMATO (`<ipv4>`, `<email>`); `raw` guarda el valor del cliente; `none` no guarda nada. **Control de privacidad**: en un campo no mapeado caen usuario, host e IP. |

## Memoria de Redis {#memória-do-redis}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `REDIS_MAXMEMORY` | `512mb` | Tope de la instancia de caché. Redis guarda solo estado de control (cursores, locks, tokens, disyuntor) y no crece con el volumen de eventos. Ver [Redis lleno](../runbooks/redis-capacity.md). |

## Data-plane: dedupe y estacionamiento {#data-plane-dedupe-e-estacionamento}

| Variable | Predeterminado | Descripción |
|---|---|---|
| `RAW_DEDUPE_WINDOW_SECONDS` | `3600` | Durante cuánto tiempo el procesador recuerda un evento para descartar la copia repetida. |
| `RAW_DEDUPE_WINDOW_MAX_IDS` | `200000` | Cuántos eventos recuerda por partición del tópico `raw` (~100 bytes cada uno). |
| `KAFKA_PARKED_RETENTION_MS` | `604800000` (7 días) | Cuánto tiempo espera un lote en el estacionamiento por un destino fuera de servicio. Pasado el plazo, el lote se elimina. |
| `KAFKA_PARKED_HOLD_SECONDS` | `30` | Intervalo entre intentos de entregar un lote estacionado mientras el destino sigue caído. |
| `KAFKA_PARKED_MAX_INFLIGHT` | `8` | Cuántas particiones del estacionamiento se drenan al mismo tiempo. Un destino lento no retrasa la recuperación de los demás mientras haya cupo. |
| `KAFKA_PARKED_INFLIGHT_PER_PARTITION` | `4` | Cuántas solicitudes mantiene el drenaje al mismo tiempo, por partición. |
| `KAFKA_PARKED_COALESCE_MAX_EVENTS` | `500` | Máximo de eventos que el drenaje junta en una solicitud. `1` desactiva la unión. |
| `KAFKA_PARKED_COALESCE_MAX_BYTES` | `1048576` (1 MiB) | Tamaño máximo de esa solicitud. |

En Helm, los ajustes del drenaje están en `dataPlane.dispatcher.tuning`. Cuándo usar cada uno: [Si la cola de espera baja despacio](../runbooks/destination-down.md#se-a-fila-de-espera-cai-devagar).

## Conteo diario por integración

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `INTEGRATION_DAILY_COUNTS_RETENTION_DAYS` | `120` | Días que se guardan del [conteo diario por integración](../api/reference.md#contagem-diaria). Un valor menor que 90 pasa a 90. |

## Identidad AWS del servidor {#identidade-aws-do-servidor}

Solo para integraciones AWS con el servidor fuera de AWS. Dentro de AWS (EC2, EKS), el rol de la máquina basta y estas variables quedan vacías. El paso a paso está en [AWS: dar acceso a CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor).

| Variable | Predeterminado | Descripción |
|---|---|---|
| `AWS_ACCESS_KEY_ID` | *(vacío)* | Access key del usuario IAM del servidor. Ese usuario solo necesita `sts:AssumeRole` en los roles de los clientes. |
| `AWS_SECRET_ACCESS_KEY` | *(vacío)* | La clave secreta de ese usuario. |
| `AWS_TRUST_PRINCIPAL_ARN` | *(descubierto)* | El ARN que el panel muestra como principal de CentralOps y que entra en la plantilla del rol. Vacío = descubierto por AWS. Complétalo si el rol del servidor tiene ruta (`role/ruta/Nombre`). |

:::caution[En Docker Compose, el `.env` no basta]
Estas variables solo llegan a la API y a los workers con el `docker-compose.override.yml` descrito en [Credenciales AWS del servidor](./docker-compose.md#credenciais-aws-do-servidor).
:::

## Buenas prácticas {#boas-práticas}

- **Fija versiones:** usa una tag inmutable de imagen (p. ej.: `v1.0.0`) en producción, no `latest`.
- **APP_MASTER_KEY externa:** defínela mediante un Secret y haz copia de seguridad: es la clave de todo.
- **HTTPS siempre:** `ENABLE_HTTPS=1` + `SESSION_SECURE_COOKIE=true` + `NGINX_SERVER_NAME` con tu dominio.
- **Postgres gestionado** en producción (backup, HA y parches a cargo del proveedor).
