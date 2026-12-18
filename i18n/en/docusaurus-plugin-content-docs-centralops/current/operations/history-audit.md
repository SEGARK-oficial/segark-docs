---
sidebar_position: 7
title: History and audit
description: Immutable audit trail of who did what and when across integrations, mappings, and destinations, with filters, PDF export, and 365-day retention.
---

# History and Audit

The **Overview -> History** screen records, immutably, every action and change made on the platform: who did it, what, and when. It is your audit trail for investigating changes, meeting compliance, and supporting post-incident analysis.

Records are available for **365 days** (to meet LGPD/GDPR). Operators and analysts see the actions of their organization; administrators also see system events and user management events.

## When to use it {#quando-usar}

- **Investigate a suspicious change.** A mapping suddenly stopped working: you open History, filter by edited mapping, and find out who touched it, when, and what changed.
- **Post-incident forensics.** After an alert, you rebuild the timeline: which integration was created, which destination was changed, who accessed the affected customer's data.
- **Compliance audit.** The auditor asks for evidence of all critical operations from the previous year: you filter, export to PDF, and hand it to the GRC team.

## What is recorded {#o-que-é-registrado}

The trail covers the actions taken in each area of the platform.

### Integrations {#integrações}

- Creating an integration.
- Editing credentials.
- Pausing and resuming.
- Connection test.
- Deletion.

### Mappings {#mappings}

- Creating a mapping.
- Editing in the mapping editor.
- Restoring a previous version.
- Publishing (marking the version as current).

### Quarantine {#quarentena}

- Discarding an event.
- Reprocessing an event.
- Bulk discard.
- Bulk reprocessing.

### Drift {#drift}

- Marking a detected new field as ignored.
- Marking a detected new field as mapped.
- Removing a detected field entry.

### Destinations (admin only) {#destinos-só-admin}

- **Creating** a destination (for example syslog, Splunk, Elastic, S3, Sentinel, Kafka, OTLP, or file).
- **Editing** configuration or credentials.
- **Connection test** (a quick health check of the destination).
- **Validation mode** (replicates events to the destination without real delivery, to validate before going to production).
- **Deleting** a destination.

Each audit record shows the destination's configuration, but **never displays the credentials**; it only indicates whether or not the destination has a credential configured. See [Destinations](../outputs/destinations.md) for the full list of types.

### Routing (admin only) {#roteamento-só-admin}

- **Creating** a route (with its condition and its delivery destinations).
- **Editing** the route's priority, condition, or destinations.
- **Reordering** routes (by dragging to reorder on the screen).
- **Restoring** a previous version of the route (through the audit option inside the route).
- **Changing a route's PII redaction rule** (masks or pseudonymizes fields before sending to the destination; see [Routing and PII redaction](../outputs/routing.md)).
- **Deleting** a route (the default catch-all route is protected and cannot be deleted).

### Retry queue (admin only) {#fila-de-reenvio-só-admin}

When an event is rejected by an unstable destination, it goes to the retry queue. History records:

- The **reprocessing** of these events, done with the reprocess button on the **Route -> Destinations** screen.
- Who reprocessed, when, how many events were resent, and to which destination.

### Users (admin only) {#usuários-só-admin}

- Creating a user.
- Changing a role.
- Deactivation.
- Password reset.

### Organizations (admin only) {#organizações-só-admin}

- Creating an organization.
- Changing configuration.
- Changing the retention policy.
- Requesting data deletion.

### System (admin only) {#sistema-só-admin}

- **Rotation of the platform's encryption key.**
- **Encryption key rotation through an external provider** (when the platform uses an external key vault).
- Backup and restore.
- Configuration changes (for example, the email server).

:::note
Key rotation and key vault configuration are set by the infrastructure team at deploy time. History records **when** these operations happen, for auditing purposes; changing how they work is the platform administrator's responsibility.
:::

## How to use the screen {#como-usar-a-tela}

### Filters {#filtros}

| Filter | Options |
|--------|--------|
| **Type** | Integration, mapping, quarantine, destination, route, retry queue, user, etc. |
| **Action** | Create, edit, delete, pause, test, reprocess, restore, etc. |
| **User** | List of all active users. |
| **Date** | Last 24h, 7 days, 30 days, or a custom range. |

### Columns {#colunas}

