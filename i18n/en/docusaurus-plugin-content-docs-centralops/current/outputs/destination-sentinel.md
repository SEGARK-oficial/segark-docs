---
sidebar_position: 7
title: "Destination: Microsoft Sentinel"
description: "Send normalized events to Microsoft Sentinel: what to prepare in Azure, how to create the destination and the delivery rule, and how to check that events arrive."
---

# Destination: Microsoft Sentinel

The **Microsoft Sentinel** destination automatically sends the events normalized by CentralOps to your Microsoft Sentinel (Azure Monitor) workspace. Once configured, CentralOps handles delivery in the background — you only need to follow the delivery health in the interface.

> Creating and editing destinations is an **administrator** task. Analysts and engineers can follow delivery in the monitoring screens.

## When to use {#quando-usar}

- **Centralize everything in a single SIEM**: your team already investigates and creates rules in Microsoft Sentinel and wants the events from Sophos, Wazuh, and other integrations to arrive there normalized, in a single workspace.
- **Forward only what matters**: you want to send only high-severity alerts to Sentinel, keeping the rest only in CentralOps, to reduce ingestion cost in Azure.
- **Redundancy between tenants**: you need a copy of critical events in a second workspace (from another tenant) for retention or continuity, without depending on a single environment.

## What you need to prepare in Azure {#o-que-você-precisa-preparar-no-azure}

Before configuring the destination in CentralOps, ask the team responsible for Azure to prepare the Microsoft side. There are four items, all created in the **Azure Portal**:

| Item | Where to create it in Azure |
|------|---------------------|
| **Data Collection Endpoint (DCE)** | Azure Portal → Monitor → Data Collection Endpoints |
| **Data Collection Rule (DCR)** | Azure Portal → Monitor → Data Collection Rules |
| **App Registration** | Azure Portal → Microsoft Entra ID → App registrations |
| **Application permission on the DCR** | On the created DCR → Access control (IAM) → assign the **Monitoring Metrics Publisher** role to the application |

At the end of this preparation in Azure, you will have the values you will enter in CentralOps:

| Value | Where to find it in Azure |
|-------|--------------------------|
| **Data Collection Endpoint URI** | DCE → ingestion URI property |
| **DCR Immutable ID** | DCR → Properties |
| **Stream Name** | DCR → Data sources → your Custom Text Logs (e.g., `Custom-CentralOps_CL`) |
| **Tenant ID** | Microsoft Entra ID → Overview |
| **Client ID** | App registration → Overview |
| **Client secret** | App registration → Certificates & secrets (copy the value when it is created — it does not appear again) |

> The detailed step by step inside Azure (creating the DCE, DCR, app, and assigning the role) is part of administering your Microsoft environment. If you don't have access to that portal, ask the team responsible for the Azure cloud for these values.

## Step 1: Store the credential in CentralOps {#passo-1-guardar-a-credencial-no-centralops}

The application's **client secret** is a sensitive credential. CentralOps stores this secret in a credential vault and uses only a reference to it in the destination configuration — so the password is never exposed on the configuration screen.

1. Open the **Administration** menu.
2. Go to the platform's credential storage area.
3. Add a new credential, entering a **name** (e.g., `sentinel-client-secret`) and the **value** (the client secret copied from Azure).
4. Save and note the credential's name — you will select it in the destination configuration.

> The credential vault is defined by the infrastructure team at deploy time. If you can't find this area in your installation or don't have permission to use it, talk to the platform administrator.

## Step 2: Create the destination in CentralOps {#passo-2-criar-o-destino-no-centralops}

1. In the **Route → Destinations** menu, click to create a **new destination**.
2. In the destination type, select **Microsoft Sentinel**.
3. Fill in the configuration fields:

| Field | What to enter |
|-------|----------------|
| **Name** | A recognizable name, e.g., `Sentinel - Production` |
| **Data Collection Endpoint** | The DCE URI copied from Azure |
| **DCR Immutable ID** | The DCR's Immutable ID |
| **Stream Name** | The stream name (e.g., `Custom-CentralOps_CL`) |
| **Tenant ID** | The Entra ID Tenant ID |
| **Client ID** | The app registration's Client ID |
| **Credential (client secret)** | Select the credential created in Step 1 |
| **Verify TLS** | Leave checked (recommended) |

