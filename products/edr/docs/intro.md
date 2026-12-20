---
title: Visão geral · SEGARK EDR
sidebar_label: Visão geral
slug: /
sidebar_position: 1
description: O que é o SEGARK EDR, como a plataforma e o agente se encaixam, como os dados circulam, a licença gratuita de até 50 endpoints e por onde começar.
---

# SEGARK EDR

O SEGARK EDR detecta ataques em servidores, ajuda a investigar o que aconteceu e responde no próprio host: isola, encerra processos, põe arquivos em quarentena. Ele roda inteiro no seu ambiente.

Esta documentação é para quem instala e opera: administradores de sistemas, de redes e equipes de SecOps.

:::warning[Beta]
O SEGARK EDR está em beta, no programa de acesso antecipado. Recursos marcados como **laboratório** vêm desligados por padrão. A página [Versões](https://www.segark.com/pt-br/releases#edr) mostra a situação de cada recurso.
:::

## As duas partes

| Parte | O que faz | Onde roda |
|---|---|---|
| **Plataforma** | Console web, API e o gateway que recebe os agentes. Guarda alertas, telemetria e a trilha de auditoria. | Um servidor seu, com Docker Compose. |
| **Agente** | Coleta eventos do sistema, detecta ameaças por assinatura e por comportamento, aplica as políticas e executa as ações de resposta. | Cada servidor Linux protegido. O agente Windows está em pré-release, só para avaliação ([detalhes](instalacao/agente-windows.md)). |

## Como os dados circulam

- O agente se conecta à plataforma por TLS, na **porta do agente** (padrão `9080`). A plataforma nunca abre conexão até o agente.
- Alertas e telemetria ficam na plataforma, no seu ambiente. A retenção padrão é de 90 dias.
- A plataforma baixa os pacotes do agente e as atualizações de conteúdo de detecção do servidor de distribuição da SEGARK (`dl.segark.com`), autenticada pela sua licença.
- Nada do seu ambiente é enviado à SEGARK, a menos que um administrador ligue o [compartilhamento de inteligência](https://www.segark.com/pt-br/privacy#inteligencia).

## Código-fonte

O código-fonte da plataforma está publicado no GitHub, em [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), sob a Elastic License 2.0. As versões ficam em [Releases](https://github.com/SEGARK-oficial/segark-edr/releases) e as mudanças de cada uma no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md). A [instalação](instalacao/plataforma.md) parte desse repositório.

## Licença

Toda instalação usa uma licença SEGARK, inclusive a gratuita, que cobre até 50 endpoints. Crie uma conta em [segark.com](https://www.segark.com), gere a licença no portal e importe no console em **Administração › Licença**.

A licença é o que libera o download do agente e do conteúdo de detecção, sem nenhuma configuração. Sem licença importada, nenhum agente consegue se registrar e a plataforma não baixa nenhuma versão do agente. Por isso, importe a licença antes de instalar o primeiro agente ([primeiro acesso](instalacao/primeiro-acesso.md#licenca)).

Passar do limite de assentos só impede que **novos** agentes se registrem. Os agentes já registrados continuam protegidos.

## Por onde começar

1. Confira os [requisitos do servidor](requisitos/servidor.md) e dos [endpoints](requisitos/endpoints.md).
2. Libere as [portas e regras de firewall](rede/portas-e-firewall.md).
3. [Instale a plataforma](instalacao/plataforma.md) e faça o [primeiro acesso](instalacao/primeiro-acesso.md).
4. [Instale o agente](instalacao/agente-linux.md) nos servidores.
5. Ligue a [detecção comportamental](operacao/deteccao-comportamental.md) em sombra num grupo piloto e meça o ruído antes de promover regras a alerta.
