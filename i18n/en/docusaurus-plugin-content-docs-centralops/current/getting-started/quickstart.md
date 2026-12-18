---
sidebar_position: 4
title: Quickstart — from event to destination in 15 minutes
description: Connect your first security source to CentralOps and confirm that events reach your SIEM, in a few minutes through the interface.
---

# Quickstart: from event to destination in 15 minutes

CentralOps collects telemetry from many security sources, normalizes everything to a canonical format (OCSF), and delivers it to one or more destinations (SIEMs, data lakes, and the like). This guide shows the full path: connect a source, create the destination, write the route that links one to the other, and watch the first event arrive.

## When to use it {#quando-usar}

Use this guide when you are going to:

- **Connect your first security source** to CentralOps and want to confirm that events really reach your SIEM.
- **Validate a new integration** before trusting it in production: test credentials, collection, and delivery all at once.
- **Run a proof of concept** in a SOC environment: show the team that telemetry flows from the source to the destination without touching infrastructure.

Estimated time: about 15 minutes. You need an **administrator** account in CentralOps.

## Prerequisites {#pré-requisitos}

- You have an **administrator** account in CentralOps.
- You have administrative access to your organization's **Sophos Central**.
- You generated a **Client ID** and a **Client Secret** in Sophos.

Don't have the Sophos credentials yet? Follow the [Sophos integration guide](../integrations/sophos.md) and come back here.

:::info[The path has four pieces, not two]
Collecting is not enough to deliver. An event only reaches your SIEM if there is **an integration** that brings it in, **a destination** that receives it, and **a route** that links the two. There is no factory-default destination or rule that sends everything somewhere by default: without a route that matches, the event goes to the fallback destination or to the DLQ. Steps 2, 3, and 4 build exactly these three pieces.
:::

## Step 1: get the credentials in Sophos (5 min) {#passo-1-obter-as-credenciais-no-sophos-5-min}

In the Sophos Central console:

1. Open your organization's API credential settings.
2. Create a new credential (or add one, if one already exists).
3. Give it a recognizable name, such as "CentralOps".
4. Grant at least read permission for alerts (and for cases, if you use XDR).
5. Copy the **Client ID** and the **Client Secret** and store them in a safe place.

Also note down:

| Item | Where to find it |
|------|----------------|
| **Region** | Appears in your Sophos URL (for example, `api-eu...` indicates the EU region). |
| **Tenant ID** | In Sophos' organization settings, in the identification field. |

## Step 2: create the input integration (4 min) {#passo-2-criar-a-integração-de-entrada-4-min}

1. In the side menu, open **Collect → Integrations**.
2. Click the button to add a new integration.
3. Select **Sophos**.
4. Fill in the fields:
   - **Name**: something that identifies the source, such as "EDR - Corporate Endpoints".
   - **Client ID**, **Client Secret**, **Tenant ID**, and **Region**: the data from Step 1.
   - **Organization**: select the correct organization, if you operate in multi-organization mode.
5. Use the **test the connection** option. The response should indicate success.
6. **Save** the integration.

![CentralOps integrations list](/img/centralops/console/console-integracoes.png)

When you save, CentralOps stores the credentials encrypted, validates them with Sophos, and schedules the first collection.

## Step 3: create the output destination (2 min) {#passo-3-criar-o-destino-de-saída-2-min}

The destination is where the normalized events go. **A new installation comes with no destination ready**: you create the first one here.

1. In the side menu, open **Route → Destinations** (visible only to administrators).
2. Use the button to add a destination.
3. Choose the type compatible with your SIEM. For Wazuh, use Syslog RFC 5424 or JSONL; there are also Splunk HEC, S3, Elastic, Kafka, and others.
4. Give the destination a name, such as "Primary SIEM".
5. Fill in the connection details (address, port, and connection security).
6. **Test the connection** and **save**.

![Configured destinations](/img/centralops/console/console-destinos.png)

