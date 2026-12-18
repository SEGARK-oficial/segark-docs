---
sidebar_position: 2
title: CML — The mapping language
description: What CML is, when to create or edit a mapping, how it turns raw events into OCSF and how CentralOps versions, tests and reverts each change
---

# CML — CentralOps Mapping Language

**CML is the CentralOps language for turning each security vendor's raw events into the standardized OCSF format.** Each integration has a mapping written in CML that says, field by field, how the vendor's original event becomes a normalized event the rest of the platform understands.

You work with mappings on the **Normalize → Mappings** screen. For the detailed reference of each language field, see the [DSL Specification](./dsl-spec.md).

## When to use {#quando-usar}

You create or edit a mapping when you need to decide how a source's raw events become OCSF events. Real scenarios:

- **New integration connected.** You just connected a Sophos integration in **Integrations** and need to define how raw alerts become OCSF events (severity, host, user, observables) before they flow to destinations.
- **The vendor changed its schema.** The supplier updated the product and new fields started appearing in **Normalize → Drift**. You need to decide what to map, what to ignore and update the mapping.
- **Events falling into quarantine.** The **Overview → Pipeline health** or **Normalize → Quarantine** screen shows events that failed normalization (for example, a required field came empty). You adjust the mapping to fix the rule and reprocess.

## What CML is {#o-que-é-cml}

A CML mapping is a list of **rules**, and each rule describes a simple transformation:

| You define | Meaning |
|---|---|
| Where the value comes from | Which field of the vendor's raw event (or a fixed value, or a list of fields to try in order) |
| Where it goes | Which field of the normalized OCSF event receives that value |
| How it is transformed | Value translation tables and type conversions (text → date, text → number, etc.) |
| When the rule runs | Conditions for the rule to run only on certain events |
| What to do if it is missing | A default value, or mark the field as required (if it comes empty, the event goes to quarantine) |

CML is **declarative**: you describe the desired result, you do not write a program with loops and conditionals. This is intentional. In exchange for less freedom, you get:

- **Predictability** — the same mapping always produces the same result.
- **Auditability** — you can compare two versions and see exactly what changed in behavior.
- **Testability** — you can test the mapping against real events before publishing.

## How an event is transformed {#como-um-evento-é-transformado}

Each raw event goes through a fixed sequence, with no branching:

1. **Preparation** — reusable extractions run once (for example, opening a JSON that came embedded as text inside the event).
2. **Rules, one by one, in order.** For each rule:
   - If the rule's condition does not match, the rule is skipped and the field is not written.
   - The value is taken from the source (vendor field, fixed value, or the first source that exists in the list of alternatives).
   - If it comes empty, the default value is applied.
   - Conversions and translation tables are applied, always in the same order.
   - If the rule is required and the value is still empty, the event goes to **quarantine** (it is never silently discarded).
   - The final value is written to the OCSF target field.
3. **Normalized event ready.** The result has three parts: the normalized OCSF event, the event's internal metadata (source, mapping version, collection time) and the vendor's payload.
4. **Raw reduction.** Only after all the rules have run over the FULL payload — normalization fidelity is preserved — can the mapping prune the copy that goes on to delivery.

After that, the normalized event goes to the routing engine, which decides which destinations receive the event. See [Routing](../outputs/routing.md). Before delivery, each destination can apply PII redaction — see [PII redaction](../outputs/pii-redaction.md).

Important points:

- **Guaranteed order.** Each rule's transformations always run in the same order. The result is deterministic.
- **Failure becomes quarantine, never loss.** An empty required field sends the event to quarantine, where you can inspect and reprocess it.
- **New fields become drift.** Any field present in the raw event that no rule consumes is detected automatically and appears on the Drift screen for you to decide what to do.
- **Prunable raw event.** The vendor's payload accompanies the normalized event, but not always in full: the mapping can remove or shorten parts of it (the `raw_reduction` block) and a routing rule can discard it entirely (**Discard the raw event**). The default mappings already remove null fields; the Sophos Detection one also removes the `rawData` subtrees that were already extracted into the normalized event.

:::warning[The delivered raw may not be the received raw]
If you depend on the original payload for forensics, check the mapping's `raw_reduction` block and the **Discard the raw event** option on the route that feeds that destination. The normalized event (OCSF) is never affected by these prunings.
:::

## What a mapping looks like (example) {#como-é-um-mapeamento-exemplo}

Below is a minimal mapping. You do not need to memorize the syntax — the mapping editor on the **Normalize → Mappings** screen helps you build and validate each rule. The example is for you to recognize the structure:

```jsonc
{
  "preprocess": [],
  "rules": [
    // metadados OCSF fixos
    { "target": "normalized.class_uid",   "const": 2004 },
    { "target": "normalized.class_name",  "const": "Detection Finding" },

    // campo simples com conversão de tipo (data ISO → epoch)
    {
      "target": "normalized.time",
      "source": "eventTime",
      "type_cast": "iso_to_epoch",
      "required": true
    },

    // severidade traduzida por uma tabela de valores
    {
      "target": "normalized.severity_id",
      "source": "severity",
      "value_map": { "critical": 5, "high": 4, "medium": 3, "low": 2 },
      "default": 0
    },

    // título, tentando campos alternativos em ordem
    {
      "target": "normalized.finding_info.title",
      "source": "ruleTitle",
      "fallback_source": ["attackType", "description"],
      "default": "Unknown Detection"
    },

    // regra que só roda quando o campo existe no evento
    {
      "target": "normalized.actor.user.email_addr",
      "source": "mailFrom",
      "when": { "exists": "mailFrom" }
    }
  ]
}
```

For the complete reference of each field, condition, conversion and error handling, see:

- **[DSL Specification](./dsl-spec.md)** — formal reference of each field
- **[Cookbook](./cookbook.md)** — recipes for common problems
- **[Operators reference](./operators-reference.md)** — all conversions, conditions and preparation operations
- **[Use cases](./use-cases.md)** — step by step per vendor (Sophos, Defender, Wazuh)

## Governance: test, version and revert {#governança-testar-versionar-e-reverter}

In CentralOps, a mapping's entire lifecycle happens inside the product, on the **Normalize → Mappings** screen. You do not need external tools to version or approve changes.

### Test before publishing (dry-run) {#teste-antes-de-publicar-dry-run}

Before publishing a new version, you test the mapping against real events already collected, without affecting production:

1. Open the mapping in **Normalize → Mappings**.
2. Edit the rules in the mapping editor.
3. Run the mapping test (dry-run) against the sample of events collected in recent days.
4. CentralOps shows a summary: percentage of rules that applied, percentage of events that would go to quarantine, fields that stayed always empty and new fields (drift) the change would introduce.
5. If the result is good, publish the new version. CentralOps only lets you publish after you have tested.

Result: every mapping in production went through a test against real events before going live.

### Version history {#histórico-de-versões}

Each published change creates a new version of the mapping, and earlier versions are **never deleted**. On the mapping's screen you see the full history, with:

- Who made the change and when.
- The change's description message.
- The difference from the previous version (rules added, removed or changed).
- The summary of the test that validated that version.

This history serves as an audit trail for compliance.

### Revert to a previous version {#reverter-para-uma-versão-anterior}

If a new version caused a problem, you revert to a previous version from the mapping's history. The switch is immediate and no in-flight event is lost — the next events start using the chosen version within seconds.

### New vendor fields (drift) {#campos-novos-do-vendor-drift}

On each collection, CentralOps compares the fields your rules consume with the fields actually present in the raw event. Fields that appeared but nobody mapped are listed in **Normalize → Drift**, where you can:

- Filter by vendor and event type.
- Mark fields as **ignore** (they stop alerting).
- Mark fields as **map** (they enter your to-do list for updating the mapping).
- Ignore several at once when the vendor adds irrelevant internal telemetry.

On many platforms, the evolution of the vendor's schema goes unnoticed. In CentralOps it is actively surfaced for you to decide what to do.

## Step-by-step use cases {#casos-de-uso-passo-a-passo}

To see real mappings being built for specific vendors (Sophos, Microsoft Defender, Wazuh), see [Use cases](./use-cases.md).

## On the roadmap (not yet available) {#no-roadmap-ainda-não-disponível}

The items below are planned and are **not yet available** on the platform. Do not count on them today:

- **AI-assisted mapping suggestion** — automatic rule generation from a raw event sample and the target OCSF schema.
- **Quality check in the test** — automatic warnings during the dry-run (for example, missing required OCSF fields, translation tables that are too large).

## Next steps {#próximos-passos}

- **[DSL Specification](./dsl-spec.md)** — formal, detailed reference of each field
- **[Cookbook](./cookbook.md)** — recipes for real problems
- **[Use cases](./use-cases.md)** — Sophos, Defender, Wazuh step by step
- **[Operators](./operators-reference.md)** — all conversions and conditions
- **[Troubleshooting](./troubleshooting.md)** — how to diagnose mappings in production
- **[Routing](../outputs/routing.md)** — how the normalized event is sent to destinations
- **[Destinations](../outputs/destinations.md)** — catalog of output destinations
