---
sidebar_position: 6
title: Microsoft Defender
description: Connect Microsoft Defender to CentralOps to collect incidents and alerts, with an Azure AD app and API permissions, and run advanced hunting with KQL.
---

# Microsoft Defender

Connect CentralOps to your **Microsoft Defender** to automatically collect incidents and alerts, normalize them, and make them available for search, investigation, and correlation with your other security sources. You can also run live searches (advanced hunting with KQL) directly from the platform in a federated way.

## When to use it {#quando-usar}

- **Centralize Microsoft EDR/XDR incidents and alerts.** You use Microsoft Defender for endpoint protection and want to bring the detections into CentralOps and analyze them alongside your other security sources.
- **Correlate threats across vendors.** Cross-reference Defender incidents with events from Sophos, CrowdStrike, Wazuh, and other integrations to investigate an incident end to end.
- **Run live hunts with KQL (Kusto Query Language).** Use the **Detect → Federated search** menu to write KQL queries, run advanced hunting, and collect results without leaving CentralOps.
- **Forward to SIEM and data lake.** Once collected, Defender events follow the routing rules to your destinations (Sentinel, Splunk, S3), letting you alert and respond centrally.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **Operator or higher:** runs live searches and detection triage (**Detect -> Federated search** and **Detect -> Detections** menus).
- **Other roles:** view the incidents and alerts already collected (**Detect -> Saved queries** screen).

## Prerequisites {#pré-requisitos}

Before you start, make sure you have:

- **Administrator** access in your organization's **Azure AD** (Entra ID), to register an application and generate credentials.
- **Administrator** access in **CentralOps**, to create the integration.
- **API permissions in Microsoft Graph** for the registered application:
  - `SecurityAlert.Read.All` and `SecurityIncident.Read.All`, to collect alerts and incidents.
  - `ThreatHunting.Read.All`, for live searches with KQL. The first two are not enough to run KQL.
