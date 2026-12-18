---
sidebar_position: 2
title: Collection filter
description: "Restrict the query to the vendor instead of dropping in routing: what the collection filter saves, what it costs in fidelity, and how to turn it on."
---

# Collection filter

The **collection filter** makes CentralOps ask the vendor for less. Instead of fetching all events and discarding the unwanted ones later, the query to the vendor already goes out restricted — and what didn't come never took up transport, processing, or queue.

It **starts off** on every integration. If you never open this screen, collection continues exactly as it always has.

## Why it exists {#por-que-ele-existe}

In July 2026, a production Wazuh integration was delivering to the SIEM events created **hours earlier**. Collection ran without a single error; the dashboard showed everything green.

The diagnostic numbers:

| | |
|---|---|
| Events piled up waiting for collection | **2,906,255** |
| Of those, how many the routing rules dropped | **97.6%** (only 69,859 would be delivered) |
| Where the collection cursor was | **15 hours** behind the present |
| Recovery speed | **0.47×** the clock — the lag grew ~32 min every hour |

Collection spent the entire budget of each cycle transporting noise. Each cycle brought the event ceiling, that batch went through normalization and routing, and the routing rule threw away **97 out of every 100**. The useful work was 2.4% of the work done — and that is why the collector never caught up with the present.

:::danger[Dropping in routing does not save collection]
A routing rule that drops low severity **does not make the collector fetch less**. The event was already queried at the vendor, transferred over the network, counted, normalized, and evaluated — the drop happens at the end of that queue, not before it.

If your routing already throws away most of what comes in, the drop is in the wrong place: it is saving **delivery**, when the bottleneck is **collection**.
:::

## Filter at collection or drop in routing? {#filtrar-na-coleta-ou-descartar-no-roteamento}

