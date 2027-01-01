---
sidebar_position: 13
title: Agente de coleta
description: Instale o agente do CentralOps em um servidor Linux do cliente para receber syslog, guardar em disco se a internet cair e entregar tudo por HTTPS.
---

# Agente de coleta

O agente é um serviço pequeno que você instala em um servidor Linux na rede do cliente. Os equipamentos mandam syslog para ele, e ele entrega ao CentralOps por HTTPS.

Use quando os equipamentos não alcançam o CentralOps, ou quando você não quer perder log se a internet cair.

- **Nada é aberto para a internet.** A conexão sai sempre do agente para o CentralOps.
- **Se a internet cair, o log não se perde.** O agente guarda em disco e envia quando a conexão volta.
- **Um agente atende vários equipamentos.** O CentralOps separa cada um pelo IP.
- **Você acompanha pela tela.** Ela mostra se o agente está no ar, quanto recebe, o que está na fila e se algum evento se perdeu.

O agente só recebe syslog. Para Windows Event Log ou arquivo de log, use o [Vector](./push-ingestion.md).

## Qual caminho usar

| | Direto | Agente | Vector |
|---|---|---|---|
| Como funciona | O equipamento manda para o [receptor syslog](./syslog-receiver.md) | O equipamento manda para o agente, e ele entrega por HTTPS | O Vector lê a fonte e entrega por [HTTPS](./push-ingestion.md) |
| O que instalar | Nada | Um pacote `.deb` ou `.rpm` | O Vector, com a configuração escrita por você |
| Se a conexão cair | Em UDP, o evento se perde | Guarda em disco | Guarda em disco, se você configurar |
| Aparece na tela Agentes | Não | Sim | Não |
| Escolha quando | O equipamento alcança o CentralOps pela rede interna ou VPN | O caminho passa pela internet ou a conexão é instável | A fonte não é syslog, ou você já usa o Vector |

## Antes de começar

- CentralOps **2.32.0** ou mais novo, com endereço `https://`.
- Acesso de administrador no CentralOps.
- Um servidor Linux na rede do cliente, com 1 CPU, 1 GB de memória e 2 GB de disco livre.
- Saída HTTPS (443) desse servidor até o CentralOps.
- Porta 514 livre no servidor e liberada para os equipamentos.
- No cliente, uma integração que receba syslog: **Fortinet FortiGate** ou a [fonte genérica](./custom-json.md). Crie em **Coleta -> Integrações** se ainda não houver.

Cada versão é testada em Debian 12, Ubuntu 22.04 e 24.04, Rocky Linux 9, AlmaLinux 8 e Amazon Linux 2023, em processador Intel ou AMD. Há pacote para ARM também.

## Passo 1: Cadastrar o agente

1. Abra **Coleta -> Agentes** e clique em **Novo agente**.
2. Preencha:

   | Campo | O que informar |
   |---|---|
   | Nome | O local ou o servidor, como "Matriz" |
   | Cliente | De quem são os equipamentos |
   | Integração padrão | Opcional. Recebe o que chegar de um equipamento que você ainda não cadastrou |
   | Stream | Aparece com a integração padrão. Diz como esses eventos serão lidos |

3. Clique em **Cadastrar e ver a instalação**.

A tela mostra os comandos prontos, já com o endereço e o código de registro. O código aparece uma vez só, vale 1 hora e serve para um registro. Se ele vencer, clique em **Gerar outro código**.

## Passo 2: Instalar no servidor

