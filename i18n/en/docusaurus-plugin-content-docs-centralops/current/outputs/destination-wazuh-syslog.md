---
sidebar_position: 3
title: "Destination: Syslog and JSONL"
description: Deliver events as Syslog RFC 3164 to Wazuh, RFC 5424 to Graylog, Splunk, or QRadar, or write to a local JSONL file as a durable copy.
---

# Syslog and JSONL

CentralOps can deliver normalized events to an external destination in **Syslog** format (RFC 3164 and RFC 5424 standards) or write them to a **local JSONL file**. This is how you integrate the platform with Wazuh, Graylog, QRadar, Splunk, and any SIEM that receives syslog — or keep a local copy of everything that passed through the platform.

> **Who configures it:** only the administrator creates and edits destinations and routes (**Route → Destinations** and **Route → Routes** menus). Any analyst or engineer can follow the delivery status in **Overview → Pipeline health**.

## When to use {#quando-usar}

| SOC scenario | Recommended mode |
|---|---|
| You already use **Wazuh** as your central SIEM and want alerts from Sophos, Defender, AWS, etc. to arrive there normalized. | **Syslog RFC 3164** — Wazuh recognizes the JSON automatically. |
| Your team investigates in **Graylog** (or Splunk Heavy Forwarder / QRadar) and wants to take advantage of the structured fields of modern syslog. | **Syslog RFC 5424** — uses the structured data block. |
| You need a **durable copy** of all events for auditing, or a *fallback* in case the SIEM becomes unavailable. | **Local JSONL file** — writes each event to disk, regardless of the network. |

## The three delivery modes {#os-três-modos-de-entrega}

| Mode | Where it goes | When to choose |
|------|---------------|-----------------|
| **Syslog RFC 3164** | Wazuh, QRadar, Splunk, and SIEMs that accept classic syslog. | It is the recommended path for **Wazuh**: the event goes as JSON and is recognized automatically. |
| **Syslog RFC 5424** | Graylog, Splunk Heavy Forwarder, QRadar. | When the destination can read the **structured data** of modern syslog. It is not ideal for standard Wazuh. |
| **Local JSONL file** | A file on the CentralOps server itself. | Durable buffer, auditing, or a parallel copy of what goes out to the SIEM. |

In all modes, each event already goes out **normalized** and accompanied by the internal metadata the platform adds (source, integration, and collection time), so that the SIEM can filter and correlate. When the route reduces volume, that same block carries the **reduction labels** described below — they apply to all three modes and change how the data should be read.

## Syslog RFC 3164 (recommended for Wazuh) {#syslog-rfc-3164-recomendado-para-wazuh}

This is the classic syslog format. The event travels as full JSON, and Wazuh, in its default configuration, recognizes that JSON on its own.

### How to configure {#como-configurar}

1. Open the **Route → Destinations** menu.
2. Add a new destination and choose the **Syslog RFC 3164** type.
3. Fill in the connection fields:

   | Field | What to enter |
   |-------|----------------|
   | **Host** | The address of your syslog receiver (e.g., the Wazuh server). |
   | **Port** | The port the receiver listens on (514 is the syslog default). |
   | **Use TLS** | Turn on to encrypt the connection. Recommended whenever the destination supports it. |

4. Use the **test connection** action on the screen itself. If the test passes, save the destination.
5. Go to **Route → Routes** and create a route that sends the desired events to this destination.

