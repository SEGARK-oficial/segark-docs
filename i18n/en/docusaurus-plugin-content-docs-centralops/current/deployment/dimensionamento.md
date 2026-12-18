---
sidebar_position: 2
title: Sizing and prerequisites
description: "CentralOps software and hardware requirements for a single host, with estimates by number of integrations and events, and recommended container tuning."
---

# Sizing and prerequisites

This page describes the requirements for installing CentralOps on a single host
with Docker Compose, and the recommended resources for each data volume.
For multi-node or high-availability installations, see
[Kubernetes / Helm](deployment/kubernetes.md).

## Software requirements {#requisitos-de-software}

| Component | Requirement |
| --- | --- |
| Operating system | 64-bit Linux with cgroup v2 (the default on current distributions) |
| Docker Engine | 24 or later |
| Docker Compose | Plugin v2.24 or later (`docker compose version`) |
| Clock | Synchronized via NTP |
| Host ports | 3000 (HTTP) and 3443 (HTTPS) |
| Network | HTTPS egress to the integrated sources' APIs and to the destinations |

## Hardware requirements {#requisitos-de-hardware}

The table below shows the recommended resources for a host **dedicated** to
CentralOps.

| Integrations | Events per second (average) | vCPU | RAM | Storage (SSD) |
| --- | --- | --- | --- | --- |
| Up to 30 | Up to 300 | 4 | 8 GB | 100 GB |
| 30 to 80 | Up to 800 | 8 | 16 GB | 250 GB |
| 80 to 150 | Up to 2,000 | 16 | 32 GB | 500 GB |

These values are reference estimates. Actual consumption depends on the average
event size, the number of destinations, and the normalization and enrichment
rules applied. In multi-tenant integrations, such as an MSSP console, count one
integration for each collected customer.

Above 150 integrations or 2,000 events per second, we recommend installing on
[Kubernetes](deployment/kubernetes.md), with managed Postgres and Kafka.

### Storage {#armazenamento}

Use **SSD with at least 3,000 IOPS**. The event queue, Postgres and Redis write
continuously; on slower disks, memory usage spikes turn into disk wait and the
host stops responding.

Most of the space is taken by the event queue, which retains data for the
periods below:

| Queue stage | Content | Default retention | Variable |
| --- | --- | --- | --- |
| Input | Collected events, before normalization | 24 hours | `KAFKA_RAW_RETENTION_MS` |
| Delivery | One copy of the normalized event per destination | 48 hours | `KAFKA_DELIVER_RETENTION_MS` |
| Parking | Events that an unavailable destination did not receive | 7 days | `KAFKA_PARKED_RETENTION_MS` |

To estimate the queue space:

```text
fila (GB) = eventos/s × tamanho médio do evento (KB) × 86.400 × (1 + 2 × destinos) ÷ 5.242.880
```

The divisor assumes compression of about 5x. Example: 300 events per second of
1.5 KB with two destinations take about 37 GB. While a destination is
unavailable, its events accumulate in the parking stage and add to this value.

Also reserve 20 to 50 GB for Postgres. Container logs rotate automatically
(5 files of 20 MB per container).

### Virtual machines {#máquinas-virtuais}

- **Reserve all of the VM's memory** in the hypervisor. Without a reservation,
  the hypervisor can reclaim memory from the VM (*ballooning*) and force swap usage.
- **Keep the host swap at 2 GB or less** and `vm.swappiness` at 10. CentralOps
  containers do not use swap.

### Shared host {#host-compartilhado}

The requirements above assume a dedicated host. If the host runs other
services, add their consumption to the values in the table, set memory limits
for those services as well, and keep at least 25% of RAM free for the operating
system's disk cache.

## Container tuning {#ajuste-dos-containers}

The default values in `docker-compose.yml` match the first row of the hardware
table (4 vCPU and 8 GB). For larger hosts, set the variables below in the
`compose/.env` file and recreate the containers:

