---
title: Primeiro acesso · SEGARK EDR
sidebar_label: Primeiro acesso
sidebar_position: 2
description: "Primeiro acesso ao console do SEGARK EDR: trocar a senha, cadastrar o MFA, importar a licença, revisar a segurança da organização e criar os usuários."
---

# Primeiro acesso ao console

## 1. Entrar e trocar a senha

Abra `https://<servidor>:9443` (ou o túnel SSH, veja [Portas e firewall](rede/portas-e-firewall.md#acesso-ao-console)) e entre com o login e a senha de uso único que o `bootstrap` imprimiu. O login tem o formato `<usuário>@<empresa>`, por exemplo `admin@suaempresa`. O console pede uma senha nova antes de qualquer outra coisa.

A senha de uso único não é exibida de novo, e o `bootstrap` se recusa a rodar quando já existe um usuário. Não existe conta padrão. Depois de entrar, crie um segundo administrador (passo 5).

![Tela de login do console](/img/edr/primeiro-acesso/login.png)

### Aviso de certificado no navegador

O console usa um certificado emitido pela CA própria da instalação, criada no passo 3 da [instalação](instalacao/plataforma.md). O navegador não conhece essa CA e, no primeiro acesso, avisa que a conexão não é confiável. Escolha uma opção:

- **Importar a CA**: copie `deploy/pki/out/ca.crt` do servidor para a sua máquina e importe-o como autoridade confiável no sistema ou no navegador. O aviso some quando você abre o console pelo nome do certificado (`https://edr.suaempresa.com.br:9443`).
- **Aceitar o aviso**: continue para o site. É o caminho comum pelo túnel SSH, porque `localhost` não é o nome do certificado e o aviso aparece mesmo com a CA importada.

Nunca copie o `ca.key`: só o `ca.crt` é público.

## 2. Cadastrar o autenticador (MFA)

Logo depois da troca de senha, o console exige cadastrar o segundo fator antes de abrir qualquer outra tela. A verificação em duas etapas por app autenticador (TOTP) é obrigatória para todos os usuários. Escaneie o QR code com o seu aplicativo e confirme com um código.

Em seguida o console mostra os **códigos de recuperação**, uma única vez. Cada código substitui o código do aplicativo uma vez, se você perder o celular. Guarde-os num cofre de senhas antes de clicar em **Concluir**.

![Cadastro do autenticador com o QR code](/img/edr/primeiro-acesso/mfa.png)

## 3. Importar a licença {#licenca}

Em **Administração › Licença**, cole a licença gerada no portal da SEGARK. Sem acesso à internet, use a aba **Operações offline** para pedir e importar o pacote de licença. A licença é verificada localmente.

Nas novas ativações, a sincronização vem ligada. O servidor cadastra a instalação na conta da licença, verifica o pacote recebido e envia contagens assinadas de endpoints. O ciclo se repete a cada 6 horas. Confira a confirmação em **Licença** e a medição em **Portal → EDR → Uso**. O envio por arquivo fica disponível para ambientes isolados.

Para bloquear a sincronização de licenças, defina `OPENEDR_LICENSE_SYNC_ENABLED=false` antes de iniciar o servidor ou desmarque a opção antes da ativação. Configure separadamente a distribuição de versões do agente e outros serviços externos.

![Tela de licença com os agentes usados e disponíveis](/img/edr/primeiro-acesso/licenca.png)

Faça isso antes de instalar qualquer agente. Sem licença, o registro de agentes é recusado (`409 license_required`) e a plataforma não baixa nenhuma versão do agente. Com a licença importada:

1. Em **Implantação**, abra **Versões, links e opções avançadas de implantação** e clique em **Sincronizar agora**, no cartão **Importação automática de versões**. Se não clicar, a plataforma baixa as versões sozinha em até 1 hora.
2. Confira, no mesmo lugar, o cartão **Versões do agente**: deve aparecer pelo menos uma versão.

Não há endereço de download para configurar: as versões vêm do servidor de distribuição da SEGARK com a sua licença ([detalhes](instalacao/plataforma.md#versoes-do-agente)).

## 4. Revisar a segurança da organização

Em **Configurações › Segurança da organização** os padrões já são seguros:

| Configuração | Padrão |
|---|---|
| MFA | Obrigatório para todos |
| Sessão do console | Encerra após 30 minutos sem uso e 8 horas após o login |
| Tokens de registro de agentes | Valem no máximo 90 dias |

Afrouxar uma delas exige uma justificativa, que fica registrada na auditoria.

## 5. Criar os usuários da equipe

Em **Administração › Usuários**, clique em **Novo usuário**. O console mostra uma senha temporária uma única vez: entregue-a à pessoa por um canal seguro. Não há convite por e-mail. No primeiro acesso, a pessoa troca a senha e cadastra o autenticador.

Crie pelo menos um **segundo administrador**. Se o único administrador perder o acesso, ninguém consegue redefinir a senha ou o MFA dele.

Dê a cada pessoa o menor papel que resolve o trabalho dela. Veja [Usuários e MFA](operacao/usuarios-e-mfa.md).

Próximo passo: [instalar o agente](instalacao/agente-linux.md).
