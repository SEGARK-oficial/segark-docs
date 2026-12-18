---
sidebar_position: 2
title: LGPD / GDPR — Right to erasure
description: "Meet LGPD and GDPR in CentralOps: delete all of an organization's data (right to erasure) and mask personal data per route before sending it."
---

# LGPD / GDPR — Right to erasure and data minimization

CentralOps offers two tools to meet LGPD and GDPR from the interface itself: **deleting all of an organization's data** (right to erasure) and **masking personal fields before delivering them to an external destination** (data minimization).

**Who can use it**: platform administrators only.

## When to use it {#quando-usar}

| Scenario | Tool |
|---------|------------|
| A customer canceled the contract and asked for everything about them to be deleted. | Right to erasure (delete the organization). |
| You received a formal deletion request (GDPR art. 17) from a data subject. | Right to erasure (delete the organization). |
| You need to send complete events to your data lake, but the SIEM team should not see personal emails, IPs, or documents. | Per-route masking of personal data. |

---

## Part 1 — Mask personal data per route (minimization) {#parte-1--mascarar-dados-pessoais-por-rota-minimização}

LGPD (art. 6) and GDPR require that personal data be "adequate, relevant, and limited to what is necessary" for each purpose. Not every destination needs to receive an email, IP, or document in clear text. With per-route masking, the **same event** leaves complete for one destination and masked for another.

This is configured by **masking rule** inside each route. The original event stored in CentralOps is never altered; masking happens only on the copy delivered to that route's destination.

### How to configure {#como-configurar}

1. Go to **Route → Routes**.
2. Open the route that delivers to the destination that should receive masked data (for example, the SIEM route).
3. In the route configuration, add the masking rules. For each personal field, choose:

| Masking type | What it does | When to use |
|----------------------|-----------|-------------|
| **Hide** | Replaces the entire value with a fixed marker. The destination sees nothing of the original. | Emails, documents, any field the destination does not need to correlate. |
| **Pseudonymize** | Transforms the value into a fixed code. The destination can correlate events from the same data subject without seeing the real value. | When the analyst needs to group events by "same person", but must not see who it is. |
| **Partial** | Reveals only a piece of the value (for example, the first two groups of an IP: `192.168.x.x`). | IPs and identifiers where a prefix is enough for the investigation. |
| **Remove field** | Deletes the field entirely from the delivery. | Sensitive fields that the destination should not even know existed. |

4. Save the route. From then on, every event that leaves through that route is masked before delivery.

### Best practices {#boas-práticas}

- **Leave one destination without masking** (for example, the data lake route) and apply masking **only** on the SIEM route. That way you keep the raw data where you need it and protect the destination that should not see it.
- Masking never alters the event's internal metadata (the fields CentralOps uses for routing and auditing). You only mask the fields of the event content.
- If a rule cannot be safely applied to a value, CentralOps hides the entire field instead of risking leaking the original.

> **Practical example**: on the SIEM route, configure the user's email as **Pseudonymize** and the source IP as **Partial** (keep 2 groups). The SIEM analyst can still group login attempts by the same person and see the source subnet, without ever seeing the real email or the full IP. On the data lake route, configure no rule; there the event arrives complete.

---

## Part 2 — Right to erasure (delete an organization) {#parte-2--direito-ao-esquecimento-apagar-uma-organização}

When a customer requests deletion of their data, you delete their **entire organization** in CentralOps. Deletion removes the platform's internal data and, when the external destination allows it, also triggers removal at the destinations.

> **Warning**: deletion is **irreversible**. Deleted data cannot be recovered without an external backup (which is the responsibility of the infrastructure team, outside CentralOps).

### Before you start {#antes-de-começar}

- [ ] Have the customer's **written deletion request** (email or form).
- [ ] Have a **documented reason** ("contract canceled", "GDPR deletion request", etc.); it is recorded in the audit log.
- [ ] Confirm with the infrastructure team whether a **backup** was made, in case you still need the data.

### Step by step {#passo-a-passo}

