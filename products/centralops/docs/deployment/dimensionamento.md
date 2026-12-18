---
sidebar_position: 2
title: Dimensionamento e pré-requisitos
description: "Requisitos de software e hardware do CentralOps em host único, com estimativas por volume de integrações e eventos e os ajustes recomendados dos containers."
---

# Dimensionamento e pré-requisitos

Esta página descreve os requisitos para instalar o CentralOps em um único host
com Docker Compose e os recursos recomendados de acordo com o volume de dados.
Para instalações com vários nós ou alta disponibilidade, consulte
[Kubernetes / Helm](deployment/kubernetes.md).

## Requisitos de software

| Componente | Requisito |
| --- | --- |
| Sistema operacional | Linux de 64 bits com cgroup v2 (padrão nas distribuições atuais) |
| Docker Engine | 24 ou superior |
| Docker Compose | Plugin v2.24 ou superior (`docker compose version`) |
| Horário | Sincronizado por NTP |
| Portas no host | 3000 (HTTP) e 3443 (HTTPS) |
| Rede | Saída HTTPS para as APIs das fontes integradas e para os destinos |

## Requisitos de hardware

A tabela abaixo apresenta os recursos recomendados para um host **dedicado** ao
CentralOps.

| Integrações | Eventos por segundo (média) | vCPU | Memória RAM | Armazenamento (SSD) |
| --- | --- | --- | --- | --- |
| Até 30 | Até 300 | 4 | 8 GB | 100 GB |
| 30 a 80 | Até 800 | 8 | 16 GB | 250 GB |
| 80 a 150 | Até 2.000 | 16 | 32 GB | 500 GB |

Os valores são estimativas de referência. O consumo real depende do tamanho
médio dos eventos, do número de destinos e das regras de normalização e
enriquecimento aplicadas. Em integrações multi-tenant, como um console de MSSP,
conte uma integração para cada cliente coletado.

Acima de 150 integrações ou 2.000 eventos por segundo, recomenda-se a instalação
em [Kubernetes](deployment/kubernetes.md), com Postgres e Kafka gerenciados.

### Armazenamento

Use **SSD com pelo menos 3.000 IOPS**. A fila de eventos, o Postgres e o Redis
gravam continuamente; em discos mais lentos, picos de uso de memória se
transformam em espera de disco e o host deixa de responder.

O espaço é ocupado principalmente pela fila de eventos, que retém os dados pelos
períodos abaixo:

| Etapa da fila | Conteúdo | Retenção padrão | Variável |
| --- | --- | --- | --- |
| Entrada | Eventos coletados, antes da normalização | 24 horas | `KAFKA_RAW_RETENTION_MS` |
| Entrega | Uma cópia do evento normalizado por destino | 48 horas | `KAFKA_DELIVER_RETENTION_MS` |
| Espera | Eventos que um destino indisponível não recebeu | 7 dias | `KAFKA_PARKED_RETENTION_MS` |

Para estimar o espaço da fila:

```text
fila (GB) = eventos/s × tamanho médio do evento (KB) × 86.400 × (1 + 2 × destinos) ÷ 5.242.880
```

O divisor considera compressão de cerca de 5 vezes. Exemplo: 300 eventos por
segundo de 1,5 KB com dois destinos ocupam cerca de 37 GB. Enquanto um destino
estiver indisponível, os eventos dele se acumulam na etapa de espera e somam a
esse valor.

Reserve também de 20 a 50 GB para o Postgres. Os logs dos containers têm
rotação automática (5 arquivos de 20 MB por container).

### Máquinas virtuais

- **Reserve toda a memória da VM** no hipervisor. Sem reserva, o hipervisor pode
  recuperar memória da VM (*ballooning*) e forçar o uso de swap.
- **Mantenha o swap do host em até 2 GB** e `vm.swappiness` em 10. Os containers
  do CentralOps não usam swap.

### Host compartilhado

Os requisitos acima consideram um host dedicado. Se o host executar outros
serviços, some o consumo deles aos valores da tabela, defina limites de memória
também para esses serviços e mantenha pelo menos 25% da RAM livre para o cache
de disco do sistema operacional.

## Ajuste dos containers

Os valores padrão do `docker-compose.yml` correspondem à primeira linha da
tabela de hardware (4 vCPU e 8 GB). Para hosts maiores, defina as variáveis
abaixo no arquivo `compose/.env` e recrie os containers:

```bash
cd compose
docker compose up -d
```

