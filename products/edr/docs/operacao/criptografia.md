---
title: Criptografia de disco
description: Como acompanhar o BitLocker e o LUKS dos hosts no SEGARK EDR, achar quem está desprotegido ou sem senha guardada e encontrar a senha de recuperação pela ID da chave.
---

# Criptografia de disco

O SEGARK EDR liga e acompanha o **BitLocker** nos hosts Windows e verifica a criptografia **LUKS** nos hosts Linux. A senha de recuperação do BitLocker fica guardada, cifrada, na plataforma, antes de o agente cifrar o volume.

Há dois lugares no console:

| Onde | Para quê |
|---|---|
| **Proteção › Criptografia** | Ver a frota: quem está protegido, cifrando, desprotegido ou sem senha guardada. E encontrar uma senha de recuperação. |
| **Políticas › Estações de trabalho** ou **Servidores**, aba **Criptografia** | As regras: o modo (desligado, auditoria ou imposição), o que exigir cifrado, o protetor (só TPM ou TPM e PIN), o algoritmo e a troca da senha. |

## Ver a frota

Em **Proteção › Criptografia**, aba **Dispositivos**, os totais mostram o estado de cada host ativo. Cada número abre a lista do que ele conta. Os filtros **Tipo** (estações ou servidores), **Sistema** e a busca por host mudam os totais e a lista juntos.

| Estado | Significa |
|---|---|
| **Desprotegido** | O agente relatou o volume sem proteção, ou fora do que a política exige. |
| **Pedem atenção** | Há algo a resolver, em qualquer estado: senha de recuperação **não guardada** na plataforma, política recusada pelo agente, erro do BitLocker, reinício pendente ou estado desatualizado (serviço do agente parado). |
| **Cifrando** | A conversão está em andamento; a lista mostra a porcentagem por volume. |
| **Protegido** | Volumes cifrados e protegidos. |
| **Sem relato** | O agente ainda não relatou a criptografia: sem política de criptografia atribuída ou agente sem o recurso. |
| **Não suportado** | O agente relatou que o host não oferece a criptografia (por exemplo, um Windows sem o BitLocker). |

Clique no nome de um host para abrir o dispositivo na aba **Proteção › Controles do host**, com os volumes, o TPM, quem gere o BitLocker e as senhas guardadas.

:::info[Captura de tela]
`static/img/edr/criptografia/frota.png`: a página Criptografia com os totais e a lista de dispositivos.
:::

## Encontrar a senha de recuperação

Quem está na tela de recuperação do BitLocker vê a **ID da chave**: 8 caracteres. Nem sempre se sabe qual é o computador.

1. Abra **Proteção › Criptografia**, aba **Senhas de recuperação**.
2. Digite a ID da chave e clique em **Buscar**. A busca vale para todos os dispositivos, inclusive os excluídos dentro do prazo de retenção.
3. Clique em **Revelar** na linha da senha. Informe o motivo e o código do seu autenticador (MFA).

A busca exige o papel **Respondedor**; revelar exige **Administrador** com MFA. Com **Trocar a senha de recuperação depois de revelada** ligado na política (o padrão), o agente troca a senha logo depois, e a que foi revelada deixa de valer.

Toda revelação fica na auditoria. O link **Ver quem revelou senhas de recuperação** abre a **Auditoria** já filtrada.

:::info[Captura de tela]
`static/img/edr/criptografia/senha-recuperacao.png`: a busca pela ID da chave com o resultado e o botão Revelar.
:::

## Versões do agente

O BitLocker é ligado e acompanhado pelo agente Windows. Duas opções da política exigem o agente Windows **3.3.0-dev.817 ou mais novo**: **Pedir o PIN de inicialização ao usuário** e **Guardar em auditoria as senhas que já existem**. O editor da política marca cada uma. No Linux o agente relata se os volumes estão cifrados com LUKS, mas não cifra o disco.
