---
sidebar_position: 13
title: Akamai App & API Protector (WAF)
description: "Collect Akamai WAF security events through the SIEM Integration API: triggered rules, action applied, attacker IP and geo, and the HTTP request."
---

# Akamai App & API Protector (WAF)

Connect the Akamai WAF to CentralOps to collect the **security events** from your security configurations: every request that triggered a rule at the Akamai edge, with what was done with it (blocked, alert only, monitored), which rules fired, where it came from and what it asked for.

The source is Akamai's **SIEM Integration API**, the same one used by the official Splunk and CEF connectors. It requires no infrastructure: just turn on SIEM collection in the security configurations and create an API client.

## When to use {#quando-usar}

- **See the attacks against your sites and APIs.** SQL injection, XSS, *command injection*, *path traversal*, *scanners*, with the exact rule that fired and the part of the request that matched.
- **Tell what was stopped from what got through.** A rule in `alert` mode lets the request reach the origin: those events deserve more attention than `deny` ones.
- **Correlate the edge with everything else.** The attack's source IP at the WAF with the same IP in logins (Entra ID, Okta, Workspace), on the firewall or in the EDR.
- **Track bots and account abuse.** With Bot Manager or Account Protector licensed, the event carries the bot score and the user's risk.

## How it works {#como-funciona}

```
Configurações de segurança ──► SIEM Integration API ──(EdgeGrid, polling 1 min)──► stream siem
(Data collection for SIEM)     /siem/v1/configs/{id;id}
```

- CentralOps requests the events of **all** the configurations provided in a single call (`/siem/v1/configs/111;222`).
- The first collection reads the **last hour** by time. From then on, reading is always by **offset**: at the end of each response, Akamai returns the exact position to continue from. It is the mode that does not lose events — time mode silently truncates when the volume exceeds the limit and can skip Akamai's 5 seconds of latency.
- While the response comes back full (Akamai signals it hit the limit), CentralOps keeps reading in the same cycle, up to 10 pages of 5,000 events.

:::info[Why the credential is signed inside CentralOps itself]
Akamai does not use a *bearer* token: each request is signed with HMAC-SHA256 (the **EdgeGrid** protocol). CentralOps implements the signing following Akamai's official SDK, with no extra library, and only signs requests to hosts under `akamaiapis.net`.
:::

## What to collect: security analytics {#o-que-coletar-análise-de-segurança}

| Event field | What it is for |
|---|---|
| `attackData.appliedAction` | What Akamai did: `deny` (and `deny_custom_*`), `alert`, `monitor`, `tarpit`, bot actions. |
| `attackData.rules` / `ruleMessages` / `ruleTags` | The rules that fired (ID, message, attack group such as `WEB_ATTACK/XSS`). |
| `attackData.ruleData` / `ruleSelectors` | The part of the request that matched and where it was (e.g., `ARGS:q`). |
| `attackData.clientIP` | Client IP. Since Apr 30, 2026 it is what defines geo (`X-Forwarded-For` is no longer used). |
| `geo` | The client's continent, country, city, region and ASN. |
| `httpMessage` | Method, host, path, query, status, bytes, TLS and the request and response headers. |
| `botData` | Bot score and response segment (Bot Manager). |
| `userRiskData` | The user's risk and confidence at login (Account Protector, only on a protected endpoint). |
| `clientData` | Mobile SDK data (Bot Manager Premier). |

The rule fields arrive from Akamai **encoded** (URL-encoded and base64, one item per rule separated by `;`). CentralOps decodes them at collection and adds `attackData.decoded_rules` — a list with each rule's `id`, `version`, `message`, `tag`, `data`, `selector` and `action`. The original fields remain in `raw`.

## Integration security {#segurança-da-integração}

- **Locked host.** The credential's host is only accepted under `akamaiapis.net`, over HTTPS, with no port or path. Redirects are never followed: the request's signature is valid for the customer's credential.
- **Credential in a single secret field.** The four EdgeGrid parts stay together in the secret field, encrypted like the other CentralOps secrets, and can be replaced by editing the integration.
- **Error without echo.** When Akamai refuses a request, CentralOps records only the error's `title` (`application/problem+json`), never the whole body or the authorization header.
- **Truly read-only.** Akamai requires the **SIEM API** service at **READ-WRITE** level to read events, but the API has no write operation: CentralOps only does `GET`.

## Prerequisites {#pré-requisitos}

- An Akamai security product with SIEM integration: **App & API Protector**, **Kona Site Defender** (or the other products listed in the SIEM Integration documentation).
- Access to the **Akamai Control Center** with permission to edit the security configuration and create API clients.
- HTTPS (443) egress from CentralOps to `*.akamaiapis.net`. If there is a proxy, it must not alter the `Host` and `Authorization` headers.

