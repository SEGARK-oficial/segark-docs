---
sidebar_position: 10
title: Windows Event Log (WEC)
description: Collect Windows logons and authentication failures (4624 and 4625) via WEF and WEC, with Fluent Bit sending to CentralOps by token, normalized to OCSF.
---

# Windows Event Log (WEC)

Windows Event Log is a **PUSH source** that collects security events natively through the Windows Event Forwarding (WEF) and Windows Event Collector (WEC) mechanism. The events are normalized to the OCSF Authentication format and reach CentralOps through a dedicated endpoint.

## When to use {#quando-usar}

- **Monitor logons and authentication failures.** Centralize Windows security events (successful and rejected logons, event IDs 4624 and 4625) in a single panel.
- **Investigate access to resources.** Correlate logon events with the timeline of suspicious operations detected in other sources (CrowdStrike, Wazuh, Sophos).
- **Meet compliance requirements.** Keep an immutable record of who accessed which machine and when, for auditing.

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates the integration (**Collect -> Integrations** menu) and issues ingestion tokens.
- **Windows infrastructure administrator:** configures WEF/WEC in Active Directory and installs Fluent Bit on the collector server.
- **Operator or higher:** views the events (**Detect -> Saved queries** menu).

## Architecture: WEF → WEC → Fluent Bit → CentralOps {#arquitetura-wef--wec--fluent-bit--centralops}

Endpoints forward their Security logs to a central Windows Event Collector (WEC) server through Windows Event Forwarding (WEF), configured by Group Policy. On the WEC server, **Fluent Bit** reads the events from the `ForwardedEvents` channel and sends them by HTTP POST to the CentralOps ingestion endpoint, authenticated with a Bearer token.

**Flow:**
1. Endpoint → WEC (via WEF/GPO)
2. Local WEC → Fluent Bit (winevtlog input)
3. Fluent Bit → CentralOps (http output with Authorization Bearer)

You can also use **NXLog** as an alternative (im_msvistalog input → om_http output).

## Step 1: Create the integration in CentralOps {#passo-1-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations**.
2. Click to add a new integration.
3. Choose **Windows Event Log (WEC)** from the list.
4. Fill in the name (for example, "Windows Security - Datacenter 01") and save.

:::note[No credentials]
The Windows Event Log integration does not ask for a client/password — it is a PUSH ingestion, so the collector server does the sending. You only issue a token in the next step.
:::

## Step 2: Issue the ingestion token {#passo-2-emitir-o-token-de-ingestão}

After saving the integration:

1. Open the **Push ingestion** tab on the integration screen.
2. Click **Issue new token** or view the token already generated.
3. Copy the token and the ingestion URI — you will need them to configure Fluent Bit.

| Information | Where to use it |
|---|---|
| **URI** | `uri` variable in the Fluent Bit config (e.g., `https://sua-url/api/ingest/security`) |
| **Bearer token** | `auth_token` variable in the Fluent Bit config |

## Step 3: Configure Windows Event Forwarding (WEF) {#passo-3-configurar-windows-event-forwarding-wef}

These steps are done in your Windows/Active Directory environment.

1. **In the domain:** create a Group Policy to forward Security logs from all endpoints to your WEC.
   - Scope: `Computer Configuration > Policies > Administrative Templates > Windows Components > Event Forwarding`.
   - Configure a subscription pointing to the WEC server.

2. **On the WEC server:** confirm that the **Windows Event Collector** service is running (it usually comes enabled).

3. **Create a new subscription** on the WEC machine:
   - Run `wecutil.exe` (or use Event Viewer graphically).
   - New subscription → Configure the source computers.
   - Channels of interest: `Security` and `ForwardedEvents`.

After the setup, security events from all endpoints start arriving in the WEC's `ForwardedEvents` channel.

## Step 4: Install and configure Fluent Bit on the WEC {#passo-4-instalar-e-configurar-fluent-bit-no-wec}

1. **Download Fluent Bit** for Windows from [fluentbit.io](https://fluentbit.io/download/).
2. **Replace or use the provided config** at `compose/edge/fluent-bit-windows-wec.conf`:

```
[SERVICE]
    Flush        5
    Log_Level    info
    Parsers_File parsers.conf

[INPUT]
    Name              winevtlog
    Channels          ForwardedEvents,Security
    Read_From_Tail    On
    Tag               wec.*

[OUTPUT]
    Name              http
    Match             wec.*
    Host              sua-url
    Port              443
    URI               /api/ingest/security
    Header            Authorization Bearer seu-token-aqui
    Format            json_lines
    json_date_key     TimeCreated
    compress          gzip
```

3. **Replace:**
   - `sua-url` with the CentralOps URL (e.g., `api.centralops.empresa.com`).
   - `seu-token-aqui` with the token issued in Step 2.

4. **Start Fluent Bit:**
   ```powershell
   fluent-bit.exe -c fluent-bit-windows-wec.conf
   ```

5. **Verify** that events start to appear on the **Detect -> Saved queries** screen in CentralOps within a few minutes.

## What is collected {#o-que-é-coletado}

Each Security log event reaches CentralOps with information such as:

| Field | Example |
|---|---|
| **TimeCreated** | 2026-06-26T10:15:30Z |
| **Computer** | workstation-01.empresa.local |
| **EventID** | 4624 (successful logon) or 4625 (failed logon) |
| **Channel** | Security, ForwardedEvents |
| **Provider** | Microsoft-Windows-Security-Auditing |
| **TargetUserName** | EMPRESA\usuario |
| **IpAddress** | 192.168.1.100 |
| **LogonType** | 2 (Interactive), 3 (Network), 5 (Service), etc. |

The events are normalized to **OCSF Authentication** and become searchable in the destination that received them.

:::info[Quarantine]
If an event arrives without a timestamp or with missing fields, it is placed in **Normalize -> Quarantine**. Review and reprocess if necessary.
:::

## Verify that everything is working {#verificar-que-tudo-está-funcionando}

- **On the integration screen:** open **Collect -> Integrations**, select the Windows Event Log integration, and check the PUSH ingestion status.
- **In your destination:** filter by "Windows" or "Security" events to confirm arrival.
- **Buffer depth:** on the **Push ingestion** tab, the chart shows how many events are in the queue waiting for processing. It should gradually fall to zero.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause | What to do |
|---|---|---|
| Error 401 (unauthorized) when sending | Incorrect or expired token | Check in CentralOps that the token was copied in full. If needed, issue a new one on the **Push ingestion** tab. |
| No events appear | WEF is not active or Fluent Bit is not running | Confirm that the WEF subscription was created on the WEC. Run `wecutil.exe enum-subscription` to list it. Confirm that Fluent Bit is running (check `tasklist \| findstr fluent`). |
| Events in quarantine | TimeCreated or another required field is missing | Open **Normalize -> Quarantine**, review the rejected event, and check that Fluent Bit is formatting the JSON correctly. |
| Fluent Bit exits right after starting | Config error | Check the config syntax. Run `fluent-bit.exe -c sua-config.conf -v` to see detailed logs. Pay special attention to the `[OUTPUT]` section. |

## Next steps {#próximos-passos}

- **Events showing up?** See the [Dashboard](../operations/dashboard.md) or [pipeline health](../operations/pipeline-health.md).
- **Something in quarantine?** See [Quarantine](../operations/quarantine.md).
- **Want to correlate with other sources?** See [Correlation Rules](../operations/correlation-rules.md).
- **Adding another vendor?** See the [Integrations overview](./overview.md).
