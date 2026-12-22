---
sidebar_position: 6
title: Endpoint reference
description: Reference for the 215 operations of the CentralOps API, grouped by pipeline stage, from collection to administration, with the permission each one requires.
---

# Endpoint reference

There are 215 operations across 174 paths. The tables add up to 217 rows because two of them, the start and the return of the SSO flow, belong to two families and appear in both.

This page groups them all by the pipeline stage they belong to, because that is how you will look for them in practice: the problem shows up in a stage, and you want the endpoints of that stage.

## How to read the tables {#como-ler-as-tabelas}

The **Requires** column was extracted from the dependency tree of the running application, not from reading code.

- A named permission, such as `integration.write`, means the role of the token's owner must have it.
- **`authenticated`** means a valid token is enough, with no specific permission. Organization scoping still applies: you only see what is within your scope.
- **`public`** means exactly that: it responds with no token at all. There are 8 in total, and it is worth knowing which ones.
- **`+ global scope`** means being admin is not enough; platform scope is required. An admin of one organization gets `403`.

:::caution[A gate the extraction does not see]
The dependency tree does not see a check written inside the handler body. The known case is the global scope requirement, which in 14 routes is called in the body, and those 14 are marked above because they were searched for separately.

If you find a `403` on an endpoint marked only as `authenticated`, the likely cause is a gate of this kind. It is worth reporting so the doc can be corrected.
:::

:::caution[Almost half of the API is admin-only]
92 of the 215 operations require `user.manage`, the permission to create and remove users. This includes things that do not look administrative, such as the entire enrichment family and a good part of destination and route writes.

It is worth checking this page **before** deciding the role of an automation token. Add to that the three permissions that only the `admin` role has (`integration.write`, `org.manage`, `secret.read`) and the tally gets even bigger.

If the task falls into one of these, no scope restriction solves it: the owner's role must be admin.
:::

