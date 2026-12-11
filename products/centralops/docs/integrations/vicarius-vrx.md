---
sidebar_position: 12
title: Vicarius vRx (vulnerabilidades e patch)
description: Traga do Vicarius vRx as CVEs detectadas e mitigadas, o resultado de cada patch e o inventário de ativos, já em OCSF, usando só uma chave de API.
---

# Vicarius vRx (vulnerabilidades e patch)

Conecte o **Vicarius vRx** ao CentralOps para que o SOC veja, no mesmo lugar dos alertas, **quais vulnerabilidades existem em cada máquina**, **quais foram corrigidas** e **quais patches falharam**. A configuração leva poucos minutos: você cria uma chave de API no vRx e cola no CentralOps.

A integração é **só de leitura**: o CentralOps lê dados do vRx e nunca dispara tarefas, patches ou scripts.

## Quando usar

- **Priorizar o que importa.** Uma CVE crítica no mesmo servidor em que o EDR acusou atividade suspeita é mais urgente do que a mesma CVE num computador parado.
- **Provar que a correção aconteceu.** A CVE "mitigada" chega como um achado fechado, com data. Serve para auditoria e para o relatório do mês.
- **Ver patch falhando.** Um patch que falha em vários ativos deixa essas máquinas expostas. O evento chega com a mensagem de erro do vRx.
- **Ter o inventário à mão.** Nome, sistema operacional, tipo e score de risco de cada ativo, atualizados duas vezes por dia.

## O que é coletado

A integração tem três fluxos, coletados automaticamente:

| Fluxo | O que traz | Como chega no CentralOps (OCSF 1.8) | Frequência |
|---|---|---|---|
| **Eventos** (`events`) | CVE detectada e CVE mitigada, com o código da CVE, a nota CVSS, a sensibilidade, o produto afetado e o ativo | **Vulnerability Finding**: detectada = achado novo; mitigada = achado fechado | a cada 5 minutos |
| | Abuso de memória de processo (monitorado ou bloqueado) | **Detection Finding** | a cada 5 minutos |
| | Ativo novo, ativo removido, app novo, sistema novo | **Base Event** (informativo) | a cada 5 minutos |
| **Atividade** (`activity`) | Resultado de cada tarefa em cada ativo: patch ou script com **sucesso**, **falha** ou **aviso** (por exemplo, aguardando reinício), com a mensagem do vRx | **Scheduled Job Activity** | a cada 10 minutos |
| **Inventário** (`assets`) | Um retrato de todos os ativos: nome, sistema operacional, tipo (servidor ou estação), status e score de risco | **Device Inventory Info** | um retrato a cada 12 horas |

A severidade de cada evento segue o que o vRx informa:

| No vRx | Severidade no CentralOps |
|---|---|
| CVE com sensibilidade Critical / High / Medium / Low | Critical / High / Medium / Low |
| Abuso de memória de processo | High |
| Patch ou tarefa com falha | Medium |
| Tarefa com aviso (Notice) | Low |
| Tarefa com sucesso, inventário e ativo/app novo | Informational |

## Antes de começar

Você vai precisar de:

- **Um usuário com perfil Owner no vRx.** Só o Owner consegue criar chaves de API.
- **O endereço do seu dashboard do vRx**, no formato `https://<nome>.vicarius.cloud`. É o endereço que aparece no navegador quando você entra no vRx. Exemplo: `https://acme.vicarius.cloud`.
- **Acesso de administrador no CentralOps**, para criar a integração.
- **Saída HTTPS (porta 443)** dos servidores do CentralOps para `*.vicarius.cloud`.

## Passo 1: Criar a chave de API no vRx

1. Entre no vRx com o usuário **Owner**.
2. Abra **Settings** (Configurações) e selecione **Integrations**.
3. Na lista de integrações disponíveis, escolha **API** e clique em **Create Integration**.
4. Dê um nome que deixe claro para que serve a chave, por exemplo `segark-pipeline`.
5. Copie a chave exibida e guarde-a num lugar seguro (um cofre de senhas, por exemplo). Você vai colar essa chave no Passo 2.

