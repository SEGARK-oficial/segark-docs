---
sidebar_position: 5
title: Federated search
description: Query multiple integrations live with a native command, in dialects such as OpenSearch DSL, FQL, or KQL, and track results per source
---

# Federated search

The **Federated search** screen lets you send a native search command (SQL, DSL, FQL, KQL, or structured filters) to several integrations at the same time, without re-ingesting data. The job runs **asynchronously** — you submit it, track progress per source, and receive the partial or complete result when ready.

To access it, use the **Detect → Federated search** menu.

**When to use:** when you need a sophisticated search that requires each platform's native syntax (for example, an OpenSearch DSL aggregation on Wazuh and an FQL query on CrowdStrike at the same time), or when the data window of [event search](./search.md) isn't enough and you need to search live.

**Who can see it:** profiles with the `query.run` permission (Operator or higher), org-scoped (each one sees only their organization).

## Before you start {#antes-de-começar}

- **Which integration do you want to search?** Verify that it is active in **Collect → Integrations**.
- **Which dialect does it use?** Each platform has its own:
  - **Wazuh** — OpenSearch DSL
  - **Sophos** — XDR Data Lake (asynchronous, up to 30 days)
  - **CrowdStrike** — FQL (Falcon Query Language)
  - **Microsoft Defender** — KQL (Kusto Query Language)
  - **S3/Lake** — Structured JSON filters (not SQL)
- **What is the time window?** Set `From` and `To` in ISO 8601 (e.g., `2026-06-22T00:00:00Z`).

## The screen {#a-tela}

Three main areas:

1. **Integration selector** — check the ones you want to query. All must be in the same organization.
2. **Dialog box** — choose the dialect (the system detects each integration's capabilities), set the time window, type the statement.
3. **Job monitor** — lists the overall status (submitted/running/finished/partial/failed) and the progress per integration.

## Step by step {#passo-a-passo}

### Submit a search {#submeter-uma-busca}

1. Open **Detect → Federated search**.
2. Check the integrations you want to query (e.g., Wazuh + CrowdStrike).
3. In the **Dialect** selector, choose one (the system suggests one based on the selected integrations).
4. Set the window:
   - **From** — start date/time (ISO 8601)
   - **To** — end date/time
5. In the edit box, type the statement in the chosen dialect.
6. Optionally, check **Allow partial results** if you don't want to wait for all of them to return.
7. Click **Run**.
8. The screen shows the `job_id` and switches to tracking mode.

### Track progress {#acompanhar-o-progresso}

While the job runs:

- **Overall status** (at the top): `submitted` (queued) → `running` (in progress) → `finished` or `partial`.
- **Per integration**: each row shows:
  - Integration name
  - State (`submitted`, `running`, `finished`, `partial`, `error`)
  - Count of results found
  - Error (if any)

If you selected **Allow partial results**, the system returns as soon as there is data, even if some sources are still processing.

### Review results {#revisar-resultados}

When ready, click the result to expand it and see:

- **Total results** — the sum across all integrations.
- **Detail per source** — how many each integration returned, with the count and specific errors.
- **Raw data** — the events/records found (format depends on the dialect).

## Examples by dialect {#exemplos-por-dialeto}

### OpenSearch DSL (Wazuh) {#opensearch-dsl-wazuh}

Searches for events with the field `action: login` and high severity, last 24 hours:

```json
{
  "query": {
    "bool": {
      "must": [
        { "term": { "action": "login" } },
        { "range": { "timestamp": { "gte": "now-24h" } } }
      ]
    }
  }
}
```

### FQL (CrowdStrike) {#fql-crowdstrike}

Searches for detections with a file name containing "ransomware":

```
event_type:detection AND filename:*ransomware*
```

### KQL (Microsoft Defender) {#kql-microsoft-defender}

Searches for failed logins from a specific IP:

```
DeviceLogonEvents | where ActionType == "LogonFailed" | where RemoteIP == "1.2.3.4"
```

### XDR Data Lake (Sophos) {#xdr-data-lake-sophos}

Searches for process events on a specific host (asynchronous, up to 30 days):

```json
{
  "dataSource": "process",
  "host": "hostname-here",
  "limit": 100
}
```

### JSON filters (Lake/S3) {#filtros-json-lakes3}

Structured search without SQL — useful for S3 or a consolidated data lake:

```json
{
  "filters": [
    { "field": "severity", "op": "gte", "value": 4 },
    { "field": "event_type", "op": "eq", "value": "detection" }
  ],
  "limit": 1000
}
```

## Partial results {#resultados-parciais}

If an integration is slow or one of them has an error:

- **Allow partial results = ON**: the job finishes as soon as there is data, and you see how many came from each one and which one failed.
- **Allow partial results = OFF**: the job waits for all of them. If one fails, the result comes out as `failed` with a specific error message.

Choose the option based on your urgency — quick triage prefers partial; a full investigation prefers waiting for everything.

## Limits and quotas {#limites-e-quotas}

- **Per minute:** there is a limit of queries per organization (checked at submission; excess returns 429).
- **Duration:** jobs are canceled if they exceed the time limit (usually 5 min for Wazuh/CrowdStrike, 30 min for Sophos XDR).
- **Results:** each integration has its own limit (e.g., Wazuh returns up to 10 thousand records per query).

If you get a quota or timeout error, review the statement (make it more specific) or split it into two searches.

## Who can do what {#quem-pode-fazer-o-quê}

| Action | Permission | Profile |
|------|-----------|--------|
| Send a live query | `query.run` | Operator+ |
| Save a query as a correlation rule | `query.save` | Engineer+ |
| View results | — | Anyone in the organization |

## Practical cases {#casos-de-prático}

| Scenario | How to do it |
|---------|-----------|
| **IOC across multiple platforms** | Select Wazuh + CrowdStrike, use each one's dialect, and search by hash/IP/domain |
| **Investigate lateral movement** | Search authentication and process events in Defender, network events in Wazuh, endpoint data in CrowdStrike |
| **Audit access to a critical resource** | Search by file name (S3) + access events (Wazuh) + account activity (Defender) |
| **Confirm a campaign** | Search for the same indicator in Sophos (XDR) + CrowdStrike (FQL) — if it appears in both, it is a real attacker, not a false positive |

## Next steps {#próximos-passos}

- **Want to save this search for reuse?** Save it as a **Correlation Rule** in **Detect → Correlation** (requires `query.save`).
- **Need to review detection alerts?** Go to **Detect → Detections**.
- **Want to search data already delivered (not live)?** Search directly in the destination that received it. See [where to search events](./search.md).
- **Older data?** Query the destination directly (e.g., Kibana for Elastic, Splunk for Splunk).
