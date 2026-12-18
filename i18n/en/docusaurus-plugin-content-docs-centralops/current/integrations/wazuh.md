---
sidebar_position: 3
title: Wazuh
description: Connect the Wazuh Manager and Indexer to collect and normalize alerts and, if you want, use Wazuh as a destination too, with anti-loop protection.
---

# Wazuh

CentralOps connects to your **Wazuh** to collect alerts automatically, normalize them, and make them available for search, investigation, and routing. **Wazuh is a SOURCE** of detections (CentralOps pulls from the Indexer) and **optionally also a DESTINATION**, receiving already-normalized events back.

## When to use {#quando-usar}

- **Centralize multiple Wazuh environments** — your organization has more than one Wazuh (per region, customer, or unit) and you want to see all alerts in one place, with a single panel.
- **Normalize before investigating** — Wazuh alerts arrive in varied formats; CentralOps standardizes the fields (date/time, severity, title, etc.) so the analyst can search and correlate without worrying about the source format.
- **Reuse Wazuh as a destination** — after normalizing the events, you want to send them back to Wazuh (or to other destinations such as Splunk and S3 at the same time) to keep a consistent copy.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

You will need the access data for Wazuh, which is normally provided by your infrastructure team. Request it before you start:

| Item | What it is for |
| --- | --- |
| **Manager URL** + user and password | Lets CentralOps query agents and indices. |
| **Indexer URL** + user and password | It is where the alerts are read from. |
| **TLS certificate** (optional) | Needed only if Wazuh uses its own (non-public) certificate. |

:::info
Certificates, network addresses, and service credentials are defined by the infrastructure team at deploy time. If any of this data needs to be adjusted, talk to the platform administrator.
:::

## Step 1: Create the collection integration {#passo-1-criar-a-integração-de-coleta}

1. Go to the **Collect → Integrations** menu.
2. Click **Add integration**.
3. In the platform selector, choose **Wazuh** and continue.
4. Fill in the **Manager** details:
   - The integration **Name** (e.g., `Wazuh - Production`).
   - **Manager URL** and the access credentials.
   - Leave SSL verification **checked** (recommended).
5. Fill in the **Indexer** details:
   - **Indexer URL** and the access credentials.
   - The certificate field can be left empty when Wazuh uses a public certificate. If your environment uses its own certificate, ask the platform administrator for guidance, since that certificate is provisioned at deploy time.
6. Click **Test connection**. CentralOps checks:
   - Whether it can reach the Manager and the Indexer.
   - Whether the credentials are correct.
   - Whether the certificate is valid.
7. With the test successful, click **Save**.

## Step 2: Confirm that collection is working {#passo-2-confirmar-que-a-coleta-está-funcionando}

1. Go to **Overview → Pipeline health** and find the Wazuh integration. The status should appear as **Active**.
2. Search in the destination that received the events, filtering by `platform:wazuh`.
3. You will see the alerts collected from Wazuh already normalized in the CentralOps canonical format.

**What CentralOps collects:** every few minutes, it reads the most recent alerts from the Wazuh Indexer and normalizes them automatically — converting fields such as date/time, severity, and title to the platform's standardized format. You do not need to configure anything for this: collection starts as soon as the integration is saved and validated.

:::tip[High-volume Wazuh: collect only what matters]
By default, **all** rule levels are collected — including the informational ones, which tend to be most of the volume. If you already discard low severity in routing, that cut can be pushed down to the Indexer query with the **[collection filter](../pipelines/collection-filters.md)** (minimum rule level).

It makes a difference when volume is high: in a real environment, 97.6% of what was collected was discarded right afterward by routing, and the collector ended up 15 hours behind the present. Read the page before turning it on — what is filtered at the source never enters the platform.
:::

:::warning[Anti-loop: Wazuh as source and destination]
An event **collected from a Wazuh is never sent back to the same Wazuh**. Internally, CentralOps suppresses events from a Wazuh source when they would be delivered to the default security destination (wazuh-default) or to any syslog destination that points back to the manager the event was collected from. Without this suppression, the event would be reindexed in Wazuh → recollected as new → delivered again, causing an infinite loop.

If you route it to a syslog whose host matches the Wazuh manager's host, it will be suppressed (counted as `loop_blocked` in the log). This is **intentional and is not a loss** — it is a design to break the bidirectional coupling. If you want to redirect events collected from Wazuh A to another Wazuh B, use different addresses.
:::