> **About the certificate (TLS):** if your SIEM uses a public certificate (Let's Encrypt, DigiCert, etc.), you do not need to do anything besides turning on TLS. If it uses an internal/own certificate, CentralOps needs to trust its certificate authority (CA). **That CA is installed on the platform by the infrastructure team at deploy time.** If the connection test reports a certificate error, talk to the platform administrator so your SIEM's CA is added.

### What Wazuh receives {#o-que-o-wazuh-recebe}

Wazuh receives the alert as JSON and sees, besides the event's fields, a block of **internal metadata** that the platform adds — with the source integration, the platform, and the collection time. Use these fields in Wazuh to filter by source (e.g., to separate what came from Sophos from what came from Defender).

#### Reduction labels — read before drawing any conclusion {#rótulos-de-redução--leia-antes-de-concluir-qualquer-coisa}

If the route that feeds this destination has volume reduction turned on (**Route → Routes**), the same metadata block carries labels that **change how the data is read**:

| Label | What it means | What to do with it |
|--------|-----------------|---------------------|
| `_centralops.raw_dropped: true` | The **vendor's raw event was removed by this route**. The normalized event arrived intact; only the original copy did not come. | Do not open a ticket with the vendor over a missing field: **we** cut it, in this delivery. To see the raw event, check another route that preserves it (the data lake, for example) or ask the administrator to turn off the drop on this route. |
| `_centralops.sample_rate` | The **fraction of events this route delivered** (`0.1` = 1 event delivered for every 10 that passed). The label is only stamped when sampling actually took effect: on a route with **Protect detection** on, nothing is sampled, and the label does not appear. | Rescale any count made from here — divide by the label's value (with `0.1`, multiply by 10). |

Ignoring these two labels leads the analyst to the wrong conclusion about the data they are seeing: without `raw_dropped`, "the vendor stopped sending this field"; without `sample_rate`, a count dashboard shows a fraction of the real volume and a spike in activity goes unnoticed.

> **Events do not show up in Wazuh?** In the default configuration, Wazuh automatically recognizes RFC 3164 events sent by CentralOps. If they still do not appear, ask the Wazuh administrator to confirm that JSON event recognition is active on the receiver.

:::info[Anti-loop: Wazuh as a source]
If you collected events **from a Wazuh** and are trying to route them back **to the same Wazuh** via a syslog destination, they will be **suppressed** to avoid an infinite loop (collected event → resent → recollected). This suppression is logged as `loop_blocked`. If you want to resend them to a different Wazuh, use a different network address for each one. For more details, see the [Wazuh](../integrations/wazuh.md) documentation.
:::

## Syslog RFC 5424 (Graylog, Splunk, QRadar) {#syslog-rfc-5424-graylog-splunk-qradar}

This is the modern syslog format, with a block of **structured data** that destinations such as Graylog know how to extract into their own fields.

### How to configure {#como-configurar-1}

The step by step is the same as for RFC 3164 — in **Route → Destinations**, choose the **Syslog RFC 5424** type and enter **Host**, **Port**, and **Use TLS**. Then create the route in **Route → Routes**.

> **Do not use RFC 5424 for standard Wazuh.** Wazuh, in the common configuration, does not read the JSON when it comes in this format. For Wazuh, prefer **RFC 3164**.

## Local JSONL file {#arquivo-jsonl-local}

In this mode, each event is written as a line of JSON in a file on the CentralOps server itself, with a new file every day. It serves as a durable buffer and audit copy.

### How to configure {#como-configurar-2}

1. In **Route → Destinations**, add a destination of the **JSONL file (local)** type.
2. Create the corresponding route in **Route → Routes**.

> **Where the files live and for how long:** the write folder and the retention/cleanup policy for JSONL files are defined by the infrastructure team at deploy time. If you need to change the location, the retention period, or the compression of the files, talk to the platform administrator.

### What it is for {#para-que-serve}

- **Durable buffer:** events are written to disk, regardless of whether the SIEM is reachable.
- **Fallback:** if syslog goes down, events accumulate locally instead of being lost.
- **Auditing:** you keep a local copy of everything that passed through the platform.

## Monitor delivery {#acompanhar-a-entrega}

Any user can check whether events are going out, without needing administrator access.

1. Open the **Overview → Pipeline health** menu.
2. Find the destination or route you want to monitor.
3. Watch the status indicator:
   - **Green / healthy** — events are being delivered normally.
   - **Red / error** — hover over the indicator to see the error message (for example, a connection or certificate failure).

On this screen you also follow the event volume, the latency, and the number of events still waiting to be sent.

## Troubleshooting {#resolução-de-problemas}

| Symptom | What to check |
|---------|-----------------|
| **The connection test fails.** | Confirm **Host** and **Port** on the destination screen (**Route → Destinations**). If the destination is on another network, network access between the platform and the SIEM is the infrastructure team's responsibility — talk to the administrator. |
| **Certificate error in the connection test.** | CentralOps does not trust your SIEM's certificate authority. Ask the platform administrator to add the destination's CA. See the certificate note in the RFC 3164 section. |
| **The test passes, but events do not reach the SIEM.** | In **Route → Routes**, check that the route does not have an overly restrictive filter (for example, filtering only "critical" severity and dropping the rest). In **Overview → Pipeline health**, confirm that the destination is healthy and that events are going out. |
| **Events reach Wazuh, but in an unexpected format.** | Confirm that the route is using **Syslog RFC 3164** (and not 5424). If Wazuh still does not recognize the content, ask the Wazuh administrator to check JSON event recognition on the receiver. |
| **Send backlog accumulating.** | In **Overview → Pipeline health**, a high number of waiting events usually indicates that the destination is slow or unavailable. Check the destination's status and the error message on the indicator. |

## Use cases {#casos-de-uso}

### Centralize several platforms in Wazuh {#centralizar-várias-plataformas-no-wazuh}

Create one route per source platform, all pointing to Wazuh's **Syslog RFC 3164** destination:

- Sophos events → Syslog RFC 3164 (Wazuh)
- Defender events → Syslog RFC 3164 (Wazuh)
- AWS events → Syslog RFC 3164 (Wazuh)

All of them reach Wazuh already normalized and with the source metadata, which lets you filter by platform right there.

### Send in parallel to Wazuh and Graylog {#enviar-em-paralelo-para-wazuh-e-graylog}

Use **simultaneous delivery to several destinations** with different filters per route:

- High/critical severity → Syslog RFC 3164 (Wazuh)
- Medium severity or above → Syslog RFC 5424 (Graylog)

This way Wazuh receives what is a priority and Graylog keeps a more granular view for investigation and auditing.

### Local buffer with syslog fallback {#buffer-local-com-fallback-de-syslog}

Create two routes for the same events:

- All events → Local JSONL file
- All events → Syslog RFC 3164 (Wazuh)

The JSONL file works as a durable cache: if syslog becomes unavailable, events remain preserved locally.

## Next steps {#próximos-passos}

- **Create the delivery route:** **Route → Routes** menu.
- **Adjust how fields are mapped:** **Normalize → Mappings** menu.
- **Monitor delivery health:** **Overview → Pipeline health** menu.
