---
sidebar_position: 2
title: Dimensionamento e Pré-requisitos
description: "Quanto de CPU, memória e disco o CentralOps precisa em três tamanhos de ambiente (pequeno, médio e grande), com o que foi medido em produção, o que é projeção e como saber que o perfil ficou pequeno."
---

# Dimensionamento e Pré-requisitos

Esta página responde a três perguntas: **que máquina eu preciso**, **qual perfil
aplicar** e **como saber que ele ficou pequeno**. Ela cobre a instalação em um
único host com Docker Compose. Para vários nós, veja
[Kubernetes / Helm](deployment/kubernetes.md).

:::info[Versão]

Os perfis prontos (`compose/sizing/*.env`), as variáveis de concorrência e de
limite de memória e a checagem automática no boot (`sizing-check`) existem **a
partir da versão 2.26**. Até a 2.25 os valores eram fixos no
`docker-compose.yml`, equivalentes ao perfil **médio** desta página.

:::

## Como ler os números

Cada número desta página tem uma de três origens, e a tabela diz qual:

| Marca | O que significa |
| --- | --- |
| **Medido em produção** | Observado numa instalação real, em regime, por horas. |
| **Medido em bancada** | Resultado do gate de carga do repositório (`scripts/loadtest/dataplane_gate.py`), com tráfego sintético num nó só. É teto, não promessa. |
| **Projeção** | Extrapolação dos dois anteriores. Ninguém mediu este ponto ainda. |

