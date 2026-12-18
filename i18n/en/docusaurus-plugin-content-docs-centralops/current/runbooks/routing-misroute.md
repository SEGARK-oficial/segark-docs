---
sidebar_position: 7
title: "Event went to the wrong destination (or none)"
description: "When an event lands in the default destination, goes to the wrong destination, is dropped by accident, or vanishes — how to diagnose and fix it from the Routing screen."
---

# Event went to the wrong destination (or none)

Routing decides, rule by rule, which destinations each event goes to — or whether it is discarded. When an event reaches the **default safety destination** instead of the destination you expected, ends up in the wrong place, is dropped by accident, or simply vanishes, the cause is almost always in a **routing rule**: the rule is inactive, the condition does not match the event, or the priority order is getting in the way.

This page is a symptom-based diagnostic guide. To understand how routing works as a whole (priority, exclusive rules, discard, gradual percentage), first see **[Rule-based routing](../outputs/routing.md)**.

:::info[Administrator-only screens]
The **Routes**, **Destinations**, and **Data flow** screens are in the **Route** group of the menu and only appear to platform administrators. If you do not see them, ask an administrator to carry out the steps below.
:::

## When to use {#quando-usar}

- **Alert disappeared from the expensive SIEM.** You expect critical Sophos events to reach Sentinel, but the on-call team cannot find them there — they are falling into the default safety destination and nobody sees them in the right tool.
- **Data lake cost spiked.** A rule that should discard noisy network flows stopped matching, or a new rule sends too many events to a destination that charges by volume.
- **I created a rule and it never fires.** You built a rule for a specific case, but the "Matched" counter stays at zero, or the screen marks the rule as **unreachable**.
- **Events reach more destinations than expected.** The same event appears duplicated in several destinations because more than one rule is catching it.
- **Volume dropped and no counter explains it.** Events vanish without showing up in "Discarded" and no discard rule matches them.

## Before you start: what each situation means {#antes-de-começar-o-que-significa-cada-situação}

| Situation | What is happening in practice |
|----------|-----------------------------------|
| Event falls into the **default safety destination** | The event was processed and not lost, but it did not pass through any specific rule. It did not receive the enrichment, the masking, or the destination you configured — which can cause missed alerts or incomplete data in the destination SIEM. |
| Event goes to the **wrong destination** | A rule is matching the event when it should not, or the priority order made another rule "catch" the event first. |
| Event was **discarded** | A rule with the **Discard** action matched the event and deleted it. It may be intentional (noise cutting) or a side effect of a condition that is too broad. |
| Event **vanished and nothing in "Discarded" explains it** | The route's **suppression** or **sampling** deleted the event without any discard rule being involved. Neither enters the "Discarded" counter. See [Symptom 5](#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte). |
| Rule shows as **unreachable** | A higher-priority rule already covers all the cases of this rule, so it never gets evaluated. |

For everything that is **condition matching and destination**, the main diagnostic tool is the **simulation** ("dry-run") on the Routing screen: it tests the rules against recent events and shows, without saving anything, where each event would go. To know the **real outcome** of an event — including when it was suppressed or sampled out — the tool is [live capture](../operations/live-capture.md), because the simulation does not reproduce those stages.

---

## Symptom 1: event falls into the default destination instead of the specific rule {#sintoma-1-evento-cai-no-destino-padrão-em-vez-da-regra-específica}

### Diagnosis {#diagnóstico}

Go to **Route -> Routes** and follow, in order:

1. **Is the rule active?** Find the rule in the list and check its status. If it is inactive, inactive rules are skipped during evaluation — that is already the reason. Jump to action **1A**.
2. **Is the rule matching the event?** Use the **simulation** ("dry-run") with recent events. For the event you expected to route, look at the result:
   - If the simulation shows the event going to your destination, the rule is OK — the problem may be in the destination (see [Next steps](#próximos-passos)).
   - If the simulation shows the event falling into the default destination, the condition **did not match**. Continue to step 3.
3. **Does the condition match the real event?** Open the rule and compare the condition with the characteristics of the event the simulation showed. The most common mistakes:
   - The condition expects a **vendor** (for example, Sophos) and the event is from another vendor.
   - The condition requires a **minimum severity** (for example, ≥ 4) and the event has a lower severity, so it does not pass.
   - The condition uses a field with a value spelled differently from what the event carries.

### Actions {#ações}

#### 1A. Reactivate the rule {#1a-reativar-a-regra}

In the **Route -> Routes** list, change the rule's status to **active**. Then run the **simulation** again with recent events and confirm that the event now goes to the right destination before considering it resolved.

#### 1B. Fix the condition {#1b-corrigir-a-condição}

Open the rule and adjust the condition so it matches the event you want to route — for example, include the correct vendor, lower the severity threshold, or accept more than one data geography. The condition is **validated as you type**, so invalid fields or operators are flagged right away.

After saving, run the **simulation** again to confirm that the event is now routed as expected. Every change is recorded in the rule's history.

---

## Symptom 2: the rule exists but is never used (unreachable) {#sintoma-2-a-regra-existe-mas-nunca-é-usada-inalcançável}

### Diagnosis {#diagnóstico-1}

Rules are evaluated **from the lowest priority number to the highest**. If an earlier rule is **exclusive** (makes evaluation stop at the first match) and its condition already covers all the cases of your rule, your rule never gets evaluated.

1. In **Route -> Routes**, check whether your rule is marked as **unreachable** in the list.
2. Look at the list in priority order and look for an earlier, **exclusive** rule whose condition is broader and "swallows" the events of your rule. Example: a high-priority exclusive rule that catches "every Sophos event" will always cover a later rule only for "Sophos with severity 5".

### Actions {#ações-1}

#### 2A. Reorder the rules {#2a-reordenar-as-regras}

In the **Route -> Routes** list, **drag** your rule to a position before the rule that was blocking it. Priorities are readjusted automatically as you reorder. Then confirm that the **unreachable** mark has disappeared.

> The **catch-all (default safety destination) is configured by you**: a catch-all rule (empty condition, lowest priority) or a destination marked as default. If there is no catch-all, unrouted events do not vanish — they go to the DLQ with the reason `unrouted` (visible and reprocessable). If a catch-all rule exists, keep it as the last one (lowest priority) so it does not shadow the others.

#### 2B. Make the blocking rule non-exclusive {#2b-tornar-a-regra-bloqueadora-não-exclusiva}

If reordering does not make sense, open the rule that was blocking and mark it as **non-exclusive**. This way, after sending the event to its destination, evaluation **continues** to the next rules — including yours. Use this when you want the same event to reach more than one destination (simultaneous sending).

---

## Symptom 3: the event is sent to too many destinations (duplicated) {#sintoma-3-o-evento-é-enviado-a-destinos-demais-duplicado}

### Diagnosis {#diagnóstico-2}

An event reaches several destinations when more than one rule matches it and none of those rules is **exclusive** — that is, each one sends to its destination and lets evaluation continue.

1. In **Route -> Routes**, open the suspect rule and check whether it is marked as **non-exclusive**.
2. Run the **simulation** with recent events and see, for the event in question, **how many destinations** it receives. If it is more than you want, there are overlapping rules matching the same event.

### Actions {#ações-2}

#### 3A. Make the rule exclusive {#3a-tornar-a-regra-exclusiva}

If only **one** rule should process the event, open it and mark it as **exclusive**. Evaluation then stops there, and the event goes to a single destination. Confirm with the **simulation** that the event now receives only the expected destination.

#### 3B. Refine the conditions to avoid overlap {#3b-afinar-as-condições-para-evitar-sobreposição}

If simultaneous sending is desired, but some wrong rules are matching, keep the rules **non-exclusive** and narrow each one's condition so they do not overlap. For example, one rule only for one vendor and another only for another vendor never match the same event; but two rules by severity range that cross (one "≥ 4" and another "≥ 3") will catch the same event at the same time.

---

## Symptom 4: the event is dropped by accident {#sintoma-4-o-evento-é-descartado-sem-querer}

### Diagnosis {#diagnóstico-3}

The **Discarded** counter counts only one thing: events deleted by a rule with the **Discard** action. If the number is higher than you expect, the cause is in the condition of one of those rules.

1. In **Route -> Routes**, look for rules with the **Discard** action and check each one's condition.
2. Run the **simulation** with recent events and see **how many events** are being discarded. If it is more than expected, identify which discard rule is matching the events you want to preserve by comparing its condition with the characteristics of those events.
3. To get the overview of which rules discard the most, use **Route -> Data flow**.

If **no** discard rule matches the events that vanished, this counter will explain nothing — the cut came from another lever. Go to [Symptom 5](#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte).

### Actions {#ações-3}

- **Deactivate the discard rule** if it should not be acting: change the status to inactive in the **Route -> Routes** list.
- **Refine the condition** if the discard is valid but too broad: open the rule and narrow the condition so it catches only the noise you really want to cut (for example, only the noisy source, with the lowest severity).

In both cases, run the **simulation** afterward and confirm that the discarded count is back to what is expected.

---

## Symptom 5: volume dropped and there is no discard rule {#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte}

### Diagnosis {#diagnóstico-4}

Two cost-reduction levers delete events without any discard rule being involved — and neither appears in the **Discarded** counter:

| Lever | What it does | What shows up in the route counters |
|---|---|---|
| **Suppression** | Limits how many events with the same signature pass per time window | Runs **before** routing: the suppressed event does not enter **Matched**, **Sent**, or **Discarded**. It vanishes from all three counts at once |
| **Sampling** | Lets through only a fraction of the route's events | **Nothing.** The match is counted before sampling, so the event sampled out still adds to **Matched** *and* **Sent**, as if it had been delivered |

:::danger[The route counters reveal neither one]
There is no bar pattern that reveals the problem — neither "Matched high with Sent low", nor anything like it. On a forwarding rule, **Sent is always equal to Matched**, with or without sampling. Do not waste time looking for the signal in the chart: go straight to live capture (step 4).
:::

Follow this order, in **Route -> Routes**, opening the suspect route:

1. **Look at Allowed per window (`suppress_allow`).** Zero means suppression is off — it is the factory default for every route. Any value greater than zero means that only that number of events with the same **Suppression key** (`suppress_key`) passes each window (30 seconds by default); the rest are deleted. Also note which key is configured — it is what decides what the platform considers "the same event". The first occurrence of each signature always passes.
2. **Look at Sampling %.** 100 keeps everything. Below that, only that fraction of the events that match the rule reaches the destinations.
3. **Do not expect an answer from any counter on the screen.** "Discarded" only counts what a rule with the **Discard** action deleted. Suppression and sampling exist as OpenTelemetry/Prometheus metrics (`collector_suppressed_total` and `collector_events_dropped_total{reason="sample"}`), outside the interface — no CentralOps screen or API reads those numbers. If you do not collect these metrics, step 4 is not an alternative: it is the only path.
4. **Confirm event by event in [live capture](../operations/live-capture.md).** It is the screen that shows the **Suppressed** and **Sampled out** outcomes per event, with the responsible route identifier next to it. It is the evidence that closes the diagnosis.

:::warning[The simulation does not simulate suppression or sampling]
The Routing screen's **dry-run** evaluates **only condition matching and destination**. It does not apply suppression, does not apply sampling, and does not apply discarding of the raw event. A route can pass the simulation cleanly and still be discarding almost all traffic in production. For the real outcome of an event, use live capture.
:::

### Actions {#ações-4}

Immediate mitigation, from the most surgical to the broadest:

| What to do | Effect | Where |
|---|---|---|
| Set **Allowed per window** (`suppress_allow`) to zero | Turns suppression off only on that route | **Route -> Routes**, on the route itself |
| Turn **Protect detection** (`protect_detection`) back on | The route goes back to never being sampled, suppressed, or having its raw event discarded | **Route -> Routes**, on the route itself |
| Ask the administrator for `REDUCTION_SUPPRESS_ENABLED=false` | Environment kill-switch: turns suppression off on **all** routes at once | Environment variable, set at deploy |

Prefer the first two: they are per route, take effect for new events as soon as you save, and you do them yourself. The environment kill-switch is for when the drop is wide and you need to stop the bleeding before finding out which route is to blame — and it needs the platform administrator.

**Protect detection** is born on in every new route, and while it is on, none of these levers act. If it was turned off at some point, that is the change that opened the door to the volume drop — check the route's history.

One caveat: the protection does **not** reach aggregation. Aggregation is opt-in per **destination** (in its delivery policy), not per route, and remains in effect even on a protected route — if volume dropped and the destination has aggregation configured, that is a separate clue.

#### The risk of a suppression key that is too coarse {#o-risco-de-uma-chave-de-supressão-grossa-demais}

The **Suppression key** only accepts **routing labels**: `vendor`, `platform`, `organization_id`, `severity_id`, `stream`, `event_type`, `integration_id`, `customer_id`, `data_geography`, and `detection_matched`. A log field (`src_ip`, `user`, `dst_ip`) is rejected with a validation error — you cannot suppress "by source IP".

The fewer labels in the key, the more different events collapse into the same signature. A key with only `vendor` treats **all** traffic from that vendor as if it were a repeated event: with **Allowed per window** at 5, 5 events pass every 30 seconds for the entire vendor, and everything else is deleted. Compose the key with enough labels to actually separate repeated noise from signal.

At the extreme, if **no** label in the key resolves on the event, the signature identifies nothing and grouping by it would be identical to "discard everything". In that case the platform **ignores suppression** and logs a warning in the service log, saying that the `suppress_key` resolved no label. This warning is the only signal — it does **not** appear on any screen. If you suspect a badly built key, ask the administrator to look for it in the log.

---

## Symptom 6: only part of the event copies arrives (gradual migration) {#sintoma-6-só-parte-das-cópias-do-evento-chega-migração-gradual}

### Diagnosis {#diagnóstico-5}

A rule may be configured to apply to **only part of the events** (gradual percentage). In that case, only that fraction of the events that match the rule goes to its destinations; the rest "falls through" to the next rule or to the default destination. This is expected during a safely run destination migration.

In **Route -> Routes**, open the rule and check the configured gradual percentage. If it is, for example, at 10%, only 10% of events follow this rule — which is normal at the start of a migration.

### Action {#ação}

If the migration should already be complete, raise the percentage gradually up to **100%**:

1. Start at **10%** and monitor for 1–2 days.
2. Raise to **50%** and observe.
3. Finish at **100%**.

Since handling is deterministic, the same event always receives the same decision, so the transition is stable. Follow the rule's chart (**Matched / Sent / Discarded** counts) to confirm that events are flowing.

---

## Prevention {#prevenção}

Before saving a new rule, check on the **Route -> Routes** screen itself:

- **Is the condition valid?** The screen validates as you type. Use the **simulation** with recent events before saving.
- **Does the destination exist?** Select the destination from the rule's list of available destinations, instead of typing names by hand.
- **Is the priority order clear?** The list shows the rules in evaluation order; drag to adjust.
- **Do you not want simultaneous sending?** Mark the rule as **exclusive**.
- **Migrating gradually?** Start with the gradual percentage at **10%**.
- **Going to touch suppression or sampling?** Keep **Protect detection** on in any route that feeds detection, and do not rely on the simulation to check the effect — it does not run those stages. Raise **Allowed per window** from a high value and watch the volume in the destination.

### Continuous monitoring {#monitoramento-contínuo}

- Follow each rule's chart (**Matched / Sent / Discarded** counts) on the **Route -> Routes** screen. Remember that **neither suppression nor sampling enters "Discarded"** — and suppression enters none of the three. To see them, use [live capture](../operations/live-capture.md).
- For the end-to-end view — throughput per destination, the rules that discard the most, and the flow diagram between integrations and destinations — use **Route -> Data flow**.
- Every rule change is **recorded in the history** (who, when, and what). If a recent change caused the problem, you can open the rule's history and **restore a previous version**. When restoring, the system revalidates the rule — destinations (a destination may have been deleted in the meantime), the PII redaction spec, and the suppression key. If the old version has an invalid suppression key, the restore is refused instead of reactivating a broken route.

## When to escalate {#quando-escalar}

If the problem persists after the steps above, contact the platform administrator with this evidence, all obtained in the UI:

- The result of the **simulation** ("dry-run") with recent events, showing where events are going.
- The **history** of the rule involved.
- The description of what you expected versus what you observed (expected destination vs. actual destination).
- If the case is vanished volume, the **live capture export** (CSV or NDJSON) with per-event outcomes — it is the only evidence that distinguishes "suppressed" from "sampled out" from "never arrived". Capture is an administrator screen.

The **catch-all (default safety destination)** is configurable in the UI itself: a catch-all rule (empty condition) or a destination marked as default — any destination can take on this role. Without a configured catch-all, unrouted events go to the DLQ with the reason `unrouted` (visible and reprocessable — see [Destination with delivery problems](./dlq-and-destination-delivery.md)). Other baseline forwarding settings are defined by infrastructure at deploy; if you need to change them, talk to the platform administrator.

## Next steps {#próximos-passos}

- **Is the event not even being collected?** See [Collectors](../pipelines/collectors.md).
- **Was the event routed but did not reach the destination?** See [Destination with delivery problems](./dlq-and-destination-delivery.md).
- **Need to see the outcome of a specific event?** See [Live capture](../operations/live-capture.md).
- **Want to understand the routing model in full?** See [Rule-based routing](../outputs/routing.md).
