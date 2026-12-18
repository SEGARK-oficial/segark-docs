---
sidebar_position: 1
title: Despliegue con Docker Compose
description: "Levanta CentralOps en un único host con Docker Compose: API, workers Celery, Redis, Postgres, Redpanda y frontend Nginx, con requisitos previos y verificación."
---

# Despliegue con Docker Compose

La forma más rápida de ejecutar CentralOps es con **Docker Compose**. Levanta todo lo que la
plataforma necesita (API, workers de recolección (Celery), planificador, Redis, Postgres y el
frontend (Nginx)) en un único host. Ideal para **evaluación, desarrollo y producción
en un solo host**.

:::tip[Cuándo usarlo]

- **Docker Compose** (esta página): 1 servidor, para empezar rápido.
- **[Kubernetes / Helm](./kubernetes.md)**: producción a escala, multinodo, HA.

:::

## Requisitos previos {#pré-requisitos}

- **Docker** 24+ y el plugin **Docker Compose** v2 (`docker compose version`).
- **4 vCPU, 8 GB de RAM y 100 GB en SSD**, en un host dedicado, para hasta 30
  integraciones. Los requisitos para volúmenes mayores, almacenamiento y
  máquinas virtuales están en **[Dimensionamiento y requisitos previos](deployment/dimensionamento.md)**.
- Puertos libres en el host: **3000** (HTTP) y **3443** (HTTPS).

## Paso a paso {#passo-a-passo}

### 1. Obtén el código {#1-obtenha-o-código}

```bash
git clone https://github.com/SEGARK-oficial/CentralOps.git
cd CentralOps
```

### 2. Configura el entorno {#2-configure-o-ambiente}

`docker compose` lee el `.env` **del directorio del archivo compose** (`compose/`), no de la
raíz del repositorio. Copia el ejemplo allí y ajusta los secretos:

```bash
cp compose/.env.example compose/.env
```

Define en `compose/.env` (el compose **se niega a arrancar** sin los dos primeros):

- **`POSTGRES_PASSWORD`** — contraseña de Postgres (obligatoria).
- **`REDIS_PASSWORD`** — contraseña de Redis; el AUTH de Redis siempre es obligatorio (obligatoria).
- **`APP_MASTER_KEY`** — clave maestra de cifrado (≥ 32 caracteres). **Obligatoria**
  con `APP_ENV=production` (el valor predeterminado del ejemplo): sin ella el contenedor **aborta el arranque**.
  Genérala con `openssl rand -hex 32` (abajo). La generación automática (persistida en
  `/app/data/app_master_key`) solo existe en dev/test, con `APP_ENV=development`.

Genera secretos fuertes:

```bash
openssl rand -base64 24   # POSTGRES_PASSWORD e REDIS_PASSWORD
openssl rand -hex 32      # APP_MASTER_KEY
```

Para producción con HTTPS, mantén `APP_ENV=production` (valor predeterminado del ejemplo; fuerza
`SESSION_SECURE_COOKIE=true`). La referencia completa está en
**[Configuración](./configuration.md)**.

### 3. Levanta el stack {#3-suba-a-stack}

Desde la **raíz del repositorio**, apuntando al archivo en `compose/`:

```bash
docker compose -f compose/docker-compose.yml up --build -d
```

El primer build compila el backend y el frontend; los siguientes arranques son casi
instantáneos.

### 4. Accede {#4-acesse}

- **HTTP:** `http://localhost:3000`
- **HTTPS:** `https://localhost:3443`

Si `certs/tls.crt` y `certs/tls.key` no existen, el contenedor **genera un certificado
autofirmado** automáticamente (el navegador mostrará una advertencia; acéptala para probar). Para un
certificado propio, monta los archivos en `certs/`.

### 5. Verifica la salud {#5-verifique-a-saúde}

La disponibilidad real (Postgres + Redis) la verifica el **healthcheck del contenedor**; el
`/readyz` de la API no se publica en el borde. Comprueba el estado de los servicios:

```bash
docker compose -f compose/docker-compose.yml ps
```

Los servicios `centralops` (API) y `frontend` deben aparecer como **`healthy`**. Para leer
el JSON de disponibilidad directamente en la API:

```bash
docker compose -f compose/docker-compose.yml exec centralops \
  curl -fsS http://127.0.0.1:8000/readyz
# {"status":"ready","checks":{"db":"ok","redis":"ok"}}
```

Con todo en `healthy`, continúa con
**[Primer inicio de sesión](../getting-started/first-login.md)** para crear la cuenta de
administrador.

## PgBouncer (opcional) {#pgbouncer-opcional}

Cada proceso de la aplicación abre hasta 40 conexiones con Postgres, y el compose ejecuta unos 30 procesos. Bajo carga, la suma puede superar el límite predeterminado de Postgres (100 conexiones). Para poner PgBouncer al frente, agrega a `compose/.env`:

```bash
COMPOSE_PROFILES=pgbouncer
DATABASE_URL=postgresql+psycopg2://centralops:<senha>@pgbouncer:5432/centralops
DATABASE_MIGRATION_URL=postgresql+psycopg2://centralops:<senha>@postgres:5432/centralops
```

La aplicación pasa a hablar con PgBouncer, y la migración de arranque sigue yendo directo a Postgres. La contraseña no puede depender de URL-encoding.

