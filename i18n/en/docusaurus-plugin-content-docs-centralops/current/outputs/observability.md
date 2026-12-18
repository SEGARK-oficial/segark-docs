---
sidebar_position: 16
title: Destination observability
description: Where to track the health, send rate (EPS), latency, rejections and retry queue of each destination in the CentralOps interface.
---

# Destination observability

CentralOps shows, in real time, how each destination is receiving your events: how many events per second go out, how long they take to arrive, how many were rejected and how many are waiting to be resent. All of this appears directly in the interface, with no external tool needed.

## When to use {#quando-usar}

- **A destination stopped receiving events.** You notice the external SIEM is "empty" and want to confirm whether the problem is in CentralOps (sending dropped) or at the destination. Open the destination's health and look at the send rate and the last successful send.
- **Latency rising / queue growing.** During an alert spike, you want to know whether events are lagging or piling up in the retry queue before anyone complains.
- **Validate a routing change.** After changing a routing rule, you check how many events are actually landing in each destination and whether rejections went up.

## Where to look in the interface {#onde-olhar-na-interface}

| What you want to see | Where to find it |
|---|---|
| Consolidated view of all destinations and of the event funnel | **Overview -> Dashboard** menu |
| Detailed health of a specific destination (EPS, latency, rejections, queue) | **Route -> Destinations** menu (admin only) |
| How events are being distributed across destinations | **Route -> Data flow** menu (admin only) |
| Health of the processing that normalizes events before sending | **Overview -> Pipeline health** menu |

:::note
The **Destinations**, **Routes** and **Data flow** screens only appear for administrator users. SOC operators follow overall health through the **Dashboard** and **Pipeline health**.
:::

---

## What each number means {#o-que-cada-número-significa}

When you open a destination's health, you will see a set of indicators. Use this table as a quick reference:

| Indicator | What it measures | When to worry |
|---|---|---|
| **EPS (events per second)** | Current send rate to the destination (1, 5 and 60 min windows) | Dropped to zero for no reason, or plunged compared with normal |
| **Sent in the last hour** | Total events accepted by the destination | Far below what the operation's volume would suggest |
| **Rejected** | Events refused by the destination (authentication, size or format) | Rising continuously |
| **Average latency** | Time between the event leaving CentralOps and being accepted by the destination | Above normal for long periods |
| **Retry queue** | Events that failed and are waiting for another attempt | Growing without stopping (indicates a destination with a problem) |
| **Destination state** | Whether the destination is healthy or under unstable-destination protection | Flagged as unstable / blocked |
| **Last successful send** | When the destination last received an event successfully | A long time ago while events keep arriving |

### Terms that appear on screen {#termos-que-aparecem-na-tela}

- **EPS** — events per second. It is the main measure of "how much is flowing right now".
- **Retry queue** — when a destination refuses or is unavailable, events are not discarded: they go to a queue and CentralOps automatically tries to send them again.
- **Unstable-destination protection** — if a destination starts failing a lot, CentralOps stops hammering it for a while and tries again later, so it neither loses events nor overloads the destination. When this happens, the destination appears marked with that condition.
- **Rejected** — different from "retry queue". Rejected is when the destination responded by refusing the event (for example, an invalid credential or an event that is too large). These cases usually require a configuration adjustment on the destination.

---

## Following a destination's recent events {#acompanhando-os-eventos-recentes-de-um-destino}

On a destination's screen, besides the aggregate numbers, you can inspect the **most recently dispatched events** to check the content going out. Sensitive data (tokens, passwords) appears masked — you never see a credential in plain text.

Use this to confirm, for example, that the right events are going to the right destination after a routing change.

---

## When to act {#quando-agir}

| Symptom on screen | Likely cause | Next step in the interface |
|---|---|---|
| EPS at zero, but events are arriving | Destination unavailable or credential expired | Open **Route -> Destinations**, check the destination's state and last error |
| Rejections rising | Destination format/size/credential | Review the destination's configuration in **Route -> Destinations** |
| Retry queue growing | Destination unstable or down | Wait for automatic recovery; if it persists, contact the destination's owner. You can reprocess the retry queue on the **Destinations** screen once the destination is back |
| Continuously high latency | Slow destination or congested network | Confirm with the team responsible for the destination |
| Events do not normalize (never get to go out) | Problem before sending | Check **Overview -> Pipeline health** and **Normalize -> Quarantine** |

:::tip
Before concluding that CentralOps stopped sending, check the **Last successful send** and the **retry queue**. A growing queue plus falling EPS almost always means a problem at the **destination**, not in CentralOps.
:::

---

## Advanced infrastructure monitoring {#monitoramento-avançado-de-infraestrutura}

Besides the product dashboards you see in the interface, CentralOps can export technical metrics and logs to the infrastructure monitoring tools used by the IT/SRE team (for example, corporate observability dashboards). This lets the operations team follow the platform at the server level; it is not meant for the SOC operator's daily use.

This export is defined by the infrastructure team at deploy time. If you need to enable it or point it at a specific tool, talk to the platform administrator. For day-to-day work, everything you need is already in the **Dashboard**, **Destinations** and **Pipeline health** screens.

---

## Next steps {#próximos-passos}

- **Check where events are going:** **Route -> Data flow** menu (admin only).
- **Events that did not normalize:** see [Quarantine](../operations/quarantine.md).
- **Overall platform health:** **Overview -> Dashboard** menu.
