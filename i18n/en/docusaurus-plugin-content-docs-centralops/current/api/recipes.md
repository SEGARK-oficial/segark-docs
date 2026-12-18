---
sidebar_position: 8
title: Recipes
description: "curl recipes for the CentralOps API: read-only external monitoring, unblocking a stalled collector, quarantine triage, re-collection, and inventory."
---

# Recipes

Each recipe lists the minimum role and scopes, the endpoints, and what to watch for in the response. The examples assume two variables:

```bash
export CENTRALOPS_URL="https://centralops.example.com"
export TOKEN="copsk_..."
```

## External monitoring, read-only {#monitoramento-externo-somente-leitura}

The case of Zabbix, Grafana, or the on-call script: asking from time to time whether the pipeline is up, without being able to change anything.

**Token:** `viewer` role, with scopes `integration.read`, `destination.read`, and `route.read`.

This is the smallest set that sees collection and delivery. It does not read credentials and does not manage accounts.

:::caution[This token can still trigger a collection]
Triggering a collection cycle (`POST /api/collectors/state/{id}/{stream}/trigger`) requires only a valid token, with no specific permission. No scope restriction closes this door, because there is no permission to restrict.

In practice the risk is low, since triggering a collection destroys nothing, but it consumes the vendor's quota. It is worth knowing that "read-only" here means "does not change configuration", not "causes no effect at all".
:::

```bash
curl -X POST "$CENTRALOPS_URL/api/v1/tokens" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "zabbix-producao",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["integration.read", "destination.read", "route.read"]
  }'
```

### The three questions worth asking {#as-três-perguntas-que-valem-a-pena}

