---
sidebar_position: 5
title: Conventions
description: Pagination, error format, dates, trailing slash in the URL, health probes, and limits of the CentralOps API, including what is not uniform and fails silently.
---

# Conventions

This page gathers what repeats across the whole API. It is worth reading before you write your first client, because three of the items below fail silently: they return `200` and a wrong result, instead of an error.

## Protection layers {#camadas-de-proteção}

Not every endpoint is protected the same way. There are three levels:

| Level | Where it applies | What it requires |
|-------|-----------|-------------|
| Public | `/livez`, `/readyz`, login, SSO | Nothing |
| Authenticated | Most endpoints | A valid token, with no specific permission |
| Permissioned | Writes and sensitive reads | A valid token **and** the permission listed in the [reference](reference.md) |

The middle level explains why many read endpoints work with any role: they ask for a session, not a permission. Scoping by organization still applies to all of them.

## Health probes {#sondas-de-saúde}

The application exposes `/livez` (the process is up) and `/readyz` (it is ready to receive traffic). Both are public, with no token and without the `/api` prefix.

:::danger[At the public address they do not exist, and `/health` is misleading]
The stack's nginx has no route for `/livez` or `/readyz`. Both fall into the site routing and return the console page, with `200`. A monitor that only looks at the status code will consider everything healthy forever, even with the API dead.

Worse: `/health` **exists** in nginx and returns the word `healthy` without querying anything. It proves that nginx came up, and nothing more.

To probe for real, hit the API process inside the stack network:

```bash
docker compose exec centralops curl -sf http://127.0.0.1:8000/readyz
```

This is the right target for the container healthcheck and the internal load balancer.
:::

For operations monitoring, the question is different and the answer is at `/api/integrations/pipeline-health`: it tells you whether the **data pipeline** is healthy, requires a token, and responds normally at the public address.

## Error format {#formato-de-erro}

The error body follows the FastAPI standard:

```json
{ "detail": "Invalid or expired API token" }
```

Some endpoints add an envelope with a stable code, alongside `detail`:

```json
{
  "error": {
    "code": "enrichment.source_sharing_requires_enterprise",
    "message": "Compartilhar fonte entre organizações exige Enterprise.",
    "details": {}
  },
  "detail": "Compartilhar fonte entre organizações exige Enterprise."
}
```

The `code` is in `error.code`, at the root, **never inside `detail`**. The `detail` field is always a string, kept for compatibility with the standard FastAPI format.

Prefer matching on `error.code` when it exists: messages change wording and are translated, codes are not.

### Statuses you will encounter {#status-que-você-vai-encontrar}

| Status | Meaning here |
|--------|------------------|
| `200` | Succeeded. Careful: it may have come back empty due to scope, see below. |
| `201` | Resource created. |
| `204` | Succeeded, with no body. Typical of deletion. |
| `207` | Batch processed with a mixed result. Read the counters in the body. |
| `400` | The request is invalid under business rules. |
| `401` | Credential missing, invalid, expired, or disabled. |
| `403` | You authenticated, but lack permission or the resource belongs to another organization. |
| `404` | Does not exist **or** is outside your scope. See below. |
| `409` | Conflict. For example, deleting a parent integration that still has active children. |
| `422` | The body does not match the schema. |
| `429` | Exceeded 60 requests in the minute, on that token. Honor `Retry-After`. |
| `503` | A dependency is down (Redis, database, external service). |

:::caution[`404` does not always mean it does not exist]
Several endpoints return `404` for a resource that exists but belongs to another organization, instead of `403`. This is deliberate: a `403` would confirm that the id exists, and that would allow sweeping ids to find out what other customers have.

The side effect shows up when a token loses scope. It starts receiving `404` where it used to receive `200`, with no `403` in between. **If your monitor only alerts on `403` or above, it does not see this loss of access.** Also alert on an unexpected `404` for a resource you know exists.
:::

The `403` usually carries the name of the permission that was missing, which helps a lot with debugging. The exception is `internal.tenant.read`, which omits the name on purpose.

## Correlate a call with the log {#correlacionar-uma-chamada-com-o-log}

Every response carries `X-Correlation-Id`. If you send this header in the request, the value is reused; if you do not, the server generates one.

```bash
curl -i -H "Authorization: Bearer $TOKEN" \
     -H "X-Correlation-Id: minha-automacao-2026-08-13-001" \
     https://centralops.example.com/api/integrations/
```

Record this value in your automation's log. When asking for support, it links your call to the server log line without having to guess by time.

## Pagination {#paginação}

It is not uniform, and pretending it is would lead you to write a client that breaks on half of the endpoints.

**16 endpoints accept `limit`.** Of these, only 8 accept `offset` as well. On the other 8 you can limit the size, but you cannot advance: there is no second page.

Among those with `limit` and `offset`, half respond with this envelope:

```json
{ "total": 431, "items": [ ... ], "limit": 50, "offset": 0 }
```

The other half respond another way, sometimes with a plain array. Check the endpoint's schema before assuming `total` exists.

**3 endpoints use `page` and `size`.**

**The other listings do not paginate.** They return a plain array.

:::caution[A plain array does not always mean "everything"]
Several endpoints that return an array apply a silent default `limit`, for example 100. You receive a seemingly complete list, with no `total` and no indication that it was cut.

If the count lands exactly on a round number like 100, be suspicious: ask for a larger `limit` and compare.

