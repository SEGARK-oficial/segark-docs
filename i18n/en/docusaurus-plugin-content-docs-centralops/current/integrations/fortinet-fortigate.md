---
sidebar_position: 9
title: Fortinet FortiGate
description: Send FortiGate logs to CentralOps over syslog, directly or through a Vector collector on your network, with the right time zone and fields already normalized.
---

# Fortinet FortiGate

The FortiGate sends its logs over syslog. There are three ways to get them to CentralOps, and all of them produce the same event in the end.

| | Direct | With the agent | With Vector |
|---|---|---|---|
| How it works | The FortiGate sends to the [syslog receiver](./syslog-receiver.md) | The FortiGate sends to the [collection agent](./collection-agent.md) in the client's network, which forwards over HTTPS | The FortiGate sends to a Vector on your network, which forwards over HTTPS |
| What to install | Nothing | A `.deb` or `.rpm` package | A container with Vector |
| If the link to CentralOps drops | Over UDP, the event is lost | The agent keeps it on disk and resends | Vector keeps it on disk and resends |
| Choose it when | The FortiGate reaches CentralOps over the internal network or a VPN | The path crosses the internet or the link is unreliable | You already use Vector |

## Before you start {#antes-de-começar}

- Administrator access on the FortiGate and in CentralOps.
- FortiGate clock synchronized over NTP.
- **Direct:** port 514 (UDP or TCP) open from the FortiGate to CentralOps.
- **With the agent:** the [agent installed](./collection-agent.md) and port 514 open from the FortiGate to it.
- **With Vector:** a machine with Docker, UDP port 5514 open from the FortiGate to it, and outbound HTTPS (443) from it to CentralOps.

## Step 1: Create the integration {#passo-1-criar-a-integração}

1. In **Collect -> Integrations**, add an integration.
2. Choose **Fortinet FortiGate**.
3. Give it a name, such as "FortiGate - HQ", and choose the organization.
4. Save. There is no credential to fill in.

## Step 2, direct: Register the source {#passo-2-direto-cadastrar-a-fonte}

On the integration page, open **Syslog sources** and register:

| Field | What to enter |
|---|---|
| Name | A name that identifies the appliance |
| Source CIDR | The IP the FortiGate uses to reach CentralOps, for example `10.0.5.1/32` |
| Transport | UDP or TCP, the same one you will set on the FortiGate |
| Default stream | `traffic` |
| Device time zone | The FortiGate's time zone, for example `America/Sao_Paulo` |

Then point the FortiGate at CentralOps:

```
config log syslogd setting
  set status enable
  set server "<CENTRALOPS_IP>"
  set port 514
  set mode udp
  set format default
end
```

To send over TCP, replace `udp` with `reliable`. If the receiver uses another port on the server, change `514` too.

