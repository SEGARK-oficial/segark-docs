---
sidebar_position: 8
title: "Destination: Apache Kafka"
description: Publish normalized events to an Apache Kafka topic or a compatible one (Redpanda, AWS MSK, Confluent Cloud, Event Hubs), with idempotent delivery.
---

# Destination: Apache Kafka

The **Apache Kafka** destination publishes CentralOps' already-normalized events to a Kafka topic, where other tools can consume them in real time. It works with Apache Kafka and compatible platforms: Redpanda, AWS MSK, Confluent Cloud, and Azure Event Hubs (on the Kafka endpoint).

Each event becomes a message on the topic. Messages are delivered idempotently, meaning CentralOps avoids duplicating the same event on the topic even when it needs to resend a batch.

:::info[Who configures it]
Creating and configuring destinations is a task for the platform **administrator**. The screens mentioned here (**Destinations**, **Routes**, **Data flow**) only appear for administrators.
:::

## When to use {#quando-usar}

| SOC scenario | Why use Kafka as a destination |
|----------------|---------------------------------|
| **Feed a data lake** | You want to store all normalized events in a data lake (for example S3/Iceberg) for long-term investigations. Kafka serves as a streaming buffer between CentralOps and the tool that writes to the lake. |
| **Centralize multiple regions/SIEMs** | You have collectors in more than one region and want to consolidate everything into a single stream. Several integrations send to the same Kafka topic, and a single dashboard sees the data from all of them. |
| **Trigger real-time automation (SOAR)** | You want to react to critical alerts the moment they arrive. An orchestration tool consumes the topic and triggers actions (open a ticket, notify the on-call, run a playbook). |

## What you will need to provide {#o-que-você-vai-precisar-informar}

When you register the destination, CentralOps asks for the connection data for the Kafka cluster. The cluster administrator provides these values.

| Field | What it is |
|-------|---------|
| **Servers (bootstrap)** | Addresses of the Kafka brokers, separated by commas (e.g., `b1.kafka.local:9092,b2.kafka.local:9092`). |
| **Topic** | Name of the topic that will receive the events (e.g., `security-events`). The topic must exist in the cluster. |
| **Security protocol** | How the connection is protected: with encryption (TLS) and/or authentication (SASL). The recommended setup in production is with encryption **and** authentication. |
| **Authentication mechanism** | When there is authentication, which method the cluster uses (for example SCRAM-SHA-256). SCRAM is recommended over a plain-text password. |
| **User** | Username provided by the Kafka cluster administrator (when there is authentication). |
| **Password** | The user's password. It is stored encrypted in the platform's vault. |
| **Verify certificate (TLS)** | Keep it **on** in production to validate the broker's certificate. |
| **Acknowledgments (acks)** | Write acknowledgment level. The recommended one is **all** (`all`), which ensures greater durability. |

:::tip[Do not have this data?]
Broker addresses, topic, protocol, user, and password are provided by whoever administers the Kafka cluster. If you do not have them yet, ask the Kafka cluster administrator before registering the destination. Creating the topic and the authentication users is done by the team that operates Kafka — it is not done through the CentralOps interface.
:::

## How to register the destination {#como-cadastrar-o-destino}

### 1. Open the destinations screen {#1-abrir-a-tela-de-destinos}

In the side menu, go to **Route → Destinations** and click to add a new destination.

### 2. Choose the type {#2-escolher-o-tipo}

Select **Apache Kafka** from the list of destination types and continue.

### 3. Fill in the configuration {#3-preencher-a-configuração}

Fill in the fields described in the table above:

- Give the destination a **name** (e.g., `Kafka Production`).
- Enter the **servers (bootstrap)** and the **topic**.
- Choose the **security protocol** and, if there is authentication, the **mechanism** and the **user**.
- Keep **Verify certificate (TLS)** on and **Acknowledgments** at **all**.

### 4. Register the password {#4-cadastrar-a-senha}

If the cluster requires authentication, enter the user's **password** in the indicated field. It is stored encrypted in the platform's vault and is not visible after being saved.

### 5. Test the connection {#5-testar-a-conexão}

