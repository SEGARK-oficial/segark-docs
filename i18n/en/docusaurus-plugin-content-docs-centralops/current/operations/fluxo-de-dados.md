---
sidebar_position: 11
title: Data flow
description: The Sources, Routing, and Destinations graph with throughput in events per minute and the health of each destination, plus the volume and cost reduction card.
---

# Data flow

The **Data flow** screen is the map of the path events travel: **Sources → Routing → Destinations**, drawn as a graph, with the throughput of each segment and the health of each node. It is where you answer "where is the volume passing through?" and "how much of it is the platform managing to avoid?".

> This is an **administrator-only** screen. You find it in the **Route → Data flow** menu.

It differs from the [Dashboard](./dashboard.md): the Dashboard summarizes input and output in numbers; here you see the **topology** — which source feeds which route, which route delivers to which destination, and where the flow narrows.

## When to use {#quando-usar}

- **Before changing routing.** See which destinations a source reaches today, so you don't find out later that a new rule cut a path someone was using.
- **After turning on a reduction lever.** Check whether the avoided volume rose as you expected and for what reason.
- **In a conversation about cost.** The reduction card gives the order of magnitude of what is being cut before reaching the SIEM.
- **When a destination disappears from the radar.** The node is marked as degraded or unavailable right in the drawing.

## The indicator strip {#a-faixa-de-indicadores}

Four numbers at the top, all in the same unit (**events per minute**) so they are comparable with each other:

| Indicator | What it counts |
|---|---|
| **Ingestion** | Events coming in through all the sources visible to you. |
| **Routed** | Events that **matched** a rule with the **Forward** action, summed across rules. It is a match count, not what left over the network: an event sampled out, blocked by residency or anti-loop, or matched by a rule with no destination configured is still counted here. |
| **Dropped** | Events deleted by rules with the **Drop** action. It turns red whenever it is greater than zero — it is a reminder, not an error. |
| **Delivered** | Events that actually left for the destinations. |

They are moving averages over a short window defined in the platform configuration, and the screen refreshes itself every 15 seconds.

:::note[Routed and Delivered do not form a funnel]
Each one counts something different. **Routed** counts event × matched-rule pairs; **Delivered** counts event × delivery pairs.

- An event that matches **one** rule with three destinations: 1 in Routed, 3 in Delivered.
- An event that matches **three** non-exclusive rules (the tiering pattern — SIEM and data lake): 3 in Routed.

That is why "Delivered" above "Routed" is expected, and the difference between the two does not measure loss.
:::

## Volume & cost reduction {#redução-de-volume--custo}

The **Volume & cost reduction** card shows what the platform cut before the volume reached the destinations, in the window indicated next to the title (the last 3 hours), summing the organizations you can see.

| Number | What it is | How it is measured |
|---|---|---|
| **Collected** | What the vendor sent. | The **raw** event, counted **once per event**, before the platform builds the envelope. |
| **Delivered** | What went out the door. | The **complete envelope** (labels + normalized event + raw event), counted **per delivery** — an event that goes to three destinations is counted three times. |
| **Avoided** | What the reduction levers prevented from going out. | **Mixed bases**: mapping pruning is credited on top of the raw event, dropping and sampling on top of the per-destination envelope, suppression on top of the envelope once per event. |
| **Reduction %** | The fraction of the volume that did not go out. | Avoided ÷ (Delivered + Avoided) — the denominator is the volume that **would** have gone out if nothing had been cut. |

Each number carries its measurement basis written below it, on the screen itself.

:::warning[The four numbers do not close like a balance sheet]
Don't try to check `Collected − Avoided = Delivered`: that calculation **does not close**, and it is not a defect.

**Collected** is the raw event counted once. **Delivered** and **Avoided** are the envelope counted **per delivery** — and the envelope is larger than the raw event (it carries the raw one inside it), while simultaneous delivery to several destinations multiplies each delivery. That is why **"Avoided" can legitimately be greater than "Collected"** without any event having been counted twice.

When the screen detects this situation, it **warns you on the card itself**, instead of silently displaying the number. Until the bases are unified, treat the four values as an order of magnitude — good for comparing "before and after turning on a lever", bad for settling an invoice.
:::

