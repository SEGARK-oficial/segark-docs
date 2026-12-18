---
sidebar_position: 11
title: "Destination: ClickHouse"
description: Send normalized events to ClickHouse from the Destinations screen, in batches with automatic retry, for columnar analysis, dashboards, and BI via SQL.
---

# Destination: ClickHouse

The **ClickHouse** destination delivers the events already normalized by CentralOps directly to your ClickHouse, a columnar database optimized for high-volume, low-latency analysis. You create and manage everything through the interface, on the Destinations screen.

This screen only appears for platform administrators.

## When to use {#quando-usar}

- **Store a large volume of events for real-time analysis.** ClickHouse is optimized for ingesting and quickly querying billions of records; ideal for SIEM and observability with long retention.
- **Feed dashboards and analytical investigation.** Events leave CentralOps already normalized and ready for you to build aggregations, time series, and correlations in ClickHouse.
- **Integrate with BI and analysis tools.** The data in ClickHouse can be consumed by Grafana, Metabase, or any BI tool that speaks SQL, without needing to replicate it elsewhere.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

To create the destination, have the following at hand:

- **ClickHouse address**: the URL of your instance, including the HTTPS port (for example, `https://clickhouse.exemplo.com:8443`). Whoever administers ClickHouse provides this address.
- **User**: usually `default` or a dedicated user created in ClickHouse.
- **User password**: CentralOps stores this password encrypted; it never appears on screen after being saved.
- **Database and table**: the default database is `default` and the default table is `centralops_events`. The table must have columns that match the fields of the normalized events (or leave "Ignore unknown fields" on for flexibility).

> The table in ClickHouse is created by the team that administers that environment, or you create it beforehand via SQL. In CentralOps you only specify which database and table to use.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Collect -> Integrations** to confirm that your sources are already collecting, then go to **Route -> Destinations**.
2. Use the option to create a new destination.
3. Choose the **ClickHouse** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A name that helps identify this destination (e.g., "ClickHouse Analytics"). |
| **URL** | The full address of the ClickHouse instance, with `https://` and the port (e.g., `https://clickhouse.exemplo.com:8443`). |
| **Database** | The database in ClickHouse (default: `default`). |
| **Table** | The table name (default: `centralops_events`). Enter ONLY the table name; if you need to specify the database, use the Database field, do not qualify the name here. |
| **User** | The ClickHouse user (default: `default`). |
| **Password** | The user's password. It is encrypted after saving. |
| **Payload** | What to send per event: `envelope` (the CentralOps canonical, with `_centralops` and `raw`) or `ocsf` (only the OCSF 1.8 event, for a native OCSF consumer). Default: `envelope`. |
| **Row shape** | `flat` (default): the event's keys are table columns. `wrapped`: the whole event goes into ONE column, defined by the "Event column" field, plus label columns. |
| **Event column** | Only with the `wrapped` shape: name of the column that receives the whole event (e.g., `event`). |
| **Label columns** | Only with the `wrapped` shape: `column=value` pairs separated by lines, for fixed columns alongside the event (e.g., `source_type=meu_feed`). No templating, literal values only. |
| **Ignore unknown fields** | Recommended on; CentralOps does not fail if the table has columns that do not exist in the events (default values are ignored in the INSERT). |
| **async_insert** | Off by default. When on, it uses ClickHouse's asynchronous INSERT mode (it still waits for persistence). |
| **Verify TLS** | Keep it on to ensure a secure connection. |
| **CA bundle** | Path to a custom certificate (optional). Normally defined by the infrastructure team at deploy time. |

### About TLS verification and own certificates {#sobre-a-verificação-tls-e-certificados-próprios}

Keep **Verify TLS** on whenever possible; it ensures that CentralOps is really talking to your ClickHouse.

If your ClickHouse uses its own certificate (self-signed or from an internal authority), trust in that certificate is defined by the infrastructure team at deploy time. If the secure connection fails because of the certificate, talk to the platform administrator so they can register the correct certificate. You do not need to deal with certificate files through the interface.

### Save the destination {#salvar-o-destino}

Click **Save** to create the destination. It is already **active** (green badge) and starts receiving the events routed to it.

### Test the connection {#testar-a-conexão}

After creating the destination, open the details page and use the **Test** button (play icon) in the header. CentralOps checks:

- connectivity to the ClickHouse instance;
- credential (user and password);
- existence of the database and table;
- compatibility between the emitted columns and the table's (detects the silent error of incompatible shape + payload).

