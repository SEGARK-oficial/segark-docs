---
sidebar_position: 6
title: Microsoft 365
description: Collect Microsoft 365 unified auditing (Entra, Exchange, SharePoint/OneDrive, Teams, and DLP) through the Office 365 Management Activity API
---

# Microsoft 365

Connect Microsoft 365 to CentralOps to collect the tenant's **unified audit log** (the same data as Microsoft Purview audit search) through the **Office 365 Management Activity API**. One integration and one credential cover:

- **Entra ID**: successful and failed sign-ins, and directory administration (create user, reset password, grant an administrator role);
- **Exchange Online**: inbox rules, forwarding, permissions on someone else's mailbox, hard deletion, and, with Audit Premium, message access (`MailItemsAccessed`);
- **SharePoint and OneDrive**: download, sync, sharing (including anonymous link), and file deletion;
- **Teams, Power Platform, Defender for Office, and the other workloads** (`Audit.General`);
- **DLP**: data loss prevention policy matches across all workloads.

## When to use it {#quando-usar}

- **Email account compromise (BEC).** Mailbox rule created to forward or hide messages (`New-InboxRule`, `Set-InboxRule`), external forwarding in `Set-Mailbox`, `Add-MailboxPermission` on an executive's mailbox.
- **Data exfiltration.** Mass download from OneDrive/SharePoint (`FileDownloaded`, `FileSyncDownloadedFull`), anonymous link created (`AnonymousLinkCreated`), DLP match.
- **Privilege escalation in the directory.** `Add member to role.` (for example, *Global Administrator*), `Reset user password.`, new credential on a service principal (`Add service principal credentials.`).
- **Password attack.** A sequence of `UserLoginFailed` per user or per IP.

## How it works {#como-funciona}

```
Microsoft 365 ── auditoria unificada ──► blobs de conteúdo (por content type)
                                            │
                    CentralOps (polling a cada 5 min, token do Entra) ──► 5 streams
```

The API does not deliver events one by one: Microsoft groups events into **content blobs**. CentralOps lists the blobs that became available in a time window, downloads each one, and delivers the events. Each *content type* is a stream, with its own **subscription** on the Microsoft side:

| Stream | Content type | What arrives | OCSF class |
|---|---|---|---|
| `audit_aad` | `Audit.AzureActiveDirectory` | Entra sign-ins and directory operations | Logon → Authentication (3002); account/role → Account Change (3001); the rest → API Activity (6003) |
| `audit_exchange` | `Audit.Exchange` | Exchange admin and mailbox auditing | API Activity (6003) |
| `audit_sharepoint` | `Audit.SharePoint` | SharePoint and OneDrive | API Activity (6003) |
| `audit_general` | `Audit.General` | Teams, Power Platform, Defender for Office, Purview, and others | API Activity (6003) |
| `dlp` | `DLP.All` | DLP policy matches from all workloads | Detection Finding (2004) |

- **Automatic subscription.** In the first cycle CentralOps starts the subscription for each content type (`subscriptions/start`). A subscription that already exists is reused. Microsoft warns that, on a new subscription, the **first content can take up to 12 hours** to appear: a stream with no events in the first hours is normal.
- **The window moves over blob availability, not over event time.** That is why an event that Microsoft publishes late is not lost: it arrives in a new blob, and the new blob falls into the next window.

:::info[Difference from the Entra ID and Defender integrations]

The [Microsoft Entra ID integration](./microsoft-entra-id.md) reads Graph: sign-ins with risk detail, Conditional Access, and location. The `audit_aad` here brings sign-ins and directory auditing **in the unified audit format**, with less detail, but without requiring an Entra ID P1/P2 license. If you use both, sign-ins appear in both. The [Microsoft Defender integration](./microsoft-defender.md) brings **alerts and incidents** already correlated by Defender; this one brings the **activity events** that your own detection rules will analyze.

:::

## Integration security {#segurança-da-integração}

