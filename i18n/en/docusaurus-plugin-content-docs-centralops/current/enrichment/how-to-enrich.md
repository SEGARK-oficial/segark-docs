---
sidebar_position: 2
title: How to enrich an event
description: Create a table, write an enrichment policy and test it with a dry-run before publishing, through the console or the API, tagging the IP's site and criticality.
---

# How to enrich an event

This guide builds, from scratch, a complete enrichment: a table with your company's addressing plan, and a policy that tags each event with the **site** and the **criticality** of the source IP. It is the most direct example because it does not depend on any external integration, only on your own data.

**Who uses it**: enrichment is an administrator feature, scoped per organization.

:::tip[Two ways to do the same flow]
The console screens (**Enrich → Enrichment**) already have a full form to create a table, publish data, write a policy and test before publishing; it is the most direct path for most cases, and the one this guide shows first. For automation, scripts, CI or bulk import, the REST API exposes exactly the same steps; the second half of this guide shows the same example with `curl`.
:::

## Before you start: the master switch {#antes-de-começar-a-chave-mestra}

Enrichment ships turned on, and what turns it on and off is the **Settings → Enrichment** screen. While it is off, everything in this guide works in the console, but nothing happens to real traffic. The **Overview** tab tells you when that is the case.

**Remote** lookups (VirusTotal, AbuseIPDB, GreyNoise, OTX) need one more thing: a Redis instance of their own, set up on the same screen. Without it, local lookups (tables, GeoIP, OpenCTI, TAXII) work and remote ones stay idle.

:::note[Environment variables]
`ENRICHMENT_ENABLED` and `ENRICH_REDIS_URL` apply to the first start. Once the installation exists, the screen is what counts, and changing the variable has no effect.
:::

## Through the console {#pelo-console}

### 1. See what is already available {#1-veja-o-que-já-está-disponível}

Open **Enrich → Enrichment**. The **Catalog** tab lists every enrichment source available on your instance, plugin-driven, so what appears here reflects exactly what the backend has registered. For this example, you will use **Customer table (CIDR)**, the source that matches an IP against your own table, by the **most specific** network prefix.

![Enrichment sources catalog](/img/centralops/console/console-enriquecimento-catalogo.png)

Note the egress badge on each card: sources marked **no egress** never send anything from your environment outward; sources marked **sends to third party** (such as VirusTotal) require opt-in, see the yellow warning at the top of the tab when such a source is in the catalog.

### 2. Create the table {#2-crie-a-tabela}

On the **Tables** tab, click **New table**. Choose the organization, give it a name (`rede-corporativa`), a description, and the match type:

| Match type | How it matches | Use for |
|---|---|---|
| exact key | Exact equality of the key | Lists of users, hosts, hashes, anything compared literally |
| CIDR | The **most specific** network prefix that contains the IP | Addressing plans, network inventory, block lists by subnet |

![New enrichment table form](/img/centralops/console/console-enriquecimento-nova-tabela.png)

The table is born **empty**; creating it only reserves the name and the key format. The data goes in at the next step.

### 3. Publish the table's data {#3-publique-os-dados-da-tabela}

Click the newly created table. Under **Publish new version**, the **Spreadsheet (CSV)** option takes your inventory file or pasted content. Choose the **Key column** and the **Columns that become context**, then check the preview: it says how many rows are new, how many change, how many go away and how many are invalid. Invalid rows come first, and publishing without them requires your confirmation.

If you prefer JSON, use `{key: {field: value}}`, the same shape the API expects:

```json
{
  "10.0.0.0/16": {"site": "matriz",    "criticality": "normal"},
  "10.0.5.0/24":  {"site": "filial-sp", "criticality": "alta"},
  "10.9.0.0/24":  {"site": "dmz",       "criticality": "critica"}
}
```

Each published version is kept in the history, publishing a new one does not delete the previous one, and you can revert to any version with one click. If someone else publishes while you are editing, the console warns you and shows what changed instead of erasing their work.

### 4. Create the policy and write the rule {#4-crie-a-política-e-escreva-a-regra}

On the **Policies** tab, click **New policy** and give it a name (`contexto-de-ativo`). Creating the policy **does not enable it**; it only takes effect after step 6.

