---
sidebar_position: 5
title: Retry queue and delivery to destinations
description: Diagnose why a destination refused events, inspect the retry queue by symptom, and reprocess the held events in the interface, with no loss.
---

# Retry queue and delivery to destinations

When a destination (for example Splunk, Amazon S3, or Microsoft Sentinel) **permanently refuses** an event (invalid credential, a format it does not accept, an event that is too large), CentralOps does not discard it: it keeps the event in that destination's **retry queue**. This page shows how to inspect that queue, find out why delivery failed, and reprocess the events in the interface, without losing anything.

:::info[A destination that is down does not use the retry queue]
When the destination is down, slow, or refusing connections, batches **wait in the data-plane's holding area** and leave on their own, in order, when it comes back. The destination's **Health** tab shows the **Waiting for the destination to come back** notice, with how many batches and events are held and since when. There is nothing to reprocess in this case. See [External destination down](./destination-down.md).
:::

:::info[Who has access]
The **Destinations**, **Routing**, and **Data flow** screens only appear to platform administrators. If you do not see them in the menu, ask the administrator to carry out the steps below.
:::

## When to use it {#quando-usar}

Turn to this page when, in SOC operations, you notice any of these situations:

- **A destination started refusing events.** Sentinel started rejecting events because the collection rule changed, or Splunk refuses events that are too large. The events were not lost: they stayed in the retry queue, with the reason. After fixing the cause, you reprocess the queue.
- **Events are missing in an external search tool.** An analyst reports that alerts from a connector stopped appearing in Splunk from a certain time. You check the destination's health and find rejections accumulated in the retry queue.
- **A credential or certificate was changed.** A send token expired and deliveries started being refused with an authentication error. After the administrator updates the credential, you reprocess the queue to resend what failed in that interval.

## Where it is in the interface {#onde-fica-na-interface}

All the work on this page happens in the **Route -> Destinations** menu. Open the screen, find the card of the destination in question, and use that card's **Health** and **retry queue** tabs.

> The retry queue is the final phase of an event's path (delivery). It is different from **Quarantine**, which captures problems in an earlier phase (normalization). See the comparison at the end of this page.

## Symptom 1: "Events did not reach a destination" {#sintoma-1-eventos-não-chegaram-a-um-destino}

### How to diagnose {#como-diagnosticar}

1. Go to **Route -> Destinations** and open the destination's card.
2. On the **Health** tab, check the status:

| Status | What it means |
|---|---|
| Healthy | Connected and delivering, with no recent rejections. |
| Degraded | Connected, but with rejections in the last 24 hours. |
| Unstable | Protection against an unstable destination was triggered; the destination is being treated as offline. |
| Off | The destination is disabled and does not receive events. |

3. Look at the **rejections in the last 24h** indicator:
   - If it is greater than zero, go to **Symptom 2** to find the reason.
   - If it is zero, but you still suspect events did not arrive, check the items below.

### When the counter is zero but events are missing {#quando-o-contador-está-zerado-mas-faltam-eventos}

- **Is the destination turned on?** On the **Health** tab, the status must not be Off. If it is, reactivate the destination (next block).
- **Is there a route pointing to this destination?** Go to **Route -> Routes** and confirm there is at least one rule that sends events to this destination. With no route, no event is forwarded and nothing reaches the retry queue.
- **Are events being collected?** Go to **Overview -> Dashboard** and check the volume of recent normalized events. If collection at the source stopped, the problem is upstream of delivery.

### How to resolve {#como-resolver}

- **Destination off:** on the destination's card in **Route -> Destinations**, reactivate the destination with the card's own activation control.
- **No route:** create a rule in **Route -> Routes** that directs the desired events to this destination.

## Symptom 2: "Rejections with a specific error" {#sintoma-2-rejeições-com-um-erro-específico}

### How to diagnose {#como-diagnosticar-1}

1. Go to **Route -> Destinations** and open the destination's card.
2. Open the **retry queue** tab.
3. Look at the grouping by **error type**: CentralOps classifies each failure into a category. Use the table below to understand the cause and the path to a solution:

| Error type | Cause | What to do |
|---|---|---|
| Event too large | The event exceeds the maximum size the destination accepts, almost always because the vendor's raw payload is huge. | Trim the raw payload in the mapping (the `raw_reduction` block) **or** turn on **Drop the raw event** on that destination's route. See the warning right below the table. |
| Format refused | The destination rejected the event format (field with an invalid type, unexpected structure). | Review the mapping and the format the destination expects. Before reactivating traffic, use the preview test described in the **Prevention** section. |
| Authentication | Invalid or expired credential. | Ask the administrator to update the destination's credential. Also check the certificate/TLS configuration. |
| No route (`unrouted`) | The event matched no routing rule and there is no catch-all configured, so it had nowhere to go. | In **Route -> Routes**, create a catch-all rule (empty condition) or mark a destination as the default; any destination can take that role. Then reprocess the queue (Symptom 5). See [Event went to the wrong destination (or none)](./routing-misroute.md). |
| Unclassified | An error outside the categories above. | Open the event to see the error detail and get context. |

Network problems, timeouts, and a destination being down **do not appear here**: those batches wait in the holding area and leave on their own (the **Waiting for the destination to come back** notice on the **Health** tab). Older records with the types "Transport", "Protection triggered", or "Retries exhausted" predate that change and can be reprocessed normally.

4. Click an event in the queue to see its content (with sensitive data already masked) and the specific error detail.

:::warning[Do not use PII redaction to reduce the event size]

PII redaction exists for **compliance**, not for size control, and it is *fail-closed*: if the masking rule cannot be applied, delivery to the real destination is blocked. Turning it on to "shrink" the event trades a size problem for a delivery stoppage.

To actually reduce the size, there are two levers:

- **In the mapping: applies to all destinations.** The `raw_reduction` block prunes the raw payload: `max_bytes` for long blobs, `drop` / `keep_only` for subtrees that have already been extracted into the normalized event, `drop_nulls` for empty keys. See [DSL specification](../normalization/dsl-spec.md).
- **In the route: applies to the delivery of that rule (all of its destinations).** Check **Drop the raw event**: the delivery for that route goes without the raw block and with the normalized (OCSF) event preserved. It has no effect while **Protect detection** is turned on in the route (the default); turn the protection off first, deliberately.

The acute case is **Wazuh**: `analysisd` **silently truncates** events above ~64 KiB (`OS_MAXSTR`). The event arrives, but cut off, with no error for you to notice.

An overview of the levers is in [Volume and cost reduction](../outputs/reducao-de-volume.md).

:::

## Symptom 3: "Many events in the retry queue" {#sintoma-3-muitos-eventos-na-fila-de-reenvio}

### How to diagnose {#como-diagnosticar-2}

1. In **Route -> Destinations**, open the destination's card.
2. On the **Health** tab, look at the accumulated total and the last-24-hours total in the retry queue.
3. On the **retry queue** tab, look at the distribution by **error type**. Usually a single type concentrates most of the failures; that is the problem to attack first.

**Next step:** identify the predominant error type and apply the corresponding action from the **Symptom 2** table.

## Symptom 4: "The destination lost connectivity" {#sintoma-4-destino-perdeu-a-conectividade}

### How to diagnose {#como-diagnosticar-3}

1. In **Route -> Destinations**, open the destination's card and go to the **Health** tab.
2. Check the state of the protection against an unstable destination:
   - **Open:** the destination is being treated as offline and deliveries are being held.
   - **Testing:** CentralOps is probing the destination to see whether it is back.
3. Use the **connection test** on the destination's card. A positive result shows that the connection and latency are healthy. If the test fails, check:
   - Is the configured address (host/URL) correct?
   - Can the network reach the destination?
   - Is the credential or token still valid?
   - Is the destination's certificate (TLS) valid?

### How to resolve {#como-resolver-1}

- **Expired credential:** ask the administrator to update the destination's credential. Credential and certificate configuration is handled by the administrator on the destination's own screen.
- **Network problem:** contact the team responsible for the network or the destination.
- **Invalid certificate:** the certificate bundle (CA) used to validate the destination is set by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

Once connectivity is restored, the parked batches leave on their own, and the **Waiting for the destination to come back** notice disappears when the last one leaves. Only what the destination permanently refused (the retry queue) needs **Symptom 5**.

## Symptom 5: "I need to reprocess the events in the retry queue" {#sintoma-5-preciso-reprocessar-os-eventos-da-fila-de-reenvio}

### Before reprocessing, confirm {#antes-de-reprocessar-confirme}