4. Use the **test destination** button. CentralOps checks whether it can connect to Azure, authenticate the application, and whether it has the necessary permission. A successful test confirms that the credential and identifiers are correct.
5. **Save** the destination.

## Step 3: Create the rule that sends the events {#passo-3-criar-a-regra-que-envia-os-eventos}

Creating the destination doesn't send anything on its own — you need a routing rule that says **which** events go to it.

1. In the **Route → Routes** menu, create a **new rule**.
2. Configure:

| Field | What to enter |
|-------|----------------|
| **Name** | E.g., `Sentinel - All events` |
| **Condition** | Leave blank to send everything, or define a filter (e.g., high severity only) |
| **Destination** | Select the Sentinel destination created in Step 2 |
| **Priority** | Leave the default value if you have no reason to change it |
| **Active** | Leave checked |

3. Save the rule. From then on, events that meet the condition are sent to Sentinel automatically.

## Step 4: Check that events are arriving {#passo-4-conferir-se-os-eventos-estão-chegando}

### In the CentralOps interface {#pela-interface-do-centralops}

1. Go to **Overview → Pipeline health**.
2. Find the **Sentinel - Production** destination.
3. The status should appear as **active** (green). If it appears as **inactive/stopped**, usually the credential wasn't resolved correctly — see the [Common problems](#problemas-comuns) section.

### In Microsoft Sentinel itself {#no-próprio-microsoft-sentinel}

Open your **Log Analytics Workspace** in Azure and query the custom table created by the DCR (e.g., `Custom_CentralOps_CL`). The events sent by CentralOps should appear there within a few seconds.

## How delivery works {#como-funciona-a-entrega}

- **Guaranteed delivery (with possible duplication)**: CentralOps guarantees that every event is delivered at least once. On a temporary error in Azure, it **resends automatically** — you don't need to do anything. Because of this, in rare situations, the same event may be written more than once in Sentinel.
- **Duplicate removal**: if you need to handle duplicates, each event carries a unique identifier in its internal metadata, which can be used in Sentinel's own queries to group repeated records.
- **Data format**: events are sent already normalized by CentralOps. The mapping of columns and types on the Azure side is the DCR's responsibility (configured in the Azure Portal).
- **Protection against instability**: if the destination becomes unstable (slowness or repeated errors), CentralOps reduces and reorganizes delivery on its own and returns to normal when Azure recovers. No manual action is needed.

## Common problems {#problemas-comuns}

In all the cases below, start with the **Overview → Pipeline health** screen to see the destination's status and most recent message.

| Symptom | What to check |
|---------|-----------------|
| **Destination appears inactive/stopped** | Was the credential (client secret) selected in the destination configuration? Does it still exist in the credential vault with the same name? Reopen the destination in **Route → Destinations** and confirm the credential. |
| **Events rejected due to authentication failure** | Are the Tenant ID and Client ID correct (copy directly from Azure)? Did the client secret expire in Azure? Does the application have the **Monitoring Metrics Publisher** role on the DCR? If the secret expired, generate a new one in Azure and update the credential in the vault. |
| **Events rejected due to format/schema** | Do the **Stream Name** and **DCR Immutable ID** entered in the destination match Azure's exactly? Fix the value in the destination. If the status in Pipeline health keeps showing an error, contact support. |
| **Connection failure / timeout** | It may be temporary network instability — CentralOps retries on its own. If it persists, confirm with the infrastructure team whether the Azure endpoint still exists and is reachable from the environment. |
| **Rate limit (many events)** | Azure may be limiting the volume. CentralOps adjusts the delivery pace automatically. If the warning persists, consider restricting the routing rule to send fewer events, or check your workspace's quota limits in Azure. |

> If the credential is wrong and there is no option to edit it directly in the destination, the guaranteed way to fix it is to update the credential in the vault (or recreate the destination with the right credential). If in doubt, contact the platform administrator.

## Next steps {#próximos-passos}

- **Is data arriving?** Follow the volume in the **Overview → Dashboard** menu.
- **Events stopping before they leave?** Check the **Normalize → Quarantine** menu.
- **Want to add other destinations?** See the [destinations overview](./overview.md).
