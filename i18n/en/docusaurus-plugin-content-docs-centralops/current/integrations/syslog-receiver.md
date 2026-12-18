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
3. With no source for the IP, the message is **discarded and counted** (`collector_syslog_received_total{outcome="unknown_source"}`). Port 514 has no authentication header: the network is the credential, and accepting from any IP would mean accepting from the whole internet. That is why `0.0.0.0/0` is refused at registration.
4. The source's **classifier** decides the `stream` by content. If no rule matches, the source's default stream applies.
5. The parsed event gets the `_ingest` stamp (content-based id, `received_at`, `transport: "syslog"`, `peer`) and goes to the integration's `raw` topic, with broker acknowledgment. Broker down: the batch stays in memory (with a cap) and is rewritten on the next attempt.

## Start the receiver {#subir-o-receptor}

In `docker-compose`, the service is optional and lives in the `syslog` profile:

```bash
docker compose --profile syslog up -d syslog-receiver
```

Variables:

| Variable | Default | What it does |
|---|---|---|
| `SYSLOG_UDP_PORT` / `SYSLOG_TCP_PORT` | `514` | Published port; `0` turns off the listener |
| `SYSLOG_TLS_PORT` | `6514` | Only opens with `SYSLOG_TLS_CERT` and `SYSLOG_TLS_KEY` |
| `SYSLOG_TLS_CA` | empty | If set, turns on **mTLS**: only clients presenting a certificate signed by that CA can talk to the port |
| `SYSLOG_SOURCE_REFRESH_S` | `15` | How long until a new/changed source takes effect |
| `SYSLOG_MAX_LINE_BYTES` | `65536` | Longer lines are truncated and counted |

The receiver is **one replica**: the UDP port cannot be shared between processes. To scale, put an L4 load balancer in front or use the edge-collector.

## Register a source {#cadastrar-uma-fonte}

On the push integration page, the **Syslog sources** panel asks for:

| Field | What it is |
|---|---|
| Source CIDR | `203.0.113.7/32` for one appliance, `10.0.5.0/24` for a network. Required and never open. |
| Port / transport | Optional. Used to separate two sources that share the network (e.g., firewall on UDP 514, servers on TCP 1514). |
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

## Configure the appliance {#configurar-o-aparelho}

- **Linux (rsyslog)**: `*.* @@centralops.example.com:514` (TCP) or `@` for UDP. For TLS, `omfwd` with `StreamDriver="gtls"` on 6514.
- **FortiGate**: `config log syslogd setting` → `set server <ip>`, `set mode udp` (or `reliable` for TCP), `default` format. Create the source with `@fortigate → traffic`.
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

In RFC 3164 there is no year or time zone: the receiver assumes the current year and UTC and sets `ts_inferred: true`. Point `normalized.time` at `timestamp` and, if the appliance has a reliable clock, prefer its own field (`date`/`time` on FortiGate, for example). A line that matches no format **is not discarded**: it arrives as `format: "unknown"` with `msg` and `raw` intact, so you can see what the appliance sends.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause |
|---|---|
| `unknown_source` growing in the metric | Source not registered, wrong CIDR, or NAT changed the source IP. The receiver log tells you the IP (1 warning per IP per minute). |
| `unclassified` growing | The rule points to a stream that was deleted. Fix the source. |
| Arrives over UDP but not TCP | A firewall between the appliance and the receiver; or the appliance sends octet-count and the port is behind a proxy that does not pass raw TCP. |
| TLS does not open | `SYSLOG_TLS_CERT`/`KEY` missing from the service; the log says "porta TLS NÃO aberta". |
