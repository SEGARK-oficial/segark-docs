---
sidebar_position: 12
title: Rule-based routing
description: Decide, per rule, which destinations each event goes to — or whether it is dropped — with priority, simultaneous delivery, and noise dropping.
---

# Rule-based routing

**Routing** decides, for each event that passes through CentralOps, **which destination or destinations will receive it** — or whether it should be dropped. Decisions are made by **rules** that you create, based on characteristics of the event (vendor, severity, type, organization, geography, etc.). Each rule has a **priority**, and rules are evaluated in order.

With routing you can **send the same event to several destinations at the same time**, **migrate traffic gradually** from one destination to another, and **drop noise** to reduce SIEM cost.

> This is an **administrator-only** screen. You find it in the **Route → Routes** menu. Analysts and operators can view and simulate rules; creating, editing, and reordering rules requires an administrator profile.

---

## When to use {#quando-usar}

- **Cost control in the SIEM.** You want to send only high-severity events to an expensive SIEM (e.g., Microsoft Sentinel) and throw the verbose, low-value events to a cheap data lake — or drop them entirely.
- **Gradual migration between destinations.** The SOC is switching SIEMs and doesn't want a "big bang" cutover. You start by sending 10% of critical events to the new destination, observe for a few days, and increase up to 100%.
- **Isolation by customer or data residency.** In an MSSP/multi-tenant scenario, each customer needs their events to go only to their own destination; or events originating in the European Union need to stay in a destination in the EU (GDPR/LGPD).

---

## Key concepts {#conceitos-chave}

### Routing rule {#regra-de-roteamento}

A **rule** maps events to one or more destinations. When creating or editing a rule on the **Route → Routes** screen, you define:

| Field | What it means |
|-------|-----------------|
| **Name** | Readable label for the rule (e.g., "Sophos critical → Sentinel"). |
| **Priority** | Evaluation order — the lower the number, the earlier the rule is evaluated. Leave gaps between numbers (10, 20, 30…) so you can fit new rules in later. |
| **Condition** | The characteristics the event must have to "match" the rule. An empty condition matches all events (a "catch-all" rule). |
| **Action** | **Forward** (sends the event to the chosen destinations) or **Drop** (deletes the event). |
| **Destinations** | The destinations that receive the event when the action is Forward. |
| **Exclusive** | When on, evaluation **stops** as soon as the rule matches (the event goes only to this rule). When off, the event also continues to the next rules — this is how you do **simultaneous delivery to several destinations**. |
| **Gradual percentage** | From 0 to 100. The rule applies only to that fraction of the events that match it — the rest continue to the next rules. Use it for gradual migration. 100 = rule applied to all. |
| **Active** | Turns the rule on or off without having to delete it (useful for testing). |
| **PII redaction** | Removes or masks sensitive fields (e.g., username, source IP) **before** sending the event to this rule's destinations. |
| **Protect detection** | **On by default.** While on, this rule is **never** sampled, suppressed, or has its raw event dropped — the savings levers are ignored in it. Turn it off only on rules where reducing volume is safe. |
| **Sampling** | From 0 to 100. Delivers only that fraction of events to the rule's destinations; the rest is saved. Ignored while **Protect detection** is on. |
| **Suppression** | Per-signature rate limit: lets N "identical" events through per time window and saves the excess. See **Reduce repetitive noise** below. |
| **Drop the raw event** | Removes the vendor's original payload from **this** rule's delivery, preserving the normalized event (OCSF). Leave it off on the data lake rule, where the raw is needed for forensics, and turn it on for the SIEM billed by volume — it is usually the largest single saving. |

### Characteristics you can use in the condition {#características-que-você-pode-usar-na-condição}

A rule's condition compares characteristics of the already-normalized event. There are **ten**, and the list is closed — there are no others:

| Characteristic | What it is | Examples |
|---------------|---------|----------|
| **Vendor** (`vendor`) | The vendor of the source integration. | `sophos`, `wazuh`, `microsoft_defender` |
| **Platform** (`platform`) | The source platform (when it differs from the vendor). | `sophos`, `microsoft_defender` |
| **Organization** (`organization_id`) | The organization/tenant the event belongs to. | one of your organizations |
| **Severity** (`severity_id`) | The event's normalized severity, on an ascending scale. | `5`, `8`, `10` |
| **Stream** (`stream`) | The vendor's data stream. | `alerts`, `cases`, `sysmon` |
| **Event type** (`event_type`) | The event's category. | `process_activity`, `network_activity`, `file_activity` |
| **Integration** (`integration_id`) | The specific integration that collected the event. Use it when you have several integrations from the same vendor and want to handle only one of them. | one of your integrations |
| **Customer** (`customer_id`) | Customer/tenant identifier in the system. | used in multi-tenant scenarios |
| **Geography** (`data_geography`) | The event's region of origin. | `US`, `EU`, `APAC`, `global` |
| **Matched detection** (`detection_matched`) | Whether the event matched any in-flight detection rule. It is the only characteristic that doesn't describe the event's ORIGIN, but rather what the platform found out about it. | `true` (matched) or absent (didn't match) |

Keep the names in backticks: **this same list of ten is the only vocabulary accepted in the suppression key as well** — see [Reduce repetitive noise](#reduzir-ruído-repetitivo-supressão).

### Route by what detection found {#rotear-pelo-que-a-detecção-encontrou}

`detection_matched` is different from the other nine: it doesn't say where the event came from, it says that it **matched a detection rule**. The platform detects before routing, so this information already exists at the moment the route decides the destination.

It is what makes possible the pattern that saves the most money: **detect over the full volume and send to the expensive SIEM only what matters.** One rule with condition `detection_matched = matched` and a SIEM destination; another, of lower priority, sending the rest to cheap storage. The event that matched nothing never gets billed by the SIEM — but it was analyzed.

Two things about how it is written:

- **It is only "matched" or "didn't match".** There is no condition by rule identifier or by detection severity — on purpose: a characteristic with unlimited values would turn the condition screen into a free-form field and tie your routes to rule IDs that change.
- **"Didn't match" is ABSENCE, and is written with the `exists` operator.** The event that matched carries the mark; the one that didn't simply doesn't have it. For the "rest" route, use `detection_matched` with the **exists = false** operator. Trying `detection_matched = false` is rejected at save time, with an error: that value doesn't exist in any event and the route would never deliver anything — before you find that out from the empty panel three days later.

---

## How the condition works {#como-a-condição-funciona}

When building the condition, you choose a characteristic and how it should be compared. When you use more than one characteristic in the same rule, **all must be true at the same time** for the event to match the rule.

The available comparisons include:

| Comparison | What it does |
|------------|-----------|
| **Equal to** | The characteristic is exactly the given value. |
| **Not equal to** | The characteristic is not the given value. |
| **Greater than / Greater or equal** | For numeric values, such as severity. |
| **Less than / Less or equal** | For numeric values. |
| **Is in list** | The characteristic is one of the given values. |
| **Is not in list** | The characteristic is none of the given values. |
| **Exists / Does not exist** | The characteristic is present (or absent) in the event. |

The screen **validates the condition as you type**: if you choose a nonexistent characteristic or an invalid comparison, you get a warning right away and the rule can't be saved until you fix it. Destinations are also checked — you can only point to destinations that exist and are visible to you.

---

## How rules are evaluated {#como-as-regras-são-avaliadas}

For each event, CentralOps goes through the rules in order:

1. **By priority.** Rules are evaluated from lowest priority to highest. **Disabled** rules are skipped.
2. **Gradual percentage.** If the rule is configured to apply to only part of the events, the event may "fall" to the next rule. Identical events always get the same treatment, so the behavior is stable and predictable.
3. **Action.** If the rule **drops**, the event is deleted and evaluation ends there. If the rule **forwards**, the event is forwarded to the rule's destinations.
4. **Exclusive or not.** If the rule is **exclusive**, evaluation stops. If not, the event also continues to the next rules — allowing it to reach several destinations.
5. **Safety net (catch-all that you configure).** An event that matches no rule (or matches a rule with no destinations) goes to the **catch-all** — and the catch-all is defined by you, not tied to any product. There are two ways to configure it, and any destination (Elastic, S3, Splunk, Sentinel, syslog, Wazuh…) can be the catch-all:
   - a **catch-all rule** (empty condition, lowest priority, exclusive); or
   - mark a **destination as default** (`is_default`) — your organization's default takes precedence over a shared global default.

   If an event matches no rule **and no catch-all is configured**, it **doesn't vanish or go to a hidden destination**: it is sent to the retry/quarantine queue (DLQ) with the reason **`unrouted`**, where it is visible and can be **reprocessed** after you create the catch-all rule or mark a destination as default. Events from a **Wazuh source** are the exception: they are suppressed to avoid an infinite loop (see Anti-loop: Wazuh as source and destination in [Wazuh](../integrations/wazuh.md)).

### Flow example {#exemplo-de-fluxo}

Imagine three rules, in this priority order:

1. **Severity ≥ 8 → send to "Sentinel"** (not exclusive)
2. **Event type = file_activity → drop** (exclusive)
3. **Catch-all → send to the default destination** (exclusive)

| Event | Rule 1 | Rule 2 | Rule 3 | Final destinations |
|--------|---------|---------|---------|-----------------|
| Severity 9, process_activity | matches → Sentinel, continues | doesn't match | matches → default destination | Sentinel **and** default destination |
| Severity 4, file_activity | doesn't match | matches → dropped | — | none (event deleted) |
| Severity 4, network_activity | doesn't match | doesn't match | matches → default destination | default destination |

---

## Gradual destination migration {#migração-gradual-de-destino}

When you need to migrate events from one destination to another without an abrupt cutover, use a rule's **gradual percentage**:

1. **Start small.** Create the rule pointing to the new destination with the percentage at **10%**. Only 10% of the events that match the rule go to the new destination; the other 90% continue to the following rules (and keep going to the old destination). Follow for 1–2 days.
2. **Increase.** Raise the percentage to **50%** — half the events at each destination. Observe.
3. **Finish.** Raise it to **100%** — migration complete.

Since the treatment is deterministic, the same event always gets the same decision, so the transition is stable and auditable.

---

## Noise dropping (cost control) {#descarte-de-ruído-controle-de-custo}

A rule with the **Drop** action deletes the events that match it without sending them to any destination. Use it to cut verbose, low-value events that only make the SIEM more expensive (for example, bulk network flows or process summaries).

Dropped events are **counted separately** in the rule's metrics, so you always see how much is being cut and can confirm that no drop is too broad.

---

## Reduce repetitive noise (suppression) {#reduzir-ruído-repetitivo-supressão}

While **Drop** deletes everything that matches the condition, **suppression** lets a sample through and saves the excess: it groups "identical" events by a signature and delivers only the first N of each group per time window.

Three fields define the behavior:

| Field | What it does |
|---|---|
| **Suppression key** | Which characteristics form the group's signature, separated by commas. Empty = suppression off. |
| **How many pass** | How many events of each signature are delivered per window. `0` turns suppression off. |
| **Window (seconds)** | How often the count resets. |

### The suppression key only accepts routing characteristics {#a-chave-de-supressão-só-aceita-características-de-roteamento}

This is the part that causes the most mistakes. The signature is built from the **same ten characteristics used in the rule's condition** — those in the table in [Characteristics you can use in the condition](#características-que-você-pode-usar-na-condição): `vendor`, `platform`, `organization_id`, `severity_id`, `stream`, `event_type`, `integration_id`, `customer_id`, `data_geography`, and `detection_matched`. You enter them separated by commas (e.g., `vendor,severity_id`).

**Log fields don't count.** `src_ip`, `dst_ip`, `user`, `agent.name`, `rule.id`, and the like do **not** exist in this vocabulary. If you try to use them, the platform rejects the configuration with an error — previously, it accepted them silently and the result was disastrous: all events fell into the same signature and practically **all traffic was dropped**.

**Unique per-event identifiers are also rejected.** `event_id` and `collected_at` exist on the event, but change with every occurrence: the signature would never repeat and suppression would **never fire**. Instead of staying on with no effect at all, the platform reports an error at save time. It is the same silent failure as the previous paragraph, just at the opposite extreme.

:::warning[Choose the key carefully]
A key that is **too coarse** (for example, just `vendor`) groups all of the integration's traffic into a single bucket — and you save almost everything, including what you needed to see. Prefer combinations that really distinguish, such as `vendor,severity_id`, and confirm the effect in [Live capture](../operations/live-capture.md) before increasing the window.
:::

Example: with key `vendor,severity_id`, "how many pass" = 10 and a 60-second window, each combination of vendor and severity delivers at most 10 events per minute; the excess is saved and accounted for as avoided volume.

Suppression **always preserves the first occurrence** of each group in the window — you never lose the first signal of a new event.

### The detection fail-safe {#o-fail-safe-de-detecção}

Suppression, sampling, and dropping the raw event are **ignored** on rules with **Protect detection** on (the default). This is on purpose: a rule that feeds detection doesn't lose events through a savings decision unless someone consciously turns off the protection.

Suppression is just one of the savings levers; to choose among it, sampling, dropping the raw event, and the others — and in the right order — see [Reduce volume and cost](./reducao-de-volume.md).

---

## PII redaction per rule {#redação-de-pii-por-regra}

A rule can **remove or mask sensitive fields** before sending the event to its destinations. For example, a rule that sends EU events to a data lake can mask the username and remove the source IP.

The effect is **isolated to that rule**: the event arrives at that rule's destination already without the sensitive fields, while the other destinations (from other rules) continue to receive the full event.

---

## Operations on the Routing screen {#operações-na-tela-de-roteamento}

Everything is done on the **Route → Routes** screen:

| What you want to do | How to do it on the screen |
|-----------------------|--------------------|
| **View the rules** | The screen lists all rules, with priority, status (active/inactive), and a health indicator. |
| **Create a rule** | Use the new rule option and fill in name, priority, condition, action, and destinations. The condition is validated as you type. |
| **Edit a rule** | Open the rule in the list and change the fields. Every change is recorded in the history. |
| **Reorder priorities** | Drag the rules in the list to change the evaluation order. |
| **Simulate before saving** | Use the simulation option ("dry-run") to test candidate rules against recent events and see where each one would go, **without saving anything**. It evaluates only the **condition match** — suppression, sampling, and dropping the raw event are not simulated. |
| **View a rule's metrics** | Open the rule to see the chart of events that matched, were sent, and were dropped, over time. |
| **View history and undo** | Each rule has a change history; you can restore a previous version from it. The restore is revalidated before being written — see [What is revalidated when restoring a version](#o-que-é-revalidado-ao-restaurar-uma-versão). |

> The **catch-all is configured by you**, not imposed by the system: create a catch-all rule (empty condition, lowest priority) or mark a destination as default. With no catch-all configured, unrouted events don't vanish — they go to the DLQ with the reason `unrouted` (visible and reprocessable). The zero-loss guarantee comes from this DLQ safety net, not from a hidden system rule.

---

## Who can do what {#quem-pode-fazer-o-quê}

- **Creating, editing, deleting, and reordering rules** requires an **administrator** profile.
- Each administrator works on **their organization's** rules plus the system's global rules.
- **Everything is audited**: each change records who made it, when, and the previous version — and you can restore it.

### What is revalidated when restoring a version {#o-que-é-revalidado-ao-restaurar-uma-versão}

Restoring is not "pasting back what was saved". Before writing, the platform checks four things in the old version:

| What is checked | Why it may have broken in the meantime |
|---|---|
| **Existence of destinations** | A destination pointed to by the old version may have been deleted since then. |
| **Rule condition** | A characteristic that was valid back then may no longer exist. And the damage here is the opposite of what you would expect: an invalid condition doesn't stop matching — it matches **everything**, and the rule starts capturing traffic that isn't its own. |
| **PII redaction spec** | The masking configuration stored in the history is revalidated field by field, instead of being written as it came. |
| **Suppression key** | The key may cite a characteristic that is no longer accepted — and an invalid key would silently drop traffic. |

If any of the four is invalid, the **restore is rejected with an error** and the current rule stays intact. This is on purpose: it is preferable that you see the message and fix it by hand than for the platform to resurrect a broken configuration and for you to find out from the volume that disappeared.

When **importing a configuration package** from another environment the checks are almost the same — the import validates the condition, the PII redaction spec, and the suppression key —, with one difference that matters: it **does not check whether the referenced destinations exist**. A package brought from another environment can come in with a rule pointing to a destination that doesn't exist here, and the failure will only show up in delivery, in the retry queue. After importing, check the destinations of the rules that came in.

---

## Follow routing {#acompanhar-o-roteamento}

Each rule tracks three counts over time:

- **Matched**: events that satisfied the condition.
- **Sent**: the same events that matched, when the rule's action is **Forward**.
- **Dropped**: the same events that matched, when the rule's action is **Drop**.

:::warning[The rule's chart counts MATCH, not delivery]
"Sent" and "Dropped" are the **Matched** count reclassified by the rule's action — not the count of what actually went out over the network. On a rule with the Forward action, Sent is always equal to Matched.

The practical consequence is that **no reduction lever shows up in this chart**:

- **Suppressed** — suppression runs *before* routing, so the event enters no count at all: not Matched, not Sent, not Dropped.
- **Sampled out** — the event matches the rule and is counted in Matched **and in Sent**, even though it was never delivered.

That is exactly how a poorly chosen suppression key ended up throwing away almost all of an integration's traffic **without moving a single bar in the chart**. If the volume disappeared and the rule's counts don't explain it, the way is [Live capture](../operations/live-capture.md), which shows the real outcome event by event — it is the only screen where the **Suppressed** and **Sampled out** outcomes appear. In bytes, the volume these levers avoided appears aggregated in the **Volume & cost reduction** card ([Data flow](../operations/fluxo-de-dados.md)).

Whoever collects metrics via OpenTelemetry/Prometheus has the per-route counters there — `collector_suppressed_total` and `collector_events_dropped_total{reason="sample"}` —, but they are not exposed in any screen or in the platform's API.
:::

Besides these, an event can end in other outcomes — all visible in [Live capture](../operations/live-capture.md) (**Settings → Live capture**), which is the screen that shows each event's final destination:

- **Sampled out**: dropped by the route's sampling (`sample_percent` below 100).
- **Suppressed**: dropped by the route's per-signature rate limit (see [Reduce repetitive noise](#reduzir-ruído-repetitivo-supressão), above).
- **No route**: no rule matched and there is no default destination — it goes to the retry queue.
- **Blocked by residency**: the event/destination pair was excluded due to a data residency conflict.
- **Loop blocked** (Wazuh only): an event from a Wazuh source that would be delivered back to the manager itself, which would create an infinite loop (see the note in [Wazuh](../integrations/wazuh.md)). It is an intentional suppression, not a loss.

These numbers appear in the rule's own chart on the **Route → Routes** screen. To see the full picture of the events' path between integrations and destinations — with throughput per destination and a visual drawing of the flow — use the **Route → Data flow** screen (also administrator-only).

---

## Troubleshooting {#solução-de-problemas}

### An event is not reaching the expected destination {#um-evento-não-está-chegando-ao-destino-esperado}

1. In **Route → Routes**, open the rule that should forward the event and check the condition — is it really matching the event type you expect?
2. Use the **simulation** ("dry-run") with recent events to see, step by step, where the event would go.
3. Look at the rule's **health** indicator and chart: is it receiving events?
4. In **Route → Destinations**, check the health of the target destination (queue and status). The problem may be in the destination, not the rule.
5. Check the rule's **history**: was it changed recently?

### Many events are being dropped {#muitos-eventos-estão-sendo-descartados}

1. On the **Route → Data flow** screen, identify which rules are dropping the most events.
2. Open those rules in **Route → Routes** and see whether the condition is too broad.
3. Use the **simulation** with recent events to confirm what each rule would do. **Note**: the simulation tests only the **condition match** — it doesn't reproduce suppression, sampling, or dropping the raw event.
4. If the missing volume doesn't show up in "Dropped", the cause is probably suppression or sampling. Confirm in [Live capture](../operations/live-capture.md), looking at the **Suppressed** and **Sampled out** outcomes.
5. If the drop is intentional (cost control), follow the metrics to make sure it isn't catching more than it should.

### A rule appears as "unreachable" {#uma-regra-aparece-como-inalcançável}

The screen marks a rule as **unreachable** when another higher-priority rule already "covers" all of its cases — that is, the rule is never evaluated. For example, an exclusive rule that sends everything from "vendor A or B" will always cover a later rule just for "vendor A".

It's not an error, but it is a waste. **Action**: reorder the rules or review the condition logic so that the rule becomes reachable again.

---

## Complete use cases {#casos-de-uso-completos}

### Economical tiering {#tiering-econômico}

Send what is critical to the expensive SIEM, drop the noise, and throw the rest into the cheap data lake:

1. **Severity ≥ 7 → send to the SIEM** (not exclusive).
2. **Event type in the list [network_flow, process_summary] → drop**.
3. **Catch-all → send to the data lake** (exclusive).

Result: critical events go to the SIEM, verbose events are dropped, and everything else is archived in the data lake.

### Tenant isolation {#isolamento-por-tenant}

Ensure that each customer's events go only to their own destination:

1. **Organization = Customer A → send to Customer A's destination** (exclusive).
2. **Organization = Customer B → send to Customer B's destination** (exclusive).

Result: no event from one customer leaks to another's destination.

### Data residency (GDPR/LGPD) {#residência-de-dados-gdprlgpd}

Keep events in the region where they need to stay:

1. **Geography = EU → send to the EU destination** (exclusive).
2. **Geography = US → send to the US destination** (exclusive).

As reinforcement, routing **automatically blocks** delivery when the destination's region doesn't match the event's geography — and it is conservative: it never blocks if it doesn't have the geography information.

---

## Next steps {#próximos-passos}

- **Create your first rule?** Go to **Route → Routes** and add a new rule.
- **Understand destinations?** See the [destinations overview](./overview.md).
- **Cut volume and cost safely?** See [Reduce volume and cost](./reducao-de-volume.md) — it brings together all the levers (drop, suppression, sampling, dropping the raw) and the recommended order to apply them.
- **See the events' path end to end?** Go to **Route → Data flow**.
- **Check the real outcome of each event?** See [Live capture](../operations/live-capture.md).
- **Investigate events that were held?** See [Quarantine and retry queue](../operations/quarantine.md).
