---
sidebar_position: 13
title: Gradual SIEM cutover (canary)
description: Migrate events from one SIEM to another gradually, from 0% to 100% to the new destination, with the same path per event and no lost events.
---

# Gradual SIEM cutover (canary)

Gradual cutover (canary) lets you migrate events from one destination to another **little by little**, without turning off the old destination all at once. You choose a percentage (from 0% to 100%) of the events that should go to the new destination; the rest keep going to the old destination. As you gain confidence, you raise the percentage until you reach 100%.

The system guarantees that **the same event always follows the same path**, including when it must be resent after a temporary failure. You do not need to worry about events "jumping" from one destination to another or about duplicates when you raise the percentage.

**Who uses this screen**: administrators configure the cutover; analysts and security engineers follow its progress.

## When to use {#quando-usar}

- **Switching SIEMs** — you are migrating from your current SIEM to a new one (for example, from an old Splunk to a new Splunk) and want to validate the quality and volume of the data in the new destination before turning off the old one.
- **Testing a new destination with real traffic** — you added a destination (a data lake, another SIEM, a message broker) and want to send a small sample of real production traffic, without risking lost events if something goes wrong.
- **Reducing the risk of a big change** — instead of redirecting 100% of events at once, you prefer to go from 10% to 25%, 50%, and 100%, watching the destination's health at each stage and being able to step back at any time.

## How it works, in one sentence {#como-funciona-em-uma-frase}

A route with a cutover percentage **below 100%** delivers to the new destination only a fraction of the events that match its condition. The fraction is stable: raising the percentage never removes events that were already going to the new destination, and resends of the same event always take the same path.

## Configure a gradual cutover {#configurar-um-cutover-gradual}

The cutover is done on the routing screen, in **Route -> Routes** (available only to administrators). The starting point is a route that already delivers 100% of events to the old destination.

### Step 1 — Create the cutover route to the new destination {#passo-1--criar-a-rota-de-cutover-para-o-destino-novo}

1. Go to the **Route -> Routes** menu.
2. Add a new route.
3. Fill in the form fields:

| Field | What to enter |
|-------|---------------|
| Name | Something clear, e.g., "New Splunk (canary)" |
| Priority | A **lower** number than the old route's, so this route is evaluated first |
| Condition | The same criteria as the old route (e.g., events from the Sophos vendor) |
| Destination | The **new** destination |
| Cutover percentage | Start **small**, e.g., 10% |
| Stop at this route | Yes, if you want the event to stop here (no simultaneous sending to other destinations) |

4. Save the route.

Done: from now on, about 10% of the events that match the condition go to the new destination. The other 90% "pass through" and continue to be served by the old route.

> **Keep both routes active during the cutover.** The whole point of the canary is for the two routes to coexist: the new one receives the fraction you defined and the old one receives the rest. You only deactivate the old route at the end, when the percentage reaches 100% (Step 4).

### Step 2 — Monitor health during the cutover {#passo-2--acompanhar-a-saúde-durante-o-cutover}

With the cutover running, check that the new destination is receiving the expected fraction and that there are no delivery failures.

1. Go to the **Route -> Routes** menu and open the cutover route to see its metrics.
2. Look at three numbers:

| Indicator | What it means |
|-----------|-----------------|
| Events that matched the condition | Total eligible events (e.g., all Sophos events) |
| Events delivered to the new route | How many actually went to the new destination |
| Pending resends (resend queue) | Should be zero or very low |

The cutover is healthy when the **delivered events** roughly match the percentage you configured (for example, with 10% configured, about 1 in every 10 eligible events), and the **resend queue** is close to zero.

For an end-to-end view of the flow — source, routes, and destinations side by side, with the proportion changing as you adjust the percentage — use the **Route -> Data flow** menu (available only to administrators). The displayed proportion may take about a minute to reflect recent changes.

### Step 3 — Raise the percentage gradually {#passo-3--aumentar-a-porcentagem-aos-poucos}

After monitoring for 15 to 30 minutes and confirming that the new destination is healthy:

1. Go back to **Route -> Routes** and open the cutover route.
2. Raise the cutover percentage, for example from 10% to 25%.
3. Save.