Go to [Step 3](#passo-3-conferir).

## Step 2, with the agent: Register the source {#passo-2-com-o-agente-cadastrar-a-fonte}

1. Follow [Collection agent](./collection-agent.md) until it shows as **Online**.
2. On the integration page, under **Syslog sources**, register the source as in the direct path and, in **Arrives through**, choose the agent. The CIDR is the FortiGate's IP in the client's network.
3. Point the FortiGate with the same commands as the direct path, replacing the server with the agent's IP.

Go to [Step 3](#passo-3-conferir).

## Step 2, with Vector: Start the collector {#passo-2-com-vector-subir-o-coletor}

1. On the integration page, under **Push ingestion**, click **Issue token**. The token is shown only once, so copy it right away.
2. On the Vector machine, with a copy of the CentralOps repository, create the `.env` and start the container:

```bash
cd compose/edge
cat > .env <<'EOF'
CENTRALOPS_INGEST_URL=https://centralops.example.com/api/ingest/traffic
CENTRALOPS_INGEST_TOKEN=<token from the previous step>
EOF
docker compose -f docker-compose.edge.yml up -d
docker compose -f docker-compose.edge.yml logs -f
```

3. Point the FortiGate at Vector:

```
config log syslogd setting
  set status enable
  set server "<VECTOR_IP>"
  set port 5514
  set mode udp
  set format default
end
```

:::note[Keep `format default`]
CentralOps reads the `key=value` pairs of that format. In CEF, the network fields arrive empty.
:::

## Step 3: Check {#passo-3-conferir}

1. Generate traffic on the FortiGate, for example by opening a website from its network.
2. In **Settings -> Live capture**, start a capture filtered by Fortinet.
3. Check that the event shows IPs, ports, and the right time.

On the direct path, **Test a line** (in the **Syslog sources** panel) shows how CentralOps reads a line before you touch the FortiGate.

## What arrives {#o-que-chega}

Each log becomes an OCSF **Network Activity (4001)** event. Ports, protocol, and bytes come out as numbers.

| FortiGate field | What it is | Normalized field |
|---|---|---|
| `srcip` | Source IP | `normalized.src_endpoint.ip` |
| `srcport` | Source port | `normalized.src_endpoint.port` |
| `srcintf` | Incoming interface | `normalized.src_endpoint.interface_name` |
| `dstip` | Destination IP | `normalized.dst_endpoint.ip` |
| `dstport` | Destination port | `normalized.dst_endpoint.port` |
| `dstintf` | Outgoing interface | `normalized.dst_endpoint.interface_name` |
| `action` | Firewall action (`accept`, `deny`) | `normalized.action` |
| `proto` | Protocol number | `normalized.connection_info.protocol_num` |
| `sentbyte` | Bytes sent | `normalized.traffic.bytes_out` |
| `rcvdbyte` | Bytes received | `normalized.traffic.bytes_in` |
| `app` | Application. Without it, `service` is used | `normalized.app_name` |
| `user` | User, if authenticated | `normalized.actor.user.name` |
| `subtype` | Log type | `normalized.metadata.event_code` |
| `logid` | Log code | `normalized.metadata.log_name` |

### Where the event time comes from {#de-onde-vem-a-hora-do-evento}

CentralOps uses the first one it finds:

1. `eventtime`, sent by current FortiOS versions.
2. `date` and `time`, with the zone from the `tz` field. Without `tz`, the zone set on the source applies.
3. The time in the syslog header.
4. The time CentralOps received the event.

:::note[Have you edited the FortiGate mapping?]
If you use the built-in mapping, you get this version automatically when you upgrade to 2.31.0. An edited mapping is left alone: compare it with the built-in one and bring over what is missing.
:::

## Troubleshooting {#solução-de-problemas}

| Symptom | What to do |
|---|---|
| Nothing arrives on the direct path | Check the receiver log (`docker compose logs syslog-receiver`). It shows the refused IP when the source is not registered. Compare it with the CIDR: a NAT on the way changes the IP. |
| Nothing arrives through the agent | Open the agent on the screen and look at **Unregistered origins**. See its [troubleshooting](./collection-agent.md#solução-de-problemas). |
| Nothing reaches Vector | Check the IP on the FortiGate and that UDP 5514 is open. `tcpdump -ni any udp port 5514` on the Vector machine shows whether packets arrive. |
| Vector shows a 401 error | The token is wrong, revoked, or was rotated. Issue another one, update the `.env`, and run `up -d` again. |
| Empty IP, port, and action | The FortiGate is using another format, such as CEF. Go back to `set format default`. |
| Time off by a few hours | Set the **Device time zone** on the source and check NTP on the FortiGate. |
| Events in quarantine | Open **Normalize -> Quarantine** and read the reason on the event. |

## Next steps {#próximos-passos}

- [Routes](../outputs/routing.md): choose where events go.
- [Syslog receiver](./syslog-receiver.md): TLS, limits, and the on-disk queue.
- [Quarantine](../operations/quarantine.md): what to do with events that do not normalize.
