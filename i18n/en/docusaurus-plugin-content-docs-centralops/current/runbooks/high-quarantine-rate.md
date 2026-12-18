---
sidebar_position: 3
title: Resolve a high quarantine rate
description: "Many events in quarantine due to invalid JSON, a missing required field, or a broken mapping: 3-step diagnosis, fix, and bulk cleanup."
---

# Resolve a high quarantine rate

**Quarantine** holds the events that arrived from an integration but could not be normalized: invalid JSON, a missing required field, a wrong field type, or a mapping rule that broke. This page shows how to identify the cause and clear the queue through the interface.

> Quarantine is about events that **came in** but failed normalization. A failure to **deliver** an already-normalized event to a destination (Wazuh, Splunk, S3, etc.) is not quarantine — it is the retry queue. See [Destination operations](../outputs/destination-operations.md).

## When to use {#quando-usar}

- **Sudden quarantine spike.** The quarantine card jumped from almost zero to dozens or hundreds per hour and you need to find out why.
- **You edited a mapping and events started failing.** A recent change may have broken a rule; you need to confirm and revert.
- **A vendor changed its API.** Responses came with new fields, renamed fields, or a different type, and the current mapping no longer recognizes them.

## Where to see the problem {#onde-ver-o-problema}

| Screen | What it shows |
|------|------------------|
| **Overview -> Dashboard** menu, quarantine card | Total events in quarantine growing in real time. |
| **Overview -> Pipeline health** menu, quarantine card | Consolidated view of normalization health; the quarantine card turns red when the volume rises. |
| **Normalize -> Quarantine** menu | The queue itself: list of events, vendor, error message, and reprocess/discard actions. |

Compare the quarantine card with the **retry queue** card on the same **Pipeline Health** screen:

- **Only quarantine rises:** the problem is on input (parse, mapping, or validation). The cause is in the vendor or the mapping.
- **Only the retry queue rises:** the problem is delivery to a destination (connectivity, quota, format). See [Destination operations](../outputs/destination-operations.md).
- **Both rise:** there is more than one problem. Investigate by vendor and by destination separately.

## 3-step diagnosis {#diagnóstico-em-3-passos}

### 1. What changed recently? {#1-o-que-mudou-recentemente}

Before touching anything, ask yourself:

- Did the vendor change the API (different response)?
- Was any mapping edited that may have broken a rule?
- Was a new integration created?
- Was there a traffic increase (new customer, attack in progress, load test)?

### 2. Which vendor is generating the errors? {#2-qual-fornecedor-está-gerando-os-erros}

1. Go to the **Normalize -> Quarantine** menu.
2. With no filter, look at the platform/vendor column.
3. Identify which vendors concentrate the events.

For example, if 80% of the events in quarantine are from a single vendor, that vendor is sending data the mapping can't handle.

### 3. What is the error type? {#3-qual-é-o-tipo-de-erro}

Still in **Normalize -> Quarantine**, open one or two events from the problematic vendor and read the error message. The most common cases:

| Message (examples) | What it means |
|---------------------|-----------------|
| Required field missing (e.g., the event time is missing) | The vendor stopped sending a field or renamed it. |
| Type error (expected text, received number) | The vendor changed a field's type. |
| JSON parse error | The vendor returned malformed JSON. |
| Event truncated in storage | The event was too large and was reduced to fit the limit; the original can't be reprocessed. |

## Actions by error type {#ações-por-tipo-de-erro}

### Missing required field {#campo-obrigatório-faltando}

**Cause:** the vendor removed or renamed a field.

1. Go to the **Normalize -> Mappings** menu and open the vendor's mapping.
2. In the mapping editor, locate the rule for the field that went missing.
3. Point the rule to the new field name sent by the vendor.
4. Save. This creates a new version of the mapping.
5. Go back to the **Normalize -> Quarantine** menu and reprocess the vendor's events.
6. Wait about 1 minute. The errors should disappear and quarantine should return to a low value.

### Field type change {#mudança-de-tipo-de-campo}

**Cause:** the vendor started sending a field with a different type (for example, text instead of a number).

1. Go to the **Normalize -> Mappings** menu and open the vendor's mapping.
2. In the mapping editor, locate the rule for the affected field.
3. Adjust the rule to convert the value to the type expected by the normalized model.
4. Save to generate the new version.
5. Go back to the **Normalize -> Quarantine** menu and reprocess the events.

> If you're not sure how to adjust the type conversion, use the mapping editor's preview feature (test the rule with a sample) before saving. That way you confirm the result without affecting production.

### Invalid JSON {#json-inválido}

**Cause:** the vendor returned malformed JSON. It is rare and almost always indicates a problem on the vendor's side.

