---
sidebar_position: 5
title: "Use cases — step-by-step guides"
description: Step by step to create, test with Dry Run and activate a mapping on the Mappings screen, with examples for Microsoft Defender, Sophos and a brand-new vendor.
---

# Use cases — step-by-step guides

This page shows, step by step in the interface, how to create and activate a mapping that turns a vendor's events into CentralOps' standardized format. It uses real examples (Microsoft Defender, Sophos and a brand-new vendor from scratch) to guide you from the first event received to the normalized event ready to be delivered to destinations.

A mapping tells CentralOps **which fields of the original event correspond to which fields of the standard format** (severity, device, user, indicators). You create and edit all of this through forms on the Mappings screen — there is no need to write any code.

## When to use {#quando-usar}

- **Onboarding a new vendor:** you just connected an integration (for example, a new EDR) and events are arriving, but with the vendor's own fields. You need to create a mapping so that severity, host and indicators show up correctly in the destinations, which is where you search for the event.
- **Fields missing from alerts:** analysts complain that the host name or the user does not appear in a phishing alert. You open that vendor's mapping, identify the source field that has no link and fix it.
- **Vendor changed the format:** the vendor started sending severity as text ("high") instead of a number, and events began landing in Quarantine. You adjust the severity conversion in the mapping and reprocess.

---

## Before you start: the life cycle of a mapping {#antes-de-começar-o-ciclo-de-um-mapeamento}

Every mapping follows the same cycle on the **Normalize -> Mappings** screen:

1. **Create / open** the vendor's mapping.
2. **Link the fields** from source (the vendor's) to target (the standard format).
3. **Test** with sample events using the simulation (Dry Run), without affecting production.
4. **Review coverage** — which of the vendor's fields were left out.
5. **Activate** — from then on, events are normalized and move on to delivery.

The examples below apply this same cycle to vendors of increasing complexity.

---

## What every mapping needs to fill in {#o-que-todo-mapeamento-precisa-preencher}

Regardless of the vendor, the standardized result always has a set of basic fields. When building the mapping, make sure these are linked to some source:

| Standardized field | What it represents | Required? |
|-------------------|------------------|--------------|
| Event type | The category of the event (e.g.: security detection) | Yes |
| Time | When the event occurred | Yes |
| Identifier | Unique event ID at the vendor | Yes |
| Severity | The seriousness, standardized on a common scale | Yes |
| Title / message | The readable summary of what happened | Recommended |
| Device | Host, machine or equipment involved | Recommended |
| User / actor | Who was involved | Recommended |
| Indicators | IPs, emails, hashes, files, processes (the IOCs) | Recommended |
| Product identification | Name and manufacturer of the source tool | Recommended |

Required fields are the ones that, if not filled in, send the event to **Quarantine**. Always map them first.

---

## Case 1: Microsoft Defender for Endpoint (detection) {#caso-1-microsoft-defender-for-endpoint-detecção}

**Vendor:** Microsoft Defender XDR
**Event type:** endpoint detection alert
**Complexity:** high (several indicators, event with a nested structure)

Defender is a first-class vendor in CentralOps, integrated both as a source and as a destination. This case reinforces that the platform is vendor-neutral: the same normalization applies to Sophos, Microsoft, Wazuh or any other tool.

### The challenge of this event {#o-desafio-deste-evento}

A Defender detection alert carries a list of evidence, and each piece of evidence can be a file, a process or a user. You want **each of these pieces of evidence to become a separate indicator** in the standardized event, so analysts can pivot by hash, by process name or by user.

### Steps in the interface {#passos-na-interface}

1. Go to **Normalize -> Mappings** and click to create a new mapping.
2. Select the vendor (Microsoft Defender) and the detection event type.
3. Fill in the basic fields:
   - **Severity:** Defender sends text ("informational", "low", "medium", "high", "critical"). Configure the conversion to CentralOps' standard severity scale.
   - **Status:** Defender classifies as true positive / false positive. Link this field to the standardized status.
   - **Time, identifier and title** linked to the corresponding alert fields.
   - **Device and user** linked to the machine name/ID and the assigned owner.
4. Configure the **indicators** from the list of evidence. Since the list mixes different types, set up a separate indicator for each type:
   - file path and hash,
   - process name and command line,
   - user.

   When the evidence carries a list, check the option that generates **one indicator per item** in the list, so you do not lose evidence.
5. Enable **duplicate removal** for the indicators, so repeated values (e.g.: the same recipient mentioned twice) appear only once.
6. Click **Dry Run** with sample events and check the result.

### Expected result {#resultado-esperado}

Once activated, a Defender "credential dumping" alert arrives normalized already with:

- standardized severity,
- status (true/false positive) translated,
- host, operating system and responsible analyst filled in,
- and a list of indicators with the file `lsass.dmp`, its hash, the process `ntdsutil.exe`, the command line and the user, each one searchable in the destination CentralOps delivered the event to (your SIEM, data lake or bucket).

> **About the severity scale:** each vendor uses its own scale. The mapping translates the vendor's scale to CentralOps' standardized scale. Always check in the simulation that "medium", "high", etc. landed at the expected level.

---

## Case 2: Sophos XDR detection (email) {#caso-2-detecção-do-sophos-xdr-e-mail}

**Vendor:** Sophos Central
**Event type:** email security detection (phishing)
**Complexity:** high (nested field with email details, several indicators)

### The challenge of this event {#o-desafio-deste-evento-1}

Sophos delivers the detection as a "flat" event, but the most useful details (client IP, sender, recipients and attachments) come packed inside a nested field. You want to **unpack that nested field** and extract the indicators from it.

### Steps in the interface {#passos-na-interface-1}

1. In **Normalize -> Mappings**, create a new mapping for Sophos (detection type).
2. Enable **preprocessing of the nested field**: indicate which event field contains the packed email details, so CentralOps expands it and makes the inner fields (IP, sender, recipients, attachments) available to the mapping.
3. Fill in the basic fields (type, time, identifier, title, device).
   - **Severity:** Sophos sends a number. Link it directly to the severity field — check in the simulation that Sophos' numeric range makes sense on the standard scale (see the note below).
   - **Title:** use the detection rule as the main title and configure a **fallback value** (the attack type) in case the title comes back empty.
4. Map the **MITRE ATT&CK tactics** from the event to the standardized format, to enrich the investigation.
5. Configure the **indicators** from the already-expanded email fields:
   - source IP,
   - sender email,
   - recipient emails (generate **one indicator per recipient**),
   - hash and name of each attachment (generate **one indicator per attachment**).
6. Enable **duplicate removal** for the indicators.
7. Run the **Dry Run** and check coverage.

### Expected result {#resultado-esperado-1}

A Sophos phishing detection arrives normalized with the sender's IP, the attacker's email, the two recipients as separate indicators, and the two attachments (with name and hash) — all ready for correlation and blocking.

> **About Sophos severity:** Sophos uses its own numeric scale. By default, the value is stored as it came, with no rescaling. If your team needs to align this scale with CentralOps' standardized severity, configure a value conversion in the mapping. Decide this consciously — do not let it happen by accident.

---

## Case 3: Sophos alert (firewall / EDR) {#caso-3-alerta-do-sophos-firewall--edr}

**Vendor:** Sophos Central
**Event type:** firewall or EDR alert
**Complexity:** medium (no nested field, simple indicators)

### The challenge of this event {#o-desafio-deste-evento-2}

Sophos alerts are simpler than detections: all the data already comes flat. Here the focus is on showing the **differences** compared to Case 2.

### Differences compared to the detection mapping {#diferenças-em-relação-ao-mapeamento-de-detecção}

| Aspect | Detection (Case 2) | Alert (Case 3) |
|---------|-------------------|-----------------|
| Nested field | Needs to expand the email field | None — everything is already flat |
| Time | A single time field | Try the creation time and, if it is missing, use the logged time as a fallback |
| Severity | Direct number | Text ("high", "medium"…) — configure the conversion to the standard scale |
| Indicators | IPs, emails, hashes (lists) | Only host and tenant identifier — no lists |
| MITRE tactics | Present | Absent — do not map |

### Steps in the interface {#passos-na-interface-2}

1. Create the Sophos alert mapping in **Normalize -> Mappings**.
2. Configure the **time** with a fallback value: use the creation time as the primary and the logged time as the backup.
3. Configure **severity by text**, translating "critical/high/medium/low/info" to the standardized scale.
4. Link **device** (name, host, type) and **user** (name, ID) to the agent and person fields.
5. Configure simple indicators: device identifier and name, and tenant identifier.
6. Run the **Dry Run** and activate.

---

## Case 4: Brand-new vendor from scratch (template) {#caso-4-vendor-novo-do-zero-template}

**Vendor:** Acme EDR (fictional)
**Event type:** detection / threat
**Complexity:** starting point for a vendor that is not yet supported

### Scenario {#cenário}

You are integrating "Acme EDR", a new endpoint detection platform. You already received a few sample events and want a working mapping in about 30 minutes.

### Step 1: See which fields the standard expects {#passo-1-veja-quais-campos-o-padrão-espera}

Before mapping, remember the basic fields every standardized event needs (see the table at the beginning of this page): type, time, identifier, severity, device, user, indicators and product identification. These are your "skeleton".

### Step 2: Compare the vendor's fields with the standard {#passo-2-compare-os-campos-do-vendor-com-o-padrão}

Look at a sample Acme event and note the correspondence. For example, for an event like this:

- `event_id` -> event identifier
- `timestamp` -> time
- `alert_name` -> title
- `alert_severity` -> severity
- `machine.hostname` -> device name
- `user.username` -> user
- `process.name`, `file.path`, `file.hash` -> indicators (IOCs)

This correspondence table is what you will reproduce in the mapping forms.

### Step 3: Build the initial mapping {#passo-3-monte-o-mapeamento-inicial}

1. In **Normalize -> Mappings**, create a new mapping and select the Acme vendor.
2. Fill in the **required fields** first (type, time, identifier, severity) — this way you fail early if something is missing.
3. Then link **device** and **user**.
4. Finally, configure the **indicators** (process name, file path, hash).
5. Fill in the product identification (name "Acme EDR", manufacturer "Acme").

### Step 4: Test with the simulation (Dry Run) {#passo-4-teste-com-a-simulação-dry-run}

1. Save the mapping.
2. Click **Dry Run** with your sample events.
3. Review the result:
   - **Did all events pass?** Look for fields marked "100% default value" — a sign that the link picked up nothing and you need to adjust the source.
   - **Did any event go to Quarantine?** Check the reason — it is usually a missing required field or a conversion (e.g.: of time) that failed.
   - **Was any of the vendor's fields left out?** The **Drift** screen (in Normalize -> Drift) lists new/unused fields. Decide which ones are worth mapping.

### Step 5: Iterate based on the findings {#passo-5-itere-com-base-nos-achados}

Typical adjustments after the simulation:

| Finding in the simulation | Action |
|---------------------|------|
| A network IP field appears in half the events, but is not mapped | Add it as an indicator, generating one per list item |
| Severity sometimes comes back empty and falls back to the default value | Mark that rule as intentional, so the panel does not flag it as a problem |
| A field (e.g.: parent process) is not actionable | Ignore it — there is no need to map everything |

### Step 6: Activate — and the event moves on to delivery {#passo-6-ative--e-o-evento-segue-para-a-entrega}

When the simulation shows reasonable coverage (most fields mapped or consciously ignored):

1. **Save** the mapping — CentralOps records a new version.
2. **Activate** the mapping — events start being normalized.
3. From then on, each normalized event **moves on automatically to delivery**:
   - If there are **active routing rules**, the event is sent to the destinations that match the conditions (severity, vendor, etc.).
   - If no rule applies, the event goes to the **default destination**, making sure nothing is lost.
   - A single event can be sent to **several destinations at the same time** (for example, one path to the main SIEM and another to low-cost storage).

> Creating and activating routing rules and configuring destinations are done by the administrator, on the **Route -> Routes** and **Route -> Destinations** screens (visible only to administrators). See [Routing and Destinations](../outputs/routing.md) and [Destinations](../outputs/destinations.md).

---

## Flow summary {#resumo-do-fluxo}

| Phase | Action | Where, in the interface | Effort |
|------|------|--------------------|---------|
| Discovery | Review sample events and the vendor's fields | Normalize -> Mappings / Drift | ~5 min |
| Skeleton | Fill in the required fields (type, time, ID, severity) | Normalize -> Mappings | ~5 min |
| Mapping | Link device, user and indicators | Normalize -> Mappings | ~10 min |
| Testing | Run Dry Run, review drift and iterate | Mappings + Drift | ~10 min |
| Activation | Save and activate the mapping | Normalize -> Mappings | ~5 min |
| **Total** | | | **~35 min** |

**Tips:**

- Always start with the required fields — this way the event fails early and visibly if something critical is missing.
- For fields that can come from more than one place in the event, configure a **fallback value**.
- For lists (several recipients, several attachments), generate **one indicator per item**.
- Run the Dry Run early and often — it catches most problems before production.
- Once activated, the result is **vendor-neutral**: the same normalized event can go to any configured destination.
- If some routing or destination behavior is not available to you, it is probably administrator-only — talk to the platform administrator.
