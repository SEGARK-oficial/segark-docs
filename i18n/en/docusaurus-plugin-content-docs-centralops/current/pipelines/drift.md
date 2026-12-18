---
sidebar_position: 3
title: New fields detected (drift)
description: Discover fields that vendors started sending and the mapping does not use yet, view samples, and mark each one as mapped or ignored.
---

# New fields detected (drift)

CentralOps automatically detects when an event arrives with a field that your mapping rule is not using yet. These new fields are gathered in a list so you can decide what to do with each one.

## When to use {#quando-usar}

- **The vendor updated the integration.** Sophos (or Defender, NinjaOne, etc.) started sending new fields in an update. You want to know which ones they are and whether they are worth adding to the normalized events.
- **You suspect you are losing context.** An investigation lacked a piece of data you expected to have (for example, detection confidence or malware type). The new-fields list shows what is arriving but does not yet appear in the processed events.
- **Completeness audit.** Before a compliance review, you want to confirm that you are collecting all relevant fields from each vendor and that nothing important was marked as ignored by mistake.

## What is a "new detected field" {#o-que-é-campo-novo-detectado}

When an event arrives with a field that your mapping rule does not use yet, CentralOps records that field as **new detected** instead of silently discarding it.

Why this matters: fields that are not used are **invisible** in the normalized event, even if they are useful. Typical examples:

- Detection confidence (great for prioritizing and filtering alerts).
- Malware type/family (threat context).
- Remediation status (whether the file was removed or quarantined by the vendor).

If these fields go unnoticed, you lose context that was already available at the source.

## Isolation between organizations {#isolamento-entre-organizações}

New-field detection is **isolated by organization**. You only see the new fields of your own organization, and the same unknown field in different organizations is treated as a separate entry. There is no mixing of data between customers of the same vendor.

## Where to find it in the interface {#onde-encontrar-na-interface}

Go to the **Normalize -> Drift** menu. The Dashboard (**Overview -> Dashboard** menu) also usually highlights new fields in a summary card, with a shortcut to the full screen.

The screen lists the detected fields with the following information:

| Column | Description |
|--------|-----------|
| Field | FULL path of the received field, including nesting (e.g., `data.win.eventdata.logonType`, `rule.mitre.id`). Detection compares path by path, so new fields inside structures that are already mapped also appear. |
| Vendor | Source platform (Sophos, Defender, etc.). |
| Type | Type inferred from the value (text, number, true/false, list, or nested structure). |
| Count | How many times the field has been seen since the first observation (cumulative, no window). Since detection samples a fraction of events, this count reflects the sampled events — the real volume is proportionally higher. |
| Last seen | Date and time of the most recent event that carried this field. |
| Sample value | A description of the FORMAT of the value (`<ipv4>`, `<email>`, `<timestamp>`, `<string len=42>`), not the value itself. It is enough to choose the target OCSF field without storing customer data. |
| Status | New, ignored, or already mapped. |
| Action | Ignore or mark as mapped. |

## What is stored as a sample {#o-que-é-guardado-como-amostra}

:::info[The sample is masked by default]
The **Sample value** column does not store the received value: it stores a **format classifier** — `<ipv4>`, `<email>`, `<uuid>`, `<timestamp>`, `<path_win>`, `<sha256>`, `<string len=42>`. This is enough for you to decide which field of the normalized event to point that data to, without storing customer data.

Why the difference matters: an **unmapped** field is exactly where usernames, hosts, IP addresses, file paths, and command lines land. And the record is not transient — the screen is visible to the **Viewer** profile and the record lasts for the retention period (90 days by default).

If your organization has a legal basis to see the real content, ask the platform administrator to adjust `DRIFT_SAMPLE_VALUE_MODE`: `raw` stores the real value truncated to 200 characters, and `none` stores no sample at all. The default is `masked`, and the setting applies to the entire platform, not per organization.
:::

## What to do with a new field {#o-que-fazer-com-um-campo-novo}

When a new field appears, you have three paths.

### Option A: ignore the field {#opção-a-ignorar-o-campo}

Use it when the field is truly irrelevant (for example, an internal vendor identifier that adds nothing to the investigation).

1. On the **Normalize -> Drift** screen, find the field.
2. Use the **ignore** action on the field's row.
3. The status changes to **ignored** and the field stops appearing in the new list. The original data remains preserved, in case you need to review it later.

