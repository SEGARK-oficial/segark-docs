---
sidebar_position: 10
title: Correlation rules
description: Detect cross-source patterns in the results of a federated search and open a Detection when a pattern reaches a threshold
---

# Correlation rules

:::caution[Beta — on-demand evaluation, not continuous]
Correlation rules are in **Beta**. The engine does **not** watch the ingestion pipeline or run on its own schedule: a rule is only evaluated **at the end of a federated search** (a completed QueryJob), against the results of that search. As long as nobody runs a federated search, no rule runs and no correlation Detection is created. Do not use these rules as your only detection coverage.
:::

A **correlation rule** examines the results of a federated search — which can come from multiple sources at the same time — and opens a **Detection** (an analysis alert) when a specific pattern appears in that result set. For example: "if the same IP fails to log in 5 times in 5 minutes within the results of this search, open a detection".

Unlike events collected from sources (which you search through [event search](./search.md)), Detections come from analysis: correlation, live search, or schedules. Here you manage **threshold-type** rules — the most common type. More advanced types (event sequences, aggregations) are on our roadmap.

To access it, use the **Detect → Correlation** menu.

**Who can view:** all profiles with read access or higher. Only **Engineer** and above can create, edit, or delete rules.

## When to use {#quando-usar}

- **Materialize a pattern you just searched for.** 5 or more failed login attempts from the same source within a few minutes? It could be brute force. When you run the federated search, the rule evaluates the result and becomes a Detection that you triage on the [Detections](./detections.md) screen.
- **Reduce noise.** Instead of alerting on every isolated event (each failed attempt is a weak alert), group events and alert only when the pattern becomes suspicious.
- **Correlation without a query.** You do not need to know the federated search language. Fill in a simple form: field to group by, minimum threshold, time window, simple filters.

## Evaluation modes: batch vs inflight {#modos-de-avaliação-batch-vs-inflight}

A rule can run in two distinct modes, with critical differences in latency and semantics.

### Batch mode (default) {#modo-batch-padrão}

You define the rule with `eval_mode='batch'`. An enabled rule is evaluated **only when a federated search finishes** (status `finished` or `partial`), and **only against the results of that search**. There is no continuous trigger:

- The collection pipeline does **not** evaluate correlation rules. Ingested events do not pass through the engine.
- There is **no** schedule of its own (no scheduler entry creates searches to feed the rules).
- Running a federated search is the only way to trigger evaluation — via **Detect → Federated search**.

Practical consequence: the time range of your rule is the time range of the search. A "10 failures in 5 minutes" rule sees nothing outside the interval and filters of the search that triggered it.

:::caution[Beta — on-demand evaluation, not continuous]
Batch is in **Beta** for the reason above: you must run a federated search for the rule to run. It is not continuous monitoring.
:::

### Inflight mode (in-flight evaluation) {#modo-inflight-avaliação-em-voo}

You define the rule with `eval_mode='inflight'`. The rule is evaluated **per event, in the ingestion pipeline, before the data reaches the SIEM**. A Detection is emitted immediately when the event matches the rule — without waiting for a federated search.

Advantages: real-time latency, no dependence on manual searches.

Important limitations:
:::caution[In flight, every path starts at the ROOT of the envelope]
The in-flight engine resolves `group_by_field` and the `field` of each clause from the
root of the envelope, which has exactly three keys: **`_centralops`**,
**`normalized`**, and **`raw`**. A path that starts with anything else —
`source.ip`, `user.name`, `severity_id` — resolves empty on **every** event.

Since v2.9, an in-flight rule with a `group_by_field` outside those roots is
**rejected at compile time** (`group_by_root`) and shows up with the **Not
evaluated** badge in the list, instead of counting matches and never firing.

**Batch** mode is different: there, the engine runs over the result of a federated
search, and the paths are those of the document returned by the SIEM.
:::

