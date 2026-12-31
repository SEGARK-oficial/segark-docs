---
sidebar_position: 4
title: Mapping operators reference
description: Catalog of the operators available in the mapping editor — what each one does, when to use it, and what happens when a conversion fails.
---

# Mapping operators reference

Operators are the transformations you apply to each field when building a normalization mapping. They convert the value the vendor sends (a date as text, a "true"/"false", a score from 0 to 1) into the format CentralOps expects for search and correlation.

You use these operators in the **mapping editor**, inside the **Normalize -> Mappings** menu, when defining how each source field becomes a normalized field.

## When to use it {#quando-usar}

- **Onboarding a new vendor.** You added an integration and the events arrive with dates as text, severity as a string, and scores on a different scale. Use the conversion operators to bring everything to the standard before saving the mapping.
- **Events falling into the quarantine queue.** In **Normalize -> Quarantine** you see events rejected because a field could not be converted (e.g., an invalid date). This page helps you identify which operator was involved and how to adjust the rule.
- **Refining an existing mapping.** A vendor's alerts have mixed-case text, extra spaces, or lists with repeated items, getting in the way of filters and groupings. Use operators such as lowercase, trim whitespace, or remove duplicates to make the data consistent.

## What happens when a conversion fails {#o-que-acontece-quando-uma-conversão-falha}

When an operator cannot convert a value (for example, a date in an invalid format or text where a number was expected), the event is sent to the **quarantine queue** with the reason for the failure. It is not discarded: you can review and reprocess these events in **Normalize -> Quarantine** after fixing the mapping.

Throughout this page, "goes to quarantine" means exactly that — the event is held and visible on the Quarantine screen until you adjust the rule and reprocess.

:::tip[How to test before saving]
The mapping editor lets you test a rule's result against sample events before publishing. Use this test to confirm that the conversion produces the expected value and does not send events to quarantine.
:::

---

## Value conversion operators {#operadores-de-conversão-de-valor}

They convert a value from one type to another (text, number, date, list, yes/no). They are the most used category day to day.

### Text date -> internal date (`iso_to_epoch`) {#data-em-texto---data-interna-iso_to_epoch}

Converts a date/time in text (ISO-8601 format, such as `2026-04-27T12:30:00Z`) to the internal time format used by CentralOps: **milliseconds since 1970**, which is how OCSF defines the `timestamp_t` type. That is 13 digits, not 10.

| Situation | Result |
|----------|-----------|
| `2026-04-27T12:30:00Z` | converted to the corresponding internal time |
| Date with timezone, e.g. `...+05:00` | correctly adjusted to the given timezone |
| Vendor already sends a number in **milliseconds** | kept as is |
| Vendor already sends a number in **seconds** | multiplied by 1000 |
| Empty field | goes to quarantine (set a default value before the conversion to handle absence) |

**How CentralOps tells seconds from milliseconds.** When the vendor delivers the time already as a number, there is no way to know the unit from the type — CrowdStrike sends seconds, CloudWatch sends milliseconds. CentralOps uses the threshold of `100.000.000.000` (10<sup>11</sup>): below it the value is read as seconds and multiplied by 1000; from it upward it is already considered milliseconds. The threshold is safe at both ends — as seconds it equals the year 5138, and as milliseconds March 1973.

**Mind the timezone.** If the vendor sends the date without a timezone (e.g., `2026-04-27T12:30:00`), CentralOps assumes UTC. If the vendor operates in another timezone, align this with the platform administrator to avoid shifted times.

### Internal date -> text date (`epoch_to_iso`) {#data-interna---data-em-texto-epoch_to_iso}

Does the reverse: converts the internal time (milliseconds) back to ISO-8601 text with the `Z` suffix. It uses the **same** threshold rule as `iso_to_epoch`, so a value in seconds is also interpreted correctly and the round trip between the two operators closes.

| Situation | Result |
|----------|-----------|
| Internal time | `2026-04-27T12:30:00Z` |
| Empty field | goes to quarantine |

If the vendor sends a time in text that cannot be interpreted (e.g., `not-a-number`), the event goes to quarantine.

### Any value -> text (`to_str`) {#qualquer-valor---texto-to_str}

Converts any filled-in value to text. Useful when a numeric field needs to become text for search or display.

| Situation | Result |
|----------|-----------|
| Number `42` | `"42"` |
| List `[1, 2, 3]` | `"[1, 2, 3]"` |
| Empty field | goes to quarantine |

### Value -> integer (`to_int`) {#valor---número-inteiro-to_int}

Converts text or a decimal number to an integer.

| Situation | Result |
|----------|-----------|
| Text `"42"` | `42` |
| Decimal `42.7` | `42` (cuts off the decimal part, does not round) |
| Already an integer | kept |
| Text with no number, e.g. `"not-a-number"` | goes to quarantine |

**Note.** A yes/no field cannot be converted directly to an integer. If you need to turn yes/no into `1`/`0`, use the rule's own value map (associating, for example, `true` with `1` and `false` with `0`).

