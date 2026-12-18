---
sidebar_position: 4
title: Deliver pure OCSF 1.8
description: How to point destinations at a consumer that expects pure OCSF without the CentralOps envelope, in two distinct topologies.
---

# Deliver pure OCSF 1.8

Some destinations expect **one OCSF event and nothing else**. This is the case for an OCSF-native SIEM, a table whose DDL was written from the OCSF schema, or a data lake that already receives everything normalized.

For these, the CentralOps canonical envelope gets in the way: it brings the `_centralops` namespace and the vendor's `raw` next to the normalized event.

## What changes in practice {#o-que-muda-na-prática}

Every CentralOps destination delivers, by default, the **canonical envelope**:

```json
{
  "_centralops": { "event_id": "...", "organization_id": 7, "integration_id": 42 },
  "normalized": { "class_uid": 4001, "time": 1786000000000, "...": "..." },
  "raw": { "campo_do_fornecedor": "..." }
}
```

With the **`ocsf`** format, what goes out is just the core:

```json
{ "class_uid": 4001, "time": 1786000000000, "...": "..." }
```

:::danger[Sending the envelope to something that expects OCSF fails both ways, and both are bad]
If the consumer is tolerant, it **silently discards** what it does not recognize. You see "delivered" on both sides and the data arrives mutilated, with nobody noticing.

If it is strict, **one extra field brings down the entire batch**. Delivery stops, and the error points at the consumer, not the origin, so the investigation starts in the wrong place.
:::

## Two consumer topologies {#duas-topologias-de-consumidor}

CentralOps supports **two different ways** of delivering OCSF, depending on how the consumer's table was modeled.

### Topology 1: One column per OCSF field {#topologia-1-uma-coluna-por-campo-ocsf}

The table has a column for each field of the normalized event.

**Configuration:**
- `payload`: `ocsf`
- `row_shape`: `flat` (default)

**Emitted row:**

```json
{"class_uid": 1006, "time": 1786000000000, "metadata": {...}, "device": {...}}
```

**Example DDL for ClickHouse:**

```sql
CREATE TABLE events_ocsf (
    class_uid UInt16,
    time UInt64,
    metadata String,
    device String,
    actor String,
    ...mais campos OCSF...
) ENGINE = MergeTree
ORDER BY (time, class_uid);
```

### Topology 2: One event column plus labels {#topologia-2-uma-coluna-de-evento-mais-rótulos}

The table has **one column that receives the whole event** plus label columns (e.g., `source_type`, `collector_id`).

**Configuration:**
- `payload`: `ocsf`
- `row_shape`: `wrapped`
- `event_key`: name of the column that receives the event (e.g., `event`)
- `row_fields`: column=value pairs for the labels (e.g., `source_type=sophos_central`)

**Emitted row:**

```json
{"event": {"class_uid": 1006, "time": 1786000000000, "...": "..."}, "source_type": "sophos_central"}
```

**Example DDL for ClickHouse:**

```sql
CREATE TABLE events_wrapped (
    event String,
    source_type String
) ENGINE = MergeTree
ORDER BY tuple();
```

:::tip[Why two topologies]
The first (flat) is the default for those who want to search by OCSF fields such as `class_uid` or `device.hostname`.

The second (wrapped) is common in SIEMs that keep the event serialized in a single column (String or JSON) and use the label column for detection scoping and dashboards. This is the case for nano SIEM.
:::

## Failure mode: silent delivery of empty rows {#modo-de-falha-entrega-silenciosa-de-linhas-vazias}

If you choose the wrong shape for the table, the result is particularly silent:

- The table expects `flat` (column per field).
- You configure `wrapped` (nested event + labels).
- The emitted keys are `event` and `source_type`.
- The table does not have those columns; it has `class_uid`, `time`, `metadata`, etc.
- With `skip_unknown_fields=1` (default), ClickHouse discards the unknown keys.
- HTTP responds **200**, `written_rows=1`.
- You see delivered, the consumer sees received, but the row is empty.

**The CentralOps connection test catches this error**: it compares the emitted columns with those of the real table and fails explicitly.

## Where to configure {#onde-configurar}

The **Payload** field exists in three destination types:

| Destination | How to configure |
|---------|-----------------|
| **HTTP (generic webhook)** | `Payload` field in the form. Affects the POST body (array or NDJSON). |
| **Splunk HEC** | `Payload` field in the form. Affects the content of the `event` field inside the HEC wrapper. |
| **ClickHouse** | `Payload` field in the form. Affects each row of the `INSERT ... FORMAT JSONEachRow`. |

There are two options:

