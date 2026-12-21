---
title: First login · SEGARK EDR
sidebar_label: First login
sidebar_position: 2
description: "First login to the SEGARK EDR console: change the password, enroll MFA, import the license, review organization security settings and create team users."
---

# First login to the console

The console is in Portuguese. Screen names are given as they appear in the console, with a translation.

## 1. Sign in and change the password {#1-entrar-e-trocar-a-senha}

Open `https://<server>:9443` (or the SSH tunnel, see [Ports and firewall](rede/portas-e-firewall.md#acesso-ao-console)) and sign in with the login and one-time password printed by `bootstrap`. The login has the form `<user>@<company>`, for example `admin@suaempresa`. The console asks for a new password before anything else.

The one-time password is not shown again, and `bootstrap` refuses to run when a user already exists. There is no default account. Once you are in, create a second administrator (step 5).

![Console login screen](/img/edr/primeiro-acesso/login.png)

### Certificate warning in the browser {#aviso-de-certificado-no-navegador}

The console uses a certificate issued by the installation's own CA, created in step 3 of the [installation](instalacao/plataforma.md). The browser does not know this CA and, on the first visit, warns that the connection is not trusted. Pick one option:

- **Import the CA**: copy `deploy/pki/out/ca.crt` from the server to your machine and import it as a trusted authority in the operating system or the browser. The warning goes away when you open the console by the certificate name (`https://edr.suaempresa.com.br:9443`).
- **Accept the warning**: proceed to the site. This is the usual path through the SSH tunnel, because `localhost` is not the certificate name and the warning shows even with the CA imported.

Never copy `ca.key`: only `ca.crt` is public.

## 2. Enroll the authenticator (MFA) {#2-cadastrar-o-autenticador-mfa}

Right after the password change, the console requires you to enroll the second factor before it opens any other screen. Two-step verification with an authenticator app (TOTP) is mandatory for every user. Scan the QR code with your app and confirm with a code.

Next, the console shows the **recovery codes**, only once. Each code replaces the app code one time, if you lose your phone. Store them in a password vault before you click **Concluir** (Finish).

![Authenticator enrollment with the QR code](/img/edr/primeiro-acesso/mfa.png)

## 3. Import the license {#licenca}

Under **Administração › Licença** (Administration › License), paste the license generated in the SEGARK portal. Without internet access, use the **Operações offline** (offline operations) tab to request and import the license bundle. The license is checked locally.

New activations enable sync by default. The server registers the installation with the licence account, verifies the returned bundle and sends signed endpoint counts every 6 hours, starting at activation. Check the confirmation under **License** and the sample under **Portal → EDR → Usage**. File upload remains available for isolated environments.

To disable licence sync, set `OPENEDR_LICENSE_SYNC_ENABLED=false` before starting the server or clear the checkbox before activation. Configure agent release distribution and other external services separately.

![License screen with used and available agents](/img/edr/primeiro-acesso/licenca.png)

Do this before installing any agent. Without a license, agent enrollment is refused (`409 license_required`) and the platform downloads no agent version. Once the license is imported:

1. In **Implantação** (Deployment), open **Versões, links e opções avançadas de implantação** (versions, links and advanced options) and click **Sincronizar agora** (Sync now) on the **Importação automática de versões** card. If you don't, the platform downloads the versions on its own within 1 hour.
2. In the same place, check the **Versões do agente** (agent versions) card: at least one version should be listed.

There is no download address to configure: versions come from the SEGARK distribution server with your license ([details](instalacao/plataforma.md#versoes-do-agente)).

## 4. Review the organization security {#4-revisar-a-segurança-da-organização}

Under **Configurações › Segurança da organização** (Settings › Organization security) the defaults are already secure:

| Setting | Default |
|---|---|
| MFA | Required for everyone |
| Console session | Ends after 30 minutes idle and 8 hours after sign-in |
| Agent registration tokens | Valid for at most 90 days |

Loosening any of them requires a reason, which is recorded in the audit trail.

## 5. Create the team's users {#5-criar-os-usuários-da-equipe}

Under **Administração › Usuários** (Administration › Users), click **Novo usuário** (New user). The console shows a temporary password only once: hand it to the person over a secure channel. There is no email invitation. At first login, the person changes the password and enrolls an authenticator.

Create at least a **second administrator**. If the only administrator loses access, nobody can reset their password or MFA.

Give each person the smallest role that does the job. See [Users and MFA](operacao/usuarios-e-mfa.md).

Next step: [install the agent](instalacao/agente-linux.md).
