---
sidebar_position: 6
title: "External destination down"
description: "How to identify and recover a destination (Splunk, Elasticsearch, S3, Sentinel, Kafka, OTLP) that stopped receiving events, using the CentralOps interface"
---

# External destination down

When an external destination stops receiving events, CentralOps stops delivering data to it, activates **protection against unstable destinations**, and **parks** the batches: they wait in the data plane and leave on their own, in order, when the destination comes back. Events that the destination **refuses outright** (invalid credential, a format it does not accept) go to the **resend queue**. This page explains how to recognize this situation in the interface, find the cause, and bring the destination back up.

> Destination configuration only appears to platform administrators, in the **Route → Destinations** menu.

## When to use {#quando-usar}

Use this page when you notice any of these signs in the interface:

- A destination shows a **red badge** ("unavailable") or yellow ("degraded") on the **Route → Destinations** screen.
- The destination's **Health** tab shows the **Waiting for the destination to come back** warning (parked batches).
- A destination's **resend queue** (Splunk, Elasticsearch, S3, Sentinel, Kafka, or OTLP) is growing: the destination is refusing events.
- The destination's **test connection** button fails.

Real SOC scenarios:

| Scenario | What you observe |
| --- | --- |
| Splunk stops accepting events overnight because the token expired | Red badge on the Splunk destination, resend queue rising, "authentication" type rejections |
| The Elasticsearch cluster becomes overloaded during an alert spike | Degraded destination, high latency, parked batches warning until it can keep up |
| Sentinel's collection rule (DCR) is renamed by the cloud team | Unavailable destination, "invalid collection rule" type rejections |

## Step 1: Confirm the failure in the interface {#passo-1--confirme-a-falha-na-interface}

1. Open **Route → Destinations**.
2. Click the destination with the problem.
3. Look at the destination's **health status**. The possible states are:

| State | Meaning |
| --- | --- |
| Healthy | The destination responds and events flow normally. |
| Degraded | Events have been accumulating in the resend queue in the last 24h, but the destination still partially responds. |
| Unavailable | Protection against unstable destinations was activated: CentralOps stopped trying to deliver and is parking the batches, which leave on their own when the destination comes back. |

4. Use the destination's **test connection** button. If the test fails, note the type of error shown: it indicates the cause and directs the fix in the sections below.

## Step 2: Identify the error type {#passo-2--identifique-o-tipo-de-erro}

If the destination is **refusing** events, they are in the **resend queue**: open it and see which type of rejection predominates. If it is **down or slow** (timeout, connection refused), the queue stays empty and the **Waiting for the destination to come back** warning appears in the **Health** tab. Use the **connection test** to see the error. The most common types and the corresponding action:

| Rejection type | Likely cause | Action |
| --- | --- | --- |
| Authentication | Expired or invalid credential (token, key, user/password) | Rotate the destination's credential (Step 3). |
| Too many requests | The destination is receiving more than it can handle | Reduce the destination's send speed (Step 3). |
| Response timeout | The destination or the network is slow/unavailable | Check the destination's availability with the responsible team. |
| Payload too large | Event batches are above the limit accepted by the destination | Reduce the send speed or adjust the destination's limit. |
| Format/schema rejected | The event format does not match what the destination expects | Adjust the mapping (menu **Normalize → Mappings**) and check pipeline health. |

## Step 3: Fix according to the destination type {#passo-3--corrija-conforme-o-tipo-de-destino}

All the fixes below are done on the destination's screen, in **Route → Destinations**. Select the destination and edit the indicated configuration.

### Expired credential (any destination) {#credencial-expirada-qualquer-destino}

This is the most common case when the rejection is **authentication**.

1. Open the destination in **Route → Destinations**.
2. Go to the destination's **credentials** area.
3. Use the **rotate/update credential** option and paste the new value (Splunk token, AWS access key, Kafka user and password, etc.).
4. Save and use the **test connection** button to confirm.

### Too many requests or timeout {#excesso-de-requisições-ou-tempo-esgotado}

When the destination is overloaded (rejections due to **too many requests**, **timeout**, or **payload too large**):

1. Open the destination in **Route → Destinations** and edit it.
2. Reduce the destination's **send speed** (number of simultaneous sends) to a lower value.
3. Save and test again. Increase the speed gradually once the destination stabilizes.

### Splunk {#splunk}

- Common errors: authentication, response timeout, failure to acknowledge receipt.
- If the rejection is **authentication**, generate a new token in Splunk and update the destination's credential (steps above).
- Check in the destination's address field whether the Splunk URL is correct (no trailing slash).
- If the rejections are due to overload, reduce the send speed.

### Elasticsearch / OpenSearch {#elasticsearch--opensearch}

- Common errors: authentication, too many requests, format/schema rejected.
- If the credential expired, rotate it in the destination.
- In case of **too many requests**, reduce the send speed.
- In case of **format/schema rejected**, check the mapping in **Normalize → Mappings** and the pipeline health in **Overview → Pipeline health**. If the cluster has an index problem, contact the team responsible for Elasticsearch.

### S3 {#s3}

- Common errors: authentication (access credentials), timeout, payload too large.
- If the credential expired, rotate the access key in the destination.
- If there is a permission block (the destination cannot write to the bucket), the bucket's permissions are defined at the cloud provider. Contact the team responsible for the cloud account.