- **No time window.** An inflight rule runs on a single event at a time, so `window_seconds` and `timestamp_field` are ignored. Grouping by `group_by_field` (e.g., `normalized.src_endpoint.ip`) catches several events from the same IP in the same collection cycle, but not within a time window in the sense of "the last 5 minutes" — it means "in this collection cycle".
- **No threshold count.** There is no `min_count`. Each matched event generates a Detection (or is discarded by dedup suppression).
- **Different operators.** Inflight supports three extra operators: `in`, `nin`, `exists`. Batch does not have these.
- **Limited cardinality.** The maximum number of dedup keys per rule per cycle is 50. If a rule generates more than 50 variations (e.g., 100 different IPs in one cycle), matches are still counted but no new Detection is created after the 50th key.

**Summary:**

| Aspect | Batch | Inflight |
|--------|-------|----------|
| **Trigger** | End of federated search | Each event in the pipeline |
| **Latency** | Delay until the next search | Real time |
| **Window** | Yes, `window_seconds` | No, ignored |
| **Min. count** | Yes, `min_count` | No, ignored (1 per event) |
| **Group by** | Groups within the search | Groups within the collection cycle |
| **Operators** | eq, ne, contains, gt/lt/gte/lte | +in, nin, exists |
| **Typical use** | Post-collection investigation | Urgent real-time detection |

## Rule authoring — operators and gotchas {#autoria-de-regras--operadores-e-gotchas}

### Filter operators {#operadores-de-filtro}

The `where_json` field accepts an array of clauses, each with this format:
```json
{ "field": "nome.do.campo", "op": "operador", "value": valor }
```

Supported operators:

| Operator | Meaning | Example | Notes |
|----------|-------------|---------|-------|
| `eq` | Equal | `{ "field": "event.type", "op": "eq", "value": "auth_failed" }` | Default, `op` can be omitted. Compares strings; case-sensitive. |
| `ne` | Not equal | `{ "field": "user.name", "op": "ne", "value": "admin" }` | Vacuity: a missing field ≠ admin. Auto-injects `exists=true`. |
| `contains` | Contains (substring) | `{ "field": "message", "op": "contains", "value": "error" }` | Searches for the string inside the event's string. |
| `gt`, `lt`, `gte`, `lte` | Greater than, less than, etc. | `{ "field": "severity", "op": "gte", "value": 3 }` | Coerces the left side to float. "5" vs 3 works. |
| `in` (inflight) | Is in list | `{ "field": "normalized.src_endpoint.ip", "op": "in", "value": ["10.0.0.1", "10.0.0.2"] }` | **JSON array, not a CSV string.** Rejects `"10.0.0.1,10.0.0.2"`. |
| `nin` (inflight) | Is not in list | `{ "field": "normalized.src_endpoint.ip", "op": "nin", "value": ["10.0.0.1"] }` | Vacuity + allowlist. Auto-injects `exists=true`. |
| `exists` (inflight) | Field exists | `{ "field": "user.id", "op": "exists", "value": true }` | True/false. Rarely used manually (auto-injected). |

### Gotchas and pitfalls {#gotchas-e-armadilhas}

**in / nin require a JSON LIST**

Wrong:
```json
{ "field": "normalized.src_endpoint.ip", "op": "in", "value": "10.0.0.1,10.0.0.2" }
```
This is rejected at compile time (`bad_json`). If you want multiple values, use an array:
```json
{ "field": "normalized.src_endpoint.ip", "op": "in", "value": ["10.0.0.1", "10.0.0.2"] }
```

**Negative operators (ne, nin) match by vacuity — but it is safe**

If an event does not have the `user.name` field, both `ne` and `nin` let it through. Without protection, a "non-admin" rule would fire on events with no ID. The compiler closes this automatically by injecting `exists=true` — you do not see it and do not need to write it manually. It is transparent.

**Numeric comparison is automatic, but case-sensitive**

```json
{ "field": "severity", "op": "gte", "value": 4 }
```

If the event has `"severity": "5"` (string), this works — the engine coerces `"5"` to `5.0` before comparing. But:

```json
{ "field": "event_id", "op": "eq", "value": 1 }
```

