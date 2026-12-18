---
sidebar_position: 11
title: "Redis full: control state"
description: What the CentralOps Redis stores as control state, why it does not grow with event volume, and what to do when it starts evicting keys.
---

# Redis full: control state

The CentralOps Redis stores only **control state**: cached collection cursors,
locks, OAuth tokens, the circuit breaker state of each destination, rate limits,
suppression by signature, and observability counters. No events are stored in it.

Up to the version before ADR-0018 Wave 5, the duplicate filter wrote one key
per event to Redis, and that is what filled the memory at high volume. That
filter now runs in memory, inside the event processor, and Redis no longer
grows with the event rate.

## When to use {#quando-usar}

- The **CentralOpsDedupeEvicting** alert fired (the name dates from the time of the
  old filter; today it indicates any eviction).
- Redis is close to the memory limit.

## What happens when it does not fit {#o-que-acontece-quando-não-cabe}

The cache Redis uses the `volatile-lru` policy: when it reaches the limit, it deletes
keys that have an expiry to free up space. This can drop a cached OAuth
token (the next collection requests another), release a lock too early (two
cycles of the same stream may run together), or forget the state of a circuit breaker.
None of this loses events, but it creates repeated work and noise.

## What to do {#o-que-fazer}

### 1. Check what is taking up space {#1-confira-o-que-está-ocupando}

```bash
redis-cli -a "$REDIS_PASSWORD" DBSIZE
redis-cli -a "$REDIS_PASSWORD" INFO memory | grep -E "used_memory_human|maxmemory_human"
redis-cli -a "$REDIS_PASSWORD" INFO stats | grep evicted_keys
redis-cli -a "$REDIS_PASSWORD" --scan --pattern 'dedupe:*' | head
```

`dedupe:*` keys are leftovers from the previous version: they expire on their own within
24 hours after the upgrade. If memory drops within that time, there is nothing else
to do.

### 2. Raise the memory limit {#2-aumente-o-limite-de-memória}

If eviction continues without `dedupe:*` keys, adjust `REDIS_MAXMEMORY` in `.env` and
confirm that the container limit (`deploy.resources.limits.memory`) is higher than
it.

:::note[The broker lives on another instance]
Scheduling and the task queue live on a separate Redis (`redis-control`), with a
policy that **never** deletes data. Cache memory pressure does not affect the
scheduler.
:::

## Duplicates at the destination {#duplicatas-no-destino}

The duplicate filter remembers the events of the last hour (up to 200 thousand per
partition of the `raw` topic; adjust with `RAW_DEDUPE_WINDOW_SECONDS` and
`RAW_DEDUPE_WINDOW_MAX_IDS`). An event collected again after that, or re-read
right after a processor restarted, may reach the destination twice. Delivery
is "at least once"; see the guarantees in
[Architecture](../concepts/architecture.md).

## Next steps {#próximos-passos}

- [High latency](./slo-burn.md) — when data arrives late.
- [Retry queue and delivery](./dlq-and-destination-delivery.md) — what happens
  to an event that could not be delivered.