Click the newly created policy and, in the rule editor, click **Add rule**. Each rule has the same five fields as the API format, lookup, table, key source, outputs, only as a form instead of JSON:

- **Lookup**: **Customer table (network ranges, CIDR)**
- **Table**: `rede-corporativa`
- **Key source**: `normalized.src_endpoint.ip` (already filled in)
- **Outputs**: the result field `site` writes to `_centralops.enrichment.src.site`; add a second output for `criticality`
- **If not found**: `tag`, instead of doing nothing, marks the event with an "unrecognized" tag, useful for later routing those events to review

The `_centralops.enrichment.` prefix of the "Writes to" field is fixed and not editable. That way enrichment never writes on top of the original event (see [Where the result is written](./overview.md#onde-o-resultado-é-escrito)). If the field carries personal data, add its path to the route's redaction rules (see [Personal data](./overview.md#dados-pessoais)).

Two fields prevent errors that do not raise errors:

- **Result field** becomes a list when the enricher declares what it returns. Naming a field the source does not return does not cause a failure: the rule runs, finds nothing, and nothing is written.
- **Tags** go in as chips, with suggestions from the tags other rules already use. `asset_conhecido` and `asset_known` are different tags to the runtime, and the rule that consumes the wrong tag simply stops matching, with no error anywhere.

### 4.1. Conditions: when the rule runs {#41-condições-quando-a-regra-roda}

Each rule has a **When to apply** field. By default it is "Always". The other options look at two different places:

| Condition | Looks at | Example |
|---|---|---|
| If the field exists / equals / is in the list | The event | only query TI when `normalized.src_endpoint.ip` exists |
| If NOT | Inverts any of the above | skip when the IP is internal |
| If the event already has the tag / does NOT have the tag | Tags that **earlier** rules wrote | only query the paid source when the local CMDB did not find it |

**One condition per rule.** There is no "AND"/"OR" in the format, and that is deliberate: a compound condition is written by chaining rules, one tagging and the next reacting to that tag. The **Add alternative** button builds that pair for you, with the tag already matching on both sides, which is the part that is easy to get wrong by hand.

The common case is the "cheap first, expensive later" cascade:

1. Rule `cmdb` queries the local table and tags `achou_no_cmdb` when it hits.
2. Rule `ti-remota` runs with **If the event does NOT have the tag** `achou_no_cmdb`.

This way the paid query only goes out for what the local table did not resolve.

### 5. Test before publishing {#5-teste-antes-de-publicar}

In the editor, the **Test before publishing** panel runs your policy against one event. Paste an event or click **Use a real event**, which brings a recent event from the organization, already normalized. Then click **Test**. The test uses the organization's published tables, publishes nothing and calls no external service.

![Rule editor with the test result for each rule](/img/centralops/console/console-enriquecimento-editor-regras-dryrun.png)

Each rule answers for itself: **matched**, with the fields it would write; **not found**; **does not apply**, with the condition or field that was missing; or **not tested**, when it depends on an external provider. Below it you see the event as it would leave after the rules. Adjust the rule and test again as many times as you need; only publish when the result matches what you expect.

### 6. Publish the version and enable {#6-publique-a-versão-e-habilite}

The bar at the bottom sums up what this publication changes. Write a message and click **Publish v1**. Once a version is published, click **Enable** at the top of the page so the policy applies to new events of this organization.

If another version took effect while you were editing, the console warns you before saving, tells you what changed and lets you choose between **Reload** and **Publish over it**. What you wrote is not lost.

:::warning[One policy per organization]
The worker applies **only one** policy per organization. That is why the console **refuses to enable a second one** while another is in force (the API returns `409 enrichment.policy_already_active` with the name of the one in force): to switch, disable the old one and enable the new one.

On the **Policies** tab, the badge says what is happening, not just what was requested: **in force** is the one the worker applies; **enabled, not applied** only appears on installations prior to this rule that still have two turned on — the worker applies the oldest and warns in the log (`enrich.policy_shadowed`). The **Execution** tab shows the same information next to "Per-rule hit rate".
:::

:::warning[Publishing replaces all rules]
Publishing does not merge: the new version is the editor's entire list of rules. That is why the editor **opens already with the rules of the version in force**, and the "Editing from vN" badge at the top says where they came from. Deleting a rule in the editor and publishing is how you remove a rule; nothing else disappears on its own.

In the history, **Load in editor** brings the rules of any old version to review and publish over. It is different from **Revert to this**, which switches the version in force right away, without going through the editor.
:::

![Published table and active policy](/img/centralops/console/console-enriquecimento-politicas.png)

### 7. Monitor {#7-acompanhe}

Start with the **Overview** tab. It answers two questions for the chosen organization:

- **Is it working?** The step by step list checks policy, cache, sources, tables and the most recent lookups. It only turns green when lookups are being answered. A complete setup with no lookup shows as "not proven to work yet", and a recent failure takes the green away even if everything worked an hour earlier.
- **Is it paying off?** Each rule shows how many times it found context, how many it did not and how many got no answer. When the cause can be verified, it appears next to the rule, for example "the table is empty" or "no mapping writes this field".

To investigate, open the **Execution** tab. If something fails, the [troubleshooting guide](../runbooks/enrichment.md) explains what to do for each reason.

**Lookups** lists each attempt to fetch data, with the provider's message when it fails. This is where wrong tokens (`401 Unauthorized`), broken DNS and an empty TAXII collection appear, without having to open the worker log. There is one record per table load, which only happens when the version changes or the feed expires, and one per remote lookup, one per batch. There is no per-event record, and that is a design limit: writing per event would turn the diagnostic log into a bottleneck on the hot path.

**Per-rule hit rate** shows how much each rule matched in the window. A rule that was at a 90% hit rate and went to zero **with lookups working** changed format at the source, not credentials. A rule that did not fire at all appears as "Did not fire in the window", not as 0% hit rate: the two situations call for opposite actions, and confusing them sends you to fiddle with the table when the problem is the policy being off.

The log keeps the last 200 lookups per organization, for 24 hours. It serves for immediate diagnosis; for long history, use the metrics exported through OpenTelemetry.

For threat intel sources (TAXII, OpenCTI), the load record also says **how much was discarded and why** (`descartados na carga: expired=4800, revoked=12`). A small table with a lot of discards is an old feed, not a small feed. An indicator that expires *after* the load stops matching right away, without waiting for the next load; this shows up in the metric `collector_enrich_indicators_skipped_total{reason="expired_at_lookup"}`.

### 8. From IOC to Detection: the bundled pack {#8-do-ioc-à-detection-o-pacote-embarcado}

Enriching only tags the event. For the tag to become an alert, in-flight detection needs a rule, and the route needs to send the alert to the SIEM. The three pieces already come wired together by a **tag** convention:

| Tag on the enrichment rule | What it means | Pack rule that fires |
|---|---|---|
| `ioc:ip` | the IP matched a block list or an indicator | **[IOC] Address on blocklist** (groups by source IP) |
| `ioc:hash` | the file hash matched an indicator | **[IOC] Malicious file hash** (groups by host) |
| `ioc:domain` | the domain or URL matched an indicator | **[IOC] Command-and-control domain** (groups by host) |

Every organization already has these three rules in **Detection → Rules**, **disabled**: turning one on changes what reaches the SIEM, and that is your decision. To use them:

1. In the enrichment rule that queries your threat intel source, add `tags: ["ioc:ip"]` (or `ioc:hash` / `ioc:domain`).
2. Enable the corresponding pack rule. It evaluates `_centralops.enrichment_tags` per event, in the same cycle in which enrichment ran.
3. If you want to send **only the match** to the SIEM, create a route with the condition `detection_matched` and let the default route discard the rest.

Deleting a pack rule is permanent: boot does not recreate it. Pack rules appear with `template_key` (`ioc.ip_blocklist`, `ioc.malicious_hash`, `ioc.c2_domain`) in the API, so you can tell them apart from your own.

## Via API (automation and scripts) {#via-api-automação-e-scripts}

The same flow as above, calling the REST API directly, useful for CI, bootstrap scripts, bulk import of large tables, or any automation that does not go through a browser.

### Before you start {#antes-de-começar}

You will need:

- **Administrator access** to your CentralOps installation.
- A way to call the API; the base URL is `https://<seu-console>/api/collectors/enrichment`.
- Authentication: a **personal API token**, sent in the `Authorization: Bearer copsk_...` header. Generate one in **Account → Tokens**, in your user menu. (If you are testing through the browser's own session, the examples below work the same way by swapping the header for session authentication.)

The examples use `curl`. Replace `$TOKEN` with your token and `$HOST` with your console's address.

```bash
export HOST="https://seu-console.exemplo.com"
export TOKEN="copsk_xxxxxxxxxxxxxxxx"
```

### 1. See what is already available {#1-veja-o-que-já-está-disponível-1}

Every enrichment uses a source from the catalog. For this example, you will use `table_cidr`, the source that matches an IP against your own table, by the **most specific** network prefix.

```bash
curl -s "$HOST/api/collectors/enrichment/enrichers" \
  -H "Authorization: Bearer $TOKEN" | jq '.[] | {name, mode, egress, key_kinds}'
```

You will see something like:

```json
{"name": "table_exact", "mode": "local", "egress": "none", "key_kinds": ["ip","domain","url","file_hash","cve","mac","user","container_id"]}
{"name": "table_cidr",  "mode": "local", "egress": "none", "key_kinds": ["ip"]}
{"name": "opencti",     "mode": "local", "egress": "internal", "key_kinds": ["ip","domain","url","file_hash","mac"]}
{"name": "virustotal",  "mode": "remote","egress": "third_party", "key_kinds": ["ip","domain","file_hash"]}
```

### 2. Create the table {#2-crie-a-tabela-1}

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/tables" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "rede-corporativa",
    "match_mode": "cidr",
    "description": "Plano de endereçamento: matriz, filiais e DMZ"
  }'
```

`match_mode` defines how the key is compared:

| `match_mode` | How it matches | Use for |
|---|---|---|
| `exact` | Exact equality of the key | Lists of users, hosts, hashes, anything compared literally |
| `cidr` | The **most specific** network prefix that contains the IP | Addressing plans, network inventory, block lists by subnet |

The response brings the table's `id`; keep it, it is what you will use in the next step:

```bash
export TABLE_ID="2086c3af-2bb0-4cd9-9bc8-4ccce95d13ee"
```

### 3. Publish the table's data {#3-publique-os-dados-da-tabela-1}

A newly created table **has no data until you publish a version**. Only after publishing does it have entries.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/tables/$TABLE_ID/versions" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rows": {
      "10.0.0.0/16": {"site": "matriz",    "criticality": "normal"},
      "10.0.5.0/24":  {"site": "filial-sp", "criticality": "alta"},
      "10.9.0.0/24":  {"site": "dmz",       "criticality": "critica"}
    },
    "commit_message": "inventário inicial"
  }'
```

Each version is kept, publishing a new one does not delete the history, and you can revert to a previous one at any time (`POST .../tables/{id}/rollback`).

:::tip[One bad row does not bring down the whole upload]
If a key is not a valid CIDR/IP, it is **discarded and counted** in `invalid_rows` in the response, and the rest of the table is published normally. Always check that number: if it is greater than zero, some row in your file needs fixing.
:::

### 4. Create the policy {#4-crie-a-política}

The policy is what decides **when** to apply the enrichment and **where** to write the result.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "contexto-de-ativo",
    "description": "Marca o evento com site e criticidade do ativo de origem"
  }'
```

Keep the returned `id`:

```bash
export POLICY_ID="a1b2c3d4-..."
```

Creating the policy **does not enable it**; it only takes effect after step 6.

### 5. Write the rule and publish the version {#5-escreva-a-regra-e-publique-a-versão}

A policy version is a list of rules. Each rule has five parts:

| Field | What it does |
|---|---|
| `id` | Unique identifier of the rule within the policy |
| `enricher` | Which source to use (`table_cidr`, `table_exact`, `opencti`, `virustotal`, ...) |
| `table` | Name of the table to query (only for table enrichers) |
| `key.source` | Where to take the value to look up from, a path inside the normalized event |
| `outputs` | List of `{from, target}`: which result field to write, and into which event field |

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/versions" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rules": [
      {
        "id": "asset",
        "enricher": "table_cidr",
        "table": "rede-corporativa",
        "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
        "outputs": [
          { "from": "site",        "target": "_centralops.enrichment.src.site" },
          { "from": "criticality", "target": "_centralops.enrichment.src.criticality" }
        ],
        "tags": ["asset_known"],
        "on_miss": "tag"
      }
    ],
    "commit_message": "v1"
  }'
```

Note that every `target` starts with `_centralops.enrichment`; it is the system's fixed rule: enrichment never writes on top of the normalized event, only in the section reserved for it (see [What enrichment is](./overview.md#onde-o-resultado-é-escrito)).

`on_miss: "tag"` decides what to do when the IP does **not** match any range in the table: instead of doing nothing, it marks the event with an "unrecognized" tag, useful for later routing those events to a review queue. The other options are `"skip"` (does nothing) and `"default"` (writes a default value, if you declare one in `outputs[].default`).

If the rule has an error, an unknown field, a `target` outside `_centralops.enrichment`, or a table that does not exist, the API responds **422** with the reason, at commit time. An invalid policy never gets to run against real traffic.

### 6. Test before enabling {#6-teste-antes-de-habilitar}

Before turning the policy on for real, test with a sample event, without publishing anything and without touching real traffic:

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/dry-run" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rules": [
      {
        "id": "asset",
        "enricher": "table_cidr",
        "table": "rede-corporativa",
        "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
        "outputs": [
          { "from": "site", "target": "_centralops.enrichment.src.site" }
        ]
      }
    ],
    "sample": {
      "_centralops": { "organization_id": 1 },
      "normalized": { "src_endpoint": { "ip": "10.0.5.7" } },
      "raw": {}
    },
    "tables": { "asset": { "10.0.5.7": { "site": "filial-sp" } } }
  }'
