---
sidebar_position: 5
title: "Destination: Elasticsearch / OpenSearch"
description: Configure a destination to send your normalized events to an Elasticsearch or OpenSearch cluster, with duplicate-free delivery and support for LGPD deletion.
---

# Destination: Elasticsearch / OpenSearch

An Elasticsearch / OpenSearch **destination** sends the events already normalized by CentralOps to your search cluster. From there, you use the cluster's own search and dashboard tools (Kibana / OpenSearch Dashboards) to investigate and visualize the data.

Delivery is duplicate-free: if the same event is resent (for example, after a network instability), it does not appear twice in the index.

:::note[Who configures]
Creating and editing destinations is an **administrator** task. The **Destinations**, **Routes**, and **Data flow** screens only appear to those with the admin role. Analysts and operators can monitor the destination's health, but not create it.
:::

## When to use {#quando-usar}

- **Centralize several collectors in one cluster.** You collect from Sophos, Wazuh, and other platforms in different regions and want all normalized events in a single Elasticsearch, ready for a unified dashboard in Kibana.
- **Serve several customers (MSSP) in the same cluster.** You provide service to multiple organizations and want to send everything to a shared cluster, keeping separation by organization for queries and for on-demand data deletion.
- **Retain events for compliance.** You need to keep a long event history for auditing and maintain a dedicated archive index, with retention controlled in the cluster itself.

## Before you start {#antes-de-começar}

Gather this information about the destination cluster. If you do not have it, ask the Elasticsearch / OpenSearch cluster administrator.

| What you need | Detail |
|--------------------|---------|
| **Cluster address** | The cluster's HTTPS URL (for example, `https://seu-cluster:9200`). |
| **Authentication method** | An API key (Elasticsearch) **or** a username and password pair (Basic Auth). |
| **Destination index** | The name of the index where events will be written. |
| **Credential permissions** | The credential must be able to create/write to the index and delete records (required to fulfill LGPD deletion requests). |

### About your own TLS certificate {#sobre-certificado-tls-próprio}

If the cluster uses a certificate issued by a private certificate authority (CA), CentralOps needs to recognize that CA to validate the connection securely. **This configuration is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.**

## How to create the destination {#como-criar-o-destino}

Go to the **Collect → Integrations** menu to confirm that your collectors are active, and then to the **Route → Destinations** menu to create the destination.

### 1. Start a new destination {#1-iniciar-um-novo-destino}

On the **Destinations** screen, start creating a new destination and choose the **Elasticsearch / OpenSearch** type.

### 2. Fill in the connection details {#2-preencher-os-dados-de-conexão}

| Field | What to enter |
|-------|----------------|
| **Name** | A name you will recognize (e.g., "Elasticsearch Production"). |
| **Cluster address** | The cluster's HTTPS URL. |
| **Index** | The destination index. |
| **Authentication method** | API key, username and password, or no authentication. |
| **Validate certificate** | Leave it **enabled** whenever possible. Turning it off reduces connection security and should only be used in test environments. |

### 3. Enter the credential {#3-informar-a-credencial}

Paste the API key (or password) into the indicated field. CentralOps encrypts this credential automatically: the original value is never displayed back or shown in logs.

### 4. Test the connection {#4-testar-a-conexão}

Use the **test connection** button. CentralOps checks whether it can reach the cluster, whether the credential is valid, and whether the certificate is accepted. You will see a success confirmation or a message indicating what failed.

### 5. Save {#5-salvar}