1. **The underlying problem has already been resolved** (credential updated, destination online again, network restored). Reprocessing before that will only generate new rejections.
2. **Resending is safe.** CentralOps identifies each event uniquely, so reprocessing does not duplicate events that had already been delivered.

### How to reprocess {#como-reprocessar}

1. Go to **Route -> Destinations** and open the destination's card.
2. Open the **retry queue** tab.
3. Choose the scope:
   - **All events in the queue:** use the action to reprocess the destination's entire queue.
   - **Selected events:** check the desired events in the list and reprocess only those.
4. Confirm. Reprocessing runs in the background; you do not need to keep the screen open.

### How to track the result {#como-acompanhar-o-resultado}

- Stay on the **retry queue** tab: the counter of pending events goes down as reprocessing advances.
- When the counter reaches zero, all events were successfully redelivered.
- If events remain in the queue or new rejections appear, the underlying problem was not fully resolved. Go back to symptoms 2 and 4 to investigate the remaining error type.

## Unprocessed events {#eventos-não-processados}

Some events stop before reaching any destination. They go to a separate list, with the event kept as it arrived. The most common cases:

- Processing failed several times on the same event.
- The event is too large for Kafka.
- The integration was disabled or removed with events still in the queue.

When there are any, **Route -> Destinations** shows the **Unprocessed events** notice. To handle them:

1. Click **View and reprocess**. The list shows the 50 most recent; **Load more** brings the older ones.
2. Open an event and check the integration, the stream, and the error type.
3. Fix the cause.
4. Click **Reprocess** on the row, or **Reprocess all**. The event goes through the whole processing again.

An event that is too large returns to the list even after reprocessing, and the row explains why.

The list keeps events for 30 days. After that they are deleted.

## Prevention {#prevenção}

### 1. Validate the format before turning on a new destination {#1-valide-o-formato-antes-de-ligar-um-destino-novo}

Before sending real traffic, use the preview test available on the destination's card (in **Route -> Destinations**). It shows how the event will look when sent, letting you confirm format and size without risking a flood of rejections.

### 2. Test the connection {#2-teste-a-conexão}

Always use the **connection test** on the destination's card **before** directing production traffic to it.

### 3. Monitor the health of destinations {#3-acompanhe-a-saúde-dos-destinos}

- Use the **Route -> Destinations** screen to see the status of each destination continuously.
- For an end-to-end view of the path of events to the destinations, use **Route -> [Data flow](../operations/fluxo-de-dados.md)**.
- Define alerts for situations such as rejections above a daily threshold, protection against an unstable destination triggered, or a destination with no incoming flow. Creating and tuning these alerts is done together with the infrastructure team.

### 4. Retry queue retention policy {#4-política-de-retenção-da-fila-de-reenvio}

The events in the retry queue are preserved for audit and investigation purposes. Periodically:

- Review the error types and the details of the held events on the **retry queue** tab.
- Reprocess or discard the events after confirming that the cause was resolved.

## Retry queue vs. Quarantine {#fila-de-reenvio-x-quarentena}

They are two different queues, at different phases of an event's path. Knowing which one to use avoids looking for the event in the wrong place.

| Aspect | Retry queue | Quarantine |
|---|---|---|
| Phase | Delivery to the destination (final stage) | Normalization (initial stage) |
| Origin of the problem | The destination refused or did not receive the event | Failure to parse/normalize the incoming event |
| Example errors | Event too large, authentication, format refused, transport | Invalid raw event, missing required field |
| Where to inspect | **Route -> Destinations**, the destination's retry queue tab | **Normalize -> Quarantine** |
| Who usually handles it | Destination administrator and operations team | Whoever looks after integrations and mappings |

## If the problem persists {#se-o-problema-persistir}

If, even after the steps above, the destination keeps failing:

1. **Gather evidence in the interface:** note the status on the **Health** tab, the predominant error type, and the detail of a few events on the **retry queue** tab, as well as when the failures began and what has already been tried.
2. **Contact platform support** through your organization's support channel, attaching the information above.
3. **Check the destination side:** if the evidence points to the destination itself (Splunk, Elasticsearch, Sentinel, etc.), also contact that system's administrator.

## Next steps {#próximos-passos}

- **Problem in normalization?** See [Quarantine and normalization](../operations/quarantine.md).
- **Configure where events go?** See [Event routing](../outputs/routing.md).
- **Overview of destination health?** See [Pipeline health](../operations/pipeline-health.md).
