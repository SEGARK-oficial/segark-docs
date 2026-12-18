---
sidebar_position: 14
title: Test routes, view the flow, and roll back changes
description: Simulate a route change before activating it, visualize the Collection → Routing → Destinations path, and go back to a previous version if something goes wrong
---

# Test routes, view the flow, and roll back changes

Before a routing rule goes live, you can simulate what it would do with real events, follow the **Data flow** screen to see where everything is going, and, if something goes wrong, roll the route back to a previous version. These are three tools that make routing changes safe: **simulate (test)**, **view the flow**, and **roll back**.

**Who uses it**: these tools are available only to platform administrators. The **Routes**, **Data flow**, and **Destinations** screens appear only in the administrator profile.

## When to use it {#quando-usar}

- **Before publishing a new rule**: an analyst created a rule to send only critical Sophos alerts to the SIEM. Simulate first to confirm that the right events match the rule and that nothing important falls to the default destination by mistake.
- **Investigate a destination that stopped receiving**: the SOC notices that Splunk has not received events for an hour. Open **Data flow** to see whether events are reaching the right rule or being diverted to another destination.
- **Recover from a bad change**: someone adjusted a rule's condition and the volume at the default destination spiked. Instead of rebuilding the rule by hand, roll back to the last version that worked.

## Simulate: test before publishing {#simular-teste-antes-de-publicar}

Simulation evaluates how a rule (new, edited, or current) would route events **without actually delivering anything**. You see which destination each event would go to and which rules would never be reached.

:::note[Simulation evaluates only the condition and the destination]
What simulation answers is "does this rule catch this event, and where does it go?". It does **not** apply sampling, it does **not** apply suppression, and it does **not** apply dropping of the raw event (`drop_raw`); all of those stages are left out of the test. A route can pass simulation cleanly and still drop a good part of the traffic in production.

To see the **real outcome** of an event, including **Suppressed**, **Sampled out**, or **In quarantine**, the tool is [live capture](../operations/live-capture.md), which records real traffic for a set time and shows what happened to each event.
:::

### How to simulate {#como-simular}

1. Open the **Route → Routes** menu.
2. Create a new rule or open an existing one to edit.
3. Fill in the rule: name, condition (which event it catches), action (forward or drop), destination(s), priority, and canary percentage.
4. Before saving, use the option to **simulate** the rule. CentralOps gathers a sample of recent events and shows where each one would go.

### Reading the simulation result {#lendo-o-resultado-da-simulação}

The result summarizes what would happen to the sample of events:

| What appears | Meaning | What to look for |
|---|---|---|
| Total evaluated | How many events were tested | If zero, there were no recent events to simulate; try again after the pipeline receives traffic |
| Forwarded | Events that matched a forwarding rule | Ideally greater than zero |
| Dropped | Events that matched a drop rule | Expected if the rule exists to cut noise |
| Fell to the default destination | Events that did **not** match any rule and went to the default destination | Attention: a high number indicates that some rule is not catching what it should |
| Distribution by destination | How many events went to each destination | Check the proportion; a lot of volume at the default destination suggests a badly configured condition |
| Unreachable rules | Rules that would never run | Critical: a rule listed here will **never** run (see "A rule that never runs" below) |
| Examples per event | Detail of individual events and the destination of each | Use it to inspect a specific case that ended up at the default destination |

Simulation can use **recent real events** (CentralOps re-reads the traffic that went through a moment ago): the test reflects reality, but the set changes with each run. Repeat the simulation a few times to gain confidence in the result.

## View the flow: from what comes in to what goes out {#visualizar-o-fluxo-do-que-entra-ao-que-sai}

The **Data flow** screen shows, in real time, the path of events: which rules are matching and which destinations are receiving. It is the way to answer questions such as "why are events not reaching Splunk?" or "is any destination overloaded?".

### How to open it {#como-abrir}

Open the **Route → Data flow** menu.

You see a diagram with:

- **Rule nodes**: each active routing rule, with the number of events it is catching per minute.
- **Destination nodes**: each destination, colored by health (healthy, idle, or disabled).
- **Arrows** connecting rules to destinations, with the event rate per second.
- **Zoom, drag, and hover details** to inspect any part of the flow.

### Interpreting the flow {#interpretando-o-fluxo}

When looking at a **rule** in the diagram:

| What appears | Meaning |
|---|---|
| Events per minute matching the rule | High volume = active rule; zero = the condition is not catching anything |
| Events actually forwarded | On a forwarding rule it is **always equal** to the number above: both come from the same match count. Neither the canary nor sampling separates one from the other; an event outside the canary does not even count as matched on that rule. The difference only appears when the action is drop, and then this number is zero |
| Events dropped per minute | Normal if the rule exists to cut noise |