## Step 3 (optional): Use Wazuh as a destination {#passo-3-opcional-usar-o-wazuh-como-destino}

Starting with version 2.0, CentralOps routes normalized events to **several destinations in parallel** (Wazuh, Splunk, S3, Sentinel, and others). Wazuh is just one of the possible destinations — not the only one.

:::note[Available to administrators only]
The **Destinations**, **Routes**, and **Data flow** screens only appear for platform administrators. If you do not see them in the menu, talk to an administrator.
:::

### 3.1 Create the Wazuh destination {#31-criar-o-destino-wazuh}

1. Go to **Route → Destinations**.
2. Click **Add destination**.
3. Choose the delivery type: **Syslog RFC 5424** (recommended for Wazuh) or **JSONL** as an alternative.
4. Fill in:
   - The destination **Name** (e.g., `Wazuh Production`).
   - Wazuh **Host** and **Port**.
   - **Protocol**: TLS, with TLS verification checked (recommended).
5. Click **Test connection** and then **Save**.

### 3.2 Create the routing rule {#32-criar-a-regra-de-roteamento}

The routing rule defines **which events** go to the Wazuh destination.

1. Go to **Route → Routes**.
2. Click **Add route**.
3. Configure the rule:
   - **Name** (e.g., `Send to Wazuh`).
   - **Condition**: leave empty to send all events, or define a filter (e.g., only high-severity events).
   - **Destination**: select the Wazuh destination created in the previous step.
   - Check the **final route** option if you want processing to stop after this route.
4. Click **Save**.

From then on, all events that meet the condition will be sent to Wazuh.

### 3.3 Verify delivery {#33-verificar-a-entrega}

In Wazuh, look for the most recent alerts. Events sent by CentralOps include a block of **internal event metadata**, with source information such as the collection integration, the source platform, and the collection time. This metadata helps identify that the event passed through CentralOps.

## Send to multiple destinations at the same time {#enviar-para-vários-destinos-ao-mesmo-tempo}

CentralOps allows **simultaneous delivery to several destinations** — the same event can go to Wazuh and to other destinations. Just create more than one route.

**Example 1 — Wazuh and Splunk together**

1. Create the Wazuh destination (as in Step 3).
2. Create the Splunk destination (see the [Splunk documentation](../outputs/destination-splunk-hec.md)).
3. Create **two routes** with no condition (all events): one to Wazuh (not final) and another to Splunk (final).
4. Result: all events go to both destinations.

**Example 2 — Wazuh only for critical alerts; S3 for everything**

1. Create the Wazuh destination.
2. Create the S3 destination.
3. Create **two routes**: the first with the high-severity condition sending to Wazuh (final); the second with no condition sending to S3 (catches everything).
4. Result: high-severity alerts go to Wazuh; everything else goes to S3.

For more details on conditions and routing, see [Routing](../outputs/routing.md) and [Destinations](../outputs/destinations.md).

## Troubleshooting {#solução-de-problemas}

| Symptom | What to do |
| --- | --- |
| **Failed to connect** ("connection refused") | Confirm that the **URL** is correct (including `https://`). If the error persists, there may be a network block between CentralOps and Wazuh — talk to the platform administrator. |
| **Invalid credentials** (unauthorized) | Check that the user and password are correct and that the user has read permission in Wazuh. If the password was changed recently, update it in the integration. |
| **SSL certificate error** | If Wazuh uses its own certificate, the correct certificate must be provisioned by the infrastructure team — talk to the platform administrator. Do not disable SSL verification in production. |
| **Indexer overloaded** (too many requests or unstable cluster) | This is a limit on the Wazuh side, usually due to lack of space or capacity. Contact the Wazuh administrator to free up space or increase the Indexer's capacity. |
| **Events collected, but not reaching Wazuh as a destination** | In **Route → Routes**, confirm that a route pointing to the Wazuh destination exists and that the condition includes your events. In **Route → Destinations**, confirm that the Wazuh destination is healthy. For more signals, see **Overview → Pipeline health**. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving?** See the [Dashboard](../operations/dashboard.md) (**Overview → Dashboard** menu).
- **Set up conditional routing?** See [Routing](../outputs/routing.md).
- **Explore other destinations?** See [Destinations](../outputs/destinations.md).
- **Alerts in quarantine?** See [Normalization troubleshooting](../normalization/troubleshooting.md).
- **Add more integrations?** See the [Integrations overview](./overview.md).
