---
sidebar_position: 13
title: Kaspersky (syslog)
description: Envie eventos do Kaspersky Security Center e do Kaspersky em nuvem ao CentralOps por syslog, com TLS e um certificado por cliente, passo a passo.
---

# Kaspersky (syslog)

O Kaspersky exporta eventos por syslog direto para o [receptor nativo](./syslog-receiver.md) do CentralOps. Não precisa de agente nem de edge-collector.

## O que cada console permite

| | Console em nuvem | Security Center local (15.1) |
|---|---|---|
| Transporte | Só TLS sobre TCP | TCP, UDP ou TLS sobre TCP |
| Formato | System log (syslog) | Syslog, CEF ou LEEF |
| Certificado de cliente | Opcional | Opcional, com TLS |
| Corte da mensagem | Tamanho configurável | 2.048 bytes por padrão |
| Versão Windows ou Linux | Não se aplica | As duas exportam para SIEM |

No Security Center 15.1, a tabela de licenças da Kaspersky inclui a exportação por syslog em todas as licenças. Para o console em nuvem, a documentação não informa exigência de licença: confirme com a Kaspersky.

Use o formato **Syslog**. CEF e LEEF só levam os eventos gerais, sem escolha de quais.

## Antes de começar

- Acesso de administrador no console do Kaspersky e no CentralOps.
- Um nome público para o receptor, por exemplo `syslog.example.com`, se os eventos vêm pela internet.
- O [receptor syslog](./syslog-receiver.md) no ar. Ele sobe por padrão.

## Passo 1: Ligar o TLS no receptor

Pule este passo se o Security Center local vai enviar por TCP ou UDP dentro da sua rede.

1. Gere o certificado do servidor. Autoassinado serve, porque o Kaspersky pode validá-lo pela impressão digital SHA-1. Guarde a impressão que o último comando mostra.

```bash
cd certs
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=syslog.example.com" -addext "subjectAltName=DNS:syslog.example.com" \
  -keyout syslog.key -out syslog.crt
sudo chown 10001 syslog.key && sudo chmod 400 syslog.key
openssl x509 -in syslog.crt -noout -fingerprint -sha1
```

2. No `.env` do compose, aponte os arquivos e deixe só o TLS aberto:

```bash
SYSLOG_TLS_CERT=/certs/syslog.crt
SYSLOG_TLS_KEY=/certs/syslog.key
SYSLOG_UDP_PORT=0
SYSLOG_TCP_PORT=0
```

   Não zere UDP e TCP se outros equipamentos já enviam por essas portas.

3. Aplique e confira que a porta TLS abriu:

```bash
docker compose up -d syslog-receiver
docker compose logs syslog-receiver | grep TLS
```