- For KQL searches, a **Defender license with advanced hunting**, such as Defender for Endpoint Plan 2. [Defender for Business does not include it](https://learn.microsoft.com/en-us/defender-business/mdb-overview): with that license, CentralOps collects alerts and incidents but cannot run KQL.

## Step 1: Register an application in Azure AD {#passo-1-registrar-uma-aplicação-no-azure-ad}

These steps are done in Azure, not in CentralOps.

1. Go to the **Azure Portal** (`https://portal.azure.com`).
2. Navigate to **Azure Active Directory** → **App registrations**.
3. Click **+ New registration**.
4. Fill in the details:
   - **Name:** a descriptive name, for example **CentralOps Defender Integration**.
   - **Supported account types:** choose **Accounts in this organizational directory only** (your organization).
5. Click **Register**.
6. Note the **Application (client) ID** and the **Directory (tenant) ID**. You will need them in Step 3.

## Step 2: Generate the application secret {#passo-2-gerar-o-segredo-da-aplicação}

1. In the App Registration you created, open the **Certificates & secrets** section.
2. On the **Client secrets** tab, click **+ New client secret**.
3. Give it a description, for example **CentralOps**.
4. Choose the expiration date (1 or 2 years is recommended).
5. Click **Add**.

:::warning[Copy the secret right away]
The **Client Secret** (Value) is shown only once. Copy it and store it somewhere safe (a password manager or secrets vault). If you lose it, you will need to generate a new one.
:::

6. Note the secret value.

## Step 3: Grant API permissions {#passo-3-conceder-permissões-de-api}

Still in the App Registration:

1. Open the **API permissions** section.
2. Click **+ Add a permission**.
3. Choose **Microsoft Graph**.
4. Select **Application permissions** — **not delegated**.
5. In the search box, look for and select the required permissions:
   - `SecurityAlert.Read.All` — to read alerts.
   - `SecurityIncident.Read.All` — to read incidents.
   - `ThreatHunting.Read.All` — to run KQL searches (Step 6). It is read-only, but it opens Defender telemetry: device and account activity and email records. If you only want to collect alerts and incidents, do not grant it.
6. Click **Add permissions**.
7. Back in **API permissions**, click **Grant admin consent for [your organization]** and confirm.

The permissions status should turn green, indicating consent was granted.

## Step 4: Create the integration in CentralOps {#passo-4-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click **Add integration**.
3. Choose **Microsoft Defender** from the platform list and continue.
4. Fill in the form fields:

   | Field | What to enter |
   |---|---|
   | Name | A name to identify this connection, for example "Microsoft Defender - Production". |
   | Tenant ID | The Directory (tenant) ID copied in Step 1. |
   | Client ID | The Application (client) ID copied in Step 1. |
   | Client Secret | The secret value generated in Step 2. |

5. Use the **test the connection** option. CentralOps validates the credentials and checks that it can reach Microsoft Defender. If an error appears, check:
   - Tenant ID, Client ID, or Client Secret typed incorrectly.
   - API permissions not granted or not consented in Azure AD.
   - The registered application is in the correct Azure AD.
6. Save the integration. The credentials are stored encrypted and the integration enters the state of waiting for the first collection.

## Step 5: Follow the first collection {#passo-5-acompanhar-a-primeira-coleta}

The first collection happens automatically, a few minutes after you save. Follow the status on the integration's own screen, under **Collect -> Integrations**.

When there are recent incidents or alerts in Defender:

- The integration status changes to active and the health indicator turns green.
- Events become searchable at the destination where your routes send them.

If nothing appears after a few minutes, see the [Troubleshooting](#solução-de-problemas) section below.

## Step 6 (optional): Run live searches with KQL {#passo-6-opcional-executar-buscas-ao-vivo-com-kql}

From the integration you created, you can run **advanced hunting** (live searches with KQL) directly in CentralOps, without opening the Azure portal.

:::warning[Permission for KQL]
The search requires the Microsoft Graph `ThreatHunting.Read.All` permission, [according to Microsoft](https://learn.microsoft.com/en-us/graph/api/security-security-runhuntingquery). If the integration already exists without it, add the permission to the same application and click **Grant admin consent** again (Step 3). The secret stays the same.
:::

1. Go to **Detect -> Federated search**.
2. Select **Microsoft Defender** as the platform.
3. Choose the **KQL** dialect.
4. Write your KQL query (for example, `DeviceProcessEvents | where FileName == "cmd.exe" | limit 100`).
5. Set the time window (up to 30 days).
6. Click **Run**. CentralOps runs the search in Defender and shows the results.

:::note[KQL syntax]
The syntax follows Microsoft Defender's Kusto Query Language exactly. For details and examples, see the [official KQL documentation](https://learn.microsoft.com/en-us/azure/data-explorer/kusto/query/).
:::

## What is collected {#o-que-é-coletado}

Each Defender incident and alert arrives in CentralOps with information such as:

| Information | Example |
|---|---|
| Incident identifier | `incident-123` |
| State | Active, resolved |
| Severity level | Critical, high, medium, low, informational |
| Title | `Suspected Windows Defender Tampering` |
| Affected devices | `workstation-01`, `server-02` |
| Users involved | `user@domain.com` |
| Date and time | `2026-05-15T14:30:00Z` |

CentralOps converts this data to the platform's standardized format, so Defender incidents can be searched and correlated with your other sources. If a field cannot be converted, the event goes to **Quarantine** (**Normalize -> Quarantine** menu), where you can review and reprocess it.

## Query capabilities {#capacidades-de-consulta}

The Microsoft Defender integration supports:

| Capability | Details |
|---|---|
| **Advanced hunting (KQL)** | Dialect: KQL (Kusto Query Language) |
| **Execution mode** | Live (synchronous) |
| **Maximum time window** | 30 days |
| **Rate limit** | ~45 requests per minute (Graph limit) |
| **Specification** | Passthrough (direct KQL) or Sigma (detection rules in YAML) |

These capabilities are visible in **Detect -> Federated search**, in the integration selector.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| "Authentication failed" error when testing the connection | Client ID or Client Secret incorrect, or permissions not granted | Check in Azure AD: the Client ID is correct, the secret has not expired, and admin consent was granted for the permissions. Generate a new secret if needed. |
| "Permission denied" error (access denied) | API permissions not granted or insufficient | In Azure AD, under **API permissions**, confirm that `SecurityAlert.Read.All` and `SecurityIncident.Read.All` are present and with consent granted (green icon). To run KQL, also confirm `ThreatHunting.Read.All`. |
| Collection works, but the KQL search fails with HTTP 403 | The `ThreatHunting.Read.All` permission, or its consent, is missing | Add the permission and grant admin consent (Step 3). If both are in place, check whether the Defender license includes advanced hunting. |
| No events appearing | There are no recent incidents or alerts in Defender, or the event went to quarantine | Check in the Defender console whether there are recent incidents/alerts. If there are, wait a few minutes. If nothing still appears in **Detect -> Saved queries**, check the **Normalize -> Quarantine** screen. |
| "connection refused" connection error | Incorrect host or port (unlikely — Graph is online) | Confirm that your network allows outbound connections to `graph.microsoft.com` on port 443 (HTTPS). If the block is by firewall, ask for an exception. |
| KQL search returns "Query syntax error" | Invalid KQL syntax | Check the syntax in [Microsoft Defender Advanced Hunting](https://security.microsoft.com/advanced-hunting) before copying it to CentralOps. Common errors: missing `\|` between operators, wrong table names. |
| KQL search stays "Pending" for a long time | Graph rate limit was reached (45/min) | Wait a few minutes and try again. If you need to run many queries, stagger them. For a permanent increase, talk to Microsoft support. |
| Integration stopped due to a token error | Automatic access renewal failed | CentralOps tries to renew the token on its own. If it keeps failing, check the secret's validity in Azure AD (it may have expired). Generate a new secret and update the integration, then test the connection. |

## Next steps {#próximos-passos}

- **Are events showing up?** See the [Dashboard](../operations/dashboard.md).
- **Something in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Run live searches?** Federated search queries the destinations without moving the data and is an Enterprise edition feature. See [Community vs Enterprise](/centralops/editions/community-vs-enterprise).
- **Add another vendor?** See the [Integrations overview](./overview.md).