Use the **test connection** button. CentralOps tries to connect to the broker and confirm that the topic exists. If everything is fine, it shows a confirmation with the topic and the number of partitions found.

If the test fails, see the section [If something goes wrong](#se-algo-der-errado).

### 6. Save {#6-salvar}

Save the destination. It is immediately available to be used in routing.

## How to send events to the destination {#como-enviar-eventos-para-o-destino}

Registering the destination does not send events by itself. You need to create a routing rule that points the desired events to this destination.

1. In the side menu, go to **Route → Routes** and create a new rule.
2. Select the **source** (the collector or integration the events come from).
3. Choose the Kafka **destination** you registered.
4. Define a **filter** if you want to send only part of the events (for example, only those with higher severity).
5. Activate the rule.

From then on, events that match the filter are published to the topic.

### Monitor the flow {#acompanhar-o-fluxo}

To view events leaving CentralOps toward Kafka, use the **Route → Data flow** screen, which shows the path of events from the source to each destination.

Checking the messages inside the Kafka topic itself is done by whoever operates the cluster, with Kafka's consumption tools — this is outside the CentralOps interface.

## Delivery guarantees {#garantias-de-entrega}

| Guarantee | What it means in practice |
|----------|----------------------------|
| **No duplicates on resend** | If CentralOps needs to resend a batch (for example after an instability), the same event is not duplicated on the topic within a sending session. |
| **Order preserved per event** | Events related to the same key always land in the same partition, preserving the order among them. |
| **Greater durability** | With **Acknowledgments = all**, the broker only confirms the write after the replicas record the message, reducing the risk of loss when the cluster has several replicas. |

:::note[About "not duplicating"]
Protection against duplicates happens in CentralOps' sending to Kafka. It does **not** automatically guarantee that your consuming tool processes each event only once. Whoever consumes the topic must handle the possibility of reprocessing on the consumer side (for example, ignoring an event already seen). Set this up with the team that operates the consumer.
:::

## Monitor the destination's health {#acompanhar-a-saúde-do-destino}

To see whether the destination is healthy, go to **Overview → Pipeline health** and find the Kafka destination. There you follow indicators such as:

- **Accepted events** — how many events were published successfully.
- **Rejected events** — how many failed (for example, due to authentication or an unavailable broker).
- **Rejection rate** — percentage of rejected events relative to the total.
- **Latency** — how long it takes, on average, to publish an event.

A growing number of rejected events usually indicates a connection or credential problem — see below.

## If something goes wrong {#se-algo-der-errado}

The table below separates what **you can fix through the interface** from what needs the **Kafka cluster administrator**.

| Symptom | What to do |
|---------|-------------|
| **Failed to connect / broker unreachable** in the connection test | Confirm that the server (bootstrap) addresses and the port are correct. If they are correct and it still does not connect, the broker may be down or blocked by a firewall/network — **contact the Kafka cluster administrator**. |
| **Topic does not exist** | Confirm the topic name in the configuration field. If the name is right, the topic has not been created in the cluster yet — **ask the Kafka cluster administrator** to create it, then test the connection again. |
| **Invalid credential / authentication failure** | Check that the user and authentication mechanism are correct for this cluster. Register the password again and click test connection. If it persists, confirm the credentials with the Kafka cluster administrator. |
| **Destination inactive until the password is registered** | The destination stays inactive while there is no valid credential. Register the password in the indicated field and test the connection to reactivate it. |
| **Events are not reaching the destination** | Check whether there is an active routing rule pointing to this destination (**Route → Routes**) and whether the filter is excluding the events. Follow the path in **Route → Data flow**. |

:::caution[When you need the infrastructure team]
Creating the topic and users, and the availability of the Kafka cluster, are the responsibility of whoever operates Kafka. These points are defined outside the platform. If you need them, talk to the platform administrator or the Kafka cluster administrator.
:::

## Next steps {#próximos-passos}

- **Events stopping before reaching the destination?** See [Quarantine](../operations/quarantine.md).
- **Want to adjust which events go to Kafka?** See [Routing](./routing.md).
- **Want to see the path of events to the destination?** Use the **Route → Data flow** screen.