:::tip[Sobre a chave]
A chave **não expira**: ela vale até alguém revogá-la em **Settings → Installed Integrations → API**. O vRx aceita até 100 chaves ativas por organização. Use uma chave só para o CentralOps: assim, se precisar revogar, você não derruba outros scripts.
:::

## Passo 2: Criar a integração no CentralOps

1. No menu lateral, vá em **Coleta -> Integrações** e clique em **Criar integração**.
2. Escolha **Vicarius vRx** (categoria *Vulnerabilidades / Patch*).
3. Preencha os campos:

   | Campo | O que informar |
   |---|---|
   | URL do dashboard | O endereço do seu vRx, por exemplo `https://acme.vicarius.cloud`. Também pode digitar **só o nome** (`acme`) que o CentralOps completa. Se colar o endereço com algum caminho no fim, ele é ignorado. |
   | Chave de API | A chave copiada no Passo 1. Fica guardada criptografada e nunca é exibida de novo. |
   | Verificar SSL | Deixe **ligado**. |

## Passo 3: Testar a conexão

Clique em **Testar conexão**. O CentralOps faz uma consulta pequena em cada fluxo (inventário, eventos e atividade) e mostra o resultado numa linha só. Exemplo de teste bem-sucedido:

```
Conexão OK — autenticação pelo header vicarius-token; ativos: ok;
eventos: ok, mais recente em 2026-12-01T08:00:00Z; atividade: ok, vazio
```

Como ler:

- **autenticação pelo header…** mostra como o vRx aceitou a chave. Os dois formatos (`vicarius-token` e `Authorization: Bearer`) funcionam; o CentralOps descobre sozinho qual o seu vRx usa.
- **eventos: ok, mais recente em…** traz a data do evento mais novo que existe no vRx. Serve para confirmar que você está no dashboard certo.
- **vazio** quer dizer que o acesso funcionou, mas ainda não há registros daquele tipo. Isso é normal, por exemplo, numa organização que ainda não rodou nenhuma tarefa de patch.