## Credenciales AWS del servidor {#credenciais-aws-do-servidor}

Solo es necesario si vas a usar integraciones AWS y el servidor corre fuera de AWS (cómo crear el usuario está en [AWS: dar acceso a CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor)).

Las variables `AWS_*` **no llegan a los contenedores** solo por estar en `compose/.env`. El compose usa ese archivo para completar su propio YAML, y los servicios no declaran esas variables. Sin ellas, el panel **Acceso por rol AWS** avisa **Identidad AWS de CentralOps no encontrada**.

1. Agrega las credenciales a `compose/.env`:

   ```dotenv
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=...
   # opcional: o ARN que o painel mostra como principal
   AWS_TRUST_PRINCIPAL_ARN=
   ```

2. Crea el archivo `compose/docker-compose.override.yml`, junto al `docker-compose.yml`. Entrega las variables a la API y a los workers de recolección:

   ```yaml
   x-aws-env: &aws-env
     AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID:-}
     AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY:-}
     AWS_TRUST_PRINCIPAL_ARN: ${AWS_TRUST_PRINCIPAL_ARN:-}

   services:
     centralops:
       environment: *aws-env
     collector-worker-priority:
       environment: *aws-env
     collector-worker-bulk:
       environment: *aws-env
     collector-worker-maintenance:
       environment: *aws-env
     collector-worker-query:
       environment: *aws-env
   ```

3. Recrea los servicios, incluyendo el override:

   ```bash
   docker compose -f compose/docker-compose.yml -f compose/docker-compose.override.yml up -d
   ```

4. Abre una integración AWS nueva: el panel debe mostrar el ARN del usuario como principal.

:::warning[El override solo vale si entra en el comando]

Compose solo carga el `docker-compose.override.yml` automáticamente cuando lo ejecutas desde dentro de `compose/` sin `-f`. Los comandos de esta página usan `-f compose/docker-compose.yml`, y así el override queda fuera: un `up -d` de ese tipo recrea los contenedores **sin** las credenciales, y la recolección AWS se detiene. Incluye `-f compose/docker-compose.override.yml` en todos los comandos, o haz permanente el archivo con `COMPOSE_FILE=docker-compose.yml:docker-compose.override.yml` en `compose/.env` (en la edición Enterprise, `docker-compose.yml:docker-compose.ee.yml:docker-compose.override.yml`) y ejecuta desde dentro de `compose/`, sin `-f`.

:::

## Ejecutar imágenes ya construidas (sin build) {#rodar-imagens-prontas-sem-build}

Las imágenes oficiales se publican en el GitHub Container Registry con cada release:
`ghcr.io/segark-oficial/centralops` (API) y `ghcr.io/segark-oficial/centralops-frontend`
(frontend). Para levantar **sin compilar localmente**, apunta el compose a ellas en
`compose/.env`:

```dotenv
IMAGE_NAME=ghcr.io/segark-oficial/centralops
IMAGE_TAG=v1.0.0   # fixe uma tag de release; evite `latest` em produção
```

Y levanta descargando las imágenes en lugar de compilar:

```bash
docker compose -f compose/docker-compose.yml pull
docker compose -f compose/docker-compose.yml up -d
```

:::note

El stack necesita varios servicios (API, frontend, workers, Redpanda, Postgres, Redis); no hay
una imagen única que ejecute todo en un solo contenedor. El `compose/docker-compose.yml` es el que
orquesta el conjunto, ya sea compilando (paso 3) o descargando las imágenes ya construidas. El
papel de cada servicio está en **[Qué hace cada servicio](./servicos.md)**.

:::

## Operación básica {#operação-básica}

Ejecutando desde la raíz del repositorio (todos los comandos apuntan a `compose/docker-compose.yml`):

:::warning[¿Instalación Enterprise? Incluye el overlay en TODOS los comandos]

Si tu stack ejecuta la edición **Enterprise**
([Upgrade a Enterprise](../editions/upgrade.md)), **todo** comando `docker compose`
de esta página debe incluir también `-f compose/docker-compose.ee.yml`; por ejemplo:
`docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml up -d`.
Un `up -d`/`pull` solo con el archivo base **degrada el stack a Community
silenciosamente** (se quitan la imagen EE y el mount del keyring de la licencia).
Alternativa: haz permanente el overlay con
`COMPOSE_FILE=docker-compose.yml:docker-compose.ee.yml` en `compose/.env` y ejecuta los
comandos desde dentro de `compose/`, sin `-f`.

:::

| Acción | Comando |
|---|---|
| Ver logs de la API | `docker compose -f compose/docker-compose.yml logs -f centralops` |
| Ver logs del frontend | `docker compose -f compose/docker-compose.yml logs -f frontend` |
| Detener | `docker compose -f compose/docker-compose.yml down` |
| Actualizar imágenes | `docker compose -f compose/docker-compose.yml pull && docker compose -f compose/docker-compose.yml up -d` |
| Backup de la base de datos | `docker compose -f compose/docker-compose.yml exec postgres pg_dump -U centralops centralops > backup.sql` |

## Próximos pasos {#próximos-passos}

- **[Configuración](./configuration.md)** — todas las variables de entorno.
- **[Primer inicio de sesión](../getting-started/first-login.md)** — crear el admin y el equipo.
- **[Quickstart](../getting-started/quickstart.md)** — conectar la primera fuente.
