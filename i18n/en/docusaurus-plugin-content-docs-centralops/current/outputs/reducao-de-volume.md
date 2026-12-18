---
sidebar_position: 15
title: Volume reduction
description: The six levers that reduce the delivered volume — what each one cuts, where it is configured, whether it respects detection protection and where the savings show up.
---

# Volume reduction

Every delivered event carries, besides the normalized event (OCSF), a copy of the vendor's original payload. This is great for forensics and expensive in the SIEM. The platform has **six levers** to reduce this volume, and they act at different points along the path — which changes the effect of each one quite a lot.

This page presents them **in the order in which they act**. None of them cuts by default: out of the box, everything passes.

## The six levers, in order {#as-seis-alavancas-em-ordem}

| # | Lever | Where it is configured | What it cuts | Respects **Protect detection**? | Label on the card |
|---|---|---|---|---|---|
| 1 | **Raw pruning** | The mapping's JSON definition | Pieces of the vendor's payload, at **all** destinations | Not applicable (it is not a route config) | **pruning** |
| 2 | **Suppression** | Route rule | Repeats of the same signature within a window | Yes | **suppression** |
| 3 | **Drop** | Route rule (action) | The whole event, at all of the rule's destinations | No — it is your explicit decision | **drop by route** |
| 4 | **Sampling %** | Route rule | A fraction of that rule's events | Yes | **sampling** |
| 5 | **Drop the raw event** | Route rule | The raw block, **only in that rule's delivery** | Yes | **raw drop** |
| 6 | **Aggregation** | The destination's delivery policy | Repeated events, collapsed into one | By configuration (see below) | **aggregation** |

The savings from each one appear broken down by cause on the **Volume & cost reduction** card, in **Route → Data flow**. See [Data flow](../operations/fluxo-de-dados.md).

:::note[There is a lever BEFORE these six]
The six act on events the platform has **already collected** — they reduce what is **delivered**. If the problem is that collection cannot keep up with the source's volume, none of them helps: the event was already queried, transferred and normalized before being discarded.

For that case there is the **[collection filter](../pipelines/collection-filters.md)**, which restricts the query made to the vendor itself. It saves **transport**, not delivery — and, unlike these six, what it cuts **never enters the platform**.
:::

---

## 1. Raw pruning (in the mapping) {#1-poda-do-bruto-no-mapeamento}

**What it cuts:** parts of the vendor's original payload — the raw copy that travels along with the normalized event. The available operations are:

| Operation | Effect |
|---|---|
| `drop` | Removes the entire field. Use it on what became junk after extraction. |
| `keep_only` | Keeps only the children you list and removes the rest — including those the vendor invents in the future. |
| `drop_nulls` | Removes all null-valued fields, at any depth. |
| `max_bytes` | Shortens a long text. |
| `max_items` | Keeps only the first items of a list. |

**Where it is configured:** in the mapping's JSON definition, in the raw reduction block. It **does not appear in the visual editor** — whoever administers the platform edits the JSON. See [DSL specification](../normalization/dsl-spec.md).

**Scope:** it applies to **all destinations**, because it is knowledge about the vendor ("this field is a duplicate of what we already extracted"), not a decision about a destination.

**Fidelity:** pruning runs **after** the mapping rules have already read the full payload. Normalization never loses information because of it.

**Detection protection:** not applicable — pruning does not discard events, it only shrinks the raw copy, and it is not configured per route.

:::note[Pruning happens even with accounting turned off]
If the mapping declares pruning, it is applied. The corresponding environment key only controls whether the savings are **accounted for** on the card — not whether the cut happens. If a field disappeared from the raw payload and you do not know why, the mapping is the first place to check.
:::

---

## 2. Suppression by signature {#2-supressão-por-assinatura}

**What it cuts:** repeats. The rule builds a **signature** for each event and delivers only the first N of each signature per time window; the excess is saved.

**Where it is configured:** on the rule, in **Route → Routes**, **Volume reduction** section:

| Field | What it does |
|---|---|
| **Suppression key** | Which characteristics make up the signature. |
| **Allowed per window** | How many events of each signature pass. **0 = off** (this is the default). |
| **Window (s)** | How often the count resets. Default: 30 seconds. |

**The key only accepts the ten routing characteristics** (vendor, platform, organization, severity, stream, event type, integration, customer, geography and matched-detection). A log field — `src_ip`, `user`, `dst_ip` — is **rejected with an error** when saving. Characteristics that are unique per event, such as the event identifier and the collection time, are also rejected: a signature that is unique per event would never suppress anything.

**Detection protection:** yes. A protected rule never suppresses, even if the fields are filled in.

**Guarantee:** the **first occurrence of each signature always passes**. You never lose the first sign of something new.