### Azure Sentinel {#azure-sentinel}

- Common errors: authentication, invalid collection rule (DCR), timeout.
- CentralOps renews access automatically. If the authentication failure persists, check the address and collection rule configured in the destination.
- If the rejection is **invalid collection rule**, the rule may have been renamed or removed in the Azure portal:
  1. Ask the cloud team to confirm, in the Azure portal, that the collection rule exists and is enabled, and to provide the updated identifier.
  2. In **Route → Destinations**, edit the Sentinel destination, update the collection rule identifier, and save.

### Kafka {#kafka}

- Common errors: authentication (SASL), broker unavailable, incompatible schema.
- If the rejection is **authentication**, edit the Kafka destination and check that the authentication mechanism matches the broker's; rotate the user and password if needed.
- If the topic does not exist in Kafka or the schema is incompatible, topic creation and schema registration are done on the Kafka side. Contact the team responsible for Kafka.

### OTLP (OpenTelemetry) {#otlp-opentelemetry}

- Common errors: timeout, invalid format, certificate/TLS.
- In case of **timeout**, reduce the destination's send speed.
- Certificate (TLS) problems with your own certificates or custom chains depend on configuration done on the server. **This configuration is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.**

## Step 4: Test and monitor recovery {#passo-4--teste-e-acompanhe-a-recuperação}

1. Use the destination's **test connection** button. If it passes, the destination is responding again.
2. Monitor the destination for a few minutes in **Route → Destinations**:
   - The status should return to **healthy**.
   - The **Waiting for the destination to come back** warning disappears when the last parked batch leaves. There is nothing to do: they leave on their own, in the order they arrived.
   - If the destination refused events during the problem (credential, format), reprocess the **resend queue** after fixing the cause (see [Resend queue](./dlq-and-destination-delivery.md)).

> **How protection against unstable destinations works:** after a few failures in a row, CentralOps stops trying to deliver and parks the batches, instead of insisting and overloading the destination. After a short wait period, it makes a probe attempt. If it passes, delivery resumes normally and the parked batches leave; if it fails, it waits a bit longer before trying again. That is why, after fixing the cause, recovery may take a few minutes until the next probe attempt. A destination that is down does not hold up the others: each one waits and comes back on its own.

## How long batches wait {#quanto-tempo-os-lotes-esperam}

Parked batches are kept for **7 days** (default). After that, the data plane deletes them and the events are lost. For a destination that will be down for longer, ask the platform administrator to increase the parking retention (`KAFKA_PARKED_RETENTION_MS`) before the deadline, or to turn off the routes that point to it.

### If the waiting queue shrinks slowly {#se-a-fila-de-espera-cai-devagar}

CentralOps joins batches for the same destination and organization into a single request, and keeps up to four requests going at once. If the queue still does not shrink, the destination is getting more than it can write. In this order:

1. Find out on the destination why each request takes so long.
2. If it can take more, raise `KAFKA_PARKED_INFLIGHT_PER_PARTITION`.
3. To buy time, raise `KAFKA_PARKED_RETENTION_MS`.

The default values are in [Configuration](../deployment/configuration.md#data-plane-dedupe-e-estacionamento). A destination set to ordered delivery still gets one request at a time.

## Prevention {#prevenção}

To reduce the chance of a destination going down without warning:

- **Test the connection periodically.** Use the **test connection** button in **Route → Destinations** from time to time, especially on destinations whose credentials expire (short-lived tokens, keys rotated by the cloud team).
- **Monitor parking and the resend queue.** In **Route → Destinations**, the **Waiting for the destination to come back** warning and a rising resend queue are the first signs of a destination with a problem.
- **Turn on the ready-made alerts.** Two of them cover the waiting queue: **batches waiting for 30 minutes** (warning) and **batch waiting for more than 5 days** (critical, because it is deleted at 7 days). See [Ready-made alerts](../operations/observability.md#alertas-prontos).
- **Follow pipeline health.** The **Overview → Pipeline health** screen shows the overall delivery health and helps identify degraded destinations before a complete outage.
- **Keep credentials up to date.** Agree with the teams that own the destinations (Splunk, cloud, Kafka) on a notice before rotating credentials, so you can rotate the credential in CentralOps in the same window.

> The console does not send notifications yet. To get them by email, Telegram, or Teams, use the Alertmanager that ships with the observability stack.

## When to escalate {#quando-escalar}

Escalate if, after fixing the cause and testing, the destination remains unavailable, the parked batches warning does not go away, or the resend queue does not drain:

1. **Gather evidence through the interface:**
   - The destination's status and the **connection test** result.
   - The predominant rejection type in the **resend queue** (a screenshot helps).
   - The destination's identification (name and type).
2. **Contact the team that owns the destination:**
   - Splunk: the team responsible for Splunk.
   - Elasticsearch / OpenSearch: the database or infrastructure team.
   - S3 / Sentinel / Kafka: the cloud or operations team.
3. **Contact the platform administrator** if the cause appears to be in CentralOps's own delivery (for example, all destinations of the same type went down at the same time) or if the fix requires a configuration change made at deploy.
