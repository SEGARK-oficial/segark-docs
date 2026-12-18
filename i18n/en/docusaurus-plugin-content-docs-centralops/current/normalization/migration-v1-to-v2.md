---
sidebar_position: 6
title: "Update a mapping to the new format"
description: "When and how to migrate an old mapping to the current format, from the Mappings screen — with field fallback, preprocessing and multiple observables"
---

# Update a mapping to the new format

CentralOps turns each event from a vendor (Sophos, Wazuh, Microsoft Defender, etc.) into a standardized event, using the rules you define in **Normalize → Mappings**. The current format of these rules offers features the old format did not have: trying more than one source field, reading data that arrives "wrapped" inside a text, skipping a rule when the field does not exist, and building lists of observables (IPs, emails, hashes).

Old mappings keep working — you only need to update one when you want to use one of these new features. This page shows when it is worth it and how to do it, always through the interface.

:::tip[The current format is already the default]
New mappings you create on the **Mappings** screen are born in the current format. There is no mandatory action on your part: this guide is only for those who want to **add a new feature to an old mapping**.
:::

---

## When to use {#quando-usar}

Use this guide when, while adjusting a mapping, you need something the old format does not support:

- **The vendor renamed a field.** Some detections bring the time in `createdAt`, others in `raisedAt`. You want the rule to try the first and, if it comes empty, fall back to the second — without losing the event to quarantine.
- **The important data comes inside a text.** Sophos, for example, delivers email details (source IP, recipients) wrapped as text inside a single field. To extract the IP and the recipients, the rule must first "open" that text.
- **A single event generates several observables.** An email alert can have several recipients. You want one observable per recipient (in the platform standard), instead of a loose list of addresses.

If none of these cases applies, the old mapping keeps working and there is nothing to do.

---

## What changes in the new format {#o-que-muda-no-formato-novo}

