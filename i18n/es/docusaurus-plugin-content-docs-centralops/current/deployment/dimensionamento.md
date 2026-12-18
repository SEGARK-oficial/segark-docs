---
sidebar_position: 2
title: Dimensionamiento y requisitos previos
description: "Requisitos de software y hardware de CentralOps en un único host, con estimaciones por volumen de integraciones y eventos y los ajustes recomendados de los contenedores."
---

# Dimensionamiento y requisitos previos

Esta página describe los requisitos para instalar CentralOps en un único host
con Docker Compose y los recursos recomendados según el volumen de datos.
Para instalaciones con varios nodos o alta disponibilidad, consulta
[Kubernetes / Helm](deployment/kubernetes.md).

## Requisitos de software {#requisitos-de-software}

| Componente | Requisito |
| --- | --- |
| Sistema operativo | Linux de 64 bits con cgroup v2 (predeterminado en las distribuciones actuales) |
| Docker Engine | 24 o superior |
| Docker Compose | Plugin v2.24 o superior (`docker compose version`) |
| Hora | Sincronizada por NTP |
| Puertos en el host | 3000 (HTTP) y 3443 (HTTPS) |
| Red | Salida HTTPS hacia las APIs de las fuentes integradas y hacia los destinos |

## Requisitos de hardware {#requisitos-de-hardware}

La tabla siguiente presenta los recursos recomendados para un host **dedicado**
a CentralOps.

| Integraciones | Eventos por segundo (promedio) | vCPU | Memoria RAM | Almacenamiento (SSD) |
| --- | --- | --- | --- | --- |
| Hasta 30 | Hasta 300 | 4 | 8 GB | 100 GB |
| 30 a 80 | Hasta 800 | 8 | 16 GB | 250 GB |
| 80 a 150 | Hasta 2.000 | 16 | 32 GB | 500 GB |

Los valores son estimaciones de referencia. El consumo real depende del tamaño
promedio de los eventos, del número de destinos y de las reglas de normalización
y enriquecimiento aplicadas. En integraciones multi-tenant, como una consola de
MSSP, cuenta una integración por cada cliente recolectado.

Por encima de 150 integraciones o 2.000 eventos por segundo, se recomienda la
instalación en [Kubernetes](deployment/kubernetes.md), con Postgres y Kafka
administrados.

### Almacenamiento {#armazenamento}

Usa **SSD con al menos 3.000 IOPS**. La cola de eventos, Postgres y Redis
escriben de forma continua; en discos más lentos, los picos de uso de memoria se
convierten en espera de disco y el host deja de responder.

El espacio lo ocupa principalmente la cola de eventos, que retiene los datos
durante los períodos siguientes:

| Etapa de la cola | Contenido | Retención predeterminada | Variable |
| --- | --- | --- | --- |
| Entrada | Eventos recolectados, antes de la normalización | 24 horas | `KAFKA_RAW_RETENTION_MS` |
| Entrega | Una copia del evento normalizado por destino | 48 horas | `KAFKA_DELIVER_RETENTION_MS` |
| Espera | Eventos que un destino no disponible no recibió | 7 días | `KAFKA_PARKED_RETENTION_MS` |

Para estimar el espacio de la cola:

```text
fila (GB) = eventos/s × tamanho médio do evento (KB) × 86.400 × (1 + 2 × destinos) ÷ 5.242.880
```

El divisor considera una compresión de cerca de 5 veces. Ejemplo: 300 eventos
por segundo de 1,5 KB con dos destinos ocupan cerca de 37 GB. Mientras un
destino no esté disponible, sus eventos se acumulan en la etapa de espera y se
suman a este valor.

Reserva también de 20 a 50 GB para Postgres. Los logs de los contenedores tienen
rotación automática (5 archivos de 20 MB por contenedor).

### Máquinas virtuales {#máquinas-virtuais}

- **Reserva toda la memoria de la VM** en el hipervisor. Sin reserva, el
  hipervisor puede recuperar memoria de la VM (*ballooning*) y forzar el uso de swap.
- **Mantén el swap del host en 2 GB como máximo** y `vm.swappiness` en 10. Los
  contenedores de CentralOps no usan swap.

### Host compartido {#host-compartilhado}

Los requisitos anteriores consideran un host dedicado. Si el host ejecuta otros
servicios, suma su consumo a los valores de la tabla, define límites de memoria
también para esos servicios y mantén al menos un 25% de la RAM libre para el
caché de disco del sistema operativo.

## Ajuste de los contenedores {#ajuste-dos-containers}

