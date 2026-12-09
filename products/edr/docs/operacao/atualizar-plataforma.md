---
title: Atualizar a plataforma
sidebar_position: 11
description: Passo a passo para levar a plataforma do SEGARK EDR a uma versão nova, com backup, troca do assinador e conferência, e como voltar à versão anterior.
---

# Atualizar a plataforma

Esta página trata da plataforma (console, API, gateway, assinador). O agente e o conteúdo de detecção têm o próprio ciclo, descrito em [Atualizações](operacao/atualizacoes.md).

Cada versão é uma tag `vX.Y.Z` do repositório [segark-edr](https://github.com/SEGARK-oficial/segark-edr). Antes de começar, leia a entrada da versão no [histórico de atualizações](changelog.md) e no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md): ele diz o que muda e o que fazer antes de atualizar.

Todos os comandos rodam na pasta `deploy/` da instalação. O exemplo atualiza da `v1.0.0` para a `v1.0.1`: troque pelos números da sua atualização.

## 1. Fazer um backup

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

Anote o SHA-256 que o script imprime. Esse backup é o caminho de volta se algo der errado. Detalhes em [Backup e restauração](operacao/backup.md).

## 2. Trocar para a versão nova

```bash
git fetch --tags && git checkout v1.0.1
git diff v1.0.0 v1.0.1 -- .env.example
```

O `.env` e a pasta `pki/out` não fazem parte do repositório: o `checkout` não mexe neles. O `git diff` mostra as configurações novas da versão. Se aparecer alguma, copie para o `.env`.

## 3. Montar as imagens novas

```bash
docker build -t openedr/backend:dev ../backend
docker compose build nginx
```

O segundo comando monta a imagem do console.

## 4. Trocar a imagem do assinador

```bash
sed -i "s|^SIGNER_IMAGE=.*|SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1|" .env
docker pull "$(sed -n 's/^SIGNER_IMAGE=//p' .env | tail -n 1)"
```

Troque a linha `SIGNER_IMAGE`, não acrescente outra no fim do `.env`. Um assinador antigo ao lado de uma API nova recusa o que ela pede para assinar. Se você fixa a imagem pelo digest, use o digest das notas da release.

## 5. Subir a versão nova

```bash
docker compose stop signer
docker compose up -d
```

O assinador antigo é parado antes. O `up -d` roda primeiro a migração do banco e depois sobe todos os serviços.

## 6. Conferir

```bash
docker compose ps                                   # todos "healthy" ou "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API pronta
```

Os agentes reconectam sozinhos. Abra o console e confira os dispositivos e os alertas recentes.

## Voltar à versão anterior

As imagens podem voltar, mas o banco de dados nem sempre: a migração da versão nova pode não ter volta. O retorno seguro é:

1. Voltar para a tag anterior (`git checkout v1.0.0`), montar as imagens e trocar a `SIGNER_IMAGE` como nos passos 3 e 4.
2. Restaurar o backup feito no passo 1, como em [Backup e restauração](operacao/backup.md#restaurar).

## De 1.0.0 para 1.0.1

- As linhas `OPENEDR_AGENT_RELEASE_INDEX_URL` e `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` com as trilhas `stable` do `dl.segark.com`, que a versão anterior deste guia mandava preencher, continuam aceitas. Pode apagá-las: a 1.0.1 já usa essas trilhas sem configuração.
- Se o `.env` tiver `OPENEDR_AGENT_RELEASE_GITHUB_REPO` preenchida, apague a linha: a 1.0.1 não sobe com ela.
- A versão anterior deste guia descartava as sementes das chaves de reserva do assinador. Se a sua instalação seguiu esse guia, as sementes não foram guardadas: fale com o suporte antes de precisar trocar uma chave de assinatura.
- Se o `nginx` ficar reiniciando, defina `OPENEDR_NGINX_USER` como no passo 3 da [instalação](instalacao/plataforma.md).
