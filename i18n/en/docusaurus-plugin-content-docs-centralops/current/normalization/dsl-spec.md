---
sidebar_position: 2
title: Mapping editor — field reference
description: What each option in the mapping editor does and when to use it — translate a vendor's fields into the OCSF standard straight from the interface.
---

# Mapping editor — field reference

The mapping editor is where you teach CentralOps to translate a vendor's events into the platform's single standard (OCSF). Each rule you create says: "take this field from the original event and write it to this standardized field", applying conversions along the way (text to number, date time zone, translation tables, etc.).

You edit mappings in the interface, without writing infrastructure code. The path is:

- The **Normalize -> Mappings** menu to view and edit all mappings.
- Or, from a specific connector, in **Collect -> Integrations**, open the integration and go to its mapping section.

Each mapping has a list of **rules**. Each rule writes one field of the normalized event. You build the rules in the editor and validate the result before saving.

## When to use {#quando-usar}

Open the mapping editor when:

- **A new vendor went into production and the fields arrive "raw".** You need to point out which of the product's fields become severity, time, source IP, user, etc., so the events reach the destinations correctly, which is where you later search for the event (your SIEM, data lake or bucket).
- **The vendor sends severity as text and the standard expects a number.** E.g.: the product sends `high`, `medium`, `low` and OCSF needs `4`, `3`, `2`. You create a translation table in the rule (see [Translation table](#tabela-de-tradução-value_map)).
- **Important events are landing in Quarantine because a critical field is missing.** You mark the field as required so that any event without it is isolated for review instead of going through half-filled (see [Required field](#campo-obrigatório-required)).
- **The vendor renamed a field or started sending the same information in different places.** You add fallback sources to the same rule (see [Fallback sources](#fontes-alternativas-fallback_source)).

## Before you start: validate before saving {#antes-de-começar-validar-antes-de-salvar}

Whenever you finish building or adjusting rules, run the **validation (dry-run)** inside the editor before saving. It applies the mapping to sample events and shows, field by field, what each rule would produce. Use it to check that severities, times and other fields come out as you expect. When you are satisfied, save the new version of the mapping — the version history is recorded and can be compared.

---

## Structure of a rule {#estrutura-de-uma-regra}

Each rule answers two questions: **where the value comes from** and **where it goes**. The other options are transformations applied along the way.

| Option on the rule | What it does | Required? |
|----------------|-----------|--------------|
| Target field (`target`) | Which standardized field the value goes to | Yes |
| Source field (`source`) | Which field of the original event the value comes from | Yes* |
| Fixed value (`const`) | A constant value, the same for every event | Yes* |
| Default value (`default`) | What to use when the source comes back empty | No |
| Conversion before translation (`pre_cast`) | Converts the type before looking up the translation table | No |
| Translation table (`value_map`) | Replaces the vendor's values with the standard values | No |
| Type conversion (`type_cast`) | Converts the final format (date, number, text) | No |
| Required field (`required`) | Isolates the event if this field comes back empty | No |
| Fallback sources (`fallback_source`) | Other fields to try if the main one comes back empty | No |
| Condition (`when`) | Only applies the rule if a condition is true | No |
| Expected default (`expected_always_default`) | Flags that it is normal for this field to always fall back to the default value | No |

\* Every rule needs **a source field OR a fixed value** — never both at the same time.

---

### Target field (`target`) {#campo-de-destino-target}

**What it is:** the standardized (OCSF) field this rule fills in.

**How to enter it:** the field's path separated by dots, for example:

- `normalized.class_uid`
- `normalized.finding_info.title`
- `normalized.device.name`

**Remember:** the target field is never left blank.

---

### Source field (`source`) {#campo-de-origem-source}

**What it is:** the field of the original event (as the vendor sent it) that the value is read from.

**How to enter it:** the field name. It can be a simple field, a nested field or a lookup expression:

| Example | What it picks up |
|---------|------------|
| `severity` | a simple field at the root of the event |
| `device.name` | a field inside another |
| `createdAt \|\| raisedAt` | tries `createdAt`; if empty, uses `raisedAt` |

**Behavior:**

- If the source comes back empty, the rule moves on to the **default value** (if any).
- An empty list counts as a filled-in value — it is not the same as empty.

#### Advanced expressions (full JMESPath) {#expressões-avançadas-jmespath-completo}

The source field is not limited to the three formats above. It is a full
**[JMESPath](https://jmespath.org/)** expression, and the engine restricts nothing:
filters, functions, pipes and multiselects all work.

This matters in practice because vendors use markers for "empty field"
instead of omitting the field. Windows, for example, sends `-` and `0x0`:

| Expression | What it is for |
|-----------|----------------|
| `[data.win.eventdata.param2][?@!='-']\|[0]` | ignores the value when Windows sends `-` (empty) |
| `([data.win.eventdata.subStatus][?@!='0x0'&&@!='0x00000000']\|[0]) \|\| data.win.eventdata.status` | uses `subStatus` only if it is meaningful; otherwise falls back to `status` |
| `to_number(data.win.eventdata.ipPort)` | converts text to a number within the expression itself |

Other useful functions: `length()`, `join()`, `sort_by()`, `keys()`, `contains()`.
The [official JMESPath specification](https://jmespath.org/specification.html)
applies in full.

:::caution[Advanced expressions cost performance]
Only simple paths of the `a.b.c` kind (ASCII letters, digits and `_`) use the fast
resolver. **Any** filter, pipe or function falls back to the full JMESPath
interpreter — which has been measured at 64% of normalization time in one
large mapping.

Use the advanced forms where they pay off (like the `-` filter above, which a simple
path cannot express) and prefer `a.b.c` when both work. In a mapping with more than 100 rules, the difference is noticeable.
:::

#### Reading the preprocessing result (`_`) {#ler-o-resultado-do-pré-processamento-_}

A source that **starts with `_`** does not read the original event: it reads the result of the
**preprocessing** (`preprocess`) steps. Use it when the value has to be
extracted first — for example, a JSON embedded inside a text field.

This is a CentralOps convention, not a JMESPath one.

```json
{ "target": "normalized.device.name", "source": "_parsed.hostname" }
```

> **Source or fixed value, never both.** Each rule uses **either** a source field **or** a fixed value. If you fill in both, validation reports an error (see [When something goes wrong](#quando-algo-dá-errado)).

---

### Fixed value (`const`) {#valor-fixo-const}

**What it is:** a constant value, written the same in every event from that vendor — without reading anything from the original event.

**When to use:** for OCSF fields that are always the same for a vendor. For example, the event's class code, or a fixed label such as `Detection Finding`.

**Behavior:** the fixed value still goes through the **default value**, **translation table** and **type conversion** steps, if you configure them.

---

### Default value (`default`) {#valor-padrão-default}

**What it is:** what to write when the source (or the fixed value) comes back empty.

**Behavior:**

- If the value was empty, it becomes the default value.
- If the value came back filled in, the default is ignored.

It is the first thing applied after reading the source.

---

### Conversion before translation (`pre_cast`) {#conversão-antes-da-tradução-pre_cast}

**What it is:** a type conversion applied **before** looking up the translation table.

**When to use:** the vendor sends the value in one type, but your translation table uses another. Classic example: the product sends severity as a number (`0` to `10`), but your table's keys are text (`high`, `medium`, `low`). You convert the number to text before the lookup.

The available conversion types are in the [Operators reference](operators-reference.md#operadores-de-conversão-de-valor).

---

### Translation table (`value_map`) {#tabela-de-tradução-value_map}

**What it is:** a table that replaces the vendor's values with the values the standard requires.

**When to use:** the vendor sends categories as text and OCSF expects numeric codes — the most common case is severity.

| Vendor value | Standardized value |
|---------------------|-------------------|
| `critical` | `5` |
| `high` | `4` |
| `medium` | `3` |
| `low` | `2` |
| `info` | `1` |

**Behavior:**

- If the input value is in the table, it uses the translated value.
- If it is not, the value passes through unchanged (or falls back to the **default value**, if you set one).
- The text lookup is case-insensitive — `high` and `HIGH` are treated the same.

---

### Type conversion (`type_cast`) {#conversão-de-tipo-type_cast}

**What it is:** the conversion of the value's final format, applied last.

**Usage examples:**

- Convert a date in text (ISO) to the standard's time format.
- Force a text to uppercase.
- Convert a numeric text into a number.

The available conversion types are in the [Operators reference](operators-reference.md#operadores-de-conversão-de-valor).

---

### Required field (`required`) {#campo-obrigatório-required}

**What it is:** marks the field as indispensable. If the final value comes back empty, the whole event is isolated for review.

**When to use:** for OCSF fields that cannot be missing — for example the event time or the finding identifier. By marking it as required, any event without that field goes to **Quarantine** instead of moving on incomplete, which avoids "broken" alerts on the operations screens.

**What happens when it is missing:** the event shows up in **Normalize -> Quarantine**, with the reason indicating that a mapping field was missing. From there you review the event, fix the mapping and reprocess.

---

### Fallback sources (`fallback_source`) {#fontes-alternativas-fallback_source}

**What it is:** a list of other fields to try, in order, if the main source field comes back empty.

**When to use:** the vendor puts the same information in different fields depending on the event type, or renamed the field between versions. You list the alternatives and the platform tries them one by one.

**Behavior:**

1. Tries the main source field.
2. If it comes back empty, tries the first alternative.
3. Keeps going until it finds a filled-in value.
4. If all come back empty, uses the **default value**.

---

### Condition (`when`) {#condição-when}

**What it is:** a filter that makes the rule run **only when** a condition is true.

**When to use:** you only want to fill in a field on certain events. For example, write the sender's email only when the event really has a sender.

**Behavior:** if the condition is not met, the rule is **skipped** entirely — the target field is left unwritten (unlike writing an empty value).

The available conditions are in the [Operators reference](operators-reference.md#operadores-de-condição).

---

### Expected default (`expected_always_default`) {#padrão-esperado-expected_always_default}

**What it is:** an informational flag. It says that it is normal for this field to always fall back to the default value, because the vendor simply does not provide that information.

**When to use:** during validation, the platform warns when a rule is always using the default value (a sign that it may be misconfigured). If you know this is expected — the vendor does not have that data — check this option so the warning does not appear.

**Important:** this flag does not change the rule's result. It only silences the validation warning for known cases.

---

## Preparation steps (preprocess) {#etapas-de-preparação-preprocess}

Some vendors deliver part of the information "wrapped" — for example, a text field that actually contains another event in JSON format. **Preparation steps** run once per event, before any rule, to "unwrap" that content and make it available for the rules to read.

Today, the available preparation operation is reading a text field that contains JSON, turning it into navigable fields. After preparation, your rules can point to the fields inside that content.

| What you enter | Meaning |
|--------------------|-------------|
| The operation | Which preparation to apply (currently, read JSON text) |
| The source field | Where the wrapped content comes from, in the original event |
| The internal destination | Where to store the result for the rules to use |
| Error tolerance | If on, malformed content is silently ignored instead of failing |

The available preparation operations are in the [Operators reference](operators-reference.md#operador-de-pré-processamento).

---

## Raw event reduction (`raw_reduction`) {#redução-do-evento-bruto-raw_reduction}

Every delivered event carries, besides the normalized event (OCSF), a copy of the payload the vendor sent. This copy is useful for forensics — and it is also most of the volume you pay for at the destination.

The `raw_reduction` block prunes that copy. It is a **sibling** of the rules (it sits at the same level as `preprocess` and `rules`) and runs **after** all the rules have already read the full payload, so normalization never loses fidelity because of the pruning.

| Operation | What it does |
|---|---|
| `max_bytes` | Shortens a long text to N bytes. The JSON stays valid — only the value gets smaller. |
| `max_items` | Keeps only the first N items of a list. |
| `drop` | **Removes the entire field.** Use it on what became junk after extraction. |
| `keep_only` | Keeps only the listed children under the path and removes the rest — including fields the vendor adds in the future. |
| `drop_nulls` | Removes all null-valued fields, at any depth. It is global: it takes no path. |

A path can traverse lists with `[]`: `alerts[].evidences` applies the operation to the `evidences` field of **each** item in the `alerts` list.

### Example {#exemplo}

```json
{
  "raw_reduction": [
    { "path": "rawData.lineage", "drop": true },
    { "path": "full_log", "max_bytes": 16384 },
    { "path": "alerts[].evidences", "drop": true },
    { "drop_nulls": true }
  ]
}
```

This is the pattern the factory mappings use: discard the subtrees that preprocessing already extracted (they become pure duplicates), shorten the giant texts and clean up null fields.

:::note[Where this block is edited]
The `raw_reduction` **does not appear in the visual mapping editor** — it lives in the JSON definition, changed by whoever administers the platform. If a field you expected disappeared from the raw payload, this is where to check.
:::

:::tip[Pruning per mapping vs. dropping per route]
The `raw_reduction` removes what is junk for **all destinations** — it is knowledge about the vendor. To decide whether a specific destination receives the raw payload or not (the data lake wants it, the volume-billed SIEM may not), use the **Drop the raw event** option on the routing rule. See [Routing](../outputs/routing.md).
:::

---

## In what order transformations happen {#em-que-ordem-as-transformações-acontecem}

For each rule, the platform applies the options in this order:

1. **Reads the source** (or uses the fixed value).
2. **Default value** — if it comes back empty, uses the default.
3. **Conversion before translation** — adjusts the type for the table.
4. **Translation table** — replaces the value with the standardized one.
5. **Type conversion** — adjusts the final format.
6. **Writes** to the target field.

Knowing this order helps you understand why, for example, the number-to-text conversion has to come **before** the severity translation table.

---

## Building observable lists {#construir-listas-de-observáveis}

There is a special type of rule for building **observable lists** (IPs, emails, hashes, etc.) from several event fields at once. Instead of one rule per item, you describe each observable you want to extract and the platform builds the list.

For each item you enter:

| What you enter | Meaning |
|--------------------|-------------|
| Name and type | How to identify the observable (e.g.: "IP address", "email address") |
| The source field | Where to read the value in the event |
| Expand list | If the field is already a list (e.g.: several recipients), generates one observable per item |

At the rule level you can also:

- **Omit empties** — does not create observables without a value.
- **Remove duplicates** — discards repeats, keeping the first occurrence.

For a step-by-step walkthrough, see the [Cookbook](cookbook.md) and the [Use cases](use-cases.md).

---

## When something goes wrong {#quando-algo-dá-errado}

You discover mapping problems at two moments.

### When saving (problem in the rule definition) {#ao-salvar-problema-na-definição-da-regra}

If a rule is badly built, the platform **blocks saving** and shows a validation warning on the editor screen, indicating which rule or field has the error. The most common cases are:

- The source field expression is written invalidly.
- A type conversion name does not exist.
- The rule has a source field **and** a fixed value at the same time.
- A required field is missing from the rule itself.

**What to do:** fix the rule pointed out by the warning and run the validation again before saving. You always reach the editor through **Normalize -> Mappings** (or through the integration's mapping section in **Collect -> Integrations**).

### When processing events (problem with a real event) {#ao-processar-eventos-problema-com-um-evento-real}

Even with the mapping saved and valid, a specific event can fail — for example, a required field came back empty, or a value could not be converted (text where a number was expected). In these cases the event goes to **Quarantine**.

**What to do:**

1. Open **Normalize -> Quarantine** to see the isolated events and the reason for each.
2. Use the reason to identify which rule needs adjusting (required field, conversion, etc.).
3. Fix the mapping in the editor and reprocess the isolated events.

For a detailed guide, see [Troubleshooting](troubleshooting.md).