| Column | Content |
|--------|----------|
| **Date/time** | When the action happened. |
| **User** | Who did it (or "System", for automatic actions). |
| **Type** | Which area it refers to (integration, mapping, destination, route, etc.). |
| **Action** | What was done (create, edit, delete, test, reprocess, restore). |
| **Resource** | Name of what was changed. |
| **Details** | The specific changes (click to expand). |

## Common flows {#fluxos-comuns}

### Investigate a recent change {#investigar-uma-mudança-recente}

Question: "Did someone change the Sophos mapping?"

1. Open **Overview -> History**.
2. Filter by **Type = mapping** and **Action = edit**.
3. Find the edit in the list, for example, "Sophos alerts v3 -> v4", at 10:30, by user "alice".
4. Click to expand and see exactly what changed.

### Audit a destination {#auditar-um-destino}

Question: "When was the Splunk destination created? Who edited it?"

1. In **Overview -> History**, filter by **Type = destination** and search for "Splunk".
2. You see the creation, edit, and test events.
3. Expand each version to see the recorded configuration, always **without the credentials**.

### Restore a route version {#restaurar-uma-versão-de-rota}

Question: "The PII route was changed. How do I go back?"

1. Open **Route -> Routes**.
2. Click the route and open the audit option inside it.
3. Look at the history of condition, destinations, and PII redaction rule.
4. Restore the previous version. The restoration is also recorded in History (who, when, from which version to which).

### Audit a user's activity {#auditar-a-atividade-de-um-usuário}

Question: "What actions did alice take this week?"

1. In **Overview -> History**, filter by **User = alice** and **Date = last 7 days**.
2. Review all the actions, for example, 3 mapping edits, 2 retry queue reprocessings, and 1 route edit.

### Investigate a possible incident {#investigar-um-possível-incidente}

Question: "When was the 'Backdoor Defender' integration created?"

1. In **Overview -> History**, filter by **Type = integration** and search by name.
2. Look at the creation, for example, on 04/25/2026 at 14:32, by user "bob".
3. Compare the date/time with the alerts in your SIEM. An integration created during an attack may indicate improper access.

### Audit access by customer (compliance) {#auditar-acesso-por-cliente-compliance}

Question: "Who accessed customer X's data?"

1. In **Overview -> History**, filter by the organization "customer-x".
2. See all actions related to that customer.
3. Export the report for the GRC team.

## Export records {#exportar-registros}

Use the **Download** button to export the filtered result as:

- **CSV**: to open in a spreadsheet (Excel, Google Sheets).
- **JSON**: to integrate with other tools.
- **PDF**: a formatted report, ideal for printing or compliance.

The file includes: date/time, user, type, action, resource, and details. Useful for handing to an external auditor, building the monthly compliance report, or attaching as evidence in an investigation.

## Retention {#retenção}

- Records are available for **365 days**.
- After that period, they are removed **automatically**; you do not need to do anything.
- **Exception:** system events (generated automatically, with no responsible user) are kept for 7 years, as required by law.

The retention policy is automatic and fixed; there is no configuration or manual cleanup for the user to do.

## Who sees what {#quem-vê-o-quê}

| Role | Can see |
|-------|----------|
| **Viewer** | Everything (read-only), except the administration logs (user creation, organization changes). |
| **Operator** | Everything the Viewer sees, plus their own discards and reprocessings. |
| **Engineer** | Everything the Operator sees, plus mapping edits. |
| **Admin** | Everything, including user management, system events, and the audit of destinations, routes, and the retry queue. |

Each user sees only the records of their own organization. The administrator sees the records of all of them.

## Limitations {#limitações}

- **Small delay:** an action usually appears in History in less than 1 minute.
- **One action, one record:** bulk operations generate one record per affected item.
- **Personal data:** records may contain a username and email. Even in the face of a data deletion request (GDPR), the audit trail **is not erased**, as required by compliance.
- **Credentials:** records of destinations and credentials **never** include tokens or passwords; they only indicate whether a credential exists.

## Next steps {#próximos-passos}

- **Need to investigate a change?** Use the filters in **Overview -> History**.
- **Need a compliance report?** Filter the period and click **Download -> PDF**.
- **Working with destinations or routes?** See [Destinations](../outputs/destinations.md) and [Routing and PII redaction](../outputs/routing.md).
