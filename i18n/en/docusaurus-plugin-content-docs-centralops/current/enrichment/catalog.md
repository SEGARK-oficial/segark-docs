---
sidebar_position: 3
title: Source catalog
description: "CentralOps's nine enrichment sources, such as customer tables, GeoIP, OpenCTI, VirusTotal, and GreyNoise: what each one returns and what it requires."
---

# Source catalog

This page describes the nine enrichment sources available today. The list is **not fixed in the console code**; the screen in **Enrich → Enrichment → Catalog** always reflects exactly what your installation has registered, so use `GET /api/collectors/enrichment/enrichers` (or the screen itself) as the source of truth if this text becomes outdated.

## Customer table (exact key), `table_exact` {#tabela-do-cliente-chave-exata-table_exact}

| | |
|---|---|
| Mode | per event |
| Egress | none |
| Key types | `ip`, `domain`, `url`, `file_hash`, `cve`, `mac`, `user`, `container_id` |
| Requires external configuration? | No |

Matches the event's key against **your own table**, by exact equality. It is the generic enricher: since you define the table's fields freely, it serves any context you already have in a spreadsheet or an export from another system: user → department, hostname → owner, hash → internal verdict, CVE → your company's patch priority.

The fields it returns are exactly the ones you put in each row of the table; there is no fixed list.

## Customer table (CIDR, most specific prefix), `table_cidr` {#tabela-do-cliente-cidr-prefixo-mais-específico-table_cidr}

| | |
|---|---|
| Mode | per event |
| Egress | none |
| Key types | `ip` |
| Requires external configuration? | No |

Matches an IP against your table of network ranges (CIDR), always by the **most specific** prefix. If the table has `10.0.0.0/16` and `10.0.5.0/24`, an event with IP `10.0.5.7` gets the `/24` result, not the `/16`. It is the right source for the corporate addressing plan, a network inventory exported from a management tool, or block lists distributed as CIDR.

See the full step by step in [How to enrich an event](./how-to-enrich.md).

## GeoIP / ASN (MaxMind), `geoip` {#geoip--asn-maxmind-geoip}

| | |
|---|---|
| Mode | per event |
| Egress | none |
| Key types | `ip` |
| Requires external configuration? | Yes, a `.mmdb` database mounted on the worker |

Country, city, coordinates, and ASN from a MaxMind database (`GeoLite2-City`, `GeoLite2-Country`, or `GeoLite2-ASN`, free with an account; or the commercial GeoIP2). It makes no network calls: the file is opened by `mmap` and the lookup costs microseconds, which is why it is the right source to feed **in-flight detection** (`_centralops.enrichment.geo.country_iso ne "BR"` is a valid rule).

:::warning[The database does not ship with the product]
MaxMind's license does not allow redistributing the file. Download it with your account, put it in the installation's `compose/geoip` folder (or point `ENRICH_GEOIP_HOST_DIR` to another one) and, in the source, provide **only the file name** (`file: GeoLite2-City.mmdb`) and the `kind` (`city`, `country`, or `asn`). A path with a directory is rejected. For city and ASN on the same event, create two sources, one per database.
:::

| Field | Description |
|---|---|
| `country_iso` / `country_name` / `continent_code` | Country (city, country) |
| `city` / `subdivision` / `subdivision_iso` | City and state (city) |
| `latitude` / `longitude` / `accuracy_radius_km` | Approximate coordinates (city) |
| `timezone` | IANA time zone (city) |
| `asn` / `asn_org` | Autonomous System and its organization (asn) |

## TAXII 2.1, `taxii` {#taxii-21-taxii}

:::tip[One connector, any threat intel platform]
TAXII 2.1 is an OASIS standard, and MISP, OpenCTI, Anomali, ThreatConnect, and EclecticIQ all speak it. If your platform exposes a TAXII collection, this enricher consumes it without needing a specific connector. STIX/TAXII 2.1 support is a standard TIP evaluation criterion in the market.
:::

| | |
|---|---|
| Mode | per event |
| Egress | internal (we fetch the list; nothing from your environment leaves) |
| Key types | `ip`, `domain`, `url`, `file_hash`, `mac` |
| Requires external configuration? | Yes, server URL, collection id, and credential |

Periodically downloads a TAXII collection and materializes it as a local table. Because it runs **per event**, it feeds the in-pipeline detection rules.

When to use this instead of the OpenCTI connector: whenever the platform is not OpenCTI, or when you want to avoid coupling to its internal API. The OpenCTI connector speaks GraphQL, which is their API and changed schema between 5.x and 6.x. In return, it brings its own fields (OpenCTI score, resolved TLP markings) that TAXII delivers less completely, because the dependencies inside the bundle do not always come resolved.