Save the destination. It becomes active and starts receiving events. In the destination list, a health indicator shows the current status (see [Monitor health](#acompanhar-a-saude-do-destino)).

## How events are delivered {#como-os-eventos-são-entregues}

You do not need to configure any of this: it is the destination's default behavior. It is worth knowing in order to interpret the health screen:

- **Batch sending.** Events are grouped and sent to the cluster in batches, which keeps delivery efficient at high volume.
- **No duplication.** Each event carries a unique identifier. If a batch is resent after a failure, the events that already arrived are recognized and are not written again.
- **Automatic retries.** Temporary failures (cluster busy, unavailable for a moment) trigger automatic retries, with increasing wait between them.
- **Protection against unstable destinations.** If the cluster starts failing persistently, CentralOps pauses sending for a short period so as not to overload it, and resumes on its own when it responds again.
- **Resend queue.** Events that could not be delivered (for example, rejected by the cluster) are kept in a resend queue, where you can inspect them and try to send them again.

### Advanced delivery settings {#ajustes-avançados-de-entrega}

Parameters such as batch size, number of retries, and timeout have default values that suit most cases. When the cluster requires fine tuning (for example, smaller batches because it is overloaded), these values can be reviewed by the infrastructure team. **If you need to change them, talk to the platform administrator.**

## Data deletion (LGPD / GDPR) {#exclusão-de-dados-lgpd--gdpr}

When you need to remove an organization's data to fulfill a deletion request, CentralOps removes those events from the destination cluster completely: both those that were already delivered and those still in the resend queue. The removal is safe to repeat: deleting something that no longer exists does not cause an error.

This flow is conducted by the platform administrator from the administration screens. Since CentralOps keeps separation by organization at write time, the deletion hits exactly the events of the indicated organization.

## Monitor the destination's health {#acompanhar-a-saude-do-destino}

### Health indicator {#indicador-de-saúde}

On the **Route → Destinations** screen, each destination shows a health indicator:

| Color | Meaning |
|-----|-------------|
| **Green** | Events being delivered normally, with nothing pending. |
| **Yellow** | Events arriving, but there are items in the resend queue. |
| **Red** | Delivery interrupted: the cluster is unavailable or refusing events. |
| **Gray** | Destination disabled. |

### Metrics {#métricas}

When you open the destination, you can follow indicators such as events per second, data volume, cluster response time, and the number of events in the resend queue over the last 24 hours. They serve to identify bottlenecks and performance drops.

### Resend queue {#fila-de-reenvio}

When you open the destination, you find the resend queue with the events that could not be delivered, each with the reason and time. There you can:

- **Inspect the event** to understand why it was rejected.
- **Resend the event** to put it back in the delivery queue after the cause has been fixed.

## Troubleshooting {#resolução-de-problemas}

As an interface user, you monitor the destination through the indicator color and the error messages shown on screen. Most causes involve the Elasticsearch / OpenSearch cluster itself, which is normally administered by another team.

| What you see | What it usually means | What to do |
|---------------|--------------------------|-------------|
| Failure to connect / "could not reach the cluster" | The address is wrong, the cluster is down, or there is a network block between CentralOps and the cluster. | Confirm the address entered in the destination. If it is correct, ask the cluster administrator to check that it is up and reachable. |
| Authentication error / "invalid credential" | The API key or password expired, was revoked, or does not have enough permission. | Generate or request a new credential with permission to write and delete in the index, and update it in the destination. |
| Certificate error / "untrusted certificate" | The cluster uses a certificate from an authority that CentralOps does not yet recognize. | Talk to the platform administrator to register the cluster's certificate. |
| Red indicator with a growing resend queue | The cluster is refusing writes, which is common when it is out of disk space or has internal problems. | Notify the Elasticsearch / OpenSearch cluster administrator. When it recovers, the events in the resend queue can be resent. |

If the problem persists even after checking these points, contact the platform administrator with the destination's name and the time the error started.

## Detailed use cases {#casos-de-uso-detalhados}

### Centralize several collectors in one cluster {#centralizar-vários-coletores-em-um-só-cluster}

1. In **Collect → Integrations**, confirm that the collectors (for example, Sophos and Wazuh) are active and collecting.
2. Create a single Elasticsearch destination pointing to the central cluster.
3. In Kibana (or OpenSearch Dashboards), build a unified dashboard. You can separate events by source platform using the fields CentralOps fills in on each event.

### Isolation by organization (MSSP) {#isolamento-por-organização-mssp}

1. Create a single destination for the shared cluster.
2. CentralOps already tags each event with the source organization at write time, so per-customer queries are straightforward in Kibana.
3. When a deletion request arrives for a customer, the platform administrator runs the LGPD deletion and that organization's events are removed from the cluster.

### Compliance and retention {#conformidade-e-retenção}

1. In your cluster, create a dedicated index for long-term archiving.
2. Create a destination pointing to that index.
3. Configure the desired retention policy (for example, several years) in the Elasticsearch / OpenSearch cluster itself.

## Next steps {#próximos-passos}

- **Confirm that data is arriving?** Go to the **Detect → Saved queries** menu and search for the events.
- **Events not being delivered?** Open the destination in **Route → Destinations** and review the resend queue.
- **Add another destination?** See [Destinations: Overview](./overview.md).
- **Understand how events are directed?** See [Routing](./routing.md).
