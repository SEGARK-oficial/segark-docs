---
sidebar_position: 3
title: Quarantine
description: "Triage events that failed validation or mapping: see the exact error, fix the rule and reprocess, or discard noise in bulk."
---

# Quarantine

The **Quarantine** screen gathers the events the platform could not process, because they arrived malformed, lost a required field, or hit an outdated mapping rule. Instead of silently discarding these events, CentralOps keeps them here so you can decide what to do: discard what is noise or reprocess after fixing the mapping rule.

Quarantine is in the **Normalize -> Quarantine** menu.

:::note[Who can act]
Anyone with read access can see the queue and open an event's details. The discard and reprocess actions require operate permission. If the buttons appear disabled for you, talk to the platform administrator.
:::

## When to use {#quando-usar}

- **A vendor changed the event format.** Suddenly dozens of events from the same vendor (for example, Sophos) fall into quarantine with the same "required field missing" error. You use Quarantine to confirm the change, adjust the mapping rule, and reprocess the batch.
- **Investigate a drop in a destination's volume.** The team notices that a vendor's events stopped arriving at the SIEM. Quarantine shows whether they are being blocked at validation and what the exact error is.
- **Clear known noise.** A vendor sends test events or corrupted packets that should never be normalized. You filter by vendor and discard the batch at once.

## What goes to quarantine {#o-que-vai-para-quarentena}

An event goes to quarantine when it fails some validation step:

| Situation | What it means |
| --- | --- |
| Parse failure | The event arrived corrupted or in an invalid format (broken JSON, wrong encoding) and the platform could not interpret it. |
| Required field missing | The mapping rule expects a field that did not come in the event (for example, date/time or severity). |
| Invalid value | A field came with a type or value the rule does not accept (for example, text where a number was expected, or a severity outside the allowed list). |
| Unrecognized integration | The event arrived from an integration that was removed or has not yet been synchronized with the platform. |

Events that pass validation do **not** go to quarantine: they go straight to normalization and are then sent to the configured destinations.

## Quarantine is not the same as the resend queue {#quarentena-não-é-o-mesmo-que-fila-de-reenvio}

These are two different situations, at different points in the event's path:

| | Quarantine | Resend queue (per destination) |
| --- | --- | --- |
| **Where it is** | Menu **Normalize -> Quarantine** | Menu **Route -> Destinations**, inside each destination |
| **What happened** | The event **could not leave** the platform: it failed at parsing, normalization, or validation. | The event was processed and sent, but a **specific destination refused** the delivery (connection down, incompatible format, destination temporarily protected). |
| **How to resolve** | Discard the event or fix the mapping rule and reprocess. | Resend the event to the destination after it works again. |

In short: **quarantine** = the event did not leave the platform. **Resend queue** = the event left, but the destination did not accept it.

The resend queue is described in [Destinations and Routing](../outputs/destinations.md). The rest of this page covers quarantine.

## How to triage {#como-fazer-a-triagem}

### Step 1: Open Quarantine {#passo-1--abrir-a-quarentena}

Go to the **Normalize -> Quarantine** menu. The list shows, for each event:

- When it was received.
- Which vendor / integration it came from.
- A short description of the error.
- The available actions.

### Step 2: Open and review the detail {#passo-2--abrir-e-revisar-o-detalhe}

1. Click an event to expand the details.
2. See the original content of the event, exactly as the vendor sent it.
3. Read the specific error (for example, "required field 'timestamp' missing" or "invalid value in field 'severity'").
4. Decide: is it a problem in your mapping rule (something to fix) or a vendor anomaly (noise to discard)?

### Step 3: Choose the action {#passo-3--escolher-a-ação}

**Discard**: for events that are noise and should never be normalized.

- Use it when the vendor sent a malformed event, a test event, or when the field was missing because of a change by the vendor itself that you do not want to handle.
- The event leaves the queue and is neither reprocessed nor sent to any destination.

**Reprocess**: for events that failed because of a mapping rule that you have already fixed.