If the event has `"event_id": "1"` (string), this does **not** work — `eq` compares strings and `"1"` ≠ `1`. Use `"1"` as the value.

**Field paths using dots**

```json
{ "field": "raw.user.name", "op": "eq", "value": "alice" }
```

Navigates `raw` → `user` → `name`. If any level is not a dict, it resolves to `None` (and `eq` does not match).

**Arrays are not navigated**

If `raw.events` is a list, a path such as `raw.events.0.type` does not work — it resolves to `None`. The engine cannot step into arrays. Group by a top-level field, not by something inside lists.

## How it works: threshold type {#como-funciona-tipo-threshold}

At the end of a federated search, the **threshold** rule follows this flow over the returned results:

1. **Groups** the events in the result by a field (e.g., `source.ip`, using dot path notation).
2. **Filters** (optional) — only events that meet the criteria of the `where` clause.
3. **Counts** events within a time window (e.g., the last 5 minutes), using the configured **timestamp field**.
4. **Fires** — when the count ≥ `min_count`, it emits a Detection.
5. **Suppresses** — does not fire again for the same grouping key during the suppression window (e.g., 1 hour).

:::caution[The window only exists if there is a timestamp field]
The time window is applied **only** when `window_seconds > 0` **and** `timestamp_field` is filled in. If you leave `timestamp_field` empty, the window is **turned off** and the rule starts counting **all** events of the group present in the search result, with no time cutoff — which usually produces false positives. There is no fallback to "ingestion timestamp".

If the field is filled in but the values are invalid or missing in the events, the behavior is **fail-closed**: the count goes to zero and the rule does not fire (instead of silently becoming "N at any time"). Always fill in `timestamp_field` with a field that actually exists in the events of that source.
:::

**Practical example:**

| Field | Value |
|-------|-------|
| **Name** | Multiple login failures from the same IP |
| **group_by_field** | `source.ip` |
| **min_count** | 5 |
| **window_seconds** | 300 (5 minutes) |
| **timestamp_field** | `event.timestamp` (required for the window to apply) |
| **where** | `[{field: "event.category", op: "eq", value: "authentication"}]` |
| **suppression_window_seconds** | 3600 (1 hour) |

Result: when a federated search finishes, if the result contains 5 or more authentication events from the same IP within a 5-minute window, a Detection is opened. The same rule does not fire again for that IP for the next 60 minutes, even if other searches are run.

## How it works: sequence type (cross-source, in flight) {#como-funciona-tipo-sequence-entre-fontes-em-voo}

A rule with `rule_type='sequence'` and `eval_mode='inflight'` joins events from **different sources** by the same entity within a window: for example, an MFA failure in Okta and a suspicious process in Sophos for the **same user** within 15 minutes. Each source is a **leg**, and each leg says where the join key is in that source — this is what solves the fact that Okta writes `normalized.user.name` and Sophos writes `normalized.actor.user.name`.

```json
{
  "rule_type": "sequence",
  "eval_mode": "inflight",
  "window_seconds": 900,
  "legs_json": [
    { "label": "okta_mfa_fail", "stream": "okta.system_log",
      "where": [ { "field": "normalized.class_uid", "op": "eq", "value": 3002 },
                 { "field": "normalized.status_id", "op": "eq", "value": 2 } ],
      "join_path": "normalized.user.name" },
    { "label": "sophos_process", "stream": "sophos.siem_event",
      "where": [ { "field": "normalized.class_uid", "op": "eq", "value": 2004 } ],
      "join_path": "normalized.actor.user.name" }
  ]
}
```

