---
sidebar_position: 1
title: Integrations overview
description: What integrations are in CentralOps, which collection platforms and destinations are supported, how to track health and what to do when one turns red.
---

# Integrations overview

An **integration** connects CentralOps to a security platform to collect events automatically, normalize them into a single format and forward them to one or more destinations. This way you gather data from different vendors in one place, without being locked into a single SIEM.

## When to use {#quando-usar}

- **Centralize EDR/XDR alerts.** You use Sophos Central, Microsoft Defender or CrowdStrike for endpoint protection and want detections to arrive in the same place where you investigate the rest of the environment.
- **Bring in identity and cloud audit events.** You collect sign-in logs (Entra ID, Okta) and API events (AWS CloudTrail) to correlate with security alerts.
- **Bring your Wazuh SIEM alerts into unified analysis.** You want to pull Wazuh alerts by severity or origin and cross-reference them with the other collected events.
- **Send the same event to several places.** You need a normalized event to reach your data lake in full (for retention) and reduced to the SIEM (for detection), without duplicating collection work.

## Supported collection platforms {#plataformas-de-coleta-suportadas}

These are the platforms CentralOps collects events from today:

| Vendor | Category | What it collects |
| --- | --- | --- |
| Sophos (Central / MDR) | EDR / XDR | Alerts, cases and detections (includes Partner/MSSP mode) |
| Microsoft Defender | EDR / XDR | Incidents and alerts (Graph Security API) |
| CrowdStrike Falcon | EDR / XDR | Detections/alerts (Alerts API v2) |
| SEGARK EDR | EDR / XDR | Detections (process, file, MITRE ATT&CK, verdict, ML) and endpoint telemetry (processes, files, connections, DNS) through the platform's SIEM collection API |
| NinjaOne | RMM | Endpoint activities and alerts |
| Microsoft Entra ID | Identity | Sign-in logs and directory audit (Microsoft Graph) |
| Okta | Identity | System Log (logins, MFA, identity lifecycle) |
| AWS CloudTrail | Cloud-audit | API/management events (S3 bucket polling) |
| AWS CloudWatch Logs | Cloud-audit | Events from a log group (FilterLogEvents) |
| Google Cloud (Pub/Sub) | Cloud-audit | Cloud Audit Logs (IAM, Workspace login), GKE audit and Cloud SQL MySQL audit |
| Microsoft Azure | Cloud-audit | Activity Log, Entra ID sign-ins (including non-interactive) and resource logs (Key Vault, AKS, Azure SQL, Storage), read from a Log Analytics workspace or Event Hubs |
| Akamai App & API Protector (WAF) | Network / Firewall | WAF security events through the SIEM API (triggered rules, deny/alert, IP/geo, HTTP request) |
| Cloudflare (WAF and security) | Network / Firewall | Zone security events through the GraphQL Analytics API (WAF, firewall rules, rate limiting, bots; action applied, rule, real client IP, geo, HTTP request) |
| Google Workspace | Identity | Reports API (login, 2SV, Admin console, OAuth, SAML, groups, devices, rules/DLP) and Alert Center alerts |
| Microsoft 365 | Cloud-audit | Unified audit (Management Activity API): Entra logons and admin, Exchange mailbox rules/access, SharePoint/OneDrive files and sharing, Teams and DLP |
| Veeam Backup & Replication | Backup | Job sessions (backup, replica, restore) |
| Vicarius vRx | Vulnerabilities / Patch | Detected and mitigated CVEs (with CVSS and sensitivity), process memory abuse, per-asset patch/script task results and asset inventory |
| Wazuh | SIEM | Indexer detections (`wazuh-alerts-*`) |
| Fortinet FortiGate | Network / Firewall | Traffic/UTM logs via syslog (**push** source) |
| Kaspersky | EDR / XDR | Security Center and cloud console events via syslog (**push** source, through the Generic source) |
| Windows Event Log | Endpoint / OS | Security events via WEC/WEF (**push** source) |

Sources marked as **push** have no collection API — they *push* data to CentralOps over syslog or HTTPS. The setup is different from the others: see [Syslog receiver](./syslog-receiver.md), [Collection agent](./collection-agent.md), and [Push ingestion](./push-ingestion.md).

To configure any of them, open the **Collect -> Integrations** menu, click "Create integration" and choose the desired vendor. You will find each one's guides in the [Supported vendors](./adding-new-vendor.md) section. Several have their own configuration pages:

- [Sophos integration](./sophos.md)
- [Wazuh integration](./wazuh.md)
- [CrowdStrike integration](./crowdstrike.md)
- [Microsoft Defender integration](./microsoft-defender.md)
- [SEGARK EDR integration](./segark-edr.md)
- [Google Cloud (Pub/Sub) integration](./google-cloud.md)
- [Microsoft Azure integration](./microsoft-azure.md)
- [Akamai (WAF) integration](./akamai.md)
- [Cloudflare (WAF and security) integration](./cloudflare.md)
- [Google Workspace integration](./google-workspace.md)
- [Microsoft 365 integration](./microsoft-365.md)
- [AWS: give CentralOps access (service role and minimum permissions)](./aws-acesso)
- [AWS CloudTrail integration](./aws-cloudtrail)
- [AWS CloudWatch Logs integration](./aws-cloudwatch)
- [AWS WAF integration](./aws-waf)
- [AWS Security Hub and GuardDuty](./aws-findings)
- [AWS via Firehose (push)](./aws-firehose)
- [Microsoft Entra ID integration](./microsoft-entra-id.md)
- [Okta integration](./okta.md)
- [NinjaOne integration](./ninjaone.md)
- [Veeam Backup & Replication integration](./veeam.md)
- [Vicarius vRx integration](./vicarius-vrx.md)
- [Kaspersky (syslog)](./kaspersky.md)
- [Collection agent (syslog from another network)](./collection-agent.md)
- [Push ingestion (FortiGate, Windows Event Log)](./push-ingestion.md)

## Where events go (destinations) {#para-onde-os-eventos-vão-destinos}

After being collected and normalized, events are forwarded to one or more **destinations**. CentralOps already supports:

| Destination | What it is for |
| --- | --- |
| Syslog (RFC 3164 and 5424) | Forward events to SIEMs and collectors that receive syslog. |
| JSONL (file) | Generate line-by-line event files, for archiving or later ingestion. |
| Splunk HEC | Send events to Splunk. |
| Elasticsearch / OpenSearch | Index events in Elasticsearch or OpenSearch (`_bulk` API). |
| ClickHouse | Insert events into a high-volume columnar analytical database. |
| CrowdStrike Falcon Next-Gen SIEM | Forward events to Falcon NG-SIEM (HEC connector). |
| CrowdStrike Falcon LogScale | Forward events to Falcon LogScale (formerly Humio). |
| Amazon S3 | Store events in an object bucket (data lake). |
| Microsoft Sentinel | Forward events to Microsoft's SIEM. |
| Kafka | Publish events to a Kafka topic. |
| OTLP | Export events in the OpenTelemetry standard. |
| Generic webhook | Send events via HTTP POST to any endpoint (SOAR, automation, ad-hoc integrations). |
| Datadog (Logs) | Forward events to Datadog Logs (observability). |
| Google SecOps (Chronicle) | Send events to Google's SIEM (Chronicle/SecOps). |
| Amazon Security Lake | Write OCSF Parquet events to AWS's security data lake. |

Creating and maintaining destinations is available to the administrator in the **Route -> Destinations** menu. For details on each destination, see [Destinations](../outputs/destinations.md).

## Query capabilities {#capacidades-de-consulta-query}

Some collection and data platforms let you run real-time or historical searches without having to collect everything beforehand. Each vendor has its own dialect:

| Vendor | Dialect | What it allows |
| --- | --- | --- |
| CrowdStrike Falcon | FQL | Search alerts live using CrowdStrike's query syntax (Falcon Query Language) |
| Microsoft Defender | KQL | Advanced hunting — query security events with Kusto Query Language (KQL) |
| Sophos (XDR) | XDR Data Lake | Query the historical data lake (last 30 days) with structured filters |
| Wazuh | Opensearch DSL | Search alerts in the Wazuh index using the Opensearch Query DSL |
| Lake (S3) | Lake Filter | Query events already stored in the security data lake (S3 or AWS Security Lake) with structured filters |

**Lake is not a collection platform** — it is a queryable destination. If you configured CentralOps to store events in S3 or AWS Security Lake (through a destination), you can later search them where they are, without re-ingesting.

To run a federated search, open **Detect -> Federated search**. Each integration with query capability shows the supported dialects. To see the full catalog of dialects and time windows, use **Integration -> Query capabilities** or go to the specific integration's page:

- [CrowdStrike integration](./crowdstrike.md)
- [Microsoft Defender integration](./microsoft-defender.md)

## How events are distributed {#como-os-eventos-são-distribuídos}

The administrator defines **routes** that decide which destinations each event goes to:

- **Conditions and priority**: each route has a condition and a priority. The event follows the first route whose condition matches.
- **Simultaneous sending to several destinations**: the same route can deliver the event to more than one destination at the same time.
- **Personal data (PII) removal per route**: the same event can reach one destination in full and another with the personal data removed.
- **Gradual migration between destinations**: you can release a route little by little to make a controlled cutover from one SIEM to another.

Route configuration is in the **Route -> Routes** menu (administrator only). For details, see [Routing](../outputs/routing.md) and [PII removal](../outputs/pii-redaction.md).

## What happens after you create an integration {#o-que-acontece-depois-de-criar-uma-integração}

You do not need to follow anything manually — CentralOps handles collection in the background. The flow, from the operator's point of view, is this:

1. **You create the integration and enter the credentials.** CentralOps tests the connection right away. If the credentials are correct, the integration becomes **active**; if there is an error, it goes into an error state and shows the message of what failed.
2. **Collection starts automatically.** From then on, CentralOps pulls new events at regular intervals (typically every few minutes), with no action needed from you. Repeated events are discarded, so the same alert does not appear twice.
3. **Events are normalized.** Each collected event is converted to CentralOps's standard format. If an event cannot be converted (for example, an unexpected format), it goes to **Quarantine**, where it can be reviewed and reprocessed.
4. **Events are delivered to destinations.** According to the defined routes, each event is sent to one or more destinations, with or without personal data removal.
5. **You follow the result in the interface.** Collection health is visible on the Integrations screen itself, and the volume per source in **Overview -> Pipeline health**. The events themselves appear at the destination they were routed to.

To follow the normalization stage and delivery, also use **Overview -> Pipeline health** and **Normalize -> Quarantine**.

## Track an integration's health {#acompanhar-a-saúde-de-uma-integração}

Each collection integration shows a health indicator:

| Indicator | Meaning |
|-----------|-------------|
| Green | Collection active, last run recent, no errors. |
| Yellow | Slower collection or sporadic errors (usually the vendor's request limit). |
| Red | Collection stopped for several minutes or a critical error (for example, an invalid credential). |

To see the indicator and the last error, open the **Collect -> Integrations** menu and click the integration.

## What each role can do {#o-que-cada-perfil-pode-fazer}

| Action | Who can |
|------|-----------|
| See the list of integrations, health and last collection | All roles |
| Pause and resume collection, test the connection | Operator or higher |
| Edit mappings and reprocess events | Engineer or higher |
| Create and edit destinations and routes | Administrator |
| Create an integration, edit credentials, delete an integration and adjust the collection interval | Administrator |

## About credentials {#sobre-as-credenciais}

The credentials you enter are stored securely:

- They are **encrypted** when stored.
- They are **never shown back** in the interface.
- When the platform uses expiring tokens, CentralOps renews them on its own.

To change a credential (for example, a new Sophos secret) without interrupting collection:

1. Open the **Collect -> Integrations** menu and click the integration.
2. Use the edit credentials option.
3. Enter the new secret and save.
4. CentralOps validates and replaces the credential if it is correct.

## When an integration turns red {#quando-uma-integração-fica-vermelha}

1. Click the integration and see the last error message.
2. Use the test connection button to confirm whether the problem persists.
3. If the cause is an expired credential, update it through the edit credentials option.
4. If it is the vendor's request limit, increase the collection interval.
5. If the vendor is unavailable, wait for it to be restored or contact the vendor's support.

## Next steps {#próximos-passos}

- **Connect a vendor?** Open **Collect -> Integrations** and click "Create integration". All supported vendors appear there.
- **See the Sophos setup guide?** See [Sophos integration](./sophos.md).
- **See the Wazuh setup guide?** See [Wazuh integration](./wazuh.md).
- **Understand destinations?** See [Destinations](../outputs/destinations.md).
- **Configure event routing?** See [Routing](../outputs/routing.md).
- **Request a new vendor or destination?** See [Supported vendors and how to request a new one](./adding-new-vendor.md).