```bash
cd compose
docker compose up -d
```

Recommended values by host size. The order of the values follows the order of
the variables in the same row.

| Service | Variables | 8 GB (default) | 16 GB | 32 GB |
| --- | --- | --- | --- | --- |
| Priority collection | `COLLECTOR_PRIORITY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1g | 2 · 4 · 1g | 3 · 4 · 1g |
| Bulk collection | `COLLECTOR_BULK_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1536m | 1 · 8 · 2g | 2 · 8 · 2g |
| Queries | `COLLECTOR_QUERY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 1 · 4 · 1g | 2 · 4 · 1g |
| Maintenance | `COLLECTOR_MAINTENANCE_CONCURRENCY` · `_MEMORY_LIMIT` | 2 · 768m | 4 · 768m | 4 · 1g |
| DLQ resend | `COLLECTOR_DISPATCHER_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 2 · 2 · 1g | 2 · 2 · 1g |
| Processing | `COLLECTOR_RAW_PROCESSOR_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1536m |
| Delivery | `COLLECTOR_KAFKA_DISPATCHER_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1g |
| Scheduler | `COLLECTOR_BEAT_REPLICAS` | 1 | 1 | 2 |
| API | `API_MEMORY_LIMIT` | 1g | 1g | 2g |
| Postgres | `POSTGRES_MEMORY_LIMIT` | 1g | 2g | 4g |
| Redis | `REDIS_MAXMEMORY` · `REDIS_MEMORY_LIMIT` | 512mb · 768m | 1024mb · 1536m | 2048mb · 3g |
| Event queue | `REDPANDA_SMP` · `REDPANDA_MEMORY` · `REDPANDA_MEMORY_LIMIT` | 1 · 512M · 1g | 1 · 1G · 1536m | 2 · 2G · 3g |

The shortened names use the prefix from the same row. For example, for priority
collection, `_CONCURRENCY` stands for `COLLECTOR_PRIORITY_CONCURRENCY`.

When adjusting the values, follow two rules:

- **The sum of the memory limits** of all containers (limit × replicas)
  must not exceed 1.5 times the host's RAM.
- **`REDIS_MEMORY_LIMIT` should be about 1.5 times `REDIS_MAXMEMORY`.** Redis
  uses memory beyond `maxmemory` for buffers and persistence; with a lower
  limit, the container is killed before Redis evicts old data.

:::note[Concurrency and memory]

Each collection process consumes about 100 MB of memory, even when idle.
Increase concurrency only when the indicators in the next section point to a
lack of capacity.

:::

## Signs of insufficient capacity {#indicadores-de-capacidade-insuficiente}

| Indicator | Where to check | Adjustment |
| --- | --- | --- |
| Data lag growing across several integrations, with no collection error | **Pipeline Health** | Concurrency or replicas of priority collection. If the lag affects a single integration, see [Events arriving hours late](runbooks/collection-lag-backlog.md). |
| Processing queue that does not shrink | **Pipeline Health** | Processing replicas |
| Delivery queue growing while the destination is available | **Route → Destinations** | Delivery replicas |
| Container restarted due to lack of memory | `docker compose ps` and `docker inspect` (`OOMKilled`) | The service's memory limit. For collection workers, prefer reducing concurrency. |
| Growing swap usage on the host | `free -m` | Host RAM |

A container marked `(unhealthy)` does not indicate a lack of resources: see
[Active integration is not collecting](runbooks/scheduler-stuck.md).

## Next steps {#próximos-passos}

- **[Docker Compose deployment](deployment/docker-compose.md)**: step-by-step installation.
- **[Kubernetes / Helm](deployment/kubernetes.md)**: multiple nodes and high availability.
- **[Redis capacity](runbooks/redis-capacity.md)**: sizing `REDIS_MAXMEMORY`.
- **[Pipeline Health](operations/pipeline-health.md)**: indicators mentioned on this page.
