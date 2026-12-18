---
sidebar_position: 6
title: Troubleshoot mapping problems
description: A symptom-based guide to diagnose and fix events that fail to be normalized, straight from the CentralOps interface.
---

# Troubleshoot mapping problems

When a vendor's event cannot be normalized, CentralOps sends it to **Quarantine** and records the reason. This page is a symptom-based guide: you start from the error message that appears on screen and follow it to the fix, always through the platform's interface.

You never need a terminal or an external text editor. Every mapping change is made in the platform's **mapping editor**, in **Normalize -> Mappings**, which offers preview and expression testing right on screen before you save.

## When to use {#quando-usar}

- **Events disappearing from the Dashboard.** You notice that a vendor stopped showing up in the panels and suspect the events are being blocked at normalization — start with **Quarantine**.
- **After publishing a new mapping version.** You adjusted a vendor's rules and, right after, the quarantine count spiked. Use the rollback guide below.
- **Periodic coverage review.** During weekly triage, you open the **Drift** screen to see which of the vendor's fields are still not being used in investigations.

## Where errors show up {#onde-os-erros-aparecem}

| Screen (menu) | What it shows |
|-------------|------------------|
| **Normalize -> Quarantine** | Events that failed to map. The reason column carries the error message that names each symptom below. |
| **Normalize -> Drift** | Fields sent by the vendor that your mapping does not use yet. |
| **Overview -> Pipeline health** | An overview of how much of each source is being successfully normalized. |
| **Normalize -> Mappings** | The editor where you fix the rules, preview the result and publish a new version. |

:::tip[Before editing]
In the mapping editor (**Normalize -> Mappings**), use the expression preview to validate a field's path against a sample event **before** saving. This way you confirm whether the field exists and how it arrives, without leaving the interface.
:::

---

## Events in quarantine due to mapping failure {#eventos-em-quarentena-por-falha-de-mapeamento}

When an event shows up in **Normalize -> Quarantine** with a mapping-related reason, open the event to see the full message. The most common symptoms are below.

### "Required field resolved to empty" {#campo-obrigatório-resolveu-para-vazio}

Message in the reason column: the event required a mandatory field (for example, the event time) and that field came back empty.

**What usually causes it:**

- The vendor did not send the field, or sent it blank.
- The rule is pointing to a field name that does not exist in that event type.
- The type conversion rejected an invalid value (for example, trying to turn `"abc"` into a number).

**How to diagnose:**

1. Open a sample of the event on the Quarantine screen itself and check that the field really exists in what the vendor sent.
2. In the mapping editor, use the expression preview to test the field's path against that sample.

**How to fix, in the mapping editor:**

| Situation | Adjustment to the rule |
|----------|-----------------|
| The field is sometimes absent | Set a **default value** for the rule. |
| The vendor uses different names for the same data | Configure one or more **fallback fields** (the rule tries the next one when the first comes back empty). |
| The value arrives in an incompatible type | Add a **type conversion** or a **value map** before the required rule. |
| The field really is optional | **Remove the required flag** from the rule. |

### "Invalid time" {#horário-inválido}

Message in the reason column: the time rule received a date/time value but could not interpret it — usually because the vendor uses a nonstandard format or time zone.

**How to diagnose:**

1. See how the time arrives in the event sample (format, time zone, decimal places).
2. Confirm whether it is a recognizable date/time format.

**How to fix, in the mapping editor:**

- **Nonstandard time zone or whitespace:** adjust the rule to clean the value before converting it to a time.
- **The vendor sends the time in milliseconds:** confirm the unit in the sample. Handling times in milliseconds may require a specific adjustment — if you cannot find the option in the editor, record the case and talk to the platform administrator to evaluate a mapping adjustment.
- **Completely nonstandard format:** document the case and talk to the platform administrator; a specific treatment for that vendor may be needed.

### "Non-numeric text in numeric field" {#texto-não-numérico-em-campo-numérico}

Message in the reason column: a rule expected a number, but the vendor sent text such as `"N/A"` or `"unknown"`.

**How to diagnose:**

1. See how often this happens — the **Drift** screen helps you understand the distribution of that field's values.
2. Decide whether the event should use a default value or be ignored in these cases.

**How to fix, in the mapping editor:**

| Situation | Adjustment to the rule |
|----------|-----------------|
| The invalid text appears rarely | Set a numeric **default value**. |
| The vendor uses fixed labels (`"critical"`, `"N/A"`) | Use a **value map** that translates each label into the matching number before the conversion. |
| The field only makes sense when valid | Use a **condition** on the rule to fill in the field only when the value is within the expected range. |

### "Value outside the expected range" {#valor-fora-da-faixa-esperada}

Message in the reason column: the vendor uses a different scale than expected (for example, severity from 0 to 150) and the conversion expected 0 to 100.

**How to diagnose:**

1. Find out the vendor's real severity scale (0 to 10, 0 to 100, 0 to 1000, custom).
2. Define which scale you want to normalize to.

**How to fix, in the mapping editor:**

- Use a **value map** to translate the vendor's scale to the target scale before the conversion.
- Or, if the vendor's scale is fine as it is, swap the conversion for one that only turns the value into a number, without rescaling.

### "Empty evidence list" {#lista-de-evidências-vazia}

Message in the reason column: a rule that builds an evidence list (for example, a set of indicators such as IPs and device identifiers) resulted in an empty list, because all items came back null.

**How to diagnose:**

1. Check whether the list rule was marked as required by mistake — this type of rule cannot be required.
2. Check whether all list items really are absent from the event sample.

