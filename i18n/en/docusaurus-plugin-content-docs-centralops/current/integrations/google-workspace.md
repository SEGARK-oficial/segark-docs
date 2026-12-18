---
sidebar_position: 9
title: Google Workspace
description: Collect Google Workspace audit logs (login, 2SV, Admin console, OAuth, SAML) through the Reports API and Alert Center alerts, using a service account.
---

# Google Workspace

Connect Google Workspace to CentralOps to collect the **audit logs** from the Reports API (login, two-step verification, Admin console changes, OAuth consent, SAML SSO, groups, mobile devices and DLP rules) and the **Alert Center alerts** (leaked password, suspicious login, reported phishing, compromised device).

## When to use {#quando-usar}

- Detect attacks on accounts: brute force, suspicious login, failed login challenge, government-backed attack alert.
- Detect persistence and escalation: admin role granted, 2SV turned off, user created or reactivated, password changed by the admin.
- Detect **OAuth consent phishing**: a user authorizing a third-party app with an email or Drive scope (`token` log).
- Bring into the SIEM the alerts that Google itself already generates, with the link to the investigation tool.

## How it works {#como-funciona}

The integration has two streams, read by polling every 5 minutes:

| Stream | API | What it brings |
|---|---|---|
| `activity` | [Admin SDK Reports API](https://developers.google.com/workspace/admin/reports/reference/rest/v1/activities/list) (`activities.list`) | One record per audit event, from each configured application. |
| `alerts` | [Alert Center API](https://developers.google.com/workspace/admin/alertcenter/reference/rest/v1beta1/alerts/list) (`alerts.list`) | One record per new alert (window by `createTime`). |

Both APIs require acting on behalf of a domain user. This is why the credential is a **service account with domain-wide delegation**: it signs a token on behalf of the admin you specify, with two read-only scopes.

### Applications read {#aplicações-lidas}

By default, the `activity` stream reads the low-volume security applications:

`login`, `saml`, `admin`, `user_accounts`, `token`, `groups`, `mobile`, `rules`

To read others, fill in the **Applications** field with the full list (comma-separated). The most requested:

- `drive`: high volume. Most Drive events are only logged for users' files in Enterprise or Frontline editions ([Drive log events](https://knowledge.workspace.google.com/admin/reports/drive-log-events)).
- `gmail`: high volume.
- `chrome`, `context_aware_access`, `access_transparency`: depend on edition or license.

An application that the edition does not offer, or that the admin cannot read, is skipped without bringing down the others. The worker log records `HTTP 403 em <aplicação> — aplicação pulada`.

### Publication delay {#atraso-de-publicação}

Google does not publish all logs at the same speed. Each application has its own cursor, and the next window restarts before the end of the previous one so it can still find events published late. The duplicate is discarded by CentralOps.

| Application | Official delay | Overlap used |
|---|---|---|
| `login`, `saml`, `admin`, `rules`, `mobile`, `drive`, `gmail`, `chrome` | near real time (minutes) | 20 min |
| `user_accounts` | tens of minutes | 1 h |
| `groups`, `calendar` | tens of minutes to a few hours | 3 h |
| `token` (OAuth), `cloud_search` | up to a few hours | 4 h |

Source: [Data retention and lag times](https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times). Google itself warns that longer delays occasionally happen; an event published after the overlap is not read.

## Prerequisites {#pré-requisitos}

- A Google Cloud project (it can be a project just for this).
- A Workspace **super admin** to authorize the delegation in the Admin console.
- An active domain user for CentralOps to impersonate (see Step 3).

## Step 1: Turn on the APIs in the project {#passo-1-ligar-as-apis-no-projeto}

In the [Google Cloud console](https://console.cloud.google.com/), in the chosen project, enable:

- **Admin SDK API**
- **Google Workspace Alert Center API**

Or from the command line:

```bash
gcloud services enable admin.googleapis.com alertcenter.googleapis.com --project=PROJETO
```

## Step 2: Create the service account and the key {#passo-2-criar-a-service-account-e-a-chave}

1. Under **IAM & Admin -> Service Accounts**, create a service account (e.g.: `centralops-workspace`). It does not need any role in the project.
2. On the **Keys** tab, create a key of type **JSON** and save the file.
3. Note the service account's **Unique ID** (numeric Client ID), on the **Details** tab.

:::note[New organizations block service account keys]

The `iam.disableServiceAccountKeyCreation` policy is on by default in organizations created from 2024 onward. Ask the administrator for an exception for this project. Workload Identity Federation does not work here: domain-wide delegation requires the service account to sign the token on behalf of the admin, and only the key does that.

:::

## Step 3: Authorize domain-wide delegation {#passo-3-autorizar-a-delegação-em-todo-o-domínio}

1. In the [Admin console](https://admin.google.com/), as a super admin, go to **Security -> Access and data control -> API controls -> Domain-wide delegation**.
2. Click **Add new** and enter:
   - **Client ID:** the numeric Client ID from Step 2.
   - **OAuth scopes** (comma-separated):

     ```text
     https://www.googleapis.com/auth/admin.reports.audit.readonly,https://www.googleapis.com/auth/apps.alerts
     ```

3. Authorize. Propagation usually takes minutes, but Google documents that it can take up to 24 hours ([delegation guide](https://developers.google.com/workspace/admin/reports/v1/guides/delegation)).

### Which user to impersonate {#qual-usuário-impersonar}

The token is only valid for what that user can see. Use a dedicated user with a custom admin role that has the **Reports** and **Alert Center (view)** privileges, or a super admin. The API reference does not document the minimum role; if the connection test shows `no permission` on a stream, the corresponding privilege is missing.

## Step 4: Create the integration in CentralOps {#passo-4-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Google Workspace** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Service account key (JSON) | The entire contents of the file from Step 2. |
   | Admin email to impersonate | The user from Step 3 (e.g.: `auditoria@empresa.com`). |
   | Customer ID | Optional. Empty uses the admin's customer. In reseller environments, copy it from **Account -> Account settings** (e.g.: `C01abc23d`). |
   | Applications | Optional. Empty uses the default list above. |

3. Click **test the connection**. The test issues the token and reads one record from each API:
   - `activity (login): ok` and `alerts: ok`: all good.
   - `no permission`: the impersonated user does not have that stream's privilege, or the scope was not authorized in the delegation.
   - *Domain-wide delegation not authorized*: the Client ID or the scopes from Step 3 do not match, or the authorization has not propagated yet.
   - *Google refused the impersonation*: the email is not an active domain user, or the key was revoked.

   The test fails if no stream is usable. Google's error message is not passed through to the screen.

4. Save. On the first run, each stream reads the last hour.

## What is collected {#o-que-é-coletado}

Each event arrives normalized in OCSF 1.8, with the original record preserved in `raw`. In the `activity` stream, a Google activity can group several events (e.g.: `login_success` and `login_verification` at the same instant); CentralOps emits **one record per event**, with the activity (`id`, `actor`, `ipAddress`), the event in `event` and the flattened parameters in `event.params` (e.g.: `event.params.login_type`).

| Google event | OCSF class | Detail |
|---|---|---|
| `login_success`, `login_failure` (login and SAML) | Authentication (3002), Logon | `status_id` Success/Failure; `status_detail` = `login_failure_type`. |
| `login_challenge`, `login_verification` | Authentication, Logon | Result comes from `login_challenge_status`. |
| `suspicious_login*`, `gov_attack_warning` | Authentication, Logon | Severity High. |
| `login_success` with `is_suspicious=true` | Authentication, Logon | Remains Success, but severity High and `is_alert=true`: Google let it in and flagged the login. |
| `logout` | Authentication, Logoff | |
| `CREATE_USER`, `DELETE_USER`, `SUSPEND_USER`, `UNSUSPEND_USER`, `account_disabled_*` | Account Change (3001) | Create, Delete, Disable, Enable. |
| `ASSIGN_ROLE`, `GRANT_ADMIN_PRIVILEGE` / `UNASSIGN_ROLE`, `REVOKE_ADMIN_PRIVILEGE` | Account Change | Attach Policy / Detach Policy. |
| `2sv_enroll`, `2sv_disable`, `titanium_*`, `passkey_*` | Account Change | MFA Factor Enable / Disable. |
| `password_edit` / `CHANGE_PASSWORD` (admin) | Account Change | Password Change / Password Reset. |
| Others (Drive, token, groups, settings) | API Activity (6003) | Verb from the event name: Create, Read, Update, Delete or Other. |
| Alert Center alert | Detection Finding (2004) | `finding_info.title` = alert type; severity from `metadata.severity`. |

Main fields: `actor.user.email_addr` = who did it; `user.email_addr` = affected account (`USER_EMAIL` for admin events, `affected_email_address` for login events); `src_endpoint.ip` = source IP; `actor.app_name`/`actor.app_uid` = app that received the OAuth consent; `resources` = Drive document; `is_mfa` = `is_second_factor` or a challenge method beyond password/reCAPTCHA (full list in `unmapped.login_challenge_method`); `unmapped.oauth_scopes` = scopes granted to the OAuth app (what separates legitimate consent from consent phishing, e.g.: `https://mail.google.com/`).

## Limits and costs {#limites-e-custos}

- **Retention:** 6 months of audit logs in the Reports API. Backfill by period works within that limit.
- **Reports API quota:** 2,400 queries per minute per user per project. CentralOps uses only the time window, with no filter: queries with a filter (`eventName`, `filters`, `actorIpAddress`…) have their own quota of 250 per minute ([limits](https://developers.google.com/workspace/admin/reports/v1/limits)). An exceeded quota comes back as HTTP 503 and the cycle is redone later.
- **Alert Center quota:** 1,000 queries per second per project and 150 per user ([limits](https://developers.google.com/workspace/admin/alertcenter/limits)).
- **Pricing:** the Reports API and Alert Center pages do not mention charges. What varies with the edition is the content: Drive events (Enterprise/Frontline), device logs (depend on the subscription) and the export to BigQuery, which only exists in Enterprise, Education Standard/Plus, Frontline and Enterprise Essentials Plus editions ([BigQuery](https://knowledge.workspace.google.com/admin/reports/about-reporting-logs-and-bigquery)). Alert Center is available to all Workspace customers, according to the [API guide](https://developers.google.com/workspace/admin/alertcenter/guides).

## Relationship with the Google Cloud integration (Pub/Sub) {#relação-com-a-integração-google-cloud-pubsub}

The [Google Cloud (Pub/Sub)](./google-cloud.md) integration can also bring in Workspace login (`login.googleapis.com`), when the organization shares Workspace logs with Google Cloud and there is an organization sink. If both are turned on, the same login arrives twice, through different paths. Pick one: this integration also covers the Admin console, OAuth, SAML and Alert Center without needing a sink.

## Troubleshooting {#solução-de-problemas}

**The test passes, but an application never brings anything.** Look in the worker log for `aplicação pulada`. HTTP 403 on a single application is usually an edition without that log; its cursor stays put and it does not enter the delay calculation.

**`token` events arrive hours later.** That is Google's publication delay for this log, not a collection delay.

**Authentication error after weeks of working.** The key was revoked, the impersonated user was suspended or lost the role, or the delegation was removed. Update the field that changed; the key can be rotated through the form.

## Known limitations {#limitações-conhecidas}

- Alerts are read once, at creation. A later status change in Alert Center does not generate a new event.
- An event that Google publishes after the application's overlap (table above) is not read. Google also warns that, rarely, events may not be logged.
- Google public cloud only. Credentials through Workload Identity Federation are not supported (see Step 2).