If the test passes, the connection is OK. If it fails, the detailed report helps identify the problem: lack of permission, table not found, or schema mismatch.

> The connection test validates the configuration without sending real data; use it before activating routing to this destination in production.

### Simulate the row shape {#simular-a-forma-da-linha}

Use the **Simulate** button (eye icon) to preview exactly which JSON row will be sent to ClickHouse, with your current `payload` and `row_shape` configuration. This helps confirm that the format matches the table before activating routing.

The simulation shows the shape without sending data; it is only a preview for verification.

## How events are delivered {#como-os-eventos-são-entregues}

You do not need to configure anything about the internal workings; it already comes tuned for efficient delivery to ClickHouse. It is worth only understanding the behavior:

- **Batch delivery.** Events are grouped and sent in blocks, which is more efficient than sending one by one. Each row of the INSERT is an event in JSON format.
- **Automatic retry.** If ClickHouse refuses or becomes unavailable for a moment, CentralOps retries on its own, waiting a bit longer between each attempt.
- **Protection against an unstable destination.** If ClickHouse starts failing persistently, CentralOps pauses sending for a short period and automatically tries again.
- **At-least-once delivery.** In a crash at the wrong moment, an event may arrive duplicated. Each event carries a unique identifier (`event_id`), so you can dedup in ClickHouse using that field.

The fine-grained parameters of this behavior (batch size, number of retries, limits of the protection against an unstable destination) are defined by the infrastructure team at deploy time. If you need to adjust them, talk to the platform administrator.

## Monitor the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route -> Destinations** and select the ClickHouse destination.

The health badge shows the current situation:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally, with no items in the resend queue. |
| Yellow | Events arriving, but there are items stuck in the resend queue. |
| Red | Sending paused by the protection against an unstable destination, or ClickHouse unavailable. |
| Gray | Destination disabled. |

In the destination view you follow real-time metrics:

- **Events per second**: delivery pace over the last hour.
- **Volume**: how much data is going out over the last hour.
- **Average latency**: how long ClickHouse takes to respond.
- **Items in the resend queue (24h)**: how many events were refused in the last day.

To see the events that could not be delivered, open the **resend queue** in the destination view. Each item shows the event identifier, the reason for refusal reported by ClickHouse, the time, and the exact content that was rejected, useful for understanding and fixing the cause.

For a broader view of how data travels through the platform to the destinations, use **Route -> Data flow** and **Overview -> Pipeline health**.

## Fix common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **Cannot connect to ClickHouse, "You must use port 8123 for HTTP"** | Did you use port 9000? That is ClickHouse's native TCP protocol, only for native clients. This destination speaks HTTP. Use 8123 (or 8443 with TLS). |
| **Cannot connect to ClickHouse** | Is the URL complete, with `https://` and the right port? Is ClickHouse up? If there is a firewall between the networks, the infrastructure team needs to open access to the port. |
| **Test fails with "database/table not found"** | Did you type the qualified name (`database.table`) in the Table field? Separate them: `database` in the Database field, `table` in the Table field. ClickHouse quotes identifiers with backticks separately, so a dot in the name becomes a LITERAL part of the identifier. |
| **User/password refused (401 or 403 error)** | Does the user exist in ClickHouse? Was the password typed correctly? Does the user have INSERT permission on the table? Check in ClickHouse and update the destination. |
| **Test fails with "no key matches" or "EMPTY rows"** | The shape (`flat` or `wrapped`) does not match the table. If the table has an event column plus label columns, use the `wrapped` shape. If it has one column per OCSF field, use `flat`. Use the Simulate button (eye icon) to see which row will be emitted. |
| **Events refused for a missing column** | Does the table have all the columns that the normalized events use, or is "Ignore unknown fields" on? If there are new fields you want to keep, add the columns to the table in ClickHouse. |
| **Sending paused / "too many requests"** | ClickHouse may be overloaded. The protection against an unstable destination tries again on its own after a short interval; if it persists, contact the ClickHouse team to review load or limits. |
| **Secure certificate (TLS) failure** | Happens when ClickHouse uses its own certificate that the platform does not yet recognize. That trust is configured at deploy time; talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route -> Destinations**, select ClickHouse, and see the events-per-second metrics.
- **Investigate refused events:** open the resend queue in the destination view.
- **Add other destinations:** see the [destinations overview](./destinations.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
