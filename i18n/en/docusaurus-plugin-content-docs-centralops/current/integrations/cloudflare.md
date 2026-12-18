---
sidebar_position: 14
title: Cloudflare (WAF and security)
description: Collect security events from Cloudflare zones (WAF, firewall, rate limiting, bots) through the GraphQL Analytics API, with the real client IP, rule and geo.
---

# Cloudflare (WAF and security)

Connect your Cloudflare zones to CentralOps to collect **security events**: every request that a Cloudflare security product blocked, challenged, logged or let through by a rule, with the action applied, the rule that acted, the **real client IP**, the country and ASN, and a slice of the request.

When your site is behind Cloudflare, the WAF, proxy or firewall that sits after it only sees Cloudflare IPs. It is on Cloudflare that the attacker's true IP appears, and that is what this integration brings into the pipeline.

The source is the **GraphQL Analytics API** (dataset `firewallEventsAdaptive`, the same one that feeds the dashboard's *Security Events* screen). It requires no infrastructure: just a read-only API token.

## When to use {#quando-usar}

- **See who is really attacking.** The client IP behind Cloudflare, with country, ASN and *user agent*, to block or investigate.
- **Correlate the edge with everything else.** The same IP in logins (Entra ID, Okta, Workspace), on the internal firewall or in the EDR.
- **Measure what the rules do.** Which rules block, which only log (`log`) and which challenges clients solve.
- **Audit exceptions.** `skip`, `allow` and `bypass` events show when a rule let traffic through.

## How it works {#como-funciona}

```
Zonas Cloudflare ──► GraphQL Analytics API ──(Bearer token, polling 1 min)──► stream security_events
                     POST /client/v4/graphql      uma consulta por zona e página
```

- Every minute, for **each zone**, CentralOps first reads the limits that Cloudflare declares for that zone (the `settings` node: available fields, page size, maximum window width and retention) and only then queries events within those limits. No limit is hard-coded.
- The first collection reads the **last hour**. From then on, reading continues from where it stopped, **zone by zone**: the cursor stores each zone's instant.
- The window ends 60 seconds before now (Cloudflare's ingestion latency).
- Full page: CentralOps continues from the instant of the last event in the same cycle, up to 10 pages per cycle. If a backlog remains, the cursor is saved and **Pipeline health** marks the stream as in *backlog*.

## What to collect: security analytics {#o-que-coletar-análise-de-segurança}

| Event field | What it is for |
|---|---|
| `action` | What Cloudflare did: `block`, `managed_challenge`, `challenge`, `jschallenge`, `log`, `skip`, `allow`, `bypass`, challenge results (`*_solved`, `*_failed`, `*_bypassed`, `*_skipped`), `connection_close`. |
| `source` / `ruleId` / `description` | Product that acted (`firewallcustom`, `firewallmanaged`, `ratelimit`, `bic`, `l7ddos`…), rule ID and name. |
| `rayName` | Request ID (Ray ID). One request can generate **several** events, one per product or rule. |
| `clientIP` / `clientIPClass` | Real client IP and the reputation classification. |
| `clientAsn` / `clientASNDescription` / `clientCountryName` | ASN, carrier name and client country. |
| `clientRequestHTTPHost`, `…MethodName`, `…Protocol`, `clientRequestScheme`, `clientRequestPath`, `clientRequestQuery` | The request. |
| `userAgent` / `clientRefererHost` | *User agent* and *referer* host. |
| `edgeResponseStatus` / `originResponseStatus` | Status returned to the client and the origin's status. |
| `kind`, `matchIndex`, `rulesetId`, `edgeColoName`, `sampleInterval`, `ref` | Additional context (goes to `unmapped`). |

CentralOps only requests the fields the zone exposes (`availableFields`) and that fit within the per-query field limit (`maxNumberOfFields`, typically 30). Five fields are required: `datetime`, `rayName`, `action`, `source` and `clientIP`. If the zone does not expose any of them, the connection test fails and collection skips the zone.

## Integration security {#segurança-da-integração}

- **Locked host.** Only `api.cloudflare.com`, over HTTPS. Redirects are never followed.
- **Token only in the header.** The token goes in `Authorization: Bearer`, never in the URL, and never appears in an error message, log or connection test result. It is stored in the secret field, encrypted like the other CentralOps secrets.
- **Read-only.** CentralOps uses the analytics read permission. No mutation is sent.
- **Validated Zone IDs.** Only the 32 hexadecimal characters are accepted and they enter the query as a variable, never in its text.

## Prerequisites {#pré-requisitos}

- Zones on Cloudflare on any plan (Free, Pro, Business or Enterprise): the security events dataset is available on all of them, with retention of at least 31 days. On the Free plan the dashboard shows only samples; confirm with the connection test.
- Permission to create API tokens (or an administrator who creates one for you).
- HTTPS (443) egress from CentralOps to `api.cloudflare.com`.

## Step 1: Create the API token {#passo-1-criar-o-api-token}

1. In the Cloudflare dashboard, open **My Profile → API Tokens** (or **Manage account → Account API tokens**, for an account token) and select **Create Token → Create Custom Token**.
2. Give it a name, for example `centralops-security-events`.
3. Under **Permissions**, add:
   - **Zone → Analytics → Read**: required, it is what allows querying the dataset.
   - **Zone → Zone → Read**: only if you will **not** provide the Zone IDs and want CentralOps to discover the zones on its own.
4. Under **Zone Resources**, choose **Include → Specific zone** (one line per zone) or **All zones**.
5. Optional: restrict by source IP (CentralOps's egress IP) and set an expiration date. Remember to replace the token before it expires.
6. Select **Continue to summary → Create Token** and copy the token. It is shown only once.

:::note[Analytics permission]
The official GraphQL Analytics token guide uses **Account → Account Analytics → Read** as an example. To query a **zone**'s dataset, the zone permission above is the one CentralOps expects; if the connection test reports `no permission`, also check that the token was not restricted to zones different from the ones provided.
:::

## Step 2: Note the Zone IDs (optional) {#passo-2-anotar-os-zone-ids-opcional}

The **Zone ID** is on the zone's *Overview* page, in the right-hand column (**API → Zone ID**): it is 32 hexadecimal characters. You can provide up to **50** zones, separated by commas.

If you leave the field blank, CentralOps collects **all active zones the token can see**, discovered on every cycle (requires **Zone → Zone → Read**). New zones start being collected on their own; without fixed Zone IDs, however, it is easier to exceed the query quota (see the limits below).

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Cloudflare (WAF and security)** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Cloudflare API token | The token from Step 1. |
   | Zone IDs (optional) | One or more Zone IDs from Step 2, separated by commas. Empty = all of the token's zones. |

3. Click **test connection**. The test checks the token, resolves the zones (provided or discovered) and reads the dataset limits in **each** zone. It passes only if **all** are usable. See the messages in the [Troubleshooting](#solução-de-problemas) section.
4. Save. The `security_events` stream runs every minute.

## What is collected {#o-que-é-coletado}

Each event arrives normalized in OCSF 1.8 as **HTTP Activity** (class 4002), with Cloudflare's original row (plus the zone's `zoneTag`) preserved in `raw`.

| OCSF | Source |
|---|---|
| `activity_id` | HTTP method: GET → Get, POST → Post, PUT → Put, DELETE → Delete, HEAD, OPTIONS, TRACE, PATCH, CONNECT; others → Other. |
| `disposition_id` / `action_id` / `severity_id` / `is_alert` | By action, see the table below. |
| `src_endpoint` | `ip` = `clientIP` (the real IP); `location.country` = country; `autonomous_system` = number (`clientAsn`) and name. |
| `dst_endpoint.hostname` | Requested host. |
| `http_request` | `http_method`, `version` (protocol), `user_agent`, `referrer` (*referer* host), `uid` (= Ray ID) and `url` (`hostname`, `path`, `query_string`, `scheme`). |
| `http_response.code` | `edgeResponseStatus`: the status returned to the client. |
| `firewall_rule` | `uid` = `ruleId`, `name` = `description`, `type` = `source`. |
| `time` | `datetime` (ISO-8601 UTC, in seconds). |
| `metadata.uid` | Ray ID. `event_code` = original action. |
| `unmapped.cloudflare_*` | `zone_id`, `kind`, `match_index`, `ruleset_id`, `client_ip_class`, `edge_colo`, `origin_response_status`, `sample_interval`, `ref`, only when they exist. |

How each action becomes OCSF:

| Cloudflare action | `disposition` | `action` | Severity | Alert |
|---|---|---|---|---|
| `block`, `connection_close`, `force_connection_close`, `*_failed` | Blocked | Denied | Low | yes |
| `challenge`, `jschallenge`, `managed_challenge` (challenge issued) | Challenge | Other | Low | yes |
| `*_solved`, `*_bypassed`, `*_skipped` (client passed or was exempted from the challenge) | Allowed | Allowed | Informational | no |
| `log` | Logged | Allowed | Medium | yes |
| `allow`, `skip`, `bypass` | Allowed | Allowed | Informational | no |
| any other | Other | Other | Informational | no |

- **A challenge issued** is neither allowed nor denied yet: that is why `action` stays *Other*, the same convention used for AWS WAF.
- **`log`** lets the request reach the origin: Medium severity, like Akamai's `alert`/`monitor`.

Deduplication uses zone + Ray ID + `datetime` + `source` + `ruleId` + action + `matchIndex`: the same request that triggers two rules generates two distinct events.

## Operation and health {#operação-e-saúde}

- **Retention.** The dataset keeps at least 31 days, but the real value comes from each zone's `notOlderThan`. If CentralOps stays down beyond that, the worker log says **how much event time was lost**; reading resumes from the allowed limit (with a 5-minute margin).
- **Window.** Each query covers at most the zone's `maxDuration`. A backlog larger than that is read in consecutive windows, within the limit of 10 pages per cycle.
- **Sampling.** `firewallEventsAdaptive` uses adaptive sampling: during attack peaks Cloudflare returns a sample and reports the rate in `sampleInterval` (1 = no sampling). Those who need the complete record and are on Enterprise should use Logpush.
- **More than one page in the same second.** The API only sorts by `datetime` (in seconds) and limits the page (`maxPageSize`, typically 10,000). If more events than one page fall in the **same second**, the excess is unreachable: the log records a **partial loss** and reading advances 1 second. It does not become an infinite loop.
- **Zone with the dataset turned off.** A zone whose plan does not expose the dataset is **skipped** with a WARNING, without bringing down the others. If **no** zone is usable, the cycle fails, so the integration's health does not stay green while collecting nothing.
- **Lag indicator.** The lag shown is that of the most delayed zone.
- **Backfill.** Works within retention, in slices of `maxDuration`; a slice that fills the page is split in half, down to 1 second. Backfill does not touch the normal collection's position.

## Cloudflare API limits {#limites-da-api-da-cloudflare}

| Limit | Value | Source |
|---|---|---|
| GraphQL queries | 300 per user every 5 minutes (steady state, 1 per second) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Zones per query | Up to 10 (CentralOps queries one at a time) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Dataset retention | At least 31 days on all plans (`notOlderThan` gives the zone's value) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Window per query | The zone's `maxDuration` (up to 30 days on Free, Pro and Business plans and 31 on Enterprise) | [Security Events](https://developers.cloudflare.com/waf/analytics/security-events/#limits) |
| Fields and rows per query | `maxNumberOfFields` (typically 30) and `maxPageSize` (typically 10,000) | [Settings node](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/) |
| General API (REST) | 1,200 calls every 5 minutes per token | [API limits](https://developers.cloudflare.com/fundamentals/api/reference/limits/) |

**The 300-query quota.** Each zone spends one `settings` query and at least one events query per cycle (2 per minute, that is 10 every 5 minutes). That fits about **30 zones** per token before the quota gets tight. Above that, Cloudflare responds `rate limiter budget depleted`; CentralOps honors `Retry-After` and tries again, but collection lags. Use more than one token (one per group of zones) or the [per-account quota](https://developers.cloudflare.com/analytics/graphql-api/account-based-rate-limiting/).

## Cost and licensing {#custo-e-licenciamento}

- Cloudflare does not charge separately for using the GraphQL Analytics API; the security events dataset is available on all plans. The **products** that generate the events (managed WAF, rate limiting, Bot Management) follow your plan: confirm with Cloudflare what your contract includes.
- On the CentralOps side, the volume is that of security events, not of traffic: only requests triggered by a rule become events.

## Troubleshooting {#solução-de-problemas}

Connection test messages, per zone:

**`token ... — gere um token ativo`**: the token was deactivated, expired or was revoked. Create another one in Step 1.

**`token não verificável em /user/tokens/verify (token de conta?)`**: a warning, not an error. Account tokens do not go through this verification; each zone's test, next, is the real proof.

**`token inválido, expirado ou revogado`**: Cloudflare responded 401. Check that the value was pasted in full, without spaces.

**`sem permissão — o token precisa da permissão Zone > Analytics > Read ...`**: the token does not have the analytics read permission on that zone, or the zone is not in the token's *Zone Resources*. Edit the token in Cloudflare.

**`Falha ao descobrir as zonas: sem permissão — a descoberta automática de zonas exige Zone > Zone > Read`**: the Zone IDs field is empty and the token does not have **Zone → Zone → Read**. Add the permission or provide the Zone IDs.

**`o token não enxerga nenhuma zona ativa`**: the token has no zone in *Zone Resources*, or the zones are still pending.

**`o token não tem acesso a esta zona (ou o ID não existe)`**: wrong Zone ID or outside the token's resources.

**`dataset firewallEventsAdaptive desativado para esta zona (o plano não o expõe)`**: Cloudflare does not expose the dataset for this zone. Collection skips the zone with a WARNING.

**`campos obrigatórios indisponíveis na zona: ...`**: the zone does not expose one of `datetime`, `rayName`, `action`, `source`, `clientIP`. Without them there is no usable event.

**`ID de zona inválido (use os 32 caracteres hexadecimais do Zone ID)`**: the pasted value is not a Zone ID (do not use the zone name or the Account ID).

**`limite de consultas da Cloudflare atingido`**: the quota of 300 queries per 5 minutes ran out. Wait for the time indicated.

Messages in the worker log:

**`zona ... pulada — ...`**: the reason is in the message (dataset off, fields, access). The other zones continue.

**`o cursor (...) passou da retenção da API ... de eventos não podem mais ser lidos`**: CentralOps was down for longer than the zone's retention. What went past it no longer exists in the API.

**`mais de N eventos em <segundo> ... perda parcial`**: more events than one page in the same second (a volumetric attack). Events above that second's limit are not reachable through the API.

**`nenhuma zona utilizável`**: all zones were skipped; the integration stays in error until one of them works again.

## Known limitations {#limitações-conhecidas}

- Only **security events** (`firewallEventsAdaptive`). Full request logs (HTTP Requests via Logpush) and aggregated traffic analytics are not collected.
- Data can be **sampled** during volume peaks (see `sampleInterval`).
- Cloudflare's ingestion latency makes CentralOps read with a ~1 minute delay.
- `firewall_rule` carries one rule per event: a request that triggers several rules generates **several events** (one per rule), linked by the same `metadata.uid` (Ray ID).
- Up to **50 zones** per integration.
