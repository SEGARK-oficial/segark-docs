---
sidebar_position: 100
title: Supported vendors and how to request a new one
description: See which input vendors and output destinations CentralOps already supports, how to check this in the interface, and how to request a new one.
---

# Supported vendors and how to request a new one

In CentralOps, a **vendor** is the source of your data (the platform events are collected from, such as an EDR, firewall, or cloud service) and a **destination** is where normalized events are delivered (a SIEM, data lake, or analytics tool). This page shows what is already available on the platform and how to ask for something new to be added.

Vendors and destinations are added by the **platform team**. You do not need to write code or touch servers: everything available appears automatically on the creation screens, ready for you to connect through the interface.

## When to use {#quando-usar}

- **Onboarding a new customer or environment**: you need to know whether the customer's EDR/firewall is already supported before promising collection. Check the list of available vendors on this page or directly on the integration creation screen.
- **Forwarding events to a new tool**: the SOC decided to send normalized alerts to a data lake or an additional SIEM. Check whether the destination already exists and, if it does not, request its addition.
- **Evaluating the platform**: during a POC, you want to confirm up front which sources and destinations are covered so you can size the integration work.

## How to check what is already available {#como-verificar-o-que-já-está-disponível}

The live, always up-to-date list is in the interface itself, and it reflects exactly what your instance supports:

| What you want to see | Where to look in the interface |
| --- | --- |
| **Input** vendors (collection sources) | Menu **Collect -> Integrations**, when creating a new integration: the list of available platforms appears for you to choose from. |
| Output **destinations** (where events go) | Menu **Route -> Destinations** (administrators only), when creating a new destination: the available types appear for you to choose from. |

If a vendor or destination appears on these screens, it is ready to use: just configure it by following the guide for the corresponding integration.

## Input vendors already supported {#vendors-de-entrada-já-suportados}

Source platforms the team has already integrated. The list may grow; always check the **Collect -> Integrations** screen for what is available on your instance.

| Vendor | Category | What it collects |
| --- | --- | --- |
| Sophos (Central / MDR) | EDR / XDR | Alerts, cases, and detections (includes Partner/MSSP mode) |
| Microsoft Defender | EDR / XDR | Incidents and alerts (Graph Security API) |
| CrowdStrike Falcon | EDR / XDR | Detections/alerts (Alerts API v2) |
| SEGARK EDR | EDR / XDR | Detections (process, file, MITRE ATT&CK, verdict, ML) and endpoint telemetry (processes, files, connections, DNS) through the platform's SIEM collection API |
| NinjaOne | RMM | Endpoint activities and alerts |
| Microsoft Entra ID | Identity | Sign-in logs and directory audit (Microsoft Graph) |
| Okta | Identity | System Log (logins, MFA, identity lifecycle) |
| AWS CloudTrail | Cloud-audit | API/management events (S3 bucket polling) |
| Google Cloud (Pub/Sub) | Cloud-audit | Cloud Audit Logs (IAM, Workspace login), GKE audit, and Cloud SQL MySQL audit |
| Microsoft Azure | Cloud-audit | Activity Log, Entra ID sign-ins (including non-interactive) and resource logs (Key Vault, AKS, Azure SQL, Storage), read from a Log Analytics workspace or from Event Hubs |
| Akamai App & API Protector (WAF) | Network / Firewall | WAF security events through the SIEM API (rules triggered, deny/alert, IP/geo, HTTP request) |
| Cloudflare (WAF and security) | Network / Firewall | Zone security events through the GraphQL Analytics API (WAF, firewall rules, rate limiting, bots; action applied, rule, real client IP, geo, HTTP request) |
| Google Workspace | Identity | Reports API (login, 2SV, Admin console, OAuth, SAML, groups, devices, rules/DLP) and Alert Center alerts |
| Microsoft 365 | Cloud-audit | Unified audit (Management Activity API): Entra logons and admin, Exchange mailbox rules/access, SharePoint/OneDrive files and sharing, Teams, and DLP |
| Wazuh | SIEM | Indexer detections (`wazuh-alerts-*`) |

To connect any of them, follow the [Integrations overview](./overview.md) guide, which explains the step-by-step process in the interface.

## Output destinations already supported {#destinos-de-saída-já-suportados}

Where CentralOps delivers normalized events. The same event can go to several destinations at the same time (simultaneous delivery to multiple destinations), according to the rules defined in **Route -> Routes**.

| Destination | What it is for |
| --- | --- |
| Syslog (RFC 3164 and 5424) | Forward events to SIEMs and collectors that receive syslog. |
| JSONL (file) | Generate line-by-line event files, for archiving or later ingestion. |
| Splunk HEC | Send events to Splunk. |
| Elastic (Bulk) | Index events in Elasticsearch. |
| Amazon S3 | Store events in an object bucket (data lake). |
| Microsoft Sentinel | Forward events to Microsoft's SIEM. |
| Kafka | Publish events to a Kafka topic. |
| OTLP | Export events in the OpenTelemetry standard. |
| Generic webhook | Send events via HTTP POST to any endpoint (SOAR, automation, ad-hoc integrations). |
| Datadog (Logs) | Forward events to Datadog Logs (observability). |
| Google SecOps (Chronicle) | Send events to Google's SIEM (Chronicle/SecOps). |
| Amazon Security Lake | Write events as OCSF Parquet to AWS's security data lake. |

Each destination is configured through the interface, in **Route -> Destinations** (administrators only). After creating the destination, you use it in the rules under **Route -> Routes**. See the [Routing](../outputs/routing.md) guide to define who receives which events.

## How to request a new vendor or destination {#como-solicitar-um-novo-vendor-ou-destino}

If the source or destination you need **does not appear** on the screens above, the platform team adds it. You cannot (and do not need to) add it yourself.

To speed things up, when opening the request, provide:

1. **Product/service name** and manufacturer (for example, "manufacturer X's EDR", "SIEM Y").
2. **Type**: is it a **source** (where we want to collect events from) or a **destination** (where we want to send events)?
3. **Event types** that matter (alerts, detections, authentication logs, etc.).
4. **How the platform exposes the data**: API, syslog, export to a bucket, etc., if you know.
5. **How you obtain credentials/access** on that platform (API key, token, service account).
6. **Estimated volume and urgency**, to help prioritize.

Send this information through the support channel agreed with your organization (a support ticket or direct contact with the platform administrator). The team evaluates feasibility, implements the integration, and when it is ready, it appears automatically on the creation screens, with no further action from you.

## Frequently asked questions {#perguntas-frequentes}

**Do I need to install anything or run commands for a new vendor to appear?**
No. All enablement is done by the platform team at deployment time. When a vendor or destination becomes available, it appears on its own on the **Collect -> Integrations** and **Route -> Destinations** screens.

**Can I define how the destination connects (port, TLS, batch size)?**
The parameters you can adjust appear in the destination creation form, in **Route -> Destinations**. Deeper infrastructure settings are defined by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.

**Will an unstable destination break delivery to the others?**
No. The platform has protection against unstable destinations: if a destination becomes unavailable, events are kept in a resend queue and the other destinations keep receiving normally. You can follow the delivery status in **Overview -> Pipeline health**.

## Where to go next {#onde-continuar}

- [Integrations overview](./overview.md): how to connect an already supported vendor.
- [Routing](../outputs/routing.md): define which destinations receive which events.
- Operations screens: **Collect -> Integrations**, **Route -> Destinations**, and **Route -> Routes** (the last two for administrators only).