## Step 1: Turn on SIEM collection in the security configuration {#passo-1-ligar-a-coleta-para-siem-na-configuração-de-segurança}

For **each** security configuration you want to collect:

1. In the Control Center, open **Security Configurations** and the configuration.
2. Under **Advanced Settings**, enable **Data collection for SIEM Integrations**. Choose the policies (or all) and, if you want, include Bot Manager and Account Protector events.
3. **Activate the version in production.** Until the version with collection turned on is active in production, the API returns no events.
4. Note the **configuration ID** (the number that appears in the Control Center).

## Step 2: Create the API client {#passo-2-criar-o-api-client}

1. Under **Identity & Access Management → API clients**, create an API client. Akamai recommends a **service account** whose only role is **Manage SIEM**.
2. Give the client the **SIEM API** service with **READ-WRITE** access (the level Akamai requires to read events).
3. Generate the credential and download the **.edgerc** file. It has four lines: `host`, `client_token`, `client_secret` and `access_token`.

## Step 3: Create the integration in CentralOps {#passo-3-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add an **Akamai App & API Protector (WAF)** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Security configuration IDs | One or more IDs from Step 1, separated by commas (e.g., `14227, 14228`). |
   | EdgeGrid credential (.edgerc) | The contents of the `.edgerc` section from Step 2 (the `[default]` header is optional). It also accepts a JSON with the keys `host`, `client_token`, `client_secret` and `access_token`. |

3. Click **test connection**. The test makes a minimal read (last minute, 1 event) on **each** configuration and shows the state of each:
   - `config 14227: ok`: valid credential and SIEM collection accessible.
   - `sem permissão (...)` (no permission): the SIEM API service at READ-WRITE is missing on the API client, or the configuration does not have *Data collection for SIEM Integrations* turned on and activated.
   - `configuração não encontrada` (configuration not found): wrong ID, or the configuration is not visible to that API client.
   - `credencial recusada` (credential rejected): wrong `client_token`, `access_token` or `client_secret`, or the machine's clock is off (the signature accepts a 30 s difference).
   - `host da credencial inválido` (invalid credential host): the `.edgerc`'s `host` is not an Akamai host.

   The test only passes if **all** configurations respond: collection requests all of them in a single call, and one configuration without access brings down the whole call.

4. Save. The `siem` stream runs every minute (the interval Akamai recommends).

## What is collected {#o-que-é-coletado}

Each event arrives normalized in OCSF 1.8 as **HTTP Activity** (class 4002), with Akamai's original event preserved in `raw`.

