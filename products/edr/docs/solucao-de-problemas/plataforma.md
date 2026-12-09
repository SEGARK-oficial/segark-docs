---
title: Plataforma
sidebar_position: 2
description: "Solução de problemas da plataforma do SEGARK EDR: saúde dos serviços, logs e causas comuns como nginx reiniciando, erro 409 license_required e erro 503."
---

# Solução de problemas: plataforma

## Saúde dos serviços

```bash
docker compose ps
curl -sk https://127.0.0.1:9443/api/health/ready     # API
```

| Verificação | O que indica |
|---|---|
| `/health/ready` (gateway, dentro da rede do Docker) | PostgreSQL acessível. Agentes conseguem se registrar e receber ações |
| `/health/ready/datalake` (gateway, dentro da rede do Docker) | ClickHouse acessível. Telemetria está sendo gravada |
| `/api/health/ready` (API) | Console funcionando |

## Logs

```bash
docker compose logs --tail 200 gateway
docker compose logs --tail 200 api
```

Os logs são JSON, uma linha por evento, com um identificador de requisição. Senhas e tokens aparecem mascarados.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Um serviço não sobe e o log cita um segredo | Segredo ausente, curto ou de exemplo no `.env` | Numa instalação nova, gere com `gen-secrets` e reinicie. Numa plataforma em uso, devolva o valor do `.env` guardado no cofre: trocar a senha do banco à mão impede os serviços de se conectarem |
| `nginx` reiniciando sem parar, console e agentes sem resposta | O nginx não consegue ler `pki/out/server.key` (permissão `0600`) | Defina `OPENEDR_NGINX_USER` com o `uid:gid` do dono de `pki/out`, como no [passo 3 da instalação](instalacao/plataforma.md#certificado), e rode `docker compose up -d nginx`. Confira com `docker compose logs nginx` |
| Agentes não se registram, erro `409 license_required` | Nenhuma licença importada, ou licença inválida ou vencida | Importe a licença em **Administração › Licença**. Os agentes já registrados não são afetados |
| **Implantação** mostra "Não está pronto" e nenhuma versão do agente disponível | A licença ainda não foi importada, ou a plataforma ainda não baixou as versões | Importe a licença. Depois, em **Implantação › Versões, links e opções avançadas de implantação**, clique em **Sincronizar agora** no cartão **Importação automática de versões** (ou espere até 1 hora). Se não aparecer nenhuma versão, confira o resultado nesse cartão, a saída HTTPS para `dl.segark.com` e `docker compose logs release-sync`. Não há endereço de download para configurar |
| Console fora, agentes funcionando | Só a API caiu | `docker compose logs api` e `docker compose up -d api` |
| Agentes recebem erro 503 | ClickHouse fora do ar ou sem disco | Os agentes guardam a fila por até 14 dias: nada se perde. Libere disco e confira `docker compose logs clickhouse` |
| Agentes não atualizam | Saída para `dl.segark.com` bloqueada ou licença expirada | Teste a saída HTTPS e confira **Administração › Licença** |
| Ninguém consegue entrar depois de restaurar | `OPENEDR_MFA_KEY` diferente do original | Restaure o `.env` do cofre. Sem a chave, todos recadastram o MFA |

## Antes de chamar o suporte

Junte a saída de `docker compose ps`, as últimas 200 linhas de log do serviço com problema e, se for um agente, o pacote do `sensor-diagnose`. Escreva para support@segark.com.