:::tip[Who configures the destination's connection details?]
Your SIEM's address, port, and certificates are usually set by the infrastructure team at deploy time. If you do not know these values, talk to the platform administrator before creating the destination.
:::

## Step 4: create the route that links source and destination (2 min) {#passo-4-criar-a-rota-que-liga-fonte-e-destino-2-min}

The route is the piece that decides **where each event goes**. Without it, what you collected in Step 2 does not reach the destination from Step 3.

1. In the side menu, open **Route → Routes**.
2. Click to create a new route.
3. Give it a name that describes the intent, such as "Sophos to the primary SIEM".
4. In the condition, filter by the vendor of the integration you created.
5. Select the destination from Step 3.
6. Mark the route as **final** if it should end the evaluation, and save.

![Delivery routes](/img/centralops/console/console-rotas.png)

Routes are evaluated in priority order, and **the first rule that matches wins**. A non-final route continues the evaluation, which lets you deliver the same event to more than one place.

:::tip
Use the **Simulate** button before trusting the rule in production. It runs the condition against sample events and shows which destinations each one would land in, without delivering anything.
:::

## Step 5: wait for the first collection (2 min) {#passo-5-aguardar-a-primeira-coleta-2-min}

Right after saving, the integration is **waiting for the first collection**. Wait 2 to 3 minutes. When Sophos returns alerts, the events are normalized and forwarded according to the routes.

Follow along in **Overview → Pipeline health**: each source shows the volume per minute, when the last collection was, and how many events fell into drift or quarantine in the last 24 hours.

![Pipeline health by source](/img/centralops/console/console-saude-pipeline.png)

## Step 6: verify delivery (2 min) {#passo-6-verificar-a-entrega-2-min}

You can confirm success in three ways, from the most definitive to the diagnostic one.

### Option A — at your final destination (end-to-end success criterion) {#opção-a--no-seu-destino-final-critério-de-sucesso-de-ponta-a-ponta}

Open your SIEM's interface and look for the newly arrived events, filtering by the vendor "Sophos" or by a recent timestamp. If the event appears there normalized, the pipeline is working end to end.

### Option B — in Data flow (if the destination is unavailable right now) {#opção-b--pelo-fluxo-de-dados-se-o-destino-estiver-indisponível-agora}

Open **Route → Data flow**. The screen shows the live topology: sources on the left, routes in the middle, destinations on the right, with the volume passing through each edge. It is the fastest way to see where the flow stopped.

![Data flow topology](/img/centralops/console/console-fluxo.png)

The four cards at the top separate what was **collected**, **routed**, **dropped**, and **delivered**. If collected is greater than zero and delivered is zero, the problem is between the route and the destination, not in collection.

### Option C — in Quarantine (only if something went wrong) {#opção-c--pela-quarentena-somente-se-algo-deu-errado}

If the events do not appear anywhere:

1. Open **Normalize → Quarantine**.
2. Look for events that failed (mapping or validation error).
3. Open an event to see the error details and understand the cause.

Under normal conditions, an empty Quarantine is a sign that the pipeline is healthy.

## Expected status at the end {#status-esperado-ao-final}

| Item | Expected status |
|------|-----------------|
| **Integration** | Active, no error |
| **Destination** | Created and tested successfully |
| **Route** | Enabled, linking the source to the destination |
| **Collection** | Events arriving on each cycle |
| **Normalization** | Events converted to OCSF |
| **Delivery** | Events reaching the destination |
| **Quarantine** | Empty (or only with configuration errors, not delivery errors) |

The volume of events per cycle depends entirely on what your source is generating: there is no fixed expected number.

## Next steps {#próximos-passos}

**Explore multiple destinations and routing:**

- [Destinations](../outputs/destinations.md) to configure S3, Splunk, Elastic, Kafka, and others.
- [Routing](../outputs/routing.md) to create finer rules, such as critical events to the main SIEM and verbose logs to a cheaper destination.

**Go deeper into collection and normalization:**

- [Dashboard](../operations/dashboard.md) for indicators, volume, and health.
- [Quarantine](../operations/quarantine.md) for analysis and reprocessing of events with errors.
- [Mappings](../normalization/overview.md) to adjust the normalization rules.
- [More integrations](../integrations/overview.md) to add other sources.

## Troubleshooting {#solução-de-problemas}

### The integration does not collect {#a-integração-não-coleta}

1. Open **Collect → Integrations** and click the integration.
2. Check the state and the health indicator.
3. Open the error details to understand why collection failed (for example, rejected credentials or request limit reached).

### Authentication error (credentials rejected) {#erro-de-autenticação-credenciais-rejeitadas}

Sophos refused the credentials. Check that the **Client ID**, **Client Secret**, **Tenant ID**, and **Region** are correct, and that the credentials are still active in Sophos Central. To fix it, edit the integration in **Collect → Integrations** and save again.

### Events are collected but do not reach the destination {#os-eventos-são-coletados-mas-não-chegam-ao-destino}

This is the most common failure for people just starting out, and it is almost always the route.

1. Open **Route → Routes** and confirm that there is an enabled route whose condition matches the events from this source. Use **Simulate** to check.
2. If the route is right, open **Route → Destinations**, click the destination, and look at the delivery metrics. Is there a connection error?
3. Use **test the connection** to validate the address and credentials.
4. Confirm with the administrator that the network between CentralOps and the destination is open.

### Quarantine is full of events {#a-quarentena-está-cheia-de-eventos}

This indicates a failure in normalization or validation. See [normalization troubleshooting](../normalization/troubleshooting.md).

### No events anywhere {#nenhum-evento-em-lugar-nenhum}

The first collection can take a few minutes. If it is still empty after 5 to 10 minutes, review the credentials (Step 2) and confirm in **Overview → Pipeline health** whether the source records any collection.