| Feature | What it is for |
|---------|----------------|
| Preprocessing | Open data that arrives wrapped as text (e.g., Sophos's `processedData` field) before applying the rules |
| Alternative source (fallback) | Try more than one source field in the order you define (e.g., `createdAt`, then `raisedAt`) |
| Rule condition | Run the rule only when the source field exists — instead of writing an empty value |
| Observables list | Build a list of observables (one IP, several emails, etc.) from a field |
| Mark field as intentional placeholder | Flag that a rule writes a fixed value on purpose, without triggering a missing-field alert |

Everything else you already used (field source, fixed value, default value, type conversion, value map, marking a field as required) keeps working the same in the new format.

---

## Where you edit a mapping {#onde-você-edita-um-mapeamento}

Everything below happens in the interface, with no terminal and no file editing:

1. Open the **Normalize → Mappings** menu.
2. Select the mapping you want to update.
3. Make the changes in the screen's own mapping editor.
4. Use the **dry-run test** to check the result against a sample of events before it applies to real traffic.
5. Save. Every time you save, CentralOps stores a new version of the mapping (the history is available on the screen itself, in the version list).

The editor works with two blocks: **preprocessing** (optional, where you "open" wrapped data) and **rules** (where you map each field). Old mappings have only the list of rules; when you update, you get both blocks.

---

## How to update, step by step {#como-atualizar-passo-a-passo}

### 1. Identify what is missing {#1-identifique-o-que-está-faltando}

Start from the concrete problem. Examples: "severity sometimes comes in another field", "I need the IP that is hidden inside a text", "I want one observable per recipient". Each of these cases corresponds to a feature in the table above.

### 2. Add preprocessing, if needed {#2-acrescente-o-pré-processamento-se-precisar}

If the vendor delivers data wrapped as text (like Sophos's `processedData`), add a preprocessing step in the editor to "open" that text. From then on, your rules can read the fields inside it (for example, the source IP and the recipient list).

### 3. Adjust the rules to use the new features {#3-ajuste-as-regras-para-usar-os-recursos-novos}

In the rule editor, you can now:

- **Define an alternative source:** the rule tries the main field and, if it comes empty, uses the next one in the list you indicate.
- **Add a condition:** the rule only runs when the source field exists, avoiding writing empty values.
- **Build an observables list:** turn a field (for example, the recipient list) into several observables in the platform standard, one for each item.

### 4. Test before activating {#4-teste-antes-de-ativar}

Before any change applies to real traffic, run the **dry-run test** against a representative sample (10 to 20 events). Check:

- **Quarantine:** did any event in the sample land in quarantine? If so, it is usually a rule to fix — see [Troubleshooting](troubleshooting.md).
- **New fields detected (drift):** the test points out fields that are not mapped. Confirm whether leaving them out was intentional.

### 5. Activate and monitor {#5-ative-e-acompanhe}

When the test is clean, save to create the new version and activate it in the screen's version list. From then on, new events use the updated rules. Monitor for about an hour, watching for any increase in quarantine. Events already processed before do not change.

---

## Real example: Sophos detection {#exemplo-real-detecção-do-sophos}

**Situation:** the current mapping already fills in the basic fields (detection class, time, identifier, severity), but cannot extract the email data, which arrives wrapped as text inside the `processedData` field.

**How to solve it, from the Mappings screen:**

1. **Add preprocessing** to "open" the `processedData` field. After that, the inner fields (such as the source IP and the recipient list) become accessible to the rules.
2. **Add an observables-list rule** that produces:
   - an IP observable from the source IP found inside the text;
   - an email observable for each recipient in the list.
3. **Run the dry-run test** and confirm everything still maps, now with the email and IP observables present.

The result is the same mapping as before, now also extracting the email data that was "hidden".

---

## Common patterns {#padrões-comuns}

### The vendor's field name varies {#o-nome-do-campo-do-vendor-varia}

The vendor sometimes sends the time in `createdAt`, sometimes in `raisedAt`. Configure the rule with an **alternative source**: it tries `createdAt` first and, if it comes empty, moves to `raisedAt` (and any others you list). This way the event does not go to quarantine for lack of a time.

### Important data comes wrapped as text {#dado-importante-vem-embrulhado-como-texto}

A field arrives as text containing other fields inside it (for example, `jsonData` with an IP). Add a **preprocessing** step to "open" that text and then map the inner field (the IP) normally in your rule.

### Several recipients in a single event {#vários-destinatários-em-um-único-evento}

Instead of writing a loose list of addresses, use an **observables list** rule with the option to generate one item per recipient. The output follows the platform's observables standard — one email observable per recipient.

### Do not write a value when the field is absent {#não-gravar-valor-quando-o-campo-está-ausente}

Some rules write an empty value even when the source field does not exist (for example, the sender's email). Add a **condition** to the rule so it only runs when the field exists; this way the field is left out of the event instead of going out empty.

---

## Version history and how to revert {#histórico-de-versões-e-como-reverter}

Every time you save a mapping, CentralOps stores a new version. On the **Mappings** screen, when you select a mapping, you see the version list and which one is active (the active version is marked).

- **Only one version is active at a time** for each combination of collector and event type.
- When you activate a version, **new** events start using it immediately; events already processed do not change.
- **To revert:** open the mapping, go to the version list and activate the previous version. New events go back to using the old rule right away. Then you fix the new version at your leisure and save again, generating yet another version.

---

## Troubleshooting {#resolução-de-problemas}

| Symptom | What to check |
|---------|-----------------|
| When saving, the screen reports a mapping format error | Confirm the mapping has both blocks of the current format (**preprocessing** and **rules**), and not just a loose list of rules. Old mappings have only the list; when updating, you need to start using both blocks. |
| The screen complains about a reserved target field name (starts with `_`) | Names that start with `_` are reserved for fields generated in preprocessing. Use preprocessing to generate that field, or choose a normal target name for the rule. |
| A condition on the rule seems to be ignored | Conditions only work in the current format. Confirm the mapping has already been updated (it has the preprocessing and rules blocks) and is no longer in the old format. |

If a dry-run test or real traffic is sending events to quarantine, see [Troubleshooting](troubleshooting.md) for symptom-based diagnosis.

---

## Frequently asked questions {#perguntas-frequentes}

**Can I have an old version and a new one active at the same time?**
No. Only one version is active per combination of collector and event type. Switch by activating the desired version in the version list. Events already processed with the previous version stay as they are.

**Does updating the mapping break existing data?**
No. Earlier events were already normalized and do not change. Only **new** events use the updated mapping.

**How do I know which version is active?**
In **Normalize → Mappings**, select the mapping and look at the version list: the active version is marked.

**Can I go back to the previous version after updating?**
Yes. Just activate the previous version in the version list. You lose the new features, but the old rules start working again immediately.

**Is there an even newer format?**
No. The format described here is the current one. If new features appear in the future, they will be documented in their own guides.