:::warning[Suppression is invisible in the rule's counters]
It runs **before** routing. This is why a suppressed event does not enter **Matched**, **Sent** or **Dropped** — it never got there. And there is no suppression counter on any screen: what exists is the **Suppressed** outcome, per event, in [Live capture](../operations/live-capture.md), and — for those who collect OpenTelemetry/Prometheus metrics — the `collector_suppressed_total` counter, outside the product. In bytes, the avoided volume appears aggregated on the reduction card.

For the same reason, **rule simulation** ("dry-run") does not help here: it only tests whether the condition matches. It does **not** simulate suppression, sampling or raw drop.
:::

A key that is too coarse (just `vendor`, for example) throws all of the integration's traffic into a single bucket and saves almost everything, including what you needed to see. If **none** of the key's characteristics exists in the event, the platform does not suppress — but the warning stays only in the server log, with nothing on screen. Confirm the effect in Live capture before increasing the window.

---

## 3. Drop (rule action) {#3-descartar-ação-da-regra}

**What it cuts:** the whole event. Evaluation ends there and it goes to no destination.

**Where it is configured:** on the rule, in **Route → Routes**, choosing the **Drop** action instead of **Send**.

**Detection protection:** no. Dropping is an explicit, conscious decision of yours, expressed in the rule itself — the protection exists to stop *statistical* levers from eating events without anyone having asked for it, not to veto a deliberate drop.

**There is no environment key that turns off dropping.** It is route configuration, always active. What controls the cut is the rule's condition — so keep the condition narrow and watch the **Dropped** counter.

---

## 4. Sampling % {#4-amostragem-}

**What it cuts:** a fraction of the events that match the rule. `100` (the default) delivers everything; `10` delivers one in every ten.

**Where it is configured:** the rule's **Sampling %** field.

**Detection protection:** yes. While protection is on, the field is disabled and the rule is never sampled.

**Stability:** the choice is deterministic per event — the same event always takes the same path, including on retry. There is no draw on each pass.

What comes out sampled is **labeled**: see [Labels that accompany delivery](#rótulos-que-acompanham-a-entrega).

---

## 5. Drop the raw event {#5-descartar-o-evento-bruto}

**What it cuts:** the envelope's raw block — the vendor's original payload — **only in that rule's delivery**. The normalized event (OCSF) is preserved whole.

**Where it is configured:** the rule's **Drop the raw event** checkbox.

**Detection protection:** yes, and this is the point that confuses people the most: on a **protected** rule, checking the box **does absolutely nothing**. If you checked it and the volume did not drop, check the protection before looking for a defect elsewhere.

**Scope:** it is the per-destination decision that the mapping cannot make. The same event goes **intact** to the data lake through one rule and **lean** to the SIEM through another. It is usually the biggest single saving, because the raw block is normally most of the envelope.

---

## 6. Aggregation (rollup per destination) {#6-agregação-rollup-por-destino}

**What it cuts:** repeated events, collapsed into a single event that carries the group's count.

**Where it is configured:** in the **destination's delivery policy**, not on the route — the grouping is declared in the delivery JSON by the platform administrator. An empty grouping (the default) means off.

**It is the only lever that is off by default** on the platform side as well: besides the destination's configuration, it requires the corresponding environment key to be turned on.

**Detection protection:** by configuration, not by automatic blocking. Since aggregation is turned on **at the destination**, the safeguard is not to point the route that feeds detection at an aggregating destination — the full copy goes to the data lake through a separate route.

**Safety lock:** if the variety of groups explodes, the batch passes **intact** instead of aggregating. The lever degrades to "did not aggregate", never to "took the worker down".

---

## Labels that accompany delivery {#rótulos-que-acompanham-a-entrega}

When the platform cuts something, it **says so on the delivered event**. This is the difference between the analyst concluding "the vendor did not send this field" and "we cut it here, on purpose".

| Label | When it appears | How the analyst should read it |
|---|---|---|
| `_centralops.raw_dropped: true` | Delivery of a rule with **Drop the raw event** turned on. | **We** removed the raw payload in this delivery. It is not an absence from the vendor — the raw exists and arrived intact on the other routes. |
| `_centralops.sample_rate` | Delivery of a sampled rule. Fraction delivered, from 0 to 1. | This event represents a sample. **Rescale downstream counts** by this factor before drawing volume conclusions. |
| `_centralops.suppress_count` | Event **released** by a rule with suppression on. | The **position** of this event within its signature's window (from 1 up to *Allowed per window*). It does **not** say how many repeats were suppressed after it — with the value 1, the most common, the label is always `1`, whether the window swallowed ten events or ten thousand. To size what was suppressed, use the **Suppressed** outcome in Live capture. |
| `_aggregate` | Event resulting from an aggregation, with the count and the group's fields. | This row is not an event, it is a summary of several. |

---

## Tiering: the same event, two destinations {#tiering-o-mesmo-evento-dois-destinos}

The real gain does not come from choosing **one** lever, but from treating each destination according to what it costs and what it is for:

- **Data lake / cheap storage — receives intact.** Forensics needs the raw payload. Leave **Drop the raw event** off and do not sample this route.
- **Volume-billed SIEM — receives lean.** Turn on **Drop the raw event**, consider sampling for low-value telemetry and suppress repetitive noise.

**The decision is per route.** The same event leaves complete for one destination and pruned for the other, in the same pass — the copy delivered to each route is independent. You do not have to choose between forensics and a low bill.

A common design, with three rules:

1. Severity ≥ 7 → **SIEM**, raw dropped (non-exclusive).
2. Event type in the known-noise list → **Drop**.
3. Catch-all → **data lake**, intact (exclusive).

See [Routing by rule](./routing.md) to build the rules and [Data flow](../operations/fluxo-de-dados.md) to check the result.

---

:::danger[Turning off detection protection is a risky decision]
**Protect detection starts on in every rule** — including old rules, created before the option existed, which are treated as protected. While it is on, the rule is never sampled, suppressed or has its raw dropped.

By turning it off, you authorize events **from that** rule to stop being delivered for savings reasons — including events that would feed a detection. The platform asks for explicit confirmation, and rightly so: a detection that does not fire leaves no trace, and the hole only shows up in the next incident.

Turn it off only on routes where reducing volume is demonstrably safe (low-value telemetry), never on the route that feeds the detection SIEM.
:::

## Next steps {#próximos-passos}

- **Want to see how much is being cut?** [Data flow](../operations/fluxo-de-dados.md).
- **Want to check the effect event by event?** [Live capture](../operations/live-capture.md).
- **Want to build the rules?** [Routing by rule](./routing.md).
- **Want to prune the vendor's payload?** [DSL specification](../normalization/dsl-spec.md).