Repeat every 15 to 30 minutes, going up gradually: 25% -> 50% -> 75% -> 100%. At each stage, check the Step 2 metrics before going up again. If anything looks wrong, you can lower the percentage to step back.

### Step 4 — Finish and deactivate the old route {#passo-4--concluir-e-desativar-a-rota-antiga}

When the percentage reaches **100%**, all eligible events are already going to the new destination. From then on:

1. Go to **Route -> Routes** and open the old route.
2. Deactivate the old route (recommended to keep it in the history) or remove it, if you are sure you will not need it anymore.
3. Save the change.

> **Tip:** setting the cutover percentage to 0% has the same effect as deactivating the route — no event goes to it — but the route continues to exist. It is a quick way to "pause" a route without deleting it.

## Understand the events that "pass through" {#entenda-os-eventos-que-passam-adiante}

When an event **does not fall** in the cutover fraction, it simply skips the new route and continues to be evaluated by the following routes. This is what makes the remaining 90% reach the old destination.

| Did the event fall in the cutover fraction? | Stop at this route? | What happens |
|---------------------------------------|----------------------|----------------|
| Yes | Yes | Goes to the new destination and **stops** here |
| Yes | No | Goes to the new destination and **continues** to be evaluated (simultaneous sending to other destinations) |
| No | Yes or No | **Passes through** and is evaluated by the following routes |

## Safety net: no event is lost {#rede-de-segurança-nenhum-evento-se-perde}

If an event matches no route — or if the cutover percentage is at 0% and there is no other route to serve it — it is not discarded. CentralOps keeps a default safety destination that receives these events, ensuring nothing is lost during a migration.

## Diagnose routes that are never evaluated {#diagnosticar-rotas-que-nunca-são-avaliadas}

If you create routes with inconsistent priorities, a route may end up "hidden" behind another and never be evaluated. For example, if two routes have the same condition and both end the evaluation, the one with the higher priority number is never reached — events always stop at the first.

The routing screen flags these routes with an unreachable-route warning. Click the route to see the reason and adjust the priorities.

Important: a route with a cutover percentage **below 100%** never hides another route, because the fraction it does not serve always passes through to the following routes.

## Troubleshooting {#resolução-de-problemas}

### Events are not falling in the cutover fraction (0% instead of the expected) {#os-eventos-não-estão-entrando-na-fração-de-cutover-0-em-vez-do-esperado}

Likely cause: the route's condition is not matching the events.

1. Check the field used in the condition (for example, vendor vs. platform).
2. Check the exact expected value, paying attention to upper and lower case (e.g., "sophos" vs. "Sophos").
3. Use route validation in **Route -> Routes** (test the route with a sample event) to see whether the condition matches. See [Validate routes before publishing](./routing-dry-run.md).
4. Check the route metrics to see whether events are matching the condition (the "events that matched" indicator should be greater than zero).

### The cutover route reached 100% and nothing else reaches the old route {#a-rota-de-cutover-ficou-em-100-e-nada-mais-chega-à-rota-antiga}

This is the expected behavior when the cutover is complete and the route ends the evaluation: all events stop at the new destination and nothing "passes through". If you wanted part of the events to keep going to the old destination too (simultaneous sending), adjust the cutover route to **not** stop at this route. If the intent was to complete the migration, just deactivate the old route (Step 4).

If the old route was deactivated or removed, events not served by any other route go to the default safety destination. Check in **Route -> Routes** whether the old route still exists.

### The same event seems to fall in different fractions at different times {#o-mesmo-evento-parece-cair-em-frações-diferentes-a-cada-momento}

This can happen when events arrive without an identifier of their own — without it, the system cannot distribute them in a stable way. Check whether the source integration is providing an identifier for each event. You can inspect an event on the search screen in **Detect -> Saved queries** to check the event's internal metadata.

## Next steps {#próximos-passos}

- **Starting a cutover?** Start with 5% to 10% and monitor for 15 minutes before going up.
- **See route metrics?** Go to **Route -> Routes** and open the route.
- **Compare two destinations before publishing?** Use route validation in **Route -> Routes**. See [Validate routes before publishing](./routing-dry-run.md).
- **Understand routing in full?** See [Rule-based routing](./routing.md) and the [Outputs and routing overview](./overview.md).
