---
title: Histórico de atualizações
sidebar_position: 99
description: O que mudou em cada versão do SEGARK EDR.
---

# Histórico de atualizações

O resumo de cada versão da plataforma fica aqui. A lista completa de mudanças está no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) do repositório e em cada [release](https://github.com/SEGARK-oficial/segark-edr/releases).

Quando houver, cada entrada traz:

- **Novidades**
- **Correções**
- **Mudanças incompatíveis**, com o que fazer antes de atualizar

O roadmap fica na página [Versões](https://www.segark.com/releases#edr) do site. Para instalar uma versão nova, siga [Atualizar a plataforma](operacao/atualizar-plataforma.md).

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
