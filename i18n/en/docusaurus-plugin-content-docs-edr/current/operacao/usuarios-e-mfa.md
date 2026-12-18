---
title: Users and MFA
sidebar_position: 8
description: SEGARK EDR console roles, creating users with a temporary password, mandatory MFA, and how to reset the password or authenticator of someone who lost access.
---

# Users, roles, and MFA

## Roles {#papéis}

From lowest to highest:

| Role | Can |
|---|---|
| **Reader** | View alerts, devices, and reports |
| **Analyst** | Everything a reader can do, plus alert triage and Live Query |
| **Responder** | Everything an analyst can do, plus response actions and Live Response |
| **Administrator** | Everything, plus policies, users, license, and settings |

## Logins {#logins}

Logins use the format `<user>@<company>`, for example `ana@suaempresa`. When you create a user, type only the first part: the console appends `@<company>`.

The first administrator is created during [installation](instalacao/plataforma.md) by `bootstrap`, which prints the login and a one-time password, shown only once. `bootstrap` only runs on a platform with no users, and there is no default account. All other users are created in the console.

## Create a user {#criar-um-usuário}

1. In **Administration › Users**, click **New user**.
2. Fill in the user and the role. Full name and email are optional.
3. Click **Create user**. The console shows a **temporary password** one time only.
4. Give the password to the person through a secure channel. There is no email invitation.

On first sign-in, the person changes the password and registers the authenticator.

Keep at least **two administrators**. If the only administrator loses their password or authenticator, nobody is left to reset them through the console.

## Reset a password or MFA {#redefinir-senha-ou-mfa}

In the **Administration › Users** list, each account has two buttons:

- **Reset password**: generates a new temporary password, shown once, and ends the person's sessions. They change the password on their next sign-in.
- **Reset MFA**: invalidates the person's authenticator and recovery codes and ends their sessions. On their next login they sign in with the password and register a new authenticator. Use it when someone loses their phone and has no recovery codes.

Whoever resets a person's MFA counts as the issuer of that person's credential. From then on, that person cannot approve the actions and policy versions requested by whoever performed the reset (four-eyes rule).

## MFA {#mfa}

MFA with an authenticator app is mandatory for everyone by default. The rule is under **Settings › Organization security**.

Single sign-on (SSO) is not available yet.