**Fields it returns:**

| Field | Description |
|---|---|
| `kind` | Normalized key type |
| `stix_id` | STIX Indicator id |
| `indicator_name` | Indicator name |
| `confidence` | Confidence 0 to 100 |
| `valid_from` / `valid_until` | Validity window |
| `kill_chain_phases` | Phases, e.g.: `command-and-control` |
| `labels` | STIX labels, e.g.: `malicious-activity` |
| `has_markings` | There is a marking (TLP) to respect |
| `created` / `modified` | STIX object dates |
| `source` | Always `"taxii"` |

**Configuration:**

| Field | Required | What it is |
|---|---|---|
| `url` | Yes | Only the base address, e.g.: `https://tip.exemplo` |
| `api_root` | No (default `/taxii2/`) | The api-root path. Varies by platform (`/taxii2/`, `/api/v21/`) |
| `collection` | Yes | Id of the collection to consume |
| `auth_mode` | No (default `bearer`) | `bearer`, `basic`, or `none`. The OASIS standard suggests `basic`; commercial platforms usually use `bearer` |
| `username` | Only for `basic` | The user. The password is the source's credential |
| `min_confidence` | No (default 0) | Indicator confidence floor |
| `page_size` / `max_pages` | No | Pagination and cap per load |

:::note[Why `url` and `api_root` are separate fields]
The project's egress guard rejects a URL with a path, on purpose, and it is the guard that applies the host and CIDR allowlist. Since TAXII's api-root always has a path, joining the two would require loosening the guard precisely on the field that travels with the credential in the `Authorization` header. Kept separate, the base goes through the allowlist and the path is validated separately.
:::

**What is discarded on load**, and why:

- **Revoked** or **expired** indicators. Stale intel is the biggest source of false positives in a feed, and filtering here avoids depending on someone remembering to write the condition in every new rule. Each discard is **counted by reason** (`expired`, `revoked`, `low_confidence`, `unsupported_pattern`) in the load record of the Execution tab and in the `collector_enrich_indicators_skipped_total` metric; and an indicator that expires *after* the load stops matching immediately (`reason="expired_at_lookup"`), without waiting for the next load.
- Indicators **below `min_confidence`**.
- **Compound** STIX patterns (`AND`/`OR`). Matching an event against one would require evaluating the entire expression; evaluating only the first term would give a wrong hit silently.
- Objects that are not an `indicator`. The `match[type]=indicator` filter runs **on the server**, so malware, campaigns, and relationships do not even travel.

## OpenCTI, `opencti` {#opencti-opencti}

:::tip[Configure in Enrichment → Sources before using it in a rule]
This enricher needs to know your instance's address and have a credential. This is a **configured source**: create one in **Enrichment → Sources**, and then the policy rule only cites its name. The credential goes in once, the server encrypts it, and neither the API nor the screen returns it; what you see afterward is just "credential registered".
:::

| | |
|---|---|
| Mode | per event |
| Egress | internal (the instance is yours) |
| Key types | `ip`, `domain`, `url`, `file_hash`, `mac` |
| Requires external configuration? | Yes. Your instance's URL + API token |

Periodically syncs the indicators (observables) from your own OpenCTI instance into a local table, and matches the event's key against it. Because it runs **per event**, the result feeds the in-pipeline detection rules, unlike a remote lookup, which would arrive too late for that. Since the instance is yours, no data from your environment leaves.

**Fields it returns:**

| Field | Description |
|---|---|
| `score` | OpenCTI score (0 to 100) |
| `entity_type` | Observable type (`IPv4-Addr`, `Domain-Name`, `StixFile`, ...) |
| `kind` | Normalized key type (`ip`, `domain`, `url`, `file_hash`, `mac`) |
| `opencti_id` | The observable's internal id in OpenCTI |
| `created_at` / `updated_at` | Creation and last update dates |
| `markings` | TLP/PAP markings |
| `labels` | Labels assigned in OpenCTI |
| `created_by` | Who reported the indicator (the feed or the analyst) |
| `source` | Always `"opencti"`, indicates where the data came from |

**Configuration:**

| Field | Required | What it is |
|---|---|---|
| `url` | Yes | Your instance's base address, e.g.: `https://opencti.interno` |
| `preset` | No (default `ip`) | What to fetch. See the table below |
| `page_size` | No (default 500) | Items per page when syncing |
| `max_pages` | No (default 40) | Page cap per update. Protects against a very large instance draining the entire cycle |
| `min_score` | No (default 0) | Only brings indicators with a score equal to or above this value |

The credential does not appear here: it is a field of the configured source itself, not of the configuration.

### Choose the preset by indicator type {#escolha-o-preset-pelo-tipo-de-indicador}