:::caution[With `page` and `size` you do not know how many pages exist]
Of the 3 endpoints with `page` and `size`, one returns `total`, `page`, and `size` in the body (the list of an integration's tenants) and another returns `X-Total-Count`, `X-Page`, and `X-Size` as headers (the list of organizations). On the rest, the only way to know it has ended is to request the next page and receive an empty one.
:::

:::caution[Paginating by `offset` during writes skips and repeats records]
There is no sort parameter. The order is fixed per endpoint, and in several listings it is from newest to oldest.

While you paginate, the pipeline keeps inserting. Each new item pushes the old ones forward, so the record that was at position 50 moves to 51 and you read it again on the next page, or skip another. In quarantine and history, which receive writes all the time, this really happens.

To export everything faithfully, prefer filtering by a closed time window in the past, instead of sweeping by offset.
:::

## Parameter names are not uniform {#nomes-de-parâmetro-não-são-uniformes}

The same concept appears with two names depending on the endpoint:

- Organization: `organization_id` in some, `org_id` in others.
- On the same resource, the name may change between the query parameter and the body field.

Do not assume. Consult the [reference](reference.md) or the OpenAPI schema for each endpoint. A misnamed parameter is usually **silently ignored**, and you receive `200` with the unfiltered result.

## Dates {#datas}

The input format is ISO 8601. In UTC:

```
2026-08-13T14:22:05Z
```

On output there are two forms in the same API. Fields generated by the pipeline come out with `Z` and second precision. Fields coming straight from the database come out without a timezone and with microseconds. When comparing dates from different origins, normalize first.

:::danger[An invalid date does not error, the filter disappears]
On some endpoints, among them the audit ones, a date that the server cannot parse (`13/08/2026`, `2026-13-45`, `ontem`) does **not** produce `422`. The filter is simply no longer applied, and you receive `200` with the whole set, thinking you filtered.

Other endpoints type the date in the schema and return `422` as usual. Since the behavior varies, you cannot rely on a bad date always being flagged.

In addition, the timezone offset is discarded: `2026-08-13T00:00:00-03:00` is treated as midnight **UTC**, not as three in the morning UTC.

Always send ISO 8601 in UTC, and check the result count when you apply a date filter for the first time.
:::

## Trailing slash in the URL {#barra-no-final-da-url}

Some paths are declared with a trailing slash. Calling without the slash returns `307` to the version with the slash.

This breaks clients that do not follow redirects, and breaks worse the ones that follow but **drop the `Authorization` header** along the way (several clients drop it for security when redirecting). The symptom is an unexplained `401` or `405`, only on those endpoints.

Use the exact URL from the reference, and configure your client to preserve headers when following redirects.

## Calling from a browser {#chamando-de-um-navegador}

Before the headers, the list of allowed origins: by default it contains only local development addresses. A page hosted on another domain is blocked by CORS before anything else, and the administrator needs to add the origin to the configuration.

Once past that barrier, comes the second one: CORS is configured without `expose_headers`. JavaScript on **another origin** cannot read any custom response header. `X-Total-Count`, `X-Page`, `X-Size`, `X-Correlation-Id`, and even `Retry-After` come back as `null` in `response.headers.get()`.

This does not show up in the console today because it is served by the same process, that is, the same origin. If you are going to build a page on another domain, rely only on the response body.

## Body and content type {#corpo-e-tipo-de-conteúdo}

Send `Content-Type: application/json` on every request with a body.

These depart from JSON:

- CSV exports (audit history, search results).
- NDJSON exports (live capture).
- Push ingestion, which accepts JSON and NDJSON.

:::caution[In ingestion, the format is guessed from the content, not from `Content-Type`]
The ingestion endpoint decides whether the body is NDJSON by looking at whether there are line breaks and whether the text starts with `[`. A single JSON formatted with indentation (which starts with `{` and has line breaks) is treated as NDJSON, each line becomes a parse error, and the whole batch is lost with a success response.

Send compact JSON, on one line, or real NDJSON.
:::

## Request limit {#limite-de-requisições}

**60 requests per minute, per token.** A single sliding window, fixed in code, with no environment variable to adjust it. Exceeding it returns `429` with `Retry-After` in seconds.

Beyond the limit, it is worth knowing the cost of each call: **each token-authenticated request verifies an Argon2id hash**, which is deliberately expensive (something like 50 ms and tens of megabytes of memory), and there is no cache for this verification. Each call also writes the token's last-used date to the database.

The practical consequence: aggressive polling consumes server CPU and memory even when the response is small. For monitoring, a 60-second interval is comfortable and cheap.

Prefer endpoints that return everything at once over sweeping resource by resource. The main ones are `GET /api/collectors/destinations/health` (all destinations), `GET /api/integrations/pipeline-health` (all integrations), and `GET /api/collectors/state` (all collectors). Thirty destinations in one call instead of thirty calls is the difference between fitting and exceeding the limit.

## Writes that hurt {#escritas-que-doem}

Some endpoints have a much bigger effect than the name suggests. They are marked in the [reference](reference.md), but here is the short list:

- **Triggering a collection or backfill** makes a real call to the vendor's API and consumes their quota.
- **Resetting a collector's cursor** causes re-collection and temporary duplication, until the deduplication period passes.
- **Discarding quarantine** really deletes, with no trash.
- **Revoking a destination credential** also disables the destination, that is, it stops delivery until you configure the new key.
- **Creating an enabled destination** also creates a route that starts receiving events in the next cycle.
- **Deleting an organization's data** is irreversible and requires an exact confirmation text in the body.
