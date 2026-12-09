---
title: Usuários e MFA
sidebar_position: 8
description: Papéis do console do SEGARK EDR, criação de usuários com senha temporária, MFA obrigatório e como redefinir senha ou autenticador de quem perdeu o acesso.
---

# Usuários, papéis e MFA

## Papéis

Do menor para o maior:

| Papel | Pode |
|---|---|
| **Leitor** | Ver alertas, dispositivos e relatórios |
| **Analista** | Tudo do leitor, mais triagem de alertas e Live Query |
| **Respondedor** | Tudo do analista, mais ações de resposta e Live Response |
| **Administrador** | Tudo, mais políticas, usuários, licença e configurações |

## Logins

Os logins seguem o formato `<usuário>@<empresa>`, por exemplo `ana@suaempresa`. Ao criar um usuário, digite só a primeira parte: o console acrescenta `@<empresa>`.

O primeiro administrador é criado na [instalação](instalacao/plataforma.md) pelo `bootstrap`, que imprime o login e uma senha de uso único, mostrada só uma vez. O `bootstrap` só roda numa plataforma sem usuários, e não existe conta padrão. Os demais usuários são criados no console.

## Criar um usuário

1. Em **Administração › Usuários**, clique em **Novo usuário**.
2. Preencha o usuário e o papel. Nome completo e e-mail são opcionais.
3. Clique em **Criar usuário**. O console mostra uma **senha temporária** uma única vez.
4. Entregue a senha à pessoa por um canal seguro. Não há convite por e-mail.

No primeiro acesso, a pessoa troca a senha e cadastra o autenticador.

Mantenha pelo menos **dois administradores**. Se o único administrador perder a senha ou o autenticador, não sobra ninguém para redefini-los pelo console.

## Redefinir senha ou MFA

Na lista de **Administração › Usuários**, cada conta tem dois botões:

- **Redefinir senha**: gera uma nova senha temporária, mostrada uma vez, e encerra as sessões da pessoa. Ela troca a senha no próximo acesso.
- **Redefinir MFA**: invalida o autenticador e os códigos de recuperação da pessoa e encerra as sessões dela. No próximo login ela entra com a senha e cadastra um autenticador novo. Use quando alguém perder o celular sem ter os códigos de recuperação.

Quem redefine o MFA de uma pessoa passa a contar como emissor da credencial dela. A partir daí, essa pessoa não pode aprovar as ações e as versões de política pedidas por quem fez a redefinição (regra dos quatro olhos).

## MFA

O MFA por app autenticador é obrigatório para todos por padrão. A regra fica em **Configurações › Segurança da organização**.

Login único (SSO) ainda não está disponível.
