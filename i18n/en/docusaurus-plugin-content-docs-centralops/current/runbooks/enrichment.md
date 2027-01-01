---
sidebar_position: 12
title: "Enrichment stopped or incomplete"
description: What to do when events arrive without context, a source is paused, a credential is rejected, or a table stops refreshing.
---

# Enrichment stopped or incomplete

Enrichment never holds up delivery. When a source fails, the event goes on to the destination without that context. This guide shows how to find the cause and get back to normal.

## When to use it

One of these alerts fired:

| Alert | What it means |
|---|---|
| **CentralOpsEnrichmentSourceQuarantined** | A source failed several times in a row and was paused. It is tried again from time to time |
| **CentralOpsEnrichmentCredentialRejected** | The provider rejected the access key |
| **CentralOpsEnrichmentUnanswered** | More than half of the events are going through without an answer from the source |
| **CentralOpsEnrichmentTableStale** | A feed has not refreshed for more than 6 hours. Events use the last good copy |
| **CentralOpsEnrichmentCacheUnavailable** | The enrichment Redis is not responding |

Or you noticed events without context at the destination. If the rule is set to mark failures (**On error**: `tag`), those events carry the `enrich_degraded` tag.

## How to find the cause

Open **Enrich → Enrichment → Execution** in the affected organization. Each failed attempt shows its reason:

| Reason | Cause | What to do |
|---|---|---|
| `auth` | Key expired, revoked or lacking permission | Replace the source credential and click **Test** |
| `rate_limit` | Provider quota used up | Narrow the rule with a condition or buy more quota |
| `http` | The provider does not respond or returns an error | Check the network and the provider's status page |
| `timeout`, `deadline` | The provider answers more slowly than the batch waits | Nothing, if it is temporary: the answer is kept and serves the next events. If it is constant, raise the lookup time per batch |
| `busy` | Earlier lookups to the source have not finished | The provider is slower than the event flow. Narrow the rule |
| `breaker_open` | The source is paused | Fix the original cause, shown just before it in the list |
| `no_l2_cache` | The enrichment Redis is not configured | Set it up in **Settings → Enrichment** |
| `config` | The source or table named in the rule does not exist or is of another type | Fix the rule or the source |
| `table_too_big` | The table is over the memory limit | Make the table smaller or raise the memory limit per table |
| `parse` | The response or file came in an unexpected format | For GeoIP, download the database again. For feeds, check the address |

## Common situations

### The source is paused

After consecutive failures, the source is paused for 2 minutes. If the next attempt also fails, the pause doubles, up to 32 minutes. When the provider responds again, the pause ends on its own.

### The feed stopped refreshing

The last good copy stays in use for up to 24 hours. After that it is discarded, so events do not receive outdated information. Use **Test** on the source to see the server's current error.

If the error says the server **redirected to another address**, register the final address in the source. For safety, the credential does not follow a redirect to another server.

### The GeoIP database was updated

Just replace the file in the database directory. The new version takes effect on its own, with no restart.

### The enrichment Redis is not responding

Tables and feeds keep working. Sources queried over the internet use more quota, because each process starts querying on its own. Check that the service is up and use **Test connection** on the configuration screen.

## Fine tuning

Everyday limits are on the configuration screen. These others are environment variables of the event processor:

| Variable | Default | What it controls |
|---|---|---|
| `ENRICH_REMOTE_LATE_TIMEOUT_S` | `30` | How long a lookup may continue after the batch has moved on |
| `ENRICH_REMOTE_LATE_MAX_TASKS` | `32` | How many lookups may be in progress per process |
| `ENRICH_REDIS_TIMEOUT_S` | `0.25` | Longest wait for the enrichment Redis |
| `ENRICH_TABLE_MAX_STALE_S` | `86400` | How long the last good copy of a feed stays in use |
| `ENRICH_TABLE_LOAD_TIMEOUT_S` | `300` | Longest time to load a whole table or feed |
| `ENRICH_HTTP_MAX_BYTES` | `33554432` | Largest response accepted from a provider |

## Next steps

- [What enrichment is](../enrichment/overview.md)
- [How to enrich an event](../enrichment/how-to-enrich.md)
- [Redis full](./redis-capacity.md)