- **`envelope`** (default): the canonical one, with `_centralops` and `raw`. This is what works for investigating and correlating inside the platform.
- **`ocsf`**: just the OCSF 1.8 event.

With `row_shape=wrapped`, the additional fields are:

- **`Row shape`**: choose `wrapped`.
- **`Event column`**: name of the column that receives the whole event (e.g., `event`).
- **`Label columns`**: literal `column=value` pairs (e.g., `source_type=sophos`, one per line).

Nothing else changes. Authentication, batching, retry and circuit breaker stay the same.

:::tip[There is no conversion along the way]
"Pure OCSF" is literally the block the pipeline already normalized and validated against the OCSF 1.8 manifest. There is no second transformation here, on purpose: it could diverge from the normalizer and produce two different OCSFs for the same event.

This also means the quality of what goes out depends on the vendor's mapping. If a field is not in the delivered OCSF, it is not in the mapping.
:::

## Example: ClickHouse with a flat table (column per field) {#exemplo-clickhouse-com-tabela-flat-coluna-por-campo}

You created a table modeled on the OCSF schema, with a column for each field.

| Field | Value |
|---|---|
| URL | `https://198.51.100.10:8443` |
| Database | `siem_database` |
| Table | `events_ocsf_native` |
| User | `ocsf_ingest` |
| **Payload** | **`ocsf`** |
| **Row shape** | **`flat`** |

Things that avoid a long investigation:

**CentralOps talks to ClickHouse through the HTTP interface** (port 8123 by default), not the native protocol (9000). If your destination's documentation only mentions the native port, look for the HTTP one: it is usually enabled on the same service. A destination that only publishes 9000 is not reachable by this sink.

**`Ignore unknown fields` stays on by default.** With `payload: ocsf` this becomes a useful safety net, because the table may not have a column for every OCSF field. But it also hides modeling errors: if you suspect you are losing a field, turn it off temporarily and see what the server rejects.

## Example: ClickHouse with a wrapped table (nested event + labels) {#exemplo-clickhouse-com-tabela-wrapped-evento-aninhado--rótulos}

Your table has a JSON column for the event and columns for labels.

| Field | Value |
|---|---|
| URL | `https://198.51.100.10:8443` |
| Database | `siem_database` |
| Table | `events_wrapped` |
| User | `ocsf_ingest` |
| **Payload** | **`ocsf`** |
| **Row shape** | **`wrapped`** |
| **Event column** | **`event`** |
| **Label columns** | **`source_type=sophos_central`** (one per line) |

With this configuration, the emitted row is:

```json
{"event": {"class_uid": 1006, ...}, "source_type": "sophos_central"}
```

The `event` and `source_type` columns must exist in the table. The connection test validates this.

## Example: HTTP with Bearer {#exemplo-http-com-bearer}

| Field | Value |
|---|---|
| URL | `https://198.51.100.1/api/ingest` |
| Method | `POST` |
| Authentication mode | `bearer` |
| Credential | the token (stored encrypted in the vault) |
| Batch format | `array` or `ndjson`, depending on what the destination accepts |
| **Payload** | **`ocsf`** |
| Headers | extra pairs the destination requires, for example a source identifier |

The **Headers** field is a pair editor. Use it when the destination asks for its own header in addition to authentication.

:::caution[The authentication mode is a list, and that is intentional]
Choose `bearer` or `basic` from the list. The field used to accept free text, and a misspelled value did not raise an error: CentralOps simply sent no authentication header at all, and the destination responded `401` without explaining why.
:::

## Example: Splunk HEC {#exemplo-splunk-hec}

| Field | Value |
|---|---|
| URL | `https://198.51.100.1:8088` |
| Sourcetype | a sourcetype that describes OCSF in your convention |
| Credential | the HEC token |
| **Payload** | **`ocsf`** |

The event identifier still goes in `fields`, outside the event. It is transport metadata, used for deduplication in the indexer, and does not contaminate the delivered OCSF.

## Checking that it worked {#conferindo-que-funcionou}

After saving, use **Test** on the destination's details page. It opens a real connection and reports what the other side responded.

To check the format, use the **Simulate** button (eye icon); it shows the exact row that will be emitted, without delivering it.

If the consumer accepts the batch but events appear empty or unclassified, the suspect is usually the vendor's mapping, not the destination. An event that did not go through normalization is delivered empty on purpose in `ocsf` mode, precisely so the wrong format is not sent silently.

## Compatibility {#compatibilidade}

The HTTP destination used to have a `body` field with the values `envelope` and `normalized`. It keeps working: `normalized` is equivalent to `ocsf`. Already-saved configuration needs no change, and the new field is what appears in the form.
