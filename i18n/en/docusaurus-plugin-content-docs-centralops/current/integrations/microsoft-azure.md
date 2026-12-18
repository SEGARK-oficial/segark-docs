---
sidebar_position: 5
title: Microsoft Azure
description: Collect the Activity Log, Entra ID sign-ins, and resource logs from Key Vault, AKS, Azure SQL, and Storage, reading from a Log Analytics workspace or from Event Hubs.
---

# Microsoft Azure

Connect Azure to CentralOps to collect, with a single integration and a single credential, three security flows:

- the **Activity Log** of every subscription you allow (the control plane: who changed what, where);
- the **Microsoft Entra ID logs**, including **non-interactive**, **service principal**, and **managed identity** sign-ins;
- the **resource logs** of the resources that hold sensitive data: Key Vault, AKS, Azure SQL, Storage, and others.

Azure delivers these logs through *diagnostic settings*, and CentralOps reads from one of two destinations, your choice:

- a **Log Analytics workspace**: if your diagnostic settings already go to a workspace, all three flows come from it, with no new infrastructure;
- an **Event Hub**: the queue that SIEMs usually use to pull logs out of Azure. In this mode the Activity Log is read directly from the Azure Monitor API.

## When to use it {#quando-usar}

- **Watch privilege in Azure.** Who received `Owner` or `User Access Administrator`, who created or deleted a resource, who ran `listKeys` on a storage account, who touched an NSG, policy, or resource lock.
- **Close the Entra ID blind spot.** Graph v1.0 ([Microsoft Entra ID](./microsoft-entra-id.md) integration) only delivers the **interactive** sign-in. Stolen tokens, *password spray* against legacy protocols, and service principal abuse show up in the **non-interactive** and **service principal** sign-ins, which only come out through a diagnostic setting.
- **Know who ran a command inside a VM through Azure.** Run Command (portal, `az vm run-command`), Custom Script Extension, and `az aks command invoke` run code as `SYSTEM`/`root` without RDP or SSH. See [Run Command: what comes and what does not](#run-command-o-que-vem-e-o-que-não-vem).
- **Know who read the secret.** Reading and listing secrets, keys, and certificates in Key Vault, with who read them and from where.
- **See Kubernetes (AKS) administrative events.** `kubectl exec` in production, `ClusterRoleBinding` to `cluster-admin`, secret reads.
- **Monitor Azure SQL.** Consecutive failed logins, `GRANT`, `CREATE USER`, DDL.

## How it works {#como-funciona}

The integration's **Source** field decides where the streams read from:

```
Modo workspace (Fonte = Workspace ID do Log Analytics)

Assinaturas ─diagnostic setting─┐
Entra ID    ─diagnostic setting─┼─► Log Analytics workspace ──API de consulta (KQL)──► activity, entra, resource
Recursos    ─diagnostic setting─┘

Modo Event Hubs (Fonte = namespace do Event Hubs)

Assinaturas ──────── API do Azure Monitor (polling, papel de leitura) ─────────────► stream activity
Entra ID   ─diagnostic setting─► Event Hub centralops-entra    ──Kafka (OAuth)──► stream entra
Recursos   ─diagnostic setting─► Event Hub centralops-resource ──Kafka (OAuth)──► stream resource
```

| Stream | Source in workspace mode | Source in Event Hubs mode | What arrives | OCSF class |
|---|---|---|---|---|
| `activity` | `AzureActivity` table | Azure Monitor REST API (`eventtypes/management/values`), on **every subscription the app sees** | Activity Log: Administrative, Security (Defender for Cloud alerts), Policy, ServiceHealth, Recommendation, Autoscale, ResourceHealth categories | API Activity (6003) |
| `entra` | `SigninLogs`, `AADNonInteractiveUserSignInLogs`, `AADServicePrincipalSignInLogs`, `AADManagedIdentitySignInLogs`, `AuditLogs`, `AADProvisioningLogs`, `ADFSSignInLogs`, and the Identity Protection risk tables | Event Hub `centralops-entra` | Sign-ins (interactive, non-interactive, service principal, and managed identity), `AuditLogs`, and the other Entra categories | Sign-in → Authentication (3002); account change → Account Change (3001); rest of AuditLogs → API Activity (6003) |
| `resource` | `AzureDiagnostics`, `AZKVAuditLogs`, `AKSAudit`, `AKSAuditAdmin`, `StorageBlobLogs`, `StorageFileLogs`, `StorageQueueLogs`, `StorageTableLogs`, `SQLSecurityAuditEvents` | Event Hub `centralops-resource` | Resource logs: `AuditEvent` (Key Vault), `kube-audit`/`kube-audit-admin` (AKS), `SQLSecurityAuditEvents` (Azure SQL), `StorageRead`/`StorageWrite`/`StorageDelete`, and any other category | See [What is collected](#o-que-é-coletado) |

- **The mapping is the same in both sources.** Each workspace row is converted to the shape of the record the diagnostic setting would publish to the Event Hub (or that the Activity Log API would return). The same event gives the same OCSF, wherever it comes from.
- **A stream without a source shows up with an error, not as healthy.** With nothing in the **Source** field, `entra` and `resource` fail with the instruction on what to configure. In workspace mode, a stream whose tables received nothing in the last 7 days also fails, saying which diagnostic setting is missing. As soon as logs start arriving, it returns to normal on its own.
- **In Event Hubs mode, a hub that does not exist = stream turned off.** Create only the hubs for the flows you want.
- **In Event Hubs mode, the scope of `activity` is RBAC**: CentralOps reads the subscriptions where the app has the role from [Step 1](#passo-1-modo-event-hubs-criar-o-app-e-dar-o-papel-de-leitura), **at the subscription scope**. Assign the role at a *management group* to also cover subscriptions created later.

### Which source to choose {#qual-fonte-escolher}

| | Log Analytics workspace | Event Hubs |
|---|---|---|
| Use when | Diagnostic settings already go to a workspace (the common case for those who use Microsoft Sentinel or Azure Monitor) | You do not want to pay for Log Analytics ingestion, or you already export to a SIEM via Event Hub |
| New infrastructure | None | A Standard namespace and two hubs |
| App role | **Log Analytics Reader** on the workspace | **Monitoring Reader** on the subscription and **Azure Event Hubs Data Receiver** on the namespace |
| Typical delay | Log Analytics ingestion's: seconds to a few minutes, sometimes more | Seconds after Azure publishes |
| History | First collection: last 24 h. Backfill: whatever the workspace retains | First collection: whatever the hub retains (up to 7 days) |
| Cost in Azure | Workspace ingestion and retention (which you already pay for). Querying Analytics-plan tables is not charged | Event Hubs namespace |

:::info[Diagnostic setting destinations]

Diagnostic settings export to three destinations: Log Analytics, Storage Account, and Event Hub. CentralOps reads two of them. From the workspace, it reads through the query API, authenticating with the app's token. From the Event Hub, it reads through the **Kafka endpoint** (port 9093), also with an Entra ID token and no connection string. **Storage Account is not read.** If your log storage account receives diagnostic settings, point those diagnostic settings also to the workspace or to the Event Hub.

:::

## What to collect: security analysis {#o-que-coletar-análise-de-segurança}

Turning everything on is expensive and buries the signal. The table below orders the sources by what they reveal about a real attack, with the expected volume. Start with the priority **1** ones.

| Priority | Source | Stream | What it catches | Volume |
|---|---|---|---|---|
| 1 | **Activity Log** | `activity` | Privilege escalation (`roleAssignments/write`), `listKeys`/`regenerateKey` on storage and Cosmos DB, command execution on a VM (Run Command, Custom Script Extension), VM creation for mining, diagnostic setting turned off (the attacker erasing their tracks), resource deletion, Defender for Cloud alerts | Low |
| 1 | **Entra `SignInLogs` + `NonInteractiveUserSignInLogs`** | `entra` | *Password spray*, MFA *fatigue*, *token replay* (stolen session used from another country), legacy protocol | High: non-interactive is usually 5 to 10 times the interactive |
| 1 | **Entra `AuditLogs`** | `entra` | New admin (`Add member to role`), new credential on an app or service principal (classic persistence), app consent, Conditional Access change, password reset | Low |
| 1 | **Entra `ServicePrincipalSignInLogs` + `ManagedIdentitySignInLogs`** | `entra` | Leaked app secret being used from outside; managed identity used outside the pattern | Medium |
| 1 | **Key Vault `AuditEvent`** | `resource` | Mass secret reads (`SecretGet`/`SecretList`), repeated access denied, `SecretPurge`, `KeyDecrypt` by a new identity | Medium |
| 2 | **AKS `kube-audit-admin`** | `resource` | `kubectl exec`/`attach`, cluster RBAC, workload `create`/`delete`. Does not include `get`/`list` | Medium |
| 2 | **Azure SQL `SQLSecurityAuditEvents`** | `resource` | Brute force on the database, `GRANT`, `CREATE USER`, DDL | Depends on the audited action group |
| 2 | **Entra `RiskyUsers`, `UserRiskEvents`, `RiskyServicePrincipals`** | `entra` | Identity Protection detections (requires Entra ID P2) | Low |
| 3 | **AKS `kube-audit`** (full) | `resource` | Everything in `kube-audit-admin` plus secret reads (`get secrets`) | **Very high**: turn it on only on a critical cluster |
| 3 | **Storage `StorageDelete`/`StorageWrite`** | `resource` | Data exfiltration and destruction on sensitive accounts (backup, customer data) | High: turn on per account, not for all |
| 3 | **Azure Firewall** (`AZFWNetworkRule`, `AZFWApplicationRule`) | `resource` | Outbound to an unusual destination, C2 | High |

Do not send:

- **The subscription Activity Log to a hub** (Event Hubs mode). The `activity` stream already reads it through the API. Sending it to a hub too produces each event twice, in different formats, and dedupe cannot merge the two. In workspace mode it is the opposite: the Activity Log **must** go to the workspace (Step 4).
- **Metrics** (`AllMetrics`). They are performance numbers, not security events.

## Integration security {#segurança-da-integração}

This integration gives CentralOps the right to **read** security logs from your Azure. It was designed so that this right is as small as possible and so that nothing CentralOps stores allows changing your environment.

**Read-only, and only logs.**

- On the workspace, the role is **Log Analytics Reader**: querying the tables. The only call is the Log Analytics API query `POST`, which changes nothing. Do **not** grant *Log Analytics Contributor*: it is a write role and includes installing an extension on a VM, which runs code on it.
- The Activity Log role, in Event Hubs mode, is read-only (Monitoring Reader, or the minimal custom role from Step 1, which only reads events). No collector code path does `PUT`, `POST`, or `DELETE` on ARM.
- On the Event Hub, the role is **Azure Event Hubs Data Receiver**: reading messages. It cannot publish, delete, or change the hub.
- **The storage account key is not used.** CentralOps does not read Storage Account and does not need its key.

**No shared key.** CentralOps does **not** receive the Event Hubs connection string (`SharedAccessKey`). The same app registration authenticates to ARM and, via OAuth, to the Event Hubs Kafka endpoint. Revoking access is removing a role in RBAC or deleting the app's secret, without rotating a namespace key used by other systems.

**What CentralOps stores:** Tenant ID, Client ID, and the source (Workspace ID or namespace name) in plain text; the **Client Secret encrypted** in the integration's credential vault (the same one used by the other vendors). The secret never comes back to the screen, not even in the connection test: when Entra rejects the credential, CentralOps shows only the error code (e.g., `invalid_client (AADSTS7000215)`).

**Closed network surface.** The Entra token works as the app's identity. For that reason the collector:

- only accepts a namespace ending in `.servicebus.windows.net` (a mistyped or malicious namespace does not receive the token);
- only accepts a GUID as the Workspace ID, which becomes the path of `https://api.loganalytics.io/v1/workspaces/<id>`; what comes from the cursor only enters the KQL query in the exact date and hash format that the API itself returns;
- only follows the pagination `nextLink` if it points to `https://management.azure.com`;
- does not follow redirects on any call;
- validates the Tenant ID and Client ID before building them into the login URL.

**Required network egress** from the CentralOps workers:

| Destination | Port | What for |
|---|---|---|
| `login.microsoftonline.com` | 443 | Entra token |
| `management.azure.com` | 443 | Activity Log, subscription list, and role check (Event Hubs mode) |
| `api.loganalytics.io` | 443 | Workspace query (workspace mode) |
| `<namespace>.servicebus.windows.net` | **9093** | Event Hubs via Kafka (Event Hubs mode) |

If the Event Hubs namespace has a firewall (IP rules or *private endpoint*), allow the CentralOps egress IP.

**Secret rotation.** An app registration secret expires (the `az ad sp create-for-rbac` default is 1 year). Before it expires, create a new secret, update the integration's *Client Secret* field, and only then delete the old one. An expired secret shows up as an authentication error on the integration and in **Pipeline Health**.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In Azure:**
  - creating the app registration requires *Application Administrator* (or *Cloud Application Administrator*) in Entra ID;
  - assigning a role requires *Owner* or *User Access Administrator* at the scope (subscription or management group);
  - configuring the Entra ID diagnostic setting requires *Security Administrator*;
  - configuring a resource diagnostic setting requires *Monitoring Contributor* on the resource.

## Prerequisites {#pré-requisitos}

- **Administrator** access in CentralOps.
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) signed in (`az login`) with the permissions above, or the portal's Cloud Shell.
- A source for the logs:
  - **workspace mode:** a **Log Analytics workspace** that receives (or will receive) the diagnostic settings;
  - **Event Hubs mode:** an **Event Hubs namespace in the Standard tier or above**. The Basic tier has no Kafka endpoint.
- To export Entra ID sign-ins, to any destination: a **Microsoft Entra ID P1 or P2** license on the tenant. The portal refuses sign-in export without it. Without the license, `AuditLogs` can still be exported.

In the commands below, replace `MG_ID` with the management group ID (or use a subscription), `RG` with the Event Hubs resource group, `NS` with the namespace name, and `WS_RG`/`WS_NOME` with the workspace's resource group and name.

## Step 1 (workspace mode): Create the app and grant read on the workspace {#passo-1-modo-workspace-criar-o-app-e-dar-leitura-no-workspace}

```bash
az ad sp create-for-rbac --name centralops-coletor --skip-assignment

WS_RESOURCE_ID=$(az monitor log-analytics workspace show -g "$WS_RG" -n "$WS_NOME" --query id -o tsv)
az role assignment create --assignee APP_ID --role "Log Analytics Reader" --scope "$WS_RESOURCE_ID"

# O Workspace ID que vai no campo Fonte (um GUID, não o nome do workspace):
az monitor log-analytics workspace show -g "$WS_RG" -n "$WS_NOME" --query customerId -o tsv
```

The output of the first command includes the Tenant ID (`tenant`), the Client ID (`appId`), and the Client Secret (`password`). Save the `password`: it is not shown again. The Workspace ID is also in the portal, on the workspace's **Overview** page.

In workspace mode the app does **not** need a role on the subscription: the Activity Log is read from the `AzureActivity` table. Continue to [Step 3](#passo-3-exportar-os-logs-do-entra-id) and [Step 4](#passo-4-exportar-o-activity-log-e-os-resource-logs) only if those logs do not yet go to the workspace.

## Step 1 (Event Hubs mode): Create the app and grant the read role {#passo-1-modo-event-hubs-criar-o-app-e-dar-o-papel-de-leitura}

```bash
MG_ID=meu-management-group

az ad sp create-for-rbac --name centralops-coletor \
  --role "Monitoring Reader" \
  --scopes "/providers/Microsoft.Management/managementGroups/$MG_ID"
```

The output includes the three values for the integration:

| Output | Field in CentralOps |
|---|---|
| `tenant` | Tenant ID |
| `appId` | Client ID |
| `password` | Client Secret |

Save the `password` now: it is not shown again.

:::tip[Minimal role: only read events]

*Monitoring Reader* reads any configuration (`*/read`), not just logs. For the app to see **only** the Activity Log, create a custom role and use it instead:

```bash
cat > centralops-activity-reader.json <<EOF
{
  "Name": "CentralOps Activity Log Reader",
  "Description": "Le o Activity Log e lista as assinaturas. Nada mais.",
  "Actions": [
    "Microsoft.Insights/eventtypes/values/read",
    "Microsoft.Resources/subscriptions/read"
  ],
  "AssignableScopes": ["/providers/Microsoft.Management/managementGroups/$MG_ID"]
}
EOF
az role definition create --role-definition centralops-activity-reader.json
az role assignment create --assignee APP_ID \
  --role "CentralOps Activity Log Reader" \
  --scope "/providers/Microsoft.Management/managementGroups/$MG_ID"
```

:::

Without a management group, replace the scope with `/subscriptions/ID_DA_ASSINATURA` and repeat for each subscription.

## Step 2 (Event Hubs mode): Event Hubs namespace and hubs {#passo-2-modo-event-hubs-namespace-e-hubs-do-event-hubs}

Skip this step in workspace mode, or if for now you only want the Activity Log.

```bash
RG=rg-seguranca
NS=ns-seguranca-centralops   # 6 a 50 caracteres; letras, números e hífen
LOCAL=brazilsouth

az eventhubs namespace create -g "$RG" -n "$NS" -l "$LOCAL" --sku Standard

for HUB in centralops-entra centralops-resource; do
  az eventhubs eventhub create -g "$RG" --namespace-name "$NS" -n "$HUB" \
    --partition-count 4 --cleanup-policy Delete --retention-time-in-hours 168
done

# O CentralOps só LÊ: papel Data Receiver no namespace.
NS_ID=$(az eventhubs namespace show -g "$RG" -n "$NS" --query id -o tsv)
az role assignment create --assignee APP_ID \
  --role "Azure Event Hubs Data Receiver" --scope "$NS_ID"
```

- **Retention:** 168 hours (7 days) is the Standard maximum. It is how long CentralOps can stay down without losing logs.
- **Partitions:** 4 serves most tenants. On Standard the number is only set at creation; for a tenant with a high volume of non-interactive sign-ins, use 8 to 16.
- **Use a namespace dedicated** to CentralOps. That way the app's role does not reach application hubs.

:::note[The namespace key stays in Azure]

The diagnostic setting publishes to the hub using a shared access rule of the namespace (`RootManageSharedAccessKey` or a rule with Manage, Send, and Listen). This key is used **by Azure Monitor, inside Azure**, and is never given to CentralOps.

:::

## Step 3: Export the Entra ID logs {#passo-3-exportar-os-logs-do-entra-id}

1. In the [Microsoft Entra admin center](https://entra.microsoft.com), go to **Identity → Monitoring & health → Diagnostic settings** and click **Add diagnostic setting**.
2. Select the categories. Recommended to start: `AuditLogs`, `SignInLogs`, `NonInteractiveUserSignInLogs`, `ServicePrincipalSignInLogs`, `ManagedIdentitySignInLogs`. With Entra ID P2, add `RiskyUsers` and `UserRiskEvents`.
3. Under **Destination details**:
   - **workspace mode:** select **Send to Log Analytics workspace** and choose the integration's workspace;
   - **Event Hubs mode:** select **Stream to an event hub**, choose the subscription, the namespace `NS`, the hub **`centralops-entra`**, and the namespace's access rule.
4. Save. The first records arrive in a few minutes.

If you already use the [Microsoft Entra ID](./microsoft-entra-id.md) (Graph) integration, it becomes redundant for sign-in and audit: the `entra` stream delivers the same content and more. Disable one of the two so you do not count the same login twice.

## Step 4: Export the Activity Log and the resource logs {#passo-4-exportar-o-activity-log-e-os-resource-logs}

**Workspace mode.** The subscription Activity Log and the resource logs go to the workspace. For the Activity Log (repeat per subscription):

```bash
az monitor diagnostic-settings subscription create --name centralops \
  --subscription ID_DA_ASSINATURA --location brazilsouth \
  --workspace "$WS_RESOURCE_ID" \
  --logs '[{"category":"Administrative","enabled":true},{"category":"Security","enabled":true},{"category":"Policy","enabled":true},{"category":"Alert","enabled":true},{"category":"ServiceHealth","enabled":true},{"category":"ResourceHealth","enabled":true},{"category":"Recommendation","enabled":true},{"category":"Autoscale","enabled":true}]'
```

For the resource logs, use the same commands as the Event Hubs mode below, replacing `--event-hub centralops-resource --event-hub-rule "$RULE_ID"` with `--workspace "$WS_RESOURCE_ID" --export-to-resource-specific true`. The per-resource tables (`AZKVAuditLogs`, `AKSAudit`, `StorageBlobLogs`) are recommended; the legacy `AzureDiagnostics` table is also read. On Azure SQL, replace the Event Hub parameters with `--log-analytics-target-state Enabled --log-analytics-workspace-resource-id "$WS_RESOURCE_ID"`.

**Event Hubs mode.** All the resource logs go to the **`centralops-resource`** hub. The Activity Log does not go to any hub: the `activity` stream reads it through the API. The access rule is the namespace's:

```bash
RULE_ID=$(az eventhubs namespace authorization-rule show -g "$RG" --namespace-name "$NS" \
  -n RootManageSharedAccessKey --query id -o tsv)
```

**Key Vault** (every vault with production secrets):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az keyvault show -n MEU_COFRE --query id -o tsv)" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"AuditEvent","enabled":true}]'
```

**AKS** (`kube-audit-admin` leaves out `get`/`list`; switch to `kube-audit` only on a critical cluster):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az aks show -g RG_DO_AKS -n MEU_AKS --query id -o tsv)" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"kube-audit-admin","enabled":true},{"category":"guard","enabled":true}]'
```

**Azure SQL** (server-level auditing, which applies to all of its databases):

```bash
az sql server audit-policy update -g RG_DO_SQL -n MEU_SERVIDOR \
  --state Enabled --event-hub-target-state Enabled \
  --event-hub-authorization-rule-id "$RULE_ID" --event-hub centralops-resource
```

The default action group of Azure SQL auditing includes successful login, failed login, and all *batches*. On a busy database, *batch* is high volume: consider restricting the action groups (`--actions`) to `FAILED_DATABASE_AUTHENTICATION_GROUP`, `SUCCESSFUL_DATABASE_AUTHENTICATION_GROUP`, `DATABASE_PERMISSION_CHANGE_GROUP`, `DATABASE_PRINCIPAL_CHANGE_GROUP`, and `SCHEMA_OBJECT_CHANGE_GROUP`.

**Storage** (sensitive accounts only; the resource is the blob service, not the account):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az storage account show -n MINHA_CONTA --query id -o tsv)/blobServices/default" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"StorageWrite","enabled":true},{"category":"StorageDelete","enabled":true}]'
```

:::tip[At scale: Azure Policy]

So you do not depend on someone remembering to turn on logging on every new vault or cluster, use the built-in Azure Policy definitions of the type *Deploy Diagnostic Settings for … to Event Hub* or *… to Log Analytics workspace* (there are versions for Key Vault, AKS, SQL, and others), assigned at the management group with the `DeployIfNotExists` effect.

:::

## Step 5: Create the integration in CentralOps {#passo-5-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Microsoft Azure** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Tenant ID | The `tenant` from Step 1 (directory GUID). |
   | Client ID | The `appId` from Step 1. |
   | Client Secret | The `password` from Step 1. |
   | Source | **Workspace mode:** the **Workspace ID** (GUID) from Step 1. It is not the workspace name, nor that of a storage account. **Event Hubs mode:** the `NS` from Step 2 (accepts `ns`, `ns.servicebus.windows.net`, or `sb://ns.servicebus.windows.net/`). |

3. Click **test the connection**. The test reads no events and shows the state of each stream:
   - `activity: ok (630 linha(s) em 7 dias: AzureActivity)` (workspace mode): how many rows of each stream the workspace received in the last week.
   - `entra: sem dados no workspace em 7 dias. …` (workspace mode): that flow's diagnostic setting does not yet point to the workspace. The message says which one to create.
   - `sem leitura no workspace` / `workspace … não encontrado`: the *Log Analytics Reader* role is missing, or the Source field does not have the right Workspace ID.
   - `activity: ok (N assinatura(s))` (Event Hubs mode): the app sees N subscriptions and reads the Activity Log at their scope.
   - `activity: o app enxerga N assinatura(s), mas só tem papel em recursos dentro delas` (Event Hubs mode): the role was given on a resource (for example, on the workspace), not on the subscription. The listing shows the subscription, but the Activity Log API would only return the events of those resources. Assign the Step 1 role on the subscription, or use workspace mode.
   - `activity: nenhuma assinatura visível`: the Step 1 role is missing (or it is still propagating, which takes a few minutes).
   - `entra/resource: sem fonte`: the Source field is empty.
   - `entra: ok` / `resource: ok` (Event Hubs mode): the hub exists and the app can connect.
   - `não existe (stream desligado)`: the hub was not created. Normal if you do not want that flow.
   - `Event Hubs (...): inacessível`: Basic tier, port 9093 blocked on egress, namespace firewall, or *Data Receiver* role missing.
   - `O Entra recusou a credencial: …`: wrong Tenant ID, Client ID, or secret, or expired secret. The `AADSTS` code says which (e.g., `AADSTS7000215` = invalid secret; `AADSTS700016` = app not found in the tenant).

   The test fails if no stream is usable.

4. Save. `activity` runs every 5 minutes; `entra` and `resource`, every 2 minutes.

## What is collected {#o-que-é-coletado}

Each event arrives normalized to OCSF 1.8, with the original Azure record preserved in `raw`. `cloud.provider` = `Azure`.

In workspace mode, `raw` is the row converted to the shape of the Event Hub record (or of the Activity Log API), with the source table name in `logAnalyticsTable`. The conversion fixes what the workspace alters: `OperationNameValue` comes in UPPERCASE in `AzureActivity` and goes back to its original case (rules that compare `api.operation` remain valid); `Start`/`Success`/`Accept` go back to `Started`/`Succeeded`/`Accepted`; the `TenantId` of the tables, which is the **workspace** ID, is replaced with the Entra tenant.

**Activity Log (`activity`)**

- `activity_id` by the suffix of `operationName`: `/write` → Update, `/delete` → Delete, `/read` → Read, `/action` (e.g., `listKeys`, `regenerateKey`) → Other. A *write* in ARM creates **or** replaces the resource; OCSF has no "upsert", so it comes out as Update.
- `status_id`: `Succeeded` → Success; `Failed`/`Canceled` → Failure; `Started`/`Accepted` → Other. An operation generates two events (start and end) with different `eventDataId`.
- `severity_id` by `level`: Informational → 1, Warning → 2, Error → 3, Critical → 4.
- `actor.user.name` = `caller` (UPN or service principal appId); `actor.user.email_addr` = UPN; `actor.app_uid` = appId of the client used (portal, CLI, Terraform...); `src_endpoint.ip` = caller's IP.
- `api.operation` = `operationName` (e.g., `Microsoft.Authorization/roleAssignments/write`); `resources[0].uid` = resource ID; `cloud.account.uid` = subscription; `cloud.org.uid` = tenant.
- The assigned role and the principal that received it stay in `properties.requestbody` in `raw`.

**Entra ID (`entra`)**

- Sign-ins (interactive, non-interactive, service principal, managed identity, AD FS) → **Authentication / Logon**. `status_id` = Failure when `resultType` ≠ `0`, with `status_code` = AADSTS code (e.g., `50126` wrong password, `50074` MFA required). `user` = who signed in (the service principal, in the SP case). `is_mfa` = the login required MFA. `severity_id` = Identity Protection risk at the time of login (`low` → 2, `medium` → 3, `high` → 4). `src_endpoint.location` = city and country; `service.name` = app accessed; `device.os.name` = device operating system.
- Account `AuditLogs` → **Account Change**, with `user` = **the account changed** and `actor` = **who changed it**: password reset (Password Reset), password change, enable/disable, create/delete user, join a role (Attach Policy), leave a role (Detach Policy).
- Other `AuditLogs` (application, service principal, group, Conditional Access) → **API Activity**, by `operationType` (Add → Create, Update → Update, Delete → Delete, others → Other). `api.operation` = `activityDisplayName` (e.g., `Add service principal credentials`).

**Resource logs (`resource`)**

- **Key Vault** (`AuditEvent`) → API Activity by the operation verb: `SecretGet`/`SecretList`/`VaultGet` → Read; `SecretSet`/`KeyUpdate` → Update; `KeyCreate`/`KeyImport` → Create; `SecretDelete`/`SecretPurge` → Delete; `KeyDecrypt`/`KeySign`/`KeyWrapKey` → Other. `status_id` = Failure when HTTP is 4xx/5xx (e.g., 403 access denied). `actor` = UPN or appId from the token.
- **AKS** (`kube-audit*`) → API Activity by the Kubernetes `verb`. The `log` field comes from Azure as JSON text; CentralOps decodes it so the mapping sees `verb`, `user`, `objectRef`. `api.operation` = verb + resource + sub-resource (e.g., `create pods exec`); `http_request.url.url_string` = `requestURI`; `actor` = Kubernetes user.
- **Azure SQL** (`SQLSecurityAuditEvents`) → `DATABASE AUTHENTICATION SUCCEEDED/FAILED` becomes **Authentication** (with `user` = database principal); the other actions become **Datastore Activity / Query**, with `database.name` and `query_info.query_string` = the command executed.
- **Storage** (`Storage*`) → API Activity by the operation verb (`GetBlob` → Read, `PutBlob` → Update, `DeleteBlob` → Delete). The caller's IP comes as `ip:port` and stays only in `raw`.
- **Any other category** (firewall, NSG, App Service, Front Door...) → **Base Event** (class 0), OCSF's official *fallback*, with `src_endpoint`/`dst_endpoint` when the record has them (Azure Firewall). Classifying network traffic as API Activity would be wrong; the entire content stays in `raw` for the detection rules.

## Run Command: what comes and what does not {#run-command-o-que-vem-e-o-que-não-vem}

Run Command is the shortest way for an attacker with a role in Azure (or with a service principal's secret) to execute code inside a VM: the script runs as `SYSTEM` on Windows and `root` on Linux, with no RDP, no SSH, and no machine password. That is why it needs two halves of evidence, which come from different places.

**What this integration delivers (stream `activity`).** Every execution goes through ARM and is in the Activity Log:

| Operation (`api.operation`) | What it is | Class / activity |
|---|---|---|
| `Microsoft.Compute/virtualMachines/runCommand/action` | Classic Run Command: portal (**Run command**), `az vm run-command invoke`, `Invoke-AzVMRunCommand` | API Activity / Other (99) |
| `Microsoft.Compute/virtualMachineScaleSets/virtualMachines/runCommand/action` | The same, on a VM Scale Set instance | API Activity / Other (99) |
| `Microsoft.Compute/virtualMachines/runCommands/write` | **Managed** Run Command (`az vm run-command create`): the command becomes a VM resource | API Activity / Update (3) |
| `Microsoft.HybridCompute/machines/runCommands/write` | Run Command on an **Azure Arc** server (outside Azure) | API Activity / Update (3) |
| `Microsoft.Compute/virtualMachines/extensions/write` | Custom Script Extension (or any extension) installed or changed | API Activity / Update (3) |
| `Microsoft.ContainerService/managedClusters/runCommand/action` | `az aks command invoke`: command on the AKS cluster without network access to it | API Activity / Other (99) |

From each one: **who** ran it (`actor.user`, `actor.app_uid` = portal, CLI, automation), **from where** (`src_endpoint.ip`), **on which machine** (`resources[0].uid`), **when** (`time`), and **whether it worked** (`status_id`; the Activity Log records the start and end of the operation). With Defender for Cloud (*Servers* or *Resource Manager* plan) on, its alerts about suspicious Run Command use arrive in the same stream, in the `Security` category.

**What this integration does NOT deliver.**

- **The script text in classic Run Command.** Microsoft does not document that the Activity Log stores the script content of a `runCommand/action`, and do not count on it.
- **The script text in managed Run Command.** Sometimes the request body (with `properties.source.script`) appears in `properties.requestbody`, in `raw`. It is not guaranteed: Azure truncates or omits the body on some operations. Use it if it is there, but do not depend on it.
- **The command output.** The result goes back only to the caller (or to a blob, in the managed case). It never goes through the Activity Log.

**Where to find the script: inside the machine.** The Azure agent downloads the script to disk before running it. The content and what it did are on the host, and reach CentralOps through other integrations:

| Source on the host | What it gives | How to bring it in |
|---|---|---|
| **Windows:** plugin folders in `C:\Packages\Plugins\Microsoft.CPlat.Core.RunCommandWindows\<versão>\` (subfolders `Downloads`, with the `script*.ps1`, and `Status`) and logs in `C:\WindowsAzure\Logs\Plugins\` | Copy of the script executed and the execution state | File integrity monitoring (FIM) of the [Wazuh agent](./wazuh.md) on those folders |
| **Windows:** PowerShell *Script Block Logging* (event **4104** in `Microsoft-Windows-PowerShell/Operational`) | **The script text**, as PowerShell executed it, even if obfuscated in layers | Turn it on via GPO (*Turn on PowerShell Script Block Logging*) and collect the channel through the Wazuh agent or the [Windows Event Log](./windows-event-log.md) |
| **Linux:** `/var/lib/waagent/` (`run-command/download/` folder for classic Run Command; `Microsoft.CPlat.Core.RunCommandHandlerLinux-<versão>/` for managed) and logs in `/var/log/azure/` | Copy of the script and the *handler* log | FIM and log collection by the Wazuh agent |
| **Linux:** `auditd` with an `execve` rule | Each command the script launched, with arguments | Collection of `audit.log` by the Wazuh agent |
| **Microsoft Defender for Endpoint** | Process tree (the Azure agent as parent of `powershell.exe`/`bash`) and the content via AMSI | [Microsoft Defender](./microsoft-defender.md) integration |

The folder names change with the Azure agent version and with the Run Command type: check on a test VM before fixing the path in FIM.

**Putting the two halves together.** The Activity Log answers *who triggered it, from where, and on which VM*; the host answers *what ran*. Correlate by VM name (`resources[0].uid` ends with the machine name) and by time window: the script appears on the host seconds after the `runCommand/action`.

## Suggested detections {#detecções-sugeridas}

Starting points for rules on these events:

| Signal | Where | Filter |
|---|---|---|
| Privileged role granted | `activity` | `api.operation` = `Microsoft.Authorization/roleAssignments/write` and `status_id` = 1; the role is in `properties.requestbody` |
| Storage key read | `activity` | `api.operation` ends in `/listKeys/action` (Storage, Cosmos DB, Event Hubs) |
| Run Command on a VM | `activity` | `api.operation` ends in `/runCommand/action` or `/runCommands/write` (VM, VMSS, Arc). Alert on every case whose `actor` is not in the list of known automations; on a production VM, always alert |
| Run Command by a new identity | `activity` | the same filter, with an `actor.user.name` that has never run Run Command in that subscription, or `src_endpoint.ip` outside the corporate network |
| Run Command on several VMs | `activity` | the same `actor` on 3 or more different `resources[0].uid` within a few minutes (lateral movement, ransomware deployment) |
| Custom Script Extension installed | `activity` | `api.operation` = `Microsoft.Compute/virtualMachines/extensions/write`; the extension type is in `properties.requestbody` when Azure records it |
| Command on AKS without network access | `activity` | `api.operation` = `Microsoft.ContainerService/managedClusters/runCommand/action` |
| Run Command followed by action on the host | `activity` + host | `runCommand/action` on a VM and, within 10 min, a local account created, a service installed, or a 4104 event with a download (`Invoke-WebRequest`, `curl`) on the same machine |
| Diagnostic log turned off | `activity` | `api.operation` = `Microsoft.Insights/diagnosticSettings/delete` (compare case-insensitively: Azure varies) |
| *Password spray* | `entra` | many `status_code` = `50126` from one `src_endpoint.ip` to different users |
| Token reused from another country | `entra` | successful **non-interactive** sign-in from a different country than the same `user`'s recent interactive one |
| New credential on a service principal | `entra` | `api.operation` = `Add service principal credentials` or `Update application – Certificates and secrets management` |
| New admin | `entra` | `class_uid` = 3001, `activity_id` = 7 (Attach Policy) |
| Mass secret read | `resource` | many `SecretGet` from the same `actor` within a few minutes |
| `kubectl exec` in production | `resource` | `api.operation` = `create pods exec` |
| Brute force on the database | `resource` | `class_uid` = 3002 and `status_id` = 2 repeated for the same `user` |

## Operations and health {#operação-e-saúde}

- **Activity Log delay.** Azure publishes each event a few minutes after it happens. For that reason the `activity` read window restarts **20 minutes before** the end of the previous one; what comes back repeated is skipped (window memory) or discarded by dedupe (`eventDataId`). The lag indicator in **Pipeline Health** sits, by construction, at around 20 minutes. If the worker log shows `evento publicado ... depois do eventTimestamp`, that tenant lags more than the overlap and events with that delay may not be read.
- **Cap per cycle.** `activity` reads up to 50 pages per cycle (summing the subscriptions) and `entra`/`resource` up to 5,000 messages or 5 minutes. At the cap the cycle saves the exact position and the next one continues from there; **Pipeline Health** marks the stream as in *backlog*.
- **At-least-once delivery.** The Event Hubs position (offset of each partition) is saved in CentralOps **after** the batch is delivered to the destinations. If the cycle fails, reading restarts from the same offset and dedupe absorbs the repetition. CentralOps does not use a Kafka *consumer group* and does not write offsets to Azure.
- **First collection.** In workspace mode, the three streams start from what entered the workspace in the last 24 hours. In Event Hubs mode, `activity` starts from the last hour and `entra`/`resource` read everything the hub still retains (up to 7 days on Standard). To bring in more, use the integration's **backfill**: in workspace mode it works on all three streams, within the workspace retention; in Event Hubs mode, only on `activity` (up to 90 days).
- **Workspace mode: the cursor is ingestion.** Each stream reads by the rows' `ingestion_time()`, not by `TimeGenerated`: an event that Azure delivers hours late is still read, because it entered the workspace after the last cycle. Rows ingested at the same instant (an entire batch has the same `ingestion_time()`) are tie-broken by a hash of the row, so none is skipped or repeated between pages. The cycle reads up to 5 minutes before now and up to 10 pages of 5,000 rows; at the cap, the next cycle continues from the last row read. The lag indicator in **Pipeline Health** shows the ingestion instant of the last row.

## Troubleshooting {#solução-de-problemas}

**`activity` brings few events, with no error.** Almost always it is the role at the wrong scope, in Event Hubs mode. With the role given on a **resource** (for example, *Log Analytics Reader* on the workspace), the subscription shows up in the listing, but the Activity Log API returns only the events of the resources the app can read. In a real case, it was 2 events instead of about 90 per day. The connection test flags this (`só tem papel em recursos dentro delas`). Assign the Step 1 role on the subscription or the management group, or, if the Activity Log already goes to a workspace, use workspace mode.

**`entra`/`resource` with the error `nenhuma fonte configurada`.** The **Source** field is empty. Enter the Workspace ID or the Event Hubs namespace. Before this version, the stream came out as healthy with zero events.

**`o workspace … não recebeu nada em … nos últimos 7 dias`.** The workspace does not have that stream's logs: the diagnostic setting is missing (Step 3 for Entra, Step 4 for resources and Activity Log). To check in the workspace: `union isfuzzy=true SigninLogs, AuditLogs | summarize count() by Type`. The error goes away on its own in the first cycle after the logs start arriving.

**`sem leitura no workspace` (HTTP 403).** The app does not have *Log Analytics Reader* on the workspace, or the role is still propagating (up to 10 minutes).

**`workspace … não encontrado` or `Event Hubs (...): inacessível` with the workspace name.** The **Source** field received the workspace **name** (or that of a storage account) instead of the **Workspace ID**. A workspace name is also a valid namespace name, so CentralOps tries to connect to an Event Hub that does not exist. Use the GUID from the workspace's **Overview** page.

**`Log Analytics recusou a consulta (SEM…)`.** The API did not accept the query. The code in parentheses is the KQL one. Open a ticket with it.

**`activity: nenhuma assinatura visível`.** The Step 1 role is not at the subscriptions' scope, or it is still propagating (up to 10 minutes). Check: `az role assignment list --assignee APP_ID --all -o table`.

**A subscription disappears from collection.** The worker log records `HTTP 403 ao ler /subscriptions/... — assinatura pulada`: the role was removed from that subscription. The others continue to be collected.

**The test passes, but `entra`/`resource` bring nothing.**

- Check that the diagnostic setting points to the right hub (`centralops-entra` or `centralops-resource`, exactly).
- In the portal, open the hub → **Metrics** → *Incoming Messages*. If it is at zero, the problem is the export, not CentralOps.
- Exporting sign-ins requires Entra ID P1/P2 (Step 3).

**`Event Hubs (...): inacessível (KafkaConnectionError)` or `TimeoutError`.** Port 9093 is blocked on egress from the CentralOps network, or the namespace has a firewall without the CentralOps IP, or the tier is Basic.

**Authentication error after months of working.** The Client Secret expired (`AADSTS7000222`). Create a new one in the app registration and update the *Client Secret* field.

**Worker log: `perdeu N mensagem(ns) por retenção`.** CentralOps stayed down for longer than the hub retention (7 days on Standard) and the oldest messages had already been deleted by Azure. There is no way to recover them from the hub; for the Activity Log, run a backfill of the window.

**Backfill brings nothing in `entra`/`resource` (Event Hubs mode).** A queue has no time window, so period-based backfill does not apply to these two streams and is ignored. The `activity` backfill works normally. In workspace mode, backfill applies to all three.

## Known limitations {#limitações-conhecidas}

- **Azure public cloud only.** Azure Government and Azure China use other login, ARM, and Event Hubs hosts and are not accepted.
- **Client Secret only.** App authentication by certificate or by *workload identity federation* is not yet supported.
- The hub names are fixed (`centralops-entra` and `centralops-resource`).
- One source per integration: either workspace or Event Hubs. To read from two workspaces, create two integrations.
- Only tables on the Log Analytics **Analytics** plan have been validated. Tables on the *Basic* or *Auxiliary* plans have billed queries and restricted KQL, and were not tested.
- **Storage Account is not read** as a diagnostic setting destination.
- The text and output of a Run Command do not come through the Activity Log: only the fact that it was executed. The content is on the host (see [Run Command: what comes and what does not](#run-command-o-que-vem-e-o-que-não-vem)).
- An Activity Log event published more than 20 minutes after it happened may not be read (see [Operations and health](#operação-e-saúde)).
- Resource logs of categories not listed above come out as Base Event; the detail stays in `raw`.
- The integration does not read NSG flow logs, which Azure writes to a Storage Account. Through the workspace, only if you use *Traffic Analytics* (tables this integration does not yet read).
