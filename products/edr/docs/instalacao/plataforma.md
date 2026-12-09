---
title: Instalar a plataforma
sidebar_position: 1
description: "Instalação passo a passo da plataforma do SEGARK EDR com Docker Compose: segredos, chaves, certificado do gateway, .env, administrador e versões do agente."
---

# Instalar a plataforma

:::tip[Parceiro do acesso antecipado?]
No programa de acesso antecipado, a SEGARK opera uma instância dedicada para você. Pule para o [primeiro acesso](instalacao/primeiro-acesso.md).
:::

O código-fonte da plataforma é publicado no repositório [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), sob a Elastic License 2.0. Cada versão tem uma tag e uma página em [Releases](https://github.com/SEGARK-oficial/segark-edr/releases), e o que mudou em cada uma está no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md).

Antes de começar, tenha à mão:

- um servidor Linux `x86_64` ou `arm64` com Docker Engine e o plugin Compose ([requisitos](requisitos/servidor.md));
- o nome DNS do gateway, por exemplo `edr.suaempresa.com.br`;
- a licença SEGARK, gerada no portal (a gratuita cobre até 50 endpoints);
- saída para a internet durante a instalação ([o que liberar](rede/portas-e-firewall.md#saida-instalacao)).

## 1. Baixar a versão

```bash
git clone --branch v1.0.1 https://github.com/SEGARK-oficial/segark-edr.git
cd segark-edr/deploy
```

Todos os comandos a seguir rodam nessa pasta `deploy/`.

## 2. Gerar a configuração, os segredos e as chaves

```bash
docker build -t openedr/backend:dev ../backend
cp .env.example .env && chmod 600 .env

# imagem do assinador
SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1
docker pull "$SIGNER_IMAGE" && echo "SIGNER_IMAGE=$SIGNER_IMAGE" >> .env

# segredos do banco, das sessões e do MFA
docker run --rm --network none openedr/backend:dev python -m openedr.cli gen-secrets >> .env

# chaves de assinatura de políticas, ações e atualizações
(umask 077; docker run --rm --network none "$SIGNER_IMAGE" gen-keys > signer-keys.offline)
grep -E '^OPENEDR_SIGNER_' signer-keys.offline >> .env
```

O `gen-keys` grava tudo no arquivo `signer-keys.offline`, que só o seu usuário consegue ler. Para o `.env` vão apenas as linhas `OPENEDR_SIGNER_`.

:::danger[Leve o signer-keys.offline para o cofre e apague do servidor]
Além das chaves que já foram para o `.env`, o `signer-keys.offline` traz as sementes das **chaves de reserva**, marcadas `# KEEP OFFLINE`. Os agentes já confiam nelas, e elas entram em uso quando for preciso trocar uma chave de assinatura. Esse arquivo é a única cópia das sementes:

1. Copie o `signer-keys.offline` para um cofre de senhas ou outro armazenamento fora do servidor.
2. Confira que a cópia abre.
3. Apague o arquivo do servidor: `rm signer-keys.offline`.

Guarde também uma cópia do `.env` no cofre. Perder `OPENEDR_MFA_KEY` obriga todos os usuários a recadastrar o autenticador.
:::

Em produção, fixe a imagem do assinador pelo digest (`SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer@sha256:…`), que vem nas notas de cada release.

## 3. Emitir o certificado do gateway e ajustar o `.env` {#certificado}

O script cria uma CA própria da instalação, o certificado do gateway e uma chave de reserva, e imprime os dois **pins** (o da chave principal e o da reserva). Os comandos abaixo guardam os pins num arquivo e editam as linhas que já existem no `.env`:

```bash
./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br > pins.txt
PRIMARY=$(sed -n 's/^spki_pin_primary=//p' pins.txt); RESERVE=$(sed -n 's/^spki_pin_reserve=//p' pins.txt)
sed -i "s|^OPENEDR_PUBLIC_GATEWAY_URL=.*|OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br:9080|" .env
sed -i "s|^OPENEDR_SPKI_PINS=.*|OPENEDR_SPKI_PINS=[\"$PRIMARY\",\"$RESERVE\"]|" .env
sed -i "s|^OPENEDR_NGINX_USER=.*|OPENEDR_NGINX_USER=$(id -u):$(id -g)|" .env
```

- Troque `edr.suaempresa.com.br` pelo nome do seu gateway nas duas linhas. Se os agentes também forem chegar pelo IP, passe o IP como terceiro argumento do `gen-server-cert.sh`.
- `OPENEDR_NGINX_USER` faz o nginx rodar com o seu usuário. A chave `pki/out/server.key` tem permissão `0600`: sem essa linha, no Linux o nginx não consegue ler a chave e fica reiniciando.
- A porta `9080` é a padrão. Para os agentes usarem a `443`, decida agora, antes de instalar qualquer agente: veja [Usar a porta 443](rede/portas-e-firewall.md#porta-443).

:::danger[Guarde a pasta pki/out]
Os agentes fixam a chave `server.key`. Se ela se perder, nenhum agente volta a se conectar. Copie a pasta `pki/out` inteira para o cofre, junto com o `.env`. Depois, tire do servidor o `ca.key` e o `reserve.key`: a plataforma só usa `ca.crt`, `server.crt` e `server.key`. Os dois voltam ao servidor apenas para [renovar o certificado](operacao/certificado.md), que vale 397 dias.
:::

## 4. Revisar o `.env`

A maior parte do `.env` já está pronta. O que você edita:

| Variável | O que pôr |
|---|---|
| `OPENEDR_PUBLIC_GATEWAY_URL` | Endereço que os agentes usam, com a porta. Preenchida no passo 3. |
| `OPENEDR_SPKI_PINS` | Os dois pins do certificado. Preenchida no passo 3. |
| `OPENEDR_NGINX_USER` | `uid:gid` do dono da pasta `pki/out`. Preenchida no passo 3. |
| `SIGNER_IMAGE` | Imagem do assinador da versão instalada. Ao atualizar, troque esta linha, não acrescente outra. |
| `OPENEDR_ISOLATION_MANAGEMENT_CIDRS` | Recomendada. Redes de onde vocês administram os servidores, que continuam acessíveis num host isolado. Exemplo: `["10.20.0.0/24"]`. |
| `OPENEDR_AGENT_PORT`, `OPENEDR_AGENT_BIND`, `OPENEDR_CONSOLE_PORT`, `OPENEDR_CONSOLE_BIND` | Só se precisar mudar as portas ou expor o console. Veja [Portas e firewall](rede/portas-e-firewall.md). |
| `OPENEDR_EDGE_SUBNET` | Só se a faixa padrão `172.31.250.0/24` já for usada na sua rede. |
| `OPENEDR_AGENT_RELEASE_INDEX_URL`, `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` | Deixe vazias. Só mudam para as trilhas beta ou numa rede isolada (passo 7). |

Não edite à mão as linhas que o `gen-secrets` e o `gen-keys` geraram: as senhas do PostgreSQL e do ClickHouse, `OPENEDR_CONSOLE_JWT_SECRET`, `OPENEDR_MFA_KEY`, `OPENEDR_TERMINAL_JWT_*`, `OPENEDR_REVOCATION_AUTHZ_KEY`, `OPENEDR_INTEL_*` e todas as `OPENEDR_SIGNER_*`. O resto do arquivo: deixe como está.

## 5. Subir a pilha e criar o administrador

```bash
docker compose up -d
docker compose run --rm migrate python -m openedr.cli bootstrap \
    --tenant-slug suaempresa --tenant-name "Sua Empresa" --admin-username admin
```

Use o identificador e o nome da sua empresa. O `bootstrap` imprime o login do primeiro administrador, no formato `<usuário>@<empresa>` (aqui, `admin@suaempresa`), e uma **senha de uso único**. A senha aparece só dessa vez: anote antes de fechar o terminal.

Não existe conta padrão. O `bootstrap` só roda numa plataforma vazia: se já houver usuários, ele se recusa.

## 6. Conferir

```bash
docker compose ps                                   # todos "healthy" ou "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API pronta
```

![Saída do docker compose ps com todos os serviços saudáveis](/img/edr/instalacao/compose-ps.png)

Se o `nginx` aparecer reiniciando, confira o `OPENEDR_NGINX_USER` (passo 3).

## 7. Versões do agente e conteúdo de detecção {#versoes-do-agente}

Não há nada a configurar. A plataforma baixa os pacotes do agente e o conteúdo de detecção do servidor de distribuição da SEGARK (`dl.segark.com`) usando a licença importada no console, e confere cada pacote com as chaves de release da SEGARK, que já vêm na plataforma.

Sem licença importada, nenhum agente consegue se registrar (o registro é recusado com `409 license_required`) e nenhuma versão do agente é baixada. A ordem é:

1. Importar a licença no [primeiro acesso](instalacao/primeiro-acesso.md#licenca).
2. Em **Implantação**, abrir **Versões, links e opções avançadas de implantação** e clicar em **Sincronizar agora**, no cartão **Importação automática de versões**. Se não clicar, a plataforma baixa sozinha em até 1 hora.
3. [Instalar o agente](instalacao/agente-linux.md).

### Trilhas beta e rede isolada {#rede-isolada}

Há só duas alternativas ao padrão. Para receber as versões beta, ponha no `.env`:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=https://dl.segark.com/v1/agent-beta/index.json
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=https://dl.segark.com/v1/content-beta/index.json
```

Num servidor sem acesso à internet, desligue o download:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=off
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=off
```

Depois, numa máquina com internet, baixe os pacotes de versão (`https://dl.segark.com/v1/bundle/<trilha>/<release>.tar`) e importe-os no console, em **Administração › Licença**, aba **Operações offline**, cartão **Importar pacote de versões (sem internet)**, ou pela linha de comando:

```bash
docker compose run --rm -v "$PWD/<arquivo>.tar:/tmp/bundle.tar:ro" release-sync \
    python -m openedr.cli release-bundle /tmp/bundle.tar
```

Cada pacote é conferido com as mesmas chaves de release da SEGARK usadas online. A licença também é importada offline, na mesma aba.

Depois de mudar o `.env`, rode `docker compose up -d`.

Siga para o [primeiro acesso](instalacao/primeiro-acesso.md).
