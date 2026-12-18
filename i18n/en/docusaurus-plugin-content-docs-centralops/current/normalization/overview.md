---
sidebar_position: 1
title: Normalization (overview)
description: The stage that converts alerts from any vendor into a single, standardized format, ready for your SOC tools.
---

# Normalization (overview)

**Normalization** transforms the alerts that arrive from different security vendors into a **single, standardized format**. Each vendor (Sophos, Wazuh, Microsoft Defender, etc.) uses its own field names and structures; normalization translates all of that into a common model, so your searches, dashboards, and response rules work the same way no matter where the alert came from.

In CentralOps, normalization is the **first stage** each alert goes through before being routed and delivered to your destinations.

```
Coleta  →  Normalização  →  Roteamento  →  Destinos
(alertas    (padroniza      (decide para    (SIEM, data
 de qualquer  o formato)     onde enviar)     lake, etc.)
 fornecedor)
```

## When to use it {#quando-usar}

Normalization acts automatically on every alert that enters the platform. You need to look at it, and adjust a **mapping**, in situations like these:

- **You turned on a new vendor** (for example, you started collecting alerts from Sophos) and want those alerts to show up in your SIEM already in the standard format, without having to rewrite queries by hand for each source.
- **An important field is empty or wrong** in the alerts from a source (for example, the time or the title of the detection does not arrive as expected) and you need to fix how that field is read.
- **New fields appeared** in what the vendor sends (an update to its product added information) and you want to incorporate them into the standard format so you do not lose that data.

## How it works {#como-funciona}

Each alert source has a **mapping**: a set of rules that says "take this piece of data from the original alert and put it in this standard field". The platform applies the mapping to each alert that arrives and produces the standardized version.

The mapping editor shows the three things side by side: the raw sample the vendor sent, the rules that translate it, and the standardized envelope that comes out the other side.

![Mapping editor with sample, rules, and normalized envelope](/img/centralops/console/console-editor-mapping.png)

The left panel brings real event samples from that source, stored as traffic passes through. Choosing one triggers the simulation: the right panel shows the result without writing anything, and the counter at the top says how many samples passed and how many failed. This is how you check a rule before saving it.

Mappings have three important characteristics:

| Characteristic | What it means for you |
|---------------|---------------------------|
| **Visual** | You build the rules through the platform's screens, field by field, without writing code. |
| **Versioned** | Each time you save, a new version is recorded in the history, with a description of what changed. You can compare versions and go back to an earlier one. |
| **Testable** | Before activating a version, you can test it against real sample alerts and see the result, without affecting what is in production. |

## Where it is in the platform {#onde-fica-na-plataforma}

Everything related to normalization is in the **Normalize** group of the side menu:

| Screen | What it is for |
|------|----------------|
| **Mappings** | List of mappings. This is where you create, edit, and test the rules for each source. |
| **Drift** | Shows **new fields detected** in alerts: information the vendor started sending that is not yet in your mapping. |
| **Quarantine** | Alerts that could not be normalized (for example, a required field came in missing). You can investigate and reprocess them. |

The screen that summarizes the progress of normalization (volume processed, how much went to quarantine, mapping quality) is outside this group, in **Overview → Pipeline health**.

## Create or adjust a mapping {#criar-ou-ajustar-um-mapeamento}

From the **Normalize → Mappings** menu:

1. **Open or create the mapping.** Click an existing mapping to edit it, or create a new one for the desired source.
2. **Build the rules.** For each piece of information you want in the standard format, add a rule pointing to which field of the original alert it comes from. The platform offers ready-made transformations for common cases (convert a date format, use an alternative field when the main one is missing, set a default value, extract lists of items such as IPs or hashes).
3. **Test before activating.** Use the editor's test to run the mapping against real sample alerts. The result shows what the standardized alert would look like and points out rules that would fail. Adjust until it is clean.
4. **Save the new version.** When saving, describe what changed. This version takes effect for the next alerts and is recorded in the history.

:::tip
When the **Drift** screen points to a new field, you can go straight from it to the corresponding mapping, with the field already pre-filled, and decide whether you want to incorporate it.
:::

## What happens after normalization {#o-que-acontece-depois-da-normalização}

After an alert is standardized, it automatically continues through the rest of the pipeline:

1. **Routing**: the platform decides which destination(s) the alert should go to, based on conditions you configure. (This stage is in **Route → Routes**, available to administrators.) See [Outputs & Routing](../outputs/overview.md).
2. **Sensitive data masking**: when configured, sensitive information (PII) can be masked or removed before delivery, per route. See [PII masking](../outputs/pii-redaction.md).
3. **Destinations**: the alert is delivered to your destinations: SIEMs, data lakes, and others. See [Available destinations](../outputs/destinations.md).

**No alert is lost.** If an alert does not fit any routing rule, it falls into a safety route that always sends it to a default destination. That default destination is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Next steps {#próximos-passos}

- **See examples by vendor:** [Use cases](use-cases.md)
- **Look up recipes for common problems:** [Cookbook](cookbook.md)
- **Troubleshoot normalization problems:** [Troubleshooting](troubleshooting.md)
