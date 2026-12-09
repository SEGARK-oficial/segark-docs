---
title: Atualizações
sidebar_position: 7
description: Como o agente e o conteúdo de detecção do SEGARK EDR se atualizam em anéis, com portão de qualidade, kill-switch e pedido de reversão.
---

# Atualizações

Há duas coisas que se atualizam nos endpoints, de jeitos diferentes:

| O quê | Como |
|---|---|
| **Conteúdo de detecção** (regras, assinaturas, modelos) | Automático, anel por anel, com portão de qualidade, kill-switch e pedido de reversão. É assinado e conferido pelo agente. |
| **Versão do agente** | Automática por padrão, controlável por **anéis de atualização**. |

A plataforma em si (console, API, gateway) não se atualiza sozinha: veja [Atualizar a plataforma](operacao/atualizar-plataforma.md).

A plataforma baixa as versões novas do agente e do conteúdo do servidor de distribuição da SEGARK com a sua licença, sem configuração. Se a licença expirar, os agentes continuam protegendo com o que já têm, mas param de receber versões novas.

## Anéis de atualização do agente

Use anéis para que uma versão nova chegue primeiro a poucos servidores:

1. Um anel **piloto** com servidores de homologação recebe a versão primeiro.
2. Depois de um período sem problemas, o anel seguinte recebe.
3. Os servidores críticos ficam no último anel.

Os anéis ficam em **Plataforma › Versões do agente**, cartão **Anéis de atualização**. Para pôr um grupo de dispositivos num anel, use o cartão **Anéis de atualização por grupo**, em **Implantação** (com **Linux** selecionado), dentro de **Versões, links e opções avançadas de implantação**: instalações novas do grupo já nascem no anel. O anel de cada host aparece no dispositivo, aba **Diagnóstico**, e pode ser trocado ali; o anel do próprio host vence o do grupo.

Para forçar um host a atualizar agora, use **Atualizar agora** no dispositivo ou em lote.

![Anéis de atualização com a versão do agente de cada anel](/img/edr/atualizacoes/aneis.png)

## Conteúdo de detecção

O conteúdo usa os mesmos anéis, em ordem: o primeiro anel recebe cada pacote novo assim que ele chega, e cada anel seguinte só recebe quando o pacote passa no **portão** do anel anterior:

- pelo menos 24 horas no anel anterior;
- hosts suficientes do anel anterior já rodando o pacote;
- nenhum host recusou o pacote;
- as regras novas do pacote dispararam em no máximo 2% desses hosts.

Com um anel só (o padrão), o conteúdo chega a todos de uma vez. A situação de cada anel fica em **Plataforma › Conteúdo antimalware**, cartão **Anéis de conteúdo AV**, onde um administrador da plataforma pode **Promover**, **Recuar** ou **Soltar** um anel.

### Kill-switch

Para parar uma regra ou um hash que está gerando falsos positivos, sem esperar um pacote novo, use **Reputação › Supressões**. A supressão chega aos agentes na próxima atualização de política, inclusive aos que já instalaram o pacote.

### Pedido de reversão

Se uma regra nova dispara em muitos hosts logo depois de chegar, a plataforma pausa a distribuição daquele conteúdo (nenhum anel recebe o pacote nem um mais novo) e abre um pedido de reversão em **Plataforma › Conteúdo antimalware**. Um administrador da plataforma decide:

- **Confirmar rollback**: o pacote é retirado, os anéis voltam ao pacote anterior e as regras que dispararam são suprimidas.
- **Descartar**: a distribuição continua, sem supressão. Use quando as detecções forem um ataque real.

Os hosts nunca voltam a um pacote mais antigo: quem já instalou o pacote fica com ele, e o que muda é que as regras suprimidas deixam de detectar.