Se aparecer **Nem todo fluxo está acessível**, a mensagem diz qual fluxo falhou. Veja [Solução de problemas](#solução-de-problemas).

## Passo 4: Salvar

Clique em **Salvar**. Pronto: os três fluxos (**events**, **activity** e **assets**) começam a ser coletados sozinhos no próximo ciclo, em até 5 minutos.

Na **primeira coleta**, o CentralOps traz os eventos e a atividade das **últimas 24 horas**, e já tira o primeiro retrato do inventário. Daí em diante, ele traz só o que é novo.

## Passo 5: Conferir se os dados chegaram

- **Coleta -> Integrações**: o indicador da integração fica verde depois do primeiro ciclo.
- **Visão geral -> Saúde do pipeline**: mostra o volume e o atraso de cada fluxo.
- [Captura ao vivo](../operations/live-capture.md): grava uma amostra e mostra cada evento do vRx como chegou e no que virou.
- **Normaliza → Drift**: se o vRx enviar algum campo que o CentralOps ainda não mapeia, ele aparece aqui.

## Como funciona (para quem quer saber mais)

- **Nada se perde nem se repete.** O CentralOps lê os eventos em ordem, a partir do último que já leu, e guarda essa posição. Se a coleta parar por um tempo, ela continua de onde parou.
- **Atraso proposital de cerca de 5 minutos.** Os eventos dos últimos 5 minutos ficam para o ciclo seguinte. Assim, um evento que o vRx ainda está gravando não é pulado.
- **Volume alto.** Cada ciclo lê até 10.000 registros por fluxo. Se houver mais, o resto vem no ciclo seguinte, e a **Saúde do pipeline** mostra o fluxo como em *backlog* até zerar.
- **Histórico.** Para trazer um período anterior às últimas 24 horas, use o [backfill](../pipelines/backfill.md). No inventário, o backfill tira um retrato completo na hora.
- **Inventário.** O inventário inteiro é relido a cada 12 horas. Cada ativo chega uma vez por retrato, e assim o destino sempre tem a foto mais recente.

## Limites do vRx

| Limite | Valor |
|---|---|
| Consultas à API | 60 por minuto **por organização**, somando tudo o que usa a API do vRx (outras integrações e scripts). O CentralOps usa no máximo 50 por minuto, divididas entre os três fluxos. |
| Quando o limite estoura | O vRx pede para esperar alguns segundos. O CentralOps espera e continua; se a espera for longa, retoma no ciclo seguinte sem perder nada. |
| IP dos ativos | A consulta de inventário do vRx **não traz o IP** dos ativos (limitação da própria API da Vicarius). Os ativos chegam com nome, sistema e score. |

## Solução de problemas

| Mensagem | O que significa | O que fazer |
|---|---|---|
| `chave de API recusada (HTTP 401)` | A chave está errada, foi revogada ou foi copiada pela metade. | Crie uma chave nova (Passo 1) e cole de novo, inteira. |
| `acesso negado (HTTP 403)` | A chave existe, mas o vRx não liberou a consulta. | Confira se a chave foi criada por um usuário **Owner** e se é da mesma organização do dashboard informado. |
| `rota da API não encontrada` | O nome do dashboard está errado. | Copie o endereço exato da barra do navegador quando estiver logado no vRx. |
| `use https://` | O endereço foi informado com `http://`. | Use `https://`. A chave não pode trafegar sem criptografia. |
| `chave de API em formato inesperado` | O campo tem espaços ou só parte da chave. | Cole a chave inteira, sem espaços. |
| `Limite de consultas do vRx atingido` | Outras integrações ou scripts estão usando a cota de 60 consultas por minuto. | Teste de novo em um minuto. Se acontecer sempre, reduza o uso da API em outros scripts. |
| `o vRx respondeu FAILED` | O vRx recebeu a consulta, mas devolveu erro. | Teste de novo. Se persistir, abra um chamado no suporte da SEGARK com a mensagem completa. |
| `Falha de TLS ao falar com o vRx` | O certificado do endereço não foi aceito. | Confira se o endereço é o do dashboard (`*.vicarius.cloud`). Só desligue **Verificar SSL** se o seu vRx usa um certificado próprio. |
| `redirecionamento recusado` | O endereço informado redireciona para outro lugar. | Informe o endereço final do dashboard, o mesmo que aparece no navegador. |

## Segurança

- A chave fica **guardada criptografada**, como as demais credenciais do CentralOps, e **nunca aparece** em tela, log ou resultado do teste de conexão.
- A chave vai só no cabeçalho da requisição, nunca no endereço.
- O CentralOps fala só com o endereço do seu dashboard, por HTTPS, e não segue redirecionamentos.
- A integração **só lê**: nenhuma tarefa, patch ou configuração é alterada no vRx.

## Limitações conhecidas

- **Tipos de evento.** A Vicarius documenta publicamente só o tipo *CVE detectada*. O CentralOps reconhece os demais (mitigada, abuso de memória, ativo/app novo) pelo conteúdo do evento. Se algum evento chegar como Base Event quando você esperava um achado, fale com o suporte da SEGARK.
- **Sem IP no inventário**, como explicado em [Limites do vRx](#limites-do-vrx).
- **Uma organização do vRx por integração.** Para vários dashboards, crie uma integração para cada.

## Referências

- Documentação oficial da API do vRx: [customer-portal.vicarius.io/api-integration](https://customer-portal.vicarius.io/api-integration)
- [Visão geral de integrações](./overview.md)
