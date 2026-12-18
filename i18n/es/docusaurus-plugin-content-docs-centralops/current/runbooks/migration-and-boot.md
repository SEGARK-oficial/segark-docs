---
sidebar_position: 10
title: "¿La plataforma no responde? Qué hacer"
description: Señales de que CentralOps está caído, qué revisar en la interfaz y cuándo acudir al admin, además de la recuperación de una migración colgada o de un lock timeout.
---

# ¿La plataforma no responde? Qué hacer

A veces CentralOps puede tardar en cargar, mostrar errores al abrir una pantalla o no mostrar datos que sabes que existen. Esta página te ayuda a reconocer esas señales, hacer las verificaciones simples que están a tu alcance desde la interfaz y saber **cuándo** y **cómo** acudir al administrador de la plataforma.

> Nada **en esta primera parte** exige terminal, comandos ni conocimiento técnico. Todo se hace desde la interfaz web o consiste en avisar a la persona correcta.

:::note[¿Eres el administrador y la plataforma se detuvo justo después de una actualización?]

Dos secciones al final de esta página son para ti — ambas exigen acceso a la terminal y a la base de datos. Elige según el **log de la API**:

- **El log se detuvo en la línea de la migración y no salió de ahí**, sin ningún error: **[La actualización quedó colgada en la migración](#upgrade-pendurado)**. La API no se cayó, quedó bloqueada antes de levantar.
- **El log muestra un error de `lock timeout`** y el contenedor se reinicia en bucle: **[La migración abortó con "lock timeout"](#lock-timeout)**. Aquí el proceso murió — y el error dice el motivo.

:::

## Cuándo usar {#quando-usar}

- **Justo después de una ventana de mantenimiento o actualización**: intentas entrar y la pantalla de login no carga, o entras pero las pantallas aparecen vacías. Antes de abrir un ticket urgente, vale confirmar si el problema es solo contigo o con toda la plataforma.
- **En medio de una guardia del SOC**: abres **Visión general → Dashboard** o **Detecta → Queries guardadas** y los datos no se actualizan hace un rato. Necesitas decidir rápido si es una falla de la plataforma o simplemente ausencia de eventos nuevos.
- **Al recibir reportes de colegas**: varios analistas dicen que "CentralOps se cayó". Quieres hacer una revisión rápida y estandarizada antes de escalar a infraestructura.

## Señales de que algo está mal {#sinais-de-que-algo-está-errado}

| Lo que observas | Qué suele significar |
| --- | --- |
| La pantalla de login no abre o se queda girando sin terminar | La plataforma puede estar reiniciándose o no disponible |
| Logras iniciar sesión, pero las pantallas aparecen en blanco o con error al cargar | La interfaz levantó, pero el servicio que está detrás todavía no está listo |
| Una pantalla específica falla (ej.: **Integraciones** no lista nada), pero el resto funciona | Puede ser un problema puntual de esa área, no de toda la plataforma |
| Los números del **Dashboard** o los resultados de las consultas en **Queries guardadas** están "congelados" hace mucho tiempo | Puede ser falta de eventos nuevos **o** el procesamiento en segundo plano detenido |

## Paso a paso (todo desde la interfaz) {#passo-a-passo-tudo-pela-interface}

Haz estas verificaciones en orden. La mayoría de los casos se resuelve o se aclara en las dos primeras.

### 1. Recarga la página e inténtalo de nuevo {#1-recarregue-a-página-e-tente-de-novo}

Actualiza la página en el navegador y espera unos instantes. Justo después de un mantenimiento, es común que la plataforma tarde un corto período en estar totalmente disponible. Espera uno o dos minutos e inténtalo de nuevo antes de concluir que está caída.

### 2. Confirma si es solo contigo {#2-confirme-se-é-só-com-você}

- Intenta acceder desde otra pestaña o desde otro navegador.
- Pregunta a un colega si él también está sin acceso.

Si **solo tú** estás afectado, puede ser sesión expirada (cierra sesión y vuelve a iniciar) o un tema de tu red local. Si **todos** están afectados, probablemente es la plataforma — pasa al paso 3.

### 3. Mira si es la plataforma completa o solo una pantalla {#3-veja-se-é-a-plataforma-inteira-ou-só-uma-tela}

Si logras iniciar sesión, abre algunas pantallas de áreas distintas del menú lateral, por ejemplo:

- **Visión general → Dashboard**
- **Detecta → Queries guardadas**
- **Recolecta → Integraciones**

- Si **todas** fallan al cargar, el problema es general.
- Si **solo una** falla y las otras funcionan, el problema está localizado en esa área.

Anota qué pantallas funcionan y cuáles no — eso ayuda mucho a quien vaya a investigar.

### 4. Verifica si los datos están solo detenidos (no ausentes) {#4-verifique-se-os-dados-estão-apenas-parados-não-ausentes}

Si las pantallas abren, pero los números parecen "congelados":

- En **Visión general → Salud del pipeline**, verifica si el procesamiento de los eventos está ocurriendo con normalidad.
- En **Detecta → Queries guardadas** y **Visión general → Dashboard**, observa las horas de los eventos más recientes.

Si los eventos más recientes se detuvieron a una misma hora y no vuelven a llegar, registra esa hora. Eso indica que el procesamiento en segundo plano (que recibe y trata los eventos) puede haberse detenido — y es una información importante para el administrador.

## Cuándo y cómo acudir al administrador {#quando-e-como-acionar-o-administrador}

Acude al administrador de la plataforma cuando:

- La plataforma sigue no disponible después de que esperaste unos minutos y recargaste.
- **Todos** los usuarios están afectados, no solo tú.
- Los datos están claramente detenidos (dejaron de aparecer eventos nuevos) y no vuelven.
- Una pantalla esencial para tu operación sigue fallando después de las verificaciones anteriores.

Para que la atención sea rápida, describe lo que observaste:

- **Qué intentaste hacer** (ej.: "abrir la pantalla de Queries guardadas").
- **Qué ocurrió** (ej.: "se queda girando y nunca carga" o "muestra error al cargar").
- **Quién está afectado** (solo tú o todos los colegas).
- **Desde cuándo** notaste el problema, con hora aproximada.
- **Qué pantallas funcionan y cuáles no**, si hiciste esa verificación.
- Si corresponde, **a partir de qué hora los eventos dejaron** de llegar.

> La recuperación de la plataforma (levantar los servicios, restablecer la base de datos y el procesamiento) la realiza el equipo de infraestructura. Ese trabajo no se hace desde la interfaz de CentralOps y no le corresponde al usuario. Tu papel es reconocer el síntoma, hacer las verificaciones simples de arriba y transmitir esa información al administrador.

Si lo que describiste fue "se detuvo justo después de la actualización", el administrador tiene un procedimiento listo para ese caso: **[La actualización quedó colgada en la migración](#upgrade-pendurado)**, justo debajo.

## Qué **no** hacer {#o-que-não-fazer}

- No recargues la página decenas de veces en pocos segundos — eso no acelera la recuperación.
- No concluyas que "perdiste datos" solo porque una pantalla está vacía: muchas veces es simplemente que la plataforma todavía está levantando. Confirma con el administrador antes de asumir una pérdida.
- No intentes "reiniciar" nada por tu cuenta; no hay nada en la interfaz para eso, y la recuperación es responsabilidad de infraestructura.

## La actualización quedó colgada en la migración {#upgrade-pendurado}

:::info[De aquí hacia abajo es el procedimiento del administrador]

Esta sección exige acceso a la terminal del host (o al cluster) y a la base de datos de la plataforma. Trata **un** síntoma: cambiaste la tag de la imagen, levantaste los servicios, y la API **nunca terminó de levantar** — sin ningún error en el log.

:::

El defecto está en la **2.3.0** y aparece solo cuando esta se levanta sobre una base **que ya tenía datos**. La **2.3.1 lo corrige** — y es hacia allá que este runbook termina llevándote.

### Síntoma {#sintoma}

- El contenedor de la API aparece como `unhealthy` y nunca queda sano. En Kubernetes, el pod nunca llega a `Ready` y termina siendo reiniciado por el `startupProbe`.
- El log de la API **se detiene** en la línea de la migración y no sale de ella:

  ```
  start-api: migração de schema (python -m app.db.migrate)...
  ```

  Después de eso, nada. Ninguna excepción, ningún aviso, ninguna línea nueva — ni siquiera cuando esperas diez minutos. Es ese silencio el que engaña: parece "todavía trabajando".

- El contenedor **no se cayó**:

  ```bash
  docker inspect -f '{{.State.Status}} exit={{.State.ExitCode}} health={{.State.Health.Status}}' \
    $(docker compose -f compose/docker-compose.yml ps -q centralops)
  # running exit=0 health=unhealthy
  ```

  `running` con `exit=0` es la firma del caso. Un proceso que muriera por falta de memoria, credencial equivocada o schema inválido dejaría un código de salida **distinto de cero** y un mensaje en el log. Aquí el proceso está vivo y **bloqueado**, esperando algo que no llega.

- Los servicios de recolección quedan en el mismo estado, por el mismo motivo: cada uno ejecuta la misma migración antes de levantar (`start-collector: migração de schema...`).

:::note[Un entorno de prueba recién creado no lo reproduce]
El cuelgue depende de que exista una columna nueva por agregar en una tabla **que ya existe con datos**. En una instalación limpia el schema nace completo de una vez y el paso problemático ni siquiera se ejecuta — por eso un stack creado desde cero levanta en la 2.3.0 sin ningún síntoma. Reproducirlo exige una copia de la base de producción.
:::

### Cómo confirmar {#como-confirmar}

Abre un `psql` en la base de la plataforma. En Compose:

```bash
docker compose -f compose/docker-compose.yml exec postgres \
  psql -U centralops -d centralops
```

En Kubernetes el Postgres normalmente es gestionado y queda fuera del cluster — usa el cliente `psql` con el que ya administras esa instancia.

Lista las sesiones abiertas:

```sql
SELECT pid,
       state,
       wait_event_type,
       wait_event,
       now() - xact_start AS tempo_na_transacao,
       left(query, 60) AS query
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid()
ORDER BY xact_start;
```

En el impasse, la salida se ve así — este es el caso real que originó el runbook:

```
 pid | state               | wait_event_type | wait_event | tempo_na_transacao | query
-----+---------------------+-----------------+------------+--------------------+-----------------------------------
  42 | idle in transaction | Client          | ClientRead | 00:41:12           | UPDATE integrations SET ...
  50 | active              | Lock            | relation   | 00:41:12           | SELECT pg_catalog.pg_attribute...
  51 | active              | Lock            | advisory   | 00:38:02           | SELECT pg_advisory_lock(202235908)
```

Cómo leer cada línea:

| Lo que ves | Qué significa |
|---|---|
| `idle in transaction` + `ClientRead` | Esta sesión **abrió una transacción, modificó cosas y se detuvo**. La base no está trabada ni lenta: está **ociosa, esperando al cliente** que envíe el siguiente comando. Quien no lo envía es el proceso de afuera. |
| `Lock` / `relation` | Esta sesión quiere tocar una **tabla** y está en la cola de un bloqueo que otra sesión mantiene. |
| `Lock` / `advisory` | Esta sesión está esperando el **turno de migrar**. La plataforma serializa la migración con un candado (`pg_advisory_lock(202235908)`) para que réplicas y workers no apliquen el mismo DDL al mismo tiempo. Quien aparece aquí es **víctima**, no causa — normalmente es otro contenedor tratando de levantar. |

La firma del impasse son las **dos primeras** líneas juntas: `idle in transaction`/`ClientRead` de un lado, `Lock`/`relation` del otro, con **tiempo en la transacción prácticamente igual y solo creciendo**. En el caso de arriba, los pids `42` y `50` son **dos conexiones del mismo proceso**: la primera mantiene la tabla `integrations` y espera que el proceso hable; el proceso está detenido en la segunda, que espera que la tabla se libere. El ciclo existe, pero **pasa por fuera de la base** — y es exactamente por eso que la base no lo ve.

:::warning[Postgres no lo deshace solo]
El detector de deadlock de Postgres ve **ciclos de espera por bloqueo**. Desde su punto de vista no hay ciclo aquí: el pid 42 no espera ningún bloqueo — espera al **cliente**. Entonces nada expira, nada aparece en el log de errores y nada se aborta. El impasse permanece indefinidamente, hasta que alguien intervenga.
:::

Mientras dure, **cualquier** consulta a `integrations` entra en la cola — incluso las de contenedores que estaban sanos.

### Cómo salir {#como-sair}

Tres pasos, **en este orden**. Lee el paso 2 completo antes de ejecutarlo.

#### 1. Detén a quienes están intentando levantar {#1-pare-quem-está-tentando-subir}

Mientras los contenedores se reinician en bucle, cada intento abre sesiones nuevas — derribarías las antiguas para nada.

```bash
docker compose -f compose/docker-compose.yml stop centralops \
  collector-worker-priority collector-worker-bulk collector-worker-maintenance \
  collector-worker-query collector-dispatcher collector-raw-processor \
  collector-kafka-dispatcher collector-beat
```

En Kubernetes, reduce las réplicas a cero:

```bash
kubectl -n centralops scale deploy/centralops-api --replicas=0
kubectl -n centralops get deploy -o name | grep worker | xargs -n1 kubectl -n centralops scale --replicas=0
kubectl -n centralops scale deploy/centralops-raw-processor deploy/centralops-kafka-dispatcher --replicas=0
```

El `stop` envía `SIGTERM` — muchas veces eso ya termina el proceso trabado, y Postgres deshace la transacción solo. **Ejecuta de nuevo la consulta de la sección anterior.** Si no quedó ninguna sesión de la plataforma, pasa directo al paso 3.

#### 2. Derriba las sesiones que quedaron {#2-derrube-as-sessões-que-sobraram}

Una sesión puede seguir `idle in transaction` incluso con el contenedor ya muerto: Postgres solo percibe que el cliente desapareció cuando intenta hablar con él — y nadie está hablando. Mientras exista, retiene la tabla.

Derríbala **por el `pid`**, una a una, empezando por la que está `idle in transaction`:

```sql
SELECT pg_terminate_backend(42);
```

:::danger[Qué hace este comando de verdad — no lo copies a ciegas]

`pg_terminate_backend` **aborta la transacción en curso** de la sesión que indiques. Por eso resuelve, y por eso pide atención:

- **Contra la migración trabada, es seguro — pero no porque "todo se deshaga".** La migración **no** es una única transacción: son cerca de **veinte pasos independientes**, cada uno con su propio commit (borrar tablas legadas, crear lo que falta, y luego una secuencia de alteraciones hermanas). Abortar en el medio deshace **solo el paso en curso**; los que ya hicieron commit permanecen aplicados. Eso es seguro porque **cada paso es idempotente**: verifica lo que ya existe antes de actuar. El estado que queda es **parcial, pero válido** — nunca una columna a medias ni un schema inconsistente — y **el siguiente boot completa lo que faltó solo**. No existe un paso manual de base de datos para "acomodar" la mitad que quedó.
- **En este cuelgue de la 2.3.0, ni siquiera queda parcial.** Aquí se verificó que la base queda exactamente como estaba: el impasse ocurre **dentro del primer bloque grande de alteraciones, antes de su commit**, y los pasos anteriores no tenían nada que hacer — la 2.3.0 no crea tabla nueva, así que la etapa de creación es un no-op en una base 2.2.0. Por eso volver a la 2.2.0 (paso 3) funciona sin ningún ajuste de base.
- **Contra el resto, no lo es.** Un `pid` que no sea de la migración puede ser una escritura legítima de recolección, y derribarlo descarta ese lote. **No** dispares el comando contra todo lo que aparece en `pg_stat_activity`: mira la columna `query` de cada `pid` en la consulta anterior y derriba solo los que forman parte del impasse.
- **Esto no arregla el defecto.** Si levantas la **2.3.0** de nuevo, el boot se cuelga en el mismo punto. La salida es el paso 3.

:::

Confirma que las sesiones desaparecieron repitiendo la consulta. Las que estaban en `Lock`/`advisory` salen solas apenas caiga la primera.

#### 3. Levanta la 2.3.1 {#3-suba-na-231}

Cambia la tag de la imagen a la **2.3.1** y recrea los servicios — la mecánica genérica (Compose y Helm) está en **[Actualizar de versión](../deployment/upgrading)**. No hay paso manual de base de datos: la migración que se colgaba pasa directo, y el log sigue hasta el start del servidor.

:::tip[Si todavía no tienes la 2.3.1 a mano]
Volver a la **tag inmutable de la 2.2.0** también restablece el servicio — justamente porque la 2.3.0 no llegó a aplicar nada en la base. Es una parada temporal, no el destino: la 2.2.0 no tiene lo que trajo la 2.3.0.
:::

Confirma que el boot pasó el punto donde se trababa:

```bash
docker compose -f compose/docker-compose.yml ps          # centralops: healthy
docker compose -f compose/docker-compose.yml logs centralops | grep edition=
```

Y confirma que la base volvió a la normalidad: repitiendo la consulta de `pg_stat_activity`, ninguna sesión debe quedar `idle in transaction` acumulando tiempo.

### La causa {#a-causa}

La migración de schema abría una **segunda conexión a la base** en medio de su propia transacción, solo para verificar qué columnas ya tenía la tabla — y esa segunda conexión se quedaba esperando la liberación de una tabla que la **primera** conexión, de la misma migración, mantenía bloqueada.

El defecto existía desde hacía varias versiones, dormido. Lo que lo despertó fue que la **2.3.0** fue la primera en mucho tiempo en agregar una columna a `integrations` — y solo en bases que ya existían, porque solo en ellas hay una columna que agregar.

**Corregido en la 2.3.1**: la verificación pasó a usar la conexión de la propia transacción. No hay segunda conexión, no hay espera, y el paso sigue siendo idempotente.

## La migración abortó con "lock timeout" {#lock-timeout}

:::info[De aquí hacia abajo también es procedimiento del administrador]

Este es el **otro** desenlace posible — y es el deseable. A partir de la **2.3.1** la migración tiene un **tope de espera por bloqueo**: en lugar de colgarse en silencio, desiste y aborta el boot con un error explícito. El valor por defecto es **15 segundos**.

Cambiaste "trabado para siempre, sin ninguna pista" por "falló rápido, con el motivo en el log". Si llegaste aquí, el mecanismo funcionó.

:::

### Síntoma {#sintoma-1}

A diferencia del caso anterior, aquí **el proceso muere** — y por eso el contenedor entra en un bucle de reinicio **de verdad**:

```bash
docker compose -f compose/docker-compose.yml ps centralops
# NAME         STATUS
# centralops   Restarting (1) 4 seconds ago
```

`Restarting (1)` es la firma: el **`1`** es el código de salida, y es justamente el que separa este caso del anterior — allá el proceso seguía vivo con `exit=0`. Si atrapas el contenedor en medio de un intento, el `STATUS` parpadea a `Up`; espera unos segundos y mira de nuevo, o revisa el contador de reinicios.

Y el log, esta vez, **dice lo que pasó**:

```
start-api: migração de schema (python -m app.db.migrate)...
ERROR [app.db.migrate] migrate: falha ao inicializar o schema
  ...
  sqlalchemy.exc.OperationalError: (psycopg2.errors.LockNotAvailable)
  canceling statement due to lock timeout
start-api: migração FALHOU — abortando.
```

| Señal | Este caso (lock timeout) | El caso anterior (colgado) |
|---|---|---|
| Estado del contenedor | `restarting`, `exit=1` | `running`, `exit=0` |
| Log | error explícito en segundos | silencio, indefinidamente |
| Quién lo resuelve solo | nadie — pero tú **ves** el problema | nadie, y tú **no ves** |

**Qué significa esto:** la migración necesitó alterar una tabla, pero **otra sesión de la base ya la estaba reteniendo** — y no la liberó dentro del tope. La migración no aplicó ese paso. Como cada paso es idempotente, el siguiente boot retoma desde donde quedó; pero volverá a fallar mientras el titular del bloqueo siga ahí.

### Quién retiene el bloqueo {#quem-está-segurando-o-bloqueio}

Abre un `psql` en la base de la plataforma (mismo comando de la sección anterior) y pregunta **quién bloquea a quién**:

```sql
SELECT bloqueada.pid          AS pid_bloqueada,
       bloqueante.pid         AS pid_bloqueante,
       bloqueante.state       AS estado_bloqueante,
       bloqueante.application_name,
       bloqueante.client_addr,
       now() - bloqueante.xact_start AS tempo_na_transacao,
       left(bloqueante.query, 80)    AS query_bloqueante
FROM pg_stat_activity AS bloqueada
JOIN LATERAL unnest(pg_blocking_pids(bloqueada.pid)) AS blocker(pid) ON true
JOIN pg_stat_activity AS bloqueante ON bloqueante.pid = blocker.pid
WHERE bloqueada.datname = current_database();
```

Si la migración ya abortó, ya no aparece como bloqueada — pero el **titular** sigue ahí. Lista los candidatos directamente:

```sql
SELECT pid,
       state,
       application_name,
       client_addr,
       now() - xact_start AS tempo_na_transacao,
       left(query, 80)    AS query
FROM pg_stat_activity
WHERE datname = current_database()
  AND state <> 'idle'
  AND xact_start IS NOT NULL
ORDER BY xact_start;
```

Interpreta por el **tiempo en la transacción** y por la columna `query`:

| Lo que encuentras | Qué hacer |
|---|---|
| Una sesión `idle in transaction` detenida hace minutos u horas | Es el sospechoso clásico: alguien abrió una transacción y no la cerró (un `psql` olvidado abierto, un script interrumpido, una herramienta de BI). Confirma con la persona y derriba por el `pid` — vale la misma advertencia del `pg_terminate_backend` de la sección anterior. |
| Un `VACUUM FULL`, `CREATE INDEX` o restore/backup en curso | **No lo derribes.** Espera a que termine y levanta de nuevo. Derribar un restore a la mitad cuesta mucho más caro que esperar. |
| Una escritura legítima de la propia plataforma, larga pero activa | Prefiere aumentar el tope (abajo) a matar la sesión. |
| Nada con tiempo relevante | El bloqueo ya pasó. Solo levanta los servicios de nuevo. |

### Cuándo aumentar el tope en lugar de derribar la sesión {#quando-aumentar-o-teto-em-vez-de-derrubar-a-sessão}

El tope existe para que **no te quedes ciego**, no para forzar una ventana de 15 segundos. Auméntalo cuando la espera sea **legítima y previsible**:

- la base tiene un mantenimiento pesado en curso (`VACUUM FULL`, reindexación, restore) que prefieres dejar terminar;
- tu instalación es grande y el `ALTER TABLE` legítimamente tarda en conseguir el bloqueo en un horario movido;
- estás actualizando **sin** ventana de mantenimiento, con la recolección corriendo, y las escrituras normales compiten por la tabla.

Ajusta con la variable `APP_DB_MIGRATION_LOCK_TIMEOUT_MS` (en **milisegundos**), en los servicios que ejecutan la migración — la API y los de recolección:

```yaml
# compose/docker-compose.yml — no serviço centralops e nos collector-*
environment:
  APP_DB_MIGRATION_LOCK_TIMEOUT_MS: "60000"   # 60 s
```

En Helm, por la misma ruta de variables de entorno del chart.

:::warning[Aumentar el tope no es desactivarlo]

Un valor **inválido o menor/igual a cero cae al valor por defecto** de 15 s — a propósito. No existe "sin tope": desactivarlo reintroduce exactamente el cuelgue-para-siempre que esta versión vino a arreglar, y un error de tipeo no debería lograr eso.

Sube el valor con moderación. Un tope de diez minutos devuelve buena parte de la ceguera original: te quedas diez minutos sin saber si está trabajando o esperando.

:::

Si aumentaste el tope y la migración **aún** aborta, el problema no es el tope — es el titular del bloqueo. Vuelve a la consulta de arriba.

### Cómo salir {#como-sair-1}

1. **Identifica al titular** con las consultas de arriba y decide: esperar a que termine, o derribar por el `pid`.
2. **Si vas a derribar**, usa `pg_terminate_backend(<pid>)` — y lee antes la advertencia de la sección anterior sobre lo que hace ese comando.
3. **Levanta los servicios de nuevo.** La migración retoma desde el punto en que se detuvo; los pasos que ya habían hecho commit no se rehacen.

## Próximos pasos {#próximos-passos}

- **¿La actualización se trabó y quieres las notas de la versión?** Consulta [Actualizar de versión](../deployment/upgrading).
- **¿Los eventos de una integración específica dejaron de llegar?** Consulta [Recolectores](../pipelines/collectors.md).
- **¿La plataforma está en línea, pero quieres entender la salud del procesamiento?** Consulta [Salud del Pipeline](../operations/pipeline-health.md).
