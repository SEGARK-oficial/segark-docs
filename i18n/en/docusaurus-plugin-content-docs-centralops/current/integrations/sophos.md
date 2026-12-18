---
sidebar_position: 2
title: Sophos Central
description: "Connect Sophos Central to CentralOps to collect XDR/MDR threat alerts and cases: API credentials, region, Tenant ID, and the first collection."
---

# Sophos Central

Connect Sophos Central to CentralOps to automatically collect your organization's threat alerts and cases and analyze them alongside your other security sources.

## When to use it {#quando-usar}

- **Centralize Sophos detection in the SOC.** Bring Sophos Central malware and behavior detections into CentralOps and analyze them next to your other sources, without opening the Sophos console for each alert.
- **Correlate threats across vendors.** With everything normalized to the same schema, Sophos alerts cross-reference with those from other integrations at your destination, without translating fields.
- **Forward to SIEM and response.** Once collected, Sophos events follow the routing rules to your destinations (SIEM, data lake, response automation), letting you alert and respond centrally.
- **Track XDR/MDR cases.** If you use Managed Threat Response, also bring in the XDR cases to follow managed investigations inside CentralOps.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **Other roles:** view the alerts and cases already collected (**Detect -> Saved queries** screen).

## Prerequisites {#pré-requisitos}

Before you start, make sure you have:

- **Administrator** access in your organization's **Sophos Central**, to generate the API credentials.
- **Administrator** access in **CentralOps**, to create the integration.

## Step 1: Generate the credentials in Sophos Central {#passo-1-gerar-as-credenciais-no-sophos-central}

These steps are done in the Sophos console, not in CentralOps.

1. Go to **Sophos Central** (`https://central.sophos.com` or the URL for your region).
2. Open the **API Credentials** area, under **Settings**.
3. Create a new API credential. Give it a descriptive name, for example **CentralOps**, so you can recognize it later.
4. Grant **only the necessary permissions** (principle of least privilege):

   | Sophos permission | What it is for |
   |---|---|
   | `alerts:read` | Required — lets you collect alerts. |
   | `cases:read` | Optional — needed only if you will collect XDR/Managed Threat Response cases. |

5. When you finish, Sophos displays the **Client ID** and the **Client Secret**.

   :::warning[Copy the Client Secret right away]

   The **Client Secret** is shown only once. Copy it and store it somewhere safe (a password manager, for example). If you lose it, you will need to generate a new credential.

   :::

## Step 2: Identify your region and the Tenant ID {#passo-2-identificar-sua-região-e-o-tenant-id}

You will need these two values when you create the integration:

- **Region:** identify it from your Sophos API URL (for example, **US**, **EU**, **APAC**, or **AU**).
- **Tenant ID:** in Sophos, under **Settings -> Organization**, copy the organization identifier (the **Organization ID** field, a long code).

Note both of them to use in the next step.

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click to add a new integration.
3. Choose **Sophos Central** from the platform list and continue.
4. Fill in the form fields:

   | Field | What to enter |
   |---|---|
   | Name | A name to identify this connection, for example "Sophos - Acme Corp". |
   | Client ID | The Client ID generated in Step 1. |
   | Client Secret | The Client Secret generated in Step 1. |
   | Tenant ID | The organization identifier (Step 2). |
   | Region | The region of your Sophos (Step 2). |

5. Use the **test the connection** option. CentralOps validates the credentials, confirms the Tenant ID, and checks that the permission to read alerts is granted. If an error appears, check:
   - Client ID or Client Secret typed incorrectly (copy them again).
   - Wrong Tenant ID or region.
   - Missing `alerts:read` permission in Sophos.
6. Save the integration. The credentials are stored encrypted and the integration enters the state of waiting for the first collection.

## Step 4: Follow the first collection {#passo-4-acompanhar-a-primeira-coleta}

The first collection happens automatically, a few minutes after you save. Follow the status on the integration's own screen, under **Collect -> Integrations**.

When there are recent alerts in Sophos:

- The integration status changes to active and the health indicator turns green.
- Events become searchable at the destination where your routes send them.

If nothing appears after a few minutes, see the [Troubleshooting](#solução-de-problemas) section below.

## Step 5 (optional): Also collect XDR cases {#passo-5-opcional-coletar-também-os-cases-de-xdr}

If you use **Managed Threat Response / XDR** and want to bring the cases into CentralOps:

1. In Sophos, edit the API credential created in Step 1 and add the `cases:read` permission.
2. Save in Sophos.
3. Return to the integration in CentralOps (**Collect -> Integrations**) and test the connection again to validate the new permission.

From then on, cases are collected automatically, along with the alerts.

## What is collected {#o-que-é-coletado}

Each Sophos alert arrives in CentralOps with information such as:

| Information | Example |
|---|---|
| Alert identifier | `sophos-alert-123` |
| Severity level | Critical, high, medium, low |
| Threat type | Malware, suspicious behavior, etc. |
| Threat name | `Trojan.X` |
| Source host | `workstation-01` |
| Source IP address | `192.168.1.100` |
| Date and time | `2026-04-27T10:00:00Z` |

CentralOps converts this data to the platform's standardized format, so Sophos alerts can be searched and correlated with your other sources. If a field cannot be converted, the event goes to **Quarantine** (**Normalize -> Quarantine** menu), where you can review and reprocess it.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| Invalid credentials error when testing the connection | Client ID or Client Secret incorrect or expired | Generate a new credential in Sophos, delete the old one, and update the values in the CentralOps integration (**Collect -> Integrations**). Test the connection again. |
| No events appearing | Sophos has no recent alerts, or the event went to quarantine | Check in the Sophos console whether there are recent alerts. If there are, wait a few minutes. If nothing still appears in **Detect -> Saved queries**, check the **Normalize -> Quarantine** screen. |
| Very low event volume | Sophos is limiting API requests (rate limit) | Open **Overview -> Pipeline health** and look at the Sophos integration to confirm the rate limit. The collection interval is set by the infrastructure team at deploy time. If you need to adjust it, talk to the platform administrator. For a very aggressive limit, consider contacting Sophos support. |
| Integration stopped due to a token error | Automatic access renewal failed | CentralOps tries to renew access on its own. If it keeps failing, generate a new credential in Sophos and update the integration, then test the connection. |

## Available streams {#streams-disponíveis}

The Sophos integration collects two types of data:

| Data type | Description | Required? |
|---|---|---|
| Alerts | Malware detections, suspicious behavior, and other threats. | Required |
| Cases | XDR / Managed Threat Response cases. | Optional |

The collection frequency is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Next steps {#próximos-passos}

- **Are events showing up?** See the [Dashboard](../operations/dashboard.md).
- **Something in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Add another vendor?** See the [Integrations overview](./overview.md).