**1. Is data coming in?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/state"
```

It returns one row per integration and stream. The fields that matter:

| Field | What it is for |
|-------|----------------|
| `watermark_at` | Up to what point the collector has **actually processed** |
| `last_success_at` | When the collector last ran without error |
| `consecutive_failures` | How many attempts in a row failed |
| `last_run_capped` | The cycle hit the cap and stopped in the middle of the backlog |
| `last_error` | The message of the last error |

:::danger[Monitor `watermark_at`, not `last_success_at`]
This is the difference that once let a 15-hour lag pass as healthy in production.

`last_success_at` answers "did the collector run?". It is updated on every successful cycle, **even when the cycle processed yesterday's events**. A collector with a huge backlog runs, succeeds, updates this field, and stays half a day behind. An alert based on it stays green the whole time.

`watermark_at` answers "how far has it gotten?". It is the age of the most recent data that actually went through. If it is three hours back, you are three hours behind, no matter how many cycles succeeded.

Alert on the age of `watermark_at`. Use `last_run_capped` as a supporting signal: true means the cycle stopped at the cap and there is still backlog, that is, the gap will not close on its own at the current pace.

One detail before you start alerting: `watermark_at` is **legitimately null** for collectors whose cursor is not a date. Not every vendor paginates by time, and for those the field is never filled in. Treating null as "infinitely behind" creates a permanent false alarm. Either exclude those streams from the rule, or treat null as "not applicable" and fall back to `consecutive_failures` for them.
:::

```bash
# Idade do watermark, em minutos, por integração e fluxo
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/state" \
| jq -r --arg agora "$(date -u +%FT%TZ)" '
  .[] | [ .integration_name,
          .stream,
          ((($agora | fromdateiso8601) - ((.watermark_at // "1970-01-01T00:00:00") + "Z" | fromdateiso8601)) / 60 | floor),
          .consecutive_failures,
          .last_run_capped ] | @tsv'
```

The output looks like this, with the age in minutes in the third column:

```
edr-corp        detections   180   0   false
fw-perimetro    events         2   3   true
```

The first row is the case that matters: three hours behind, and **no failures**. An alert that only looked at `consecutive_failures` would see nothing wrong there.

The `+ "Z"` in the middle of the expression is there because `watermark_at` comes without a time zone, and `fromdateiso8601` requires the suffix. See the note on the two date formats in [Conventions](conventions.md#datas).

**2. Is delivery up?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/destinations/health"
```

This is the **batch** endpoint: one call returns all destinations. Always prefer it to sweeping destination by destination, because the per-request cost is not negligible (see [Conventions](conventions.md#limite-de-requisições)).

Watch the circuit breaker state and the dead-letter queue count. A growing queue means CentralOps is normalizing fine and it is the destination that is refusing.

**3. Is the pipeline healthy overall?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/integrations/pipeline-health"
```

It aggregates collection, quarantine, and new fields per integration. Remember that the response is cached for 60 seconds per user: the `cached_at` field tells you when it is from. If you query every 30 seconds, half of the reads come back repeated, and a number that does not move may be cache instead of stagnation.

### Suggested pace {#ritmo-sugerido}

An interval of 60 seconds is comfortable. The three calls above add up to three requests per cycle, against a cap of **60 per minute** on that token. Even every 10 seconds you stay at 18 per minute, with margin.

## Unblock a stalled collector {#destravar-um-coletor-parado}

**Token:** `operator` role, scope `integration.reset`.

When `consecutive_failures` is high and `last_error` points to an invalid cursor or lost position, zeroing the cursor makes the collector start over.

```bash
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/collectors/state/42/detections/cursor"
```

:::caution[This creates temporary duplication]
The collector goes back to the vendor's default window, typically one hour ago. The events from that window are collected again.

Deduplication absorbs most of it, but it has a time limit. Reset is the right tool for a stuck collector, and it is not a routine tool.
:::

To force a cycle without touching the cursor:

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/collectors/state/42/detections/trigger"
```

This fires a real call to the vendor's API and consumes its quota. The response carries the task identifier, not the result: check the effect by reading the collection state again a few seconds later.

## Quarantine triage {#triagem-de-quarentena}

**Token:** `operator` role, scopes `quarantine.read` and `quarantine.discard`.

Quarantine is where the events that normalization refused end up.

```bash
# O que está parado, e por quê
curl -s -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/quarantine?limit=50&offset=0" \
| jq '.total, (.items[] | {id, error_kind, error_detail})'

# Depois de corrigir o mapping, reprocessar em lote
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$CENTRALOPS_URL/api/quarantine/bulk/reprocess" \
  -d '{"ids": ["3f2a1c8e-...", "9b7d4e02-...", "c14f8a55-..."]}'
```

Two details that break the first attempt: the field is called `ids` (not `event_ids`), and the identifiers are **strings**, because the id of a quarantined event is a UUID, not a number. The same applies to discard.

:::danger[Discard really deletes]
`bulk/discard` removes the events permanently. There is no trash and no undo.

And the two verbs share the same permission: a token that can reprocess can also delete. There is no way to grant only reprocessing.
:::

Two things to watch in the reprocess response:

- An identifier from another organization comes back as "not found" in the error list, not as `403`. This is deliberate, to prevent identifier scanning.
- If the event fails normalization again, it stays in quarantine with the updated error. Reprocessing is no guarantee of getting out.

The batch accepts up to 500 identifiers per call.

## Re-collect a period after fixing a mapping {#recoletar-um-período-depois-de-corrigir-um-mapping}

**Token:** `admin` role (creating a backfill requires `integration.write`).

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$CENTRALOPS_URL/api/integrations/42/backfill" \
  -d '{
    "streams": ["detections"],
    "from_ts": "2026-08-01T00:00:00Z",
    "to_ts": "2026-08-07T00:00:00Z"
  }'

# Acompanhar. O id do trabalho é um UUID em texto, devolvido na criação.
curl -s -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/backfill-jobs/3f2a1c8e-5b40-4c9a-9f11-7d2e6a8b0c34"
```

The field is `streams`, plural and as a **list**, even for a single stream. The singular `stream` returns `422`.

Limits the server applies:

- Maximum window of 90 days per job.
- The start date cannot be more than 90 days in the past.
- A parent MSSP integration is refused with `422`, because it has no stream of its own.

Cancelling does not stop it right away. The worker finishes the current page and exits cleanly on the next iteration:

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/backfill-jobs/3f2a1c8e-5b40-4c9a-9f11-7d2e6a8b0c34/cancel"
```

:::tip[If the backfill seems to never start]
There is a diagnostic endpoint that checks whether the API and the workers are talking to the same message broker:

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/backfill-jobs/diagnostics"
```

It requires administrator permission. It is the first place to look when a task is accepted with `201` and nothing happens afterward.
:::

## Inventory for auditing {#inventário-para-auditoria}

**Token for the inventory:** the `viewer` role is enough.

```bash
# O que está configurado
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/integrations/" \
| jq -r '.[] | [.id, .name, .platform, .is_active] | @tsv'
```

**For the audit trail, the token must be an admin's.** There is no scope restriction that solves this:

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/history/audit"
```

:::caution[`GET /api/history/` is not the platform audit trail]
They are two different things, and the confusion makes you conclude that "there is no record".

`GET /api/history/` returns, for someone who is **not** an admin, only the user's own entries. An audit token with the `viewer` role receives an almost empty list, and the cause is not organization scope.

The full trail is at `GET /api/history/audit` (and `/audit/csv` to export), and both require `user.manage`.

`GET /api/history/` also **accepts no parameters**: a `?limit=100` is silently ignored and the response brings the entire table.
:::

## A verification checklist for new automation {#um-roteiro-de-verificação-para-automação-nova}

Before putting any automation in production:

1. Call an endpoint it **needs** and confirm `200`.
2. Call an endpoint it **should not** reach and confirm `403`. If you get `200`, the token is broader than you think.
3. Force an authentication error (change one character of the token) and confirm that your automation handles `401` without entering a loop.
4. Confirm that it respects the `Retry-After` of a `429`.
5. Record the `X-Correlation-Id` of each call in your log. This turns "it didn't work last night" into a one-minute search.

Step 2 is the one most people skip, and it is the one that catches a token created with a broad scope by mistake.
