---
sidebar_position: 4
title: Mapping cookbook
description: Ready-made recipes for the most common mapping scenarios — what each case solves, when to use it and how to build the rule in the mapping editor.
---

# Mapping cookbook

A mapping turns a vendor's raw event (Sophos, firewall, EDR, email) into the normalized OCSF format that CentralOps uses internally. This page gathers ready-made recipes for the scenarios that come up most often: adjusting severity, building indicator lists, extracting fields hidden inside a JSON string, and so on.

Each recipe shows **the incoming event**, **the rule you create** and **the normalized result**, and always says when to use that case.

## When to use {#quando-usar}

- **Onboarding a new source.** You just connected a vendor and notice, on the Pipeline Health screen, that several fields are not being filled in. Use the recipes below to write the rules that populate severity, title, indicators and event time.
- **Events landing in Quarantine.** Events from a specific source show up in **Normalize -> Quarantine** with a mapping failure. The required-time recipe (Recipe 10) and the MITRE tactics recipe (Recipe 8) cover the most common causes.
- **New fields detected.** The Drift screen flagged new fields the vendor started sending (for example, a new email data block). The nested JSON extraction recipe (Recipe 4) and the indicator-building recipe (Recipe 5) help you bring them into the mapping.

## Where this happens in the interface {#onde-isso-acontece-na-interface}

All the recipes are built in the same place. Before following any of them, open the mapping editor:

1. In the side menu, go to **Normalize -> Mappings**.
2. Choose the mapping for the source you want to adjust (or open the mapping that is generating events in Quarantine).
3. In the rule editor, each row has a **target** field (where the value ends up, in the OCSF standard) and a **source** field (where the value comes from, in the vendor's event). The other adjustments in each recipe are options of that same rule.
4. Use the sample panel next to it to paste an example event (**Manual** mode) or pull a real event that was already collected (**Reservoir** mode). The **dry-run** uses this sample to show, in real time, the normalized result and any warnings.
5. When the result is correct, save with **Save new version** and describe the change in the message field. The new version applies to the next events.

:::tip
The dry-run does not change anything in production: it only previews how the sample event would be normalized. Use it freely to test a recipe before saving.
:::

---

## Recipe 1: Numeric severity from the vendor {#receita-1-severidade-numérica-do-fornecedor}

**Use this recipe when** a detection arrives with severity already as a number (for example, Sophos XDR sends a scale from 0 to 10) and you want to carry that number into the normalized severity field.

### Incoming event {#evento-que-chega}
```jsonc
{
  "id": "det_001",
  "time": "2026-04-27T12:30:00Z",
  "severity": 7,
  "detectionRule": "Malware.Generic"
}
```

### Rule you create {#regra-que-você-cria}
- **target:** `normalized.severity_id`
- **source:** `severity`
- Enable the integer conversion and mark the rule as **required**.

### Normalized result {#resultado-normalizado}
```jsonc
{ "normalized": { "severity_id": 7 } }
```

### Why it works {#por-que-funciona}
The rule takes the number straight from the event. The vendor's scale (0–10) is preserved as is, because you did not ask for any rescaling. If you want to convert to the OCSF scale of 1 to 6, add a **value map** with the correspondences (for example, `7 → 4`).

### Variations {#variações}
- Does the vendor sometimes omit severity? Set a **default value** (for example, `0`).
- Does severity arrive as text (`"7"` instead of `7`)? Add an integer conversion before the rule.

---

## Recipe 2: Text severity to number {#receita-2-severidade-em-texto-para-número}

**Use this recipe when** the vendor sends severity spelled out (`"critical"`, `"high"`) and OCSF expects the equivalent number. This is the typical case for Sophos firewall and EDR alerts.

### Incoming event {#evento-que-chega-1}
```jsonc
{
  "id": "alert_001",
  "severity": "high",
  "description": "Intrusion attempt blocked"
}
```

### Rule you create {#regra-que-você-cria-1}
- **target:** `normalized.severity_id`
- **source:** `severity`
- Add a **value map** with the text-to-number correspondences:

| Vendor text | Normalized value |
|---|---|
| `critical` | 5 |
| `high` | 4 |
| `medium` | 3 |
| `low` | 2 |
| `info` / `informational` | 1 |

- Set a **default value** (for example, `0`) and mark the rule as **required**.

### Normalized result {#resultado-normalizado-1}
```jsonc
{ "normalized": { "severity_id": 4 } }
```

### Why it works {#por-que-funciona-1}
The map looks up the text that arrived (`"high"`) and returns the matching number (`4`). If severity arrives blank, the default value is used.

### Variations {#variações-1}
- If the vendor mixes upper and lower case, add a lowercase conversion before the value map.
- A severity showed up that is not in the map? The default value takes its place — no error, unless you left it empty on a required rule.
- Need more levels? Just add rows to the value map.

---

## Recipe 3: Title with several possible sources {#receita-3-título-com-várias-fontes-possíveis}

**Use this recipe when** the same kind of information appears in different fields depending on the event variant. For example, Sophos email detections carry the description in one field, while endpoint detections carry it in another — and you want a single title either way.

### Incoming event (email variant) {#evento-que-chega-variante-de-e-mail}
```jsonc
{
  "id": "det_002",
  "detectionRule": "Email.Phishing.Advanced",
  "attackType": "Phishing",
  "ruleDescription": "Advanced phishing with graphics spoofing"
}
```

### Rule you create {#regra-que-você-cria-2}
- **target:** `normalized.finding_info.title`
- **primary source:** `detectionRule`
- **fallback sources:** `attackType` (and as many more as you need, in order of preference)
- **default value:** `Unknown Detection`

### Normalized result {#resultado-normalizado-2}
```jsonc
{ "normalized": { "finding_info": { "title": "Email.Phishing.Advanced" } } }
```

### Why it works {#por-que-funciona-2}
The editor tries the primary source first. If it comes back empty, it tries the next fallback source, and so on. If all come back empty, it uses the default value. This way you always get *some* title, even when the vendor is inconsistent.

### Variations {#variações-2}
- Fallback sources are tried from left to right; the first one with a value wins.
- For more elaborate logic, combine this recipe with a condition (Recipe 6).

:::note
The fallback sources option requires the latest version of the mapping format. If it does not appear in the editor for your mapping, ask the platform administrator to confirm which version is in use.
:::

---

## Recipe 4: Unpack JSON hidden inside a string {#receita-4-abrir-um-json-escondido-dentro-de-um-texto}

**Use this recipe when** the vendor packs important data as a JSON string inside a single field, and you need to reach the fields inside (source IP, email sender, etc.). It is common in Sophos email detections.

### Incoming event {#evento-que-chega-2}
```jsonc
{
  "id": "det_003",
  "time": "2026-04-27T12:30:00Z",
  "severity": 7,
  "processedData": "{\"parsedAlert\":{\"fields\":{\"clientIp\":\"192.0.2.1\",\"mailFrom\":\"attacker@evil.com\"}}}"
}
```

### Rule you create {#regra-que-você-cria-3}
This recipe has two stages in the editor:

1. **Prep stage:** add a step that reads the text field (`processedData`) and opens it as JSON, storing the result in an internal working area (called `_processed` here). Mark this step as **tolerant**.
2. **Rule stages:** now point the regular rules at the inner fields:
   - **target:** `normalized.src_endpoint.ip` — **source:** `_processed.parsedAlert.fields.clientIp`
   - **target:** `normalized.actor.user.email_addr` — **source:** `_processed.parsedAlert.fields.mailFrom`

### Normalized result {#resultado-normalizado-3}
```jsonc
{
  "normalized": {
    "src_endpoint": { "ip": "192.0.2.1" },
    "actor": { "user": { "email_addr": "attacker@evil.com" } }
  }
}
```

### Why it works {#por-que-funciona-3}
The prep step turns the JSON string into a navigable object. After that, the rules reach the inner fields using the dotted path, as if they had been there all along.

### Variations {#variações-3}
- Leaving the step **tolerant** is recommended for vendors with occasional encoding problems: if the text arrives broken, the field is left empty instead of sending the event to Quarantine.
- If you forget the prep step, the dry-run warns that the rule points to an area that has not been filled in yet. Add the step and the warning goes away.
- Very large JSON strings are rejected for safety. The limit is set by the infrastructure team at deploy time. If you need to adjust it, talk to the platform administrator.

---

## Recipe 5: Build an indicator list from several sources {#receita-5-montar-uma-lista-de-indicadores-de-várias-fontes}

**Use this recipe when** you need to produce an event's list of indicators (observables) by combining pieces that are scattered around: source IP, email addresses, hashes and attached file names. This is the heart of a well-normalized email detection, because this list is what makes the event searchable by indicator in the destination it was delivered to (your SIEM, data lake or bucket). In the Enterprise edition, **Detect -> Federated search** queries those destinations from the console itself.

### Incoming event (JSON already unpacked, as in Recipe 4) {#evento-que-chega-já-com-o-json-aberto-como-na-receita-4}
```jsonc
{
  "_processed": {
    "parsedAlert": {
      "fields": {
        "clientIp": "192.0.2.1",
        "mailFrom": "attacker@evil.com",
        "envelopeRecipients": ["victim1@company.com", "victim2@company.com"],
        "attachments": [
          { "name": "invoice.exe", "checksum": "abc123def456" },
          { "name": "document.pdf", "checksum": "ghi789jkl012" }
        ]
      }
    }
  }
}
```

### Rule you create {#regra-que-você-cria-4}
Use a **list builder** rule pointing at `normalized.observables`. Inside it, add one item for each type of indicator:

| Item | Type | Source |
|---|---|---|
| Source IP | IP Address | `_processed.parsedAlert.fields.clientIp` |
| Sender | Email Address | `_processed.parsedAlert.fields.mailFrom` |
| Recipients | Email Address | `_processed.parsedAlert.fields.envelopeRecipients` |
| Attachment hash | Hash | `_processed.parsedAlert.fields.attachments[*].checksum` |
| Attachment name | File Name | `_processed.parsedAlert.fields.attachments[*].name` |

For the items that come from lists (recipients, hashes, names), check the **expand** option to generate one indicator per element. Also check the option to **remove duplicates** by value.

### Normalized result {#resultado-normalizado-4}
```jsonc
{
  "normalized": {
    "observables": [
      { "name": "src_ip",    "type": "IP Address",    "value": "192.0.2.1" },
      { "name": "email_from", "type": "Email Address", "value": "attacker@evil.com" },
      { "name": "email_to",   "type": "Email Address", "value": "victim1@company.com" },
      { "name": "email_to",   "type": "Email Address", "value": "victim2@company.com" },
      { "name": "file_hash",  "type": "Hash",          "value": "abc123def456" },
      { "name": "file_hash",  "type": "Hash",          "value": "ghi789jkl012" },
      { "name": "file_name",  "type": "File Name",     "value": "invoice.exe" },
      { "name": "file_name",  "type": "File Name",     "value": "document.pdf" }
    ]
  }
}
```

### Why it works {#por-que-funciona-4}
- **Expand:** when the source is a list, it generates one indicator per element. The list of two recipients becomes two email indicators.
- **Remove duplicates:** after putting everything together, it discards repeated indicators with the same value, keeping the first occurrence. This prevents the same IP or email from appearing twice.
- The `attachments[*].checksum` notation means "for each attachment, take the checksum". Combined with **expand**, it creates one indicator per attachment.

### Variations {#variações-4}
- **Missing list:** if a list field arrives empty, no indicator is created for that item — no error.
- **Empty attachments:** if there are no attachments, no hash or name indicators are generated.
- **Duplicate criterion:** you can remove duplicates by value (default) or by type and value together, for finer control.

---

## Recipe 6: Fill in a field only when there is data {#receita-6-preencher-um-campo-só-quando-houver-dado}

**Use this recipe when** you only want to write a field if the vendor actually sent that data — otherwise you prefer to leave it absent instead of writing an empty value. Useful for fields such as the user's email, which only appears in some event variants.

### Incoming event {#evento-que-chega-3}
```jsonc
{
  "id": "alert_001",
  "description": "Intrusion blocked",
  "person": { "name": "John Doe", "email": "john@company.com" }
}
```

### Rule you create {#regra-que-você-cria-5}
- **target:** `normalized.actor.user.email_addr`
- **source:** `person.email`
- Add a **condition**: run the rule only if `person.email` exists.

### Normalized result (with email) {#resultado-normalizado-com-e-mail}
```jsonc
{ "normalized": { "actor": { "user": { "email_addr": "john@company.com" } } } }
```

### Normalized result (without email) {#resultado-normalizado-sem-e-mail}
```jsonc
{ "normalized": {} }
```

### Why it works {#por-que-funciona-5}
The "exists" condition only lets the rule run if the source field has some value. If `person.email` is empty, the whole rule is skipped and the target field is not written.

Note the difference from a default value: a `null` default would still write the field with an empty value. The "exists" condition omits the field entirely.

### Variations {#variações-5}
- **exists vs. equals vs. is in:** "exists" checks that there is a value; "equals" checks for a specific value; "is in" checks whether the value belongs to a list.
- **Inverting:** use the negation condition (Recipe 7) to run the rule precisely when the field is absent.
- **Several conditions at the same time** (AND/OR) are not supported yet; for now, use separate rules.

---

## Recipe 7: Ignore placeholder values ("unknown") {#receita-7-ignorar-valores-de-preenchimento-unknown}

**Use this recipe when** the vendor sends a field but sometimes fills it with a generic marker, such as `"unknown"`, and you do not want to carry that marker into the normalized event.

### Incoming event {#evento-que-chega-4}
```jsonc
{ "id": "flow_001", "direction": "outbound" }
```

### Rule you create {#regra-que-você-cria-6}
- **target:** `normalized.traffic.direction`
- **source:** `direction`
- Add a **negation condition**: run the rule only when `direction` is **not** `"unknown"`.

### Normalized result (valid direction) {#resultado-normalizado-direção-válida}
```jsonc
{ "normalized": { "traffic": { "direction": "outbound" } } }
```

### Normalized result (direction equal to "unknown") {#resultado-normalizado-direção-igual-a-unknown}
```jsonc
{ "normalized": {} }
```

### Why it works {#por-que-funciona-6}
The negation condition inverts the logic: the rule only runs when the direction is **not** the placeholder value. This way, `"unknown"` never reaches the normalized event.

### Variations {#variações-6}
- The negation can wrap any other condition — for example, "the value is **not** in this list".
- There is no reason to nest two negations; use the base condition directly.

---

## Recipe 8: Convert MITRE tactics to the OCSF format {#receita-8-converter-táticas-mitre-para-o-formato-ocsf}

**Use this recipe when** the vendor sends MITRE tactics in its own format and OCSF expects the standard format. Sophos XDR, for example, sends each tactic in a block different from the expected one. If you do not convert, those events may land in Quarantine.

### Incoming event {#evento-que-chega-5}
```jsonc
{
  "id": "det_004",
  "mitreAttacks": [
    { "tactic": { "id": "TA0001", "name": "Initial Access" } },
    { "tactic": { "id": "TA0002", "name": "Execution" } }
  ]
}
```

### Rule you create {#regra-que-você-cria-7}
- **target:** `normalized.attacks`
- **source:** `mitreAttacks`
- Apply the **MITRE tactics to OCSF** conversion.

### Normalized result {#resultado-normalizado-5}
```jsonc
{
  "normalized": {
    "attacks": [
      { "tactics": [{ "uid": "TA0001", "name": "Initial Access" }] },
      { "tactics": [{ "uid": "TA0002", "name": "Execution" }] }
    ]
  }
}
```

### Why it works {#por-que-funciona-7}
The conversion rearranges each tactic into the OCSF format, adjusts the field names, groups the tactics the way the standard requires and stamps the OCSF version in use. Empty tactics that the vendor sometimes sends in low-confidence alerts are silently discarded.

### Variations {#variações-7}
- **No tactics:** if the field arrives empty, the result is also empty.
- **Incomplete tactic:** if an item has no identifier or name, the event goes to **Normalize -> Quarantine** with a mapping failure — fix the source or handle the field before the conversion.

---

## Recipe 9: Normalize a 0 to 1 score to 0 to 100 {#receita-9-normalizar-um-score-de-0-a-1-para-0-a-100}

**Use this recipe when** the vendor sends confidence or probability as a decimal number between 0 and 1, and OCSF expects an integer percentage from 0 to 100.

### Incoming event {#evento-que-chega-6}
```jsonc
{ "id": "alert_001", "alertScore": 0.85 }
```

### Rule you create {#regra-que-você-cria-8}
- **target:** `normalized.confidence`
- **source:** `alertScore`
- Apply the **score to percentage** conversion.

### Normalized result {#resultado-normalizado-6}
```jsonc
{ "normalized": { "confidence": 85 } }
```

### Why it works {#por-que-funciona-8}
The conversion multiplies the decimal by 100 and rounds (`0.85 → 85`). If the value already arrives between 0 and 100, it passes straight through. If it arrives empty, the result is empty.

### Variations {#variações-8}
- If the vendor sends a value outside the expected range (for example, `1.1`), the conversion fails and the event goes to Quarantine. Handle the value beforehand — with a value map or a prior adjustment.

---

## Recipe 10: Required time with fallbacks {#receita-10-horário-obrigatório-com-alternativas}

**Use this recipe when** the event time is required in OCSF, but some events arrive without it. You define a primary time, a few fallbacks and what to do if none exists. It is the number one cause of events stuck in **Normalize -> Quarantine**.

### Incoming event {#evento-que-chega-7}
```jsonc
{ "id": "alert_001", "createdAt": "2026-04-27T12:30:00Z" }
```

### Rule you create {#regra-que-você-cria-9}
- **target:** `normalized.time`
- **primary source:** `createdAt`
- **fallback sources:** `raisedAt`, `processedAt`
- Apply the **ISO date to Unix time** conversion and mark the rule as **required**.
- Decide on the **default value** carefully (see the variations).

### Normalized result (happy path) {#resultado-normalizado-caminho-feliz}
```jsonc
{ "normalized": { "time": 1745764200 } }
```

### Why it works {#por-que-funciona-9}
The editor tries `createdAt` first; if it is empty, it tries `raisedAt`, then `processedAt`. Then it converts whatever it found to Unix time. Because the rule is required, if nothing is found and you have **not** set a default, the event goes to Quarantine — the desired behavior so that an event without a time is not normalized.

### Variations {#variações-9}
- **Beware of the `0` default:** Unix time `0` corresponds to January 1, 1970, which confuses searches. In general, it is better **not** to set a default and let the required rule send events without a time to Quarantine, so you can handle them separately.
- If you prefer a default, choose a value that makes sense for your operation and **describe the reason** in the message when saving the version, so the team understands the decision later.

---

## Recipe 11: Remove duplicate recipients from a list {#receita-11-remover-destinatários-duplicados-de-uma-lista}

**Use this recipe when** a list arrives with repeated items — for example, email recipients duplicated because of forwarding rules — and you only want the unique values.

### Incoming event {#evento-que-chega-8}
```jsonc
{
  "id": "det_005",
  "envelopeRecipients": ["user@domain.com", "user@domain.com", "admin@domain.com"]
}
```

### Option A — for the indicator list {#opção-a--para-a-lista-de-indicadores}
Use a **list builder** rule (as in Recipe 5), with the recipients item marked to **expand** and the option to **remove duplicates** by value turned on.

### Option B — for a simple list {#opção-b--para-uma-lista-simples}
If you only want a flat list of addresses, use a direct rule:
- **target:** `normalized.email_recipients`
- **source:** `envelopeRecipients`
- Apply the **remove duplicates** conversion.

### Normalized result (option B) {#resultado-normalizado-opção-b}
```jsonc
{ "normalized": { "email_recipients": ["user@domain.com", "admin@domain.com"] } }
```

### Why it works {#por-que-funciona-10}
In both cases, the repeated items are discarded and the first occurrence is kept. Choose option A if you need indicators (to feed indicator searches in the destinations) and option B if a simple list of values is enough.

### Variations {#variações-10}
- You can remove duplicates by value (default) or by more than one field at the same time, for a finer criterion.

---

## Recipe 12: Flag a field that is always blank on purpose {#receita-12-marcar-um-campo-que-sempre-fica-em-branco-de-propósito}

**Use this recipe when** a vendor does not send a field that OCSF recommends (for example, source IP), but you want to keep the rule in the mapping — and avoid the dry-run flagging it as a possible error every time.

### Incoming event {#evento-que-chega-9}
```jsonc
{ "id": "alert_001", "description": "Policy violation", "severity": "medium" }
```

### Rule you create {#regra-que-você-cria-10}
- **target:** `normalized.src_endpoint.ip`
- **source:** `sourceIp`
- **default value:** empty (`null`)
- Check the option that indicates **"this field always stays at the default on purpose"**.

### Normalized result {#resultado-normalizado-7}
```jsonc
{ "normalized": { "src_endpoint": { "ip": null } } }
```

### Why it works {#por-que-funciona-11}
Whenever the dry-run notices that a rule falls back to the default value in 100% of the sample events, it shows a warning in the status bar, suggesting a possible mapping error. By marking this rule as intentional, you silence that specific warning. The flag does not change what the rule does — it is just a signal for the diagnostics.

### Variations {#variações-11}
- **Why not delete the rule?** Keep it if you believe the vendor may start sending the field in the future. The flag documents the intent without cluttering the dry-run.
- **Use sparingly.** If many rules need this flag, the mapping is probably incomplete — reserve it for known gaps.
- Use the message when saving the version to record why that field is always blank.

---

## Summary table {#tabela-de-resumo}

| Recipe | Scenario | Key feature |
|---|---|---|
| 1 | Numeric severity from the vendor | integer conversion |
| 2 | Text severity to number | value map |
| 3 | Title with several possible sources | fallback sources |
| 4 | Unpack JSON hidden in a string | prep step (open JSON) |
| 5 | Build an indicator list | list builder + expand |
| 6 | Fill in a field only when there is data | "exists" condition |
| 7 | Ignore placeholder values | negation condition |
| 8 | MITRE tactics to OCSF | MITRE to OCSF conversion |
| 9 | Score from 0–1 to 0–100 | score to percentage conversion |
| 10 | Required time with fallbacks | required + fallback sources |
| 11 | Remove duplicates from a list | remove duplicates |
| 12 | Field always blank on purpose | intentional-field flag |