1. **Open the organization.** Go to **Administration → Organizations** and find the organization to delete.
2. **Start the deletion request.** Inside the organization, trigger the option to delete/purge the data. A confirmation notice appears stating that the action is irreversible and listing what will be removed (events, routes, destinations, users, and mappings).
3. **Confirm the conditions.** Check that you have a backup (if applicable) and that you notified the customer.
4. **Type the exact confirmation.** To prevent accidental deletion, the system asks you to type a confirmation phrase exactly as shown (including the organization's identifier). If you type it wrong, the operation is canceled for safety.
5. **Provide the reason.** Fill in the reason for deletion; it is recorded in the audit log.
6. **Confirm the purge.** When you confirm, CentralOps creates a **deletion job** that runs in the background.

### What happens during deletion {#o-que-acontece-durante-a-exclusão}

The deletion job goes through the states **pending → running → completed** (or **partial**, if some external destination could not be cleaned). Each job gets its own **identifier** so you can follow it.

During execution, CentralOps removes **all** of the organization's data within the platform, including:

- Integrations and collectors (Sophos, Wazuh, etc.).
- Normalization mappings and their version history.
- Routing routes and their masking rules.
- Configured destinations and the links to external identifiers.
- Incoming events, normalized events, and quarantined events.
- The retry queue (events that failed delivery).
- Routing and delivery audit records, and the general history.
- The organization's users and the organization itself.
- Temporary in-memory data (cursors, cache, schedules).

### Removal at external destinations {#remoção-nos-destinos-externos}

When the destination allows it, the deletion job also **triggers removal of the data already delivered** to the destination. The behavior depends on the destination type:

| Destination | Automatic removal? | What you need to do |
|---------|---------------------|--------------------------|
| **Elastic** | Yes. CentralOps removes the organization's data. | Nothing; done automatically. |
| **S3 / data lake** | Yes. CentralOps removes the organization's objects. | Nothing; done automatically. |
| **Splunk** | No. Splunk has no bulk removal per organization. | Delete manually in Splunk through retention policies. |
| **Microsoft Sentinel** | No. Retention is controlled by the workspace. | Delete manually in Sentinel through retention policies. |
| **Kafka** | No. Retention is per topic. | Adjust the topic's retention (TTL) with the team responsible for Kafka. |
| **OTLP / tracing** | No. Retention belongs to the tracing backend (Jaeger, Tempo, etc.). | Adjust retention in the tracing backend. |

When all destinations could be cleaned, the job ends as **completed**. If any destination does not support automatic removal (Splunk, Sentinel, Kafka, OTLP) or was unavailable, the job ends as **partial**, and you need to do the cleanup manually on those destinations.

### What is NOT deleted, and why {#o-que-não-é-apagado--e-por-quê}

- **Deletion audit log**: each deletion generates a receipt that **survives** the removal of the data. It is the legal proof that the deletion was carried out (who requested it, when, reason, and what was removed). You can download it from the deletion job's details screen.
- **External backups**: backups made by the infrastructure team are outside CentralOps' control. If the request requires deleting the backups as well, handle that with the infrastructure team.

---

## Track and confirm the deletion {#acompanhar-e-confirmar-a-exclusão}

Follow progress on the deletion job's details screen, inside **Administration → Organizations**. There you see:

- The current **status** (pending, running, completed, or partial).
- The **progress** of the steps (which ones have finished).
- The **result per destination** (how many records were removed at each destination and which ones require manual cleanup).

> The real-time progress view and the consolidated list of deletion jobs are evolving. The exact behavior of the screen may vary by platform version.

### Download the deletion receipt {#baixar-o-comprovante-de-exclusão}

On the job's details screen, download the **deletion audit log**. It summarizes who requested it, when, the reason, how many records were deleted, and the result at each destination. Keep this file for compliance purposes and as proof of execution.

### Deletion SLA {#sla-de-exclusão}

- The job starts as soon as there is background processing capacity, normally in less than 1 hour.
- Deleted data is **unrecoverable** without an external backup.

---

## Detailed use cases {#casos-de-uso-detalhados}

### Customer cancels the contract {#cliente-cancela-o-contrato}

1. Document the request (keep the customer's email).
2. Go to **Administration → Organizations** and open the organization.
3. Start the deletion request and follow the confirmation steps.
4. Wait for completion (normally less than 1 hour).
5. Check the result per destination on the job screen.
6. Download the deletion audit log.
7. Reply to the customer confirming the deletion and attach the receipt.

### GDPR deletion request (art. 17) {#pedido-de-exclusão-gdpr-art-17}

1. Confirm whether the data subject corresponds to an entire organization.
2. If so, delete the organization using the steps above.
3. If the data subject is just one person inside an organization with several people, talk to the platform administrator before proceeding; separating a single data subject within an organization is still evolving.
4. Check the result per destination. If it ends **partial**, do the manual cleanup on the destinations that do not support automatic removal (Splunk, Sentinel, Kafka, OTLP).
5. Tell the compliance team about any pending manual actions.

### Minimization — masked SIEM, complete data lake {#minimização--siem-mascarado-lago-de-dados-completo}

1. In **Route → Routes**, create or open the SIEM route and configure the masking rules (for example, pseudonymize the email and partially mask the IP).
2. Keep the data lake route **without** masking rules.
3. Result: the lake receives the full email and IP; the SIEM receives the pseudonymized email and the partial IP.

---

## Troubleshooting {#solução-de-problemas}

### The deletion job has been stuck for a long time {#o-trabalho-de-exclusão-ficou-parado-por-muito-tempo}

- Wait a few minutes: deletions with many events can take a while.
- If it stays stuck, talk to the platform administrator to check background processing.

### The organization was not fully deleted {#a-organização-não-foi-totalmente-apagada}

- Check whether the job ended as **partial**.
- Look at the result per destination to see whether any destination had failures (for example, Elastic or S3 unavailable at the time).
- Run the deletion job again after the destination comes back, or do the cleanup manually on the destination.

### The data still shows up in Splunk or Sentinel {#os-dados-ainda-aparecem-no-splunk-ou-no-sentinel}

This is expected: Splunk and Sentinel do not offer automatic removal per organization.

1. In the deletion audit log, confirm that the destination appears marked as having no automatic removal.
2. Delete manually through the destination's own retention policy (Splunk or Sentinel).
3. Tell the compliance team that the cleanup of the external destination was done manually.

---

## Compliance checklist {#checklist-de-compliance}

- [ ] Deletion request documented (email, form, etc.).
- [ ] Backup made beforehand, if needed (with the infrastructure team).
- [ ] Deletion job finished (status completed or partial).
- [ ] Deletion audit log downloaded and kept.
- [ ] Result per destination checked.
- [ ] Destinations without automatic removal (Splunk, Sentinel, Kafka, OTLP) cleaned manually, if applicable.
- [ ] Customer notified of completion.
- [ ] Compliance team informed.

## Next steps {#próximos-passos}

- **Configure data retention?** See [Retention](./retention.md).
- **Manage routes and masking?** See [Routing](../outputs/routing.md).
- **Manage destinations?** See [Destinations](../outputs/destinations.md).
- **Manage organizations?** See [Organizations](../administration/organizations.md).
- **Query the audit trail?** See [History](../operations/history-audit.md).
