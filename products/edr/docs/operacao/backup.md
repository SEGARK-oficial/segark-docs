---
title: Backup e restauração
sidebar_position: 9
description: "Backup cifrado da plataforma do SEGARK EDR: o que fica fora e vai para o cofre (.env, pki/out), cópia fora do servidor e restauração numa pilha vazia."
---

# Backup e restauração

O backup leva o banco de dados (PostgreSQL), a telemetria e os alertas (ClickHouse) e a trilha de auditoria, com um manifesto SHA-256. Ele contém dados sensíveis: **sempre cifre e guarde fora do servidor**.

## O que fica fora do backup

O `backup.sh` não copia os itens abaixo. Sem o `.env` e a pasta `pki/out`, a restauração não traz a plataforma de volta:

| O quê | Para que serve | Onde guardar |
|---|---|---|
| `deploy/.env` | Segredos do banco, das sessões e do MFA, e as chaves do assinador. Sem a `OPENEDR_MFA_KEY` original, todos os usuários recadastram o autenticador. | Cofre, depois da instalação e de cada mudança |
| `deploy/pki/out` (`server.key`, `reserve.key`, `ca.key`, certificados) | Os agentes fixam a `server.key`. Sem ela, nenhum agente se conecta à plataforma restaurada. | Cofre. Veja [Certificado do gateway](operacao/certificado.md) |
| `signer-keys.offline` | Sementes das chaves de reserva do assinador. | Cofre. Não deve existir no servidor |
| Volume `openedr_collected-files` | Arquivos coletados dos hosts por ações de resposta. | Copie com o mesmo cuidado do banco |

O volume de pacotes do agente também fica fora. Depois de restaurar, a plataforma baixa as versões de novo do servidor de distribuição.

## Preparar a chave (uma vez, fora do servidor)

Numa máquina que não seja o servidor da plataforma:

```bash
./backup/gen-backup-recipient.sh ~/segark-edr-backup-key
```

O script gera `backup-recipient.key` (protegida por senha) e `backup-recipient.crt`. Copie para o servidor **só** o `backup-recipient.crt`, por exemplo em `deploy/backup-recipient.crt`. A chave privada nunca deve ficar no servidor da plataforma.

## Fazer o backup

```bash
./backup/backup.sh --encrypt-to backup-recipient.crt \
    --copy-to backup@cofre.suaempresa.com.br:/srv/segark-edr-backups \
    /var/backups/segark-edr/$(date -u +%Y%m%dT%H%M%SZ)
```

O resultado é um arquivo `<data>.tar.cms` (cifrado) e o `<data>.tar.cms.sha256`. A cópia em texto claro é apagada no fim. O `--copy-to` aceita uma pasta local (outro disco, um compartilhamento montado) ou `usuario@host:/caminho` por SSH, e confere a cópia pelo SHA-256.

Agende no cron ou num timer do systemd. A cada execução, anote o SHA-256 que o script imprime num lugar fora do servidor: ele é pedido na restauração.

Também dá para definir `BACKUP_RECIPIENT_CERT` e `BACKUP_COPY_TO` no `.env` em vez de passar as opções.

## Restaurar {#restaurar}

A restauração é feita numa pilha vazia, na mesma versão da plataforma que fez o backup.

1. Num servidor novo, baixe a mesma versão e monte as imagens (passos 1 e 2 da [instalação](instalacao/plataforma.md), até o `docker pull` do assinador). **Não** rode `gen-secrets`, `gen-keys` nem `gen-server-cert.sh`.
2. Devolva o `.env` e a pasta `pki/out` do cofre para `deploy/`. Rode `chmod 600 .env`.
3. Suba a pilha, **sem** rodar o `bootstrap`:

   ```bash
   docker compose up -d
   ```

4. Traga a chave privada do backup para o servidor só durante a restauração e restaure:

   ```bash
   ./backup/restore.sh --decrypt-with /caminho/seguro/backup-recipient.key \
       --expect-sha256 <SHA-256 anotado no backup> /var/backups/segark-edr/<data>.tar.cms
   ```

   O script pede a senha da chave. Ele recusa o arquivo se o SHA-256 ou o manifesto não conferirem.

5. Confira a trilha de auditoria:

   ```bash
   docker compose run --rm migrate python -m openedr.cli verify-audit
   ```

6. Apague a chave privada do servidor.

Os agentes retomam a sessão sozinhos, sem novo registro.

Um backup sem cifra (feito sem `--encrypt-to`) é uma pasta e se restaura com `./backup/restore.sh /var/backups/segark-edr/<data>`.

:::caution[Restaurar no mesmo servidor]
A pilha precisa estar vazia. `docker compose down -v` apaga todos os volumes da pilha, inclusive o de arquivos coletados: copie esse volume antes. Depois siga a partir do passo 3.
:::
