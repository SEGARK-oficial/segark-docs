---
title: Anti-ransomware
sidebar_position: 3
description: Como o anti-ransomware do SEGARK EDR detecta e contém ransomware com arquivos-isca e restauração, os modos, as exclusões e o que fazer depois de um alerta.
---

# Anti-ransomware

O anti-ransomware reconhece um programa, ou um cliente de compartilhamento de rede (SMB/Samba), cifrando ou destruindo arquivos em sequência. Ele usa o padrão de alteração dos arquivos e **arquivos-isca** espalhados em pastas que um ransomware costuma varrer.

## Modos

| Modo | O que acontece |
|---|---|
| **Desligado** | Nada. |
| **Auditoria** | Gera o alerta, sem interromper. Use em grupos piloto ou para programas legítimos que reescrevem muitos arquivos, até criar a exclusão. |
| **Bloqueio** (padrão) | Contém o ataque e, com a restauração ligada, desfaz as alterações a partir das cópias guardadas antes de cada mudança. |

No Linux, a restauração cobre **só dados de usuário**: nunca caminhos do sistema e nunca arquivos escritos por gerenciador de pacotes. Agentes antigos recebem o modo auditoria, sem restauração, até serem atualizados.

## Depois de um alerta

O alerta tem severidade alta e técnica MITRE ATT&CK T1486. No alerta, quem tem o papel Respondedor pode:

- **Refazer rollback**, para restaurar de novo se algum arquivo não voltou;
- **Liberar** o programa, quando era legítimo (e então criar a exclusão na política).

Essas ações estão disponíveis para hosts Linux.

## Estados do alerta

O alerta só diz **contido** quando o sensor confirma que encerrou o processo do ataque e nada mais aconteceu depois. Pedir a contenção não basta. O estado aparece no topo do alerta, com o motivo:

| Estado | Quando | Severidade |
|---|---|---|
| **Detectado: bloqueio pedido, contenção não confirmada** | O agente pediu a contenção e a confirmação ainda não chegou | Alta |
| **Contenção falhou** | Nenhum processo do ataque foi encerrado, ou o ataque continuou depois do encerramento | Crítica |
| **Contenção parcial** | Parte dos processos foi encerrada, mas algum seguiu ativo | Crítica |
| **Contido** | O ataque foi encerrado e nada mais aconteceu depois | Alta |
| **Contido e revertido** | Contido, e o rollback restaurou tudo | Alta |
| **Contido, revertido parcialmente** | Contido, e o rollback restaurou só uma parte | Alta |
| **Contido, com dano irreversível** | Contido, mas há arquivos perdidos sem cópia | Crítica |

A severidade só sobe sozinha, nunca desce. Quando o alerta está num caso, a mudança de estado aparece na linha do tempo do caso.

Se o sensor cair ou reiniciar enquanto um ransomware ou uma adulteração do agente está em aberto, sai na hora um alerta crítico de **sensor fora durante incidente**, no mesmo caso. Nessa situação, isole o host e verifique-o pelo Live Response.

## Exclusões

Programas de backup e de compactação podem parecer ransomware. Exclua pelo caminho ou pela impressão digital (SHA-256) do executável na política. Incluir exclusão exige aprovação de um segundo administrador.

![Alerta de ransomware com as ações Refazer rollback e Liberar](/img/edr/anti-ransomware/alerta.png)