1. Go to the **Normalize -> Quarantine** menu and expand an event with this error.
2. Inspect the event's raw content to confirm the JSON is really broken (incorrect quotes or escaping).
3. If the events are corrupted and can't be repaired, discard them through the Quarantine screen.
4. Open a ticket with the vendor's support stating that the API response is coming with invalid JSON.

### Event truncated in storage {#evento-truncado-no-armazenamento}

**Cause:** the event was too large and exceeded the quarantine size limit. The content was reduced to fit and the original was lost, so there is **no way to reprocess** that event.

1. On the **Quarantine** screen, when you expand the event, it appears marked as truncated.
2. Accept that this specific event can't be recovered.
3. Investigate why the event is so large:
   - Is the vendor sending giant payloads (possible collection problem)?
   - Is some masking rule leaving the structure bloated?

> The size limit for events in quarantine is defined by the infrastructure team at deploy time. If you need to raise it, talk to the platform administrator. If destinations also reject events by size, ask for the destination's limit to be reviewed as well.

## Investigating the root cause {#investigando-a-causa-raiz}

### The vendor changed the API {#o-fornecedor-mudou-a-api}

When all (or almost all) of a vendor's events fail at once, suspect an API schema change.

1. In **Normalize -> Quarantine**, open a few recent events from the vendor and compare the raw content with what the mapping expects: are fields missing? Did new fields appear? Did the types change?
2. If confirmed, update the mapping in **Normalize -> Mappings** to match the new format and reprocess the queue.
3. Open a ticket with the vendor stating the date the format changed.

### A mapping was broken by mistake {#um-mapeamento-foi-quebrado-por-engano}

If quarantine spiked right after a mapping edit, the edit is the main suspect.

1. Go to the **Normalize -> Mappings** menu and open the mapping's version history.
2. Compare the current version with the previous one to see what changed.
3. If the previous version was correct, revert to it through the history itself.
4. The quarantine queue usually clears in less than 1 minute after reprocessing.

### New customer or high volume {#cliente-novo-ou-grande-volume}

When only part of the events fail (and not 100%), the problem tends to be data quality, not schema.

1. Search the events already delivered at the destination that received them (in the EE, use **Detect -> Federated search**).
2. Filter by the last 24 hours and the source platform in question.
3. Compare the earlier volume with the current one and estimate the percentage in quarantine.

If the error percentage rose (for example, from 1% to 3%), the likely causes are:

- A new customer sending "dirty" data (many invalid fields).
- Abnormal activity, such as an attack in progress.
- A load test on the vendor's side.

Identify which customer or which event type is failing and address the source.

### Confusion with data masking (PII redaction) {#confusão-com-mascaramento-de-dados-redação-de-pii}

If a routing rule applies **data masking** (removal of sensitive information) before sending to a destination, some fields may disappear and give the impression that the event was "lost". This is **not quarantine** — the events were normalized successfully.

To confirm, query the events at the destination (not in Quarantine), filtering by the source platform over the last few hours, and check that they appear normally. In the EE, the same check can be done in **Detect -> Federated search**. If they are there, the content reduction is masking at work, not an error.

> Routing and masking rules are in the **Route -> Routes** menu, available only to administrators. If you are not an administrator and suspect masking is too aggressive, talk to the platform administrator.

## Clearing many events at once {#limpando-muitos-eventos-de-uma-vez}

When there are hundreds or thousands of events in the queue, choose the approach based on the cause.

| Approach | When to use | How to do it |
|-----------|-------------|------------|
| Fix and reprocess | The error is mappable (field name or type). This is the preferred option. | Fix the mapping in **Normalize -> Mappings**, go back to **Normalize -> Quarantine**, and reprocess the queue. Reprocessing runs in the background; wait a few minutes. |
| Discard everything | The events are noise or test data and aren't worth reprocessing. | In **Normalize -> Quarantine**, filter by vendor and discard the selected events. They can't be recovered from quarantine. |
| Historical re-collection | The error affects many old events, not just recent ones. | After fixing the mapping, request a historical re-collection of the integration (for example, of the last few days). The old events are processed again with the corrected mapping. |

## Prevention {#prevenção}

- Follow the quarantine card in **Overview -> Pipeline health** and in **Overview -> Dashboard** to detect spikes early.
- Use the mappings' version history: it lets you revert a change in a few clicks.
- After a large vendor update, test the mapping (preview with a sample) before applying it to production.
- Record vendors' format changes to react faster next time.
- If events start arriving truncated, that indicates the size limit may be too low. Talk to the platform administrator to review it.

## Next steps {#próximos-passos}

- **Edit or revert a mapping?** Go to [Mappings](../normalization/overview.md).
- **Triage events in quarantine?** Go to [Quarantine](../operations/quarantine.md).
- **Failure delivering to a destination?** Go to [Destination operations](../outputs/destination-operations.md).
- **Routing and masking?** Go to [Routing](../outputs/routing.md).
