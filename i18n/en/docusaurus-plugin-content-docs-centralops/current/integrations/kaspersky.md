---
sidebar_position: 13
title: Kaspersky (syslog)
description: Send events from Kaspersky Security Center and the Kaspersky cloud console to CentralOps over syslog, with TLS and one certificate per client, step by step.
---

# Kaspersky (syslog)

Kaspersky exports events over syslog straight to the CentralOps [native receiver](./syslog-receiver.md). No agent or edge-collector is needed.

## What each console allows {#o-que-cada-console-permite}

| | Cloud console | On-premises Security Center (15.1) |
|---|---|---|
| Transport | TLS over TCP only | TCP, UDP or TLS over TCP |
| Format | System log (syslog) | Syslog, CEF or LEEF |
| Client certificate | Optional | Optional, with TLS |
| Message cut-off | Configurable size | 2,048 bytes by default |
| Windows or Linux version | Not applicable | Both export to a SIEM |

In Security Center 15.1, Kaspersky's license table includes syslog export in every license. For the cloud console, the documentation states no license requirement: confirm with Kaspersky.

Use the **Syslog** format. CEF and LEEF only carry general events, with no choice of which.

## Before you start {#antes-de-começar}

- Administrator access to the Kaspersky console and to CentralOps.
- A public name for the receiver, for example `syslog.example.com`, if events come over the internet.
- The [syslog receiver](./syslog-receiver.md) running. It starts by default.

## Step 1: Turn on TLS in the receiver {#passo-1-ligar-o-tls-no-receptor}

Skip this step if the on-premises Security Center will send over TCP or UDP inside your network.

1. Generate the server certificate. Self-signed is fine, because Kaspersky can validate it by its SHA-1 fingerprint. Keep the fingerprint the last command prints.

```bash
cd certs
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=syslog.example.com" -addext "subjectAltName=DNS:syslog.example.com" \
  -keyout syslog.key -out syslog.crt
sudo chown 10001 syslog.key && sudo chmod 400 syslog.key
openssl x509 -in syslog.crt -noout -fingerprint -sha1
```

2. In the compose `.env`, point to the files and leave only TLS open:

```bash
SYSLOG_TLS_CERT=/certs/syslog.crt
SYSLOG_TLS_KEY=/certs/syslog.key
SYSLOG_UDP_PORT=0
SYSLOG_TCP_PORT=0
```

   Do not set UDP and TCP to zero if other appliances already send on those ports.

3. Apply it and check that the TLS port opened:

```bash
docker compose up -d syslog-receiver
docker compose logs syslog-receiver | grep TLS
```

