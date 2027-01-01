---
sidebar_position: 9
title: Fortinet FortiGate
description: Envie os logs do FortiGate ao CentralOps por syslog, direto ou com um coletor Vector na sua rede, com o fuso certo e os campos já normalizados.
---

# Fortinet FortiGate

O FortiGate envia os logs por syslog. Há três caminhos até o CentralOps, e todos geram o mesmo evento no final.

| | Direto | Com o agente | Com Vector |
|---|---|---|---|
| Como funciona | O FortiGate envia para o [receptor syslog](./syslog-receiver.md) | O FortiGate envia para o [agente de coleta](./collection-agent.md) na rede do cliente, e ele repassa por HTTPS | O FortiGate envia para um Vector na sua rede, e ele repassa por HTTPS |
| O que instalar | Nada | Um pacote `.deb` ou `.rpm` | Um container com Vector |
| Se o link com o CentralOps cair | Em UDP, o evento se perde | O agente guarda em disco e reenvia | O Vector guarda em disco e reenvia |
| Escolha quando | O FortiGate alcança o CentralOps pela rede interna ou VPN | O caminho passa pela internet ou o link é instável | Você já usa o Vector |

## Antes de começar

- Acesso de administrador no FortiGate e no CentralOps.
- FortiGate com a hora sincronizada por NTP.
- **Direto:** porta 514 (UDP ou TCP) liberada do FortiGate até o CentralOps.
- **Com o agente:** o [agente instalado](./collection-agent.md) e a porta 514 liberada do FortiGate até ele.
- **Com Vector:** uma máquina com Docker, porta UDP 5514 liberada do FortiGate até ela e saída HTTPS (443) dela até o CentralOps.

## Passo 1: Criar a integração

1. Em **Coleta -> Integrações**, adicione uma integração.
2. Escolha **Fortinet FortiGate**.
3. Dê um nome, por exemplo "FortiGate - Matriz", e escolha a organização.
4. Salve. Não há credencial para preencher.

## Passo 2, direto: Cadastrar a fonte

Na página da integração, abra **Fontes syslog** e cadastre:

| Campo | O que informar |
|---|---|
| Nome | Um nome para reconhecer o aparelho |
| CIDR de origem | O IP com que o FortiGate chega ao CentralOps, por exemplo `10.0.5.1/32` |
| Transporte | UDP ou TCP, igual ao que você vai configurar no FortiGate |
| Stream padrão | `traffic` |
| Fuso do equipamento | O fuso do FortiGate, por exemplo `America/Sao_Paulo` |

Depois aponte o FortiGate para o CentralOps:

```
config log syslogd setting
  set status enable
  set server "<IP_DO_CENTRALOPS>"
  set port 514
  set mode udp
  set format default
end
```

Para enviar por TCP, troque `udp` por `reliable`. Se o receptor usa outra porta no servidor, troque também o `514`.

