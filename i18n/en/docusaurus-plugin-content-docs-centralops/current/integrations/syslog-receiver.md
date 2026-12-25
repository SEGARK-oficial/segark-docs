---
sidebar_position: 12
title: Native syslog receiver
description: Point a firewall, Linux, or WEC straight at CentralOps on UDP/TCP 514 or TLS 6514, with no edge-collector, with source by CIDR and parsing of RFC 5424, CEF, and LEEF.
---

# Native syslog receiver

[Push ingestion](./push-ingestion.md) receives JSON over HTTPS from an edge-collector. The **syslog receiver** is the agentless path: the appliance speaks syslog directly to CentralOps, the receiver parses it (RFC 3164, RFC 5424 with structured-data, CEF, and LEEF) and writes it to the **same log** (the `raw` topic) as the push integration. From there on, the pipeline does not know how the event came in.

:::tip[When to use each one]
**Native receiver**: POC, appliances that only speak syslog (FortiGate, ASA, PAN-OS, pfSense, Linux `rsyslog`), environments with no place to run an agent. **Edge-collector (Vector)**: scale (many sources, many GB/day), on-disk buffering at the edge, or when you already have a collector on the network. The two coexist — the integration is the same.
:::

## How it works {#como-funciona}

1. The receiver listens on **UDP 514**, **TCP 514**, and **TLS 6514** (ports are configurable).
2. Each message is assigned to a **source** by its source IP: the source is a CIDR registered in a push integration (`fortinet_fortigate`, `windows_event_log`, or the [generic source](./custom-json.md)). The most specific CIDR wins; port and transport can restrict it further.
3. With no source for the IP, the message is **discarded and counted** (`collector_syslog_received_total{outcome="unknown_source"}`); over TCP and TLS the connection is not even opened. Port 514 has no authentication header: the network is the credential, and accepting from any IP would mean accepting from the whole internet. That is why `0.0.0.0/0` is refused at registration.
4. The source's **classifier** decides the `stream` by content. If no rule matches, the source's default stream applies.
5. The parsed event gets the `_ingest` stamp (content-based id, `received_at`, `transport` with `udp`, `tcp` or `tls`, `peer`) and goes to the integration's `raw` topic, with broker acknowledgment. Broker down: the batch stays in memory (with a cap) and is rewritten on the next attempt.

## Start the receiver {#subir-o-receptor}

In Docker Compose, `syslog-receiver` **starts by default** with the rest of the stack. Until a source is registered, it refuses everything that arrives. To keep it off, set `SYSLOG_RECEIVER_REPLICAS=0` in `.env`.

:::warning[Is port 514 already in use on the server?]
If the server already runs an `rsyslog` listening on 514, Docker cannot publish the port and the service does not start. Change `SYSLOG_UDP_PORT` and `SYSLOG_TCP_PORT` in `.env`, for example to `5514`.
:::

| Variable | Default | What it does |
|---|---|---|
| `SYSLOG_RECEIVER_REPLICAS` | `1` | `0` does not start the service |
| `SYSLOG_UDP_PORT` / `SYSLOG_TCP_PORT` | `514` | Port published on the server; `0` turns off the listener |
| `SYSLOG_TLS_PORT` | `6514` | Published port; only opens with a certificate and key |
| `SYSLOG_TLS_CERT` / `SYSLOG_TLS_KEY` | empty | Path **inside the container**. The project's `certs/` folder appears as `/certs`. A renewed certificate applies to the next connection, with no restart |
| `SYSLOG_TLS_CA` | empty | Requires **everyone** to present a certificate signed by that CA. For one certificate per client, use the source field |
| `SYSLOG_MAX_CONNECTIONS` / `SYSLOG_MAX_CONNECTIONS_PER_IP` | `300` / `100` | Simultaneous TCP/TLS connections per port and per IP |
| `SYSLOG_RECEIVER_MEMORY_LIMIT` | `256m` | Each TLS connection costs about 0.4 MB: raise it together with the connection limit |
| `SYSLOG_RECEIVER_CPUS` | `0.5` | CPU cap |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | How long until a new or changed source takes effect |

Messages above 65,536 bytes are cut at that size and counted.

### On Kubernetes {#no-kubernetes}

The chart starts the receiver with **two replicas**. The Service is `ClusterIP` by default, which receives nothing from outside the cluster. For your appliances, use:

```yaml
syslogReceiver:
  service:
    type: LoadBalancer
    loadBalancerSourceRanges: ["203.0.113.0/24"]
  tls:
    existingSecret: syslog-tls   # kubernetes.io/tls Secret; without it 6514 stays closed
```

The Service uses `externalTrafficPolicy: Local` to preserve the source IP, which is what identifies the source. UDP and TCP on the same LoadBalancer require Kubernetes 1.26+ and provider support; if yours does not accept it, set `ports.udp` or `ports.tcp` to zero.

### Scaling {#escala}

In Compose it is one replica per server, because the published port cannot be shared. For high availability, use the chart, or more than one server behind an L4 load balancer **that preserves the source IP**. The [edge-collector](./push-ingestion.md) is still the option when you need on-disk buffering at the edge.

### Expose it to the internet {#expor-à-internet}

- Use **TLS only**: `SYSLOG_UDP_PORT=0` and `SYSLOG_TCP_PORT=0`. UDP and plain TCP travel unencrypted, and the origin of a UDP packet can be forged.
- Open the port only to known source IPs, on the cloud or edge firewall. Ports published by Docker bypass `ufw` rules.
- Require a **client certificate** on each source.

The receiver closes connections from unregistered IPs before the TLS handshake, but that does not replace the firewall.

## Register a source {#cadastrar-uma-fonte}