Los valores predeterminados de `docker-compose.yml` corresponden a la primera
fila de la tabla de hardware (4 vCPU y 8 GB). Para hosts más grandes, define las
variables siguientes en el archivo `compose/.env` y recrea los contenedores:

```bash
cd compose
docker compose up -d
```

Valores recomendados por tamaño de host. El orden de los valores sigue el orden
de las variables en la misma fila.

| Servicio | Variables | 8 GB (predeterminado) | 16 GB | 32 GB |
| --- | --- | --- | --- | --- |
| Recolección prioritaria | `COLLECTOR_PRIORITY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1g | 2 · 4 · 1g | 3 · 4 · 1g |
| Recolección en lote | `COLLECTOR_BULK_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1536m | 1 · 8 · 2g | 2 · 8 · 2g |
| Consultas | `COLLECTOR_QUERY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 1 · 4 · 1g | 2 · 4 · 1g |
| Mantenimiento | `COLLECTOR_MAINTENANCE_CONCURRENCY` · `_MEMORY_LIMIT` | 2 · 768m | 4 · 768m | 4 · 1g |
| Reenvío de la DLQ | `COLLECTOR_DISPATCHER_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 2 · 2 · 1g | 2 · 2 · 1g |
| Procesamiento | `COLLECTOR_RAW_PROCESSOR_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1536m |
| Entrega | `COLLECTOR_KAFKA_DISPATCHER_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1g |
| Programador | `COLLECTOR_BEAT_REPLICAS` | 1 | 1 | 2 |
| API | `API_MEMORY_LIMIT` | 1g | 1g | 2g |
| Postgres | `POSTGRES_MEMORY_LIMIT` | 1g | 2g | 4g |
| Redis | `REDIS_MAXMEMORY` · `REDIS_MEMORY_LIMIT` | 512mb · 768m | 1024mb · 1536m | 2048mb · 3g |
| Cola de eventos | `REDPANDA_SMP` · `REDPANDA_MEMORY` · `REDPANDA_MEMORY_LIMIT` | 1 · 512M · 1g | 1 · 1G · 1536m | 2 · 2G · 3g |

Los nombres abreviados usan el prefijo de la misma fila. Por ejemplo, en la
recolección prioritaria, `_CONCURRENCY` corresponde a `COLLECTOR_PRIORITY_CONCURRENCY`.

Al ajustar los valores, ten en cuenta dos reglas:

- **La suma de los límites de memoria** de todos los contenedores (límite ×
  réplicas) no debe superar 1,5 veces la RAM del host.
- **`REDIS_MEMORY_LIMIT` debe ser cerca de 1,5 veces `REDIS_MAXMEMORY`.** Redis
  usa memoria más allá de `maxmemory` para buffers y persistencia; con un límite
  menor, el contenedor se termina antes de que Redis descarte datos antiguos.

:::note[Concurrencia y memoria]

Cada proceso de recolección consume cerca de 100 MB de memoria, incluso en
reposo. Aumenta la concurrencia solo cuando los indicadores de la siguiente
sección señalen falta de capacidad.

:::

## Indicadores de capacidad insuficiente {#indicadores-de-capacidade-insuficiente}

| Indicador | Dónde verificar | Ajuste |
| --- | --- | --- |
| Retraso de los datos creciendo en varias integraciones, sin error de recolección | **Salud del Pipeline** | Concurrencia o réplicas de la recolección prioritaria. Si el retraso es de una sola integración, consulta [Eventos que llegan horas después](runbooks/collection-lag-backlog.md). |
| Cola de procesamiento que no disminuye | **Salud del Pipeline** | Réplicas de procesamiento |
| Cola de entrega creciendo con el destino disponible | **Enruta → Destinos** | Réplicas de entrega |
| Contenedor reiniciado por falta de memoria | `docker compose ps` y `docker inspect` (`OOMKilled`) | Límite de memoria del servicio. En workers de recolección, prefiere reducir la concurrencia. |
| Uso creciente de swap en el host | `free -m` | Memoria RAM del host |

Un contenedor marcado como `(unhealthy)` no indica falta de recursos: consulta
[Integración activa que no está recolectando](runbooks/scheduler-stuck.md).

## Próximos pasos {#próximos-passos}

- **[Despliegue con Docker Compose](deployment/docker-compose.md)**: instalación paso a paso.
- **[Kubernetes / Helm](deployment/kubernetes.md)**: varios nodos y alta disponibilidad.
- **[Capacidad de Redis](runbooks/redis-capacity.md)**: dimensionamiento de `REDIS_MAXMEMORY`.
- **[Salud del Pipeline](operations/pipeline-health.md)**: indicadores citados en esta página.
