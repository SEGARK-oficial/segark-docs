---
sidebar_position: 3
title: O que cada serviço faz
description: "Os serviços que sobem com o CentralOps, em linguagem simples: o papel de cada um no caminho do evento e o que você percebe quando um deles para."
---

# O que cada serviço faz

Ao instalar o CentralOps, aparece uma lista de serviços: containers no Docker Compose, Deployments no Kubernetes. Cada um cuida de uma parte do trabalho. Esta página explica cada um em palavras simples e diz o que você percebe quando um deles para.

Nenhum deles precisa ser configurado para você usar o produto. Saber quem faz o quê ajuda a ler um aviso da [Saúde do pipeline](../operations/pipeline-health.md), a decidir o que reiniciar e a pedir ajuda com mais precisão.

## Quando usar

- **Um serviço aparece parado ou reiniciando** e você quer saber o impacto antes de agir.
- **Os eventos pararam de chegar ao destino** e você quer saber por onde começar a olhar.
- **Você precisa de mais capacidade** e quer saber qual serviço aumentar.

## O caminho de um evento

Pense numa linha de montagem com quatro postos:

1. **Chegada.** O CentralOps busca os eventos nas APIs dos fornecedores, ou o fornecedor envia os eventos por conta própria (por HTTP ou syslog).
2. **Esteira.** Todo evento que chega entra numa esteira, o `redpanda`. Ali ele fica guardado em segurança: se um posto mais à frente para, nada se perde, só se acumula.
3. **Processamento.** O `collector-raw-processor` tira os eventos da esteira, descarta as cópias repetidas, padroniza cada evento com o mapeamento da integração e decide para onde ele vai.
4. **Entrega.** O `collector-kafka-dispatcher` envia os eventos prontos a cada destino: Wazuh, Splunk, um data lake e assim por diante.

Em volta da linha, outros serviços cuidam da interface, do agendamento, dos dados da plataforma e das tarefas de rotina.

## Os serviços, um a um

