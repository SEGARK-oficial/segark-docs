---
title: First login
sidebar_position: 2
description: Sign in to the console, turn on MFA, import the license and review the security settings.
---

# First login to the console

## 1. Sign in and change the password

Open `https://<server>:9443` (or the SSH tunnel, see [Ports and firewall](rede/portas-e-firewall.md#acesso-ao-console)) and sign in with `admin@suaempresa` and the one-time password. The console asks for a new password before anything else.

![Console login screen](/img/edr/primeiro-acesso/login.png)

## 2. Enroll the authenticator (MFA)

Right after the password change, the console requires you to enroll the second factor before it opens any other screen. Two-step verification with an authenticator app (TOTP) is mandatory for every user. Scan the QR code with your app and confirm with a code.

Next, the console shows the **recovery codes**, only once. Each code replaces the app code one time, if you lose your phone. Store them in a password vault before you click **Finish**.

![Authenticator enrollment with the QR code](/img/edr/primeiro-acesso/mfa.png)

## 3. Import the license

Under **Administration › License**, paste the license generated in the SEGARK portal or upload the offline license file. The license is checked locally, with no internet access.

![License screen with used and available agents](/img/edr/primeiro-acesso/licenca.png)

## 4. Review the organization security

Under **Settings › Organization security** the defaults are already secure:

| Setting | Default |
|---|---|
| MFA | Required for everyone |
| Console session | Ends after 30 minutes idle and 8 hours after sign-in |
| Agent registration tokens | Valid for at most 90 days |

Loosening any of them requires a reason, which is recorded in the audit trail.

## 5. Invite the team

Create the users and give each one the smallest role that does the job. See [Users and MFA](operacao/usuarios-e-mfa.md).

Next step: [install the agent](instalacao/agente-linux.md).
