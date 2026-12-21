---
title: Histórico de atualizações · SEGARK EDR
sidebar_label: Histórico de atualizações
sidebar_position: 99
description: Novidades, correções e mudanças incompatíveis de cada versão da plataforma do SEGARK EDR, com a imagem do assinador e o link para as notas completas.
---

# Histórico de atualizações

O resumo de cada versão da plataforma fica aqui. A lista completa de mudanças está no [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) do repositório e em cada [release](https://github.com/SEGARK-oficial/segark-edr/releases).

Quando houver, cada entrada traz:

- **Novidades**
- **Correções**
- **Mudanças incompatíveis**, com o que fazer antes de atualizar

O roadmap fica na página [Versões](https://www.segark.com/pt-br/releases#edr) do site. Para instalar uma versão nova, siga [Atualizar a plataforma](operacao/atualizar-plataforma.md).

## 1.6.0 (2026-12-19)

Versão em que a atualização do agente deixa de encher a fila de alertas. Traz uma migração do banco, aplicada sozinha na subida, e muda o que uma integração SIEM recebe (veja abaixo).

- **Avisos do agente na atividade do dispositivo:** a janela de instalação aberta e fechada e a parada autorizada que a plataforma confirmou (por uma atualização publicada do agente ou por uma janela de manutenção assinada no console) saem da fila de alertas e vão para o cartão "Atividade do agente", na aba Linha do tempo do dispositivo. Uma atualização do agente deixa de gerar 7 alertas por host Linux. Continuam alertando como antes: parada não autorizada (crítica), parada autorizada só pelo host (média), parada no desligamento do host (baixa), sensor fora do ar, sensor silenciado, adulteração e qualquer aviso com assinatura inválida do dispositivo. Os avisos antigos ainda novos são resolvidos com o motivo; nada é apagado.
- **Integração SIEM:** o formato de `/api/integrations/v1/alerts` não muda, mas esses avisos deixam de chegar ali; os que estavam novos saem uma última vez como resolvidos. Para continuar recebendo, o coletor lê `/api/integrations/v1/device-activity`, com a mesma conta e o escopo `alerts:read`.
- **Criptografia de disco:** o console diz por que o volume do sistema de um Windows ficou sem cifrar pela trava da configuração de boot, e o host entra em atenção na saúde do dispositivo.
- **Agente recomendado `3.3.0-dev.995`:**
  - o alerta de binário do SSH alterado vigia os binários do OpenSSH pelo caminho em cada distribuição suportada (inclui `sshd-session` e `sshd-auth`) e pega a troca por `mv`; um socket com o mesmo nome, como o do SSSD, não alerta mais;
  - a regra de data adulterada (timestomp) olha só executáveis e bibliotecas do sistema: log comprimido pelo logrotate não alerta mais;
  - a leitura da configuração de boot do Windows funciona em todo host.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.6.0`. Testada com o agente `3.3.0-dev.995`; os agentes anteriores continuam funcionando.
- Notas completas: [release v1.6.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.6.0).

## 1.5.2 (2026-12-19)

Versão com menos alertas repetidos e menos falsos positivos, sem perder visibilidade de um ataque real. Traz duas migrações do banco, aplicadas sozinhas na subida.

- **Restaurar e permitir** na quarentena: devolve um falso positivo ao lugar e permite o SHA-256 dele no dispositivo, num grupo de dispositivos ou (só administradores) na organização inteira, com validade opcional, motivo e auditoria. A permissão vai na política assinada e aparece na página Reputação; o arquivo não volta para a quarentena. Vale para agentes Linux; no Windows continua só a restauração simples.
- **Alertas repetidos agrupados:** a mesma regra no mesmo dispositivo, vinda do mesmo processo pai em até 10 minutos, vira um alerta só, com a contagem, a primeira e a última ocorrência e os alvos. Uma ocorrência mais grave vira alerta próprio; alertas de sensor, malware, ransomware e resposta nunca são agrupados, e os eventos brutos continuam no data lake.
- **Atualização do agente sem alerta falso:** os alertas de serviço parado ou reiniciado (`OEDR-LNX-0108` e `OEDR-LNX-0114`) gerados pelo próprio instalador do agente, durante uma atualização que a plataforma registrou, chegam informativos e resolvidos, com o motivo. Qualquer outra origem continua alertando.
- **Exceções com condição:** uma exceção de detecção pode ser limitada pelo caminho do pai, de um ancestral e por um padrão da linha de comando (com `*`). Veja [Alertas](operacao/alertas.md).
- **Segurança:** dependências de build do console atualizadas (Vite e `semver`), checagem de SQL das consultas agendadas sem lentidão em entrada maliciosa e mensagem fixa ao recusar um pacote de release do agente.
- **Agente recomendado `3.3.0-dev.990`:**
  - as regras de famílias de webshell exigem a capacidade de um webshell (entrada do atacante e execução), nunca só o nome; uma lista de senhas ou dicionário com o nome de uma família não vai mais para a quarentena;
  - parar ou desligar serviços de log e de segurança (`rsyslog`, `journald`, `auditd`, `falco`, `osqueryd`, AppArmor e outros) é detectado pelo verbo do comando; dentro de uma atualização de pacotes, só desabilitar ou mascarar alerta;
  - regra nova: serviço de log ou de monitoração parado e não religado em 10 minutos (alta).
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.5.2`. Testada com o agente `3.3.0-dev.990`; os agentes anteriores continuam funcionando.
- Notas completas: [release v1.5.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.2).

## 1.5.1 (2026-12-18)

Versão de correções, sem migração e sem troca de agente: criptografia de disco no Windows Server e textos do console.

- **Windows Server sem o recurso BitLocker** (e Windows Home): a ausência do BitLocker deixa de ser erro e não põe mais o host em atenção. O cartão do dispositivo explica o que fazer: no Server, instalar o recurso `BitLocker` e reiniciar. Veja [Criptografia de disco](operacao/criptografia.md).
- **Alerta novo: BitLocker bloqueado pela configuração de boot.** Quando o agente Windows não ativa o BitLocker no volume do sistema porque a configuração de boot (BCD) acha o Windows por `locate`, ou porque não conseguiu lê-la, a plataforma gera um alerta médio de criptografia de disco com a correção (`bcdboot C:\Windows`; o agente ativa no ciclo seguinte). Aparece com os agentes Windows que enviam esse evento.
- **Componentes e coleta do Windows** em modo degradado agora diz como achar o componente afetado: rodar `sensor-health.exe` como administrador no host (em `%ProgramFiles%\sensor-spl`).
- A ajuda de **Atualizar agora** ficou mais curta e sem nomes internos.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.5.1`. Testada com o agente `3.3.0-dev.959`; não exige atualizar o agente.
- Notas completas: [release v1.5.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.1).

## 1.5.0 (2026-12-17)

Versão com o MITRE ATT&CK Enterprise v20.1 em toda a plataforma e o pacote de regras do motor comportamental entregue pelos anéis de conteúdo. **Atualize a plataforma antes dos agentes.**

- **ATT&CK v20.1:** as técnicas das detecções são normalizadas na entrada, então uma frota com agentes em versões diferentes conta uma técnica por ataque (por exemplo, `T1562.001` e `T1685` são a mesma "Disable or Modify Tools" no filtro, no painel e na exportação para o SIEM). Os alertas já guardados passam para a v20.1 na atualização; o id recebido continua guardado. O console mostra os nomes da v20.1, e um id antigo mostra o sucessor, com o recebido na dica.
- **Busca no data lake** por qualquer id de uma técnica encontra as duas gerações.
- **Regras do motor comportamental** chegam aos agentes Linux pelos anéis de conteúdo, só para anéis cujos hosts já leem o pacote com pesos medidos; o cartão **Atualização** do dispositivo diz qual pacote o anel oferece e por que um mais novo ficou retido. Veja [Detecção comportamental](operacao/deteccao-comportamental.md).
- **Desligar o host não é mais adulteração:** cada desligamento anunciado vira um alerta baixo, e o silêncio depois dele aparece como "Host desligado". Um desligamento anunciado que não aconteceu (o host volta sem ter reiniciado) vira alerta alto ("Parada com desligamento forjado").
- **Cadeias comportamentais** com passo de `fork` de processo não se perdem mais (a detecção ficava sem a cadeia).
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.5.0`. Testada com o agente `3.3.0-dev.959`, que traz a matriz v20.1 e corrige o travamento no desligamento com a proteção em tempo real (fanotify) ligada.
- Notas completas: [release v1.5.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.0).

## 1.4.0 (2026-12-13)

Versão com o bloqueio de rede por indicador (IOC) no Linux e no Windows.

- **Política "Bloqueio de rede":** endereços e domínios a bloquear, redes que nunca são bloqueadas e limites para os bloqueios pedidos pelas detecções. Desligada por padrão. Lista opcional para bloquear resolvedores DNS sobre HTTPS públicos. Veja [Políticas](operacao/politicas.md).
- **Ação "Bloquear IP" / "Desbloquear IP"** no dispositivo (papel de resposta, como o isolamento), oferecida quando o agente do host a suporta e a política está ligada. Veja [Resposta](operacao/resposta.md).
- **Respostas de rede das regras de detecção** (bloquear o IP remoto, isolar o host, isolar a rede de um processo no Linux), desligadas por padrão e com modo de auditoria antes da prevenção.
- **Página do dispositivo:** estado do bloqueio de rede, bloqueios recentes e aviso de saúde quando a política é recusada ou fica velha; alerta da plataforma quando o bloqueio entra em erro.
- **Correção:** datas dos controles do host (USB, firewall, criptografia) apareciam com ano perto de 58000.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.4.0`. Testada com o agente `3.3.0-dev.933`, o primeiro com o bloqueio de rede.
- Notas completas: [release v1.4.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.4.0).

## 1.3.1 (2026-12-11)

Versão de correções vindas do laboratório: coleta de logins por distribuição, avisos de saúde que não somem e um falso positivo de SSH. A maior parte está no agente; atualize os agentes Linux para o `3.3.0-dev.901`.

- **Logins na família RHEL** (Oracle Linux, RHEL, Rocky, Alma, Fedora): o agente passa a ler os logins pelo journal, porque o `/var/log/secure` só o root lê. Antes esses hosts não coletavam nenhum login SSH e mostravam **Fontes de log com falha**. Debian e Ubuntu com rsyslog continuam pelo `auth.log`; hosts só com journald, pelo journal. Exige o agente `3.3.0-dev.901`.
- **Fontes de log com falha** deixou de contar o histórico wtmpdb em hosts que não o têm (todo Ubuntu 24.04 e a família RHEL). No Debian 13 e no Ubuntu 25.04 ou mais novo, a instalação passa a permitir a leitura desse histórico.
- **Linhas de log descartadas** agora mostra só o que foi descartado desde o status anterior. Um pico no boot deixava o aviso aceso até o agente reiniciar.
- **Erro na política** some sozinho quando o agente volta a falar com a plataforma. Antes, um host que ligava antes da plataforma ficava com o aviso até a próxima mudança de política.
- **Caminho completo nas detecções de arquivo** em qualquer partição (`/run/sshd`, não `/sshd`): regras sobre `/run`, `/boot`, `/home` separado ou `/tmp` em memória passam a ver o caminho real.
- **Falso positivo de SSH:** a regra "Binário do cliente ou servidor SSH alterado" disparava com o diretório `/run/sshd`, que o systemd cria a cada conexão SSH no Ubuntu. Agora ignora diretórios (agente `3.3.0-dev.901`).
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.3.1`. Testada com o agente `3.3.0-dev.901`.
- Notas completas: [release v1.3.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.1).

## 1.3.0 (2026-12-10)

Versão com o console reorganizado em torno das tarefas do dia a dia: políticas por frota, USB e criptografia com área própria e a página do dispositivo mais enxuta.

- **Políticas de estações e de servidores separadas no menu** (**Políticas › Estações de trabalho** e **Servidores**). Dentro da política, Windows e Linux em abas, ajuda no **?** e só os selos que pedem atenção. Os endereços antigos continuam valendo. Veja [Políticas](operacao/politicas.md).
- **USB e periféricos:** os dispositivos que os hosts viram, os eventos e **Definir acesso** (liberar, somente leitura ou bloquear, por unidade ou modelo, com prazo) direto a partir do dispositivo visto. Veja [USB e periféricos](operacao/usb-e-perifericos.md).
- **Criptografia:** o estado do BitLocker e do LUKS na frota e a busca da senha de recuperação pela ID da chave em todos os dispositivos. Veja [Criptografia de disco](operacao/criptografia.md).
- **Página do dispositivo** com abas por tarefa: **Visão geral**, **Detecções**, **Atividade**, **Usuários**, **Proteção**, **Resposta**, **Diagnóstico** e **Administração**. A visão geral mostra a proteção do host (criptografia, USB e firewall).
- **Correções no inventário de USB:** no Windows, a chegada de um dispositivo não conta mais como liberação; um bloqueio que o agente não conseguiu aplicar aparece como **Não imposto**, com o motivo; o reenvio de eventos pelo agente Windows não duplica mais.
- Avisos de versão do agente na política dizem a versão exigida, sem nomes internos.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.3.0`. Testada com o agente `3.3.0-dev.870`; não exige atualizar o agente.
- Notas completas: [release v1.3.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.0).

## 1.2.0 (2026-12-09)

Versão com as correções de um teste de ransomware real (Gunra para Linux) no laboratório da SEGARK.

- **Contenção honesta no alerta de ransomware:** "contido" agora só aparece quando o sensor confirma que encerrou o processo do ataque. Antes, bastava o agente pedir a contenção. O alerta mostra o estado (detectado, contenção falhou, contenção parcial, contido, revertido, revertido parcialmente ou dano irreversível) e o motivo; contenção que falhou e dano irreversível ficam críticos. Veja [Anti-ransomware](operacao/anti-ransomware.md#estados-do-alerta).
- **Resposta ativa que não encerrou nada** aparece como "Resposta ativa falhou", com quantos processos já tinham saído.
- **Sensor fora durante um incidente:** se o sensor cair ou reiniciar com um ransomware ou uma adulteração do agente em aberto, sai na hora um alerta crítico, dentro do caso do incidente.
- **Machine learning de ELF ligado por padrão** na política de proteção contra ameaças: em bloqueio quando a política tem o aceite de prevenção, em alerta sem ele. As políticas base que estavam no padrão antigo ganham uma versão nova, auditada; políticas personalizadas não mudam. Nesta fase o modelo ainda não tem faixa de bloqueio medida e, na prática, só alerta. Veja [Machine learning](operacao/machine-learning.md).
- **Executável novo espera o veredito** (agente Linux a partir do `3.3.0-dev.870`): um ELF recém-criado, fora de pacote do sistema, só roda depois da análise local e da consulta de reputação, com até 1,5 s de espera na primeira execução. O modo estrito, que nega todo ELF novo desconhecido, é uma escolha explícita para servidores endurecidos.
- **Inteligência da SEGARK na prevenção:** com a opção ligada, os hashes de malware do feed da SEGARK entram na lista de bloqueio dos dispositivos, depois das entradas do próprio tenant; as permissões do tenant continuam valendo como exceção.
- **Mudança no agente que afeta a operação:** a partir do agente `3.3.0-dev.870`, com a autoproteção em bloqueio, os arquivos em `/etc/sensor-spl` e `/var/lib/sensor-spl` não podem mais ser editados à mão. Use o instalador do agente ou coloque a autoproteção em auditoria antes.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.2.0`. Testada com o agente `3.3.0-dev.870`.
- Notas completas: [release v1.2.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.2.0).

## 1.1.0 (2026-12-08)

- **Imagem modelo (Linux):** o agente sela a imagem com `prepare-image`, a imagem nunca se registra e cada cópia se registra no primeiro boot como um dispositivo novo. Veja [Imagem modelo](instalacao/imagem-modelo.md).
- **Políticas de controle:** controle de dispositivos (armazenamento removível, Bluetooth, impressoras e outras categorias, com exceções), firewall do sistema e criptografia de disco (BitLocker no Windows, postura do LUKS no Linux). Cada host informa o estado de cada controle, e bloqueios e adulterações viram alertas.
- **Senhas de recuperação do BitLocker** guardadas na plataforma, cifradas por tenant. Exige o segredo novo `OPENEDR_RECOVERY_KEK` (gerado por `openedr gen-secrets`); sem ele, a plataforma recusa guardar as senhas.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.1.0`. Testada com o agente `3.3.0-dev.823`.
- Notas completas: [release v1.1.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.1.0).

## 1.0.3 (2026-12-05)

- **Casos:** as detecções de um caso abrem ao lado dele (pela aba **Detecções** e pela linha do tempo), com anterior/próxima e Esc, sem sair do caso.
- **Menos alertas repetidos:** a mesma regra nos processos de uma cadeia (`bash` → `sudo` → `sh`) vira um alerta só, com as ocorrências. Uma detecção de outra sessão de login não entra mais num caso só por proximidade de tempo.
- **Correções:**
  - uma VM que volta a um snapshot, ou tem o disco restaurado de um backup, recupera o agente sozinha em até ~10 min, com um alerta baixo "Dispositivo voltou a um estado anterior";
  - uma aba do console aberta durante a atualização da plataforma não quebra mais o terminal do Live Response;
  - quatro buscas prontas do data lake voltaram a abrir.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.0.3`. Testada com o agente `3.3.0-dev.747`.
- Notas completas: [release v1.0.3](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.3).

## 1.0.2 (2026-12-05)

- **Casos automáticos:** uma detecção alta ou crítica abre um caso, e as detecções seguintes do mesmo ataque entram nele quando compartilham processo, sessão de login, executável, hash ou endereço público. Cada vínculo registra o motivo na linha do tempo. Para desligar: `OPENEDR_AUTO_CASES_ENABLED=false`.
- **Causa raiz** em cada detecção e caso: como o atacante entrou (login SSH e a força bruta antes dele), quem gravou o executável e a cadeia até a detecção.
- **Proteção do `/etc/ld.so.preload`** na política de proteção contra ameaças (desligada, auditoria ou bloqueio; recomendado: bloqueio).
- Alertas de adulteração do agente mais claros: a operação, a linha de comando e o executável pai aparecem no alerta.
- Correção: um ataque de ransomware que continua depois de o alerta ser excluído abre um alerta novo.
- Assinador `ghcr.io/segark-oficial/segark-edr-signer:1.0.2`.
- Notas completas: [release v1.0.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.2).

## 1.0.1 (2026-12-03)

- Imagens da plataforma e do assinador para `x86_64` e `arm64`. Assinador: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- O servidor de distribuição (`dl.segark.com`, trilhas estáveis) e as chaves de release da SEGARK vêm embutidos na plataforma: não há mais endereço de índice nem chave para configurar. As únicas opções são as trilhas beta ou `off` numa rede isolada.
- A [instalação](instalacao/plataforma.md) guarda as sementes das chaves de reserva do assinador no arquivo `signer-keys.offline`, para levar ao cofre. Ela também edita as linhas do `.env` em vez de duplicá-las e define `OPENEDR_NGINX_USER`, para o nginx conseguir ler a chave do certificado no Linux.
- Procedimento de [atualização da plataforma](operacao/atualizar-plataforma.md), com o que fazer ao vir da 1.0.0.
- Notas completas: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03)

- Primeira versão pública do código-fonte da plataforma, no repositório [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), sob a Elastic License 2.0.
- Assinador: imagem `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Notas completas: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