```

The response shows the event **after** enrichment (`enriched`), how many `hits`/`misses` each rule had, and `bytes_added`, how many bytes the enrichment would add to this specific event. The `tables` field in the request lets you simulate the table's content without having to publish anything, useful for designing the rule even before the table exists.

### 7. Enable the policy {#7-habilite-a-política}

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/enable?enabled=true" \
  -H "Authorization: Bearer $TOKEN"
```

From here on, every new event of this organization goes through the rule.

### 8. Confirm in the console {#8-confirme-no-console}

The console reads the same state the API just wrote; no extra step to "sync" is needed. Open **Enrich → Enrichment** and check:

- On the **Tables** tab, `rede-corporativa` appears with 3 entries.
- On the **Policies** tab, `contexto-de-ativo` appears as **active**, with 1 rule.

![Published table and active policy](/img/centralops/console/console-enriquecimento-politicas.png)

## Using a ready-made source (OpenCTI, VirusTotal) {#usando-uma-fonte-pronta-opencti-virustotal}

The same rule format applies to the catalog's enrichers; only the `enricher` changes and, instead of `table`, the rule cites a **configured source** with `source`.

### First: create the source {#antes-crie-a-fonte}

A source is an instance of an enricher **in this organization**: the address it talks to and the credential it authenticates with. In **Enrichment → Sources**, click **New source**, choose the enricher, fill in the configuration (the form comes from the enricher's own schema) and enter the credential.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "vt-producao",
    "enricher": "virustotal",
    "secret": "sua-chave-de-api"
  }'
