---
sidebar_position: 4
title: CrowdStrike Falcon
description: "Connect CrowdStrike Falcon to CentralOps to collect endpoint detections and run live FQL queries: API key, region, and first collection."
---

# CrowdStrike Falcon

Connect CrowdStrike Falcon to CentralOps to automatically collect your organization's endpoint detections. Besides continuous collection, you can run **live FQL queries** directly on your Falcon integrations, without leaving CentralOps.

## When to use {#quando-usar}

- **Centralize Falcon detections in the SOC.** Bring CrowdStrike's malware and suspicious behavior alerts into CentralOps and analyze them alongside your other sources, without opening the Falcon console for each detection.
- **Run live FQL searches in Falcon.** When you need to investigate an indicator (hash, IP, domain), launch an FQL query directly from CentralOps, reaching Falcon's most recent alerts without waiting for the next automatic collection.
- **Correlate threats across vendors.** Cross-reference CrowdStrike detections with events from Sophos, Wazuh, and other integrations to investigate an incident end to end.
- **Forward to SIEM and response.** Once collected, Falcon events follow the routing rules to your destinations (SIEM, data lake, response automation).

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (menu **Collect -> Integrations**).
- **Operator or higher:** run live FQL queries (menu **Detect -> Federated search**).
- **Other roles:** view the alerts already collected (screen **Detect -> Saved queries**).

## Prerequisites {#pré-requisitos}

Before you start, make sure you have:

- **Administrator** access to your organization's **CrowdStrike Falcon**, to generate the API credentials.
- **Administrator** access in CentralOps, to create the integration.
- The **correct region** of your Falcon tenant (US-1, US-2, EU-1, or Government).

## Step 1: Create an API key in Falcon {#passo-1-criar-uma-chave-de-api-no-falcon}

These steps are done in the Falcon console, not in CentralOps.