Paths are exactly as the server declares them, including the trailing slash when there is one. Copy from here instead of typing, because of the redirect explained in [Conventions](conventions.md#barra-no-final-da-url).

## Collection {#coleta}

Everything that brings events in: vendor integrations, the state of each collector, historical recollection, and push ingestion.

This is where you look when the question is "is the data coming in?".

**Points of attention in this area:**

- `POST /api/collectors/state/{integration_id}/{stream}/trigger` really triggers a collection against the vendor's API and consumes its quota. The response returns only the task identifier, not the result. Note that the stream is part of the path, and that the route requires only a valid token: any role can trigger a collection.
- `reset-cursor` makes the collector start over from the vendor's default window, typically one hour back. This generates temporary duplication until the deduplication period passes. It is the right operation to unblock a stuck collector, and it is the only one in this family that uses `integration.reset`.
- Backfill has hard limits: a maximum window of 90 days, and the start date cannot be more than 90 days in the past. An MSSP parent integration is rejected with `422`, because it has no stream of its own.
- `test-connection` opens a real connection to the vendor and records the result in the health history.
- `DELETE` of an integration is limited to 5 per minute per user. A parent integration with active children returns `409`, unless you ask for cascade.
- `pipeline-health` does not query the vendor: it aggregates what is already in the database, with a 60-second cache. In the aggregate of all integrations the cache key is **per user**; in that of a single integration, the key is per integration and the cache is shared between users. In both cases a stalled number may be cache and not stagnation, and the `cached_at` field tells you when it is from.
- `GET /api/integrations/daily-counts?day=YYYY-MM-DD` returns how many events each integration processed in a UTC day. Use it for portals, volume-based billing and silent-source alerts. The contract is in [Daily counts per integration](#contagem-diaria).
- Two routes degrade silently without the Enterprise edition: syncing tenants responds `200` with a warning in the body instead of an error, and tenant selection records the choice without materializing anything.

- `POST /api/ingest/{stream}` appears as **public** in the table, and this deserves an explanation: it is not open, it uses a **different authentication system**. Instead of a management token, it validates the integration's own ingest token, which does not go through the permission tree. See the comparison in the [overview](overview.md#dois-tipos-de-token-e-eles-não-se-substituem).

#### integrations (18) {#integrations-18}

| Endpoint | Requires |
|---|---|
| `GET /api/integrations/` | authenticated |
| `POST /api/integrations/` | `integration.write` |
| `POST /api/integrations/bulk/deactivate` | `integration.write` |
| `GET /api/integrations/platforms` | authenticated |
| `DELETE /api/integrations/{integration_id}` | `integration.write` |
| `GET /api/integrations/{integration_id}` | authenticated |
| `PUT /api/integrations/{integration_id}` | `integration.write` |
| `PATCH /api/integrations/{integration_id}/auto-approve-policy` | `integration.write` |
| `GET /api/integrations/{integration_id}/collection-filters` | `integration.read` |
| `PUT /api/integrations/{integration_id}/collection-filters` | `integration.write` |
| `GET /api/integrations/{integration_id}/discovered-tenants` | authenticated |
| `GET /api/integrations/{integration_id}/health` | authenticated |
| `GET /api/integrations/{integration_id}/overview` | authenticated |
| `GET /api/integrations/{integration_id}/sophos-tenants` | `integration.read` |
| `GET /api/integrations/{integration_id}/sync-status` | authenticated |
| `POST /api/integrations/{integration_id}/sync-tenants` | `integration.write` |
| `POST /api/integrations/{integration_id}/tenants/select` | `integration.write` |
| `POST /api/integrations/{integration_id}/test-connection` | `integration.write` |

#### collectors (7) {#collectors-7}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/cost-summary` | authenticated |
| `GET /api/collectors/platforms-streams` | authenticated |
| `GET /api/collectors/state` | authenticated |
| `DELETE /api/collectors/state/{integration_id}/{stream}/cursor` | `integration.reset` |
| `POST /api/collectors/state/{integration_id}/{stream}/trigger` | authenticated |
| `GET /api/collectors/summary` | authenticated |
| `GET /api/collectors/vendors` | authenticated |

#### providers (3) {#providers-3}

| Endpoint | Requires |
|---|---|
| `GET /api/providers/platforms` | authenticated |
| `GET /api/providers/query-capabilities` | authenticated |
| `POST /api/providers/{platform}/test-connection` | authenticated |

#### backfill (5) {#backfill-5}

| Endpoint | Requires |
|---|---|
| `GET /api/backfill-jobs/diagnostics` | `user.manage` |
| `GET /api/backfill-jobs/{job_id}` | `integration.read` |
| `POST /api/backfill-jobs/{job_id}/cancel` | `integration.write` |
| `POST /api/integrations/{integration_id}/backfill` | `integration.write` |
| `GET /api/integrations/{integration_id}/backfill-jobs` | `integration.read` |

#### collector-config (10) {#collector-config-10}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/config` | `user.manage` |
| `PUT /api/collectors/config` | `user.manage` + global scope |
| `GET /api/collectors/config/capture-sessions` | `user.manage` |
| `POST /api/collectors/config/capture-sessions` | `user.manage` |
| `DELETE /api/collectors/config/capture-sessions/{session_id}` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/events` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/events/{event_id}` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/export` | `user.manage` + global scope |
| `POST /api/collectors/config/capture-sessions/{session_id}/stop` | `user.manage` |
| `GET /api/collectors/config/capture-vendors` | `user.manage` |

#### ingest (4) {#ingest-4}

| Endpoint | Requires |
|---|---|
| `GET /api/ingest/integrations/{integration_id}` | `user.manage` |
| `DELETE /api/ingest/integrations/{integration_id}/token` | `user.manage` |
| `POST /api/ingest/integrations/{integration_id}/token` | `user.manage` |
| `POST /api/ingest/{stream}` | **public** |

#### integration-daily-counts (1) {#contagem-diaria}

| Endpoint | Requires |
|---|---|
| `GET /api/integrations/daily-counts?day=YYYY-MM-DD` | `integration.read` |

Available in every edition. It only shows integrations of the organizations the token can reach.

```json
{
  "day": "2026-12-21",
  "closed": true,
  "counted_from": "2026-12-20",
  "items": [
    {"integration_id": 15, "organization_id": 41,
     "collected": 120345, "normalized": 120001, "quarantined": 300}
  ],
  "total": 1
}
```

| Field | What it is |
|---|---|
| `day` | UTC day on which the event was **processed**, not the event's own timestamp. |
| `closed` | `true` from 00:05 UTC of the following day. Until then the day is still growing. |
| `counted_from` | First day counted in full on this installation. `null` while nothing has been counted. |
| `normalized` | Events handed to routing. Route drops, suppression and sampling do not reduce this number. |
| `quarantined` | Events sent to quarantine, including those above the write cap that do not show up on screen. |
| `collected` | `normalized` + `quarantined` + events discarded by the OCSF policy. |

- **Zero is a measurement; absence is not.** An active integration that received nothing appears with zeros when `day` is on or after `counted_from`. An integration missing from `items` was not measured that day. A parent integration (Sophos Partner) never appears, because it has no stream of its own: its children are what gets measured.
- Duplicate events and historical recollection (backfill) do not count.
- A future or malformed day returns `422`.
- The number is written every 10 seconds. A processor that is killed loses up to that interval, and a batch re-read after a processor change counts again, just as it is delivered again. A batch that exhausts its attempts and goes to the `__raw__` DLQ counts only the part already delivered.
- Days are kept for 120 days (`INTEGRATION_DAILY_COUNTS_RETENTION_DAYS`, minimum 90).

#### pipeline-health (2) {#pipeline-health-2}

| Endpoint | Requires |
|---|---|
| `GET /api/integrations/pipeline-health` | `integration.read` |
| `GET /api/integrations/{integration_id}/pipeline-health` | `integration.read` |

## Normalization {#normalização}

How the raw event becomes OCSF, and what to do when it does not: mappings and versions, newly detected fields, and quarantine.

This is where you look when the data came in but did not reach the destination in the right format.

**Points of attention in this area:**

- Discarding quarantine is permanent removal, with no trash. The audit record and the removal happen in the same transaction.
- Discard and reprocess share the **same** permission. Whoever can reprocess can delete.
- Bulk discard accepts up to 500 identifiers. An identifier from another organization appears as "not found" in the error list, instead of `403`, to prevent scanning.
- If reprocessing fails at normalization, the event stays in quarantine with the updated error. It is not marked as reprocessed.
- Events in quarantine expire on their own after the retention period, 7 days by default.
- Publishing a mapping version takes effect for the collectors in about 30 seconds. There is no confirmation window.

#### mappings (12) {#mappings-12}

| Endpoint | Requires |
|---|---|
| `GET /api/mappings` | `mapping.read` |
| `POST /api/mappings/dry-run` | `mapping.read` |
| `GET /api/mappings/normalize/type-casts` | `mapping.read` |
| `GET /api/mappings/samples` | `mapping.read` |
| `GET /api/mappings/{definition_id}` | `mapping.read` |
| `GET /api/mappings/{definition_id}/audit` | `audit.read` |
| `GET /api/mappings/{definition_id}/discover-fields` | `mapping.read` |
| `POST /api/mappings/{definition_id}/rollback` | `mapping.rollback` |
| `GET /api/mappings/{definition_id}/versions` | `mapping.read` |
| `POST /api/mappings/{definition_id}/versions` | `mapping.write` |
| `GET /api/mappings/{definition_id}/versions/{version_a_id}/diff/{version_b_id}` | `mapping.read` |
| `GET /api/mappings/{definition_id}/versions/{version_id}` | `mapping.read` |

#### ocsf (3) {#ocsf-3}

| Endpoint | Requires |
|---|---|
| `GET /api/ocsf/compliance` | `user.manage` |
| `GET /api/ocsf/policies` | `user.manage` |
| `PUT /api/ocsf/policies/{org_id}` | `user.manage` |

#### drift (6) {#drift-6}

| Endpoint | Requires |
|---|---|
| `GET /api/drift` | `drift.read` |
| `POST /api/drift/bulk/ignore` | `drift.ignore` |
| `POST /api/drift/bulk/mark_mapped` | `drift.mark_mapped` |
| `DELETE /api/drift/{field_id}` | `drift.delete` |
| `POST /api/drift/{field_id}/ignore` | `drift.ignore` |
| `POST /api/drift/{field_id}/mark_mapped` | `drift.mark_mapped` |

#### quarantine (7) {#quarantine-7}

| Endpoint | Requires |
|---|---|
| `GET /api/quarantine` | `quarantine.read` |
| `POST /api/quarantine/bulk/discard` | `quarantine.discard` |
| `GET /api/quarantine/bulk/ids` | `quarantine.read` |
| `POST /api/quarantine/bulk/reprocess` | `quarantine.discard` |
| `GET /api/quarantine/{event_id}` | `quarantine.read` |
| `POST /api/quarantine/{event_id}/discard` | `quarantine.discard` |
| `POST /api/quarantine/{event_id}/reprocess` | `quarantine.discard` |

## Enrichment {#enriquecimento}

Adds context to the already-normalized event, before it is routed.

**Points of attention in this area:**

- The entire family requires `user.manage`. There is no separate read permission for enrichment.
- A table and a policy **always** belong to an organization. There is no global resource here, and the organization is required.
- Sharing a source between organizations requires the Enterprise edition. Without it, the response is `403` with the code `enrichment.source_sharing_requires_enterprise`.
- The dry run (`dry-run`) exercises only the local rules. Rules that query an external service come back marked as skipped, so as not to spend quota on every keystroke by the operator. **A green dry run does not prove that the remote source responds**; the source test exists for that.
- Metrics have a cap of 180 minutes, because the live series only keeps three hours. Asking for a larger window would return zero, which is indistinguishable from "the rule did not fire".
- An invalid rule is rejected at publication, with `422`. It does not fail later, during processing.

#### enrichment (24) {#enrichment-24}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/enrichment/activity` | `user.manage` |
| `POST /api/collectors/enrichment/dry-run` | `user.manage` |
| `GET /api/collectors/enrichment/enrichers` | `user.manage` |
| `GET /api/collectors/enrichment/key-sources` | `user.manage` |
| `GET /api/collectors/enrichment/metrics` | `user.manage` |
| `GET /api/collectors/enrichment/policies` | `user.manage` |
| `POST /api/collectors/enrichment/policies` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/enable` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/rollback` | `user.manage` |
| `GET /api/collectors/enrichment/policies/{policy_id}/versions` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/versions` | `user.manage` |
| `GET /api/collectors/enrichment/policies/{policy_id}/versions/{version_id}` | `user.manage` |
| `GET /api/collectors/enrichment/sources` | `user.manage` |
| `POST /api/collectors/enrichment/sources` | `user.manage` |
| `DELETE /api/collectors/enrichment/sources/{source_id}` | `user.manage` |
| `PATCH /api/collectors/enrichment/sources/{source_id}` | `user.manage` |
| `POST /api/collectors/enrichment/sources/{source_id}/test` | `user.manage` |
| `GET /api/collectors/enrichment/tables` | `user.manage` |
| `POST /api/collectors/enrichment/tables` | `user.manage` |
| `DELETE /api/collectors/enrichment/tables/{table_id}` | `user.manage` |
| `GET /api/collectors/enrichment/tables/{table_id}` | `user.manage` |
| `POST /api/collectors/enrichment/tables/{table_id}/rollback` | `user.manage` |
| `GET /api/collectors/enrichment/tables/{table_id}/versions` | `user.manage` |
| `POST /api/collectors/enrichment/tables/{table_id}/versions` | `user.manage` |

## Routing and delivery {#roteamento-e-entrega}

Where the event goes and whether it arrived: route rules, destinations, delivery health, and the dead-letter queue.

This is where you look when the data was normalized but did not show up in the SIEM.

**Points of attention in this area:**

- Creating an enabled destination also creates a route that starts receiving events in the next cycle. There is no activation step.
- Every route created or edited takes effect in the next dispatch cycle, with no confirmation.
- Reordering routes requires the complete, ordered list. An identifier outside your scope returns `403`, and a nonexistent one returns `404`, undoing everything.
- `POST /{id}/test` opens a real connection to the destination and decrypts the credential in memory for the duration of the test.
- Revoking a destination's credential also **disables** the destination. Delivery stops until you configure the new key.
- Reprocessing the dead-letter queue of a global destination resends the events of **all** organizations.
- Credentials never appear in a response, log, or audit. Reads expose only whether a credential exists, not which one.
- Lineage depends on an optional feature. With it turned off, the response is an **empty** list, not an error: empty here does not mean "it was not delivered". It lives in a cache with a lifetime of about 7 days and does not serve as a compliance archive.
- In a route's health, zero matched events appears as idle, not as sick.

#### routes (13) {#routes-13}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/routes` | `route.read` |
| `POST /api/collectors/routes` | `user.manage` |
| `POST /api/collectors/routes/dry-run` | `user.manage` |
| `GET /api/collectors/routes/flow` | `route.read` |
| `POST /api/collectors/routes/reorder` | `user.manage` |
| `GET /api/collectors/routes/topology` | `route.read` |
| `DELETE /api/collectors/routes/{route_id}` | `user.manage` |
| `GET /api/collectors/routes/{route_id}` | `route.read` |
| `PUT /api/collectors/routes/{route_id}` | `user.manage` |
| `GET /api/collectors/routes/{route_id}/audit` | `route.read` |
| `GET /api/collectors/routes/{route_id}/health` | `route.read` |
| `GET /api/collectors/routes/{route_id}/metrics` | `route.read` |
| `POST /api/collectors/routes/{route_id}/rollback` | `user.manage` |

#### destinations (20) {#destinations-20}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/destinations` | `destination.read` |
| `POST /api/collectors/destinations` | `user.manage` |
| `GET /api/collectors/destinations/destination-types` | `destination.read` |
| `GET /api/collectors/destinations/health` | `destination.read` |
| `DELETE /api/collectors/destinations/{destination_id}` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}` | `destination.read` |
| `PUT /api/collectors/destinations/{destination_id}` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/audit` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/credential/audit` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/credential/revoke` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/credential/rotate` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/dlq` | `destination.read` |
| `POST /api/collectors/destinations/{destination_id}/dlq/reprocess` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/health` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/lineage` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/metrics` | `destination.read` |
| `POST /api/collectors/destinations/{destination_id}/shadow` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/tap` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/test` | `user.manage` |
| `GET /api/collectors/lineage/{event_id}` | `user.manage` |

## Query and detection {#consulta-e-detecção}

Live query against the customer's source, schedules, results, and detection triage.

**Points of attention in this area:**

- `query.run` protects exactly one route on this surface: the status change of a detection. Live query execution against the vendor is Enterprise, so in Community this permission is narrower than the name suggests.
- Creating a schedule is the trigger for recurring execution, and the result goes out by email only to recipients of the same organization.
- The permission axis changes within the same family: creating a schedule requires `query.save`, but listing and viewing history require `mapping.read`.
- Reading the results history **prunes** expired results as a side effect.
- A result's CSV file expires before the result itself. After the deadline, the download returns `410` while the JSON remains visible.
- A schedule outside your scope returns `404`, not `403`, so as not to confirm that it exists.
- For detections, reading requires only a valid token, but changing the status requires `query.run`.

#### queries (5) {#queries-5}

| Endpoint | Requires |
|---|---|
| `GET /api/queries/` | `mapping.read` |
| `POST /api/queries/` | `query.save` |
| `DELETE /api/queries/{query_id}` | `query.save` |
| `GET /api/queries/{query_id}` | `mapping.read` |
| `PUT /api/queries/{query_id}` | `query.save` |

#### schedules (4) {#schedules-4}

| Endpoint | Requires |
|---|---|
| `GET /api/schedules/` | `mapping.read` |
| `POST /api/schedules/` | `query.save` |
| `DELETE /api/schedules/{sched_id}` | `query.save` |
| `GET /api/schedules/{sched_id}/history` | `mapping.read` |

#### results (3) {#results-3}

| Endpoint | Requires |
|---|---|
| `GET /api/search/history` | authenticated |
| `GET /api/search/history/result/{search_id}` | authenticated |
| `GET /api/search/history/result/{search_id}/csv` | authenticated |

#### history (3) {#history-3}

| Endpoint | Requires |
|---|---|
| `GET /api/history/` | authenticated |
| `GET /api/history/audit` | `user.manage` |
| `GET /api/history/audit/csv` | `user.manage` |

#### detections (3) {#detections-3}

| Endpoint | Requires |
|---|---|
| `GET /api/detections` | authenticated |
| `GET /api/detections/{detection_id}` | authenticated |
| `PATCH /api/detections/{detection_id}` | `query.run` |

## Administration {#administração}

Users, organizations, tokens, service accounts, identity, license, and platform configuration.

**Points of attention in this area:**

- Deleting an organization's data is irreversible and requires an exact confirmation text in the body. Cleaning the search index is done on a best-effort basis: if it is down, the job ends as partial and the rest completes.
- Deleting an organization requires **global** scope. Being admin of that organization is not enough.
- Creating an organization touches the license, because it respects the plan's organization cap.
- Activating or deactivating a license changes in real time what the entire instance can do, and requires an admin with global scope. An invalid license token is rejected with `400` and is never stored.
- In the license state, `expired_in_grace` true means the license is **already expired**, still within the grace period. Features remain on and will drop later. Treating this as "all good" is the classic mistake.
- The general history asks only for a valid token, but the audit trail and its CSV require `user.manage`.
- Live capture records **real customer events**, with personal data. The export comes masked by default, and turning off the mask takes raw data out of the system.
- The IRIS check makes an outbound call on every call, so it is not advisable to put it in a high-frequency monitor. The "not configured" state is valid and is not an error.

#### auth (18) {#auth-18}

| Endpoint | Requires |
|---|---|
| `GET /api/auth/admin-access` | `user.manage` |
| `POST /api/auth/bootstrap` | **public** |
| `POST /api/auth/login` | **public** |
| `POST /api/auth/logout` | authenticated |
| `GET /api/auth/me` | authenticated |
| `PATCH /api/auth/me` | authenticated |
| `PUT /api/auth/me/locale` | authenticated |
| `POST /api/auth/me/password` | authenticated |
| `GET /api/auth/me/profile` | authenticated |
| `POST /api/auth/me/sessions/revoke-others` | authenticated |
| `GET /api/auth/permissions` | authenticated |
| `GET /api/auth/sso/callback` | **public** |
| `GET /api/auth/sso/login` | **public** |
| `GET /api/auth/status` | **public** |
| `GET /api/auth/users` | `user.manage` |
| `POST /api/auth/users` | `user.manage` |
| `DELETE /api/auth/users/{user_id}` | `user.manage` |
| `PUT /api/auth/users/{user_id}` | `user.manage` |

#### organizations (11) {#organizations-11}

| Endpoint | Requires |
|---|---|
| `GET /api/organizations/` | authenticated |
| `POST /api/organizations/` | `user.manage` + global scope |
| `POST /api/organizations/bulk/deactivate` | `user.manage` |
| `DELETE /api/organizations/{org_id}` | `user.manage` + global scope |
| `GET /api/organizations/{org_id}` | authenticated |
| `PUT /api/organizations/{org_id}` | `user.manage` |
| `GET /api/organizations/{org_id}/customer-mappings` | `org.manage` |
| `DELETE /api/organizations/{org_id}/data` | `org.manage` |
| `GET /api/organizations/{org_id}/retention` | `integration.read` |
| `PUT /api/organizations/{org_id}/retention` | `org.manage` |
| `POST /api/organizations/{org_id}/sync-iris-customer` | `org.manage` |

#### api-tokens (4) {#api-tokens-4}

| Endpoint | Requires |
|---|---|
| `GET /api/v1/tokens` | authenticated |
| `POST /api/v1/tokens` | authenticated |
| `GET /api/v1/tokens/scopes` | authenticated |
| `DELETE /api/v1/tokens/{token_id}` | authenticated |

#### service-accounts (8) {#service-accounts-8}

| Endpoint | Requires |
|---|---|
| `GET /api/v1/service-accounts` | `user.manage` |
| `POST /api/v1/service-accounts` | `user.manage` |
| `DELETE /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `GET /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `PATCH /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `GET /api/v1/service-accounts/{service_account_id}/tokens` | `user.manage` |
| `POST /api/v1/service-accounts/{service_account_id}/tokens` | `user.manage` |
| `DELETE /api/v1/service-accounts/{service_account_id}/tokens/{token_id}` | `user.manage` |

#### identity (5) {#identity-5}

| Endpoint | Requires |
|---|---|
| `GET /api/identity/config` | `user.manage` + global scope |
| `PUT /api/identity/config` | `user.manage` + global scope |
| `POST /api/identity/config/sync` | `user.manage` + global scope |
| `GET /api/identity/config/sync-status` | `user.manage` + global scope |
| `POST /api/identity/config/test` | `user.manage` + global scope |

#### sso (2) {#sso-2}

| Endpoint | Requires |
|---|---|
| `GET /api/auth/sso/callback` | **public** |
| `GET /api/auth/sso/login` | **public** |

#### emails (6) {#emails-6}

| Endpoint | Requires |
|---|---|
| `GET /api/emails/` | `user.manage` |
| `POST /api/emails/` | `user.manage` + global scope |
| `GET /api/emails/config` | `user.manage` |
| `PUT /api/emails/config` | `user.manage` + global scope |
| `POST /api/emails/test` | `user.manage` |
| `DELETE /api/emails/{email_id}` | `user.manage` + global scope |

#### licenses (3) {#licenses-3}

| Endpoint | Requires |
|---|---|
| `DELETE /api/licenses` | `user.manage` + global scope |
| `POST /api/licenses/activate` | `user.manage` + global scope |
| `GET /api/licenses/status` | authenticated |

#### edition (1) {#edition-1}

| Endpoint | Requires |
|---|---|
| `GET /api/edition` | authenticated |

#### config-bundle (2) {#config-bundle-2}

| Endpoint | Requires |
|---|---|
| `GET /api/collectors/config/export` | `user.manage` |
| `POST /api/collectors/config/import` | `user.manage` |

#### dashboard (1) {#dashboard-1}

| Endpoint | Requires |
|---|---|
| `GET /api/dashboard/summary` | authenticated |

#### iris (1) {#iris-1}

| Endpoint | Requires |
|---|---|
| `GET /api/iris/health` | `org.manage` |

## Internal {#interno}

Tenant resolution between services. It is **not a public surface**, and should not be used by customer integrations.

It accepts two authentication modes: a token with `internal.tenant.read`, or a shared key in a header, which the code's own documentation marks as obsolete. If both come, the token wins. The response carries a credential path and the vendor identifier, that is, sensitive tenant data.

#### internal (3) {#internal-3}

| Endpoint | Requires |
|---|---|
| `GET /api/internal/tenants/by-iris-customer/{iris_customer_id}` | `internal.tenant.read` or internal key |
| `GET /api/internal/tenants/by-sophos-tenant/{external_id}` | `internal.tenant.read` or internal key |
| `GET /api/internal/tenants/{organization_id}` | `internal.tenant.read` or internal key |

## The always-current list {#a-lista-sempre-atual}

This page is written by hand and may fall behind the code. The source that never does is the schema published by the instance itself. See [OpenAPI schema](openapi.md) to query it and generate a client.