### Option B: mark as mapped (already handled) {#opção-b-marcar-como-mapeado-já-tratado}

Use it when you have already adjusted the mapping rule to use the field and just want to take it off the pending list.

1. Note the field that appeared in **Normalize -> Drift**.
2. Go to the **Normalize -> Mappings** menu and open the mapping rule of the corresponding vendor.
3. In the mapping editor, add the desired field and save. CentralOps creates a new version of the rule.
4. Go back to **Normalize -> Drift** and use the **mark as mapped** action on the field's row.
5. The status becomes **mapped** and the field leaves the pending list.

### Option C: include the field in the normalized events {#opção-c-incluir-o-campo-nos-eventos-normalizados}

Use it when the field is important and you want it to appear in every event from now on. The flow is the same as Option B — the key point is, in the mapping editor (**Normalize -> Mappings**), to create the rule that carries the source field to a field of the normalized event and save the new version.

After saving:

- **New** events already include the field.
- To recover old events that were held back for lack of this field, reprocess them on the **Normalize -> Quarantine** screen. See [Quarantine](../operations/quarantine.md).

## Available filters {#filtros-disponíveis}

The **Normalize -> Drift** screen lets you filter the list to focus on what matters:

- **By vendor** — answers questions like "which new fields did Sophos start sending?".
- **By status** — **new** (seen but not yet handled), **ignored** (you decided to discard), or **mapped** (you already incorporated it).
- **By type** — text, number, true/false, list, or nested structure.

## Bulk actions {#ações-em-massa}

When many new fields appear at once (for example, after a major vendor update), filter by vendor and status **new** and apply the action to all selected fields — ignore all at once, or mark all as mapped if you have already adjusted the corresponding mapping rules.

:::note
The availability of bulk actions may vary depending on the platform version. If you do not find these controls on the screen, handle the fields individually through the **Action** column.
:::

## Flow examples {#exemplos-de-fluxo}

### The vendor updated the fields it sends {#o-fornecedor-atualizou-os-campos-enviados}

1. Open **Normalize -> Drift**.
2. Filter by vendor (e.g., Sophos).
3. Review the new fields and identify which are relevant.
4. For the relevant ones, adjust the rule in **Normalize -> Mappings** and save.
5. Mark those fields as mapped on the Drift screen.
6. If there are events held back for lack of those fields, reprocess them in **Normalize -> Quarantine**.

### "What data am I losing?" {#que-dados-estou-perdendo}

1. Open **Normalize -> Drift**.
2. Sort by the **Count** column (from most to least frequent).
3. The fields at the top are the strongest candidates to be incorporated.
4. Decide field by field: ignore or include in the mapping.

### Completeness audit {#auditoria-de-completude}

1. Open **Normalize -> Drift** and filter by status **ignored**.
2. Review: are those fields really irrelevant, or did you just not map them?
3. For the ones that are missing, adjust the rule in **Normalize -> Mappings**.

## Record retention {#retenção-dos-registros}

The default period is **90 days per organization**. After that period **without the field appearing again**, the record is removed by the daily automatic cleanup. If the field arrives again later, it is detected as new once more.

This period is **not fixed at deploy**: it is per organization and accepts any value between 1 and 3650 days. There is still **no screen** to edit it — today the adjustment is made by the administrator through the API (`PATCH /api/organizations/{id}/retention`). See [Data retention](../compliance/retention.md).

:::warning[A field that keeps arriving never expires]
The period count starts from the **Last seen** column, and that date is rewritten at every new occurrence of the field. In other words: as long as the vendor keeps sending the field, the record is renewed indefinitely and never expires. It only disappears after the whole period passes **without** the field appearing even once.

Practical consequence: a recurring field keeps whatever is in the **Sample value** column stored indefinitely. This is why the sample comes masked by default.
:::

## Next steps {#próximos-passos}

- **Adjust a mapping rule?** See [Mappings](../normalization/overview.md).
- **Many events held back?** See [Normalization troubleshooting](../normalization/troubleshooting.md).
- **Reprocess held-back events?** See [Quarantine](../operations/quarantine.md).
- **Change how long records are kept?** See [Data retention](../compliance/retention.md).
