---
sidebar_position: 10
title: Live capture
description: "Record a sample of real traffic for a limited time and see, event by event, how it arrived, what it became and where it ended up: delivered, dropped or held."
---

# Live capture

Live capture records, for a set time, a sample of the traffic passing through the pipeline — and shows, for each event, **how it arrived**, **what it was transformed into** and **where it ended up**. It is the tool for answering "why didn't this event reach my SIEM?".

Unlike the metric screens, which show aggregate numbers, here you see the event itself.

## When to use {#quando-usar}

- An event did not show up at the destination and you need to find out where it stopped.
- You just created or changed a mapping rule and want to check the result with real traffic.
- You are integrating a new vendor and want to see the exact format of what it sends.
- You need to send a real example to the vendor's support or attach it to a ticket.

## How to start {#como-iniciar}

Go to **Settings → Live capture**.

1. Choose the organization (global administrators must name it).
2. Optionally, filter by vendor to record only its traffic.
3. Set the duration. The session **expires on its own** — it does not keep recording forgotten.
4. Start. Events appear as traffic passes.

:::note[The window must reach a collection]
Events only appear when there is a collection within the window. If the vendor is polled every 5 minutes, a 1-minute capture can end empty without anything being wrong. The screen distinguishes "session active and nothing happened" from "there was traffic" so you do not confuse the two cases.
:::

## What the screen shows {#o-que-a-tela-mostra}

Each row is an event, with its **outcome** — what actually happened to it:

| Outcome | Meaning |
|---|---|
| **Delivered** | It went out to the destination. One row per destination. |
| **Delivery failed** | It reached the send stage but the destination refused it, was down or the circuit breaker was open. |
| **Dropped** | A routing rule with a **Drop** action deleted the event. The row shows **which** rule. |
| **No route** | No rule matched and there was no default destination — it went to the retry queue. |
| **Sampled out** | The rule's sampling saved this event. |
| **Suppressed** | The rule's per-signature rate limit saved this event. |
| **In quarantine** | It was held during normalization (missing mapping, missing required field, invalid OCSF). |
| **Blocked by residency** | The event/destination pair was excluded due to a data residency conflict. |
| **Loop blocked** | Event from a Wazuh source that would return to its own manager. |

That is the screen's core value: before it, everything that was collected but **not** delivered was invisible, and "I captured nothing" was indistinguishable from "it died along the way".

## See the transformation (the event's trajectory) {#ver-a-transformação-a-trajetória-do-evento}

Click **Inspect** on a row. Besides that record's payload, the panel
builds the **trajectory**: the records of all stages of the SAME event, in
pipeline order.

| Stage | What the payload is |
|---|---|
| **Collected** | The vendor's raw data, before any normalization. |
| **Routed** | The envelope after normalization, before per-destination transformations. |
| **Delivered** | What actually went out, per destination — after PII redaction, raw-data drop and aggregation. |

This exists because the same event appears with **three different normalizations**
in the list, and before nothing distinguished them. Comparing a "quarantined" record with
a "delivered" one was comparing incomparable things.

### What the screen admits (and why) {#o-que-a-tela-admite-e-por-quê}

:::warning[Not bit for bit]
"Collected" is the object **after parsing**, not the bytes on the wire. For the
sources we fetch through an API, the payload is deserialized in the collector: spacing, key
order and the vendor's escapes cease to exist before any point of the
pipeline. Two collectors still preprocess the payload (the Wazuh one unwraps the
index result; the CloudWatch one injects fields). The only path where the exact
bytes exist is push ingestion.
:::

:::warning[The "collected" record may no longer be there]
It is the **oldest** record in the trajectory and, therefore, the first to leave
when the retention ring fills up. The screen says so explicitly instead of
showing an empty panel — an empty panel would be read as "the vendor sent
nothing".
:::

:::warning[Pre-delivery records did not go through PII redaction]
Redaction is configured **per route**, and it also reaches the raw block. A
dropped, sampled-out or suppressed event appears here **in the clear** —
including what the destination would have received redacted. These records carry the
"Unredacted PII" tag.
:::

:::warning[With aggregation, the individual event does not exist at the destination]
When a destination has aggregation on, the batch is collapsed into synthetic
metrics before going out. The original event is not delivered individually, and
no capture feature recovers it. The record is marked as aggregated.
:::

### How it went out on the wire {#como-saiu-no-fio}

When the session is started with the wire option, the delivery record carries the
payload formatted for that destination — with a **fidelity level**, because
"what the formatter produces" is not the delivered byte for every destination:

| Level | Meaning |
|---|---|
| **Exact** | It is the per-event payload. The note says what the batch packaging around it is. |
| **Non-deterministic** | Syslog: timestamp, hostname and PID are recomputed on every send — the displayed line will never be identical to the delivered one. |
| **Partial** | A meaningful piece is missing (the `_bulk` action line, which defines idempotency; the OTLP request envelope). |
| **No per-event representation** | The destination writes the **entire batch** compressed or columnar (S3, Security Lake). There is no per-event wire, so there is **no preview** — showing a fragment would invite the wrong comparison. |

## Export what was captured {#exportar-o-que-foi-capturado}

The **Export CSV** and **NDJSON** buttons download the entire session.

- **CSV** — opens straight in Excel. One row per event, with columns for outcome,
  route, destination, **stage**, **event identifier** and **wire fidelity
  level**. The original columns keep their order: spreadsheets and scripts that already
  consume the file keep working.
- **NDJSON** — one JSON line per event, with the full trajectory: stage,
  payload type, whether it went through redaction, the destination's configuration version
  at the time of delivery and the wire block when it exists.

Use the event identifier to join the rows from the various stages of the same
event in the exported file.

Personal data is **masked** in the file, including OCSF fields by
path (command line, device name, addresses). The mask preserves
**structure**: a user identifier becomes `[PII]` but still exists,
so correlation is not lost. Exporting **without** the mask requires platform permission — viewing on screen and extracting a file are different things.

:::info[The capture may be sampled]
A session can be started capturing a fraction of the traffic. When that
happens, **the absence of an event does not prove it did not pass**. The screen
flags the effective rate.
:::

## Limits and privacy {#limites-e-privacidade}

- The session expires on its own and there is a cap on simultaneous sessions per organization.
- Captured traffic is kept in temporary storage with automatic expiry — the capture is not an event repository.
- Secrets (tokens, passwords, API keys) are removed before being written, even when they appear in the middle of a text.
- The capture shows real customer traffic: treat the screen and exported files with the same care as production data.

## Next steps {#próximos-passos}

- [New fields (drift)](../pipelines/drift.md) — discover what the vendor sends that you do not use yet.
- [Routing](../outputs/routing.md) — the rules that decide each event's outcome.
- [Quarantine](./quarantine.md) — reprocess what was held.