- **Read-only.** The `ActivityFeed.Read` permission reads the audit log and changes nothing in the tenant.
- **The token never leaves Microsoft.** The links the API returns (`NextPageUri` and the address of each blob) are only followed at `https://manage.office.com`; CentralOps does not follow redirects. A link pointing to another host is refused and logged.
- **Sensitive DLP values never leave the collector.** With the DLP permission, the API returns the **snippet** that matched the policy (card number, CPF). CentralOps removes these values (`DetectedValues`) before any processing and keeps only the count (`DetectedValuesRedacted`). The sensitive information type, the confidence, and the quantity remain in the event.
- **Error messages without secrets.** The connection test and the log show only the error code (`AADSTS…` from Entra, `AF…` from the API), never the response body.

## Prerequisites {#pré-requisitos}

- **Unified auditing turned on** in Microsoft Purview (*Audit* → *Start recording user and admin activity*). It is on by default in current tenants, but check: with it off there is no content.
- **A license with auditing.** Audit (Standard) is in the Microsoft 365/Office 365 E3, E5, Business Basic/Standard/Premium plans and government and education equivalents, and already includes access through the Management Activity API. See the [License and cost](#licença-e-custo) section.
- **An app registration in Microsoft Entra ID**, with an application permission and administrator consent (Step 1).

## Step 1: Create the app and grant the read permission {#passo-1-criar-o-app-e-dar-a-permissão-de-leitura}

1. In the [Entra portal](https://entra.microsoft.com), go to **Applications → App registrations → New registration**. Give it a name (for example, `centralops-m365`) and create it.
2. Note the **Application (client) ID** and the **Directory (tenant) ID** from the overview page.
3. Under **API permissions → Add a permission → Office 365 Management APIs → Application permissions**, select:
   - `ActivityFeed.Read`: required, covers the four audit streams;
   - `ActivityFeed.ReadDlp`: optional, only for the `dlp` stream.
4. Click **Grant admin consent**.
5. Under **Certificates & secrets → New client secret**, create a secret and copy the **Value** (it appears only once).

:::tip[Without the DLP permission]

Without `ActivityFeed.ReadDlp`, the `dlp` stream stays off: the worker logs `stream desligado` on every cycle and the other four streams keep running normally. Grant the permission later if you want DLP; you do not need to recreate the integration.

:::

## Step 2: Create the integration in CentralOps {#passo-2-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Microsoft 365** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Tenant ID | The *Directory (tenant) ID* from Step 1. It must be the GUID; the domain (`contoso.onmicrosoft.com`) is not accepted. |
   | Client ID | The *Application (client) ID* from Step 1. |
   | Client Secret | The secret value from Step 1. |

3. Click **test the connection**. The test obtains a token and lists the tenant's subscriptions, without downloading any events. For each stream it shows:
   - `assinatura ativa`: a subscription already exists (from a previous tool or from a CentralOps cycle);
   - `sem assinatura (iniciada no 1º ciclo)`: normal on a new integration;
   - `assinatura disabled (será reiniciada no 1º ciclo)`: someone stopped the subscription; CentralOps restarts it.

   Failure messages:
   - `O Entra recusou a credencial: …`: wrong Tenant ID, Client ID, or secret, or an expired secret. The `AADSTS` code says which one (e.g., `AADSTS7000215` = invalid secret).
   - `A Management API recusou o app (HTTP 401/403 …)`: `ActivityFeed.Read` or administrator consent is missing.
   - `Falha ao listar as assinaturas … auditoria unificada`: check that auditing is turned on.

4. Save. The five streams run every 5 minutes.

## What is collected {#o-que-é-coletado}

Each event arrives normalized to OCSF 1.8, with the original record preserved in `raw`. `cloud.provider` = `Microsoft`; `cloud.org.uid` = tenant; `metadata.product.feature.name` = workload (`Exchange`, `SharePoint`, `OneDrive`, `MicrosoftTeams`…); `metadata.uid` = the event `Id`, which is also the dedupe key.

**Audit (`audit_*`)**

- `UserLoggedIn` → **Authentication / Logon**, success. `UserLoginFailed` → **Authentication / Logon**, **failure**, even when `ResultStatus` says *Success* (the token service marks it that way; the failure is the operation itself). `status_detail` = `LogonError` (e.g., `InvalidUserNameOrPassword`). `user` = who tried to sign in.
- Directory account and role operations → **Account Change**, with `user` = the **account that was changed** (`ObjectId`) and `actor` = **who changed it**: `Add user.` (Create), `Delete user.` (Delete), `Reset user password.` (Password Reset), `Change user password.` (Password Change), `Disable account.`/`Enable account.`, `Add member to role.` (Attach Policy), `Remove member from role.` (Detach Policy), `Update user.` (Other).
- Everything else → **API Activity**, by the verb of the operation: `FileDownloaded`, `FileAccessed`, `MailItemsAccessed` → Read; `New-InboxRule`, `Add-MailboxPermission`, `AnonymousLinkCreated` → Create; `Set-Mailbox`, `Set-InboxRule`, `FileModified` → Update; `HardDelete`, `FileDeleted`, `Remove-*` → Delete; the rest (e.g., `Send`, `UserLoggedOut`) → Other. `api.operation` = `Operation`; `api.service.name` = workload; `resources[0]` = `ObjectId` (the file, the mailbox, the object).
- `status_id` from `ResultStatus`: `Succeeded`/`Success`/`True` → Success; `Failed`/`False` → Failure; `PartiallySucceeded` → Other.
- `actor.user.name`/`email_addr` = `UserId`; `actor.user.uid` = `UserKey`; `actor.user.type` from `UserType` (Regular → User, Admin/DcAdmin → Admin, System → System, Application/ServicePrincipal → Other, Guest → User); `actor.app_uid` = the app used.
- `src_endpoint.ip` = `ClientIP`. The API sometimes sends the IP with a port (`203.0.113.5:51234`, `[2001:db8::1]:443`); the collector adds `ClientIPNormalized` with the clean IP, and that is the field the mapping uses.
- `api.request.data` = the Exchange cmdlet's `Parameters` (WHAT was configured in `New-InboxRule`, `Set-Mailbox`, `Add-MailboxPermission`…); `unmapped.m365_forward_to` = forwarding destination (`ForwardTo`, `ForwardAsAttachmentTo`, `RedirectTo`, `ForwardingSmtpAddress`, `ForwardingAddress`), also as an email observable, the classic signal of a compromised account (BEC).
- `user` (target account) exists only in sign-ins and in account/role operations; in the other classes it is not written.
- `severity_id` = Low for failed sign-ins and for password reset, role, deletion, and account disabling; Informational for the rest.

**DLP (`dlp`)**

- `DlpRuleMatch` → **Detection Finding / Create**; `DlpRuleUndo` (the rule no longer applies: policy changed, override, or false positive reported) → **Close**; `DlpInfo` → Other.
- `finding_info.title` = policy name; `finding_info.desc` and `analytic.name` = the rule that matched; `severity_id` = the highest severity among the rules (`Low` → 2, `Medium` → 3, `High` → 4).
- `resources[0]` = the file (`FilePathUrl`, SharePoint/OneDrive) or the message (`MessageID`, Exchange). `metadata.correlation_uid` = `IncidentId`.
- The detected values never arrive here (see [Integration security](#segurança-da-integração)).

## API limits {#limites-da-api}

Sources: [Management Activity API reference](https://learn.microsoft.com/office/office-365-management-api/office-365-management-activity-api-reference), [audit search](https://learn.microsoft.com/purview/audit-search), [audit solutions](https://learn.microsoft.com/purview/audit-solutions-overview).

| Limit | Value | What CentralOps does |
|---|---|---|
| Listing window | up to 24 h per call | Splits the lag into 24 h windows and reads several in the same cycle |
| Content availability in the API | **7 days** | A cursor older than that is brought up to the limit, with a log warning about how much was lost |
| First content of a new subscription | up to 12 h | Nothing; just wait |
| Latency between the event and the blob | typically 60 to 90 min on the main services, no guarantee (SLA) | Nothing to do on our side; Pipeline health measures the reading position, not this latency |
| Order | blobs and events do not arrive in order | Dedupe by `Id` |
| Throttling | ~2,000 requests/min per tenant (base), proportional to the number of licenses; Audit Premium has about double | Every call carries `PublisherIdentifier` = tenant (dedicated quota); `429`/`AF429` honor `Retry-After` |
| Restart rule | `subscriptions/start` only every 15 min | CentralOps records that the subscription exists and does not call `start` on every cycle |

## License and cost {#licença-e-custo}

- **The API has no charge of its own.** Microsoft's documentation does not mention a price; the cost is the license that grants the right to auditing.
- **Audit (Standard)**: included in Microsoft 365/Office 365 E3, E5, Business Basic/Standard/Premium, F1/F3, and equivalents. **180 days** of retention in Purview and access through the Management Activity API.
- **Audit (Premium)**: E5/A5/G5 or a compliance add-on. **1 year** of retention for Entra, Exchange, SharePoint, and OneDrive (up to 10 years with an add-on), high-value events such as `MailItemsAccessed` and `Send`, and about **double the bandwidth** in the API.
- **Purview retention ≠ API reach.** The record stays 180 days (or 1 year) in Purview, but the API only delivers content from the **last 7 days**. A CentralOps that is stopped for more than a week loses the gap in continuous collection.

:::note[For anything older than 7 days: the Graph search API]

Microsoft released audit search through Graph in v1.0 (`POST /security/auditLog/queries`, permission `AuditLogsQuery.Read.All`). It reaches the entire Purview retention, but it is asynchronous (create the search, wait, read the result), has a daily search limit per tenant, and exists only in the global cloud. It serves to recover a gap, not for continuous collection; it is not yet used by this integration.

:::

## Operation and health {#operação-e-saúde}

- **First collection.** Starts from the last hour. To bring in up to 7 days, use the integration's **backfill**; it reads the requested window and does not touch the position of continuous collection.
- **Overlap.** Each window restarts 10 minutes before the end of the previous one. Blobs already read in that range are not downloaded again, and whatever slips through is discarded by dedupe (`Id`). The lag indicator in **Pipeline health** is, by construction, around 10 minutes.
- **Per-cycle ceiling.** Up to 300 requests per cycle (listing pages + blobs). At the ceiling the cycle keeps the window, the page, and the blobs already read from it, and the next one continues from there; **Pipeline health** marks the stream as in *backlog*.
- **Expired blob.** A blob that expired before being read (`AF20051`) is skipped with a log warning; the others continue.

## Troubleshooting {#solução-de-problemas}

**Stream with no events in the first hours.** A new subscription takes up to 12 h to produce content. Check that unified auditing is turned on.

**`dlp`: `stream desligado` in the worker log.** `ActivityFeed.ReadDlp` or the administrator consent for it is missing.

**Authentication error after months of working.** The secret expired (`AADSTS7000222`). Create a new one and update the *Client Secret* field.

**Log: `cursor ... além dos 7 dias da API — ... perdido`.** CentralOps was stopped for more than 7 days; the older content no longer exists in the API. To recover it, use Purview audit search (portal or Graph).

**Many `AF429`.** The tenant is at the request limit. Another tool using the same API without `PublisherIdentifier` shares the base quota; CentralOps already uses the dedicated quota.

## Known limitations {#limitações-conhecidas}

- **Commercial cloud only.** GCC, GCC High, and DoD use other hosts (`manage-gcc.office.com`, `manage.office365.us`, `manage.protection.apps.mil`) and are not yet supported.
- **Client Secret only.** Microsoft's documentation shows the v1 token flow with a certificate; CentralOps uses client credentials v2 with a secret and the `https://manage.office.com/.default` scope, the path used by the market's SIEM connectors. Certificates are not yet supported.
- Microsoft's latency (the event only becomes a blob tens of minutes later) does not show up in the Pipeline health lag indicator.
- Gaps older than 7 days cannot be recovered by this integration (see [License and cost](#licença-e-custo)).
- `Audit.General` workloads without a specific rule come out as API Activity with the verb `Other`; the detail stays in `raw`.