When looking at a **destination** in the diagram:

| What appears | Meaning | What to do |
|---|---|---|
| Destination health | Healthy, idle, or disabled | "Idle" = no events arriving; check the rule that should feed it |
| Events per second delivered | The destination's current throughput | Compare with what is expected for your operation |
| Volume per minute | How much data is leaving for the destination | Use it to detect spikes and plan capacity |

## Roll back: return a rule to a previous version {#reverter-voltar-uma-regra-a-uma-versão-anterior}

Every change to a routing rule is recorded in that rule's history. Rolling back restores a previous version without having to delete and recreate the rule, which is useful for getting out of a bad configuration quickly.

### When to roll back {#quando-reverter}

- A condition change made the volume at the default destination spike.
- You changed a rule's destination and it started erroring; go back to the old destination.
- A priority change made a rule stop running; undo it.
- A canary test went badly and you want to return the rule to its previous state.

### How to roll back {#como-reverter}

1. Open the **Route → Routes** menu and select the rule you want to roll back.
2. Open the rule's version history. Each entry is a restore point with the **date, time, and who made the change**, from newest to oldest.
3. Identify the version that was working (for example, the one before the change that caused the problem).
4. Confirm the rollback to that version. The rule takes effect with that configuration, and the rollback enters the history as a **new** entry; nothing is deleted, so the change trail stays complete for auditing.

### Confirm the result {#confirme-o-resultado}

Right after rolling back, run a new **simulation** of the rule (same steps as in the "Simulate" section) to confirm that behavior returned to what is expected, for example, that the volume at the default destination normalized.

## Safe route change cycle {#ciclo-seguro-de-mudança-de-rota}

For any routing change, follow this cycle:

1. **Simulate** the rule and see where the events would go.
2. **Save** the rule.
3. **Wait a few minutes** for the pipeline to accumulate real traffic.
4. **Open Data flow** and check: are the rates healthy? Is the volume at the default destination normal?
5. **If something is wrong**, open the rule's history and **roll back** to the previous version.
6. **Simulate again** to confirm that the rollback fixed it.

## Common problems {#problemas-comuns}

### Many events falling to the default destination {#muitos-eventos-caindo-no-destino-padrão}

**What you see**: simulation or **Data flow** shows that most events are going to the default destination instead of the specific rules.

**Likely causes**:
- The rule's condition is too restrictive and does not match the real events (for example, it was written for one vendor, but the events come from another).
- There is no "catch-all" rule at the end of the list to serve as a safety net.
- A drop rule is cutting events by mistake.

**How to fix it**:
- Review the condition by simulating with real events and looking at the per-event examples, to see why they do not match.
- Make sure there is a final rule, with no condition, that serves as a safety net for everything not handled before.

### A rule that never runs {#uma-regra-que-nunca-executa}

**What you see**: simulation lists a rule as **unreachable**.

**Cause**: an earlier rule, marked as **final**, already catches these events and stops evaluation before it reaches your rule.

**Example**: a high-priority rule with no condition (catches everything) and marked as final prevents any lower-priority rule from running.

**How to fix it**:
- Reorder the rules, putting the most specific one **before** the one that catches everything (a lower priority number runs first).
- Or uncheck the "final" option on the rule that catches everything, so that evaluation continues to the following rules.

### A destination shows an error or is not receiving events {#um-destino-aparece-com-erro-ou-sem-receber-eventos}

**What you see**: in **Data flow**, a destination appears as disabled, idle, or with a connection error.

**Likely cause**: the destination was disabled, the credential expired, or the address is incorrect.

**How to fix it**:
1. Open the **Route → Destinations** menu and click the destination.
2. Use the **test connection** button to validate the credential and address.
3. If it fails, correct the data and save.
4. Go back and run a **simulation** to confirm that the rule still points to a valid destination.

:::note
Technical addresses, credentials, and low-level destination parameters are set by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.
:::

## Next steps {#próximos-passos}

- **Want to create or adjust rules?** See [Rule-based routing](./routing.md).
- **Test a change on a fraction of the traffic?** See [Canary routing](./routing-canary.md).
- **Need the real outcome of an event, not the simulation?** See [Live capture](../operations/live-capture.md).
- **A destination is not receiving?** See [Outputs & Routing (overview)](./overview.md).
- **Need the full history for auditing?** See [History and audit](../operations/history-audit.md).
