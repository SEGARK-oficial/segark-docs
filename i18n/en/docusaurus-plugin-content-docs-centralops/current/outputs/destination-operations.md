---
sidebar_position: 10
title: Operate destinations (health, resend queue, metrics)
description: Monitor the health of each destination, test the connection, investigate the resend queue, resend held events, and rotate credentials through the interface.
---

# Operate destinations

This screen shows the health of each destination CentralOps sends events to (connectivity, protection against unstable destinations, and the resend queue) and lets you manage each one's credentials.

Destinations are managed by the platform administrator in the **Route → Destinations** menu. Analysts and engineers can monitor health and the resend queue; actions that touch credentials (rotate, revoke) are restricted to the administrator.

## When to use {#quando-usar}

- **A destination stopped receiving events.** Sentinel, Splunk, or the customer's data lake showed up with a red warning on the dashboard and you need to find out whether it is an expired credential, the network, or unavailability on the destination's side.
- **The resend queue is growing.** Events are accumulating without reaching the destination. You want to see the predominant failure reason, fix the cause, and resend what was held.
- **Scheduled credential rotation or after an incident.** A destination's token is about to expire (or leaked) and you need to replace it without taking down the flow or losing in-transit events.

## Overall destination health {#saúde-geral-dos-destinos}

Go to the **Route → Destinations** menu. The status column shows a colored indicator for each destination:

| Indicator | Meaning | What to do |
|-----------|-------------|-------------|
| 🟢 **Healthy** | Connection OK, no failures in the last 24h | Monitor. |
| 🟡 **Degraded** | Connection OK, but there are events in the resend queue in the last 24h | Open the resend queue and investigate the errors. |
| 🔴 **Unavailable** | Protection against unstable destinations **activated**: the destination is not receiving | Test the connection, check the credential, contact the destination's owner. |
| ⚪ **Unknown** | The platform could not check the state at the moment | Wait and refresh the screen; if it persists, talk to the administrator. |
| ⚫ **Disabled** | Destination turned off | Have the administrator re-enable it, if necessary. |

The screen lists all destinations visible to your organization with status, events per second (over the last hour), and data volume, which is useful as a dashboard view.

## Test a destination's connection {#testar-a-conexão-de-um-destino}

Before putting a destination into production, validate the connection:

1. Go to the **Route → Destinations** menu and select the destination.
2. Use the **Test** connection button.
3. The platform opens a temporary connection just for the test and checks:
   - whether the network responds (host name resolves, port open);
   - whether the credential is valid (it is used only in this test, never logged);
   - whether sending a sample works in the format the destination expects;
   - the response latency.

If it passes, you see a confirmation with the response time. If it fails, the screen shows the error message indicating the reason (credential, network, or format).

## Detailed health of a destination {#saúde-detalhada-de-um-destino}

When you open a destination, the platform shows its health indicators:

- **State of the protection against unstable destinations**: normal (receiving), activated (stopped sending and is accumulating in the resend queue), or recovering (testing whether the destination is back).
- **Events in the resend queue in the last 24h**: how many events were recently refused.
- **Events per second**: rate of successfully delivered events in the last hour.
- **When the last failure occurred**.

### How the protection against unstable destinations works {#como-funciona-a-proteção-contra-destino-instável}

To avoid hammering a destination that is going down, the platform protects the flow automatically:

1. **Failures in a row**: the protection is activated, and new events go straight to the resend queue, with no immediate retries.
2. **After a short wait period**: the platform sends a test event to see whether the destination is back.
3. **Test OK**: the protection is deactivated and normal traffic returns.
4. **Test fails**: the protection stays active and the platform waits a bit longer before trying again.

While the protection is activated, the held events appear in the resend queue with the corresponding reason.

## Resend queue (refused events) {#fila-de-reenvio-eventos-recusados}

When a destination refuses an event (invalid format, expired credential, timeout, etc.), the event is not discarded: it goes to the **resend queue**, kept in full for analysis.

