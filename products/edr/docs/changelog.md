---
title: Histórico de atualizações
sidebar_position: 99
description: Novidades, correções e mudanças incompatíveis de cada versão da plataforma do SEGARK EDR, com a imagem do assinador e o link para as notas completas.
---

# Histórico de atualizações

O resumo de cada versão da plataforma fica aqui. A lista completa de mudanças está no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) do repositório e em cada [release](https://github.com/SEGARK-oficial/segark-edr/releases).

Quando houver, cada entrada traz:

- **Novidades**
- **Correções**
- **Mudanças incompatíveis**, com o que fazer antes de atualizar

O roadmap fica na página [Versões](https://www.segark.com/releases#edr) do site. Para instalar uma versão nova, siga [Atualizar a plataforma](operacao/atualizar-plataforma.md).

## 1.0.3 (2026-12-05)

- **Casos:** as detecções de um caso abrem ao lado dele (pela aba **Detecções** e pela linha do tempo), com anterior/próxima e Esc, sem sair do caso.
- **Menos alertas repetidos:** a mesma regra nos processos de uma cadeia (`bash` → `sudo` → `sh`) vira um alerta só, com as ocorrências. Uma detecção de outra sessão de login não entra mais num caso só por proximidade de tempo.
- **Correções:**
  - uma VM que volta a um snapshot, ou tem o disco restaurado de um backup, recupera o agente sozinha em até ~10 min, com um alerta baixo "Dispositivo voltou a um estado anterior";
  - uma aba do console aberta durante a atualização da plataforma não quebra mais o terminal do Live Response;
  - quatro buscas prontas do data lake voltaram a abrir.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.0.3`. Testada com o agente `3.3.0-dev.747`.
- Notas completas: [release v1.0.3](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.3).

## 1.0.2 (2026-12-05)

- **Casos automáticos:** uma detecção alta ou crítica abre um caso, e as detecções seguintes do mesmo ataque entram nele quando compartilham processo, sessão de login, executável, hash ou endereço público. Cada vínculo registra o motivo na linha do tempo. Para desligar: `OPENEDR_AUTO_CASES_ENABLED=false`.
- **Causa raiz** em cada detecção e caso: como o atacante entrou (login SSH e a força bruta antes dele), quem gravou o executável e a cadeia até a detecção.
- **Proteção do `/etc/ld.so.preload`** na política de proteção contra ameaças (desligada, auditoria ou bloqueio; recomendado: bloqueio).
- Alertas de adulteração do agente mais claros: a operação, a linha de comando e o executável pai aparecem no alerta.
- Correção: um ataque de ransomware que continua depois de o alerta ser excluído abre um alerta novo.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.0.2`.
- Notas completas: [release v1.0.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.2).

## 1.0.1 (2026-12-03)

- Imagens da plataforma e do assinador para `x86_64` e `arm64`. Assinador: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- O servidor de distribuição (`dl.segark.com`, trilhas estáveis) e as chaves de release da SEGARK vêm embutidos na plataforma: não há mais endereço de índice nem chave para configurar. As únicas opções são as trilhas beta ou `off` numa rede isolada.
- A [instalação](instalacao/plataforma.md) guarda as sementes das chaves de reserva do assinador no arquivo `signer-keys.offline`, para levar ao cofre. Ela também edita as linhas do `.env` em vez de duplicá-las e define `OPENEDR_NGINX_USER`, para o nginx conseguir ler a chave do certificado no Linux.
- Procedimento de [atualização da plataforma](operacao/atualizar-plataforma.md), com o que fazer ao vir da 1.0.0.
- Notas completas: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03)

- Primeira versão pública do código-fonte da plataforma, no repositório [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), sob a Elastic License 2.0.
- Assinador: imagem `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Notas completas: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
