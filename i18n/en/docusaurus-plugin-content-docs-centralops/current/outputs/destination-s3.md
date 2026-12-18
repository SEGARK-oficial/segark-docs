---
sidebar_position: 6
title: "Destination: S3 / Object Store (data lake)"
description: Write normalized events to an S3 or compatible bucket (MinIO, Wasabi, Ceph, R2), by organization and date, with no duplicates, for audit and retention.
---

# Destination: S3 / Object Store (data lake)

The **S3 / Object Store** destination writes your normalized events to a storage bucket (AWS S3 or compatible, such as MinIO, Wasabi, Ceph and Cloudflare R2), forming a "cold lake" of data: cheap, long-retention storage, ideal for audit and on-demand querying. CentralOps organizes the files by organization and by date, and guarantees that resending the same batch does not create duplicates in the bucket.

Because it involves creating and managing destinations, this screen is available only to platform **administrators**. Operators and analysts can check delivery status, but configuration is done by the admin.

## When to use {#quando-usar}

Use the S3 destination when you need durable, low-cost storage for large volumes of events, without the urgency of real-time querying:

- **Long-term retention for compliance.** Keep all Wazuh alerts (or from any integration) for 1 year, 5 years or 7 years to satisfy LGPD or ISO audits or customer requirements, without inflating the cost of your main SIEM.
- **Data lake for the analytics/BI team.** Centralize all normalized events in a single bucket so the data team can run analytical queries (incident volume per month, trends by severity) with the lake tools they already use.
- **SIEM-independent backup.** Keep a historical archive outside the hot search platform, as a safety net in case a main destination (Sentinel, Splunk, Elastic) has to be rebuilt or reindexed.

## How the destination works {#como-o-destino-funciona}

| Aspect | Behavior |
|---------|---------------|
| **File format** | One line per event, in JSON text; by default files are compressed to take up less space. |
| **Organization in the bucket** | Files are separated by organization and by date (year/month/day), which makes it easy to locate and query a specific period. |
| **No duplicates on resend** | When the **same batch** of events is resent, CentralOps overwrites the existing file instead of creating a copy — resending is safe and does not inflate the bucket. |
| **Retention** | This destination is classified as long-retention storage, with automatic enforcement of the configured retention period. |

:::info[About duplicates on read]
If a batch is reprocessed **partially** (for example, when some events come back through the retry queue), CentralOps may write a new file instead of overwriting — so, in rare cases, the same event can appear in two files. Each event carries a unique identifier, and the lake's query tools can remove duplicates by that identifier at read time. This is expected and does not indicate an error.
:::

## Before you start {#antes-de-começar}

For CentralOps to be able to write to the bucket, three things must be ready. The first two items are cloud tasks that normally fall to the infrastructure or cloud team:

1. **A bucket already created and accessible.** We recommend keeping the bucket's versioning and lifecycle rules turned off — CentralOps already handles deduplication and retention, and these provider options can conflict with that control.
2. **Permission to access the bucket.** CentralOps needs permission to read, write, list and delete objects in the bucket. Whoever manages the cloud account must grant this permission to the platform — either through the cloud's own managed identity or through an access key. If you do not administer the cloud account, ask your cloud administrator to prepare the permission before continuing.
3. **The access credential available in CentralOps**, if access is by key (see the step by step below).

:::note[Authentication method]
The choice between using the cloud's managed identity (no explicit key) or an access key, and the corresponding permission, is defined by the infrastructure team at deploy time and when setting up the cloud account. If you need to change it, talk to the platform administrator or the cloud administrator.
:::

## Step 1: Create the destination {#passo-1-criar-o-destino}

1. In the side menu, open **Route → Destinations**.
2. Click the button to create a new destination.
3. Under destination type, choose the **S3 / Object Store** option.
4. Give the destination a clear name (for example, "Data Lake - Production") that helps identify it later on the routing and health screens.

## Step 2: Fill in the configuration {#passo-2-preencher-a-configuração}

Fill in the form fields. Names may vary slightly on screen; below is what each one means and where to get it:

| What to enter | Description |
|----------------|-----------|
| **Bucket name** | The destination bucket, already created by the cloud team. |
| **Region** | The bucket's region (for example, the AWS region where it was created). |
| **Prefix / root folder** | Base folder inside the bucket where files will be stored. Useful for separating environments (production, test). |
| **Endpoint** | Fill in only if you use compatible storage that is not AWS (MinIO, Wasabi, Ceph, R2). For AWS S3, leave it blank. The correct address comes from your cloud team. |
| **Compression** | Keep compression on (default) to save space, unless told otherwise. |

**Access credential:**

- **If access uses the cloud's managed identity:** check the corresponding option and do not fill in any key — the platform uses the permission already granted to the infrastructure itself.
- **If access uses a key:** enter the access key identifier and store the secret part of the credential in the platform's vault, using the store credential button. The secret part is encrypted and is never visible in plain text.