Valores recomendados por tamanho de host. A ordem dos valores segue a ordem das
variáveis na mesma linha.

| Serviço | Variáveis | 8 GB (padrão) | 16 GB | 32 GB |
| --- | --- | --- | --- | --- |
| Coleta prioritária | `COLLECTOR_PRIORITY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1g | 2 · 4 · 1g | 3 · 4 · 1g |
| Coleta em lote | `COLLECTOR_BULK_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 4 · 1536m | 1 · 8 · 2g | 2 · 8 · 2g |
| Consultas | `COLLECTOR_QUERY_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 1 · 4 · 1g | 2 · 4 · 1g |
| Manutenção | `COLLECTOR_MAINTENANCE_CONCURRENCY` · `_MEMORY_LIMIT` | 2 · 768m | 4 · 768m | 4 · 1g |
| Reenvio da DLQ | `COLLECTOR_DISPATCHER_REPLICAS` · `_CONCURRENCY` · `_MEMORY_LIMIT` | 1 · 2 · 768m | 2 · 2 · 1g | 2 · 2 · 1g |
| Processamento | `COLLECTOR_RAW_PROCESSOR_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1536m |
| Entrega | `COLLECTOR_KAFKA_DISPATCHER_REPLICAS` · `_MEMORY_LIMIT` | 1 · 768m | 2 · 1g | 4 · 1g |
| Agendador | `COLLECTOR_BEAT_REPLICAS` | 1 | 1 | 2 |
| API | `API_MEMORY_LIMIT` | 1g | 1g | 2g |
| Postgres | `POSTGRES_MEMORY_LIMIT` | 1g | 2g | 4g |
| Redis | `REDIS_MAXMEMORY` · `REDIS_MEMORY_LIMIT` | 512mb · 768m | 1024mb · 1536m | 2048mb · 3g |
| Fila de eventos | `REDPANDA_SMP` · `REDPANDA_MEMORY` · `REDPANDA_MEMORY_LIMIT` | 1 · 512M · 1g | 1 · 1G · 1536m | 2 · 2G · 3g |

Os nomes abreviados usam o prefixo da mesma linha. Por exemplo, na coleta
prioritária, `_CONCURRENCY` corresponde a `COLLECTOR_PRIORITY_CONCURRENCY`.

Ao ajustar os valores, observe duas regras:

- **A soma dos limites de memória** de todos os containers (limite × réplicas)
  não deve passar de 1,5 vez a RAM do host.
- **`REDIS_MEMORY_LIMIT` deve ser cerca de 1,5 vez o `REDIS_MAXMEMORY`.** O Redis
  usa memória além do `maxmemory` para buffers e persistência; com um limite
  menor, o container é encerrado antes de o Redis descartar dados antigos.

:::note[Concorrência e memória]

Cada processo de coleta consome cerca de 100 MB de memória, mesmo ocioso.
Aumente a concorrência apenas quando os indicadores da próxima seção apontarem
falta de capacidade.

:::

## Indicadores de capacidade insuficiente

| Indicador | Onde verificar | Ajuste |
| --- | --- | --- |
| Atraso dos dados crescendo em várias integrações, sem erro de coleta | **Saúde do Pipeline** | Concorrência ou réplicas da coleta prioritária. Se o atraso for de uma única integração, consulte [Eventos chegando horas depois](runbooks/collection-lag-backlog.md). |
| Fila de processamento que não diminui | **Saúde do Pipeline** | Réplicas de processamento |
| Fila de entrega crescendo com o destino disponível | **Roteia → Destinos** | Réplicas de entrega |
| Container reiniciado por falta de memória | `docker compose ps` e `docker inspect` (`OOMKilled`) | Limite de memória do serviço. Em workers de coleta, prefira reduzir a concorrência. |
| Uso crescente de swap no host | `free -m` | Memória RAM do host |

Um container marcado como `(unhealthy)` não indica falta de recursos: consulte
[Integração ativa não está coletando](runbooks/scheduler-stuck.md).

## Próximos passos

- **[Deploy com Docker Compose](deployment/docker-compose.md)**: instalação passo a passo.
- **[Kubernetes / Helm](deployment/kubernetes.md)**: vários nós e alta disponibilidade.
- **[Capacidade do Redis](runbooks/redis-capacity.md)**: dimensionamento do `REDIS_MAXMEMORY`.
- **[Saúde do Pipeline](operations/pipeline-health.md)**: indicadores citados nesta página.