The two seem the same in outcome (the event doesn't reach the destination) and are completely different in cost and reversibility.

| | **Collection filter** | **Drop in routing** |
|---|---|---|
| Where it acts | On the query made to the vendor | After collecting and normalizing |
| What it saves | **Transport**: calls to the vendor, network, cycle time, queue | **Delivery**: volume and cost at the destination |
| Reach | The whole integration — applies to all destinations | Only the route where the rule is |
| Does the event enter the platform? | **No** | Yes (it appears in live capture, in drift, and can go to another route) |
| Does it help speed up a lagging collection? | **Yes** — it is the only lever that does | No |
| Does it help cut the cost of a specific SIEM? | Not precisely — it cuts for all destinations | **Yes** |

**Use the collection filter when** collection can't keep up with the volume: the Pipeline Health card shows **Data lag** in hours and the **Backlog** label, and you know that a good part of what arrives is dropped right after.

**Use the drop in routing when** the problem is cost or noise at a specific destination, and you want to keep the event available for another destination, for investigation, or for a future rule. The six levers in this family are in [Volume reduction](../outputs/reducao-de-volume.md).

**Use both** when it makes sense: the collection filter cuts what nobody wants anywhere; routing decides what each destination receives from what is left.

:::warning[What is filtered at the source NEVER enters the platform]
This is the difference that costs dearly if discovered later. The unfiltered event is not "dropped earlier" — it simply **doesn't exist** for CentralOps:

- **it doesn't appear in live capture** — not even if you open the capture the next minute;
- **it generates no new field in Drift** — if the vendor starts sending a field only in the filtered events, you won't know;
- **it isn't available for a future route** — creating a rule tomorrow that needs those events doesn't bring them back;
- **it counts in no volume or reduction report** of the platform.

On the other hand, the events **still exist in the source Wazuh**, intact, subject to its retention. CentralOps just stops transporting them. If you need them later, the source is still there — but the way is to re-collect, not to query the platform.
:::

## Turning the filter on doesn't change the past {#ligar-o-filtro-não-muda-o-passado}

The filter acts **on the next query to the vendor**, and only on it:

- **Turning on** doesn't reprocess or delete anything already collected. The events already in the platform stay there, searchable and routable.
- **Turning off** doesn't recover what was skipped while the filter was on. That period simply wasn't collected.

To deliberately recover an interval that was left out, the path is explicit and has three steps: **turn the filter off, run a [backfill](./backfill.md) of the period, turn the filter back on**. There is no shortcut — the historical re-collection **honors the same filter** of the integration, so a backfill with the filter on would skip exactly the same events again.

## How to configure {#como-configurar}

1. Go to the **Collect → Integrations** menu.
2. Open the integration to **edit** it and find the **Collection filters** section.
3. Adjust the filter of the desired stream. When turning on a filter, the screen asks for an explicit **confirmation** — it is the last stop before the platform stops collecting something.
4. Save. To go back, use **Remove filter** (or **Remove all filters**).

The change applies from the next collection cycle — there is no need to restart anything or pause the integration.

Each change is recorded in the audit trail with the **before and after** value, because turning on a filter makes the platform stop collecting an event that it collects today — and what wasn't collected doesn't recover on its own.

:::note[Can't be configured when creating the integration]
The section only appears **after the integration exists**. When registering a new source, the summary of what will be collected indicates how many filters that vendor offers, but configuration is done in a later edit. In practice: the integration starts out collecting everything, and you decide to filter after seeing the real volume.

If the section disappears with an error message instead of appearing, the filters were **not** turned off — the screen simply couldn't read them. Whatever is on remains in effect.
:::

### Example: Wazuh, collect only what matters {#exemplo-wazuh-coletar-só-o-que-interessa}

The Wazuh detections collector offers the **Minimum rule level** filter (`rule.level`), from 0 to 16. The default is **0**, which collects everything.

The default mapping translates the Wazuh level to the normalized severity like this:

| `rule.level` in Wazuh | Normalized severity |
|---|---|
| 0 – 3 | Informational |
| 4 – 6 | Low |
| 7 – 11 | Medium |
| 12 – 14 | High |
| 15 – 16 | Critical |

With this table, you translate the routing rule you already have into the filter value:

| If your routing today drops… | …set the minimum level to |
|---|---|
| **Informational** severity | **4** |
| **Informational and Low** severity | **7** |
| Everything below **High** | **12** |

In the incident described above, the rule dropped Informational and Low — that is, **minimum level 7**. The same 97.6% continues to be dropped; the difference is that it is now dropped **before being transported**, and the cycle starts spending the event ceiling on something useful.

:::tip[Start with what routing already drops]
The safest filter to turn on is the one that mirrors a decision you have already made. If a routing rule has been dropping that severity for months and nobody missed it, pushing that same cut to collection doesn't change what the SOC sees — it only changes the cost of getting there.

What **not** to do is use the filter to try out a new cut: then the risk of losing something you don't yet know you need is real, and irreversible.
:::

### Check that it worked {#confira-se-surtiu-efeito}

After saving, follow that integration's card in **Overview → Pipeline health**:

- **Events/min** drops — that is expected, and it is the filter working.
- **Backlog** should stop appearing. **This is the proof that the filter solved it**: the label disappears on the first cycle that ends without hitting the event ceiling, that is, when collection started keeping up with the source's volume.
- **Data lag** drops while there is still a pile to drain. Once collection catches up with the present, it **stops being a speed indicator** — see the warning below before using it as a criterion.

If the **Backlog** label keeps appearing after a few cycles, the filter wasn't aggressive enough for that source's volume — or the bottleneck is elsewhere. See [Events arriving hours later](../runbooks/collection-lag-backlog.md).

:::warning[With the filter on, Data lag goes up — and that is normal]
Wazuh's collection position is the time of the **last event that passed the filter**. A cycle that queries the vendor and finds no event above the minimum level **keeps the position still**, on purpose: there was nothing to mark as consumed.

The filter creates exactly this regime. The more aggressive the cut, the sparser the flow, and the longer the position stays still between one event and the next. On a source where events of level 12 or higher appear hourly, **Data lag swings up to an hour with collection perfectly up to date** — the number measures the source's silence, not the collector's slowness.

That is why the success criterion is the **Backlog** label, and not Data lag. It is also why the card **doesn't turn yellow** just because the lag rose: **both** conditions are needed at the same time — lag above 30 minutes **and** the last cycle ending at the ceiling. High lag **without** Backlog is sparse flow; high lag **with** Backlog is collection that can't keep up with the volume.
:::

:::warning[If turning on the filter makes the serious alerts disappear, stop]
A rare, Wazuh-specific symptom: you set minimum level 7 and what disappears are precisely the **critical** alerts, instead of the noisy ones.

This indicates that the `rule.level` field was redefined as text in your Indexer, instead of the numeric type from the official Wazuh template. Compared as text, "7" is greater than "16" — the filter cuts the opposite of what was intended, silently.

Turn the filter off immediately and ask the Wazuh administrator to check the type of the `rule.level` field in the index.
:::

## Each vendor offers what it knows how to filter {#cada-fornecedor-oferece-o-que-sabe-filtrar}

The screen is built from what **each integration declares**. There is no fixed list of filters:

- An integration whose vendor doesn't allow restricting the query **doesn't show the Collection filters section**. It isn't a limitation of your installation — it is the vendor not offering that cut in its API.
- One stream can have a filter and another stream of the same integration may not. Filters are per **stream** (detections, audit…), not per integration.
- When a vendor starts offering a new cut, it appears on the screen in the next update, with nothing to configure.

Today, **Wazuh (detections)** is the integration with a declared collection filter.

## Next steps {#próximos-passos}

- **Is collection lagging?** See [Events arriving hours later](../runbooks/collection-lag-backlog.md).
- **Want to understand the card's indicators?** See [Pipeline Health](../operations/pipeline-health.md).
- **Want to cut cost at the destination, without ceasing to collect?** See [Volume reduction](../outputs/reducao-de-volume.md).
- **Need to recover a skipped period?** See [Backfill](./backfill.md).
