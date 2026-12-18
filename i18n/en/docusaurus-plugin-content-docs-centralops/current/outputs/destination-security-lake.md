---
sidebar_position: 20
title: "Destination: Amazon Security Lake (OCSF Parquet)"
description: Write events as OCSF Parquet to a custom source in Amazon Security Lake, with deterministic partitioning and no duplicates, ready for Athena.
---

# Destination: Amazon Security Lake (OCSF Parquet)

The **Amazon Security Lake** destination writes your normalized events as OCSF Parquet files to your AWS data lake. Use it for durable, OCSF-native storage, analysis over historical data, and long-term retention compliance, with no duplicates and a deterministic layout.

This screen only appears to platform administrators.

## When to use it {#quando-usar}

- **Native OCSF data lake on AWS.** Your customer's Security Lake is already provisioned; you want to send already-normalized events in Parquet, ready for queries with Athena, QuickSight, or Glue.
- **Long-term retention in Parquet.** You need to keep events for years (audit, compliance) in an open, efficient query format (compressed Parquet).
- **Guaranteed idempotency and deduplication.** The same key (batch) overwrites the existing data: no duplication, no messy gallery of S3 versions.
- **Strict OCSF schema compliance.** Some customers require security events to be stored in a formal OCSF format, already mapped by Security Lake custom sources.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

**Critical prerequisite:** the custom source must be registered in AWS Security Lake. The custom source defines:

- The expected OCSF schema.
- The partitions (`region`, `accountId`, `eventDay`).
- The S3 bucket and the write permissions.

The cloud/AWS team provisions this. Ask them to register a custom source for CentralOps if one does not exist yet.

Have at hand:

- **Custom source name**: as it appears in Security Lake (e.g., `centralops`).
- **Security Lake bucket**: the S3 bucket where the data goes (e.g., `aws-security-data-lake-us-east-1-123456789012`).
- **AWS Account ID**: used to partition the data.
- **AWS Region**: where the bucket resides (e.g., `us-east-1`).
- **Access credential:**
  - **Host IAM Role**: simplest; the infrastructure already grants permission to the platform.
  - **AWS Access Key ID + Secret Access Key**: an alternative if an IAM role is not available.

> An IAM role is recommended. If it is not available, ask the AWS admin to generate a key pair with `s3:PutObject` and `s3:GetObject` permission on the bucket.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Route → Destinations**.
2. Use the option to create a new destination.
3. Choose the **Amazon Security Lake (OCSF Parquet)** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A name that helps identify it (e.g., "Security Lake Prod"). |
| **Bucket** | The Security Lake S3 bucket (e.g., `aws-security-data-lake-us-east-1-123456789012`). |
| **Account ID** | The AWS Account ID (12 digits, e.g., `123456789012`). |
| **Region** | The bucket's region (e.g., `us-east-1`). |
| **Custom Source** | Name of the custom source registered in Security Lake (e.g., `centralops`). |
| **Compression** | `zstd` (default) or `snappy`. Zstd is more efficient. |
| **Use IAM Role** | On = uses the host's role; off = uses Access Key. |
| **Access Key ID** | If you do not use an IAM Role, enter the access key ID. |
| **Secret Access Key** | If you do not use an IAM Role, store the secret in the vault (encrypted). |

### Authentication {#autenticação}

**With an IAM Role (recommended):**
- Check "Use IAM Role".
- Leave the Access Key fields blank.
- The platform uses the permission already granted by the infrastructure.

**With Access Keys:**
- Uncheck "Use IAM Role".
- Enter the Access Key ID.
- Store the Secret Access Key in the vault.

### Test and save {#testar-e-salvar}

Before saving, use the **Test connection** button. CentralOps checks:

- whether it can reach the bucket (HEAD request);
- whether the credentials are valid.

If the test passes, save. The destination becomes **active** (green badge).

## How events are delivered {#como-os-eventos-são-entregues}

- **Conversion to OCSF Parquet.** Each batch of events is converted into a Parquet file with compression (zstd or snappy).
- **Deterministic partitioning.** Files are written to:
  ```
  ext/{source}/region={region}/accountId={account_id}/eventDay={YYYYMMDD}/{hash}.parquet
  ```
  - `{source}` = custom source name.
  - `{region}` = configured region.
  - `{account_id}` = configured account ID.
  - `{YYYYMMDD}` = date of the first event in the batch (OCSF time).
  - `{hash}` = deterministic SHA1 of the batch's event IDs.

- **Idempotency.** A resent batch overwrites the previous file, with no duplicates.
- **Automatic retry.** Transient failures (timeouts, throttling) trigger an automatic resend.
- **Protection against an unstable destination.** If the bucket stays persistently inaccessible, CentralOps pauses and resumes automatically.

## Monitor the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route → Destinations** and select your Security Lake destination.

The health badge shows:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally. |
| Yellow | Events arriving, but there are items in the retry queue. |
| Red | Sending paused or bucket inaccessible. |
| Gray | Destination disabled. |

In the destination view you monitor:

- **Events per second**: delivery rate in the last hour.
- **Average latency**: write time to S3.
- **Items in the retry queue (24h)**: refused events.

To see what was not delivered, open the **retry queue**. Each item shows the reason (e.g., "no AWS credential", "access denied") and the content.

## Troubleshoot common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **"No AWS credential"** | If you use an IAM Role: confirm that "Use IAM Role" is checked. If you use Access Keys: confirm that the secret was stored in the vault. |
| **"Access denied" / "403 Forbidden"** | The credential or permission is incorrect. If IAM Role: ask the AWS admin to confirm the role. If Access Key: confirm it has `s3:PutObject` and `s3:GetObject` on the bucket. |
| **"Bucket not found"** | Is the bucket name correct? Is the region correct? Test with `aws s3 ls s3://seu-bucket --region sua-region`. |
| **"Invalid custom source"** | The custom source must be registered in Security Lake. Confirm the name in **Security Lake → Custom sources** in the AWS console. |
| **"Parquet schema does not match"** | The events have fields that do not match the custom source's schema. Check the schema registered in Security Lake and verify which fields are being sent. If you need to adjust, talk to the platform administrator. |
| **pyarrow/aioboto3 not installed** | The backend environment needs these libraries. Ask the administrator to install `pip install -r requirements-sinks.txt`. |

## Query the data in Security Lake {#consultar-os-dados-no-security-lake}

Once the data arrives, you can query it:

1. In the AWS console, open **Athena**.
2. Connect to the Security Lake table or `glue_table` for your custom source.
3. Use SQL to query: e.g., `SELECT * FROM your_table WHERE eventDay='20240621'`.
4. Export to QuickSight, pandas, or any tool that reads Parquet.

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route → Destinations**, select Security Lake, and look at the events-per-second metrics.
- **Investigate refused events:** open the retry queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