| OCSF | Source |
|---|---|
| `activity_id` | HTTP method: GET → Get, POST → Post, PUT → Put, DELETE → Delete, HEAD, OPTIONS, TRACE, PATCH, CONNECT; others → Other. |
| `disposition_id` / `action_id` | `deny`, `deny_custom_*`, `tarpit`, `abort` → **Blocked** / Denied; `alert` → **Alert** / Allowed; `monitor` → **Logged** / Allowed; other actions (e.g., bot) → Other. |
| `severity_id` | Blocked → Low (the attack stopped at the edge); `alert`/`monitor` → **Medium** (the request reached the origin). |
| `is_alert` | Always `true`: every SIEM API event is a triggered rule. |
| `firewall_rule` | First rule triggered: `uid` (ID), `name` (message), `version`, `category` (tag), `match_location` (selector). `match_details` = IDs of **all** the rules. |
| `src_endpoint` | `ip` = `clientIP`; `location` = country, city, continent and region; `autonomous_system.number` = ASN. |
| `http_request` | `http_method`, `version` (protocol), `user_agent` (from the request header), `uid` (= `requestId`) and `url` (`hostname`, `path`, `query_string`, `port`). |
| `http_response.code` | Status returned to the client. |
| `policy.uid` | Security policy that evaluated the request. |
| `time` | `httpMessage.start`. |
| `metadata.uid` | `requestId`. `unmapped.akamai_config_id` = security configuration. |
| `ja4_fingerprint_list` | `identity.ja4` (the client's TLS fingerprint) — the pivot for finding the same bot behind different IPs. |
| `actor.user` / `risk_score` | Account Protector: `name` = `userRiskData.username`, `uid` = `originUserId`; `risk_score` = `userRiskData.score`. |
| `unmapped.akamai_rules` | **All** triggered rules, decoded (`id`, `message`, `tag`, `action`) — the anomaly rule that decides the `deny` is usually the last. |
| `unmapped.akamai_bot_score` / `akamai_client_reputation` | `botData.botScore` (Bot Manager) and `attackData.clientReputation`. |

Fields from an unlicensed product (Account Protector, Bot Manager) do not appear in the normalized event — they do not become an empty object.

Deduplication uses configuration + policy + `requestId` + start + the set of rules: the same request evaluated by two configurations generates two distinct events.

## Operation and health {#operação-e-saúde}

- **12-hour retention at Akamai.** Akamai keeps events for 12 hours. If CentralOps stays down for longer than that, what went past can no longer be read.
- **Expired offset.** If Akamai refuses the saved offset (HTTP 416), CentralOps goes back to reading by time from the last event already collected, within the 12 hours, and the worker log says where it resumed. If the last event is older than the retention, the log records **how much event time was lost**. The switch happens once per cycle; it does not become a loop.
- **Truncated response.** Akamai's edge ends the response after 2 minutes. Without the final context line, CentralOps discards the entire page and repeats the same read with half the limit (up to three times), as Akamai instructs. Nothing from the truncated page is delivered half-done.
- **Per-cycle cap.** Up to 10 pages of 5,000 events per cycle. At the cap, the next page's offset is saved, the next cycle continues from there and **Pipeline health** marks the stream as in *backlog*.
- **Lag indicator.** The lag shown is that of the newest event already read (Akamai's offset is opaque). On a site without attacks, it grows with no real lag.
- **Backfill.** Works within the 12-hour retention, in 15-minute slices; a slice that hits the limit is split in half down to 1 minute. Backfill does not touch the normal collection's position.

## Akamai API limits {#limites-da-api-da-akamai}

| Limit | Value | Source |
|---|---|---|
| Retention | 12 hours | [SIEM for Splunk and CEF](https://techdocs.akamai.com/siem-integration/docs/akamai-siem-integration-for-splunk-and-cef-syslog) |
| Latency | 5 seconds (`to` cannot exceed now − 5 s) | [Parameter combinations](https://techdocs.akamai.com/siem-integration/reference/query-parameter-combinations) |
| Rate | No limit imposed today; Akamai asks for at most 1 call per second and recommends 60 s between collections | [Rate limits](https://techdocs.akamai.com/siem-integration/reference/rate-limits) |
| Page size | `limit` default 10,000, maximum 600,000 (approximate) | [Get security events](https://techdocs.akamai.com/siem-integration/reference/get-config) |
| Response time | The edge cuts the response after 2 minutes | [Get started](https://techdocs.akamai.com/siem-integration/reference/api-get-started) |
| Expired offset | HTTP 416 | [Get security events](https://techdocs.akamai.com/siem-integration/reference/get-config) |

## Cost and licensing {#custo-e-licenciamento}

- Akamai **does not publish pricing** for the SIEM Integration API and its documentation does not mention separate charges for using the API. SIEM integration is a feature of the security products (App & API Protector, Kona Site Defender and the like); confirm in your contract with Akamai's accounts team.
- `botData`, `clientData` and `userRiskData` only appear with **Bot Manager** (Premier, for `clientData`) and **Account Protector** licensed.
- On the CentralOps side, the volume is that of security events, not of traffic: only requests that triggered a rule become events.

## Troubleshooting {#solução-de-problemas}

**The test passes, but nothing arrives.** Check that the configuration version with *Data collection for SIEM Integrations* is **active in production** (Step 1). With no attack or rule triggered in the period, the API returns zero events — that is normal on a low-traffic site.

**`sem permissão` on one configuration.** The API client does not have the SIEM API service at READ-WRITE, or the configuration belongs to another contract/group the client cannot see.

**`credencial recusada` after it had worked.** The API client's credential was rotated or expired in the Control Center. Generate a new one and paste the new `.edgerc` into the **EdgeGrid credential** field. If the error mentions time, adjust the NTP of the CentralOps machine.

**Worker log: `offset expirado ... não podem mais ser lidos`.** CentralOps was down for more than 12 hours. Events prior to Akamai's retention no longer exist in the API.

**Worker log: `resposta incompleta — repetindo com limit=...`.** The response was cut by the edge (high volume or slow network). If it always happens, there are many events per minute: check the volume in **Pipeline health**.

## Known limitations {#limitações-conhecidas}

- Only the SIEM Integration API (security events). Full traffic logs (DataStream 2) are not collected.
- The WAF only records requests that triggered a rule: legitimate traffic does not appear.
- `firewall_rule` carries the **first** rule triggered (OCSF has a single object); the full list, with each one's message and action, goes in `unmapped.akamai_rules`.
- The connection test and collection require **all** the configurations provided to be accessible.
