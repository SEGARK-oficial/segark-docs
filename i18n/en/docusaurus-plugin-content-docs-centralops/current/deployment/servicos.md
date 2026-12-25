---
sidebar_position: 3
title: What each service does
description: "The services that come up with CentralOps, in plain language: the role each one plays along the event's path and what you notice when one of them stops."
---

# What each service does

When you install CentralOps, you see a list of services: containers in Docker Compose, Deployments in Kubernetes. Each one takes care of part of the work. This page explains each one in plain words and tells you what you notice when one of them stops.

You do not need to configure any of them to use the product. Knowing who does what helps you read a warning on [Pipeline health](../operations/pipeline-health.md), decide what to restart and ask for help more precisely.

## When to use it {#quando-usar}

- **A service shows as stopped or restarting** and you want to know the impact before acting.
- **Events stopped reaching the destination** and you want to know where to start looking.
- **You need more capacity** and want to know which service to scale.

## The path of an event {#o-caminho-de-um-evento}

Think of an assembly line with four stations:

1. **Arrival.** CentralOps fetches events from the vendors' APIs, or the vendor sends the events on its own (over HTTP or syslog).
2. **Conveyor belt.** Every event that arrives goes onto a conveyor belt, `redpanda`. It stays there safely: if a station further down stops, nothing is lost, it only piles up.
3. **Processing.** `collector-raw-processor` takes events off the belt, discards repeated copies, standardizes each event with the integration's mapping and decides where it goes.
4. **Delivery.** `collector-kafka-dispatcher` sends the finished events to each destination: Wazuh, Splunk, a data lake and so on.

Around the line, other services take care of the interface, scheduling, the platform's data and routine tasks.

## The services, one by one {#os-serviços-um-a-um}

