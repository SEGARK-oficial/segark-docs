---
title: Certificado do gateway
sidebar_position: 10
description: Onde guardar as chaves do certificado do gateway do SEGARK EDR, como ver a validade e como renovar com a mesma chave sem desconectar os agentes.
---

# Certificado do gateway

O gateway e o console usam o certificado que o `gen-server-cert.sh` criou na [instalação](instalacao/plataforma.md), na pasta `deploy/pki/out`. Os agentes fixam a chave pública desse certificado (pins em `OPENEDR_SPKI_PINS`). Por isso, a chave não pode mudar sem um planejamento.

## O que há em `pki/out`

| Arquivo | Para quê | Onde fica |
|---|---|---|
| `ca.crt` | Certificado da CA própria da instalação. Vai para os agentes no pacote de instalação. | Servidor e cofre |
| `server.crt` | Certificado do gateway e do console. Vale 397 dias. | Servidor e cofre |
| `server.key` | Chave do gateway. É a chave que os agentes fixam. | Servidor e cofre |
| `reserve.key` | Chave de reserva. Os agentes já aceitam o pin dela. | Só no cofre |
| `ca.key` | Chave da CA. Necessária só para renovar o certificado. | Só no cofre |

Guarde a pasta inteira no cofre, junto com o `.env`. No servidor, deixe só `ca.crt`, `server.crt` e `server.key`.

:::danger[Nunca apague nem gere de novo o server.key]
Os agentes só aceitam essa chave e a de reserva. Se o `server.key` se perder ou for trocado, nenhum agente volta a se conectar.
:::

## Ver a validade

```bash
openssl x509 -in pki/out/server.crt -noout -enddate
```

Agende a renovação com folga, por exemplo um mês antes da data impressa.

## Renovar

A renovação gera um `server.crt` novo com a **mesma** chave. Os pins não mudam e os agentes não percebem nada.

1. Traga `ca.key` e `reserve.key` do cofre de volta para `deploy/pki/out`. Sem eles, o script cria uma CA nova e uma reserva nova, e o certificado renovado deixa de bater com o que os agentes conhecem.
2. Rode o mesmo comando da instalação, com o mesmo nome DNS (e o mesmo IP, se você passou um), na mesma pasta `pki/out`:

   ```bash
   ./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br
   ```

3. Confira que os dois pins impressos são os mesmos de `OPENEDR_SPKI_PINS` no `.env`.
4. Recarregue o certificado:

   ```bash
   docker compose restart nginx
   ```

5. Atualize a cópia de `pki/out` no cofre e tire de novo `ca.key` e `reserve.key` do servidor.

## Trocar a chave do gateway

Trocar a chave (passar a usar a reserva) é um procedimento diferente da renovação: a nova reserva precisa chegar a todos os agentes antes da troca. Siga a seção "TLS and SPKI pins" do [`docs/OPERATIONS.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/docs/OPERATIONS.md#tls-and-spki-pins) e fale com o suporte antes de começar.