4. No firewall, libere a porta 6514 só para os IPs de origem. Ver [Expor à internet](./syslog-receiver.md#expor-à-internet).

## Passo 2: Gerar um certificado para cada cliente

Faça isto sempre que usar o console em nuvem. Os IPs de saída dele não são documentados e podem ser os mesmos para vários clientes: é o certificado que separa um do outro.

```bash
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=cliente-a" -addext "extendedKeyUsage=clientAuth" \
  -keyout cliente-a.key -out cliente-a.crt
```

Repita com outro nome para cada cliente. O `.crt` vai para o CentralOps; o `.crt` e o `.key` vão para o Kaspersky.

:::note
O Kaspersky também gera o certificado sozinho (**Generate key**), mas a documentação não explica como baixar a parte pública, que o CentralOps precisa. Por isso o guia usa um certificado seu.
:::

## Passo 3: Preparar o CentralOps

Repita para cada cliente, na organização dele.

1. Em **Coleta -> Integrações**, crie uma integração **Fonte genérica (JSON)**.
2. Em **Streams desta fonte**, crie o stream `kaspersky`. Use a classe **Detection Finding (2004)** se for receber só detecções, ou **Base Event (0)** se for receber de tudo. O stream e o mapping são compartilhados por todas as organizações: crie uma vez só.
3. Em **Fontes syslog**, cadastre a fonte:

   | Campo | O que informar |
   |---|---|
   | CIDR de origem | IP público de saída do Security Center, ou a rede de onde o console em nuvem envia |
   | Transporte | **TLS** (ou o que você escolheu no console local) |
   | Stream padrão | `kaspersky` |
   | Certificado de cliente | Conteúdo de `cliente-a.crt` |

:::tip[Não sabe o IP do console em nuvem?]
Libere a 6514 no firewall por alguns minutos, use **Check connection** no Kaspersky e leia o log do receptor: ele mostra o IP recusado como fonte desconhecida. O console pode usar mais de um IP; volte ao log se os eventos pararem.
:::

## Passo 4: Configurar o Kaspersky

### Console em nuvem

1. Abra as propriedades do Administration Server, pelo nome dele no menu principal.
2. Na aba **General**, seção **SIEM**, clique em **Configure connection**.
3. Preencha:

   | Campo | O que informar |
   |---|---|
   | SIEM system server address | `syslog.example.com` |
   | SIEM system port | `6514` |
   | Server authentication | **SHA fingerprints**, com a impressão do passo 1 (ou **Trusted certificates**, se usou uma CA) |
   | Client authentication | **Insert certificate**, com `cliente-a.crt` e `cliente-a.key` |
   | Data format | **System log** |
   | Maximum message size | `65536`, ou o maior valor aceito: acima do limite, o Kaspersky corta a mensagem |

4. Use **Check connection**, ligue **Export events to SIEM** e salve.

### Security Center local

1. No Web Console, abra as propriedades do Administration Server pelo ícone de configurações ao lado do nome.
2. Na aba **General**, seção **Export to SIEM**, clique em **Settings**.
3. Informe endereço, porta e protocolo. A porta é `514` para TCP e UDP, ou `6514` para TLS; os certificados são os mesmos da tabela acima.
4. Escolha **System log** como formato e aumente o tamanho máximo da mensagem.
5. Use **Check connection** (não testa UDP), ligue a exportação automática e salve.

## Passo 5: Marcar os eventos

Sem este passo a conexão funciona e **nada chega**: o Kaspersky só exporta em syslog os eventos marcados.

1. Em **Assets (Devices) -> Policies & profiles**, abra a política.
2. Na aba **Event configuration**, selecione os eventos.
3. Clique em **Mark for export to SIEM system by using Syslog** e salve.

Este caminho é o do Security Center 15.1. No console em nuvem a marcação existe, mas o caminho pode variar.

Comece por detecções, bloqueios e falhas de proteção. Marcar tudo aumenta muito o volume.

## Passo 6: Conferir e ajustar o mapping

1. Provoque um evento marcado, como a detecção do arquivo de teste EICAR em uma máquina de teste.
2. Veja o evento chegar na página da integração.
3. Copie o campo `raw` e cole em **Testar uma linha**, no painel **Fontes syslog**, para ver os campos extraídos.
4. Em **Normalização -> Mappings**, aponte os campos do stream `kaspersky` e publique a versão.

A documentação da Kaspersky não descreve os campos da mensagem syslog, então **monte o mapping com um evento real do seu ambiente**. Os campos estruturados ficam em `sd`, dentro do identificador que a mensagem trouxer. Como o identificador tem `@`, ele vai entre aspas:

```text
sd."event@23668".hip
```

Eventos diferentes no mesmo stream podem pedir mappings diferentes. Se for o caso, crie outro stream e uma [regra de classificação](./syslog-receiver.md#cadastrar-uma-fonte) na fonte.

## Solução de problemas

| Sintoma | Causa provável |
|---|---|
| **Check connection** falha | Porta fechada no firewall, ou IP ainda não cadastrado: o receptor fecha a conexão de IP desconhecido. Veja o log. |
| `tls_failed` no log do receptor | O certificado de cliente não é o da fonte, venceu, ou não foi enviado. |
| Conexão certa, nenhum evento | Eventos não marcados (passo 5) ou exportação automática desligada. |
| `409` ao cadastrar a fonte | Outra fonte já usa essa origem. Cada uma precisa do próprio certificado, com transporte TLS. |
| `422 syslog.unusable_client_cert` | Certificado vencido, ou que não permite autenticação de cliente. Gere outro como no passo 2. |
| Mensagem termina no meio | Tamanho máximo baixo no Kaspersky. O padrão do console local é 2.048 bytes. |

## Referências da Kaspersky

- [Console em nuvem: configurar a exportação](https://support.kaspersky.com/ksc_cloudconsole/216090)
- [Security Center 15.1: configurar a exportação](https://support.kaspersky.com/ksc/15.1/216090)
- Marcar eventos: [gerais](https://support.kaspersky.com/ksc/15.1/215566) e [de um aplicativo](https://support.kaspersky.com/ksc/15.1/218295)
- [Security Center 15.1: licenças e recursos](https://support.kaspersky.com/ksc/15.1/209155)
