---
sidebar_position: 15
title: Personal data redaction per route (LGPD/GDPR)
description: "Mask personal data per route, with the full event at another destination: replace, pseudonymize, show partially or remove the field, for LGPD/GDPR."
---

# Personal data redaction per route (LGPD/GDPR)

Each delivery route can **mask personal data (PII)** before delivering the event to its destination. This way, the **same event** can arrive **complete** at a retention destination (data lake) and **masked** at your SIEM, meeting LGPD/GDPR without losing the ability to investigate.

The key point: redaction is configured **per route**, not on the whole event. One route masks; another preserves. The source is the same; only what each destination sees changes.

:::info[Who uses this screen]
The configuration of routes and redaction lives on administrator screens. Operators and analysts can **audit** the result (see which fields were masked), but editing the rules is done by a platform administrator.
:::

---

## When to use {#quando-usar}

- **Cost-effective tiering with compliance**: you want to keep the raw, complete event in the data lake (for forensic investigation and legal retention), but the same event must reach the SIEM **without emails, without the full IP and without passwords**, because more people have access to the SIEM.
- **MSSP / multiple customers**: each customer has their own destination. Before delivering a customer's events to their SIEM, you remove sensitive fields (passwords, documents) and pseudonymize usernames.
- **Right to be forgotten (GDPR)**: certain events cannot travel with personal data in the clear to a specific destination — you apply masking on that route and keep the rest of the flow intact.

---

## How it works {#como-funciona}

The same input generates different outputs depending on the route:

| Source | "Data Lake" route (no redaction) | "SIEM" route (with redaction) |
| --- | --- | --- |
| User email | kept | masked |
| Source IP | kept | partial (only the first blocks) |
| Password in the body | kept | removed |
| User name | kept | pseudonymized |

The original event is never altered: redaction is applied to a copy, which goes to that route's destination. When a route has no redaction, the destination receives the event exactly as it came in.

Each delivered event carries an internal mark indicating **which fields were masked in that delivery**. This is what enables the compliance audit described further below.

---

## The four ways to mask a field {#as-quatro-formas-de-mascarar-um-campo}

For each sensitive field, you choose **one** of the actions below.

| Action | What it does | When to use |
| --- | --- | --- |
| **Replace** | Swaps the entire value for a marker (e.g.: `[REDACTED]` or a sequence of `*`). It can use a fixed length so as not to reveal the original length. | Emails, names, any value the destination does not need to see. |
| **Pseudonymize** | Replaces the value with an irreversible code, always the same for the same value. The destination can **correlate** ("it was the same user") without seeing who it is. | A user name or identifier you need to track across events, but without exposing the identity. |
| **Show partial** | Keeps only part of the value: the first blocks of an IP, or the start/end of a text. The middle is masked. | IPs (keep the network, hide the host), documents, partial names. |
| **Remove the field** | Deletes the key entirely — the destination does not even know the field existed. | Passwords, tokens, fields that must **never** leave. |

### Details worth knowing {#detalhes-que-valem-saber}

- **Pseudonymizing is stable**: the same value always becomes the same code, which allows correlation. Avoid using it on low-variation fields (e.g.: a 4-digit PIN), because a value with few combinations can be deduced by trial and error. For those cases, prefer **Replace** or **Remove the field**.
- **Show partial is fail-safe**: if the configuration reveals too much or the value has an unexpected format, the platform masks the whole field instead of risking a leak.
- **Removing is different from zeroing out**: the field is truly deleted — it does not become an empty value that would still give away that something was there.
- **Lists are handled safely**: if the targeted field is a list of items, the whole list is masked, instead of the platform trying to guess item by item.

### What cannot be masked {#o-que-não-pode-ser-mascarado}

Only the event's data fields (the raw content and the normalized content) can be redacted. The event's **internal metadata** (information the platform uses for routing, tracking and auditing) is never touched — masking it would break the audit. The configuration screen does not let you select it.

---

## How to configure (administrator) {#como-configurar-administrador}

Redaction is part of a delivery route's configuration.

1. Open the **Route → Routes** menu.
2. Create a new route (or edit an existing one) that points to the destination that should receive the masked data.
3. For each sensitive field, add a redaction rule by choosing the field and one of the four actions above.
4. Save. The platform validates the configuration: invalid rules (nonexistent field or unknown action) are rejected at save time, with a message indicating the problem.

:::note[Advanced rule editing]
Depending on your environment's version, redaction rules can be edited in a guided per-field form or in a more technical rule editor inside the **Routes** screen. If you cannot find the redaction option when editing the route, talk to the platform administrator — the feature may not be enabled in this environment.
:::

### Control route (no redaction) {#rota-de-controle-sem-redação}

For a destination to receive the **complete** event, just create the route pointing to that destination and **add no redaction rule**. This is the typical path for the data lake.

---

## Verify that redaction is being applied {#verificar-que-a-redação-está-sendo-aplicada}

After events start flowing:

1. Open **Overview → Pipeline health**.
2. Select the destination that should be receiving the masked data.
3. Check that destination's delivery audit. Events that went through redaction carry the mark of which fields were masked.

If events arrive masked at the SIEM and complete at the data lake, the configuration is correct.

---

## If redaction is not being applied {#se-a-redação-não-estiver-sendo-aplicada}

If a destination that should receive masked data is receiving the complete event, check in this order:

1. **Does the route have redaction rules?** In **Route → Routes**, confirm that the route for that destination has at least one rule.
2. **Is the event landing on this route?** Check the route's condition — the event must satisfy the filter to be processed by it.
3. **Is the destination really receiving the events?** In **Overview → Pipeline health**, confirm that the destination is active and receiving deliveries.
4. **Is the feature enabled in the environment?** PII redaction comes **on out of the box** — what decides whether it acts is the route itself: with no masking rule configured, nothing is redacted and delivery stays identical. An administrator can turn it off globally in the platform configuration, but this is uncommon. **Important**: for safety, if redaction is off in the environment and a route requires masking, the events are **not delivered in the clear** — they are diverted to the internal default delivery, without leaking data.

---

## Important limits {#limites-importantes}

- **The default (catch-all) delivery never masks.** Events that match no route go to the default destination **complete**, by design — this path is the safety net that guarantees no event is lost. If a set of events needs to be masked, make sure it has its own route with redaction rules.
- **One field, one rule.** Each rule points to a specific field. There are no wildcards or expressions; to mask several fields, add several rules.
- **Reprocessing keeps the redaction.** If an event is redelivered (for example, after a temporary destination failure), the same route applies exactly the same redaction — without masking twice.

---

## Compliance checklist {#checklist-de-conformidade}

- [ ] **Identify PII**: list which fields are personal (email, IP, document, name, password).
- [ ] **Map destinations**: define which destination needs masked data (SIEM) and which receives everything (data lake).
- [ ] **Create routes**: one route per exposure level (full internal vs. masked external).
- [ ] **Choose the action per field**: replace, pseudonymize, show partial or remove.
- [ ] **Validate delivery**: confirm in **Pipeline health** that events arrive masked at the right destination.
- [ ] **Audit**: use the redacted-fields mark to prove execution in audits.

---

## Next steps {#próximos-passos}

- **Understand routing?** See [Outputs & Routing](./overview.md).
- **Configure destinations?** See [Destinations overview](./overview.md#tipos-de-destino-disponíveis).
- **Audit compliance?** See [LGPD/GDPR](../compliance/lgpd-gdpr.md).
