---
sidebar_position: 12
title: Receptor syslog nativo
description: Aponte firewall, Linux ou WEC direto ao CentralOps em UDP/TCP 514 ou TLS 6514, sem edge-collector, com fonte por CIDR e parse de RFC 5424, CEF e LEEF.
---

# Receptor syslog nativo

A [ingestão push](./push-ingestion.md) recebe JSON por HTTPS de um edge-collector. O **receptor syslog** é o caminho sem agente: o aparelho fala syslog direto com o CentralOps, o receptor parseia (RFC 3164, RFC 5424 com structured-data, CEF e LEEF) e grava no **mesmo log** (tópico `raw`) da integração push. Dali em diante o pipeline não sabe por onde o evento entrou.

:::tip[Quando usar cada um]
**Receptor nativo**: o aparelho alcança o CentralOps pela rede interna ou por VPN. **[Agente de coleta](./collection-agent.md)**: o caminho passa pela internet ou a conexão cai. Ele fica na rede do cliente, guarda em disco e entrega por HTTPS. **[Vector](./push-ingestion.md)**: a fonte não é syslog. Os três usam a mesma integração e podem conviver.
:::

## Como funciona

1. O receptor escuta **UDP 514**, **TCP 514** e **TLS 6514** (portas configuráveis).
2. Cada mensagem é atribuída a uma **fonte** pelo IP de origem: a fonte é um CIDR cadastrado numa integração push (`fortinet_fortigate`, `windows_event_log` ou a [fonte genérica](./custom-json.md)). O CIDR mais específico vence; porta e transporte podem restringir mais.
3. Sem fonte para o IP, a mensagem é **descartada e contada** (`collector_syslog_received_total{outcome="unknown_source"}`); em TCP e TLS a conexão nem chega a abrir. Porta 514 não tem cabeçalho de autenticação: a rede é a credencial, e aceitar de qualquer IP seria aceitar da internet inteira. Por isso `0.0.0.0/0` é recusado no cadastro.
4. O **classificador** da fonte decide o `stream` pelo conteúdo. Sem regra que case, vale o stream padrão da fonte.
5. O evento parseado ganha o carimbo `_ingest` (um id próprio, `received_at`, `transport` com `udp`, `tcp` ou `tls`, `peer`) e vai ao tópico `raw` da integração, com confirmação do broker. Duas linhas iguais contam como dois eventos. Se o broker cair, os eventos esperam em disco: ver [Se o broker cair](#se-o-broker-cair).

## Subir o receptor

No Docker Compose o `syslog-receiver` **sobe por padrão** com o resto da stack. Enquanto não houver fonte cadastrada, ele recusa tudo que chega. Para não subir, use `SYSLOG_RECEIVER_REPLICAS=0` no `.env`.

:::warning[A porta 514 já está em uso no servidor?]
Se o servidor já roda um `rsyslog` escutando em 514, o Docker não consegue publicar a porta e o serviço não sobe. Troque `SYSLOG_UDP_PORT` e `SYSLOG_TCP_PORT` no `.env`, por exemplo para `5514`.
:::

| Variável | Padrão | O que faz |
|---|---|---|
| `SYSLOG_RECEIVER_REPLICAS` | `1` | `0` não sobe o serviço |
| `SYSLOG_UDP_PORT` / `SYSLOG_TCP_PORT` | `514` | Porta publicada no servidor; `0` desliga o listener |
| `SYSLOG_TLS_PORT` | `6514` | Porta publicada; só abre com certificado e chave |
| `SYSLOG_TLS_CERT` / `SYSLOG_TLS_KEY` | vazio | Caminho **dentro do container**. A pasta `certs/` do projeto aparece como `/certs`. Certificado renovado vale na próxima conexão, sem reiniciar |
| `SYSLOG_TLS_CA` | vazio | Exige de **todos** um certificado assinado por essa CA. Para um certificado por cliente, use o campo da fonte |
| `SYSLOG_MAX_CONNECTIONS` / `SYSLOG_MAX_CONNECTIONS_PER_IP` | `300` / `100` | Conexões TCP/TLS simultâneas por porta e por IP |
| `SYSLOG_RECEIVER_MEMORY_LIMIT` | `512m` | Cada conexão TLS custa cerca de 0,4 MB: aumente junto com o limite de conexões |
| `SYSLOG_RECEIVER_CPUS` | `1.0` | Teto de CPU |
| `SYSLOG_QUEUE_MAX_BYTES` / `SYSLOG_QUEUE_MAX_EVENTS` | `33554432` (32 MB) / `50000` | Quanto cabe na memória. Vale o que encher primeiro |
| `SYSLOG_SPOOL_MAX_BYTES` | `1073741824` (1 GB) | Quanto cabe em disco. `0` desliga o disco |
| `SYSLOG_UDP_RCVBUF_BYTES` | `8388608` (8 MB) | Buffer de recepção do UDP. O servidor pode limitar: ver [Rajadas em UDP](#rajadas-em-udp) |
| `SYSLOG_WORKERS` | `1` | Processos do receptor. Só ajuda quando há várias origens enviando ao mesmo tempo |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | Em quanto tempo uma fonte nova ou alterada passa a valer |

Mensagens acima de 65.536 bytes são cortadas nesse tamanho e contadas.

### Se o broker cair

O receptor continua recebendo. Os eventos vão para o disco, no volume `syslog-spool`, e saem na ordem em que chegaram quando o broker volta.

Se o disco também encher, o UDP descarta os eventos novos e conta cada um em `collector_syslog_dropped_total`. No TCP e no TLS o receptor para de ler, e quem segura os eventos é o aparelho. Se a sua rede manda muito volume, aumente `SYSLOG_SPOOL_MAX_BYTES`.

O que está em disco sobrevive a uma queda do receptor. O que estava só na memória se perde. No Kubernetes, o disco pertence ao pod: se o pod for removido com o broker fora, o que ele guardava se perde.

### Rajadas em UDP

UDP não avisa quando perde pacote. Para aguentar rajadas, o receptor pede ao sistema um buffer de 8 MB, mas o Linux costuma vir com um limite bem menor e o log do receptor avisa quando isso acontece. Suba o limite no servidor:

```bash
echo 'net.core.rmem_max=8388608' | sudo tee /etc/sysctl.d/90-centralops-syslog.conf
sudo sysctl --system
docker compose -f compose/docker-compose.yml restart syslog-receiver
```

Na nossa bancada, com 1 CPU e 512 MB, o receptor recebeu 5 mil eventos por segundo em UDP sem perder nenhum, mesmo com o broker parado por 30 segundos. Com 10 mil por segundo, perdeu de 0,5% a 7%. Perto desse volume, use TCP, mais réplicas ou um [agente](./collection-agent.md).

### No Kubernetes

O chart sobe o receptor com **duas réplicas**. O Service nasce `ClusterIP`, que não recebe nada de fora do cluster. Para os equipamentos, use:

```yaml
syslogReceiver:
  service:
    type: LoadBalancer
    loadBalancerSourceRanges: ["203.0.113.0/24"]
  tls:
    existingSecret: syslog-tls   # Secret kubernetes.io/tls; sem ele a 6514 não abre
```

O Service usa `externalTrafficPolicy: Local` para preservar o IP de origem, que é o que identifica a fonte. UDP e TCP no mesmo LoadBalancer exigem Kubernetes 1.26+ e suporte do provedor; se o seu não aceita, zere `ports.udp` ou `ports.tcp`.

### Escala

No Compose é uma réplica por servidor, porque a porta publicada não é compartilhável. Para alta disponibilidade, use o chart, ou mais de um servidor atrás de um balanceador L4 **que preserve o IP de origem**. Se o link entre o aparelho e o CentralOps cai com frequência, use o [agente](./collection-agent.md): ele guarda os eventos do lado da fonte.

### Expor à internet

- Use **só TLS**: `SYSLOG_UDP_PORT=0` e `SYSLOG_TCP_PORT=0`. UDP e TCP puro viajam sem criptografia, e a origem de um pacote UDP pode ser forjada.
- Libere a porta apenas para os IPs de origem conhecidos, no firewall da nuvem ou da borda. Portas publicadas pelo Docker não passam pelas regras do `ufw`.
- Exija um **certificado de cliente** em cada fonte.

O receptor fecha a conexão de IP não cadastrado antes do handshake TLS, mas isso não substitui o firewall.

## Cadastrar uma fonte

Na página da integração push, o painel **Fontes syslog** pede:

| Campo | O que é |
|---|---|
| Por onde chega | Direto no CentralOps ou por um [agente](./collection-agent.md) do cliente. Com agente, não há porta nem certificado para preencher. |
| CIDR de origem | `203.0.113.7/32` para um aparelho, `10.0.5.0/24` para uma rede. Obrigatório. `0.0.0.0/0` só é aceito com agente. |
| Porta / transporte | Opcionais. Servem para separar duas fontes que compartilham a rede (ex.: firewall em UDP, servidores em TLS). A porta é a do container, `514` ou `6514`, mesmo que você publique outra no servidor. |
| Certificado de cliente | Opcional, só com transporte TLS. Cole o certificado em PEM, sem a chave privada. Ver [Dois clientes no mesmo IP](#dois-clientes-no-mesmo-ip). |
| Stream padrão | Para onde vai o que nenhuma regra classifica. Para a fonte genérica, crie os streams antes. |
| Fuso do equipamento | Opcional. Nome IANA, como `America/Sao_Paulo`. Só vale para horário que chega sem fuso. Vazio = UTC. Ver [Horário e fuso](#horário-e-fuso). |
| Regras de classificação | Lista ordenada de `when → stream`. A primeira que casa vence. |

Para mudar uma fonte, clique no lápis na linha dela. Se ela tem certificado de cliente, deixe o campo vazio para manter o atual. A mudança vale em até 15 segundos.

`when` aceita um **detector de fábrica** por nome ou uma expressão [JMESPath](https://jmespath.org) sobre a linha parseada:

| Detector | Casa |
|---|---|
| `@fortigate` | syslog key=value do FortiGate (`devname=`, `logid=`) |
| `@paloalto` | CSV do PAN-OS (`,TRAFFIC,`, `,THREAT,`, `,SYSTEM,`, `,CONFIG,`) |
| `@cisco_asa` | `%ASA-n-nnnnnn` / `%FTD-` |
| `@pfsense` | `filterlog` do pfSense/OPNsense |
| `@linux_auth` | `sshd`, `sudo`, `su`, `login`, facility `auth`/`authpriv` |
| `@windows_vector` | Windows Event Log reenviado por Vector/NXLog (`EventID`, `Microsoft-Windows-Security-Auditing`) |

Os campos disponíveis para JMESPath são os da saída do parser: `format`, `pri`, `facility`, `facility_name`, `severity`, `severity_name`, `timestamp`, `host`, `app`, `procid`, `msgid`, `sd` (structured-data, por id), `msg`, `cef`/`leef` (quando presentes) e `raw`. Exemplos: `app == 'haproxy'`, `contains(msg, 'DENY')`, `sd."meta@1234".env == 'prod'`.

Antes de salvar, use **Testar uma linha**: cole exatamente o que o aparelho manda e veja o formato reconhecido, os campos extraídos e o stream escolhido (`POST /api/syslog/classify-test`).

Via API: `GET/POST /api/syslog/sources`, `PATCH/DELETE /api/syslog/sources/{id}`, `GET /api/syslog/classifiers` (detectores com a expressão real).

### Dois clientes no mesmo IP

Consoles em nuvem enviam os eventos de vários clientes pelos mesmos IPs. Aí o IP não diz de quem é o evento, e o cadastro recusa duas fontes iguais (`409 syslog.origin_in_use`). Dê a cada cliente um **certificado próprio** e cole-o na fonte dele: todos usam a mesma porta e o certificado decide. Quem não apresenta o certificado certo é recusado, nunca entregue a outro cliente.

Se as duas fontes já existem, desative uma enquanto cadastra os certificados.

Se são duas redes internas com o mesmo endereço, instale um [agente](./collection-agent.md) em cada cliente. Cada agente tem as próprias fontes, e a mesma rede pode aparecer nos dois.

## Configurar o aparelho

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) ou `@` para UDP. Para TLS, `omfwd` com `StreamDriver="gtls"` na 6514.
- **FortiGate**: ver o [guia do FortiGate](./fortinet-fortigate.md).
- **Kaspersky**: ver o [guia do Kaspersky](./kaspersky.md).
- **Windows**: o receptor não fala WEF; use Vector/NXLog no coletor WEC com output syslog, ou o caminho HTTPS da [integração WEC](./windows-event-log.md).

## O que chega ao mapping

Um evento RFC 5424 vira, por exemplo:

```json
{
  "format": "rfc5424", "pri": 165, "facility": 20, "facility_name": "local4",
  "severity": 5, "severity_name": "notice", "version": 1,
  "timestamp": "2026-09-06T01:02:03.123Z", "host": "fw01", "app": "evntslog",
  "procid": "1234", "msgid": "ID47",
  "sd": {"exampleSDID@32473": {"iut": "3", "eventSource": "App"}},
  "msg": "An application event", "raw": "<165>1 2026-09-06T01:02:03.123Z fw01 ...",
  "_ingest": {"id": "…", "received_at": "…", "stream": "traffic", "transport": "udp", "peer": "10.0.5.7"}
}
```

Mensagem com quebra de linha interna fica inteira quando começa com `<PRI>`, o padrão do syslog: a linha seguinte sem `<PRI>` é tratada como continuação. Aparelho que não manda `<PRI>` tem uma mensagem por linha.

### Horário e fuso

O syslog antigo (RFC 3164) não diz o ano nem o fuso. O receptor usa o ano corrente e o **Fuso do equipamento** cadastrado na fonte, e marca o evento com `ts_inferred: true`. Sem fuso cadastrado, ele lê o horário como UTC: um aparelho no horário de Brasília aparece três horas antes da hora certa.

Os cabeçalhos do Cisco ASA (com ano) e do Cisco IOS (com número de sequência) também são reconhecidos.

No mapping, aponte `normalized.time` para `timestamp`. Se o aparelho manda o próprio relógio no evento, prefira esse campo. O mapping do FortiGate já faz isso.

Uma linha que não casa com nenhum formato chega como `format: "unknown"`, com `msg` e `raw` intactos, para você ver o que o aparelho manda.

## Solução de problemas

| Sintoma | Causa provável |
|---|---|
| `unknown_source` crescendo na métrica | Fonte não cadastrada, CIDR errado, ou NAT trocou o IP de origem. O log do receptor diz o IP (1 aviso por IP por minuto). |
| `unclassified` crescendo | A regra aponta para um stream que foi apagado. Corrija a fonte. |
| Chega em UDP mas não em TCP | Firewall entre o aparelho e o receptor; ou o aparelho manda octet-count e a porta está atrás de um proxy que não repassa TCP cru. |
| `connection_limit` crescendo | O aparelho abre uma conexão por mensagem, ou há mais remetentes que o limite. Aumente `SYSLOG_MAX_CONNECTIONS*` e a memória. |
| `tls_failed` crescendo | Certificado de cliente ausente, vencido ou diferente do cadastrado. O log do receptor diz o IP. |
| Duas fontes iguais, eventos só em uma | Cadastro antigo com a mesma origem: vale a fonte mais antiga, com erro no log. Use certificados. |
| TLS não abre | Faltou `SYSLOG_TLS_CERT`/`KEY` no serviço; o log diz "porta TLS NÃO aberta". |
| Eventos com horas de diferença | Falta o **Fuso do equipamento** na fonte. Ver [Horário e fuso](#horário-e-fuso). |
| `collector_syslog_dropped_total` crescendo | O campo `reason` diz onde. `kernel`: rajada maior que o buffer do UDP ou CPU no limite. `spool_full` ou `queue_full`: broker fora ou lento e sem espaço para guardar. |
| O log avisa que o buffer do UDP ficou menor que o pedido | Suba `net.core.rmem_max` no servidor. Ver [Rajadas em UDP](#rajadas-em-udp). |