On the push integration page, the **Syslog sources** panel asks for:

| Field | What it is |
|---|---|
| Source CIDR | `203.0.113.7/32` for one appliance, `10.0.5.0/24` for a network. Required and never open. |
| Port / transport | Optional. Used to separate two sources that share the network (e.g., firewall on UDP, servers on TLS). The port is the container's, `514` or `6514`, even if you publish another one on the server. |
| Client certificate | Optional, TLS transport only. Paste the PEM certificate, without the private key. See [Two clients on the same IP](#dois-clientes-no-mesmo-ip). |
| Default stream | Where whatever no rule classifies goes. For the generic source, create the streams first. |
| Classification rules | Ordered list of `when → stream`. The first one that matches wins. |

`when` accepts a **built-in detector** by name or a [JMESPath](https://jmespath.org) expression over the parsed line:

| Detector | Matches |
|---|---|
| `@fortigate` | FortiGate key=value syslog (`devname=`, `logid=`) |
| `@paloalto` | PAN-OS CSV (`,TRAFFIC,`, `,THREAT,`, `,SYSTEM,`, `,CONFIG,`) |
| `@cisco_asa` | `%ASA-n-nnnnnn` / `%FTD-` |
| `@pfsense` | `filterlog` from pfSense/OPNsense |
| `@linux_auth` | `sshd`, `sudo`, `su`, `login`, facility `auth`/`authpriv` |
| `@windows_vector` | Windows Event Log forwarded by Vector/NXLog (`EventID`, `Microsoft-Windows-Security-Auditing`) |

The fields available for JMESPath are those of the parser's output: `format`, `pri`, `facility`, `facility_name`, `severity`, `severity_name`, `timestamp`, `host`, `app`, `procid`, `msgid`, `sd` (structured-data, by id), `msg`, `cef`/`leef` (when present), and `raw`. Examples: `app == 'haproxy'`, `contains(msg, 'DENY')`, `sd."meta@1234".env == 'prod'`.

Before saving, use **Test a line**: paste exactly what the appliance sends and see the recognized format, the extracted fields, and the chosen stream (`POST /api/syslog/classify-test`).

Via API: `GET/POST /api/syslog/sources`, `PATCH/DELETE /api/syslog/sources/{id}`, `GET /api/syslog/classifiers` (detectors with the actual expression).

### Two clients on the same IP {#dois-clientes-no-mesmo-ip}

Cloud consoles send the events of several clients from the same IPs. The IP then does not tell whose event it is, and registration refuses two identical sources (`409 syslog.origin_in_use`). Give each client its **own certificate** and paste it into that client's source: everyone uses the same port and the certificate decides. Whoever does not present the right certificate is refused, never delivered to another client.

If both sources already exist, disable one while you add the certificates.

## Configure the appliance {#configurar-o-aparelho}

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) or `@` for UDP. For TLS, `omfwd` with `StreamDriver="gtls"` on 6514.
- **FortiGate**: `config log syslogd setting` → `set server <ip>`, `set mode udp` (or `reliable` for TCP), `default` format. Create the source with `@fortigate → traffic`.
- **Kaspersky**: see the [Kaspersky guide](./kaspersky.md).
- **Windows**: the receiver does not speak WEF; use Vector/NXLog on the WEC collector with a syslog output, or the HTTPS path of the [WEC integration](./windows-event-log.md).

## What reaches the mapping {#o-que-chega-ao-mapping}

An RFC 5424 event becomes, for example:

```json
{
  "format": "rfc5424", "pri": 165, "facility": 20, "facility_name": "local4",
  "severity": 5, "severity_name": "notice", "version": 1,
  "timestamp": "2026-09-06T01:02:03.123Z", "host": "fw01", "app": "evntslog",
  "procid": "1234", "msgid": "ID47",
  "sd": {"exampleSDID@32473": {"iut": "3", "eventSource": "App"}},
  "msg": "An application event", "raw": "<165>1 2026-09-06T01:02:03.123Z fw01 ...",
  "_ingest": {"id": "…", "received_at": "…", "stream": "traffic", "transport": "udp", "peer": "10.0.5.7"}
}
```

A message with an internal line break stays whole when it starts with `<PRI>`, the syslog standard: a following line without `<PRI>` is treated as a continuation. An appliance that does not send `<PRI>` gets one message per line.

In RFC 3164 there is no year or time zone: the receiver assumes the current year and UTC and sets `ts_inferred: true`. Point `normalized.time` at `timestamp` and, if the appliance has a reliable clock, prefer its own field (`date`/`time` on FortiGate, for example). A line that matches no format **is not discarded**: it arrives as `format: "unknown"` with `msg` and `raw` intact, so you can see what the appliance sends.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause |
|---|---|
| `unknown_source` growing in the metric | Source not registered, wrong CIDR, or NAT changed the source IP. The receiver log tells you the IP (1 warning per IP per minute). |
| `unclassified` growing | The rule points to a stream that was deleted. Fix the source. |
| Arrives over UDP but not TCP | A firewall between the appliance and the receiver; or the appliance sends octet-count and the port is behind a proxy that does not pass raw TCP. |
| `connection_limit` growing | The appliance opens one connection per message, or there are more senders than the limit. Raise `SYSLOG_MAX_CONNECTIONS*` and the memory. |
| `tls_failed` growing | Client certificate missing, expired, or different from the registered one. The receiver log tells you the IP. |
| Two identical sources, events in only one | Old registration with the same origin: the oldest source wins, with an error in the log. Use certificates. |
| TLS does not open | `SYSLOG_TLS_CERT`/`KEY` missing from the service; the log says "porta TLS NÃO aberta". |