Hoje só o perfil **pequeno** tem medição de produção, e ela cobre memória,
integrações e streams. A vazão de eventos medida em produção foi baixa (10 a 15
por segundo): o teto de eventos por segundo de todos os perfis vem da bancada.
Médio e grande são projeção: use-os como ponto de partida e confirme com os
[sinais](#como-saber-que-o-perfil-ficou-pequeno) do seu ambiente.

## Os três perfis

Os valores de host são para uma máquina **dedicada** ao CentralOps. Se ela
divide espaço com outra carga, veja [Host compartilhado](#host-compartilhado).

| | Pequeno | Médio | Grande |
| --- | --- | --- | --- |
| **vCPU** | 4 | 8 | 16 |
| **RAM** | 8 GB | 16 GB | 32 GB |
| **Disco** | 100 GB SSD | 250 GB SSD | 500 GB NVMe |
| **Integrações** (ordem de grandeza) | até ~30 | ~30 a 80 | ~80 a 150 |
| **Streams de coleta** | até ~1.000 | até ~2.500 | até ~4.000 |
| **Eventos por segundo, sustentados** | até ~300 | até ~800 | até ~2.000 |
| **Eventos por dia** | até ~26 milhões | até ~69 milhões | até ~170 milhões |
| Origem de integrações e streams | Medido em produção | Projeção | Projeção |
| Origem de eventos por segundo | Bancada ÷ 3 (em produção, medido só até 15/s) | Projeção | Projeção |
| **Memória usada em regime** | ~3 GB | ~5 GB | ~9 GB |
| Processos de coleta em paralelo | 14 | 28 | 44 |
| Soma dos limites de memória | 10,75 GiB | 18,5 GiB | 35 GiB |
| Arquivo | `sizing/pequeno.env` (é o default) | `sizing/medio.env` | `sizing/grande.env` |

Acima do perfil grande, ou se você precisa de alta disponibilidade, um host
único deixa de ser a resposta: use [Kubernetes](deployment/kubernetes.md) com Postgres e
Kafka gerenciados.

### De onde vêm esses números

**Integrações e streams.** Uma integração gera vários *streams* de coleta (um
por tipo de dado e, em integrações multi-tenant, um por tenant). O que consome
capacidade é o stream, não a integração: conte os streams na tela **Saúde do
Pipeline**. A instalação medida tinha cerca de 30 integrações e 850 streams,
gerando 1,3 tarefa de coleta por segundo, cada uma com duração média de 1,6 a
1,9 s. Isso ocupa, em média, **2,5 processos de coleta ao mesmo tempo**. O
perfil pequeno tem 14: a folga existe para absorver rajadas (várias coletas
vencendo no mesmo instante) e tarefas longas, como um backfill. Os perfis médio
e grande escalam essa capacidade em 2x e 3x.

**Eventos por segundo.** Na instalação medida passavam 10 a 15 eventos por
segundo, com a fila de processamento sempre perto de zero. O teto do perfil vem
da bancada do processador de eventos:

| Papel | Medido em bancada | Pequeno | Médio | Grande |
| --- | --- | --- | --- | --- |
| Processador (`raw-processor`) | 1,1 a 1,5 mil eventos/s por processo num Xeon de 2016; 6 a 6,6 mil num notebook recente | 1 processo | 2 processos | 4 processos |
| Entrega (`kafka-dispatcher`) | 12 mil eventos/s para um destino | 1 processo | 2 processos | 4 processos |
| Ingestão por push (API) | 30 a 34 mil eventos/s por processo | 1 processo | 1 processo | 1 processo |

O valor recomendado de cada perfil é cerca de **um terço** do teto de bancada no
hardware mais lento. A bancada usa evento sintético e um estágio por vez; na
vida real o evento passa por normalização, enriquecimento e roteamento, e o
destino tem o próprio limite. Se o seu destino aceita 200 eventos por segundo,
esse é o seu teto, qualquer que seja o perfil.

**Memória.** Medida por container, em regime, na instalação de produção:

| Componente | Memória usada | Observação |
| --- | --- | --- |
| Cada processo de coleta | ~100 MB | É o item que mais pesa, e o que mais se configura errado. |
| API | ~200 MB | |
| Processador de eventos | ~170 MB por processo | |
| Entrega | ~140 MB por processo | |
| Agendador | ~110 MB | |
| Postgres | ~110 MB | Mais o cache de disco do sistema. |
| Redis (cache e estado) | até o `REDIS_MAXMEMORY` | 512 MB no perfil pequeno. |
| Redpanda (fila) | ~340 MB | |

:::warning[Concorrência não é de graça]

Cada processo de coleta custa cerca de 100 MB **parado**. Aumentar a
concorrência "por garantia" é o caminho mais curto para ficar sem memória: a
instalação medida rodava 28 processos de coleta para uma média de 2,5 tarefas
simultâneas. Aumente só quando os [sinais](#como-saber-que-o-perfil-ficou-pequeno)
pedirem.

:::

## Pré-requisitos

Valem para os três perfis.

### Sistema

- **Linux 64 bits** com **Docker 24+** e o plugin **Docker Compose 2.24+**
  (`docker compose version`).
- **cgroup v2** (padrão nas distribuições atuais). É o que faz o limite de
  memória por container valer de verdade.
- Relógio sincronizado (NTP). Cursores de coleta e janelas de correlação
  dependem dele.
- Saída HTTPS liberada para as APIs das fontes que você vai integrar e para os
  destinos.
- Portas livres no host: **3000** (HTTP) e **3443** (HTTPS); **514** e **6514**
  se for usar o receptor de syslog.

### Disco

**SSD é requisito, não recomendação.** A fila de eventos (Redpanda), o Postgres
e o Redis gravam de forma contínua. Num disco rotacional, ou num disco virtual
com poucas centenas de IOPS, qualquer pressão de memória vira espera de disco, e
a máquina para de responder. Procure **3.000 IOPS ou mais**.

O espaço é ocupado principalmente pela fila de eventos, que guarda o que passou
por um período para permitir reprocessamento e para segurar o que o destino não
conseguiu receber:

| Tópico | O que guarda | Por quanto tempo | Variável |
| --- | --- | --- | --- |
| Bruto | Todo evento coletado, antes de normalizar | 24 horas | `KAFKA_RAW_RETENTION_MS` |
| Entrega | Uma cópia do evento pronto **por destino** | 48 horas | `KAFKA_DELIVER_RETENTION_MS` |
| Estacionamento | Só o que um destino não conseguiu receber | 7 dias | `KAFKA_PARKED_RETENTION_MS` |

Para estimar o espaço da fila:

```text
fila (GB) ≈ eventos/s × tamanho médio (KB) × 86.400 × (1 + 2 × destinos)
            ÷ compressão ÷ 1.048.576
```

O `1 + 2 × destinos` são os "dias de cópia": um dia do tópico bruto mais dois
dias do tópico de entrega para cada destino. A tabela abaixo aplica a fórmula
com evento médio de 1,5 KB e compressão de 5 vezes. As duas premissas são
**projeção**: evento de firewall costuma ser menor, evento de auditoria de nuvem
costuma ser bem maior.

| Fila, em regime | Pequeno (300 eventos/s) | Médio (800 eventos/s) | Grande (2.000 eventos/s) |
| --- | --- | --- | --- |
| 1 destino | ~22 GB | ~59 GB | ~148 GB |
| 2 destinos | ~37 GB | ~99 GB | ~247 GB |
| 3 destinos | ~52 GB | ~138 GB | ~346 GB |

Dois cuidados com esse número:

- **Destino fora do ar acumula.** Enquanto um destino não recebe, o que era dele
  fica no estacionamento por até 7 dias. Um destino parado por três dias soma
  três dias de cópia além da tabela.
- **Meça o seu.** Depois de alguns dias em regime, o tamanho real está em
  `docker compose exec redpanda du -sh /var/lib/redpanda/data`. Se ele passar de
  60% do disco, reduza a retenção do tópico de entrega ou aumente o disco.

:::info[Mudou na 2.26]

Até a 2.25 o tópico de entrega herdava a retenção padrão do broker, de 7 dias, e
segmentos de 128 MB. A partir da 2.26 são 48 horas e segmentos de 32 MB, e um
tópico que já existe é ajustado sozinho na primeira subida. Para manter os 7
dias, defina `KAFKA_DELIVER_RETENTION_MS=604800000`.

:::

Some a isso de 20 a 50 GB para o Postgres (configuração, estado, quarentena e
auditoria) e o espaço de log dos containers, que tem rotação automática (5
arquivos de 20 MB por container).

### Memória em máquina virtual

O CentralOps mantém processos de longa duração com memória estável. Ele se
comporta mal quando a memória que o sistema enxerga não é a que ele tem de
fato:

- **Reserve a memória da VM** no hipervisor (reserva igual ao tamanho
  configurado). Sem reserva, o hipervisor pode retomar memória da VM por
  *ballooning* quando o host físico aperta. De dentro da VM isso aparece como
  memória "usada" que nenhum processo ocupa, e empurra o sistema para o swap.
- **Swap pequeno ou nenhum.** Swap não aumenta a capacidade: ele troca um erro
  visível (um container reiniciado) por lentidão generalizada. A partir da 2.26
  os containers do CentralOps não usam swap; mantenha o swap do host em no
  máximo 2 GB e `vm.swappiness` em 10.

### Host compartilhado

Os perfis assumem máquina dedicada. Se o mesmo host roda outra stack (um SIEM,
um banco, outro produto), a conta é a **soma**:

1. Meça quanto a outra carga usa (`docker stats`, `free -m`).
2. Dê limite de memória a ela também. Um vizinho sem limite toma o que estiver
   livre.
3. Some com a linha **Memória usada em regime** do perfil e deixe pelo menos
   25% da RAM livre para o cache de disco do sistema.

Exemplo: o perfil pequeno (~3 GB) ao lado de uma stack que usa 6 GB pede um
host de **12 GB ou mais**, não de 8.

## Aplicar um perfil

O perfil pequeno é o default: não precisa de nada além do `.env`. Para os
outros, passe o arquivo do perfil **depois** do `.env` (o último vence):

```bash
cd compose
docker compose --env-file .env --env-file sizing/medio.env up -d
```

Para não repetir a opção a cada comando, copie as linhas do perfil para o seu
`compose/.env`.

O que cada perfil define:

| Variável | Pequeno | Médio | Grande |
| --- | --- | --- | --- |
| `COLLECTOR_PRIORITY_REPLICAS` × `COLLECTOR_PRIORITY_CONCURRENCY` | 1 × 4 | 2 × 4 | 3 × 4 |
| `COLLECTOR_BULK_REPLICAS` × `COLLECTOR_BULK_CONCURRENCY` | 1 × 4 | 1 × 8 | 2 × 8 |
| `COLLECTOR_MAINTENANCE_CONCURRENCY` | 2 | 4 | 4 |
| `COLLECTOR_QUERY_REPLICAS` × `COLLECTOR_QUERY_CONCURRENCY` | 1 × 2 | 1 × 4 | 2 × 4 |
| `COLLECTOR_DISPATCHER_REPLICAS` × `COLLECTOR_DISPATCHER_CONCURRENCY` | 1 × 2 | 2 × 2 | 2 × 2 |
| `COLLECTOR_RAW_PROCESSOR_REPLICAS` | 1 | 2 | 4 |
| `COLLECTOR_KAFKA_DISPATCHER_REPLICAS` | 1 | 2 | 4 |
| `COLLECTOR_BEAT_REPLICAS` | 1 | 1 | 2 |
| `POSTGRES_MEMORY_LIMIT` | 1g | 2g | 4g |
| `REDIS_MAXMEMORY` / `REDIS_MEMORY_LIMIT` | 512mb / 768m | 1024mb / 1536m | 2048mb / 3g |
| `REDPANDA_SMP` / `REDPANDA_MEMORY` | 1 / 512M | 1 / 1G | 2 / 2G |

Cada serviço tem ainda a própria variável de limite de memória
(`COLLECTOR_BULK_MEMORY_LIMIT`, `API_MEMORY_LIMIT` e assim por diante); os
valores estão no arquivo do perfil.

:::warning[Redis: as duas variáveis andam juntas]

O limite do container (`REDIS_MEMORY_LIMIT`) precisa ser cerca de **1,5 vez** o
`REDIS_MAXMEMORY`. O Redis usa memória além do `maxmemory` para buffers e para
regravar o arquivo de persistência. Se você subir só o `maxmemory`, o container
é encerrado pelo limite antes de o Redis começar a descartar chaves antigas.

:::

### A checagem no boot

A cada `docker compose up`, o serviço `sizing-check` soma os limites de memória
da stack, compara com a RAM do host e escreve o resultado no log:

```bash
docker compose logs sizing-check
```

```text
sizing-check: memória do host — total 7812 MiB, disponível agora 6100 MiB, swap 2047 MiB (livre 2047 MiB).
sizing-check: limites configurados:
  centralops                       1g x 1 =   1024 MiB
  ...
sizing-check: soma dos limites = 11008 MiB = 1.41x a RAM do host.
sizing-check: ok.
```

Ele avisa em quatro situações:

| Aviso | O que fazer |
| --- | --- |
| A soma dos limites passa de 1,5 vez a RAM | Use um perfil menor ou aumente a RAM. |
| O host tem menos memória disponível do que a stack usa em regime | Outra carga ocupa a máquina. Veja [Host compartilhado](#host-compartilhado) e [Memória em máquina virtual](#memória-em-máquina-virtual). |
| Mais da metade do swap já está em uso antes de a stack subir | O host já está sem RAM. Resolva antes de subir. |
| `REDIS_MAXMEMORY` passa de 75% do `REDIS_MEMORY_LIMIT` | Suba o limite do container. |

Por padrão ele só avisa. Para que uma conta que não fecha **impeça** a stack de
subir, defina no `compose/.env`:

```bash
SIZING_CHECK_MODE=enforce
```

A soma dos limites pode passar da RAM porque limite é teto de anomalia, não
consumo esperado: em regime a stack usa cerca de um quarto dessa soma. Quem
prefere a garantia forte (nenhuma combinação de picos esgota a máquina) define
`SIZING_MAX_OVERCOMMIT=1.0` e escolhe um host maior.

A checagem só enxerga os limites do CentralOps e a memória que o sistema
reporta. Ela não sabe de outras stacks no mesmo host.

## Como saber que o perfil ficou pequeno

Meça antes de aumentar. Cada sinal aponta para um recurso diferente:

| Sinal | Onde ver | O que aumentar |
| --- | --- | --- |
| **Atraso dos dados** crescendo em várias integrações ao mesmo tempo, sem erro de coleta | **Saúde do Pipeline** | `COLLECTOR_PRIORITY_CONCURRENCY` ou as réplicas do worker de prioridade. Se for uma integração só, o problema é o volume dela: veja [Eventos chegando horas depois](runbooks/collection-lag-backlog.md). |
| Fila de processamento que não zera | **Saúde do Pipeline** e a métrica de lag do tópico `raw` | `COLLECTOR_RAW_PROCESSOR_REPLICAS` |
| Fila de entrega crescendo com o destino saudável | **Roteia → Destinos** | `COLLECTOR_KAFKA_DISPATCHER_REPLICAS` |
| Container reiniciando por memória | `docker compose ps` e `docker inspect` (`OOMKilled`) | O limite daquele serviço. Se for worker de coleta, reduzir a concorrência resolve mais do que subir o limite. |
| Swap do host em uso crescente | `free -m` | RAM do host. Nenhum ajuste de perfil corrige isso. |
| `(unhealthy)` em um worker | `docker compose ps` | Não é dimensionamento: o consumidor parou. Veja [Integração ativa não está coletando](runbooks/scheduler-stuck.md). |

Uma regra prática para a coleta: multiplique as **tarefas por segundo** pela
**duração média da tarefa**. O resultado é quantos processos ficam ocupados em
média. Mantenha a concorrência total em 3 a 5 vezes esse número. Mais do que
isso é memória parada.

## Próximos passos

- **[Deploy com Docker Compose](deployment/docker-compose.md)**: instalação passo a passo.
- **[Kubernetes / Helm](deployment/kubernetes.md)**: vários nós e alta disponibilidade.
- **[Capacidade do Redis](runbooks/redis-capacity.md)**: como dimensionar o `REDIS_MAXMEMORY`.
- **[Saúde do Pipeline](operations/pipeline-health.md)**: os indicadores citados nesta página.
