---
title: Machine learning
sidebar_position: 4
description: Os modelos de machine learning ELF e PE do SEGARK EDR para executáveis Linux e Windows, os modos desligado, relatório, alerta e bloqueio, e o que vale nesta versão.
---

# Machine learning

:::caution[Laboratório]
Desde a versão 1.2.0 o modelo de **ELF vem ligado** na política de proteção contra ameaças: em **bloqueio** quando a política tem o aceite de prevenção, em **alerta** sem ele. Nesta fase o modelo publicado ainda não tem faixa de bloqueio medida e, na prática, **só alerta**: não bloqueia nem põe arquivo em quarentena. O modelo de **PE** continua desligado.
:::

O SEGARK EDR tem dois modelos de machine learning que dão a cada executável uma pontuação de risco. Eles complementam as assinaturas e as regras comportamentais: pegam variações de malware que ainda não têm assinatura.

| Modelo | Avalia | Onde roda |
|---|---|---|
| ELF | Executáveis Linux | Agente Linux, na varredura em tempo real e nas varreduras |
| PE | Executáveis Windows | Agente Windows (pré-release) |

- A análise roda no próprio host, sem enviar o arquivo.
- Do host saem só atributos numéricos do arquivo, e só se o [compartilhamento de inteligência](https://www.segark.com/pt-br/privacy#inteligencia) estiver ligado.
- Os modelos são atualizados como conteúdo assinado, junto com as regras. Publicar um modelo novo não liga nada.
- Um alerta de ML aparece em **Detecções** com a origem **Aprendizado de máquina**. Filtre por essa origem na triagem.

## Os modos

| Modo | O que acontece |
|---|---|
| **Desligado** | Nada é calculado. Padrão do PE. |
| **Relatório** | O modelo pontua e registra, sem gerar alerta. Use para medir o ruído no seu ambiente. |
| **Alerta** | O arquivo acima do limiar vira uma detecção só de alerta: o acesso é liberado, nada é encerrado nem posto em quarentena. |
| **Bloqueio** (só ELF) | Padrão do ELF com o aceite de prevenção. Nega a execução de um ELF na faixa de bloqueio do modelo, quando o modelo assinado declara essa faixa como medida. O modelo desta fase não declara, então o efeito é o mesmo do modo alerta. |

Se outra camada (assinatura, base de hash, lista de bloqueio, reputação) decidir bloquear o mesmo arquivo, o bloqueio dela segue como sempre.

Avance de um modo para o outro só depois de revisar os resultados do anterior.

## O que liga cada modelo nesta versão

| | ELF (Linux) | PE (Windows) |
|---|---|---|
| Quem define o modo | A política assinada do dispositivo | Uma chave do registro, no próprio host |
| Pelo console | Na política de proteção contra ameaças. A política efetiva do dispositivo mostra o modo que o agente recebe | Ainda não: o console não gerencia a chave |
| Bloqueio | Só com o aceite de prevenção; nesta fase o modelo ainda não bloqueia | Não existe |

### Ligar o modelo de PE num host Windows de avaliação

Num prompt elevado (Administrador), escolha o modo:

```bat
:: 1 = relatório (só registra no log do agente)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 1 /f /reg:64

:: 2 = alerta (detecção só de alerta no console)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 2 /f /reg:64

:: 0 = desligado (o padrão)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 0 /f /reg:64
```

O agente relê a chave a cada 30 segundos, sem reiniciar. Qualquer valor diferente de `1` ou `2` vale como desligado.

No modo alerta, cada arquivo gera no máximo um alerta por modelo a cada 24 horas. Para calar um falso positivo, inclua o SHA-256 do arquivo em **Arquivos permitidos (SHA-256)** na política, ou o caminho em **Exclusões da varredura sob demanda (Windows)**.