```

:::caution[The credential goes up once and does not come back]
`secret` is write-only: the server encrypts and stores it; the response brings only `secret_configured: true`. This is not a convenience: the encrypted reference **is** the usable secret, and the vault decrypts it without checking which organization it came from. If the API returned it, an administrator could paste it into another organization and use someone else's credential. To change the key, send a new `secret`; to remove it, send `""`.
:::

The same goes for the configuration: fields with "secret" in the name are **refused** in the `config` body (422). The credential enters only through the `secret` field.

### Test the source before writing the rule {#teste-a-fonte-antes-de-escrever-a-regra}

On the source form, the **Test** button queries the real service with the stored credential, in reduced mode (one page, few records). It returns the provider's real error: key refused, DNS that does not resolve, certificate, incompatible GraphQL schema.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources/$SOURCE_ID/test" \
  -H "Authorization: Bearer $TOKEN"
```

Without this test, the only sign of a wrong credential would be events leaving without context at the destination, hours later, with the error buried in the worker log.

### One source for several organizations (MSP) {#uma-fonte-para-várias-organizações-msp}

If your parent organization serves customers as child organizations, register the credential **once** and choose which children use it. On the form, the list of child organizations appears; in the API, the field is `shared_organization_ids`:

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "vt-msp",
    "enricher": "virustotal",
    "organization_id": 1,
    "secret": "sua-chave-de-api",
    "shared_organization_ids": [7, 12]
  }'
