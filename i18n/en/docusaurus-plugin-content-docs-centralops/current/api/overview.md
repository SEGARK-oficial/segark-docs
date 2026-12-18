---
sidebar_position: 1
title: API overview
description: "How the CentralOps API is organized: base address, management and ingestion tokens, versioning and what to automate, from monitoring to push ingestion."
---

# The CentralOps API

Everything the console does, the API does. The web interface has no private shortcut: it authenticates and calls exactly the same endpoints that you call from a script.

This section is for anyone who has a token in hand (or is about to create one) and wants to automate something.

## When to use {#quando-usar}

- **External monitoring.** A Zabbix, a Grafana or an on-call script that asks from time to time whether collection is up to date and whether delivery is up.
- **Operations automation.** Unblock a stalled collector, reprocess quarantined events, trigger a recollection after fixing a mapping.
- **Push ingestion.** Send events from a source that CentralOps does not collect on its own yet.
- **Inventory and auditing.** Export what is configured, who changed what and when.

## Base address {#endereço-base}

Almost all endpoints live under `/api`, on the same host as the console:

```
https://centralops.example.com/api
```

There is no separate subdomain or different port for the API. If the console opens at `https://centralops.example.com`, the API responds at `https://centralops.example.com/api`.

The exceptions are at the root, outside `/api`: `/livez` and `/readyz`, which are the health probes, public and tokenless. These are the ones you point a load balancer or a container healthcheck at.

:::caution[Versioning is not uniform, and that is a fact, not a recommendation]
Only token and service account management lives under `/api/v1` (12 operations). Everything else responds directly under `/api`, with no version number in the path.

That is: `/api/v1/tokens` exists, but `/api/v1/integrations` does not. It is `/api/integrations`. When building URLs, follow the reference instead of assuming `/v1` applies to everything.
:::

## Two kinds of token, and they are not interchangeable {#dois-tipos-de-token-e-eles-não-se-substituem}

This is the most common confusion, and it costs time because the error it produces is a bare `401`, with no explanation.

| | Management token | Ingestion token |
|---|---|---|
| **Format** | `copsk_...` | `coi_<integration id>_...` |
| **Used for** | Reading and operating the entire platform | Only pushing events in |
| **Represents** | A person or a service account | A specific integration |
| **Respects role and permission?** | Yes | Not applicable |
| **Where it originates** | The user profile, or service accounts | In the push integration itself |
| **Used on** | All endpoints in this section | Only `POST /api/ingest/{stream}` |

A `copsk_` token does not authenticate on event submission, and a `coi_` token does not list any integration. If you got a `401` on an endpoint you swore was right, first check which of the two families is in the header.

Note that the submission path requires the stream segment: it is `POST /api/ingest/{stream}`, not `POST /api/ingest`. The endpoints that **manage** the ingestion token live under `/api/ingest/integrations/{id}/token` and use the management token, like the rest of the API.

Push ingestion has its own documentation in [Push ingestion](../integrations/push-ingestion.md). The rest of this section deals with the management token.

## The system's mental model {#o-modelo-mental-do-sistema}

The API mirrors the path an event travels. Knowing the path helps you find the right endpoint without searching the whole list:

1. **Integration** pulls (or receives) events from a vendor. Sophos, Wazuh, CrowdStrike, Defender and the like.
2. **Mapping** normalizes the raw event to OCSF, the canonical format.
3. **Enrichment** adds context to the already-normalized event.
4. **Route** decides where it goes.
5. **Destination** delivers. SIEM, data lake, syslog.

When something does not reach the destination, the problem is at one of these five points, and there is a group of endpoints to inspect each one. The [reference](reference.md) is organized in that order.

Two escape hatches complete the design:

- **Quarantine**: an event that normalization refused.
- **DLQ**: a normalized event that the destination refused.

## Format {#formato}

Requests and responses are JSON. Send `Content-Type: application/json` on everything that has a body.

A few export endpoints return CSV or NDJSON.

:::caution[The OpenAPI schema declares these exports as JSON]
The endpoints that return CSV or NDJSON appear in the schema as `application/json`, because the real type is set in the response and not in the route declaration.

This breaks auto-generated clients: they try to parse CSV as JSON and fail. If your automation downloads exports, handle these endpoints by hand instead of through the generated client.
:::

## Where to start {#por-onde-começar}

1. [Authentication](authentication.md): create the token, use it in the header, understand what happens when it expires.
2. [Permissions and scope](permissions.md): decide which role and which scopes the token needs. Worth reading before creating one, because a token is born with its owner's power if you do not restrict it.
3. [Conventions](conventions.md): pagination, error format, dates. What applies to every endpoint.
4. [Reference](reference.md): the complete map, by family.
5. [Recipes](recipes.md): ready-made tasks, with `curl`, for the most requested cases.

:::tip[The always-current list comes from your instance]
The application generates an OpenAPI schema from its own code. It is the source that never gets out of date.

A heads-up to save you time: it does **not** respond at the public address, because the stack's nginx blocks `/openapi.json` and `/docs` at the edge. [OpenAPI schema](openapi.md) shows how to get it anyway and what to adjust before generating a client.
:::
