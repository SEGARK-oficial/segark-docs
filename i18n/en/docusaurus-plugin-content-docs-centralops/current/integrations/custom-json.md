---
sidebar_position: 11
title: Generic source (JSON)
description: Bring in any product that exports JSON — you create the stream, CentralOps creates the OCSF mapping, and the edge-collector POSTs to the ingestion endpoint
---

# Generic source (JSON), `custom_json`

FortiGate and Windows Event Log arrive through [push ingestion](./push-ingestion.md) with one fixed stream each. The **generic source** uses the same transport for any product that exports JSON — a firewall that is not in the catalog, a SaaS with a webhook, an internal script. The difference is that **the streams are yours**: you create as many as you want, each with its own OCSF mapping.

:::tip[What changes compared with the other push sources]
Nothing in the transport. What changes is that the stream is born **from a mapping definition** (`vendor = custom_json`, `event_type = custom_json.<stream>`), not from code. Creating the stream creates the mapping; the endpoint starts accepting it immediately; workers and the scheduler discover the stream on their own.
:::

## Step 1: Create the integration {#passo-1-criar-a-integração}

In **Integrations → New integration**, choose **Generic source (JSON)**. There are no API credentials — the credential is the ingestion token, generated in the next step. One integration per organization, as with the other push sources.

## Step 2: Create the first stream {#passo-2-criar-o-primeiro-stream}

On the integration page, the **Push ingestion** panel shows the **Streams of this source** section. Provide:

| Field | What it is |
|---|---|
| Stream name | Short slug (`a-z`, `0-9`, `_`, `-`; up to 63 characters). It becomes the endpoint path: `/api/ingest/<stream>`. |
| OCSF class | The class that the events of this stream represent. When in doubt, use **Base Event (0)** and refine later. |
| Description | Optional. Appears in the mappings list. |

When you create it, CentralOps stores the mapping definition and a **version 1** with the valid OCSF skeleton for the class: `class_uid`, `category_uid`, `severity_id`, and `time` (from the receive timestamp). Nothing falls into quarantine for a missing required field before you touch the mapping.

You can also create it through the API:

```bash
curl -X POST https://centralops.example.com/api/mappings/custom-streams \
  -H "Content-Type: application/json" \
  -d '{"stream": "firewall-x", "ocsf_class_uid": 4001, "description": "Firewall X"}'
```

The response is `201` with `definition_id`, `endpoint`, and `current_version_id`. An invalid name returns `422 mapping.invalid_stream_name`; a duplicate name, `409 mapping.stream_exists`; a class outside the catalog, `422 mapping.invalid_class_uid`.

## Step 3: Generate the token and send events {#passo-3-gerar-o-token-e-enviar-eventos}

Generate the token in the same panel (see [Push ingestion](./push-ingestion.md#passo-2-gerar-o-token-de-ingestão)). The payload is NDJSON, one object per line:

```bash
curl -X POST "https://centralops.example.com/api/ingest/firewall-x" \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary $'{"ts":"2026-09-05T12:00:00Z","src":"10.0.0.1","action":"deny"}\n{"ts":"2026-09-05T12:00:01Z","src":"10.0.0.2","action":"allow"}'
```

The token belongs to the **integration**, not the stream: the same token works for all the streams you create. A stream that does not exist returns `404 ingest.unknown_stream`.

With Vector, it is an `http` sink pointing to the stream endpoint — the panel generates the ready-made snippet.

## Step 4: Refine the mapping {#passo-4-refinar-o-mapping}

In **Normalization → Mappings**, the stream appears as `custom_json / custom_json.<stream>`. Starting from the samples that have already arrived:

1. Point `normalized.time` to the product's time field (the skeleton uses `_ingest.received_at`).
2. Map the class fields (`src_endpoint.ip`, `action_id`, `user.name`…). The **discovered fields** panel lists what the events carry and what is not mapped yet.
3. Run the dry-run and publish version 2.

Each stream is an independent mapping: a product with two event types (traffic and authentication, for example) works better as two streams than as one with the `Base Event` class.

## How streams propagate {#como-os-streams-se-propagam}

The collector registry queries the database (`mapping_definitions` with `vendor = custom_json`) before answering that a stream does not exist, with a 5-second cache per process. This means:

- the API process that created the stream knows about it immediately;
- workers and the scheduler see it in the next cycle;
- when a stream is created, the active `custom_json` integrations are re-registered in the scheduler so they get the drain entry for the new stream (best-effort — the periodic reconciliation fixes it if Redis is down at that moment).

Streams are **global** (like every mapping definition): created once, valid for all organizations; each organization has its own integration and its own token.

## Troubleshooting {#solução-de-problemas}

| Symptom | Likely cause |
|---|---|
| `404 ingest.unknown_stream` right after creating | You are sending to another API node within the 5 s window. Try again. |
| Events accepted but nothing in the destinations | The current mapping version does not emit what the route expects. Check the quarantine and the mapping dry-run. |
| `422 mapping.invalid_class_uid` | The class is not in the supported OCSF catalog. Use `0` (Base Event) or one of those listed on the screen. |