Os nomes abaixo são os do Docker Compose. No Kubernetes eles mudam um pouco: veja a [correspondência de nomes](#nomes-no-kubernetes).

### Acesso

| Serviço | O que faz | Se ele parar |
|---|---|---|
| `frontend` | A porta de entrada (portas 3000 e 3443). Mostra as telas e repassa cada pedido à API, inclusive os eventos que fornecedores enviam por HTTP. | A interface não abre e os envios por HTTP não chegam. A coleta e a entrega continuam. |
| `centralops` | A API. Por ela passam o login, as permissões, cada tela e cada configuração. Também recebe os eventos enviados por HTTP e os coloca na esteira. | A interface abre, mas não carrega dados nem deixa entrar. Os eventos enviados por HTTP são recusados. A coleta e a entrega continuam. |

### Chegada dos eventos

| Serviço | O que faz | Se ele parar |
|---|---|---|
| `collector-worker-priority` | Busca nos fornecedores os eventos de tempo real, como alertas, em ciclos de poucos minutos. | Os alertas novos deixam de ser buscados. Quando ele volta, continua de onde parou. |
| `collector-worker-bulk` | Faz as buscas pesadas: auditoria, grandes volumes e a recoleta histórica de até 90 dias. Fica separado para que um trabalho grande não atrase os alertas. | As coletas pesadas e as recoletas históricas ficam esperando. Os alertas não são afetados. |
| `syslog-receiver` | Recebe os eventos que firewalls e outros equipamentos enviam por syslog (portas 514 e 6514). Sobe por padrão e só aceita fontes cadastradas; `SYSLOG_RECEIVER_REPLICAS=0` desliga. Ver [Receptor syslog](../integrations/syslog-receiver.md). | Os equipamentos que enviam syslog ficam sem ter quem os receba. |

### Processamento e entrega

| Serviço | O que faz | Se ele parar |
|---|---|---|
| `redpanda` | A esteira. Guarda cada evento recebido até ele ser processado, e cada evento processado até ser entregue. | Nada anda: coleta, processamento e entrega param juntos. O que já estava na esteira continua guardado. |
| `collector-raw-processor` | O coração do pipeline. Para cada evento que tira da esteira, ele: descarta a cópia se o evento já passou por ali; aplica o mapeamento e padroniza o evento; separa na [Quarentena](../operations/quarantine.md) o que não conseguiu padronizar; acrescenta o enriquecimento configurado; aplica as rotas. No fim, devolve o evento à esteira, pronto para a entrega. | A coleta continua, mas os eventos se acumulam na esteira e nada novo chega aos destinos. Na Saúde do pipeline, o atraso cresce. Nada se perde: quando ele volta, processa o acumulado. |
| `collector-kafka-dispatcher` | O entregador. Envia os eventos prontos a cada destino. Quando um destino está fora do ar ou lento, ele segura os eventos daquele destino e tenta de novo depois, sem atrasar os outros. | Os eventos processados esperam na esteira e nenhum destino recebe nada. Quando ele volta, entrega o acumulado. |
| `collector-dispatcher` | Apesar do nome, não faz a entrega do dia a dia. Só reenvia o que está na [Fila de reenvio](../outputs/destination-operations.md#fila-de-reenvio-eventos-recusados) quando você pede pela interface. | Os pedidos de reenvio ficam esperando. A entrega normal não é afetada. |

### Agendamento e rotina

| Serviço | O que faz | Se ele parar |
|---|---|---|
| `collector-beat` | O relógio. Dispara cada tarefa na hora certa: cada ciclo de coleta, cada limpeza, cada busca agendada. Existe só um, de propósito. | Nenhuma coleta nova começa e as tarefas de rotina param. O que já estava em andamento termina. |
| `collector-worker-maintenance` | As tarefas de rotina: apagar os dados que passaram do prazo de retenção, expirar tokens de acesso vencidos e manter a sincronização com alguns fornecedores, entre outras. | Nada muda de imediato. As limpezas atrasam até ele voltar. |
| `collector-worker-query` | Roda as buscas feitas direto nos fornecedores: a [Busca federada](../operations/federated-search.md) e os agendamentos de **Detecta → Agendamentos**. | As buscas federadas e agendadas ficam esperando. A coleta e a entrega não são afetadas. |

### Dados da plataforma

| Serviço | O que faz | Se ele parar |
|---|---|---|
| `postgres` | O banco de dados da plataforma. Guarda usuários, organizações, integrações, mapeamentos, rotas, destinos, a Quarentena, a Fila de reenvio e o histórico de ações. | Quase tudo para: a interface, a coleta e o processamento dependem dele. |
| `redis` | A memória rápida. Lembra por um tempo quais eventos já passaram, para o mesmo evento não ser entregue duas vezes, e guarda os contadores das telas de saúde. | A coleta e o processamento falham até ele voltar. |
| `redis-control` | A agenda. Guarda as tarefas que o relógio (`collector-beat`) mandou fazer até um serviço pegar cada uma. Fica separado do `redis` para que a agenda nunca seja apagada por falta de espaço. | As tarefas param de ser disparadas e executadas: nenhuma coleta nova, nenhuma limpeza. |
| `pgbouncer` | **Opcional.** Organiza as conexões com o banco quando há muitos processos. Só sobe com o perfil `pgbouncer` ligado. Ver [PgBouncer](./docker-compose.md#pgbouncer-opcional). | Como ele fica na frente do banco, é como se o banco estivesse fora. |
| `redis-enrich` | **Opcional.** Guarda as respostas das consultas de enriquecimento externo (VirusTotal, AbuseIPDB, OTX, GreyNoise), para o mesmo IP ou arquivo não ser consultado várias vezes. Sem ele, essas fontes não rodam. Só sobe com o perfil `enrich` ligado. Ver [Enriquecimento](../enrichment/overview.md). | Essas fontes de enriquecimento deixam de rodar. O resto do pipeline segue normalmente. |

## Quando falta capacidade

- **Os eventos chegam mais rápido do que são processados** (o atraso cresce na Saúde do pipeline, e os destinos estão em dia): aumente o `collector-raw-processor`.
- **O processamento está em dia, mas os destinos recebem com atraso:** aumente o `collector-kafka-dispatcher`.
- **A coleta atrasa junto aos fornecedores:** aumente os serviços de coleta (`collector-worker-priority` e `collector-worker-bulk`).

Como ajustar cada serviço num host único está em [Dimensionamento e pré-requisitos](./dimensionamento.md#ajuste-dos-containers). No Kubernetes, os números de referência estão em [Dimensionamento](./kubernetes.md#dimensionamento).

## Nomes no Kubernetes

No Kubernetes, cada serviço vira um Deployment com o nome da instalação na frente (por exemplo, `centralops-raw-processor`).

| Docker Compose | Kubernetes (Helm) |
|---|---|
| `centralops` | `<instalação>-api` |
| `frontend` | `<instalação>-frontend` |
| `collector-worker-priority` | `<instalação>-worker-priority` |
| `collector-worker-bulk` | `<instalação>-worker-bulk` |
| `collector-worker-maintenance` | `<instalação>-worker-maintenance` |
| `collector-worker-query` | `<instalação>-worker-query` |
| `collector-dispatcher` | `<instalação>-worker-dispatcher` |
| `collector-beat` | `<instalação>-worker-beat` |
| `collector-raw-processor` | `<instalação>-raw-processor` |
| `collector-kafka-dispatcher` | `<instalação>-kafka-dispatcher` |
| `syslog-receiver` | `<instalação>-syslog-receiver` |

Em produção no Kubernetes, o banco, o Redis e a esteira costumam ser serviços gerenciados, fora do chart. Ver [Deploy com Kubernetes](./kubernetes.md).

## Próximos passos

- **[Saúde do pipeline](../operations/pipeline-health.md)**: onde ver se algum estágio está atrasado.
- **[Deploy com Docker Compose](./docker-compose.md)**: subir e operar a stack.
- **[Configuração](./configuration.md)**: as variáveis de cada serviço.