4. On the firewall, open port 6514 only to the source IPs. See [Expose it to the internet](./syslog-receiver.md#expor-à-internet).

## Step 2: Generate one certificate per client {#passo-2-gerar-um-certificado-para-cada-cliente}

Always do this when using the cloud console. Its outgoing IPs are not documented and may be the same for several clients: the certificate is what tells them apart.

```bash
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=cliente-a" -addext "extendedKeyUsage=clientAuth" \
  -keyout cliente-a.key -out cliente-a.crt
```

Repeat with another name for each client. The `.crt` goes to CentralOps; the `.crt` and the `.key` go to Kaspersky.

:::note
Kaspersky can also generate the certificate itself (**Generate key**), but the documentation does not explain how to download the public part, which CentralOps needs. That is why this guide uses your own certificate.
:::

## Step 3: Prepare CentralOps {#passo-3-preparar-o-centralops}

Repeat for each client, in that client's organization.

1. In **Collect -> Integrations**, create a **Generic source (JSON)** integration.
2. Under **Streams of this source**, create the `kaspersky` stream. Use the **Detection Finding (2004)** class if you will receive only detections, or **Base Event (0)** if you will receive everything. The stream and the mapping are shared by all organizations: create it only once.
3. Under **Syslog sources**, register the source:

   | Field | What to enter |
   |---|---|
   | Source CIDR | Security Center's public outgoing IP, or the network the cloud console sends from |
   | Transport | **TLS** (or what you chose in the on-premises console) |
   | Default stream | `kaspersky` |
   | Client certificate | Contents of `cliente-a.crt` |

:::tip[Don't know the cloud console's IP?]
Open 6514 on the firewall for a few minutes, use **Check connection** in Kaspersky and read the receiver log: it shows the refused IP as an unknown source. The console may use more than one IP; go back to the log if events stop.
:::

## Step 4: Configure Kaspersky {#passo-4-configurar-o-kaspersky}

### Cloud console {#console-em-nuvem}

1. Open the Administration Server properties, from its name in the main menu.
2. On the **General** tab, **SIEM** section, click **Configure connection**.
3. Fill in:

   | Field | What to enter |
   |---|---|
   | SIEM system server address | `syslog.example.com` |
   | SIEM system port | `6514` |
   | Server authentication | **SHA fingerprints**, with the fingerprint from step 1 (or **Trusted certificates**, if you used a CA) |
   | Client authentication | **Insert certificate**, with `cliente-a.crt` and `cliente-a.key` |
   | Data format | **System log** |
   | Maximum message size | `65536`, or the highest value accepted: above the limit, Kaspersky cuts the message |

4. Use **Check connection**, turn on **Export events to SIEM** and save.

### On-premises Security Center {#security-center-local}

1. In Web Console, open the Administration Server properties from the settings icon next to its name.
2. On the **General** tab, **Export to SIEM** section, click **Settings**.
3. Enter the address, port and protocol. The port is `514` for TCP and UDP, or `6514` for TLS; the certificates are the same as in the table above.
4. Choose **System log** as the format and raise the maximum message size.
5. Use **Check connection** (it does not test UDP), turn on automatic export and save.

## Step 5: Mark the events {#passo-5-marcar-os-eventos}

Without this step the connection works and **nothing arrives**: Kaspersky only exports marked events over syslog.

1. In **Assets (Devices) -> Policies & profiles**, open the policy.
2. On the **Event configuration** tab, select the events.
3. Click **Mark for export to SIEM system by using Syslog** and save.

This is the Security Center 15.1 path. Marking also exists in the cloud console, but the path may differ.

Start with detections, blocks and protection failures. Marking everything greatly increases the volume.

## Step 6: Check and adjust the mapping {#passo-6-conferir-e-ajustar-o-mapping}

1. Trigger a marked event, such as detecting the EICAR test file on a test machine.
2. See the event arrive on the integration page.
3. Copy the `raw` field and paste it into **Test a line**, in the **Syslog sources** panel, to see the extracted fields.
4. In **Normalization -> Mappings**, point the fields of the `kaspersky` stream and publish the version.

Kaspersky's documentation does not describe the fields of the syslog message, so **build the mapping from a real event in your environment**. Structured fields live in `sd`, inside the identifier the message brings. Since the identifier contains `@`, it goes in quotes:

```text
sd."event@23668".hip
```

Different events in the same stream may need different mappings. If so, create another stream and a [classification rule](./syslog-receiver.md#cadastrar-uma-fonte) on the source.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause |
|---|---|
| **Check connection** fails | Port closed on the firewall, or IP not registered yet: the receiver closes connections from unknown IPs. See the log. |
| `tls_failed` in the receiver log | The client certificate is not the source's, has expired, or was not sent. |
| Connection fine, no events | Events not marked (step 5) or automatic export turned off. |
| `409` when registering the source | Another source already uses that origin. Each one needs its own certificate, with TLS transport. |
| `422 syslog.unusable_client_cert` | Certificate expired, or it does not allow client authentication. Generate another one as in step 2. |
| Message ends halfway | Maximum size too low in Kaspersky. The on-premises default is 2,048 bytes. |

## Kaspersky references {#referências-da-kaspersky}

- [Cloud console: configure the export](https://support.kaspersky.com/ksc_cloudconsole/216090)
- [Security Center 15.1: configure the export](https://support.kaspersky.com/ksc/15.1/216090)
- Mark events: [general](https://support.kaspersky.com/ksc/15.1/215566) and [of an application](https://support.kaspersky.com/ksc/15.1/218295)
- [Security Center 15.1: licenses and features](https://support.kaspersky.com/ksc/15.1/209155)