```

The list is editable after creation: send a `PATCH` with the new list, and the organizations that drop out lose access in the following cycle. The owner organization never leaves the list.

The list reaches only the children that exist **at the moment**. For the credential to serve the entire subtree, including customers that join later, check **All child organizations, including those created later** on the form (in the API, `"share_with_descendants": true`). A new child receives the source as soon as it is created. Unchecking it later does **not** remove the current children: they stay on the list, and taking the credential away from several customers remains an explicit edit of the list.

We chose a single row, with a list of organizations, instead of copying the source to each child. Copying would force you to rotate the same credential in N places, and forgetting one would be enough to leave a customer calling the API with a revoked key.

:::note[Sharing across organizations is Enterprise]
In the Community edition each source serves one organization. This follows the scope: seeing the subtree of child organizations is also Enterprise, so in Community there is not even a way to choose them. An attempt to share responds **403**.
:::

### One policy for all children (MSP) {#uma-política-para-todas-as-filhas-msp}

There is no global policy: each organization has **its own** policy, with its own versions and history, and the worker reads only the one for the event's organization. So you do not have to write the same policy N times, the parent organization marks its policy as a **template** and the product publishes a versioned copy in each child. The rule cites table and source by **name**, and the name is resolved inside each child. That is why combining the template with a source shared with the whole subtree is the shortest path.

In the parent policy's editor, in the **Parent template** panel:

1. **Mark as template.** The pre-check shows, per child, whether it can receive (`ready`), whether it already has this version (`up_to_date`), whether a table or source is missing (`blocked`) or whether an enabled policy of its own wins over the template (`overridden`).
2. **Keep children in sync.** With this option, publishing or reverting the template reapplies it to the children, and a child created later receives the template right away. Without it, each application is manual.
3. **Enable the policy on the children.** By default the copy is born **disabled**, and whoever operates each customer decides when to enable it. Check it for the copy to take effect right away.

Through the API:

```bash
# modelo sincronizado, ligando nas filhas (aplica na hora)
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/template?is_template=true&sync=true&enable_children=true" \
  -H "Authorization: Bearer $TOKEN"