1. Go to **CrowdStrike Falcon** (`https://falcon.crowdstrike.com` or your region's URL).
2. In the menu, go to **Support & resources → API Clients & Keys** (or similar, depending on the version).
3. Click **Add API Client** to create a new key.
4. Fill in the details:
   - **Client name:** a descriptive name, for example `CentralOps`.
   - **Description:** optional, to remember the purpose.

5. Grant **only the necessary permissions** (principle of least privilege):

   | Permission in Falcon | What it is for |
   |---|---|
   | `alerts:read` | Required: allows collecting detections. |

6. Click **Add** to confirm.
7. Falcon displays the **Client ID** and the **Client Secret**.

   :::warning[Copy the Client Secret right away]

   The **Client Secret** is shown only once. Copy it and store it somewhere safe (a password manager, for example). If you lose it, you will need to generate a new key.

   :::

## Step 2: Identify your region {#passo-2-identificar-sua-região}

You will need the **region-aware base URL** when creating the integration. Identify it from the URL you use to access Falcon:

| Your URL or region | Base URL for CentralOps |
|---|---|
| **https://falcon.crowdstrike.com** (default US) | `https://api.crowdstrike.com` |
| **https://falcon.us-2.crowdstrike.com** (US-2) | `https://api.us-2.crowdstrike.com` |
| **https://falcon.eu-1.crowdstrike.com** (EU-1) | `https://api.eu-1.crowdstrike.com` |
| **https://falcon.laggar.gcw.crowdstrike.com** (Government) | `https://api.laggar.gcw.crowdstrike.com` |

Note the correct URL to use in the next step: using the wrong URL will result in an authentication error.

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click to add a new integration.
3. Choose **CrowdStrike Falcon** from the list of platforms and continue.
4. Fill in the form fields:

   | Field | What to enter |
   |---|---|
   | Name | A name to identify this connection, for example "CrowdStrike - Acme Corp". |
   | Client ID | The Client ID generated in Step 1. |
   | Client Secret | The Client Secret generated in Step 1. |
   | Base URL (region) | The region-aware URL from Step 2. |

5. Use the **test connection** option. CentralOps validates the credentials and confirms API access. If an error appears, check:
   - Client ID or Client Secret typed incorrectly (copy them again).
   - Wrong base URL for your region.
   - Missing `alerts:read` permission in Falcon.

6. Save the integration. The credentials are stored encrypted and the integration enters the state of waiting for the first collection.

## Step 4: Monitor the first collection {#passo-4-acompanhar-a-primeira-coleta}

The first collection happens automatically, a few minutes after saving. Follow the status on the integration's own screen, in **Collect -> Integrations**.

When there are recent detections in Falcon:

- The integration status changes to active and the health indicator turns green.
- The events become searchable in the destination your routes send them to.

If nothing appears after a few minutes, see the [Troubleshooting](#solução-de-problemas) section below.

## Step 5 (optional): Run live FQL queries {#passo-5-opcional-rodar-consultas-fql-ao-vivo}

If you need to investigate a specific indicator or look for more recent events without waiting for the next automatic collection:

1. In the menu, go to **Detect -> Federated search** (available to Operator or higher).
2. Select **CrowdStrike Falcon** as the integration.
3. Choose the time range (up to 7 days).
4. Write your query in **FQL** (Falcon Query Language). Examples:
   - `event_type:ProcessRollup2`: all process events.
   - `event_type:ProcessRollup2 AND process_name:cmd.exe`: cmd.exe events.
   - `event_type:NetworkListenIP4 AND local_port:4444`: connections on port 4444.

5. Click **Search** and follow the progress. Results arrive in real time.

:::info[FQL help]
To learn the full FQL syntax, see the [official CrowdStrike documentation](https://developer.crowdstrike.com/falcon/documentation/#tag/query-events-get-events).
:::

## What is collected {#o-que-é-coletado}

Each CrowdStrike alert arrives in CentralOps with information such as:

| Information | Example |
|---|---|
| Alert identifier | `crowdstrike-alert-123` |
| Severity level | High, Medium, Low |
| Detection type | Malware prevention, Exploit, Suspicious behavior |
| Process/service involved | `svchost.exe`, `powershell.exe` |
| Source host | `workstation-01` |
| Source IP address | `192.168.1.100` |
| Timestamp | `2026-04-27T10:00:00Z` |

CentralOps converts this data to the platform's standardized format, so Falcon alerts can be searched and correlated with your other sources. If any field cannot be converted, the event goes to **Quarantine** (menu **Normalize -> Quarantine**), where you can review and reprocess it.

## Query capabilities {#capacidades-de-consulta}

The CrowdStrike integration supports:

| Capability | Support |
|---|---|
| **FQL dialect** | Yes: live queries directly against the Falcon API. |
| **Maximum window** | 7 days: Falcon does not return alerts older than that. |
| **Execution mode** | Synchronous: the response arrives in a few seconds. |

To run a query, go to **Detect -> Federated search** and select CrowdStrike as the integration.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| Invalid credentials error when testing the connection | Incorrect or expired Client ID or Client Secret | Generate a new key in Falcon, delete the old one, and update the values in the CentralOps integration (**Collect -> Integrations**). Test the connection again. |
| Authentication error when testing (HTTP 401 or 403) | Wrong base URL for your region | Check which URL you use to access Falcon (falcon.crowdstrike.com, falcon.us-2, falcon.eu-1, etc.) and enter the corresponding base URL from Step 2. |
| No events appearing | Falcon has no recent detections, or the event went to quarantine | Confirm in the Falcon console whether there are recent detections. If there are, wait a few minutes. If nothing still appears in **Detect -> Saved queries**, check the **Normalize -> Quarantine** screen. |
| Very low event volume | Falcon is limiting API requests (rate limit) | Open **Overview -> Pipeline health** and look at the CrowdStrike integration to confirm the rate limit. The collection interval is defined by the infrastructure team at deploy time. If you need to adjust it, talk to the platform administrator. |
| FQL query returns an "Invalid filter" error | Invalid FQL syntax | Check the [official FQL documentation](https://developer.crowdstrike.com/falcon/documentation/#tag/query-events-get-events) or reduce complexity (try `event_type:ProcessRollup2` before more complex filters). |

## Available streams {#streams-disponíveis}

The CrowdStrike integration collects one type of data:

| Data type | Description | Required? |
|---|---|---|
| Detections | Malware alerts, exploits, suspicious behavior, and other threats. | Required |

The collection frequency is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Next steps {#próximos-passos}

- **Events showing up?** See the [Dashboard](../operations/dashboard.md).
- **Something in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Want to run live FQL queries?** See [Federated search](../operations/federated-search.md).
- **Add another vendor?** See the [Integrations overview](./overview.md).
