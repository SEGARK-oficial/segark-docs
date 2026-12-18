---
sidebar_position: 17
title: "Destination: Generic Webhook"
description: Send normalized events to any HTTP endpoint, such as a SOAR, with Bearer or Basic Auth, array or NDJSON batches, HMAC signing, and Idempotency-Key.
---

# Destination: Generic Webhook

The **Generic Webhook** destination forwards your normalized events to any HTTP endpoint. Use it to feed security automation platforms (SOAR), custom reaction systems, or any service that exposes an HTTP POST/PUT endpoint, without needing a dedicated plugin for each vendor.

This screen only appears to platform administrators.

## When to use it {#quando-usar}

- **Integrate with SOAR (orchestration).** Send events from CentralOps to tools such as Tines, Rapid7 InsightConnect, or Cortex XSOAR, which trigger automated response flows.
- **Custom notification webhook.** Feed your own notification, escalation, or enrichment microservice that has no native connector in CentralOps.
- **Temporary integration with new vendors.** While waiting for an official adapter, use the generic webhook to test prototyped integrations.
- **Sending to a proxy or intermediary.** If the real destination is behind an API gateway or firewall, the webhook can point to the intermediary.

## What you need before you start {#o-que-você-precisa-antes-de-começar}

- **HTTP endpoint URL.** The full URL, including `https://` and the port if it is not 443 (for example, `https://soar.exemplo.com/api/events`).
- **HTTP method** (default: POST): POST for most cases; change to PUT if the endpoint requires it.
- **Authentication** (if needed):
  - **No authentication**: no credential (token, user:pass).
  - **Bearer token**: for OAuth2 or token-based (e.g., `Authorization: Bearer <token>`).
  - **Basic Auth**: for user:password (HTTP Basic).
- **The secret credential** (token or user:pass), if applicable.

## Create the destination {#criar-o-destino}

1. In the side menu, open **Route → Destinations**.
2. Use the option to create a new destination.
3. Choose the **Generic Webhook** type.
4. Fill in the fields below.

| Field | What to enter |
|-------|----------------|
| **Name** | A clear name (e.g., "SOAR Tines", "Notification webhook"). |
| **URL** | The full webhook endpoint (e.g., `https://soar.exemplo.com/api/events`). |
| **Method** | POST (default) or PUT. |
| **Authentication mode** | `none` (no auth), `bearer` (token), or `basic` (user:pass). |
| **Credential** | If you chose bearer or basic, store the token or user:pass here (encrypted). |
| **Batch format** | `array` (default): `[{event1}, {event2}]` or `ndjson`: one line per event. |
| **Body sent** | `envelope` (default): complete event with metadata, or `normalized`: only the normalized OCSF. |
| **Extra headers** | Additional HTTP headers in JSON format (e.g., `{"X-Api-Key": "valor"}`). |
| **Verify TLS** | Keep it turned on to ensure a secure connection. |
| **Signature** | `none` (default) or `hmac_sha256`: signs each body using the destination's credential as the shared secret. See [Signing and idempotency](#assinatura-e-idempotência). |
| **Idempotency-Key** | On by default: each batch carries a deterministic key so the receiver does not duplicate after a resend. |

### Authentication {#autenticação}

**No authentication:** leave the mode as `none` and skip the credential field.

**Bearer token:** choose `bearer`, copy the token into the credential, and CentralOps will send it as `Authorization: Bearer <token>`.

**Basic Auth:** choose `basic`, and enter it in `user:password` format in the credential. CentralOps does the encoding automatically.

### Signing and idempotency {#assinatura-e-idempotência}

A SOAR needs two guarantees before opening a case from a webhook: that the body came from whoever says so (signature) and that resending a batch after a 503 does not open two cases (idempotency). The destination covers both with per-request headers.

**`X-CentralOps-Signature`** (with **Signature** = `hmac_sha256`): `t=<epoch in seconds>,v1=<hex>`, where `v1` is `HMAC-SHA256(secret, "<t>.<exact body>")`. The secret is the **destination's credential**. The recommended arrangement for SOAR is **Authentication mode = `none`** and the credential = the shared secret the SOAR generated. With `bearer` or `basic` the same value serves both purposes; the receiver already knows it, so there is no new secret, but it also becomes the signing key.

