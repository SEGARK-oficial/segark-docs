---
sidebar_position: 1
title: Overview · CentralOps
sidebar_label: Overview
description: "What CentralOps is: it collects alerts from Sophos, Defender, NinjaOne, and Wazuh, normalizes the fields, and delivers them to destinations such as Splunk, Elastic, and Sentinel."
---

# Overview

**CentralOps brings together the alerts from multiple security tools in one place, standardizes the fields, and delivers each event to the destinations you choose.**

If you operate several customers or have Sophos, Defender, NinjaOne, and Wazuh in separate consoles, each one arrives in a different format, with its own naming. CentralOps collects everything, normalizes the fields into a common format, and forwards the events to the right destinations (for example Wazuh, Splunk, Elastic, S3, Microsoft Sentinel, or Kafka), without you having to handle each source by hand.

The operation is done 100% through the web interface. Onboarding of new customers goes through human approval, each organization's data is isolated, the normalization rules are versioned (with comparison, testing, and rollback to a previous version), and each event can be sent to several destinations at the same time.

## When to use {#quando-usar}

- **Consolidate alerts from different vendors** — you receive alerts from Sophos, Defender, and Wazuh in different formats and want them all on the same dashboard, with comparable fields, for unified triage.
- **Serve multiple customers (MSSP)** — each customer is in a separate organization, with its own alerts, integrations, and users, without mixing one customer's data with another's.
- **Deliver events to more than one destination** — you need the same alert to reach the customer's SIEM and, at the same time, a data lake for long retention, without building parallel pipelines.

## How data flows {#como-os-dados-fluem}

1. **Collection** — the Collectors fetch events from the connected tools at short intervals, respecting each vendor's limits and automatically discarding duplicate events.
2. **Normalization** — the system converts each vendor's fields to a common format. For example, a numeric severity level from one vendor now appears as `high` in the standardized format.
3. **Quarantine** — events that fail validation are held in the Quarantine queue. You review the reason, adjust the normalization rule, and reprocess the event from the Quarantine screen.
4. **New fields detected** — when a vendor starts sending a field that was not yet expected, the platform flags it so you don't lose information without noticing.
5. **Routing and delivery** — each event is evaluated against your rules and sent, at the same time, to the defined destinations. Masking of sensitive data (PII) can be applied per route.
6. **Audit** — every change is recorded: who changed which rule, route, or destination, and when.

## Who it is for {#para-quem-é}

| Role | What they do |
|------|-----------|
| **SOC Analyst** | Follows alerts on the Dashboard, investigates events in Quarantine, and searches by assets and criticality. No edit permission. |
| **Operator** | Does triage: discards false events, reprocesses Quarantine, pauses integrations, and adjusts active destinations. No permission to edit normalization rules. |
| **Engineer** | Edits the normalization rules (Mappings), marks fields as handled, runs historical re-collections, rolls back to previous versions, and builds the delivery routes. |
| **Administrator** | Creates users, manages organizations, and configures destinations and routing. The other platform options are under Administration. |

See the [RBAC](../concepts/rbac.md) page for the full permission matrix by role.

> Some screens only appear for administrators: **Organizations**, **Destinations**, **Routing**, and **Data flow**.

## Key concepts {#conceitos-chave}

**Integration** — a connected tool (for example a company's Sophos Central), with its credentials and the collection state. It is on the **Collect -> Integrations** screen.

**Mapping** — the rule that converts raw events to the standardized format. Versions are kept, and you can go back to a previous version in one click. It is on the **Normalize -> Mappings** screen.

**Quarantine** — events that failed validation (for example, a missing required field). You review, discard, or reprocess after fixing the Mapping. It is on the **Normalize -> Quarantine** screen.

**New fields detected (drift)** — fields that a vendor started sending and that were not yet expected. You can ignore them or mark them as already handled so they stop appearing. It is on the **Normalize -> Drift** screen.

**Organization** — the separation of data between customers. Each organization has its own integrations, rules, and users, without crossing data with others. Ideal for those who serve several customers. It is on the **Administration -> Organizations** screen (admin only).

**Destination** — where events are sent (for example Wazuh, Splunk, or S3), with its own credentials, formatting, and health state. It is independent of collection. It is on the **Route -> Destinations** screen (admin only).

**Route** — the rule that decides which events go to which destinations. It evaluates conditions, sends to several destinations at the same time, and allows masking sensitive data per route. It is on the **Route -> Routes** screen (admin only).

## Next steps {#próximos-passos}

- **[First login](./first-login.md)** — access the dashboard and get familiar with the screens.
- **[Quickstart](./quickstart.md)** — connect a Sophos integration and configure your first destination.
