---
sidebar_position: 4
title: Actualizar de versión
description: "Actualiza CentralOps en Docker Compose o Helm: cambio del tag de imagen, migración idempotente, verificación, rollback y notas de versión."
---

# Actualizar de versión

Pasar de una **versión** a la más reciente (p. ej. `1.1.0` → `2.0.0`) es, en la mecánica,
una operación de rutina: cambias la **tag de la imagen**, haces pull de la nueva imagen y
recreas los servicios. No hay reinstalación, no hay paso manual de migración, y tus
**datos se conservan**. Esta página cubre la mecánica genérica (vale para cualquier
versión) y trae, al final, las **notas de la versión** con lo que cambia en cada release.

:::warning[No te quedes en la 2.3.0 — ve directo a la 2.3.1]

La **2.3.0** tiene un defecto que puede **dejar colgado el primer arranque** en una
instalación que ya tiene datos: la API se queda atascada en la migración de esquema, sin
error en el log, y nunca llega a estar sana. Si estás en la 2.2.0, sáltate la 2.3.0 y ve
**directo a la 2.3.1**. Si ya intentaste la 2.3.0 y quedaste en ese estado, la salida está en
**[La actualización quedó colgada en la migración](../runbooks/migration-and-boot#upgrade-pendurado)**.
Detalles en [Notas de la versión → 2.3.1](#231).

:::

:::danger[2.0.0 es un major con un breaking change]

La **2.0.0** sube el número **mayor** a propósito: **elimina la superficie de Alertas** (la
ruta `/alerts`, los endpoints de alerts de la API, el Accept `v1` de `/dashboard/summary` y
la herramienta MCP `list_integration_alerts`). **Los datos y el esquema se conservan** — lo
que cambia es el **contrato de lectura**. Si tienes bookmarks, automatizaciones o
integraciones que golpean esas rutas, **migralas antes de actualizar** (detalles en
[Notas de la versión → 2.0.0](#200)). La **ingesta** de alertas Sophos/Wazuh no cambia.

:::

:::note[Esto es distinto de "Actualización a Enterprise"]

Esta página trata de subir de **versión** (p. ej. `1.1.0` → `2.0.0`), dentro de la misma
edición. Para cambiar de **edición** — Community → Enterprise, activando los módulos MSSP
con tu licencia — consulta **[Actualización a Enterprise](../editions/upgrade.md)**. Los
dos procesos son independientes: actualizas la versión de una stack Community o Enterprise
exactamente de la misma forma.

:::

## Antes de empezar {#antes-de-começar}

- **Haz un backup de la base de datos.** Un `pg_dump` rápido antes de cualquier upgrade
  (`docker compose -f compose/docker-compose.yml exec postgres pg_dump -U centralops centralops > backup.sql`).
- **Lee las [notas de la versión](#notas-da-versão)** de destino — sobre todo los
  cambios que rompen compatibilidad (*breaking changes*).
- **Fija una tag inmutable** (con `sha`) en producción, para saber exactamente qué está
  corriendo y poder hacer rollback de forma fiable.

## Cómo se identifican las versiones {#como-as-versões-são-identificadas}

Las imágenes de cada release reciben dos tags — una **móvil** (acompaña la versión) y una
**inmutable** (nunca cambia de contenido). En producción, **fija la inmutable**.

| Edición | Tag de release (móvil) | Tag inmutable (fija en producción) | Tag extra |
|---|---|---|---|
| **Community** | `vX.Y.Z` — p. ej. `v2.0.0` | `sha-<shortsha>` — p. ej. `sha-a1b2c3d` | — |
| **Enterprise** | `vX.Y.Z-ee` — p. ej. `v2.0.0-ee` | `vX.Y.Z-ee.<sha>` — p. ej. `v2.0.0-ee.9f8e7d6` | `core-<coresha>` |

- La **tag de release** es ideal para seguir la versión, pero puede re-publicarse — malo
  para la reproducibilidad.
- La **tag inmutable** (con `<sha>`) es la misma imagen para siempre — **úsala en
  producción** y guarda la tag de la versión anterior para el rollback.
- En **Community**, la inmutable es la tag `sha-<shortsha>` (p. ej. `sha-a1b2c3d`). Si
  prefieres no fijar por commit, sigue la tag de release móvil `vX.Y.Z` o mantén tu propia
  tag estable (p. ej. `production`).
- Las **imágenes Enterprise son privadas** en GHCR y exigen `docker login` con la
  credencial de pull de tu suscripción — consulta
  **[Actualización a Enterprise](../editions/upgrade.md)**.

## Docker Compose {#docker-compose}

### Community {#community}

En `compose/.env`, apunta a la nueva tag:

```dotenv
IMAGE_NAME=ghcr.io/segark-oficial/centralops
IMAGE_TAG=sha-a1b2c3d   # la tag inmutable de la nueva versión
```

Haz pull de las imágenes y recrea los servicios (desde la raíz del repositorio):

```bash
docker compose -f compose/docker-compose.yml pull
docker compose -f compose/docker-compose.yml up -d
```

No hay build local — las imágenes vienen listas del registry.

### Enterprise {#enterprise}

En una stack Enterprise, cambia las **dos** imágenes EE en `compose/.env`:

```dotenv
CENTRALOPS_EE_IMAGE=ghcr.io/segark-oficial/centralops-ee:v2.0.0-ee.9f8e7d6
CENTRALOPS_WEB_EE_IMAGE=ghcr.io/segark-oficial/centralops-ee-frontend:v2.0.0-ee.9f8e7d6
```

Y recrea **siempre con los dos archivos** (`-f` base + `-f` overlay EE):

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml pull
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml up -d
```

:::warning[Enterprise: incluye la overlay en TODOS los comandos]

Un `up -d`/`pull` solo con el archivo base **degrada la stack a Community
silenciosamente** (la imagen vuelve a ser la CE y el mount del keyring de la licencia
desaparece). Si aún no lo hiciste, haz la overlay permanente con
`COMPOSE_FILE=docker-compose.yml:docker-compose.ee.yml` en `compose/.env`. La mecánica
completa está en **[Actualización a Enterprise](../editions/upgrade.md)**.

:::

## Kubernetes (Helm) {#kubernetes-helm}

Ejecuta un `helm upgrade` cambiando solo la **tag** de la imagen.

**Community:**

```bash
helm upgrade centralops kubernetes/helm/centralops -n centralops \
  --set image.tag=sha-a1b2c3d \
  --set frontendImage.tag=sha-a1b2c3d \
  --reuse-values
```

**Enterprise** — mantén también los repositorios EE:

```bash
helm upgrade centralops kubernetes/helm/centralops -n centralops \
  --set image.repository=ghcr.io/segark-oficial/centralops-ee \
  --set image.tag=v2.0.0-ee.9f8e7d6 \
  --set frontendImage.repository=ghcr.io/segark-oficial/centralops-ee-frontend \
  --set frontendImage.tag=v2.0.0-ee.9f8e7d6 \
  --reuse-values
```

Helm hace un rollout gradual — la API, el frontend y los workers son Deployments
separados. Síguelo con:

```bash
kubectl -n centralops rollout status deploy/centralops-api
```

:::tip[Si versionas tus valores en un archivo]

Prefiere editar `image.tag`/`frontendImage.tag` en tu `values.override.yaml` y ejecutar
`helm upgrade centralops kubernetes/helm/centralops -n centralops -f values.override.yaml`
— así el estado deseado queda en Git en vez de `--set` en la línea de comandos. Los
`--set` exactos para una stack Enterprise están en
**[Actualización a Enterprise](../editions/upgrade.md)**.

:::

## Qué pasa con tus datos {#o-que-acontece-com-os-dados}

En el primer arranque de la nueva versión, la API ejecuta una **migración/seed ligera e
idempotente** — **no hay paso manual de Alembic** en este release. Tus **datos se
conservan**:

- Un mapping que **tú editaste** no se modifica.
- Un mapping **de fábrica** que nadie editó recibe la versión nueva, cuando el release trae una.
- Un mapping vacío recibe su `v1`.
- Volver a ejecutar la migración (en un restart) **no cambia nada** — es idempotente.

Si, justo después del upgrade, la plataforma parece no disponible por un
instante mientras los servicios arrancan, espera unos segundos — la nueva versión necesita
un corto período para quedar totalmente lista.

## Verifica {#verifique}

1. **Edición y arranque** — el log de arranque muestra la edición resuelta (y confirma que
   la API subió en la nueva versión):

   ```bash
   docker compose -f compose/docker-compose.yml logs centralops | grep edition=
   # edition=community        (o "edition=enterprise plan=... features=..." en una stack EE)
   ```

2. **Salud general** — abre **Enruta → Flujo de datos** (`/flow`) y **Visión general →
   Salud del pipeline** (`/pipeline-health`) y confirma que los eventos siguen fluyendo
   con normalidad.

:::note[Cómo NO verificar versión/edición]

`/readyz` solo reporta **prontitud** (db/redis) — **no** la edición ni la versión. El
endpoint `/api/edition` existe, pero **exige autenticación**. Para la edición, usa el log
de arranque (`edition=`) o la pantalla **Configuración → Licencia**.

:::

## Rollback {#rollback}

- **Compose:** vuelve a poner la **tag inmutable anterior** en `compose/.env` y ejecuta `pull` y `up -d` (con los dos `-f` en una stack Enterprise).
- **Helm:** `helm rollback centralops` vuelve a la revisión anterior.

:::warning[Antes de volver, mira si la versión cambió la base de datos]
La imagen antigua no arranca con la base de datos de una versión más nueva: el arranque falla con `Can't locate revision`. En ese caso, deshaz la migración antes de cambiar la imagen. La [2.32.0](#2320) y la [2.31.0](#2310) son de esos casos, y sus notas traen los comandos.
:::

## Notas de la versión {#notas-da-versão}

Aquí están solo las versiones que piden algún cuidado. Lee las que haya entre la tuya y la de destino **antes** de actualizar. La lista completa de cambios está en el [historial de actualizaciones](/changelog.md).

### 2.32.0 {#2320}

La actualización es la de rutina y no rompe compatibilidad. Nada cambia si no usas los agentes.

**Nuevo para que lo uses:** el [agente de recolección](../integrations/collection-agent.md). Lo instalas en la red del cliente, recibe syslog, guarda en disco si se cae internet y entrega por HTTPS. El registro y el seguimiento están en **Recolecta -> Agentes**.

**Revisa después de actualizar:**

- ¿Copiaste las reglas de alerta a tu Prometheus? Cópialas de nuevo. Hay dos alertas nuevas, para agente sin señal y para pérdida de eventos.
- ¿Usas un compose propio? Agrega `SERVICE_ROLE=api` al servicio de la API. Sin eso, aparece como `unknown` en las métricas.

**Para volver a la 2.31.0:** deshaz la migración con la imagen nueva y solo entonces cambia la imagen.

```bash
# todavía con la imagen nueva
docker compose -f compose/docker-compose.yml stop
docker compose -f compose/docker-compose.yml start postgres
docker compose -f compose/docker-compose.yml run --rm --no-deps --entrypoint alembic \
  centralops downgrade 0009_syslog_source_timezone

# vuelve IMAGE_TAG a la anterior en compose/.env y levanta
docker compose -f compose/docker-compose.yml up -d
```

En Enterprise, usa los dos `-f` en todos los comandos. En Kubernetes, ejecuta los dos seguidos:

```bash
kubectl -n centralops exec deploy/centralops-api -- alembic downgrade 0009_syslog_source_timezone
helm -n centralops rollback centralops
```

Volver borra el registro de los agentes y desactiva las fuentes vinculadas a ellos. Los agentes instalados dejan de entregar. Al actualizar de nuevo, hay que registrarlos todos otra vez, y lo que esté en sus colas se puede perder.

Para volver a una versión anterior a la 2.31.0, sigue solo la [nota de la 2.31.0](#2310). Su comando deshace las dos migraciones.

### 2.31.0 {#2310}

La actualización es la de rutina y no rompe la compatibilidad. En Compose, un `up -d` cambia todos los servicios juntos y no hay ningún paso extra.

**Mejora solo, sin que hagas nada:**

- Un evento demasiado grande o una búsqueda expirada en Sophos ya no detienen la recolección. Si una integración tuya se detuvo por eso, vuelve desde donde estaba. No uses **Reset**, que saltaría ese período.
- Un destino que estuvo caído recibe más rápido la cola acumulada.
- Si Kafka se cae, el receptor syslog guarda los eventos en disco y los envía después.
- Un lote defectuoso ya no traba el procesamiento de los demás clientes.
- Los logs de FortiGate enviados directo por syslog llegan con IP, puerto, acción y hora.

**Nuevo para usar:**

- [Zona horaria del equipo](../integrations/syslog-receiver.md#horário-e-fuso) en cada fuente syslog, y edición de la fuente desde la pantalla.
- Pantalla de [eventos sin procesar](../runbooks/dlq-and-destination-delivery.md#eventos-não-processados), para verlos y reprocesarlos.
- [Alertas por correo, Telegram o Teams](../operations/observability.md#alertas-prontos).
- [Reenvío sin duplicar](../integrations/push-ingestion.md#reenviar-sem-duplicar) en la ingesta por HTTPS.

**Revisa después de actualizar:**

- **Las fuentes syslog que ya existen quedan sin zona horaria**, y sin ella la hora se lee como UTC. Si el equipo usa la hora local, registra su zona.
- El receptor syslog puede usar hasta 1 CPU y 512 MB, el doble que antes, y hasta 1 GB de disco.
- ¿Tienes un proxy propio delante de CentralOps? Tiene que aceptar 16 MiB en `/api/ingest/`.
- ¿Copiaste las reglas de alerta a tu Prometheus? Cópialas de nuevo. La regla antigua de recolección atrasada se disparaba para toda fuente sin eventos nuevos.
- Un destino puede recibir hasta cuatro solicitudes al mismo tiempo mientras sale la cola acumulada. Si es demasiado para él, usa `KAFKA_PARKED_INFLIGHT_PER_PARTITION=1`.

**Si actualizas un servicio por vez**, sigue este orden: `collector-raw-processor`, los demás `collector-*`, y por último la API, el frontend y el `syslog-receiver`.

**Para volver a la versión anterior:**

1. ¿Recibes logs de FortiGate? En **Normaliza -> Mapeos**, abre su mapping y haz clic en **Restaurar** en la versión anterior. La imagen antigua no conoce los operadores del mapping nuevo y enviaría los eventos a la cuarentena.
2. Deshaz la migración con la imagen nueva y solo entonces cambia la imagen:

   ```bash
   # todavía con la imagen nueva
   docker compose -f compose/docker-compose.yml stop
   docker compose -f compose/docker-compose.yml start postgres
   docker compose -f compose/docker-compose.yml run --rm --no-deps --entrypoint alembic \
     centralops downgrade 0008_syslog_client_cert

   # vuelve IMAGE_TAG a la anterior en compose/.env y levanta
   docker compose -f compose/docker-compose.yml up -d
   ```

   En Enterprise, usa los dos `-f` en todos los comandos. En Kubernetes, ejecuta los dos seguidos:

   ```bash
   kubectl -n centralops exec deploy/centralops-api -- alembic downgrade 0008_syslog_client_cert
   helm -n centralops rollback centralops
   ```

Volver borra las zonas horarias registradas en las fuentes syslog. Los eventos de más de 1 MiB que sigan en la cola también se pierden, porque la versión antigua no sabe leerlos.

### 2.3.1 {#231}

Versión de **corrección**. Arregla un defecto de la 2.3.0 que podía **dejar la actualización
colgada**. No hay nada nuevo que configurar: todo lo que trajo la 2.3.0 (lee la sección de
abajo) sigue vigente, con el arranque funcionando.

**Si estás en la 2.2.0: actualiza directo a la 2.3.1.** No pases por la 2.3.0.

**Si ya intentaste la 2.3.0 y quedó colgada:** sigue
**[La actualización quedó colgada en la migración](../runbooks/migration-and-boot#upgrade-pendurado)**
para destrabar la base de datos y luego actualiza a la 2.3.1.

:::danger[El defecto de la 2.3.0, sin rodeos]

En una instalación que **ya tenía datos**, el primer arranque de la 2.3.0 podía **detenerse**
en el paso de migración de esquema y **no salir nunca de ahí**. Lo que veías:

- el contenedor de la API **en pie pero nunca sano** — `running`, `exit=0`,
  `health=unhealthy`. **No** se reiniciaba en bucle: el proceso no moría, quedaba
  **trabado**. (En Kubernetes el pod nunca llegaba a `Ready` y terminaba reiniciado por el
  `startupProbe` — y el pod nuevo se trababa igual.);
- el log detenido en la línea `start-api: migração de schema (python -m app.db.migrate)...` —
  y **ninguna línea de error después**;
- los servicios de recolección en el mismo estado, porque ejecutan la misma migración al
  arrancar;
- consultas normales a la tabla de integraciones también bloqueadas, mientras durara el
  impasse.

**Una instalación nueva no se veía afectada.** El bloqueo dependía de que hubiera una columna
nueva que agregar a una tabla que ya existía con datos — en una stack creada desde cero el
esquema nace completo y el paso problemático ni siquiera corre. Por eso el defecto pasó las
pruebas: estas levantan una base limpia.

:::

**Nada que deshacer en la base de datos, y ningún paso manual de esquema.** En este bloqueo
la migración **todavía no había aplicado nada** cuando se colgó — esto fue verificado: el
impasse ocurre antes del primer commit, y la 2.3.0 no crea ninguna tabla nueva. La base queda
exactamente como estaba. Por eso la mecánica normal de [rollback](#rollback) — volver a la tag
inmutable de la 2.2.0 — restablece el servicio sin ningún ajuste de base de datos; pero el
destino es la 2.3.1, no la 2.2.0.

**¿Y si una actualización se interrumpe en otro punto?** Tampoco queda esquema a medias, pero
por un motivo distinto: la migración **no** es una sola transacción — son alrededor de
**veinte pasos independientes**, cada uno con su propio commit. Interrumpirla a mitad de
camino deja aplicados los pasos ya completados, pero **todos son idempotentes**: el estado que
queda es parcial pero **válido**, y el siguiente arranque completa lo que faltó por sí solo.
En ninguno de los dos casos hay algo que reparar a mano en la base de datos.

**Qué cambió en el código:** la migración comprobaba qué columnas ya tenía una tabla abriendo
una **segunda conexión** a la base de datos en medio de su propia transacción — y esa segunda
conexión se quedaba esperando la liberación de una tabla que la primera, de la misma
migración, mantenía bloqueada. La comprobación pasó a usar la conexión de la propia
transacción. El paso sigue siendo idempotente.

La migración también ganó un **techo de espera por bloqueo** (15 s por defecto). Si otra sesión
de la base de datos está reteniendo una tabla que la migración necesita alterar, el arranque
ahora **falla con un error explícito** en lugar de colgarse en silencio. Es un síntoma nuevo, y
mejor — el procedimiento está en
**[La migración abortó con "lock timeout"](../runbooks/migration-and-boot#lock-timeout)**.

### 2.3.0 {#230}

Versión **menor**: ningún cambio rompe compatibilidad. Actualizar es la mecánica de rutina
descrita arriba, y una instalación que no abra las pantallas nuevas se comporta
exactamente como en la 2.2.0.

**Filtro de recolección — nace apagado.** Las integraciones cuyo proveedor permite
restringir la consulta ganaron un **filtro de recolección**: el descarte pasa a ocurrir en
la consulta hecha al proveedor, en vez de después de recolectar y normalizar. Hoy **Wazuh
(detecciones)** es la integración que lo ofrece, con un nivel mínimo de regla.

**Ninguna instalación cambia de comportamiento al actualizar.** El filtro nace en el valor
que no corta nada, y la consulta enviada al proveedor es **idéntica** a la de la versión
anterior mientras nadie abra la pantalla. No hay nada que configurar ni nada que revertir.

Existe para un caso concreto: cuando el ruteo descarta la mayor parte de lo que entra, el
recolector está gastando cada ciclo transportando ruido — y esa es la causa de
recolecciones que no alcanzan el presente. Lee
[Filtro de recolección](../pipelines/collection-filters) antes de encenderlo: lo que se
filtra en el origen **nunca entra en la plataforma** (no aparece en la captura en vivo, no
genera campo nuevo en Drift, no queda disponible para una ruta futura), y
encenderlo o apagarlo **no es retroactivo**.

**Los ciclos concurrentes del mismo stream ahora se saltan.** Cuando un ciclo de
recolección tarda más que el intervalo agendado, el ciclo siguiente de ese mismo
`(integración, stream)` se **salta** en vez de correr en paralelo. Si monitoreas los
workers, verás **un** ciclo donde antes veías dos o tres simultáneos.

:::note[Esto no es una regresión de throughput]
Los ciclos simultáneos leían la **misma** posición de recolección y buscaban **los mismos**
eventos — en producción, ciclos concurrentes llegaron a terminar con 34 ms de diferencia
sobre el mismo lote. Solo uno avanzaba la posición; el resto era trabajo tirado a la basura
que además presionaba la fuente y hacía cada ciclo más lento. Recolectar dejó de hacerse
por duplicado; la cantidad de eventos recolectados por hora no baja.

El contador `collector_cycles_skipped_locked_total` muestra cuántos ciclos se saltaron.
Subiendo de forma sostenida, indica que el ciclo pasó a durar más que el intervalo
agendado — es decir, hay acumulación. Ver
[Eventos que llegan horas después](../runbooks/collection-lag-backlog).
:::

**Salud del Pipeline: retraso de los datos.** La tarjeta de cada integración pasa a
mostrar, además del tiempo desde la última recolección, el **Retraso de los datos** — de
cuándo es el evento más reciente que la recolección ya trajo. Son preguntas distintas: la
primera responde "¿la recolección está corriendo?", la segunda responde "¿lo que estoy
viendo es de ahora?".

:::warning[Una tarjeta que se ponga amarilla tras el upgrade probablemente ya estaba atrasada antes]
El indicador anterior medía solo el tiempo desde la última recolección exitosa — y ese
número se pone en cero en cada ciclo que termina sin error, **incluso cuando el ciclo
procesó eventos de ayer**. Un recolector que estaba 15 horas atrás reportaba un retraso de
`0 s` y estado **Saludable**.

Al actualizar, ese punto ciego se cierra. Una tarjeta que se ponga amarilla (o que pase a
exhibir horas en el Retraso de los datos) justo después del upgrade casi seguro **ya estaba
atrasada antes** — la actualización no creó el retraso, lo hizo visible. Trátalo como
diagnóstico, no como regresión, y sigue
[Eventos que llegan horas después](../runbooks/collection-lag-backlog).
:::

La tarjeta solo se pone **amarilla por backlog** cuando valen las **dos** condiciones al
mismo tiempo: el último ciclo terminó en el tope de eventos **y** el Retraso de los datos de
ese stream pasa de 30 minutos. Retraso de los datos alto por sí solo no cambia el color —
un stream sin eventos mantiene la posición detenida a propósito. Detalles en
[Salud del Pipeline](../operations/pipeline-health).

### 2.2.0 {#220}

**Detección en vuelo (correlación en el hot path).** Las reglas de correlación ahora pueden
evaluarse durante la ingesta, y no solo al final de una búsqueda federada. La pantalla ganó
vista previa de una regla contra muestras reales **sin persistir nada**, contadores de 24h
por regla, y documentación de por qué una regla permanece en silencio.

Nada cambia para quien no cree una regla en vuelo — el modo de evaluación nace en el
comportamiento anterior.

### 2.1.0 {#210}

**Correcciones de fidelidad OCSF y de recolección.** `timestamp_t` pasó a emitirse en
**milisegundos** (era segundos — error de 1000× en todos los mapeos), Veeam pasó a mapear a
*Scheduled Job Activity* y CloudWatch a *Base Event*.

**Los recolectores que paginan ganaron tope por ciclo.** Sin él, un acumulado grande se
drenaba en una sola ejecución hasta reventar el límite de tiempo de la tarea, que revertía
la posición de recolección y empezaba de nuevo — el recolector quedaba atascado sin
progresar. Con el tope, el ciclo termina y el siguiente retoma donde paró.

:::note[El tope resolvió el atasco, no el acumulado]
Limita el volumen **bruto** extraído por ciclo, sin saber cuánto de eso el enrutamiento va
a descartar después. Una fuente con descarte alto sigue gastando cada ciclo transportando
lo que será tirado. Ese es el problema que ataca el **filtro de recolección** de la 2.3.0.
:::

**Los contadores por ruta y las métricas de ahorro** pasaron a registrarse
incondicionalmente, y no solo cuando el muestreo estaba activado.

### 2.0.0 {#200}

La **2.0.0** es un **major**: elimina la superficie de Alertas — por eso el salto de `1.x`
a `2.0`. Es el **único** cambio que rompe compatibilidad; el resto son features,
correcciones y mejoras de rendimiento (sin acción necesaria).

:::danger[Breaking: la superficie de Alertas fue ELIMINADA]

El área de **Alertas** fue **eliminada por completo** en esta versión. El cambio **sí
está** en el changelog automático (marcado como `⚠ BREAKING CHANGE`) — es lo que hizo que
el release pasara a `2.0.0`. Lo que sale:

- La ruta **`/alerts`** deja de existir (bookmarks antiguos → **404**).
- Los **endpoints de alerts de la API** fueron eliminados.
- El camino **Accept v1** de `GET /dashboard/summary`
  (`application/vnd.centralops.v1+json`) fue eliminado.
- La herramienta **MCP `list_integration_alerts`** fue eliminada.

**Qué hacer:** el triaje ahora es vendor-neutral, vía **Detecta → Búsqueda federada**
(Enterprise) y **Detecta → Detecciones**. Si tienes automatizaciones o integraciones que
llaman a los endpoints de alerts (o al camino Accept v1 de `/dashboard/summary`),
**migralas** a esos caminos antes de actualizar.

La **ingesta** de `sophos.alert` (el dato que entra en el pipeline) **no cambia** — solo
salió la superficie de lectura de "alertas".

:::

**Novedades (nada que configurar — ya vienen activas):**

- **Exportación CSV robusta de la Búsqueda federada**, con etiquetas localizadas
  (PT/EN/ES) — en **Detecta → Búsqueda federada**.
- **Mapa de flujo `/flow` que escala.** El **Flujo de datos** (Enruta → Flujo de datos)
  colapsa columnas densas en un nodo **"+N"** expansible y se ajusta solo a la pantalla
  (fit-to-view), con resaltado de camino al pasar el mouse — legible incluso con decenas de
  fuentes/rutas/destinos.
- **Etiquetas de condición de ruta legibles.** En el editor de rutas, los operadores de
  condición aparecen con nombres humanos y localizados en vez de la etiqueta cruda.
- **Validación de mapping de detección de Wazuh** + corrección de una definición de seed
  faltante.

**Metering de costo activado por defecto.** `COST_METERING_ENABLED` ahora viene en
**`true`** por defecto. Con eso, el card **"Reducción de volumen y costo"** empieza a
aparecer en **Enruta → Flujo de datos**: en Community muestra el volumen, el porcentaje
y los bytes ahorrados; en Enterprise suma el valor en **US$** (a partir del `cost_per_gb`
configurado en cada destino). Para desactivarlo, define `COST_METERING_ENABLED=false`.

**Correcciones operativas** (informativo — nada que hacer):

- Los colectores ya no entran en **crash-loop de RedBeat** (lock, límite de bucle y
  registro idempotente del scheduler corregidos). Ver también
  **Observabilidad** para seguir la salud del Beat.
- El **soft-timeout de recolección** ya no envenena el pool de conexiones de la base de
  datos (dispose del pool + inicialización temprana evitan `UnboundLocalError`).
- Un `SESSION_SECURE_COOKIE` **vacío** ya no tumba el arranque; se corrigió el anclaje de
  ruta del recurso OCSF.
- Los IDs de **service account (shim)** se sanitizan — sin más violación de FK en
  auditoría/mapping.
- La **validación OCSF** vuelve a ejecutarse en la imagen compilada.

**Rendimiento:** la medición de volumen de la ingesta pasó a ser **por lote**
(`InVolumeAccumulator`), reduciendo la latencia de I/O en el Redis del hot-path.

**Nuevos defaults de mapping.** Esta versión seedea definiciones por defecto para
**Wazuh** y para **CrowdStrike, Entra ID, Okta y CloudTrail**. Solo rellenan
**definiciones vacías** — los mappings que ya personalizaste no se tocan (ver
[qué pasa con tus datos](#o-que-acontece-com-os-dados)).

## Próximos pasos {#próximos-passos}

- **[Actualización a Enterprise](../editions/upgrade.md)** — cambiar de **edición**
  (Community → Enterprise), no de versión.
- **[Deploy con Docker Compose](./docker-compose.md)** — operación de la stack single-host.
- **[Deploy con Kubernetes (Helm)](./kubernetes.md)** — rollout, HPA y rollback en el
  clúster.
- **[Configuración](./configuration.md)** — todas las variables de entorno.
