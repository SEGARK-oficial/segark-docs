---
sidebar_position: 1
title: Delivery to destinations
description: What to do when events stop arriving at a destination (Wazuh, Splunk, S3, Kafka, etc.) or the resend queue starts to fill up.
---

# Delivery to destinations

After an event is collected and normalized, CentralOps sends it to the configured destinations: Wazuh, Splunk, Elastic, S3, Sentinel, Kafka, OTLP, syslog, JSONL. Each destination has routing rules, protection against unstable destinations, and a resend queue for what fails. This page helps you diagnose and resolve delivery problems using only the web interface.

:::note
The **Route → Destinations**, **Route → Routes**, and **Route → Data flow** screens only appear to platform administrators. The **Pipeline health** (under **Overview**) and **Quarantine** (under **Normalize**) screens are available to operators.
:::

## When to use {#quando-usar}

Use this page when you notice any of these scenarios:

- **Events stopped arriving at a destination**: for example, Splunk or Wazuh stopped receiving alerts, but collection continues normally.
- **A destination shows red in Pipeline Health**: a sign that delivery to that destination is blocked.
- **The resend queue is filling up**: events that failed to be delivered are accumulating and may end up in Quarantine.

## Step by step: no events reach any destination {#passo-a-passo-nenhum-evento-chega-a-nenhum-destino}

When it seems nothing is being delivered, confirm at which stage the problem is.

### 1. Are events being collected? {#1-os-eventos-estão-sendo-coletados}

Open the **Overview → Dashboard** menu and look at the recent normalized events indicators.

- **There are recent events**: collection is working. Go to step 2.
- **No recent events**: the problem is collection, not delivery. Check the **Collect → Collectors** screen.

### 2. How are the destinations doing? {#2-como-estão-os-destinos}

Open the **Overview → Pipeline health** menu and look at the status of each destination:

| Color | Meaning | What to do |
|-----|-------------|-------------|
| Green | Connected and delivering normally. | Nothing to do. |
| Yellow | Connected, but slow or with a full queue. | Monitor; it may normalize on its own. If it persists, see the destination's section below. |
| Red | Delivery blocked (protection against unstable destinations triggered) or critical failure. | Go to the specific destination's section further below. |

### 3. Are all destinations red or inactive? {#3-todos-os-destinos-estão-vermelhos-ou-inativos}

When all destinations show a problem at the same time, it is usually a general delivery failure, not an isolated destination.

- Confirm on the **Dashboard** that events are still being collected and normalized.
- Check in **Pipeline Health** whether the unavailability affects all destinations or only some.
- The background processing that delivers events is maintained by the infrastructure team. If no destination is receiving events and collection is normal, talk to the platform administrator so they can check the delivery service.

## A specific destination is failing {#um-destino-específico-está-falhando}

When only one destination shows red in **Pipeline Health** and the others stay green, the problem is in that destination. Open **Route → Destinations** (admin) to review the configuration and credentials of the affected destination.

### Wazuh {#wazuh}

**Symptom**: the Wazuh destination shows red; events reach the pipeline, but not Wazuh.

Most common causes and actions:

| Likely cause | What to do |
|----------------|-------------|
| Network connection blocked between CentralOps and Wazuh. | This connectivity is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator. |
| Invalid or expired security certificate. | This configuration is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator. |
| Wazuh is down. | Check the availability of Wazuh itself; it is a system external to CentralOps. |
| Protection against unstable destinations triggered after several failures. | Wait a few seconds: CentralOps reconnects automatically as soon as the destination is back. |

### Splunk {#splunk}

**Symptom**: events falling into the resend queue with messages such as "invalid token" or a 4xx error.

| Likely cause | What to do |
|----------------|-------------|
| Invalid or expired access token (401/403). | Generate a new token in Splunk and update it on the **Route → Destinations** screen (admin), editing the Splunk destination. |
| Event format rejected (400). | Check the mapping of that stream in **Normalize → Mappings**. |
| Splunk overloaded (429/503). | It usually normalizes on its own. If it persists, adjust the destination's send limit in **Route → Destinations** (admin). |
| Response timeout. | Adjust the destination's timeout in **Route → Destinations** (admin). |

### Elastic, S3, Kafka, Sentinel, OTLP, and syslog {#elastic-s3-kafka-sentinel-otlp-e-syslog}

Diagnosis is similar for the other destinations:

| Likely cause | What to do |
|----------------|-------------|
| Invalid credentials. | Update the destination's credential in **Route → Destinations** (admin). |
| Endpoint unavailable or unreachable. | Check that the destination service is up. Network connectivity is the infrastructure team's responsibility. |
| Rate limit reached (429/503). | It usually normalizes on its own. If it persists, adjust the destination's send limit in **Route → Destinations** (admin). |
| Destination resource does not exist (bucket, topic, index). | Create the resource in the destination service (for example, the bucket in S3 or the topic in Kafka) and try again. |

## The resend queue is filling up {#a-fila-de-reenvio-está-enchendo}

When delivery fails repeatedly, events go to the resend queue and may then appear in **Normalize → Quarantine**. A growing queue is a sign that some destination is not accepting events.

### Diagnosis {#diagnóstico}

1. Open **Overview → Pipeline health** and identify which destination is red or yellow.
2. Decide whether the failure is temporary (a network instability that resolves itself) or permanent (wrong credential, nonexistent resource).
3. Open **Normalize → Quarantine** to see the held events and the reason for each failure.

### Actions {#ações}

- **Failures concentrated in one destination**: resolve that destination's cause by following the [A specific destination is failing](#um-destino-específico-está-falhando) section.
- **Pause delivery to a problematic destination** (admin): in **Route → Routes**, disable the rule that sends to the problematic destination while you investigate. This keeps the queue from continuing to grow.
- **Reprocess held events**: after fixing the cause, reprocess the events in **Normalize → Quarantine**. Reprocessing is a manual, deliberate action: the resend queue exists for investigation, not for automatic repetition.

:::caution
The background processing capacity and the queue's memory limits are defined by the infrastructure team at deploy time. If the queue grows because the event volume is simply larger than the platform can handle, talk to the platform administrator.
:::

## An event in the resend queue with an error {#um-evento-na-fila-de-reenvio-com-erro}

Open **Normalize → Quarantine** to see the reason for each held event's failure. The most common reasons and what to do:

| Message | Cause | What to do |
|----------|-------|-------------|
| Connection refused | Destination down | Check the availability of the destination service. |
| 401 / 403 | Invalid credential | Generate a new credential and update the destination in **Route → Destinations** (admin). |
| 400 (bad request) | Event format rejected | Review the mapping in **Normalize → Mappings**. |
| 429 / 503 | Destination overloaded | Wait; it usually normalizes. If it persists, adjust the destination's send limit. |
| Resource not found (bucket / topic) | Resource does not exist at the destination | Create the resource in the destination service. |
| Timeout | Slow destination | Adjust the destination's timeout in **Route → Destinations** (admin). |
| Protection against unstable destinations triggered | Several failures in a row | Wait for the automatic reconnection or fix the root cause at the destination. |

After resolving the cause, reprocess the events directly on the **Normalize → Quarantine** screen.

## How delivery works {#como-funciona-a-entrega}

Understanding the event's path helps you know where to look when something fails.

1. **Collection**: CentralOps pulls data from the configured sources (Sophos Central, Wazuh, etc.).
2. **Normalization**: the event is converted to the standard format (OCSF).
3. **Routing**: CentralOps evaluates the routing rules, in order, and uses the first one that matches.
4. **Simultaneous delivery to multiple destinations**: the same event is sent to all of the rule's destinations.
5. **Delivery**: background processing delivers the event to each destination, with retries and protection against unstable destinations.
6. **Resend queue**: if delivery fails even after the retries, the event is held for manual review in **Normalize → Quarantine**.

### Protection against unstable destinations {#proteção-contra-destino-instável}

If a destination fails several times in a row, CentralOps temporarily stops sending to it, so as not to pile up failures. After a short interval, the platform tries to reconnect automatically. Each destination's state is visible in **Overview → Pipeline health**.

## Before adding a new destination {#antes-de-adicionar-um-novo-destino}

Before putting a new destination into production, confirm through the interface:

- [ ] **Overview → Pipeline health** shows the existing destinations as green or yellow.
- [ ] **Normalize → Quarantine** is not accumulating new events.
- [ ] A test event reached at least one destination.

## Next steps {#próximos-passos}

- **Event in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Did collection stop?** See [Collectors](../pipelines/collectors.md).
- **Configure a destination?** See [Destinations](../outputs/destinations.md).
- **Configure a routing rule?** See [Routing](../outputs/routing.md).
