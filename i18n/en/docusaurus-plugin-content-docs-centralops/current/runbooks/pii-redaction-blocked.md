---
sidebar_position: 8
title: "Events with PII redaction do not reach the destination"
description: Why events from a route with PII redaction do not reach the destination and go to the default destination or the resend queue, and how to find the cause and resolve it.
---

# Events with PII redaction do not reach the destination

Some routes remove or mask sensitive data (email, IP, documents) before sending events to an external destination: this is **PII redaction**. It comes **on by default**: in a normal installation, a route with redaction rules applies the redaction and delivers to the configured destination, as expected.

To protect the data, the platform works in "fail-safe" mode: if the route has redaction configured but the platform **cannot guarantee** it will be applied, the events do **not** go out to the external destination. Instead of risking leaking sensitive data in the clear, it diverts those events to the organization's **destination marked as default**. Any destination can have this role; it is no longer a fixed internal Wazuh. If the organization has no default destination, the events go to the **resend queue** with the reason "no route", where they are visible and reprocessable. This behavior is deliberate and is not what needs to be fixed. What you need to find out is **why** the guarantee failed.

There are two possible causes, and they do not carry the same weight:

| Cause | What it means |
|---|---|
| The route's **redaction specification** could not be interpreted | Rare, because the normal entry points already block it: validation is part of the API contract itself, so it applies to the screen, to direct calls, and to MCP, and importing a configuration package rejects the whole package before touching the database. Validating and applying are the **same** function, so a spec that passes on write applies in production. What remains is a direct database write, data older than the validation, or a corrupted record. |
| Someone **explicitly turned off** redaction at deploy, with `PII_REDACTION_ENABLED=false` | Exceptional. The switch is born **on**; to reach this state someone had to change it on purpose. Do not assume it is the normal state of your environment: confirm it. |

:::warning[Either cause takes down routing for the entire organization]
Both end at the same point in the code: the route does not compile, and the platform discards that organization's route list entirely. **All** routes stop, including those with no redaction at all, and all of the organization's traffic goes to the default destination.

That is why the symptom is "several destinations stopped receiving at the same time", and not "one route stopped". And that is why **the symptom alone does not say which of the two causes it is**: the mass diversion looks exactly the same in both cases. What tells them apart is step 1: asking the administrator whether the variable was turned off.
:::

In practice, you notice events "disappearing" from the external destination and appearing in the default destination. No data was lost: it was the protection at work. This page helps you identify and resolve this situation through the interface.

## When to use {#quando-usar}

- **Events stopped arriving at an external destination** (a third-party SIEM, a data lake, etc.) that you know is configured, but they keep appearing in the organization's default destination.
- **You just configured PII redaction** on a route and events are not reaching the expected destination.
- **You cannot save a route** with redaction rules because the screen shows a validation error.
- **Spikes in the diversion (fallback) counter** appear on the Dashboard right after a configuration change or a maintenance window.

## Symptom 1: events do not reach the external destination, but reach the default destination {#sintoma-1-eventos-não-chegam-ao-destino-externo-mas-chegam-ao-destino-padrão}

Events from a route with PII redaction stop appearing in the external destination and start appearing in the organization's destination marked as default (or in the resend queue, if there is none).

### What to check {#o-que-verificar}

**1. Confirm that the route has PII redaction configured**