1. Baixe o pacote na [página de downloads](https://github.com/SEGARK-oficial/centralops-agent/releases/latest). Na dúvida sobre o processador, rode `uname -m`: `x86_64` é `amd64` e `aarch64` é `arm64`.

2. Na pasta do arquivo, instale.

   Debian e Ubuntu:

   ```bash
   sudo apt install ./centralops-agent_*_linux_amd64.deb
   ```

   Red Hat, Rocky, Alma, Oracle e Amazon Linux:

   ```bash
   sudo dnf install ./centralops-agent_*_linux_amd64.rpm
   ```

3. Registre o servidor. Copie o comando da tela, que já vem com o código:

   ```bash
   sudo centralops-agent enroll --url https://centralops.example.com --code coe_...
   ```

4. Inicie o serviço:

   ```bash
   sudo systemctl enable --now centralops-agent
   ```

Em menos de um minuto o agente aparece **No ar**.

## Passo 3: Apontar os equipamentos

1. Libere a porta 514 no firewall do servidor, só para a rede dos equipamentos.

   Com `firewalld` (Red Hat e parentes):

   ```bash
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=udp accept'
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=tcp accept'
   sudo firewall-cmd --reload
   ```

   Com `ufw` (Ubuntu):

   ```bash
   sudo ufw allow from 10.0.0.0/24 to any port 514
   ```

2. No syslog de cada equipamento, informe o IP do servidor e a porta 514.

Se o equipamento deixar escolher, use **TCP**. Em UDP, ninguém avisa quando um pacote se perde no caminho.

## Passo 4: Cadastrar cada equipamento

O CentralOps precisa saber qual integração trata cada equipamento. Essa ligação é a **fonte**.

1. Em **Coleta -> Agentes**, abra o agente.
2. Em **Origens sem cadastro**, ache o IP do equipamento e clique em **Cadastrar fonte**.
3. Escolha a integração, confira os campos e salve. Vale para os próximos eventos.

:::warning[Sem fonte, o evento é descartado]
O que chega de um equipamento sem fonte só é guardado se o agente tiver uma **Integração padrão**. Os eventos contados em **Origens sem cadastro** não foram guardados e não voltam.
:::

Se o agente tem integração padrão, essa lista fica vazia, porque nada é descartado. Nesse caso, cadastre pela integração, em [Fontes syslog](./syslog-receiver.md#cadastrar-uma-fonte): no campo **Por onde chega**, escolha o agente. O mesmo campo leva para o agente uma fonte que hoje chega direto.

Se o equipamento usa a hora local, preencha o **Fuso do equipamento**. Ver [Horário e fuso](./syslog-receiver.md#horário-e-fuso).

Dois clientes podem ter a mesma rede, como `192.168.0.0/24`. Com um agente em cada um, os eventos não se misturam.

## Acompanhar

![Tela de um agente, com funcionamento, servidor e origens sem cadastro](/img/centralops/console/console-agente-pt.png)

| Estado | O que quer dizer |
|---|---|
| **Aguardando instalação** | Cadastrado, mas ainda não registrado no servidor |
| **No ar** | Deu sinal nos últimos 3 minutos |
| **Sem sinal** | Passou de 3 minutos sem dar sinal. Veja se o servidor está ligado e com rede |
| **Perdeu eventos** | Houve perda nas últimas 24 horas: chegou mais do que o servidor conseguiu ler, ou a fila encheu |
| **Revogado** | Não entrega mais. Só volta com um código novo |

**Fila** mostra quanto está guardado no servidor, esperando envio. Com a conexão normal, ela fica vazia ou quase.

Para ser avisado fora da tela, ligue os [alertas prontos](../operations/observability.md#alertas-prontos): há um para agente mudo e outro para perda de eventos.

## No dia a dia

| Para | No servidor, rode |
|---|---|
| Ver se está no ar | `systemctl status centralops-agent` |
| Ver o log | `journalctl -u centralops-agent -f` |
| Ver os números | `curl -s http://127.0.0.1:18514/metrics` |

**Atualizar.** Baixe o pacote novo e repita o `apt install` ou o `dnf install`. A configuração, a credencial e a fila continuam, e o serviço reinicia sozinho.

**Trocar a credencial.** Clique em **Gerar código novo** e rode o `enroll` no servidor. Não precisa reiniciar.

**Mudar de servidor.** Instale o pacote no servidor novo e veja se a fila do antigo está vazia. Clique em **Gerar código novo**, rode o `enroll` no novo e aponte os equipamentos para o IP dele. O antigo para de entregar assim que o novo se registra.

**Revogar.** O agente para de entregar na hora. Ele continua guardando em disco até a fila encher. Para voltar, gere um código novo.

**Excluir.** Só é possível sem fontes ligadas ao agente. Os eventos já recebidos ficam.

**Desinstalar:**

```bash
# Debian e Ubuntu: apaga também a credencial e a fila
sudo apt purge centralops-agent

# Red Hat e parentes: a segunda linha apaga a credencial e a fila
sudo dnf remove centralops-agent
sudo rm -rf /etc/centralops-agent /var/lib/centralops-agent
```

Depois, revogue ou exclua o agente na tela.

## Ajustar

O padrão serve para a maioria dos casos. Os ajustes ficam em `/etc/centralops-agent/config.yaml` e valem depois de `sudo systemctl restart centralops-agent`.

| Ajuste | Como fazer |
|---|---|
| Tamanho da fila | `max_bytes`. O padrão é 1 GiB comprimido, perto de 5 a 10 GiB de log |
| Porta | `endpoint`, em `udp` e em `tcp` |
| Syslog com TLS | Tire o `#` do bloco `tls`, na porta 6514, e informe o certificado e a chave. O próprio arquivo mostra como dar ao serviço acesso à chave |

**Atrás de um proxy.** Antes do `enroll`, preencha `HTTPS_PROXY` em `/etc/centralops-agent/agent.env`.

**CentralOps com certificado de CA interna.** Copie o certificado da CA para o servidor e acrescente ao `enroll`:

```bash
--ca-file /etc/centralops-agent/ca.pem
```

**Há um proxy seu na frente do CentralOps?** Ele precisa aceitar 16 MiB em `/api/ingest/`. Ver [Tamanho do lote](./push-ingestion.md#tamanho-do-lote).

## O que pode se perder

| Situação | Perda |
|---|---|
| CentralOps fora do ar ou internet caída | Nenhuma, até a fila encher |
| Fila cheia | Em TCP, nenhuma: o equipamento espera. Em UDP, o que passar do limite |
| Servidor desligado de repente | Cerca de 1 segundo de eventos |
| Agente reiniciando | Em UDP, o que chegar nesse intervalo |

Depois de uma queda, o mesmo lote pode ser enviado de novo. O CentralOps reconhece e descarta a repetição.

Na nossa bancada, com 1 CPU, o agente recebeu 10 mil eventos por segundo em UDP e perdeu 0,01%. Usou 10% da CPU e 60 MB de memória.

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| O serviço não sobe e fala em `Assertion failed` | Falta o registro. Rode o `enroll`. |
| `address already in use` | Outro programa usa a porta 514, quase sempre o `rsyslog`. Veja qual com `sudo ss -lunp 'sport = :514'`. Desligue a recepção dele ou mude a porta do agente. |
| `código inválido, vencido ou já usado` | Gere outro código na tela e repita o `enroll`. |
| O certificado não é de uma CA conhecida | Use `--ca-file`. Ver [Ajustar](#ajustar). |
| `este servidor já foi o agente ...` | O servidor ainda guarda a fila de outro agente. A mensagem traz os comandos para apagá-la. O que não foi enviado se perde. |
| O agente está **No ar**, mas o log não aparece | Veja **Origens sem cadastro**. Se o IP está lá, [cadastre a fonte](#passo-4-cadastrar-cada-equipamento). Se não está, o log não chega ao servidor: confira o firewall e o IP no equipamento. |
| `o CentralOps recusou este agente` | Ele foi revogado, ou o código foi usado em outro servidor. Gere outro e rode o `enroll`. Os eventos continuam guardados. |
| O log avisa que o buffer UDP é menor que o pedido | Confira `sysctl net.core.rmem_max`. O pacote ajusta para 8 MiB. Em contêiner, ajuste no servidor que o hospeda. |

## Conferir o pacote

Cada versão traz um `SHA256SUMS` assinado. Com o [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) instalado, baixe também `SHA256SUMS` e `SHA256SUMS.sigstore.json` e rode:

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json \
  --certificate-identity-regexp '^https://github.com/SEGARK-oficial/centralops-agent/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
sha256sum --check --ignore-missing SHA256SUMS
```

O código é aberto: [SEGARK-oficial/centralops-agent](https://github.com/SEGARK-oficial/centralops-agent).

## Pela API

Só administradores. Ver [Autenticação](../api/authentication.md).

| Rota | O que faz |
|---|---|
| `GET /api/agents` | Lista os agentes |
| `POST /api/agents` | Cadastra e devolve o código de registro |
| `GET`, `PATCH`, `DELETE /api/agents/{id}` | Vê, altera e exclui |
| `POST /api/agents/{id}/enroll-code` | Gera um código novo |
| `POST /api/agents/{id}/revoke` | Revoga |

## Próximos passos

- [Receptor syslog](./syslog-receiver.md): classificação por conteúdo, fuso e teste de uma linha.
- [Fortinet FortiGate](./fortinet-fortigate.md): o passo a passo do equipamento.
- [Rotas](../outputs/routing.md): escolha para onde os eventos vão.
