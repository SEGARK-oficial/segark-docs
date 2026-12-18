---
sidebar_position: 12
title: "Destination: nano SIEM"
description: Deliver already-normalized events to the nano SIEM, choosing between the two delivery paths and knowing what each one costs in return.
---

# Destination: nano SIEM

nano is a lightweight SIEM that stores events in ClickHouse and accepts ready-made OCSF. Since CentralOps already collects from the vendor, normalizes to OCSF 1.8, enriches, and reduces, the fit is direct: you deliver the normalized event and nano takes care of search, detection, and investigation.

This screen only appears to platform administrators.

![Console Destinations screen](/img/centralops/console/console-destinos.png)

## Two paths, and they are not equivalent {#dois-caminhos-e-eles-não-são-equivalentes}

nano opens two entry doors and the choice between them has consequences. Read this section before creating the destination, because switching paths later means redoing configuration on both sides.

| | **Direct delivery** | **Delivery via collector (HEC)** |
|---|---|---|
| How it works | CentralOps writes directly to nano's database | CentralOps delivers to nano's service, which writes |
| What you configure in nano | A database user with write permission | An ingestion token and a translation file |
| Who writes | CentralOps, with a database credential | nano itself, with its own credentials |
| Latency | Lower: one fewer hop | Slightly higher |
| If nano changes internally | Delivery may stop | Keeps working |
| Needs database permission | Yes | No |

### When to choose direct delivery {#quando-escolher-a-entrega-direta}

It is the shortest path and the lowest latency. The event leaves CentralOps and enters nano's database with no intermediary.

What you gain:

- **Nothing is reprocessed.** nano receives exactly the OCSF that CentralOps produced.
- **Fewer moving parts.** There is no translation file to maintain.
- **One fewer hop**, which shows up in latency when volume is high.

What you pay:

- **It depends on database permissions.** The ingestion user needs to be able to write to the destination table **and** have access to some internal tables that nano uses to build its statistics. If any is missing, the write is refused. See [When the write is refused due to permission](#quando-a-gravacao-e-recusada-por-permissao).
- **It follows nano's internal changes.** An update that touches the internal structure may require a permission adjustment again.
- **The connection can be perfect and the write can still fail.** This is the point that confuses people the most, and it is explained in [What the connection test doesn't tell you](#o-que-o-teste-de-conexao-nao-diz).

### When to choose delivery via collector {#quando-escolher-a-entrega-por-coletor}

Here CentralOps talks to nano's ingestion service, and nano is the one that writes to the database.

What you gain:

- **No database permission.** You use an ingestion token. The permission problem simply doesn't exist on this path.
- **Resilient to internal changes.** If nano reorganizes its tables, your delivery stays up.
- **More readable errors.** The service responds with application messages, not database errors.

What you pay:

- **A translation file on nano's side.** It doesn't reprocess anything, it just converts the delivery format to the format nano stores. It is described in the [step by step](#caminho-b-entrega-por-coletor-hec).
- **One more hop**, and therefore slightly more latency.

**When in doubt, choose delivery via collector.** It costs one extra file and gives back independence: your ingestion stops depending on how nano is organized internally.

## What to have on hand {#o-que-ter-em-mãos}

For both paths:

- **nano's address on your network.**
- **A label for this source**, in lowercase, with no spaces (for example `centralops_sophos`). It is how you separate and filter data inside nano.

For direct delivery only:

- **nano's ingestion username and password.** The installer creates this user and generates the password.

For delivery via collector only:

- **nano's ingestion token.**

> The password and token are stored encrypted. After saving, they no longer appear on screen.

## Path A: direct delivery {#caminho-a-entrega-direta}

1. In the side menu, open **Route → Destinations**.
2. Create a new destination and choose the **nano SIEM** type.
3. Fill in:

| Field | What to enter |
|---|---|
| **Name** | Something that helps you recognize the destination later, such as "nano SIEM Production". |
| **URL** | nano's address with the database's web interface port: `http://seu-nano:8123`, or `https://seu-nano:8443` if using TLS. Check which one your deployment published. |
| **Source label** | Lowercase, no spaces. Use one per feed. |
| **Label derived from** | Leave empty for now. Come back here after reading [One destination for several customers](#um-destino-para-varios-clientes). |
| **User** | nano's ingestion user. |
| **Password** | That user's password. |
| **Database** and **Table** | The values already come filled in with nano's default. Only change them if your installation uses others. |
| **Verify TLS** | Leave on. Turn off only if nano uses a custom certificate and the connection fails because of it. |

4. Save. The destination starts out active and begins receiving whatever is routed to it.

:::caution[A port that looks right and isn't]
If you try to point to port 9000, saving is refused with an explanation. That port uses a different protocol and doesn't work for this path. Use 8123, or 8443 with TLS.
:::

## Path B: delivery via collector (HEC) {#caminho-b-entrega-por-coletor-hec}

This path uses the **Splunk HEC** destination type, because nano speaks the same collection protocol.

1. In the side menu, open **Route → Destinations**.
2. Create a new destination and choose the **Splunk HEC** type.
3. Fill in:

| Field | What to enter |
|---|---|
| **Name** | Something like "nano SIEM (collector)". |
| **URL** | nano's address with the collector port: `https://seu-nano:8088`. |
| **Token** | nano's ingestion token. |
| **Sourcetype** | This source's label, lowercase and with no spaces. It plays the same role as the source label on the other path. |
| **Payload** | **OCSF.** This field is what matters most here: choosing the other option makes nano receive a format it doesn't know how to store, and the translation rejects the event. |
| **Channel** | Leave empty. CentralOps fills it in on its own with a stable identifier. |
| **Verify TLS** | Leave on, with the same caveat about a custom certificate. |

4. Save.

5. **Install the translation file in nano.** Without it, events arrive but nano doesn't know where to store them. The file takes what CentralOps delivers and converts it to the form nano stores. It doesn't reinterpret the content: the event already comes normalized, and reprocessing would redo work that has already been done, with the risk of the result diverging.

The file does four things:

- Reuses the event as is, without touching the content.
- Copies the source label to the field nano uses to separate sources.
- Converts the event time to the format nano expects.
- Reuses the event identifier, so that the same event delivered twice doesn't become two rows.

It also rejects the event, instead of storing it crooked, if it notices that the **Payload** was left on the wrong option. It is better to see a counted error than to discover weeks later that part of the data entered unclassified.

[Download the translation file](/files/centralops/nano-centralops.vrl) and place it in nano's translators folder. If your installation has a path different from the default, whoever administers nano knows where it is.

## One destination for several customers {#um-destino-para-varios-clientes}

If you serve more than one customer, the fixed label becomes a scaling problem: one destination, one route, and one credential per customer. With ten it's still manageable; with fifty, it isn't.

The **Label derived from** field solves this. Instead of writing the label, you choose where it comes from, and each delivered event carries the label of the customer that originated it. A single destination serves everyone.

The most commonly used option is **organization + vendor**, which produces labels such as `acme_sophos` and `beta_wazuh`. It separates by customer, which is what matters for scope, and keeps the vendor visible, which is what usually appears in filters.

The **Source label** remains useful alongside it: it becomes the fallback value, used when the event doesn't carry source information.

:::tip[This changes how you write rules in nano]
With a derived label, each customer gets their own. A rule written for a specific label stops seeing all the others, silently.

Write rules filtering by the event's **content** (type, severity, category) and use the label only as a result column, to know whose it is. That way one rule serves all customers, which is precisely the reason for normalizing before delivering.
:::

## Test the connection {#testar-a-conexão}

On the destination's page, use the **Test** button. It checks whether nano responds, whether the credential is accepted, and whether the format matches what is on the other side.

### What the test doesn't tell you {#o-que-o-teste-de-conexao-nao-diz}

The test asks nano questions; it doesn't write anything. That means **passing the test is not proof that events are being stored**. There is a real situation in which the test passes and the write fails: when the address, credential, and format are all correct, but nano refuses the write due to permission.

That is why the test result says what it doesn't cover and points to where the real answer is: the destination's **retry queue**. If it is empty and the event counter rises, it is delivering. If it grows, it isn't — regardless of what the test said.

Always check both.

## Confirm that data arrived {#confirmar-que-os-dados-chegaram}

Open **Route → Destinations**, select the destination, and look at the event counter and the retry queue.

On nano's side, search for the label you configured. Events are in the consolidated logs table.

:::warning[Don't look in the input table]
The table CentralOps writes to is only an entry door: by design it **stores nothing**, it only passes things along. Querying it will return zero even when everything is working, and it is an easy way to wrongly conclude that the integration is stalled.

Look in the logs table, filtering by your label.
:::

## When the write is refused due to permission {#quando-a-gravacao-e-recusada-por-permissao}

This only applies to **direct delivery**.

When receiving an event, nano doesn't just store the row: it also updates some internal statistics tables. That update happens with the permissions of whoever is writing, that is, your ingestion user. If access to any of those internal tables is missing, nano refuses the entire event.

How this shows up in practice:

- the connection test passes;
- the retry queue grows endlessly;
- the events that do get in are only a fraction of what was sent.

What to do: ask whoever administers nano to grant the ingestion user read access to the aggregation tables. In some installations the user is created through a configuration file, and in that case the adjustment has to be made in that file, on the server, and not through a command.

No event is lost in the meantime: they stay in the retry queue and are delivered when the permission is fixed.

**If this problem appears, consider migrating to delivery via collector.** It doesn't depend on database permission, so this failure mode ceases to exist.

## How events are delivered {#como-os-eventos-são-entregues}

You don't need to configure any of this, but it helps to know what to expect:

- **They go in batches**, which is more efficient than one by one.
- **If it fails, it retries on its own**, waiting a little longer on each attempt.
- **If nano becomes unstable**, delivery pauses for a short period and resumes automatically, so as not to worsen the situation on the other side.
- **An event may arrive duplicated** in a crash at the wrong moment. Each event carries its own identifier, which makes it possible to identify repeats.

## Follow the health {#acompanhar-a-saúde}

| Color | What it means |
|---|---|
| Green | Delivering normally, with nothing stuck. |
| Yellow | Delivering, but there are items in the retry queue. |
| Red | Delivery paused, or nano unavailable. |
| Gray | Destination disabled. |

The retry queue shows each rejected event with the reason, the time, and the exact content. It is where any delivery investigation starts.

## Common problems {#problemas-comuns}

| What you see | What to check |
|---|---|
| **I queried the table and it's empty** | Check that you are not querying the input table, which by design stores nothing. Look in the logs table, filtering by your label. |
| **The test passes but the retry queue grows** | Almost always permission in nano. See [When the write is refused due to permission](#quando-a-gravacao-e-recusada-por-permissao). |
| **Doesn't connect** | Is the address complete, with `http://` or `https://` and the port? Is the port published outside the host? It is common for the deployment to publish only one of them. |
| **Username or password rejected** | Does the user exist in nano and does the password match? It may have been regenerated in a reinstall. |
| **I resent the same batch and nothing appeared** | It's not an error. nano ignores an identical batch that is resent, which makes repetition safe. To test again, use a different event. |
| **Data appears with no source classification** | Was the label written identically on both sides? It is case-sensitive. |
| **After turning on the derived label, the rules stopped** | Expected: the label changed. Rewrite the rules filtering by content instead of by label. |
| **Certificate failure** | Happens when nano uses a custom certificate. Talk to whoever handles the deployment, or turn off TLS verification if it is a controlled internal environment. |

## Next steps {#próximos-passos}

- **Choose what goes to each destination:** [Routing](./routing.md).
- **See other available destinations:** [overview](./overview.md).
- **Understand the retry queue:** [destination operations](./destination-operations.md).
