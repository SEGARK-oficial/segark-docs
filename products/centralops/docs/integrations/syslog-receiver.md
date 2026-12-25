---
sidebar_position: 12
title: Receptor syslog nativo
description: Aponte firewall, Linux ou WEC direto ao CentralOps em UDP/TCP 514 ou TLS 6514, sem edge-collector, com fonte por CIDR e parse de RFC 5424, CEF e LEEF.
---

# Receptor syslog nativo

A [ingestão push](./push-ingestion.md) recebe JSON por HTTPS de um edge-collector. O **receptor syslog** é o caminho sem agente: o aparelho fala syslog direto com o CentralOps, o receptor parseia (RFC 3164, RFC 5424 com structured-data, CEF e LEEF) e grava no **mesmo log** (tópico `raw`) da integração push. Dali em diante o pipeline não sabe por onde o evento entrou.

:::tip[Quando usar cada um]
**Receptor nativo**: POC, aparelhos que só falam syslog (FortiGate, ASA, PAN-OS, pfSense, Linux `rsyslog`), ambientes sem lugar para rodar um agente. **Edge-collector (Vector)**: escala (muitas fontes, muitos GB/dia), buffer em disco na borda, ou quando você já tem um coletor na rede. Os dois convivem — a integração é a mesma.
:::

## Como funciona

1. O receptor escuta **UDP 514**, **TCP 514** e **TLS 6514** (portas configuráveis).
2. Cada mensagem é atribuída a uma **fonte** pelo IP de origem: a fonte é um CIDR cadastrado numa integração push (`fortinet_fortigate`, `windows_event_log` ou a [fonte genérica](./custom-json.md)). O CIDR mais específico vence; porta e transporte podem restringir mais.
3. Sem fonte para o IP, a mensagem é **descartada e contada** (`collector_syslog_received_total{outcome="unknown_source"}`); em TCP e TLS a conexão nem chega a abrir. Porta 514 não tem cabeçalho de autenticação: a rede é a credencial, e aceitar de qualquer IP seria aceitar da internet inteira. Por isso `0.0.0.0/0` é recusado no cadastro.
4. O **classificador** da fonte decide o `stream` pelo conteúdo. Sem regra que case, vale o stream padrão da fonte.
5. O evento parseado ganha o carimbo `_ingest` (id por conteúdo, `received_at`, `transport` com `udp`, `tcp` ou `tls`, `peer`) e vai ao tópico `raw` da integração, com confirmação do broker. Broker fora: o lote fica em memória (com teto) e é regravado na próxima tentativa.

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
| `SYSLOG_RECEIVER_MEMORY_LIMIT` | `256m` | Cada conexão TLS custa cerca de 0,4 MB: aumente junto com o limite de conexões |
| `SYSLOG_RECEIVER_CPUS` | `0.5` | Teto de CPU |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | Em quanto tempo uma fonte nova ou alterada passa a valer |

Mensagens acima de 65.536 bytes são cortadas nesse tamanho e contadas.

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

No Compose é uma réplica por servidor, porque a porta publicada não é compartilhável. Para alta disponibilidade, use o chart, ou mais de um servidor atrás de um balanceador L4 **que preserve o IP de origem**. O [edge-collector](./push-ingestion.md) continua sendo a opção quando você precisa de buffer em disco na borda.

### Expor à internet

- Use **só TLS**: `SYSLOG_UDP_PORT=0` e `SYSLOG_TCP_PORT=0`. UDP e TCP puro viajam sem criptografia, e a origem de um pacote UDP pode ser forjada.
- Libere a porta apenas para os IPs de origem conhecidos, no firewall da nuvem ou da borda. Portas publicadas pelo Docker não passam pelas regras do `ufw`.
- Exija um **certificado de cliente** em cada fonte.

O receptor fecha a conexão de IP não cadastrado antes do handshake TLS, mas isso não substitui o firewall.

## Cadastrar uma fonte

Na página da integração push, o painel **Fontes syslog** pede:

| Campo | O que é |
|---|---|
| CIDR de origem | `203.0.113.7/32` para um aparelho, `10.0.5.0/24` para uma rede. Obrigatório e nunca aberto. |
| Porta / transporte | Opcionais. Servem para separar duas fontes que compartilham a rede (ex.: firewall em UDP, servidores em TLS). A porta é a do container, `514` ou `6514`, mesmo que você publique outra no servidor. |
| Certificado de cliente | Opcional, só com transporte TLS. Cole o certificado em PEM, sem a chave privada. Ver [Dois clientes no mesmo IP](#dois-clientes-no-mesmo-ip). |
| Stream padrão | Para onde vai o que nenhuma regra classifica. Para a fonte genérica, crie os streams antes. |
| Regras de classificação | Lista ordenada de `when → stream`. A primeira que casa vence. |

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

## Configurar o aparelho

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) ou `@` para UDP. Para TLS, `omfwd` com `StreamDriver="gtls"` na 6514.
- **FortiGate**: `config log syslogd setting` → `set server <ip>`, `set mode udp` (ou `reliable` para TCP), formato `default`. Crie a fonte com `@fortigate → traffic`.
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

No RFC 3164 não há ano nem fuso: o receptor assume o ano corrente e UTC e marca `ts_inferred: true`. Aponte `normalized.time` para `timestamp` e, se o aparelho tiver relógio confiável, prefira o campo dele (`date`/`time` do FortiGate, por exemplo). Linha que não casa formato nenhum **não é descartada**: chega como `format: "unknown"` com `msg` e `raw` intactos, para você ver o que o aparelho manda.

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
