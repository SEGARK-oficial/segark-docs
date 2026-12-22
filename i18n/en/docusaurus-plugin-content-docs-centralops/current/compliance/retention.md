---
sidebar_position: 1
title: Data retention
description: Define how many days each type of data (quarantine, new fields, history, searches) is kept in CentralOps before the daily automatic cleanup.
---

# Data retention

Data retention defines how long each type of data is kept on the platform before it is automatically deleted. You configure different periods for each type of data (quarantined events, newly detected fields, history, search results) and the platform does the cleanup on its own, every day.

Anyone who operates only through the interface does not need to run any manual routine: just define the periods and the platform takes care of the rest.

## When to use {#quando-usar}

- **Comply with your organization's disposal policy (LGPD/GDPR)**: your company requires operational data to be deleted after a defined period. You adjust the days for each type of data to stay within the policy.
- **Reduce storage cost**: old data that nobody queries anymore keeps taking up space. Shortening the quarantine or search result period frees up space and reduces cost.
- **Limit the exposure window of sensitive data**: the less time a sensitive event stays stored, the lower the risk in case of an incident. You reduce the period to shrink that window.

## Default policy {#política-padrão}

Every new organization starts with these periods. They suit most cases and can be adjusted (except audit logs, which have a mandatory minimum).

| Data type | Default retention | Why |
|---|---|---|
| **Quarantine** | 7 days | Events that failed processing; a long history is rarely useful. |
| **Newly detected fields (drift)** | 90 days | Discovery of new fields; less urgent, worth keeping for longer. |
| **History** | 30 days | Record of the platform's activities. |
| **Search results** | 7 days | Search cache; can be recalculated at any time. |
| **Audit logs** | 365 days (fixed minimum) | Compliance requirement (LGPD/GDPR): at least 1 year, and they cannot be deleted before that. |
| **Daily counts per integration** | 120 days (minimum 90) | Numbers only, no event content. The period applies to the whole installation, through an environment variable, not per organization. |

## Configure an organization's retention {#configurar-a-retenção-de-uma-organização}

Each organization can have its own periods, overriding the defaults. This configuration is for administrators.

:::note[There is no screen for this yet]
Per-organization retention configuration exists on the platform, but **has not been exposed in the interface** — there is no retention area in **Administration → Organizations**. Until it arrives, the adjustment is made through the API, by someone with permission to administer organizations.
:::

### Step by step {#passo-a-passo}

Ask the platform administrator to apply the periods with `PATCH /api/organizations/{id}/retention`, sending only the fields that change:

| Field | Limits |
|---|---|
| `quarantine_retention_days` | between 1 and 3650 |
| `drift_retention_days` (new fields) | between 1 and 3650 |
| `history_retention_days` | between 1 and 3650 |
| `search_result_retention_days` | between 1 and 3650 |
| `audit_log_retention_days` | fixed at a minimum of 365; cannot be reduced |

The change requires permission to administer organizations and is recorded in the audit log. To check the current periods, use the `GET` on the same path.

### Validation rules {#regras-de-validação}

- The minimum is **1 day** and the maximum is **3650 days** (10 years).
- **Audit logs can never go below 365 days**, as a compliance requirement.

The new periods take effect at the next automatic cleanup (once a day). Nothing else needs to be done.

## How cleanup happens {#como-a-limpeza-acontece}

The platform runs an automatic cleanup **once a day, in the background**. On each run, it deletes the data that has passed the period configured for each type. You do not need to start anything manually.

Cleanup is fast and does not interrupt use of the platform: you keep searching, investigating and operating normally while it runs.

## Retention at delivery destinations {#retenção-nos-destinos-de-entrega}

Besides the internal periods, each **destination** the data is delivered to can have its own retention policy, independent of the platform. This lets you keep copies with different periods in different places.

| Destination type | Who controls retention |
|---|---|
| **Long-term storage** (object-store / S3, used as a "cold" and complete copy) | The platform applies automatic cleanup based on the days configured for that destination. |
| **SIEMs and buses** (Sentinel, Kafka, Splunk, Elastic, syslog, etc.) | The destination system itself manages retention on its side. The platform does not delete data there. |

### Common pattern: short copy in the SIEM, long copy in storage {#padrão-comum-cópia-curta-no-siem-cópia-longa-no-armazenamento}

A typical arrangement uses **Routing** to send the same data to destinations with different periods:

- The most critical events go to a **SIEM** with short retention (for example, 30 days), for immediate analysis.
- The remaining events go to **long-term storage** with long retention (for example, 2 years), as a historical archive.

To set up this arrangement, configure the rules on the **Routes** screen and each destination's period on the **Destinations** screen. The removal of sensitive data (PII redaction) is also configured per route — see [Routing](../outputs/routing.md).

> To set the retention period of a storage destination, open **Route → Destinations**, select the destination and adjust the retention period. Destinations without this option (SIEMs, buses) manage retention on their own side.

## Check that the policy is active and working {#conferir-que-a-política-está-ativa-e-funcionando}

### Confirm the configured periods {#confirmar-os-prazos-configurados}

Query `GET /api/organizations/{id}/retention`. These are the periods that the daily cleanup applies. An organization that never had retention configured responds with the defaults from the table above.

### See who changed retention and when {#ver-quem-alterou-a-retenção-e-quando}

Every period change is recorded. To audit:

1. Open **Overview → History**.
2. Find the retention configuration change records. Each record shows **who** changed it, **which organization** and the **new values**.

### If old data still shows up {#se-dados-antigos-ainda-aparecem}

If you expected certain data to be gone already and it keeps showing up:

1. **Check the configured period** (`GET /api/organizations/{id}/retention`). A period longer than expected (for example, 365 instead of 30 days) keeps the data for longer.
2. **Remember that cleanup runs once a day.** Data that has just expired only disappears at the next daily run.
3. **For old objects in a storage destination**, confirm in **Route → Destinations** that the destination has a retention period defined. With no period defined, the platform deletes nothing there.
4. If the data still persists beyond the period, talk to the platform administrator.

## Retention and compliance {#retenção-e-compliance}

### LGPD / GDPR {#lgpd--gdpr}

- **Right to be forgotten**: when fulfilling a deletion request, data is removed quickly, both on the platform and in the storage destinations the platform controls. See [LGPD/GDPR](./lgpd-gdpr.md).
- **Audit trail**: audit logs cannot be deleted before 1 year and are protected against tampering.
- **Several copies, several periods**: each destination has its own retention window. In storage destinations, the period is what you configured; in SIEMs and buses, retention is the responsibility of the destination system itself.
- **Data residency**: destinations can be tagged with the region where data may stay (for example, "EU" or "US"). Events are not delivered to destinations with an incompatible region. This tag is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

### PCI DSS {#pci-dss}

- **Cardholder data**: if it exists (rare in this context), the minimum retention is 1 year.
- **Log retention**: 1 year, per the standard.

## Next steps {#próximos-passos}

- **Configure an organization's periods?** See [Organizations](../administration/organizations.md).
- **Fulfill a deletion request (LGPD/GDPR)?** See [LGPD/GDPR](./lgpd-gdpr.md).
- **Destinations and routing?** See [Destinations](../outputs/destinations.md) and [Routing](../outputs/routing.md).
- **Audit changes?** See [History](../operations/history-audit.md).