Verification on the receiver, in Python:

```python
import hmac, hashlib, time

def verify(secret: str, body: bytes, header: str, tolerance=300) -> bool:
    parts = dict(p.split("=", 1) for p in header.split(","))
    t = int(parts["t"])
    if abs(time.time() - t) > tolerance:
        return False  # replay
    expected = hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, parts["v1"])
```

Tines, Shuffle, and XSOAR accept this verification in a script action at the start of the flow. The **Test** button sends a signed empty body, so the test proves the receiver's verification, not just the route.

**`Idempotency-Key`**: SHA-256 of the batch's `_centralops.event_id` values, in order. Resending the same batch repeats the key; keep it for a few hours and discard the repeat.

### Detection lifecycle {#ciclo-de-vida-da-detecção}

When an analyst changes the status of a Detection (open → acknowledged → closed), CentralOps can emit a Detection Finding (2004) of **Update** or **Close** through normal routing, with the same `finding_info.uid` as the original finding. This is what lets the SOAR close the case it opened. Turn it on with `DETECTION_LIFECYCLE_EVENTS=true`; the events go out on the `detection_lifecycle` stream, type `centralops.detection.status`, and a route by `event_type` takes them to the webhook.

### Save the destination {#salvar-o-destino}

Click **Save** to create the destination. It is already **active** (green badge).

### Test the connection {#testar-a-conexão}

After creating the destination, open the details page and use the **Test** button (play icon) in the header. CentralOps checks:

- whether it can reach the endpoint;
- whether authentication is accepted;
- whether the format is valid.

If the test passes, the connection is OK. If it fails, the detailed report helps identify the problem.

## How events are delivered {#como-os-eventos-são-entregues}

- **Batched sending.** Events are grouped for efficiency.
- **Automatic retry.** Transient failures (timeouts, 5xx, 429) trigger an automatic resend.
- **At-least-once delivery.** In case of an outage, an event may arrive duplicated. Use the unique ID in `_centralops.event_id` to deduplicate.
- **Protection against an unstable destination.** If the endpoint fails persistently, CentralOps pauses sending and resumes automatically.

## Monitor the destination's health {#acompanhar-a-saúde-do-destino}

Open **Route → Destinations** and select your webhook.

The health badge shows:

| Color | Meaning |
|-----|-------------|
| Green | Events being delivered normally. |
| Yellow | Events arriving, but there are items in the retry queue. |
| Red | Sending paused or destination unavailable. |
| Gray | Destination disabled. |

In the destination view you monitor:

- **Events per second**: delivery rate in the last hour.
- **Average latency**: the endpoint's response time.
- **Items in the retry queue (24h)**: refused events.

To see what was not delivered, open the **retry queue**. Each item shows the reason (e.g., "HTTP 401", "connection error") and the exact content, useful for debugging.

## Troubleshoot common problems {#resolver-problemas-comuns}

| Symptom | What to check |
|---------|-----------------|
| **"Cannot connect to the endpoint"** | Is the URL correct and complete? Is the endpoint up? If there is a firewall, ask the infrastructure team to open access. CentralOps automatically retries transient problems. |
| **"401 Unauthorized" / "403 Forbidden"** | Confirm the authentication mode (none, bearer, basic) and the credential value. Are bearer or basic correct? Test the endpoint outside CentralOps with the same credential to confirm. |
| **"400 Bad Request" / "413 Payload Too Large"** | The endpoint refused the format. Switch between `array` and `ndjson` or between `envelope` and `normalized` and try again. Open the retry queue to see the rejected payload. |
| **Events refused due to a format error** | Check the retry queue to see the exact content and the reason. It may be a field the endpoint does not expect; change the body to `normalized` (OCSF only) instead of `envelope` (complete). |
| **Many events in the retry queue** | The destination may be slow or overloaded. CentralOps pauses temporarily and resumes on its own. If it persists, check the average latency and the endpoint's capacity. |

## Next steps {#próximos-passos}

- **Confirm that data is arriving:** open **Route → Destinations**, select the webhook, and look at the events-per-second metrics.
- **Investigate refused events:** open the retry queue in the destination view.
- **Add other destinations:** see the [destinations overview](./overview.md).
- **Decide which events go to each destination:** use the [Routing](./routing.md) screen.