### View the resend queue {#ver-a-fila-de-reenvio}

In the destination, open the resend queue. The platform shows:

- the total number of held events;
- a summary by failure reason;
- the list of events, each with the reason, the error detail, the event content, and the date.

The event's sensitive data (fields whose name contains "token", "password", or "secret") appears masked.

### Most common failure reasons {#motivos-de-falha-mais-comuns}

| Reason | Cause | What to do |
|--------|-------|-------------|
| **Authentication failure** | Invalid, expired, or revoked credential | Rotate the credential |
| **Protection activated** | Destination unavailable due to failures in a row | Wait for automatic recovery and test the connection; contact the destination's owner |
| **Timeout** | The destination did not respond in time | Check the network; if it persists, talk to the administrator |
| **Event too large** | The event exceeds the size accepted by the destination, almost always because of the vendor's raw payload | Ask the administrator to trim the raw payload in the mapping or turn on **Discard the raw event** on the route (see the note below) |
| **Format error** | The destination could not format the event | Review the destination's mapping editor |
| **Network error** | Network unreachable (DNS, connection refused) | Test the connection and check the firewall |

:::warning[Event too large: the two right levers]

What solves size is **trimming the raw payload**, not PII redaction. Redaction exists for compliance and is *fail-closed*: turning it on to "shrink" the event may simply stop delivery to the real destination. Ask the administrator for one of these two:

- **In the mapping**, the `raw_reduction` block: `max_bytes` for long blobs, `drop` / `keep_only` for subtrees already extracted into the normalized event, `drop_nulls` for empty keys. It applies to **all** destinations.
- **In the routing rule**, the **Discard the raw event** option: it applies to delivery for **this rule**, meaning all destinations it feeds, and preserves the normalized (OCSF) event. Other rules keep receiving the raw event intact. It has no effect while **Protect detection** is turned on in the rule (the default).

The most acute case is **Wazuh**, which **silently truncates** events above ~64 KiB: the event arrives cut off, with no visible error.

Overview in [Volume and cost reduction](./reducao-de-volume.md) and in the [Routing Guide](./routing.md).

:::

## Resend events from the queue {#reenviar-eventos-da-fila}

After fixing the cause (for example, renewing the credential), resend the held events to the destination. On the destination's screen, in the resend queue, you can:

- **Resend all**: the platform reprocesses all of that destination's held events in the background, without affecting the live flow.
- **Resend selected events**: choose specific events from the list to resend only those.

After resending, refresh the queue:

- if the send worked, the event leaves the resend queue;
- if it fails for the same reason, the event returns to the queue with the updated error detail, a sign that the root cause has not yet been resolved.

## Destination metrics {#métricas-do-destino}

On the destination's screen, the platform shows recent evolution as a time series:

- **Delivered**: events successfully delivered per minute.
- **Refused**: events refused per minute.
- **Average latency**: average delivery time per minute.
- **Events in the local queue**: events waiting to be sent (momentary buildup).
- **Throughput state**: normal or under overload. Under overload, the platform may reduce volume automatically to protect the destination.

Monitor these metrics together with the resend queue to tell a passing spike from a persistent problem.

### See the latest events sent {#ver-os-últimos-eventos-enviados}

On the destination's screen you can view the most recent events that passed through it (with sensitive data masked). It is the fastest way to confirm, right away, that the destination is receiving the content in the expected format, without having to query the final destination.

## Destination credentials {#credenciais-do-destino}

Each destination has a credential (token or password) used to authenticate to the destination system. On the destination's screen, the platform indicates:

- whether a credential is registered;
- when it was last rotated;
- when it expires (if there is an expiration date).

A destination **without a credential** is disabled automatically, since it has no way to authenticate.

### Rotate a credential {#rotacionar-uma-credencial}

Use rotation to replace the token or password **without deleting** the destination:

1. Go to the **Route → Destinations** menu and open the destination.
2. Go to the destination's credential area.
3. Choose to **rotate** the credential.
4. Paste the new token or password.
5. Set an expiration date (optional).
6. Confirm.

The swap causes no interruption: the previous credential stays valid for a short period, so events already in transit do not fail. If the destination was disabled by an earlier revocation, rotation re-enables it.

### Revoke a credential {#revogar-uma-credencial}

Use revocation in a security incident, when you need to cut off access immediately:

1. Open the destination and go to the credential area.
2. Choose to **revoke** the credential.

The platform deletes the credential and disables the destination. No events are sent until you register a new credential through rotation.

### Credential history {#histórico-de-credenciais}

Each destination keeps a history of who accessed, rotated, or revoked the credential, with the responsible user, the action, and the date. Use it to audit credential changes, for example after an incident. The recorded actions include:

- **test**: the credential was used in a connection test;
- **rotation**: the credential was renewed;
- **revocation**: the credential was revoked.

### Destination change history {#histórico-de-alterações-do-destino}

Separate from the credential history, there is also a record of changes to the destination's configuration (creation, editing, removal), with the user and date of each change. This record never exposes the credential value; it only indicates whether a credential is registered.

## Trace an event to the destination {#rastrear-um-evento-até-o-destino}

You can check whether a specific event reached a destination by consulting the delivery tracking on the destination's screen. It shows the events successfully delivered and when that happened, within the recent retention window.

If an event does not appear in the delivery tracking, look for it in the destination's resend queue: it was probably refused.

> Delivery tracking is a short-term operational tool, not a compliance archive. For long-term retention, use a storage destination (for example, a data lake) configured for that purpose.

## Delivery behavior {#comportamento-de-entrega}

Each destination's delivery behavior (grouping events into batches, automatic retries, protection against unstable destinations, response timeout, priority, and retention) is defined in the destination's configuration by the platform administrator. If you need to adjust any of these parameters, talk to the administrator.

## Troubleshooting {#solução-de-problemas}

### Destination shows as unavailable {#destino-aparece-como-indisponível}

1. Use the **Test** connection button to validate the network and credential.
2. If it fails:
   - **Expired credential?** Rotate the credential.
   - **Host not responding?** Check the network, DNS, firewall, and certificate.
   - **Destination down?** Contact the owner of the destination system.
3. If it passes, the protection against unstable destinations recovers on its own shortly.

### Resend queue growing {#fila-de-reenvio-crescendo}

1. Open the resend queue and look at the predominant failure reason.
2. If it is **authentication failure**: the credential expired, so rotate it.
3. If it is **timeout**: check the network; if the timeout needs adjusting, talk to the administrator.
4. If it is **protection activated**: wait for automatic recovery and test the connection.
5. After resolving the cause, resend the held events.

### Credential revoked, destination disabled {#credencial-revogada-destino-desabilitado}

Rotate the credential (paste the new token and confirm). The destination resumes operating immediately.

### Events per second at zero: nothing being delivered {#eventos-por-segundo-em-zero--nada-sendo-entregue}

1. Confirm that the destination is **enabled** and **healthy**.
2. Confirm that there is an active routing rule sending events to this destination. Routing is managed by the administrator in the **Route → Routes** menu.
3. Check whether events are being reduced due to overload (throughput state in the destination's metrics).

### Error using the credential ("could not decrypt") {#erro-ao-usar-a-credencial-não-foi-possível-descriptografar}

The platform's encryption key is defined by the infrastructure team at deploy time. If a test fails with a credential decryption error, it indicates a platform configuration problem. Talk to the platform administrator: there is no action in the panel to resolve this.

## Next steps {#próximos-passos}

- **Configure a new destination**: see [Destinations overview](./destinations.md).
- **Events in the resend queue, but the destination seems OK?** Investigate normalization in [Normalization overview](../normalization/overview.md).
- **Audit all actions?** Use the credential and change histories on the destination's own screen.
