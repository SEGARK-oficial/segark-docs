---
sidebar_position: 9
title: Fortinet FortiGate
description: Receive Fortinet FortiGate traffic and security events in CentralOps over syslog, with a Vector edge-collector and an ingest token, step by step.
---

# Fortinet FortiGate

Connect the Fortinet FortiGate to CentralOps to collect network traffic and security events in real time. The FortiGate sends events via syslog to an edge-collector (Vector), which validates them and forwards them to CentralOps securely and resiliently.

## When to use {#quando-usar}

- **Centralize firewall traffic events.** Bring in the FortiGate's packet negotiation logs, blocks, accepts, and application activity to correlate with endpoint alerts.
- **Investigate suspicious network activity.** Look for source, destination, port, and protocol patterns without leaving CentralOps.
- **Forward to SIEM and response.** Once collected, events follow the routing rules to your destinations (SIEM, data lake, response automation).

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates the integration and issues the token (menu **Collect -> Integrations**).
- **Infrastructure administrator:** configures Vector near the FortiGate and validates connectivity.
- **Other roles:** view the events already collected (menu **Detect -> Saved queries**).

## Prerequisites {#pré-requisitos}

Before you start, make sure you have:

- **Administrator** access on the FortiGate to configure syslog.
- **Administrator** access in CentralOps, to create the integration.
- A server or container with **Docker** and **Docker Compose** to run the Vector edge-collector.
- **Network connectivity:** Vector must reach the FortiGate on port **UDP 5514** (syslog) and CentralOps on port **443** (HTTPS for sending).

## Step 1: Create the integration in CentralOps {#passo-1-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click to add a new integration.
3. Choose **Fortinet FortiGate** from the list of platforms and continue.
4. Fill in the field below:

   | Field | What to enter |
   |---|---|
   | Name | A name to identify this connection, for example "FortiGate - Headquarters". |

5. The integration does not need credentials: the FortiGate uses token authentication on ingest.
6. Save the integration.

## Step 2: Issue the ingest token {#passo-2-emitir-o-token-de-ingestão}

After saving, the integration shows a **"Push ingestion"** panel with the authentication token.

1. Click **"Issue new token"** (if there is no active one).
2. Copy the full token and store it securely.

:::warning[Store the token securely]
The token is a sensitive credential. Revoke it and issue a new one if you suspect it has been compromised.
:::

## Step 3: Run the Vector edge-collector {#passo-3-rodar-o-edge-collector-vector}

Vector is a lightweight collector that runs near the FortiGate, receives syslog, and forwards it to CentralOps.

### Prepare the environment variables {#preparar-as-variáveis-de-ambiente}

On a machine with Docker and Docker Compose, create a `.env` file with:

```env
CENTRALOPS_INGEST_URL=https://seu-dominio/api/ingest/traffic
CENTRALOPS_INGEST_TOKEN=<token copiado no Passo 2>
```

Replace `seu-dominio` with the URL of your CentralOps and paste the exact token.

### Start Vector {#iniciar-o-vector}

In the same folder as the `.env`, run:

```bash
docker compose -f compose/edge/docker-compose.edge.yml up -d
```

Confirm that the container is up:

```bash
docker compose ps
```

Vector now listens for syslog on **UDP 5514** and is ready.

## Step 4: Configure syslog on the FortiGate {#passo-4-configurar-o-syslog-do-fortigate}

Open the FortiGate administration console and configure the syslog server pointing to Vector.

```
config log syslogd setting
  set status enable
  set server "<IP_DO_VECTOR>"
  set port 5514
  set format default
end
```

Replace `<IP_DO_VECTOR>` with the IP address or host name of the machine where Vector is running. The format **must be "default"**, so that the FortiGate sends key=value pairs that Vector can parse.

:::info[Test connectivity]
If the FortiGate cannot reach Vector, confirm:
- The IP or host name is correct.
- The firewall allows outbound UDP 5514 from the FortiGate.
- Vector is running (`docker compose ps`).
:::

## Step 5: Verify collection {#passo-5-verificar-a-coleta}

### Through the integration panel {#via-painel-da-integração}

1. Go back to CentralOps, menu **Collect -> Integrations**, and select the FortiGate integration.
2. In the **"Push ingestion"** panel, watch the **queue depth**: it should rise when events arrive, then fall about 20 seconds later (while Vector sends to CentralOps).

### Through event search {#via-busca-de-eventos}

1. Go to **Detect -> Saved queries**.
2. Look for events with `type: network_activity` or `source: fortigate`.
3. If nothing appears, see the [Troubleshooting](#solução-de-problemas) section.

## What is collected {#o-que-é-coletado}

Each FortiGate traffic event is normalized to the **OCSF Network Activity** standard with fields such as:

| Field | Description | Example |
|---|---|---|
| **srcip** | Source IP | `192.168.1.50` |
| **dstip** | Destination IP | `8.8.8.8` |
| **srcport** | Source port | `54321` |
| **dstport** | Destination port | `443` |
| **action** | Firewall action | `accept`, `deny` |
| **service** | Service name | `https`, `dns` |
| **app** | Application / category | `web-application` |
| **sentbyte** | Bytes sent | `1024` |
| **rcvdbyte** | Bytes received | `2048` |
| **devname** | Outbound interface | `port1`, `wan1` |
| **user** | Associated user (if authenticated) | `domain\usuario` |
| **timestamp** | Event time | `2026-06-26T10:30:00Z` |

CentralOps converts to OCSF automatically. If an event cannot be normalized (for example, an invalid timestamp field), it goes to **Quarantine** (menu **Normalize -> Quarantine**) for review.

:::note[Timestamp required]
Vector adds an ISO-8601 timestamp automatically. Confirm that the FortiGate is synchronized with NTP.
:::

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| **401 (Unauthorized) error in Vector** | Invalid or expired token | Go back to step 2, issue a new token in the integration panel, and update the `.env`. Restart Vector: `docker compose restart`. |
| **Vector receives no syslog (no events coming in)** | The FortiGate cannot reach Vector, or a firewall is blocking UDP 5514 | Confirm the IP/host name on the FortiGate. Test connectivity: `telnet <IP_DO_VECTOR> 5514` (or `nc -u` for UDP). If blocked, open it on the firewall. |
| **Events in quarantine** | Invalid format or timestamp | Confirm that the FortiGate is using the "default" format (key=value pairs). Check the FortiGate's NTP synchronization. Open **Normalize -> Quarantine** to see the rejected content. |
| **Ingest queue does not drain (keeps growing)** | CentralOps unavailable or wrong URL | Confirm the URL in the `.env` (no typos). Test with `curl`: `curl -X POST -H "Authorization: Bearer <token>" -d '{}' https://seu-dominio/api/ingest/traffic`. If it does not respond, talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Events showing up?** See the [Dashboard](../operations/dashboard.md).
- **Something in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Redirect to other destinations?** See [Routing](../outputs/routing.md).
- **Add another vendor?** See the [Integrations overview](./overview.md).