- Prerequisite: you (or someone on the team) have already adjusted the mapping rule on the **Normalize -> Mappings** screen.
- The event goes back to background processing, is normalized again with the updated rule, and goes on to the configured destinations.

### Step 4: Confirm it worked {#passo-4--confirmar-que-funcionou}

After reprocessing:

- **It worked:** the event disappears from quarantine and is delivered to the destinations.
- **It failed again:** the event returns to quarantine with a new error. Go back to step 2.
- **It was delivered, but a destination refused it:** the event appears in that destination's resend queue (menu **Route -> Destinations**).

## Fix the mapping rule and reprocess {#corrigir-a-regra-de-mapeamento-e-reprocessar}

The most common case is an event that failed because the vendor started sending a field with another name. The end-to-end flow is:

1. In **Quarantine**, open the event and read the error (for example, "required field 'severity' missing").
2. See the original content of the event. Suppose it carries the severity in a field called `alert_level` instead of `severity`.
3. Go to the **Normalize -> Mappings** menu and open the corresponding vendor's rule.
4. In the mapping editor, point the severity field to `alert_level` and save a new version of the rule.
5. Go back to **Quarantine**, open the event, and click reprocess.
6. After a few seconds, the event leaves quarantine and is sent normally.

:::tip
The mapping editor is a guided form on the **Mappings** screen: you do not need to write loose code here. For details on how to build and test a rule, see the [Mappings](../normalization/overview.md) page. Always test the adjustment by reprocessing **one** event before applying it to a whole batch.
:::

## Filters {#filtros}

Use the filters to focus on the triage that matters at the moment.

- **By vendor / integration:** shows only a vendor's events (for example, "all Sophos errors this morning").
- **By error type:** parse failure, required field missing, invalid value, or unrecognized integration.
- **By date:** last 24 hours (default), last 7 days, or a custom range.

## Bulk actions {#ações-em-massa}

When there are many events of the same kind (for example, a vendor change that took down an entire batch):

1. Filter by vendor or error type.
2. Select the events and use the bulk **discard** action to clear noise, or **reprocess** after fixing the mapping rule.

Always start by validating with a single event before reprocessing hundreds.

## Triage examples {#exemplos-de-triagem}

### A vendor changed the event format {#um-fornecedor-mudou-o-formato-dos-eventos}

**Symptom:** many events from the same vendor in quarantine with the error "field X missing".

1. Open three different events and compare the original content: look for a new field that did not exist before, or a field that disappeared.
2. Go to the **Normalize -> Mappings** menu, open the vendor's rule, and adjust the affected field.
3. Reprocess **one** event to confirm.
4. If it worked, go back to Quarantine and reprocess the batch in bulk.

### Validation false positives {#falsos-positivos-de-validação}

**Symptom:** events in quarantine with an invalid value error, but the field has a value that looks legitimate.

1. Open the event and compare the original value with what the rule expects (for example, the event carries severity as text, but the rule expects a number).
2. In **Mappings**, adjust the rule to convert the field to the expected format.
3. Reprocess the event and confirm.

### Required field missing {#campo-obrigatório-faltando}

**Symptom:** error "required field 'timestamp' missing".

1. If the field exists in the original event under another name, point the rule to that name in **Mappings**.
2. If the vendor truly does not send the field, configure a default value for it in the rule.
3. Reprocess and confirm.

## Notes {#observações}

- **Quarantine is not permanent discard.** You can always reprocess an event after fixing the rule.
- **Everything is recorded.** Each discard and each reprocess is in the history, with who did it and when.
- **Retention.** Events stay in quarantine for a limited period and are then removed automatically. The exact retention time is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Next steps {#próximos-passos}

- **Is a lot falling into quarantine?** See [Troubleshooting Mappings](../normalization/troubleshooting.md).
- **Need to adjust a mapping rule?** See [Mappings](../normalization/overview.md).
- **Want to understand where events go after being normalized?** See [Destinations and Routing](../outputs/destinations.md) and [Configure Routes](../outputs/routing.md).