The preset filters **on the OpenCTI server**. An IP table does not download hashes and URLs only to discard them later, which changes the sync time quite a bit on a large database.

| Preset | Brings |
|---|---|
| `ip` | `IPv4-Addr` and `IPv6-Addr` |
| `domain` | `Domain-Name` and `Hostname` |
| `url` | `Url` |
| `file_hash` | `StixFile` and `Artifact` (SHA-256, MD5, ...) |
| `mac` | `Mac-Addr` |
| `all_observables` | All the types above in a single table |
| `indicators` | STIX indicators instead of observables. See below |

### The `indicators` preset is the game changer {#o-preset-indicators-é-o-que-muda-o-jogo}

An observable answers "this IP is in the database". An indicator answers "this IP is a known, active C2, with confidence 80". The difference shows up in four extra fields:

| Field | Why it matters |
|---|---|
| `valid_until` and `revoked` | An expired or revoked indicator is **discarded on load**, and the discard is counted by reason in the load record. An indicator that expires after the load stops matching immediately (`expired_at_lookup`). Stale intel is the biggest source of false positives in a threat intel feed: without this cut, the alert fires for an IP that was C2 two years ago and today belongs to a CDN |
| `confidence` | Separates what an analyst marked as reliable from what came in through automatic import |
| `detection` | The indicator was marked as actionable for detection |
| `kill_chain_phases` | The phase (`command-and-control`, `delivery`, `exfiltration`). It is what turns a hit into actionable context in the SIEM |

Indicators with a compound STIX pattern (`AND`/`OR`) are skipped on purpose: matching an event against them would require evaluating the entire expression, and a partial evaluation would give a wrong hit silently.

:::caution[Check the query against your OpenCTI version before using in production]
OpenCTI's GraphQL schema changed between versions 5.x and 6.x. If the sync brings nothing, this is the first place to check. The `query` field in the configuration accepts your own query, which is the way out for diverging instances.
:::

## VirusTotal, `virustotal` {#virustotal-virustotal}

:::tip[Configure in Enrichment → Sources before using it in a rule]
Like OpenCTI, this enricher requires a credential. Create a **configured source** in **Enrichment → Sources** with your API key; the rule then cites only its name. The key goes up once and is encrypted by the server; the API never returns it.
:::

| | |
|---|---|
| Mode | **per batch** |
| Egress | **sends to a third party** |
| Key types | `ip`, `domain`, `file_hash` |
| Requires external configuration? | Yes, API key |

Queries an indicator's reputation on VirusTotal's v3 API. Because it runs per batch, the result reaches the event before it is routed, but it does **not** feed the in-pipeline detection rules, which already ran per event before this enrichment happened.

**Fields it returns:**

| Field | Description |
|---|---|
| `malicious` / `suspicious` / `harmless` / `undetected` | How many engines classified the indicator in each category |
| `total_engines` | Total engines that responded |
| `malicious_ratio` | `malicious / total_engines`, from 0.0 to 1.0 |
| `reputation` | VirusTotal community reputation score |
| `last_analysis_date` | Date (epoch) of the last analysis |
| `tags` | Tags assigned by VirusTotal |
| `source` | Always `"virustotal"` |

**Configuration:**

| Field | Required | What it is |
|---|---|---|
| `key_kind` | No (default `ip`) | `ip`, `domain`, or `file_hash`. One enricher instance resolves one type at a time |
| `max_keys_per_batch` | No (default 25) | Cap on indicators queried per batch |

The API key does not appear in the table because it is not configuration: it is the source's **Credential** field, which goes up once and the server encrypts.

:::danger[The public key allows only 4 queries per minute]
Without a restrictive `when` on the rule, a batch of 200 events with distinct indicators consumes a free key's daily quota in seconds. Restrict the rule to query only what it needs, for example only indicators that an earlier rule already marked as unknown.

The `when` gate is evaluated **before** the call, so what it blocks does not leave your infrastructure or spend quota.

Every VirusTotal query sends an indicator from your environment (an IP, a hash) outside. Confirm this is acceptable for the type of data before enabling it.
:::

## AbuseIPDB, `abuseipdb` {#abuseipdb-abuseipdb}

:::tip[Configure in Enrichment → Sources before using it in a rule]
Requires an API key. Create the **configured source** with the key; the rule cites only its name.
:::

| | |
|---|---|
| Mode | **per batch** |
| Egress | **sends to a third party** |
| Key types | `ip` |
| Requires external configuration? | Yes, API key (free plan: 1,000 queries/day) |

IP reputation from community reports: `abuse_confidence_score` (0–100), how many reports and from how many users, the last date, and the network context (ISP, usage type, country, Tor). **Private, loopback, and link-local IPs never leave** for the provider.