1. **Each leg is evaluated like an ordinary rule** in the collection cycle of its source (the leg's `stream` becomes an extra clause). The per-event path stays pure: no state and no I/O there.
2. **At the end of the cycle**, each matched leg is recorded in Redis under the key (rule, join value), with a pointer to the event and a TTL equal to the window. The Sophos leg can arrive in a different cycle, worker, and integration than the Okta leg.
3. **Fires** when all legs have been seen for the same value within the window. The Detection is born with one pointer per leg (`unmapped.legs[]` in event 2004): event id, stream, platform, and timestamp of each one. No customer payload travels.
4. **Closes the state**: the next Detection for the same entity requires new legs.

Limits: a minimum of 2 and a maximum of `INFLIGHT_MAX_LEGS` (4) legs; the window is mandatory and respects `INFLIGHT_MAX_WINDOW_SECONDS`; without Redis the rule does not fire (fail-closed, counted in `sequence_unavailable`); a key that has not closed yet appears in `sequence_below`. v1 is a **set**: the order between legs is not required.

:::note[Availability]
The engine is in Core. In the Enterprise console, the sequence is built in the rule editor (type **Cross-source sequence**, one lane per leg); the API exposes `rule_type` and `legs`.
:::

## How it works: absence type (missing event, in flight) {#como-funciona-tipo-absence-ausência-de-evento-em-voo}

A rule with `rule_type='absence'` and `eval_mode='inflight'` alerts when an event that **always arrives stops arriving**: the customer that did not create today's restore point, the host that stopped sending a heartbeat. The two previous engines only wake up when an event arrives; absence needs a clock, and the engine has one.

```json
{
  "rule_type": "absence",
  "eval_mode": "inflight",
  "where": [
    { "field": "_centralops.event_type", "op": "eq", "value": "sophos.detection" },
    { "field": "normalized.metadata.event_code", "op": "eq", "value": "XDR-veeam-restorepointcreated" }
  ],
  "group_by_field": "_centralops.customer_name",
  "window_seconds": 93600,
  "absence_forget_seconds": 604800,
  "suppression_window_seconds": 21600
}
```

The fields change roles: `where` is the **expected event**, `group_by_field` is the **watched key** (each distinct value is an entity that must show up), `window_seconds` is the tolerated **deadline** of silence (60 s to 7 days — its own ceiling, not the 3600 s of the sliding window), and `absence_forget_seconds` says after how much silence the key **stops being expected** (empty = 3 × deadline). `suppression_window_seconds` is the cadence at which the same silent key is reasserted.

1. **Each event is evaluated by the matcher like any in-flight rule**; no state and no I/O there.
2. **At the end of the cycle**, the flush records in Redis the last sighting of each key and an **observer heartbeat** — even in a cycle with no match. Presence never becomes a Detection.
3. **Every minute**, a tick reads each rule's hash and decides: a key silent beyond the deadline (plus some slack) becomes a Detection and goes out as event 2004 with `finding_info.types = ["inflight", "absence"]`; a key silent beyond the forget period leaves the watch without alerting; a key that **came back** closes its own Detection (and emits the closing 2004 with `DETECTION_LIFECYCLE_EVENTS`).
4. **The tick only alerts when it proves it was watching.** A heartbeat older than `ABSENCE_OBSERVER_MAX_AGE_SECONDS` (15 min) ⇒ no alert for the rule, counted in `absence_unobservable`. When the `where` pins `_centralops.stream`, the tick also checks the collector's watermark: lag beyond the deadline **with** the cap reached ⇒ rule held back (`absence_source_lagging`). Redis down on either end ⇒ no alert.

The watch is **learned**: a key becomes expected when it is seen for the first time. An emptied Redis resets the watch without a false alarm — absence never alerts about what it has not learned. A key seen only once and never again alerts at the end of the deadline; for an ephemeral host this is noise, and the forget period is the knob that separates the two cases.

Limits: `ABSENCE_MAX_KEYS_PER_RULE` (5000) watched keys per rule (new keys beyond the cap are discarded, `absence_key_cap`); `ABSENCE_MAX_ALERTS_PER_TICK` (200) new Detections per tick, shared across rules; the rule counts toward the per-cycle rule cap like any in-flight rule. `ABSENCE_AUTO_CLOSE=false` turns off automatic closing.

:::note[Availability]
The engine (presence in the flush, tick decision) is in Core. The tick runs on the Enterprise console's beat, which also exposes the **Absence** type in the rule editor.
:::

## Permissions {#permissões}

| Action | Permission | Who has it |
|------|-----------|----------|
| View rule list | `query.run` | Viewer, Operator, Engineer, Admin |
| Create / Edit / Delete rule | `query.save` | Engineer, Admin |

## The screen {#a-tela}

### Rule list {#lista-de-regras}

Shows all the rules in your organization. At the top, four counters: total, enabled, inflight, and **not evaluated** (enabled rules that fell outside the per-cycle cap). The search filters by name, description, or grouping field; next to it, the mode filter (**All / Inflight / Batch**).

| Column | What it shows |
|--------|------------|
| **Name** | Rule identifier (e.g., "Multiple login failures"). |
| **Status** | Inline kill switch: enabled (green) or disabled. The **Not evaluated** badge appears on an in-flight rule that fell outside the per-cycle cap or whose filter does not compile. |
| **Severity / Priority** | Severity of the Detection and `eval_priority` (in-flight evaluation order). |
| **Group by** | Grouping field; for a sequence, the `sequence · N legs` badge. |
| **Schedule / SIEM** | Cadence of the rule's own search (batch) and whether the Detection goes out as an event (inflight). |
| **Min. events / Window** | Count and window in seconds. |
| **Actions** | Metrics (24 h counters), edit, remove. |

### The editor (Studio) {#o-editor-studio}

**+ New rule** and **Edit** open the same editor, in place of the catalog. It has three parts:

1. **Header** — name, description, **evaluation mode** (batch / inflight) and, for inflight, the **type** (threshold / sequence). The two modes are described side by side; the selected one lights up. When editing an existing rule, switching the mode shows a warning about what changes in semantics — it warns, it does not block.
2. **Flow** — the rule's graph, in the order the engine runs it: **Source → Filters → Group by → Window → Detection**. In a sequence, each leg is a lane (**Source → Filters → Join**) and all of them converge on the **Join** node, followed by **Window → Detection**; the dashed **Add leg** node creates the next lane. Each node summarizes what is configured (e.g., `2 filter(s)`, `≥ 5 in 300s`), shows the count of pending issues when submission is blocked, and, after a test against samples, how many matched (`12/50 match`). Clicking a node takes you to the section that configures it; the arrow keys move between nodes.
3. **Sections** — one per node, always visible, in the same order as the flow. On the right, the **Before saving** panel lists the pending issues by section (with a shortcut to each) and the save/cancel buttons.

What each section configures:

- **Source** — in **batch**, the search that feeds the rule: manual (only in federated search) or every N minutes with a saved search and its window. In **inflight**, the source stream (`_centralops.stream`), chosen among those the organization collects; the choice goes in as the first filter and also appears in the filter list — it is one truth, in two views.
- **Filters** — the conditions (`field · operator · value`). The `in`, `not in`, and `exists` operators only exist in inflight. Below, **Test against samples** runs the rule over a real sample of the chosen vendor and type (pre-filled from the source) and shows, per clause, whether the path resolved and whether the value matched.
- **Group by** — the grouping field: in batch, the aggregation key; in inflight, the Detection's dedup key. The field picker comes from the **organization's inventory** (`GET /mappings/key-sources`): each suggestion says whether the path is **mapped**, from the OCSF **catalog**, or an **envelope** label, and which vendors produce it; the paths of the chosen source's vendor rise to the top. A typed path that is not in the inventory gets a warning — the rule compiles, but may never resolve.
- **Join** (sequence) — summarizes the join paths of each leg and adds legs. In each **leg**: label, stream, the join path **of that source** (e.g., `normalized.user.name` in Okta, `normalized.actor.user.name` in Sophos), the filters, and the leg's own test against samples.
- **Window** — minimum number of events and window in seconds; in batch, the timestamp field (required whenever there is a window). In inflight, the window ranges from 10 s to 3600 s and uses the reception clock.
- **Detection** — status, OCSF severity, evaluation priority, suppression and, in inflight, sending the Detection to the SIEM (OCSF event 2004) and the per-cycle key cap.

### Create a rule {#criar-uma-regra}

1. Click **+ New rule**.
2. Name the rule and choose the **mode** (and, in inflight, the **type**).
3. Walk through the flow: source, filters, grouping, window, detection. Use **Test against samples** before saving.
4. Click **Create rule**. If something is missing, the corresponding node lights up and the **Before saving** panel points to the section.

In batch, the rule is evaluated on the next federated search; in inflight, starting with the next collection cycle.

### Edit a rule {#editar-uma-regra}

1. Click **Edit** on the rule's row. The editor opens with its flow already built.
2. Change what you need and click **Save changes**.

If the rule is enabled, the changes apply from the next federated search (batch) or the next collection cycle (inflight) — nothing is re-evaluated retroactively.

### Enable / Disable {#ativar--desativar}

In the actions button, choose **Enable** or **Disable**. Disabled rules are ignored during evaluation.

### Delete a rule {#excluir-uma-regra}

Click the actions button and choose **Delete**. Confirmation is requested before removal.

## Generated Detections {#detecções-geradas}

When a rule fires, a **Detection** is created with:

- **Source**: "correlation" (different from "scheduled_query" or "live_query").
- **Severity**: the one you chose when creating the rule.
- **Status**: starts as "open" — you triage it in [Detections](./detections.md).
- **Dedup key**: includes the grouping key, ensuring that events from the same group do not generate duplicates while suppression is active.
- **Count (`count`)**: starts at 1 and is incremented on each **new evaluation of the rule** that recurs on the same dedup key. It does **not** reflect how many events were correlated — for that, look at the events in the Detection's detail. See [Detections](./detections.md#deduplicação-e-supressão).

You see the Detections in **Detect → Detections**.

## Diagnosis: why the rule does not fire {#diagnóstico-por-que-a-regra-não-dispara}

Your rule is created and enabled, but it does not generate Detections. Here are the real causes, in order of frequency.

### 1. Wrong eval_mode {#1-eval_mode-errado}

You created the rule in `batch` mode but expected it to run in real time. Or you created it in `inflight` and expected it to run at the end of the federated search.

**Diagnosis:** open the rule. Check the `eval_mode` field (it may be in tabs or settings). Change it as needed.

- Batch runs only after a federated search finishes (you need to run a search manually).
- Inflight runs in the collection pipeline, per event, in real time.

### 2. Rule disabled {#2-regra-desabilitada}

The rule's `Status` is "Disabled" (gray). Disabled rules are not evaluated.

**Diagnosis:** in the rule list, look for the status icon. If it is gray, click actions → **Enable**.

### 3. Batch mode: no search executed {#3-modo-batch-nenhuma-busca-executada}

The rule is in batch, but you never ran a federated search that could trigger it.

**Diagnosis:** go to **Detect → Federated search**, run a search that covers the sources and period of interest, and wait for it to finish. The rule is evaluated at the end.

### 4. Where_json does not compile {#4-where_json-não-compila}

The `where` clause has a syntax or semantic error that makes it invalid. The rule is rejected at boot.

Possible reasons (look in the **application log** for the rejection message):
- `bad_json`: malformed JSON, or a numeric operator (gt/lt/gte/lte) with a non-numeric value, or `in`/`nin` without an array, or a missing `field`.
- `empty_where`: empty array or no clause at all (in inflight, an empty rule would fire on 100% of events).
- `unknown_op`: unrecognized operator (e.g., `"op": "match"`, which does not exist).
- `over_cap`: more than 10 clauses in one rule (inflight limit).

**Diagnosis:** open the rule and validate the JSON — use an online JSON validator if needed. Check the operators: they are only `eq`, `ne`, `contains`, `gt`, `lt`, `gte`, `lte` + `in`, `nin`, `exists` (inflight).

### 5. Batch mode: empty or invalid timestamp field {#5-modo-batch-campo-de-timestamp-vazio-ou-inválido}

You configured a window (`window_seconds > 0`) but left `timestamp_field` empty or pointing to a field that does not exist.

**Diagnosis:** open the rule. Check `timestamp_field` — is it filled in? If so, does it actually exist in the events of that source? Run an investigation / federated search to see a sample event and check the field path.

If the field is truly missing or empty, the **window is silently turned off** and the rule starts counting all events of the group present in the search result, with no time cutoff — this produces false positives, not a failure to fire, but it is a silent way for "your rule does not do what you expected".

### 6. Field pruned by the mapping (`raw_reduction`) {#6-campo-podado-pelo-mapeamento-raw_reduction}

The source is mapped with a `raw_reduction` block that **removes** or **shortens** the field your rule is trying to use. Note that the field may now have been deleted entirely, not just truncated.

**Diagnosis:** the `raw_reduction` block is **not editable in the visual mapping editor** — it lives in the JSON definition and is changed by whoever administers the platform. Ask for the current mapping definition and check whether your rule's field falls under any `drop`, `keep_only`, `max_bytes`, or `drop_nulls` spec. If it does, adjust the mapping or rewrite the rule over a field that survives pruning. See [DSL specification](../normalization/dsl-spec.md).

### 7. Path crosses an array {#7-path-atravessa-array}

A field in your `where` is inside a list, e.g., `raw.events.0.type`.

**Diagnosis:** check the data structure. If the field is inside an array (e.g., `events` is a list), the engine cannot navigate inside it. Use a top-level field, or group by a field that does not require entering the list.

### 8. Group_by_field does not resolve (inflight) {#8-group_by_field-não-resolve-inflight}

Inflight mode: you configured `group_by_field` pointing to a field that does not exist or is inside an array.

**Diagnosis:** each matched event produces a Detection using `group_by_field` as the key. If the field does not exist in the event, the Detection is not created — instead, you see a `group_by_unresolved` error in the logs. Check the field, or leave it blank (NULL) if you want one Detection per rule per cycle.

### 9. Absence: the observer was stopped {#9-ausência-o-observador-estava-parado}

An enabled absence rule that does not alert may be **held back on purpose**: the last tick did not find the observer heartbeat (worker stopped, rule outside the per-cycle cap, Redis unavailable during the flush) or the pinned source was backlogged. Check the `absence_unobservable` / `absence_source_lagging` counter in the rule's metrics and the state of the last tick. This is not "the source is silent"; it is "the engine could not assert anything".

## Limits and roadmap {#limites-e-roadmap}

### General limits {#limites-gerais}

- **Quota per organization**: there is a limit of rules per organization. If you get a 409 (Conflict) error, consult the administrator.
- **No complex filters**: `where` filters support simple operators: `eq`, `ne`, `contains`, `gt`/`lt`/`gte`/`lte`. For advanced logic (OR, NOT, wildcards), use [Federated search](./search.md) and analyze manually.

### Inflight-specific limits {#limites-específicos-do-inflight}

- **50 rules per cycle**: maximum number of inflight rules loaded and evaluated in a collection cycle. Loading sorts and cuts at the cap — **no offset, no cursor, and no rotation**. There are no waves and no queue: the **same** set runs every cycle and the excess rules are **never** evaluated; waiting does not fix it. **Which rules survive the cut is your decision**, through the rule's `eval_priority` field (order: `eval_priority` **descending**, `id` ascending as a tiebreaker). Every rule is born with `eval_priority = 0`, so with no priority set the cut falls back to history — the rules with the **lowest `id`**, that is, the oldest — and the rule you just wrote is the first to be left out. Raise its `eval_priority` to pin it — in the **Evaluation priority** field of the editor's Detection section, or through the rule's `PATCH` in the API. The worker emits a `warning` on every truncated cycle **naming the rules that were cut**, and the **Detect → Correlation** screen marks the row with the **Not evaluated** badge.
- **10 clauses per rule**: maximum number of predicates in the `where_json` of an inflight rule. A rule with 11 clauses is rejected at compile time.
- **500 comparisons per event (budget validated at boot)**: the product `INFLIGHT_MAX_RULES_PER_CYCLE × INFLIGHT_MAX_WHERE_CLAUSES` cannot exceed 500 — it is the matcher's maximum work on the hot path. **There is no runtime accumulator**: no rule is dropped because of another rule's clauses, and the clause cap is measured rule by rule (see the item above). The guard is at **boot** — raising the two caps beyond 500 in `.env` makes the application **fail to start**, with the error pointing to which one to reduce.
- **50 dedup keys per rule per cycle**: if a rule generates more than 50 variations (e.g., 100 different IPs in one cycle using `group_by_field="normalized.src_endpoint.ip"`), the first 50 generate Detections, the rest do not — but **all matches are still counted in the logs**. No event is lost. This usually indicates that `group_by_field` has very high cardinality (e.g., a unique ID per event). Adjust the rule or review the grouping.

:::note[What to do when you hit the caps]
- **Too many rules?** Raise the `eval_priority` of the ones that need to run (the editor's **Evaluation priority** field, or `PATCH` in the API) — they move ahead in the cut, and the others remain saved and visible. Then review which ones still make sense and disable the less important ones.
- **Too many clauses?** Simplify the `where` logic — combine predicates or use more specific fields.
- **Too many dedup keys?** Review `group_by_field` — it may be too granular. E.g., if you group by `user.id` and have thousands of users per cycle, each generates a different key. Consider grouping by `user.department` or leaving it blank (one Detection per rule).
:::

### Roadmap {#roadmap}

- **Batch**: continuous trigger in the pipeline (inflight already covers this). Its own schedule (without needing to run a manual search).
- **Type**: ORDERED sequence (A → B → C; v1 of the `sequence` type is a set, with no order), aggregations (sum, average), custom SQL rules.
- **Batch: no `timestamp_field`**: automatic fallback to the ingestion timestamp (today the window is silently turned off).

## Step by step {#passo-a-passo}

### Create a rule to detect brute force {#criar-uma-regra-para-detectar-brute-force}

1. Open **Detect → Correlation**.
2. Click **+ New rule**.
3. Fill in:
   - **Name**: "SSH brute force"
   - **Description**: "Multiple failed SSH connections from the same IP"
   - **Grouping field**: `normalized.src_endpoint.ip`
   - **Minimum threshold**: 10
   - **Time window**: 300 (5 minutes)
   - **Timestamp field**: `event.timestamp` (without it, the 5-minute window is not applied)
   - **Filters**: add `event.action eq "ssh_login_failed"`
   - **Severity**: High
   - **Suppression**: 3600

4. Click **Save**.

5. Open **Detect → Federated search** and run a search that covers the sources and the period of interest.

When that search finishes, the rule is evaluated over its results: if there are 10 or more SSH failures from the same IP within a 5-minute window, a Detection is created. Repeat the search whenever you want to re-evaluate — the rule does not run on its own.

### Review and triage a generated Detection {#revisar-e-triagem-de-uma-detecção-gerada}

1. Open **Detect → Detections**.
2. Filter by status "open".
3. Click a Detection with `source = "correlation"`.
4. In the detail, see the rule that generated it and the events that triggered it.
5. Change the status to "acknowledged" (investigating) or "closed" (resolved/false positive).

### Tune a rule that generates many false positives {#ajustar-uma-regra-que-gera-muitos-falsos-positivos}

1. Open **Detect → Correlation**.
2. Click edit on the problematic rule.
3. **Check the timestamp field first.** If it is empty, the window is not being applied and the rule counts all events of the group in the search result — this is the most common cause of false positives. Fill it in with a field that exists in the events of that source.
4. Increase `min_count` (e.g., from 5 to 10).
5. Or reduce `window_seconds` to require a higher concentration in less time.
6. Or add a more specific filter to the `where` clause.
7. Click **Save**. The changes apply from the next federated search.

## Next steps {#próximos-passos}

- **Want to triage the generated Detections?** Go to **Detect → Detections** ([Detections](./detections.md)).
- **Want your rules to run?** Run a **Detect → Federated search** ([Federated search](./federated-search.md)) — it is what triggers the evaluation of enabled rules.
- **Want to see all events?** Search in the destination that received them. See [where to search events](./search.md).