Vá para o [Passo 3](#passo-3-conferir).

## Passo 2, com o agente: Cadastrar a fonte

1. Siga o [Agente de coleta](./collection-agent.md) até ele aparecer **No ar**.
2. Na página da integração, em **Fontes syslog**, cadastre a fonte como no caminho direto e, em **Por onde chega**, escolha o agente. O CIDR é o IP do FortiGate na rede do cliente.
3. Aponte o FortiGate com os mesmos comandos do caminho direto, trocando o servidor pelo IP do agente.

Vá para o [Passo 3](#passo-3-conferir).

## Passo 2, com Vector: Subir o coletor

1. Na página da integração, em **Ingestão push**, clique em **Emitir token**. O token aparece uma vez só: copie na hora.
2. Na máquina do Vector, com uma cópia do repositório do CentralOps, crie o `.env` e suba o container:

```bash
cd compose/edge
cat > .env <<'EOF'
CENTRALOPS_INGEST_URL=https://centralops.example.com/api/ingest/traffic
CENTRALOPS_INGEST_TOKEN=<token do passo anterior>
EOF
docker compose -f docker-compose.edge.yml up -d
docker compose -f docker-compose.edge.yml logs -f
```

3. Aponte o FortiGate para o Vector:

```
config log syslogd setting
  set status enable
  set server "<IP_DO_VECTOR>"
  set port 5514
  set mode udp
  set format default
end
```

:::note[Mantenha `format default`]
O CentralOps lê os pares `chave=valor` desse formato. Em CEF, os campos de rede chegam vazios.
:::

## Passo 3: Conferir

1. Gere tráfego no FortiGate, por exemplo abrindo um site a partir da rede dele.
2. Em **Configurações -> Captura ao vivo**, inicie uma captura filtrando por Fortinet.
3. Veja se o evento aparece com IPs, portas e a hora certa.

No caminho direto, **Testar uma linha** (no painel **Fontes syslog**) mostra como o CentralOps lê uma linha antes de você mexer no FortiGate.

## O que chega

Cada log vira um evento OCSF **Network Activity (4001)**. Portas, protocolo e bytes saem como número.

| Campo do FortiGate | O que é | Campo normalizado |
|---|---|---|
| `srcip` | IP de origem | `normalized.src_endpoint.ip` |
| `srcport` | Porta de origem | `normalized.src_endpoint.port` |
| `srcintf` | Interface de entrada | `normalized.src_endpoint.interface_name` |
| `dstip` | IP de destino | `normalized.dst_endpoint.ip` |
| `dstport` | Porta de destino | `normalized.dst_endpoint.port` |
| `dstintf` | Interface de saída | `normalized.dst_endpoint.interface_name` |
| `action` | Ação do firewall (`accept`, `deny`) | `normalized.action` |
| `proto` | Número do protocolo | `normalized.connection_info.protocol_num` |
| `sentbyte` | Bytes enviados | `normalized.traffic.bytes_out` |
| `rcvdbyte` | Bytes recebidos | `normalized.traffic.bytes_in` |
| `app` | Aplicação. Sem ela, usa `service` | `normalized.app_name` |
| `user` | Usuário, se autenticado | `normalized.actor.user.name` |
| `subtype` | Tipo do log | `normalized.metadata.event_code` |
| `logid` | Código do log | `normalized.metadata.log_name` |

### De onde vem a hora do evento

O CentralOps usa o primeiro que encontrar:

1. `eventtime`, que as versões atuais do FortiOS enviam.
2. `date` e `time`, com o fuso do campo `tz`. Se não houver `tz`, vale o fuso cadastrado na fonte.
3. A hora do cabeçalho syslog.
4. A hora em que o CentralOps recebeu o evento.

:::note[Você já editou o mapping do FortiGate?]
Quem usa o mapping de fábrica recebe esta versão sozinho ao atualizar para a 2.31.0. Um mapping editado não é alterado: compare com o de fábrica e traga o que faltar.
:::

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| Nada chega pelo caminho direto | Veja o log do receptor (`docker compose logs syslog-receiver`). Ele mostra o IP recusado quando a fonte não está cadastrada. Compare com o CIDR: um NAT no caminho troca o IP. |
| Nada chega pelo agente | Abra o agente na tela e veja **Origens sem cadastro**. Ver a [solução de problemas](./collection-agent.md#solução-de-problemas) dele. |
| Nada chega ao Vector | Confira o IP no FortiGate e se a UDP 5514 está liberada. `tcpdump -ni any udp port 5514` na máquina do Vector mostra se o pacote chega. |
| O Vector mostra erro 401 | Token errado, revogado ou trocado. Emita outro, atualize o `.env` e rode `up -d` de novo. |
| IP, porta e ação vazios | O FortiGate está em outro formato, como CEF. Volte para `set format default`. |
| Hora errada por algumas horas | Cadastre o **Fuso do equipamento** na fonte e confira o NTP do FortiGate. |
| Eventos na quarentena | Abra **Normaliza -> Quarentena** e veja o motivo no evento. |

## Próximos passos

- [Rotas](../outputs/routing.md): escolha para onde os eventos vão.
- [Receptor syslog](./syslog-receiver.md): TLS, limites e fila em disco.
- [Quarentena](../operations/quarantine.md): o que fazer com eventos que não normalizam.