**How to fix, in the mapping editor:**

- **Remove the required flag** from the list rule (it is not supported for this type of rule).
- If you need to guarantee at least one item, add a **condition** so the rule is only applied when the source data exists.

---

## "Always uses the default value" warning {#aviso-de-sempre-usa-o-valor-padrão}

When previewing a mapping against sample events, the editor may warn that a rule **always** falls back to the default value — that is, the source never brings a value.

**It is probably not a problem if:**

- The vendor does not offer that field (known gap).
- The rule is a placeholder for future use.
- The fallback fields are all optional.

**It is probably a problem if:**

- The field name is misspelled.
- A preparation step that should generate the source data is missing.

**How to resolve, in the mapping editor:**

1. **Confirm it is intentional.** Mark the rule as "expected default" to silence the warning (look for this option in the rule's configuration).
2. **Remove the rule**, if the field is not important.
3. **Investigate the source.** Use the expression preview to test the field's path against a real sample. If the preview returns empty, the expression is right but the vendor does not send that data — in that case, mark it as expected default.

---

## Many unmapped fields in Drift {#muitos-campos-não-mapeados-no-drift}

The **Normalize -> Drift** screen lists new fields detected in the vendor's events that your mapping does not use yet.

**Fields you can usually ignore:**

- Internal identifiers, metadata and version markers that mean nothing for the investigation.
- Opaque identifiers with no semantic value.
- Fields that duplicate information already captured elsewhere.

**Real gaps worth mapping:**

- IP addresses, hostnames, user names.
- File paths, hashes, domains.
- Severity, detection type, category.
- Times and time zones.
- Process, file and network details.

**Workflow:**

1. Review the unmapped fields on the **Drift** screen.
2. Ask yourself: "Is this actionable in a security investigation?"
3. Decide:
   - **Yes** → open **Normalize -> Mappings** and add a rule for the field.
   - **No** → record it as ignored, leaving a note in the mapping explaining the reason, so the next person does not reevaluate it unnecessarily.

---

## A mapping change broke production (rolling back) {#uma-mudança-de-mapeamento-quebrou-a-produção-reverter}

You published a new mapping version and events started landing in quarantine. The fastest path is to go back to the previous version and investigate calmly.

**Steps to roll back, in Normalize -> Mappings:**

1. Open the affected mapping and view the **version history**.
2. Identify the last version that worked (the one before the problematic change).
3. **Activate** that previous version.
4. The effect is immediate: new events start using the old mapping.
5. Events that already landed in quarantine during the problematic version are still there. After fixing the mapping, reprocess those events from the **Normalize -> Quarantine** screen (select the affected events and reprocess).

**How to avoid the next regression:**

- Always use the editor's **preview** before publishing.
- Test against a representative sample of the vendor's events, not just one.
- For large changes, publish in stages: first the optional-field rules and then the changes to required fields (which carry greater risk).

---

## The rule does not find the data even though the field is present {#a-regra-não-encontra-o-dado-mesmo-com-o-campo-presente}

You pointed the rule at a field path, but the value arrives empty even though the vendor's event has the data. Use the expression preview in the editor to test each hypothesis against a real sample.

**Common causes:**

| Cause | How to confirm and fix |
|-------|---------------------------|
| Upper/lower case difference | The vendor uses, for example, `Device.name` (with a capital initial). Adjust the path in the rule to match exactly. |
| List index missing | The vendor sends a list of values. Point to the desired position in the list instead of the whole field. |
| Typo in the nested path | The real path has one more or one fewer level. Fix the path in the rule. |
| The vendor uses different structures per event type | Configure **fallback fields** to cover both forms (the rule tries the next one when the first comes back empty). |

---

## The value map is not translating {#o-mapa-de-valores-não-está-traduzindo}

You defined a value map (for example, translating `"high"` to a number), but events pass straight through without translation.

**Common causes:**

| Cause | How to fix, in the mapping editor |
|-------|----------------------------------------|
| Different types between the source and the map's keys | The source arrives as a number, but the map's keys are text (or vice versa). Normalize the type before the value map. |
| Value not in the map | By default, values that are not listed pass through without translation. If you want a fixed target for the unknown, include a "all others" entry in the map. |

---

## How to read error messages {#como-ler-as-mensagens-de-erro}

The table below translates the most common messages that appear in the **Quarantine** reason column and indicates where to act.

| Message | Probable cause | Where to fix |
|----------|----------------|---------------|
| Required field resolved to empty | Required field absent, or type conversion failed | Review the rule's source and default value |
| Invalid time | Unsupported date/time format or time zone | Adjust the time rule; clean the value before converting |
| Non-numeric text in numeric field | Vendor sent text in a numeric field | Add a value map or default value |
| Unknown type conversion | Conversion name misspelled | Check the name in the operators reference |
| Invalid expression path | Typo in the field path | Validate with the expression preview |
| Empty evidence list | All list items came back null | Use a condition to fill in only when there is data |

---

## Where to get help {#onde-buscar-ajuda}

1. **Check the Drift screen** (**Normalize -> Drift**) to see vendor fields not yet mapped.
2. **Use the editor's preview** (**Normalize -> Mappings**) to find rules that always fall back to the default value.
3. **Validate each field's path** with the expression preview, against a real sample, before saving.
4. **Consult the operators reference** for details on available conversions and conditions.
5. **Compare with mappings for similar vendors** (for example, alerts and detections from the same vendor) to reuse patterns.

If a problem persists even after these adjustments, or if the fix seems to depend on something outside the mapping editor, talk to the platform administrator.