1. Open the **Route → Routes** menu.
2. Locate the expected route and open its detail.
3. Look for the PII redaction section. If rules are listed (for example, masking the user's email or removing a document field), the route **has** redaction configured.

**2. Confirm the diversion on the Dashboard**

1. Open the **Overview → Dashboard** menu.
2. Locate the routing information and the counter of events diverted to the default internal destination.
3. If this counter has been **growing over the last few minutes**, it is a sign that events from a route with redaction are being diverted: exactly the "fail-safe" behavior described above.

**3. See whether the diversion affects only this route or all of them**

Check whether the other external destinations are still receiving. If **all** stopped at the same time, you have confirmed that the organization's routing went down entirely, but **this does not say which of the two causes it was**: the turned-off variable and the invalid spec produce the same mass diversion. Only after eliminating the variable in step 1 does it make sense to hunt for the route with the most recently changed redaction, through the history in **Route → Routes**.

### How to resolve {#como-resolver}

#### Step 1: confirm with the administrator whether redaction was turned off at deploy {#passo-1-confirme-com-o-administrador-se-a-redação-foi-desligada-no-deploy}

This is the **first** item to eliminate, because it is quick and because it is the exceptional state: `PII_REDACTION_ENABLED` is born on. Ask the platform administrator, in these words, whether **anyone set `PII_REDACTION_ENABLED` to `false`** in the environment.

- **If the answer is yes**, that is the cause. And the reach is larger than it seems: it takes just **one** route in the organization having redaction configured for **all** of its routes to stop, both those with redaction and those without, and all traffic falls to the default destination while the switch is off. The fix is to turn it back on (or remove the variable, since the default is on), which requires a new deploy.
- **If the answer is no** (the most common case), the switch is on and the diversion comes from some route's redaction specification. Go to step 2.

> This environment variable is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

#### Step 2: look for the route with the problematic redaction specification {#passo-2-procure-a-rota-com-a-especificação-de-redação-problemática}

1. In **Route → Routes**, list the routes that have PII redaction rules.
2. Look at the **history** of each one and identify which was changed last, especially if the change came from outside the screen (configuration package import, API call, initial load). The screen rejects an invalid specification at save time; it is the other entry points that produce the problem.
3. Open the suspect route and **save the redaction specification again through the screen**. Validation runs on save and points to the rule that is out of format. The table under Symptom 2 lists the most common errors.
4. If you prefer to go back to the previous state, **restore a version from the history**. Restoring revalidates the route before applying it (destinations, redaction specification, and suppression key), so an old version that was already invalid is rejected instead of putting the broken route back in service.

#### If you need to escalate {#se-precisar-escalar}

When talking to the administrator, provide:

- The **name of the affected route** (visible in **Route → Routes**).
- The **destination** that should receive the events.
- The **count of diverted events** observed on the Dashboard and since when it has been rising.
- Whether the diversion affects **one route or all** of the organization's routes.

Once the cause is fixed, **new events** go back to following the route normally and reaching the external destination.

> **Events that were already diverted** were safely kept in the organization's default destination (or in the resend queue, if there is none): they were not lost. Resending these old events to the correct destination is an audit procedure that must be conducted by the platform team, not an immediate action in the interface.

## Symptom 2: the route does not save because of an invalid redaction rule {#sintoma-2-a-rota-não-salva-por-causa-de-uma-regra-de-redação-inválida}

When creating or editing a route with PII redaction, the screen shows a validation error and does not allow saving.

### What to check {#o-que-verificar-1}

The platform validates redaction rules **before** saving, so the error indicates that some rule is out of the accepted format. The most common reasons are:

| Problem | How to fix |
|----------|---------------|
| The rule points to an internal-use field of the event | Point the rule only to event data fields (the raw or normalized content), never to the event's internal metadata. |
| The rule points to the entire event, not a specific field | Indicate the exact field to be redacted (for example, the user's email), not the event as a whole. |
| The chosen action is not supported | Use one of the available actions: mask, hash, partially show, or remove the field. |
| Invalid numeric parameters | When masking with a fixed length, use a positive integer. When partially showing, define how many parts to keep (start and/or end). |

### How to resolve {#como-resolver-1}

1. Adjust the rule pointed to in the error message according to the table above.
2. Save again. If there is still an error, the message will indicate the next rule to fix.

## Symptom 3: the event reaches the destination with the redaction mark applied {#sintoma-3-o-evento-chega-ao-destino-com-a-marca-de-redação-aplicada}

An event appears in the destination carrying, along with it, a list of the redactions that were applied to it (for example, indicating that the email was masked and a document field was removed).

### How to resolve {#como-resolver-2}

This is **expected and correct**: no action is needed.

- The event was redacted according to the route's rules.
- The list of applied redactions serves as an audit record (it shows exactly what was masked or removed).
- The destination receives the reduced version of the event, without the original sensitive data.

## How to avoid the problem {#como-evitar-o-problema}

Before putting a route with PII redaction into production:

- **Always create and edit redaction through the screen** for creating/editing the route (see Symptom 2). The screen validates before saving; it is the path that does not let an invalid specification through. When the route comes from a configuration package import or an API call, open it on the screen afterward and save once to confirm it is valid.
- **Test with a small volume** using the route's canary mode (a low fraction of traffic), in **Route → Routes**, before directing the whole flow.
- **Monitor the Dashboard** in **Overview → Dashboard** to confirm that events are reaching the destination and that the diversion counter is not rising.

> PII redaction is on by default. If you still want to confirm that no one turned it off in your environment (`PII_REDACTION_ENABLED=false`), ask the platform administrator: it is a variable set at deploy, outside the interface.

## When to escalate {#quando-escalar}

If the problem continues after the checks above, gather the information visible in the interface and send it to the platform administrator or support:

- The **name of the affected route** (in **Route → Routes**).
- The **destination** that should receive the events.
- The **count of diverted events** shown on the Dashboard and how long it has been growing.
- The **error message shown on screen**, if the problem is when saving the route (Symptom 2).
- The administrator's answer about `PII_REDACTION_ENABLED` (on, which is the default, or turned off at deploy).

With this information, the platform team can separate the two scenarios: a switch turned off in the environment, which is resolved by turning it back on at deploy, or a redaction specification that the platform cannot interpret, which is resolved on the route itself.

## Related pages {#páginas-relacionadas}

- [Routes and routing](../outputs/routing.md)
- [Events diverted to the internal Wazuh](../runbooks/dispatcher.md)