# aplicação pontual, sem sincronizar
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/apply-template" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"organization_ids": [7, 12], "enable": true}'
```

A child that already has an **own** policy enabled is never overwritten: one policy per organization applies, and the template stays out of it (`overridden`). For it to follow the template, disable its own policy and apply again.

:::note[Parent template is Enterprise]
In the Community edition, use **Copy to another organization** in the editor: it is the same mechanism, one organization at a time.
:::

### After: the rule cites the source by name {#depois-a-regra-cita-a-fonte-pelo-nome}

```json
{
  "id": "vt",
  "enricher": "virustotal",
  "source": "vt-producao",
  "when": { "lacks_tag": ["asset_known"] },
  "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
  "outputs": [
    { "from": "malicious", "target": "_centralops.enrichment.vt.malicious" }
  ]
}
```

An enricher that requires a credential **without** `source` is refused at commit with 422, instead of becoming a published policy that does nothing.

The `when` above is not decoration: on the remote seam it decides **which keys go out** to the third party, not just what is written to the event. Without it, the whole batch is queried.

Two important differences to consider before using an external source:

- **OpenCTI** runs **per event** (same speed as your own tables) and sends nothing outward; the instance is yours.
- **VirusTotal** runs **per batch**, and the public key allows only **4 lookups per minute**. Without a restrictive `when` on the rule (for example, only query IPs not yet marked as known by another rule), the quota runs out in seconds. See the egress warning on the catalog card before enabling.

## Common problems {#problemas-comuns}

### The policy does nothing after being enabled {#a-política-não-faz-nada-depois-de-habilitada}

Start with the **Overview** tab: if a step is missing, it tells you which one. With everything set up, open the **Execution** tab and look at **Lookups**. What you see there separates the two cases:

| What appears | What it is | What to do |
|---|---|---|
| Nothing recorded | No cycle ran with the policy active, or enrichment is off | Check **Settings → Enrichment**, whether an integration is collecting, and whether the policy is enabled |
| Lookup with error (`401`, DNS, timeout) | Credential or network | Fix the source on the **Sources** tab and use **Test connection** |
| Lookup OK, rule at "Did not fire" | The gate never passed, or the key's field never existed on the event | Review **When to apply** (the tag it expects may never be written, and a gate with an empty field or list never matches) and check **Key source** against a real event in the dry-run |
| Lookup OK, 0% hit rate | The key exists but does not match the table's content | Compare the field's real value with the keys published in the table |
| "No response" badge on the rule | The lookup did not respond: credential, network, budget or remote cache missing | See the reason in **Lookups**; the hit percentage is diluted and does not indicate a data problem |

If the tab is completely empty: the policy may have been enabled with no published version, or the table referenced by a rule does not exist. Check with `GET /api/collectors/enrichment/policies/{id}`; if `current_version_id` is empty, publish a version (step 5); and if the **no published version** badge appears on the **Tables** tab, go back to step 3.

### Rules disappeared after I published {#regras-sumiram-depois-que-publiquei}

Publishing replaces the policy's entire list of rules; it does not merge. If the editor had fewer rules than the previous version, the new version ended up with fewer rules.

Recover through the history: **Load in editor** on the version that was right, check the rules and publish again. No old version is deleted, so nothing was truly lost.

### The lookup works but the hit rate dropped {#a-consulta-funciona-mas-o-acerto-caiu}

A lookup responding with a falling hit rate is a **data** problem, not a credential problem: the field's format at the source probably changed. Run the dry-run with a recent event and compare the field's real value in **Key source** with what exists as a key in the table.

### Publishing the policy version gives 422 "table does not exist" {#publicar-a-versão-da-política-dá-422-tabela-inexistente}

The rule references, in `table`, a name that does not exist **in this organization**. Tables are not shared between organizations; check the exact name on the **Tables** tab or via `GET /api/collectors/enrichment/tables`.

### Publishing the policy version gives 422 "source does not exist" {#publicar-a-versão-da-política-dá-422-fonte-inexistente}

The rule cites, in `source`, a source this organization cannot see: it is not the owner and the source was not shared with it. A source from another tenant with the same name does not count. Check on the organization's **Sources** tab, or share the parent's source with the child. A **disabled** source does not prevent publishing.

### Enabling the policy gives 409 "already in force" {#habilitar-a-política-dá-409-já-está-em-vigor}

Only one policy applies per organization, and the database guarantees it. Disable the one in force before enabling another. On older databases that had two turned on, the update kept the oldest one on, which was the one the worker was already applying, and turned off the others.

### I cannot delete a table {#não-consigo-apagar-uma-tabela}

A table referenced by any policy cannot be deleted; deleting would silently break the rule on every cycle. Remove the rule that uses it (or disable the policy) before deleting the table.

### `invalid_rows` greater than zero when publishing a CIDR table version {#invalid_rows-maior-que-zero-ao-publicar-uma-versão-de-tabela-cidr}

Some key in the table is neither an IP nor a valid CIDR range (e.g., a mistyped text). Those rows are discarded; the exact row does not come back in the response today, so review the source file for obvious patterns (spaces, missing mask) and publish again.

## Next steps {#próximos-passos}

- **Want to understand the concepts before configuring?** See [What enrichment is](./overview.md).
- **Want to know what each catalog source does and requires?** See [Source catalog](./catalog.md).