## Step 3: Test the connection {#passo-3-testar-a-conexão}

1. Still in the destination form, use the **test connection** button.
2. CentralOps tries to reach the bucket and confirms access. If everything is fine, you will see a confirmation that the bucket is accessible.
3. If the test fails, see the [Troubleshooting](#resolução-de-problemas) section below before saving.

When done, save the destination.

## Step 4: Send events to the destination {#passo-4-enviar-eventos-para-o-destino}

Creating the destination only registers it; it only receives events after you create a routing rule pointing to it.

1. In the side menu, open **Route → Routes**.
2. Create a new send rule.
3. In the rule, define:
   - **The condition** — which events go to this destination. Leave it without a condition to send everything, or filter (for example, only high-severity events).
   - **The destination** — select the S3 destination you just created.
4. Activate and save the rule.

## Step 5: Confirm the data is arriving {#passo-5-confirmar-que-os-dados-estão-chegando}

1. In the side menu, open **Overview → Pipeline health**.
2. Find your S3 destination in the list.
3. The status should appear as **Active** (green). If it appears inactive or with an error, the credential may not have been resolved — see [Troubleshooting](#resolução-de-problemas).

After that, files start appearing in the bucket, separated by organization and by date. Whoever queries the lake (the analytics or BI team) points the query tool at the configured folder.

## Data retention and removal {#retenção-e-remoção-de-dados}

The S3 destination offers two important controls for compliance, available on the destination's own screen, in **Route → Destinations**:

### Enforce retention (clean up old data) {#aplicar-a-retenção-limpeza-de-dados-antigos}

The destination automatically enforces the configured retention period: files older than the defined period are removed from the bucket. The date used to decide what to delete comes from the **event's own date** (reflected in the year/month/day organization), not from the date the file was written — this prevents a rewritten file from "getting younger" and escaping retention, which could open a compliance gap.

The **default retention period** is 1 year. The exact value and the scheduling of this cleanup are defined by the infrastructure team at deploy time. If you need to change the period (for example, to 7 years due to a regulatory requirement), talk to the platform administrator.

### Delete an organization's data (right to be forgotten — LGPD) {#apagar-os-dados-de-uma-organização-direito-ao-esquecimento--lgpd}

When you need to fulfill a deletion request under LGPD, the destination lets you **delete all of an organization's data** stored in the bucket. The action removes all of that organization's files (from all periods) and records what was deleted for audit purposes. Because it is an irreversible and sensitive operation, it is restricted to administrators and must be done deliberately, on the destination's screen.

## Troubleshooting {#resolução-de-problemas}

| Symptom | What to check |
|---------|-----------------|
| **"No S3 credential" / destination inactive** | The credential was not resolved. If access is through the cloud's managed identity, confirm the corresponding option is checked. If it is by key, confirm the secret part was stored in the vault. Then use the test connection button. |
| **"Access denied" / invalid key** | The credential or permission is incorrect. Confirm the key identifier and ask the cloud team to verify that read, write, list and delete permission on the bucket is granted. If you use non-AWS storage, confirm with the team that the address (endpoint) is correct. |
| **"Connection refused" / timed out** | The platform could not reach the storage. It is usually the network or a firewall blocking access — something the infrastructure team needs to check. CentralOps retries automatically when the problem is temporary. |
| **Files do not appear in the bucket** | Confirm in **Overview → Pipeline health** that the destination is **Active**. Also check in **Normalize → Quarantine** whether the events were held because of a normalization problem. Remember that files are organized by the event's date, so look in the corresponding date's folder. |
| **Duplicate events in the bucket** | Expected on partial resends (some events coming back through the retry queue). Duplicate removal is done at query time, by each event's unique identifier. Resending the same complete batch never duplicates. |

## Query data already written (search-in-place) {#consultar-dados-já-gravados-search-in-place}

Once events are in the S3 bucket, you can run structured searches directly on the stored files, without re-ingesting or loading everything again. Use the **Detect → Federated search** screen and select the S3/Lake source integration.

The dialect is **Structured JSON filters** — a simple key/value syntax that does not require SQL:

```json
{
  "filters": [
    { "field": "severity", "op": "gte", "value": 4 },
    { "field": "source", "op": "eq", "value": "sophos" }
  ],
  "limit": 1000
}
```

The queried data is isolated by organization — each org sees only its own events stored in the bucket. If the bucket is in a different region or has a custom endpoint, that configuration comes from when the destination was created.

For details and examples, see [Federated search — JSON filters](../operations/federated-search.md#filtros-json-lakes3).

## Next steps {#próximos-passos}

- **Confirm the data is arriving?** See [Pipeline health](../operations/pipeline-health.md).
- **Did any event get held?** See [Quarantine](../operations/quarantine.md).
- **Configure which events go to the lake?** See [Routing](./routing.md).
- **Add other destinations?** See the [destinations overview](./overview.md).