### Value -> yes/no (`to_bool`) {#valor---simnão-to_bool}

Converts text or a number to a true/false value.

| Input | Result |
|---------|-----------|
| `true`, `1`, `yes`, `y` (case-insensitive) | true |
| `false`, `0`, `no`, `n`, empty | false |
| Non-zero number | true |
| Number `0` | false |
| Ambiguous text, e.g. `"maybe"` | goes to quarantine |

### Score 0–1 -> percentage 0–100 (`score_to_percent`) {#pontuação-01---percentual-0100-score_to_percent}

Converts a score on the 0 to 1 scale (e.g., an alert's confidence) to a percentage from 0 to 100.

| Situation | Result |
|----------|-----------|
| `0.75` | `75` |
| Value already between 0 and 100 | kept |
| Value out of range, e.g. `150` | goes to quarantine |
| Empty field | stays empty (no error) |

**Note.** Check the vendor's scale first. If it already sends the score from 0 to 100, do not apply this conversion — it expects values between 0 and 1 and would reject the value.

### Lowercase text (`lowercase`) and uppercase (`uppercase`) {#texto-em-minúsculas-lowercase-e-maiúsculas-uppercase}

They standardize text case. Very useful to keep searches and groupings consistent (e.g., `HTTP`, `Http`, and `http` become a single value).

| Operator | `HTTP` becomes | Empty field |
|----------|-------------|-------------|
| Lowercase | `http` | stays empty |
| Uppercase | `HTTP` | stays empty |

Applying it to a value that is not text (a number, for example) sends the event to quarantine.

### Trim whitespace at the ends (`trim`) {#remover-espaços-nas-pontas-trim}

Removes whitespace at the start and end of the text. Inner spaces are not affected.

| Situation | Result |
|----------|-----------|
| `"  exemplo  "` | `"exemplo"` |
| Empty field | stays empty |

### Wrap in a list (`to_array`) {#envolver-em-lista-to_array}

Turns a single value into a one-item list. If the value is already a list, it keeps it as is. Useful for OCSF fields that always expect a list.

| Situation | Result |
|----------|-----------|
| `"exemplo"` | `["exemplo"]` |
| `["a", "b"]` | `["a", "b"]` |
| Empty field | empty list `[]` |

### Remove duplicates (`dedup`) {#remover-duplicados-dedup}

Removes repeated items from a list, preserving the order of the first occurrence.

| Situation | Result |
|----------|-----------|
| `[1, 2, 1, 3]` | `[1, 2, 3]` |
| Empty list | empty list |
| Empty field | stays empty |

**Note.** For lists of simple values (texts, numbers), removal works normally. For lists of composite items, prefer the list-building rule (described further below), which offers fine control over which field to deduplicate by.

### Sophos MITRE tactics -> OCSF format (`mitre_tactic_to_ocsf`) {#táticas-mitre-do-sophos---formato-ocsf-mitre_tactic_to_ocsf}

Converts the MITRE tactics in the format the Sophos integration sends to the OCSF format used by CentralOps.

| Situation | Result |
|----------|-----------|
| Tactics in Sophos format | converted to OCSF format |
| Items with no tactic filled in | silently discarded |
| Incomplete items (missing identifier or name) | goes to quarantine |
| Empty field | stays empty |

**Note.** This operator is specific to the Sophos integration's format. If another vendor sends MITRE tactics in a different format, it does not apply — talk to the platform administrator about support for that vendor's format.

### MITRE ATT&CK IDs -> OCSF format (`mitre_ids_to_ocsf`) {#ids-mitre-attck---formato-ocsf-mitre_ids_to_ocsf}

Converts a list of MITRE ATT&CK identifiers, such as `T1059.004`, `T1071`, and `TA0011`, into OCSF attack objects. A technique with a sub-technique becomes `technique` + `sub_technique`; a tactic becomes `tactic`. Only the identifier is filled in: the name is not made up.

| Situation | Result |
|----------|-----------|
| `T1059.004` | technique `T1059` and sub-technique `T1059.004` |
| `TA0011` | tactic `TA0011` |
| Identifier outside the format | discarded (the rest of the list is converted) |
| Repeated identifier | comes out once |
| Empty field | stays empty |

---

## Condition operators {#operadores-de-condição}

They let you apply a rule only when a condition is met. If the condition is false, the rule is ignored for that event. Use them when a field should only be filled in certain cases (e.g., set the traffic direction only when the vendor says it is outbound).

### Field exists (`exists`) {#campo-existe-exists}

True when the source field is filled in (not empty). Useful for copying a value only when it actually comes in the event.

- An empty list or object counts as "exists".
- A missing or empty field counts as "does not exist".

### Field equals (`equals`) {#campo-é-igual-a-equals}

True when the source field is exactly equal to a value you define.

- The comparison is type- and case-sensitive: `"Outbound"` is different from `"outbound"`, and the number `3` is different from the text `"3"`.
- If the field is empty, the condition is false.

### Field is in a list (`in`) {#campo-está-em-uma-lista-in}

True when the field's value is one of the values in a list you define (e.g., severity `critical` or `high`).

- The order of the values in the list does not matter.
- If the field is empty, the condition is false.
- The list of values is fixed, defined in the rule itself.

### Negation (`not`) {#negação-not}

Inverts a condition: the rule applies when the inner condition is false. For example, "fill in the traffic direction only when it is not `unknown`".

Avoid chaining negations inside negations — it becomes hard to read. Prefer rewriting the condition directly.

---

## Preprocessing operator {#operador-de-pré-processamento}

Runs once per event, before the other rules, to prepare data that is "wrapped" inside a field.

### Parse JSON text (`json_parse`) {#interpretar-texto-json-json_parse}

Some vendors send part of the alert as JSON text inside a single field. This operator parses that text and exposes the inner fields so you can map them normally in the following rules.

When configuring, you indicate:

| Field | What it is for |
|-------|----------------|
| Source field | where to extract the JSON text from within the raw event |
| Target | where to store the parsed result, for use in the following rules |
| Tolerant mode | when on, texts with errors are silently ignored; when off, an invalid text sends the event to quarantine |

**Behavior:**

- Empty field at the source: nothing is parsed, it stays empty.
- Valid JSON text: the inner fields become available to the rules.
- Malformed text: goes to quarantine (or is ignored, if tolerant mode is on).
- Events with a very large JSON payload are automatically rejected as a platform safeguard, even in tolerant mode. This limit is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

**Recommendations:**

- Turn on tolerant mode for vendors with occasional encoding problems, so you do not quarantine events because of an isolated record.
- If you use more than one preprocessing step in the same mapping, give each one a different target to avoid conflicts.

---

### Read `key=value` pairs (`kv_parse`) {#ler-pares-chavevalor-kv_parse}

Many appliances send logs like this: `srcip=10.0.0.1 action="deny" msg="port closed"`. This operator splits the pairs and stores each one as a field.

- Quotes are optional.
- If a key appears twice, the first one applies.
- Keys that start with `_` are ignored.
- The limit is 512 pairs and 1 MiB per event, even in tolerant mode. Above that, the event goes to quarantine.

### Read the FortiGate time (`fortios_time`) {#ler-a-hora-do-fortigate-fortios_time}

Works out the event time from the FortiGate fields: `eventtime` or, without it, `date`, `time`, and `tz`. Without `tz`, it uses the zone set on the [syslog source](../integrations/syslog-receiver.md#cadastrar-uma-fonte). If the time cannot be worked out, it stays empty and the next rule in the mapping applies.

---

## Rule types {#tipos-de-regra}

Besides the operators above, a rule can be one of these types.

### Simple rule (single value) {#regra-simples-valor-único}

This is the default type. It fills a normalized field with a single value (text, number, date, yes/no), optionally applying a conversion.

### List-building rule (`array_builder`) {#regra-de-construção-de-lista-array_builder}

A special type for building lists of OCSF observables (IP addresses, emails, hashes, etc.) from several sources in a single rule.

For each item in the list you define the name and type of the observable, where to extract the value from, and optionally:

- **Ignore empty** — does not include items whose source value is empty (on by default).
- **Expand** — when the source is a list, generates one observable per element.
- **Remove duplicates by field** — avoids repeated observables.

Items of this rule type never send the event to quarantine because of a missing value: empty values simply do not enter the list.

For a complete step-by-step, see the [observables-building recipe in the cookbook](cookbook.md).

---

## How to find the right operator {#como-encontrar-o-operador-certo}

| You need to... | Use | Category |
|-----------------|-----|-----------|
| Fix/convert a text date to the internal time | `iso_to_epoch` | conversion |
| Convert internal time to ISO text | `epoch_to_iso` | conversion |
| Turn a number into text for search | `to_str` | conversion |
| Ensure the value is an integer | `to_int` | conversion |
| Interpret `true`/`false` as yes/no | `to_bool` | conversion |
| Convert a 0–1 score to a 0–100 percentage | `score_to_percent` | conversion |
| Standardize upper/lower case for search | `lowercase` / `uppercase` | conversion |
| Remove whitespace at the ends | `trim` | conversion |
| Wrap a single value in a list | `to_array` | conversion |
| Remove repeated items from a list | `dedup` | conversion |
| Convert Sophos MITRE tactics to OCSF | `mitre_tactic_to_ocsf` | conversion |
| Convert MITRE ATT&CK IDs (T1059.004, TA0011) to OCSF | `mitre_ids_to_ocsf` | conversion |
| Apply the rule only if the field exists | `exists` | condition |
| Apply the rule only if the field equals a value | `equals` | condition |
| Apply the rule only if the field is in a list | `in` | condition |
| Apply the rule only if a condition is NOT met | `not` | condition |
| Parse a JSON text embedded in the event | `json_parse` | preprocessing |
| Split `key=value` pairs | `kv_parse` | preprocessing |
| Work out the time of a FortiGate event | `fortios_time` | preprocessing |
| Build a list of OCSF observables | `array_builder` | rule type |
