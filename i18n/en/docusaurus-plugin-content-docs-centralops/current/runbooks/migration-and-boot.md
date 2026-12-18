---
sidebar_position: 10
title: "Is the platform not responding? What to do"
description: Signs that CentralOps is down, what to check in the interface and when to contact the admin, plus recovery from a hung migration or a lock timeout.
---

# Is the platform not responding? What to do

Sometimes CentralOps may be slow to load, show errors when you open a screen, or not display data that you know exists. This page helps you recognize these signs, run the simple checks within your reach in the interface, and know **when** and **how** to contact the platform administrator.

> Nothing **in this first part** requires a terminal, commands, or technical knowledge. Everything is done through the web interface or consists of notifying the right person.

:::note[Are you the administrator and did the platform stop right after an upgrade?]

Two sections at the end of this page are for you. Both require access to the terminal and the database. Choose based on the **API log**:

- **The log stopped at the migration line and never moved on**, with no error at all: **[The upgrade hung on the migration](#upgrade-pendurado)**. The API did not crash; it was blocked before starting.
- **The log shows a `lock timeout` error** and the container restarts in a loop: **[The migration aborted with "lock timeout"](#lock-timeout)**. Here the process died, and the error tells you why.

:::

## When to use it {#quando-usar}

- **Right after a maintenance window or upgrade**: you try to sign in and the login screen does not load, or you get in but the screens are empty. Before opening an urgent ticket, check whether the problem is only with you or with the whole platform.
- **In the middle of a SOC shift**: you open **Overview → Dashboard** or **Detect → Saved queries** and the data has not updated for a while. You need to decide quickly whether this is a platform failure or just an absence of new events.
- **When colleagues report problems**: several analysts say "CentralOps is down". You want to run a quick, standardized check before escalating to infrastructure.

## Signs that something is wrong {#sinais-de-que-algo-está-errado}

| What you observe | What it usually means |
| --- | --- |
| The login screen does not open or keeps spinning without finishing | The platform may be restarting or unavailable |
| You can sign in, but the screens appear blank or show an error when loading | The interface is up, but the service behind it is not ready yet |
| One specific screen fails (e.g., **Integrations** lists nothing), but everything else works | It may be a localized problem in that area, not the whole platform |
| The **Dashboard** numbers or the query results in **Saved queries** have been "frozen" for a long time | It may be a lack of new events **or** background processing that has stopped |

## Step by step (everything in the interface) {#passo-a-passo-tudo-pela-interface}

Run these checks in order. Most cases are resolved or clarified by the first two.

### 1. Reload the page and try again {#1-recarregue-a-página-e-tente-de-novo}

Refresh the page in the browser and wait a few moments. Right after maintenance, it is common for the platform to take a short time to become fully available. Wait one to two minutes and try again before concluding that it is down.

### 2. Confirm whether it is only you {#2-confirme-se-é-só-com-você}

- Try to access it from another tab or another browser.
- Ask a colleague whether they also have no access.

If **only you** are affected, it may be an expired session (sign out and sign back in) or a problem with your local network. If **everyone** is affected, it is probably the platform, so move on to step 3.

### 3. Check whether it is the whole platform or just one screen {#3-veja-se-é-a-plataforma-inteira-ou-só-uma-tela}

If you can sign in, open a few screens from different areas of the side menu, for example:

- **Overview → Dashboard**
- **Detect → Saved queries**
- **Collect → Integrations**

- If **all** of them fail to load, the problem is general.
- If **only one** fails and the others work, the problem is localized to that area.

Note which screens work and which do not. This helps a lot whoever investigates.

### 4. Check whether the data is merely stalled (not missing) {#4-verifique-se-os-dados-estão-apenas-parados-não-ausentes}

If the screens open but the numbers seem "frozen":

- In **Overview → Pipeline health**, check whether event processing is happening normally.
- In **Detect → Saved queries** and **Overview → Dashboard**, look at the timestamps of the most recent events.

If the most recent events stopped at the same time and do not start arriving again, record that time. It indicates that background processing (which receives and handles events) may have stopped, and it is important information for the administrator.

## When and how to contact the administrator {#quando-e-como-acionar-o-administrador}

Contact the platform administrator when:

- The platform is still unavailable after you wait a few minutes and reload.
- **All** users are affected, not just you.
- The data is clearly stalled (new events stopped appearing) and does not come back.
- A screen essential to your operation keeps failing after the checks above.

To get fast support, describe what you observed:

- **What you tried to do** (e.g., "open the Saved queries screen").
- **What happened** (e.g., "it keeps spinning and never loads" or "it shows an error when loading").
- **Who is affected** (only you or all your colleagues).
- **Since when** you noticed the problem, with an approximate time.
- **Which screens work and which do not**, if you ran that check.
- If applicable, **since what time events stopped** arriving.

> Recovering the platform (bringing the services up, restoring the database and processing) is done by the infrastructure team. This work is not done through the CentralOps interface and is not the user's responsibility. Your role is to recognize the symptom, run the simple checks above, and pass this information on to the administrator.

If what you described was "it stopped right after the upgrade", the administrator has a ready-made procedure for this case: **[The upgrade hung on the migration](#upgrade-pendurado)**, just below.

## What **not** to do {#o-que-não-fazer}

- Do not keep reloading the page dozens of times within a few seconds. This does not speed up recovery.
- Do not conclude that you "lost data" just because a screen is empty: often the platform is simply still starting. Confirm with the administrator before assuming loss.
- Do not try to "restart" anything on your own; there is nothing in the interface for that, and recovery is the infrastructure's responsibility.

## The upgrade hung on the migration {#upgrade-pendurado}

:::info[From here down is the administrator's procedure]

This section requires access to the host terminal (or the cluster) and to the platform database. It covers **one** symptom: you changed the image tag, brought the services up, and the API **never finished starting**, with no error in the log.

:::

The defect is in **2.3.0** and appears only when it starts on top of a database **that already had data**. **2.3.1 fixes it**, and that is where this runbook ends up taking you.

### Symptom {#sintoma}

- The API container shows as `unhealthy` and never becomes healthy. In Kubernetes, the pod never reaches `Ready` and ends up being restarted by the `startupProbe`.
- The API log **stops** at the migration line and does not move on:

  ```
  start-api: migração de schema (python -m app.db.migrate)...
  ```

  After that, nothing. No exception, no warning, no new line, not even after you wait ten minutes. It is this silence that misleads: it looks like "still working".

- The container **did not crash**:

  ```bash
  docker inspect -f '{{.State.Status}} exit={{.State.ExitCode}} health={{.State.Health.Status}}' \
    $(docker compose -f compose/docker-compose.yml ps -q centralops)
  # running exit=0 health=unhealthy
  ```

  `running` with `exit=0` is the signature of this case. A process that died from lack of memory, a wrong credential, or an invalid schema would leave a **nonzero** exit code and a message in the log. Here the process is alive and **blocked**, waiting for something that never comes.

- The collection services end up in the same state, for the same reason: each one runs the same migration before starting (`start-collector: migração de schema...`).

:::note[A freshly created test environment does not reproduce it]
The hang depends on there being a new column to add to a table **that already exists with data**. On a clean installation the schema is created whole at once and the problematic step never even runs, which is why a stack created from scratch starts on 2.3.0 with no symptom at all. Reproducing it requires a copy of the production database.
:::

### How to confirm {#como-confirmar}

Open a `psql` session on the platform database. With Compose:

```bash
docker compose -f compose/docker-compose.yml exec postgres \
  psql -U centralops -d centralops
```

In Kubernetes, Postgres is usually managed and lives outside the cluster, so use the `psql` client you already use to administer that instance.

List the open sessions:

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

In the deadlock, the output looks like this. This is the real case that originated the runbook:

```
 pid | state               | wait_event_type | wait_event | tempo_na_transacao | query
-----+---------------------+-----------------+------------+--------------------+-----------------------------------
  42 | idle in transaction | Client          | ClientRead | 00:41:12           | UPDATE integrations SET ...
  50 | active              | Lock            | relation   | 00:41:12           | SELECT pg_catalog.pg_attribute...
  51 | active              | Lock            | advisory   | 00:38:02           | SELECT pg_advisory_lock(202235908)
```

How to read each row:

| What you see | What it means |
|---|---|
| `idle in transaction` + `ClientRead` | This session **opened a transaction, changed things, and stopped**. The database is neither stuck nor slow: it is **idle, waiting for the client** to send the next command. The process on the outside is the one that does not send it. |
| `Lock` / `relation` | This session wants to modify a **table** and is queued behind a lock that another session holds. |
| `Lock` / `advisory` | This session is waiting for its **turn to migrate**. The platform serializes the migration with a lock (`pg_advisory_lock(202235908)`) so that replicas and workers do not apply the same DDL at the same time. Whoever shows up here is a **victim**, not the cause; it is usually another container trying to start. |

The signature of the deadlock is the **first two** rows together: `idle in transaction`/`ClientRead` on one side, `Lock`/`relation` on the other, with **practically identical time in transaction that only keeps growing**. In the case above, pids `42` and `50` are **two connections from the same process**: the first holds the `integrations` table and waits for the process to speak; the process is stuck on the second, which waits for the table to be released. The cycle exists, but it **runs outside the database**, and that is exactly why the database does not see it.

:::warning[Postgres will not undo this on its own]
The Postgres deadlock detector sees **cycles of lock waits**. From its point of view there is no cycle here: pid 42 is not waiting for any lock; it is waiting for the **client**. So nothing expires, nothing appears in the error log, and nothing is aborted. The deadlock remains indefinitely until someone intervenes.
:::

While it lasts, **any** query against `integrations` joins the queue, including those from containers that were healthy.

### How to get out {#como-sair}

Three steps, **in this order**. Read step 2 in full before running it.

#### 1. Stop whoever is trying to start {#1-pare-quem-está-tentando-subir}

While the containers restart in a loop, each attempt opens new sessions, and you would be killing the old ones for nothing.

```bash
docker compose -f compose/docker-compose.yml stop centralops \
  collector-worker-priority collector-worker-bulk collector-worker-maintenance \
  collector-worker-query collector-dispatcher collector-raw-processor \
  collector-kafka-dispatcher collector-beat
```

In Kubernetes, scale the replicas to zero:

```bash
kubectl -n centralops scale deploy/centralops-api --replicas=0
kubectl -n centralops get deploy -o name | grep worker | xargs -n1 kubectl -n centralops scale --replicas=0
kubectl -n centralops scale deploy/centralops-raw-processor deploy/centralops-kafka-dispatcher --replicas=0
```

`stop` sends `SIGTERM`, which often already ends the stuck process, and Postgres rolls back the transaction on its own. **Run the query from the previous section again.** If no platform session is left, skip straight to step 3.

#### 2. Terminate the remaining sessions {#2-derrube-as-sessões-que-sobraram}

A session can remain `idle in transaction` even with the container already dead: Postgres only notices that the client is gone when it tries to talk to it, and nobody is talking. As long as it exists, it holds the table.

Terminate **by `pid`**, one by one, starting with the one that is `idle in transaction`:

```sql
SELECT pg_terminate_backend(42);
```

:::danger[What this command really does: do not copy it blindly]

`pg_terminate_backend` **aborts the in-progress transaction** of the session you specify. That is why it solves the problem, and that is why it calls for care:

- **Against the hung migration, it is safe, but not because "everything is undone".** The migration is **not** a single transaction: it is about **twenty independent steps**, each with its own commit (dropping legacy tables, creating what is missing, and then a sequence of sibling alterations). Aborting midway undoes **only the step in progress**; the ones that already committed remain applied. This is safe because **each step is idempotent**: it checks what already exists before acting. The state that remains is **partial but valid**, never a half-added column or an inconsistent schema, and **the next boot completes what was missing on its own**. There is no manual database step to "fix" the half that was left.
- **In this 2.3.0 hang, not even a partial state remains.** Here it was verified that the database stays exactly as it was: the deadlock happens **inside the first large block of alterations, before its commit**, and the earlier steps had nothing to do, since 2.3.0 creates no new table, so the creation stage is a no-op on a 2.2.0 database. That is why going back to 2.2.0 (step 3) works with no database adjustment.
- **Against anything else, it is not safe.** A `pid` that does not belong to the migration may be a legitimate collection write, and terminating it throws that batch away. Do **not** fire the command against everything that shows up in `pg_stat_activity`: look at the `query` column of each `pid` in the previous query and terminate only those that are part of the deadlock.
- **This does not fix the defect.** If you bring **2.3.0** up again, the boot hangs at the same point. The way out is step 3.

:::

Confirm that the sessions are gone by repeating the query. Those that were in `Lock`/`advisory` leave on their own as soon as the first one drops.

#### 3. Start on 2.3.1 {#3-suba-na-231}

Change the image tag to **2.3.1** and recreate the services. The generic mechanics (Compose and Helm) are in **[Upgrading](../deployment/upgrading)**. There is no manual database step: the migration that used to hang now passes straight through, and the log continues to the server start.

:::tip[If you do not have 2.3.1 at hand yet]
Going back to the **immutable 2.2.0 tag** also restores the service, precisely because 2.3.0 never applied anything to the database. It is a temporary stop, not the destination: 2.2.0 does not have what 2.3.0 brought.
:::

Confirm that the boot got past the point where it used to hang:

```bash
docker compose -f compose/docker-compose.yml ps          # centralops: healthy
docker compose -f compose/docker-compose.yml logs centralops | grep edition=
```

And confirm that the database is back to normal: repeating the `pg_stat_activity` query, no session should be left `idle in transaction` accumulating time.

### The cause {#a-causa}

The schema migration opened a **second database connection** in the middle of its own transaction, just to check which columns the table already had, and that second connection ended up waiting for the release of a table that the **first** connection, from the same migration, kept locked.

The defect had existed for several versions, dormant. What woke it up was **2.3.0** being the first in a long time to add a column to `integrations`, and only on databases that already existed, because only they have a column to add.

**Fixed in 2.3.1**: the check now uses the connection of the transaction itself. There is no second connection, no wait, and the step remains idempotent.

## The migration aborted with "lock timeout" {#lock-timeout}

:::info[From here down is also the administrator's procedure]

This is the **other** possible outcome, and it is the desirable one. Starting with **2.3.1**, the migration has a **lock wait ceiling**: instead of hanging silently, it gives up and aborts the boot with an explicit error. The default is **15 seconds**.

You traded "stuck forever, with no clue" for "failed fast, with the reason in the log". If you got here, the mechanism worked.

:::

### Symptom {#sintoma-1}

Unlike the previous case, here **the process dies**, and that is why the container **really** enters a restart loop:

```bash
docker compose -f compose/docker-compose.yml ps centralops
# NAME         STATUS
# centralops   Restarting (1) 4 seconds ago
```

`Restarting (1)` is the signature: the **`1`** is the exit code, and it is exactly what separates this case from the previous one, where the process stayed alive with `exit=0`. If you catch the container in the middle of an attempt, `STATUS` flashes to `Up`; wait a few seconds and look again, or check the restart counter.

And the log, this time, **tells you what happened**:

```
start-api: migração de schema (python -m app.db.migrate)...
ERROR [app.db.migrate] migrate: falha ao inicializar o schema
  ...
  sqlalchemy.exc.OperationalError: (psycopg2.errors.LockNotAvailable)
  canceling statement due to lock timeout
start-api: migração FALHOU — abortando.
```

| Signal | This case (lock timeout) | The previous case (hung) |
|---|---|---|
| Container state | `restarting`, `exit=1` | `running`, `exit=0` |
| Log | explicit error within seconds | silence, indefinitely |
| Who resolves it on its own | nobody, but you **see** the problem | nobody, and you **do not see** it |

**What this means:** the migration needed to alter a table, but **another database session was already holding it**, and did not release it within the ceiling. The migration did not apply that step. Since each step is idempotent, the next boot resumes where it left off; but it will fail again as long as the lock holder is still there.

### Who is holding the lock {#quem-está-segurando-o-bloqueio}

Open a `psql` session on the platform database (same command as in the previous section) and ask **who is blocking whom**:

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

If the migration has already aborted, it no longer shows up as blocked, but the **holder** is still there. List the candidates directly:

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

Interpret by the **time in transaction** and the `query` column:

| What you find | What to do |
|---|---|
| A session that has been `idle in transaction` for minutes or hours | This is the classic suspect: someone opened a transaction and did not close it (a forgotten open `psql`, an interrupted script, a BI tool). Confirm with the person and terminate by `pid`; the same warning about `pg_terminate_backend` from the previous section applies. |
| A `VACUUM FULL`, `CREATE INDEX`, or restore/backup in progress | **Do not terminate it.** Wait for it to finish and bring the services up again. Killing a restore midway costs far more than waiting. |
| A legitimate write by the platform itself, long but active | Prefer raising the ceiling (below) to killing the session. |
| Nothing with a relevant time | The lock has already passed. Just bring the services up again. |

### When to raise the ceiling instead of terminating the session {#quando-aumentar-o-teto-em-vez-de-derrubar-a-sessão}

The ceiling exists so that you do **not go blind**, not to force a 15-second window. Raise it when the wait is **legitimate and predictable**:

- the database has heavy maintenance in progress (`VACUUM FULL`, reindexing, restore) that you prefer to let finish;
- your installation is large and the `ALTER TABLE` legitimately takes a while to get the lock at a busy time;
- you are upgrading **without** a maintenance window, with collection running, and normal writes compete for the table.

Adjust it with the `APP_DB_MIGRATION_LOCK_TIMEOUT_MS` variable (in **milliseconds**), on the services that run the migration, the API and the collection ones:

```yaml
# compose/docker-compose.yml — no serviço centralops e nos collector-*
environment:
  APP_DB_MIGRATION_LOCK_TIMEOUT_MS: "60000"   # 60 s
```

In Helm, use the same environment variable path of the chart.

:::warning[Raising the ceiling is not turning it off]

A value that is **invalid or less than or equal to zero falls back to the default** of 15 s, on purpose. There is no "no ceiling": turning it off reintroduces exactly the hang-forever behavior that this version came to fix, and a typo should not be able to do that.

Raise the value sparingly. A ten-minute ceiling gives back much of the original blindness: you spend ten minutes not knowing whether it is working or waiting.

:::

If you raised the ceiling and the migration **still** aborts, the problem is not the ceiling, it is the lock holder. Go back to the query above.

### How to get out {#como-sair-1}

1. **Identify the holder** with the queries above and decide: wait for it to finish, or terminate by `pid`.
2. **If you are going to terminate it**, use `pg_terminate_backend(<pid>)`, and first read the warning in the previous section about what that command does.
3. **Bring the services up again.** The migration resumes from the point where it stopped; the steps that had already committed are not redone.

## Next steps {#próximos-passos}

- **Did the upgrade hang and you want the release notes?** See [Upgrading](../deployment/upgrading).
- **Did events from a specific integration stop arriving?** See [Collectors](../pipelines/collectors.md).
- **Is the platform up, but you want to understand the health of processing?** See [Pipeline health](../operations/pipeline-health.md).