**MISS has semantics:** the API responds for any public IP, including one with no reports at all. An IP with no reports, or with a score below `min_confidence_score`, is treated as **not found**, so negative caching works and the rule only matches what matters. For "any report", leave `min_confidence_score` at 0; for "likely abuse", use 75.

| Field | Description |
|---|---|
| `abuse_confidence_score` | Abuse confidence, 0 to 100 |
| `total_reports` / `num_distinct_users` | Reports in the window and distinct users |
| `last_reported_at` | Last report (ISO) |
| `country_code` / `usage_type` / `isp` / `domain` / `hostnames` | Network context |
| `is_tor` / `is_whitelisted` | Tor node; provider allowlist |
| `source` | Always `"abuseipdb"` |

**Configuration:** `max_age_days` (default 90), `min_confidence_score` (default 0), `max_keys_per_batch` (default 25), `requests_per_minute` (60), and `requests_per_day` (1,000, the free plan). With N workers using the same key, divide the quotas by N.

## AlienVault OTX, `otx` {#alienvault-otx-otx}

:::tip[Configure in Enrichment → Sources before using it in a rule]
Requires an API key (free). One instance resolves one key type at a time: create one source per type if you need IP and domain.
:::

| | |
|---|---|
| Mode | **per batch** |
| Egress | **sends to a third party** |
| Key types | `ip`, `domain`, `file_hash`, `url` |
| Requires external configuration? | Yes, API key |

OTX community pulses that cite the indicator: how many, the most recent names, adversary, malware families, tags, and sectors; plus `reputation` and whether OTX considers the indicator **benign** (`whitelisted`, with the sources in `validation`). **MISS = no pulse**; an indicator that appears only on OTX's allowlist is also a MISS, so that a "matched pulse" rule never fires on it.

| Field | Description |
|---|---|
| `pulse_count` / `pulses` | How many pulses and the names (up to `max_pulses`) |
| `tags` / `adversaries` / `malware_families` / `industries` | Union of what the pulses declare |
| `first_seen` / `last_seen` | Oldest pulse and most recent modification |
| `reputation` | OTX reputation |
| `whitelisted` / `validation` | OTX considers it benign; allowlist sources |
| `source` | Always `"otx"` |

**Configuration:** `key_kind` (default `ip`), `max_pulses` (5), `max_keys_per_batch` (25), `requests_per_minute` (60). URLs are escaped in the path; IPv6 is detected by the value.

## GreyNoise, `greynoise` {#greynoise-greynoise}

| | |
|---|---|
| Mode | **per batch** |
| Egress | **sends to a third party** |
| Key types | `ip` |
| Requires external configuration? | Optional on the community plan (without a key, ~50/day; with a free key, ~100/day); required on enterprise |

The **noise reduction** enricher: `noise` = the IP is scanning the entire internet (it is not traffic aimed at you); `riot` = it is a known legitimate service (CDN, public DNS, OS update). Both are a reason not to wake the analyst, which is why GreyNoise is usually the **first** rule of the policy, tagging the event with a tag that the following rules use in `when` to skip the expensive lookup.

`tier: community` uses `/v3/community/<ip>`; `tier: enterprise` uses `/v2/noise/context/<ip>` and also returns actor, behavior tags, exploited CVEs, VPN/bot/spoofable, ASN, country, and organization. **MISS = GreyNoise has never seen the IP**, which is information: aimed traffic, not noise. That is why the negative TTL is short (1 h).

| Field | Description |
|---|---|
| `noise` / `riot` / `classification` | Internet noise; known service; `benign`/`malicious`/`unknown` |
| `name` / `link` | Service (riot) or actor (enterprise); GreyNoise page |
| `first_seen` / `last_seen` | Observations |
| `tags` / `cve` / `vpn` / `bot` / `spoofable` | Behavior (enterprise) |
| `country_code` / `asn` / `organization` | Network (enterprise) |
| `tier` / `source` | Where it came from; always `"greynoise"` |

**Configuration:** `tier` (default `community`), `max_keys_per_batch` (25), `requests_per_minute` (10), `requests_per_day` (100). On enterprise, raise the quotas to your plan.

:::warning[Common to the four remote providers]
The quota is respected **before** the request: what goes over the limit stays without enrichment in this cycle and is asked again in the next, never recorded as "clean". A 429 blocks the batch for the provider's `Retry-After` and opens the source's breaker; a refused credential appears as an authentication error in the activity log, not as "nothing matched". Private IPs never leave your infrastructure.
:::

## Next steps {#próximos-passos}

- **Haven't configured anything yet?** Start with [How to enrich an event](./how-to-enrich.md).
- **Want to understand the concepts first?** See [What enrichment is](./overview.md).