The names below are the Docker Compose ones. In Kubernetes they change a little: see [names in Kubernetes](#nomes-no-kubernetes).

### Access {#acesso}

| Service | What it does | If it stops |
|---|---|---|
| `frontend` | The front door (ports 3000 and 3443). It shows the screens and passes every request on to the API, including the events vendors send over HTTP. | The interface does not open and events sent over HTTP do not arrive. Collection and delivery keep going. |
| `centralops` | The API. Login, permissions, every screen and every setting go through it. It also receives events sent over HTTP and puts them on the belt. | The interface opens, but it does not load data or let anyone sign in. Events sent over HTTP are refused. Collection and delivery keep going. |

### Event arrival {#chegada-dos-eventos}

| Service | What it does | If it stops |
|---|---|---|
| `collector-worker-priority` | Fetches real-time events from vendors, such as alerts, in cycles of a few minutes. | New alerts are no longer fetched. When it comes back, it picks up where it left off. |
| `collector-worker-bulk` | Runs the heavy fetches: audit logs, large volumes and historical re-collection of up to 90 days. It is kept separate so a big job does not delay alerts. | Heavy collections and historical re-collections wait. Alerts are not affected. |
| `syslog-receiver` | Receives the events that firewalls and other devices send over syslog (ports 514 and 6514). It starts by default and only accepts registered sources; `SYSLOG_RECEIVER_REPLICAS=0` turns it off. See [Native syslog receiver](../integrations/syslog-receiver.md). | Devices that send syslog have no one to receive them. |

### Processing and delivery {#processamento-e-entrega}

| Service | What it does | If it stops |
|---|---|---|
| `redpanda` | The conveyor belt. It keeps each received event until it is processed, and each processed event until it is delivered. | Nothing moves: collection, processing and delivery stop together. What was already on the belt stays stored. |
| `collector-raw-processor` | The heart of the pipeline. For each event it takes off the belt, it: discards the copy if the event has already been through; applies the mapping and standardizes the event; sets aside in [Quarantine](../operations/quarantine.md) what it could not standardize; adds the configured enrichment; applies the routes. At the end, it puts the event back on the belt, ready for delivery. | Collection keeps going, but events pile up on the belt and nothing new reaches the destinations. On Pipeline health, the delay grows. Nothing is lost: when it comes back, it processes the backlog. |
| `collector-kafka-dispatcher` | The courier. It sends the finished events to each destination. When a destination is down or slow, it holds that destination's events and tries again later, without delaying the others. | Processed events wait on the belt and no destination receives anything. When it comes back, it delivers the backlog. |
| `collector-dispatcher` | Despite the name, it does not handle day-to-day delivery. It only resends what is in the [Resend queue](../outputs/destination-operations.md#fila-de-reenvio-eventos-recusados) when you ask for it in the interface. | Resend requests wait. Normal delivery is not affected. |

### Scheduling and routine {#agendamento-e-rotina}

| Service | What it does | If it stops |
|---|---|---|
| `collector-beat` | The clock. It triggers each task at the right time: each collection cycle, each cleanup, each scheduled search. There is only one, on purpose. | No new collection starts and routine tasks stop. Whatever was already running finishes. |
| `collector-worker-maintenance` | Routine tasks: deleting data past its retention period, expiring stale access tokens and keeping the sync with some vendors, among others. | Nothing changes right away. Cleanups fall behind until it comes back. |
| `collector-worker-query` | Runs the searches made directly against vendors: [Federated search](../operations/federated-search.md) and the schedules in **Detect → Schedules**. | Federated and scheduled searches wait. Collection and delivery are not affected. |

### Platform data {#dados-da-plataforma}

| Service | What it does | If it stops |
|---|---|---|
| `postgres` | The platform's database. It stores users, organizations, integrations, mappings, routes, destinations, Quarantine, the Resend queue and the action history. | Almost everything stops: the interface, collection and processing depend on it. |
| `redis` | Fast memory. It remembers for a while which events have already been through, so the same event is not delivered twice, and it keeps the counters for the health screens. | Collection and processing fail until it comes back. |
| `redis-control` | The schedule. It holds the tasks the clock (`collector-beat`) asked for until a service picks each one up. It is kept separate from `redis` so the schedule is never wiped for lack of space. | Tasks stop being triggered and run: no new collection, no cleanup. |
| `pgbouncer` | **Optional.** Manages connections to the database when there are many processes. It only comes up with the `pgbouncer` profile on. See [PgBouncer](./docker-compose.md#pgbouncer-opcional). | Since it sits in front of the database, it is as if the database were down. |
| `redis-enrich` | **Optional.** Keeps the answers from external enrichment lookups (VirusTotal, AbuseIPDB, OTX, GreyNoise), so the same IP or file is not looked up again and again. Without it, those sources do not run. It only comes up with the `enrich` profile on. See [What enrichment is](../enrichment/overview.md). | Those enrichment sources stop running. The rest of the pipeline carries on normally. |

## When capacity runs short {#quando-falta-capacidade}

- **Events arrive faster than they are processed** (the delay grows on Pipeline health, and destinations are up to date): scale `collector-raw-processor`.
- **Processing is up to date, but destinations receive late:** scale `collector-kafka-dispatcher`.
- **Collection falls behind at the vendors:** scale the collection services (`collector-worker-priority` and `collector-worker-bulk`).

How to tune each service on a single host is in [Sizing and prerequisites](./dimensionamento.md#ajuste-dos-containers). On Kubernetes, the reference numbers are in [Sizing](./kubernetes.md#dimensionamento).

## Names in Kubernetes {#nomes-no-kubernetes}

In Kubernetes, each service becomes a Deployment with the installation's name in front (for example, `centralops-raw-processor`).

| Docker Compose | Kubernetes (Helm) |
|---|---|
| `centralops` | `<installation>-api` |
| `frontend` | `<installation>-frontend` |
| `collector-worker-priority` | `<installation>-worker-priority` |
| `collector-worker-bulk` | `<installation>-worker-bulk` |
| `collector-worker-maintenance` | `<installation>-worker-maintenance` |
| `collector-worker-query` | `<installation>-worker-query` |
| `collector-dispatcher` | `<installation>-worker-dispatcher` |
| `collector-beat` | `<installation>-worker-beat` |
| `collector-raw-processor` | `<installation>-raw-processor` |
| `collector-kafka-dispatcher` | `<installation>-kafka-dispatcher` |
| `syslog-receiver` | `<installation>-syslog-receiver` |

In production on Kubernetes, the database, Redis and the conveyor belt are usually managed services, outside the chart. See [Deploy with Kubernetes](./kubernetes.md).

## Next steps {#próximos-passos}

- **[Pipeline health](../operations/pipeline-health.md)**: where to see whether a stage is falling behind.
- **[Deploy with Docker Compose](./docker-compose.md)**: bring up and operate the stack.
- **[Configuration](./configuration.md)**: each service's variables.