### Where the savings came from {#de-onde-veio-a-economia}

Right below the four numbers, the card breaks down **Avoided** by cause. Only the causes that actually saved something in the window appear — a zeroed cause is omitted.

| Label on the card | Who generated it | Available by default? |
|---|---|---|
| **pruning** | The raw payload pruning block declared in the **mapping** — applies to all destinations. | Yes |
| **per-route drop** | Routing rules with the **Drop** action. | Yes — it is route configuration, there is no environment key that turns it off |
| **sampling** | The route's **Sampling %** field, when below 100. | Yes |
| **suppression** | The route's per-signature rate limit (**Allowed per window** above 0). | Yes |
| **raw drop** | The route's **Drop the raw event** option. It is usually the largest single saving. | Yes — it is also route configuration |
| **aggregation** | The per-destination rollup, which collapses repeated events into one. | **No — it is the only lever off by default.** |
| **redaction** | Reserved for PII redaction. No part of the platform credits volume to this cause today, so it does not appear on the card. | — |

"Available" means the lever **can** act, not that it is cutting anything. What actually turns on each cut is the configuration **of the route** — which starts conservative: sampling starts at 100% (delivers everything) and suppression starts at zero (off). As long as nobody touches those fields, no events are saved. See [Volume reduction](../outputs/reducao-de-volume.md) for what each lever cuts and where it is configured.

### Estimated savings, in money {#economia-estimada-em-dinheiro}

The final block translates the avoided volume into value per day. It depends on two things:

1. **Price per GB configured on the destination.** In each destination's setup, in the **Cost (FinOps)** section, there are the **Price per GB** and **Currency** fields. This price is used **only** for this conversion — it changes nothing in delivery. Configuring it is a Community edition feature.
2. **Enterprise edition.** Converting bytes into currency is an Enterprise feature. In Community the card shows volume and percentage, and says so openly instead of displaying an invented value.

If the price is not filled in, the card reports that **the price per GB is not configured** — and does not show "$0.00", which would be indistinguishable from "saved nothing".

The displayed value is **per day**: the platform projects to 24 hours what it measured in the 3-hour window.

:::note[The card did not appear]
The card hides itself in two cases: cost measurement is turned off on the platform, or there was no traffic at all in the window. In both cases it disappears entirely instead of showing a row of zeros.
:::

## Flow topology {#topologia-do-fluxo}

The drawing below the card is interactive:

- **Width and speed of the bands** are proportional to the throughput of that segment — a thin path is a path with little traffic.
- **Scroll to zoom, drag to pan.**
- **Each node has a health dot**: green (healthy), yellow (degraded), red (unavailable). For sources, the criterion is the same as [Pipeline health](./pipeline-health.md); for destinations, the same as [Operating destinations](../outputs/destination-operations.md).
- **Click a node** to open the side panel with the throughput and state of that point. For destinations, the panel also shows the volume in bytes per minute and a sample of the latest delivered events.

### Live feed {#feed-ao-vivo}

The **Live feed** button, at the top, opens a panel that follows the highest-throughput destinations and lists the most recent events that arrived at them, updating on its own. It serves to confirm in seconds that something is still going out — it does not replace [Live capture](./live-capture.md), which is the tool for following the final destination of **each** event, including those that were not delivered.

## Limitations {#limitações}

- The screen shows **rate**, not history: it answers "how is it now", not "what happened yesterday at 3am".
- An event that died before routing (in quarantine, or suppressed) does not appear as a band in the drawing. To follow it, use [Live capture](./live-capture.md).
- The reduction numbers are **approximations** with different measurement bases — see the warning above.

## Next steps {#próximos-passos}

- **Want to cut volume?** [Volume reduction](../outputs/reducao-de-volume.md) — the levers, in order, and what each one cuts.
- **Want to change where events go?** [Rule-based routing](../outputs/routing.md).
- **A destination shows as degraded?** [Operating destinations](../outputs/destination-operations.md).
- **A specific event didn't arrive?** [Live capture](./live-capture.md).
