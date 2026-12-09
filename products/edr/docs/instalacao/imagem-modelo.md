---
title: Imagem-modelo (golden image)
sidebar_position: 5
description: Prepare uma imagem-modelo de VM com o agente Linux e o prepare-image, para que cada cópia se registre no primeiro boot como um dispositivo novo do tenant.
---

# Imagem-modelo (golden image)

Uma imagem-modelo é uma máquina preparada uma vez e copiada muitas vezes: template de VM, imagem de nuvem, máster de VDI. O agente na imagem **nunca se registra**. Cada cópia se registra no primeiro boot, como um dispositivo novo do seu tenant.

Sem esta preparação, todas as cópias levam a mesma identidade do agente e a plataforma as trata como clones: só uma continua falando com o console.

:::info[Versão do agente]
O fluxo abaixo precisa do agente Linux **3.3.0-dev.776** ou mais novo. Em versões anteriores, a imagem religada para manutenção se registra e as cópias precisam de um `machine-id` regenerado à mão.
:::

## 1. Escolher o token das cópias

Cada cópia se registra com um token deixado na imagem. Use um token **reutilizável**, com usos e validade para todas as cópias:

| Credencial | Serve para a imagem? |
|---|---|
| Comando de uma linha (link de instalação) | **Não.** É de uso único: instala a imagem, mas as cópias não conseguem reutilizá-lo. |
| Arquivo de onboarding dos pacotes deb/rpm | Para um lote de cópias logo depois de selar: o token dele vale no máximo 7 dias. |
| **Token de registro** | **Sim**, para uma imagem que fica meses no catálogo. |

Para criar o token de registro: no console, em **Implantação**, abra a seção **Tokens de registro (avançado)** e use **Novo token de registro**. Escolha:

- o **grupo** das cópias;
- um **limite de usos** de pelo menos o número de cópias;
- uma **validade** maior que a vida da imagem (até 365 dias, limitada pela configuração **Validade máxima dos tokens de instalação**).

Copie o token e salve-o na imagem num arquivo que só o root lê:

```bash
sudo install -m 0600 /dev/null /root/imagem.token
sudoedit /root/imagem.token        # cole o token e salve
```

## 2. Preparar e selar a imagem

1. [Instale o agente](instalacao/agente-linux.md) na máquina que vai virar a imagem, como em qualquer host. Ela se registra uma vez, o que serve para conferir a instalação.
2. Sele a imagem:

   ```bash
   sudo /opt/sensor-spl/bin/sensor-installer prepare-image --enroll-token-file /root/imagem.token
   sudo rm -f /root/imagem.token
   sudo poweroff
   ```

3. Capture a imagem **sem ligar a máquina de novo**.
4. No console, exclua o dispositivo da máquina-modelo: ele não volta a se reportar.

O `prepare-image`:

- para o agente e apaga a identidade dele (credencial, chave do dispositivo, filas);
- deixa o token para as cópias;
- registra quem é a imagem (nome do host e as placas de rede), para ela não se registrar se for religada;
- esvazia o `/etc/machine-id`, para o systemd gerar um novo em cada cópia. Se a sua ferramenta de imagem já regenera o `machine-id` (sysprep, cloud-init, `virt-sysprep`), use `--keep-machine-id`.

Se instalou pelo arquivo de onboarding dos pacotes, pode usar o token dele: `prepare-image --from-onboarding /etc/openedr-agent/onboarding.json`.

## 3. Primeiro boot de cada cópia

Cada cópia sobe com um `machine-id` próprio, e o agente se registra com o token. Em instantes ela aparece no console como um dispositivo novo, no grupo do token.

| A máquina | O agente |
|---|---|
| Cópia: outro nome de host ou outra placa de rede, com `machine-id` próprio | Registra-se e apaga o token |
| Cópia com o mesmo `machine-id` da imagem | **Não se registra** até o `machine-id` ser regenerado. Rode `sudo systemd-machine-id-setup` com o `/etc/machine-id` vazio, ou deixe a ferramenta da nuvem regenerá-lo. O agente percebe em até 30 s. |
| A própria imagem, religada | Não se registra |

O agente fica de pé enquanto espera, e `systemctl status sensor-agentd` diz o motivo.

## 4. Manutenção da imagem

Religada para atualizar pacotes, a imagem continua sem se registrar. O boot gera outro `machine-id`, então rode o `prepare-image` de novo antes de capturar.

A imagem sem registro não recebe atualizações do agente pelo console: atualize pelo pacote (apt/dnf) ou reinstale o agente antes de selar.

Se o token vencer ou for revogado, as cópias novas sobem sem registro. Crie outro token, ligue a imagem, rode o `prepare-image` com ele e capture de novo. Revogar o token não afeta as cópias já registradas.

## Limites

- **VDI não persistente** (a máquina volta à imagem a cada logoff ou boot): cada boot é uma cópia nova e vira um dispositivo novo. Exclua no console os dispositivos que ficarem offline.
- **Windows:** este guia é do agente Linux.
- Uma imagem capturada **sem** o `prepare-image` leva a mesma identidade a todas as cópias. O console marca os clones e você decide qual fica.
