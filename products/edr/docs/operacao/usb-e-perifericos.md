---
title: USB e periféricos
description: Como ver os pendrives, celulares e outros periféricos usados nos hosts do SEGARK EDR e liberar, deixar em somente leitura ou bloquear um dispositivo a partir do que foi visto.
---

# USB e periféricos

O controle de dispositivos decide o que acontece quando alguém conecta um pendrive, um disco USB, um celular, uma impressora, um adaptador Bluetooth ou de rede ao host: **liberar**, **somente leitura** ou **bloquear**.

Há dois lugares no console:

| Onde | Para quê |
|---|---|
| **Proteção › USB e periféricos** | Ver o que os hosts viram e decidir o acesso de um dispositivo. É por aqui que se começa. |
| **Políticas › Estações de trabalho** ou **Servidores**, aba **USB e periféricos** | As regras: o acesso padrão por categoria, o modo (desligado, auditoria ou imposição) e a lista de exceções. |

A página **USB e periféricos** exige o papel **Analista**; mudar o acesso de um dispositivo exige **Administrador**.

## Ver o que foi conectado

A aba **Dispositivos vistos** lista cada dispositivo dos últimos 7 ou 30 dias: o nome, a categoria, o VID e o PID (e o número de série, quando o aparelho tem), em quantos hosts apareceu, o último resultado, o último host e o usuário logado no Windows.

Os totais no topo filtram a lista. Cada número abre exatamente os dispositivos que ele conta:

| Total | Significa |
|---|---|
| **Bloqueados** | O agente bloqueou ao menos uma vez no período. |
| **Pediram liberação** | Alguém clicou em **Solicitar liberação** no aviso de bloqueio do Windows. |
| **Não impostos** | A política mandava bloquear (ou somente leitura) e o agente **não conseguiu**. O motivo aparece no evento (por exemplo, "é o disco do sistema" ou "a imposição falhou"). O dispositivo continuou utilizável: vale olhar. |
| **Somente leitura** | O agente montou o dispositivo sem gravação. |
| **Seriam bloqueados** | Política em **auditoria**: seria bloqueado se estivesse em imposição. |
| **Liberados** | Conectado e liberado (pelo padrão da categoria ou por uma exceção). |

A aba **Eventos** mostra cada evento, do mais recente ao mais antigo. **Eventos**, na linha de um dispositivo, abre só os dele. Um evento **Conectado** no Windows é só a chegada do aparelho; a decisão vem no evento seguinte.

Em um host, o mesmo aparece no dispositivo, aba **Proteção › Controles do host**, seção **USB e periféricos**.

:::info[Captura de tela]
`static/img/edr/usb/dispositivos-vistos.png`: a página USB e periféricos com os totais e a lista de dispositivos vistos.
:::

## Liberar, deixar em somente leitura ou bloquear um dispositivo

1. Em **Proteção › USB e periféricos**, na linha do dispositivo, clique em **Definir acesso**.
2. Escolha o **acesso**. **Somente leitura** só existe para o que guarda arquivos (pendrive, disco, cartão, mídia óptica, celular).
3. Escolha para o que vale:
   - **Só esta unidade**: pelo número de série, só aquele aparelho;
   - **Todo o modelo**: qualquer unidade daquele fabricante e modelo (VID e PID).
4. Se quiser, defina um **prazo** (1, 7 ou 30 dias) e o **nome** que vai aparecer na política.
5. Confira a **política**. A que vale no host onde o dispositivo apareceu já vem escolhida, e a tela mostra em quantos dispositivos ela é aplicada.
6. Clique em **Publicar na política**.

O console grava a exceção como uma **nova versão** da política e a publica, com o registro na auditoria. Se a empresa exige o segundo administrador, a versão espera a aprovação dele. Se já existe uma exceção para o mesmo aparelho, o console a atualiza em vez de criar outra.

:::note[Rascunho pendente]
Se a política tem uma versão em rascunho ou aguardando aprovação, o console não publica a exceção: ela iria junto. Publique ou descarte essa versão no **Histórico de versões** da política e tente de novo.
:::

:::info[Captura de tela]
`static/img/edr/usb/definir-acesso.png`: o diálogo Definir acesso com o acesso, o alcance (unidade ou modelo), o prazo e a política.
:::

## Exceções na política

Na política, aba **Configurações**, seção **Controle de dispositivos**, a lista **Exceções por dispositivo** mostra cada exceção com o nome, a identificação (VID, PID e série, endereço Bluetooth ou ID de instância), o acesso, as categorias e o prazo. **Editar** e **Adicionar exceção** abrem um formulário para quem precisa de algo que não veio de um dispositivo visto, como um padrão de número de série (`4C53*`). Vale a exceção mais específica; no empate, a mais branda.

## Versões do agente

| Agente | O que aplica |
|---|---|
| Windows 3.3.0-dev.819 ou mais novo | Tudo: categorias novas (impressoras, scanners e webcams, Bluetooth de arquivos, outros USB), exceções por padrão de série, classe USB, endereço Bluetooth e prazo, e o aviso ao usuário por idioma. |
| Windows anterior e Linux | O controle por categoria de armazenamento, mídia óptica, celulares, Bluetooth e rede sem fio, e as exceções por VID, PID, série e ID de instância. |

Quando a política usa um item que parte dos hosts não aplica, o editor avisa, e a revisão antes de publicar mostra quantos hosts ficam sem ele. Nesses hosts o dispositivo cai no padrão da categoria, que pode ser **mais restritivo**.
