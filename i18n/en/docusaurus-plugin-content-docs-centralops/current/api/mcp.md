---
sidebar_position: 4
title: MCP server
description: Connect an AI assistant (Claude, Cursor, etc.) to CentralOps through the MCP protocol, using the analyst's own API key and permissions.
---

# MCP server

CentralOps exposes its operations tools through the [Model Context Protocol](https://modelcontextprotocol.io) at a single endpoint, inside the API itself:

```
POST https://centralops.example.com/api/mcp
Authorization: Bearer copsk_SUA_CHAVE
```

There is no separate process, container, or extra port: it is the same server, the same certificate, and the same audit trail as the REST API.

## Configure the client {#configurar-o-cliente}

Create a key in **Account › API tokens** (it appears only once) and use your client's remote form:

```json
{
  "mcpServers": {
    "centralops": {
      "url": "https://centralops.example.com/api/mcp",
      "headers": { "Authorization": "Bearer copsk_SUA_CHAVE" }
    }
  }
}
```

In Claude Code:

```bash
claude mcp add --transport http centralops https://centralops.example.com/api/mcp --header "Authorization: Bearer copsk_SUA_CHAVE"
```

Each user's **Account** page shows this snippet already filled in with your instance's URL and tells you whether the server is on and whether your role has the required permission.

## Who can use it {#quem-pode-usar}

Three things must be true, in this order:

1. **The server is on.** It ships off. A platform admin turns it on in **Settings › Assistants (MCP)**. When off, `/api/mcp` responds `404` to everyone.
2. **The key belongs to an analyst with `mcp.use`.** Operator, Engineer, and Admin have it by default; Viewer does not. A token issued with restricted scopes must include `mcp.use`.
3. **The key is sent as `Authorization: Bearer`.** The console's session cookie is not accepted. This is on purpose: an endpoint that accepted cookies would become a CSRF target from any page the browser visited.

To remove someone's access, revoke their key or deactivate the user. There is no separate registry of "MCP users".

## What the assistant can do {#o-que-o-assistente-pode-fazer}

Exactly what the analyst can do through REST with the same key, no more and no less.

Each tool is implemented as a call to the REST API, executed inside the server on behalf of the analyst. The route's permission, the organization scope, and the page ceilings are those of REST. An Operator with `mcp.use` who asks the assistant to publish a mapping gets the same `403` they would get with `curl`, and the tool returns that error to the model in a structured way (`error_kind: upstream_http_error`, `http_status: 403`).

Twelve tools change state and are announced to the client as such (`readOnlyHint: false`): `commit_mapping`, `commit_mapping_patch`, `request_backfill`, `cancel_backfill_job`, `reprocess_quarantine`, and the seven enrichment ones (`create_enrichment_policy`, `commit_enrichment_policy`, `set_enrichment_policy_enabled`, `rollback_enrichment_policy`, `set_enrichment_policy_template`, `apply_enrichment_template`, and `update_enrichment_source_sharing`). The commit ones require an `ack_token` issued by a dry-run from the same analyst, valid for 5 minutes and single-use. All the others only read, including `dry_run_mapping`, `dry_run_enrichment`, and `preflight_enrichment_template`, which are `POST` but persist nothing.

### Enrichment {#enriquecimento}

The assistant sees enrichment end to end: catalog, sources (without the credential; the API only says whether it exists), tables (without the rows), policies with the current rules and the history, readiness per organization, counters per rule, and the log of calls to providers with the error they returned. For a question like "did enrichment stop for this customer?", the order is `get_enrichment_readiness`, then `get_enrichment_metrics` and `list_enrichment_activity`.

For writing, it creates, publishes, turns on, rolls back, and applies the parent's template to the child organizations. Source credentials and endpoints do **not** go through MCP: registering and rotating keys stays in the interface, so the secret does not travel through the conversation with the model. Through MCP you can only change **who** uses the source (`update_enrichment_source_sharing`). All enrichment routes require the admin role.

## Audit {#auditoria}

Every tool call generates an `mcp.tool_call` row in the audit log with the **analyst's user**, the tool, the result, and the duration, plus the normal rows of the REST routes the tool called, with the same user and a `User-Agent` that identifies the traffic as MCP (`centralops-mcp-embedded/...`). Refused attempts (server off, invalid key, no `mcp.use`) generate `mcp.denied`.

## Transport {#transporte}

- **Streamable HTTP**, sessionless: each `POST` is self-contained and any API replica responds. `GET` and `DELETE` return `405`.
- Response in **`application/json`** by default. The admin can switch to **SSE** (`text/event-stream`) on the same screen; the change takes effect on the next request.
- The key's rate limit (60 requests per minute) is charged **once per MCP call**, even when the tool makes several internal REST calls.
- Maximum body of 2 MiB per request. `wait_for_backfill_job` waits at most 120 s per call; reverse proxies usually cut off above that, so call it again to keep waiting.

## Tips for the model {#dicas-para-o-modelo}

The server delivers, in `initialize`, instructions that say which tool answers which question, how to interpret an empty list on a global-scope key (`organization_id` is required for tenant data), and the incremental flow for editing large mappings without loading the whole array into context. The client shows them to the model automatically; nothing to configure.
