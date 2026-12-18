---
sidebar_position: 12
title: Vicarius vRx (vulnerabilities and patching)
description: Bring detected and mitigated CVEs, the result of each patch, and the asset inventory from Vicarius vRx, already in OCSF, using only an API key.
---

# Vicarius vRx (vulnerabilities and patching)

Connect **Vicarius vRx** to CentralOps so the SOC sees, in the same place as alerts, **which vulnerabilities exist on each machine**, **which ones were fixed**, and **which patches failed**. Setup takes a few minutes: you create an API key in vRx and paste it into CentralOps.

The integration is **read-only**: CentralOps reads data from vRx and never triggers tasks, patches, or scripts.

## When to use {#quando-usar}

- **Prioritize what matters.** A critical CVE on the same server where the EDR flagged suspicious activity is more urgent than the same CVE on an idle computer.
- **Prove the fix happened.** The "mitigated" CVE arrives as a closed finding, with a date. Useful for auditing and for the monthly report.
- **See failing patches.** A patch that fails on several assets leaves those machines exposed. The event arrives with the vRx error message.
- **Keep the inventory at hand.** Name, operating system, type, and risk score of each asset, updated twice a day.

## What is collected {#o-que-é-coletado}

The integration has three streams, collected automatically:

| Stream | What it brings | How it arrives in CentralOps (OCSF 1.8) | Frequency |
|---|---|---|---|
| **Events** (`events`) | Detected CVE and mitigated CVE, with the CVE code, CVSS score, sensitivity, affected product, and the asset | **Vulnerability Finding**: detected = new finding; mitigated = closed finding | every 5 minutes |
| | Process memory abuse (monitored or blocked) | **Detection Finding** | every 5 minutes |
| | New asset, removed asset, new app, new system | **Base Event** (informational) | every 5 minutes |
| **Activity** (`activity`) | Result of each task on each asset: patch or script with **success**, **failure**, or **warning** (for example, waiting for a restart), with the vRx message | **Scheduled Job Activity** | every 10 minutes |
| **Inventory** (`assets`) | A snapshot of all assets: name, operating system, type (server or workstation), status, and risk score | **Device Inventory Info** | one snapshot every 12 hours |

The severity of each event follows what vRx reports:

| In vRx | Severity in CentralOps |
|---|---|
| CVE with sensitivity Critical / High / Medium / Low | Critical / High / Medium / Low |
| Process memory abuse | High |
| Failed patch or task | Medium |
| Task with a warning (Notice) | Low |
| Successful task, inventory, and new asset/app | Informational |

## Before you start {#antes-de-começar}

You will need:

- **A user with the Owner role in vRx.** Only the Owner can create API keys.
- **The address of your vRx dashboard**, in the format `https://<name>.vicarius.cloud`. This is the address that appears in the browser when you sign in to vRx. Example: `https://acme.vicarius.cloud`.
- **Administrator access in CentralOps**, to create the integration.
- **HTTPS outbound (port 443)** from the CentralOps servers to `*.vicarius.cloud`.

## Step 1: Create the API key in vRx {#passo-1-criar-a-chave-de-api-no-vrx}

1. Sign in to vRx with the **Owner** user.
2. Open **Settings** and select **Integrations**.
3. In the list of available integrations, choose **API** and click **Create Integration**.
4. Give it a name that makes clear what the key is for, for example `segark-pipeline`.
5. Copy the key shown and store it somewhere safe (a password vault, for example). You will paste this key in Step 2.

:::tip[About the key]
The key **does not expire**: it is valid until someone revokes it in **Settings → Installed Integrations → API**. vRx accepts up to 100 active keys per organization. Use a key only for CentralOps: that way, if you need to revoke it, you do not break other scripts.
:::

## Step 2: Create the integration in CentralOps {#passo-2-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and click **Create integration**.
2. Choose **Vicarius vRx** (category *Vulnerabilities / Patching*).
3. Fill in the fields:

   | Field | What to enter |
   |---|---|
   | Dashboard URL | The address of your vRx, for example `https://acme.vicarius.cloud`. You can also type **just the name** (`acme`) and CentralOps completes it. If you paste the address with a path at the end, it is ignored. |
   | API key | The key copied in Step 1. It is stored encrypted and is never shown again. |
   | Verify SSL | Leave it **on**. |

## Step 3: Test the connection {#passo-3-testar-a-conexão}

Click **Test connection**. CentralOps makes a small query on each stream (inventory, events, and activity) and shows the result in a single line. Example of a successful test:

```
Conexão OK — autenticação pelo header vicarius-token; ativos: ok;
eventos: ok, mais recente em 2026-12-01T08:00:00Z; atividade: ok, vazio
```

How to read it:

- **autenticação pelo header…** shows how vRx accepted the key. Both formats (`vicarius-token` and `Authorization: Bearer`) work; CentralOps figures out on its own which one your vRx uses.
- **eventos: ok, mais recente em…** gives the date of the newest event that exists in vRx. It serves to confirm you are on the right dashboard.
- **vazio** (empty) means access worked, but there are no records of that type yet. This is normal, for example, in an organization that has not run any patch task yet.

If **Not every stream is accessible** appears, the message says which stream failed. See [Troubleshooting](#solução-de-problemas).

## Step 4: Save {#passo-4-salvar}

Click **Save**. Done: the three streams (**events**, **activity**, and **assets**) start being collected on their own in the next cycle, within 5 minutes.

On the **first collection**, CentralOps brings the events and activity from the **last 24 hours**, and takes the first inventory snapshot. From then on, it brings only what is new.

## Step 5: Check that the data arrived {#passo-5-conferir-se-os-dados-chegaram}

- **Collect -> Integrations**: the integration indicator turns green after the first cycle.
- **Overview -> Pipeline health**: shows the volume and lag of each stream.
- [Live capture](../operations/live-capture.md): records a sample and shows each vRx event as it arrived and what it became.
- **Normalize → Drift**: if vRx sends a field that CentralOps does not map yet, it appears here.

## How it works (for those who want to know more) {#como-funciona-para-quem-quer-saber-mais}

- **Nothing is lost or repeated.** CentralOps reads events in order, starting from the last one it already read, and stores that position. If collection stops for a while, it continues from where it left off.
- **Deliberate lag of about 5 minutes.** Events from the last 5 minutes are left for the next cycle. This way, an event that vRx is still writing is not skipped.
- **High volume.** Each cycle reads up to 10,000 records per stream. If there are more, the rest comes in the next cycle, and **Pipeline health** shows the stream as in *backlog* until it reaches zero.
- **History.** To bring a period earlier than the last 24 hours, use [backfill](../pipelines/backfill.md). For inventory, backfill takes a full snapshot right away.
- **Inventory.** The whole inventory is re-read every 12 hours. Each asset arrives once per snapshot, so the destination always has the most recent picture.

## vRx limits {#limites-do-vrx}

| Limit | Value |
|---|---|
| API queries | 60 per minute **per organization**, adding up everything that uses the vRx API (other integrations and scripts). CentralOps uses at most 50 per minute, split among the three streams. |
| When the limit is exceeded | vRx asks you to wait a few seconds. CentralOps waits and continues; if the wait is long, it resumes in the next cycle without losing anything. |
| Asset IP | The vRx inventory query **does not return the IP** of assets (a limitation of the Vicarius API itself). Assets arrive with name, system, and score. |

## Troubleshooting {#solução-de-problemas}

| Message | What it means | What to do |
|---|---|---|
| `chave de API recusada (HTTP 401)` | The key is wrong, was revoked, or was copied halfway. | Create a new key (Step 1) and paste it again, in full. |
| `acesso negado (HTTP 403)` | The key exists, but vRx did not allow the query. | Check that the key was created by an **Owner** user and belongs to the same organization as the dashboard you entered. |
| `rota da API não encontrada` | The dashboard name is wrong. | Copy the exact address from the browser bar while logged in to vRx. |
| `use https://` | The address was entered with `http://`. | Use `https://`. The key cannot travel unencrypted. |
| `chave de API em formato inesperado` | The field has spaces or only part of the key. | Paste the whole key, without spaces. |
| `Limite de consultas do vRx atingido` | Other integrations or scripts are using the quota of 60 queries per minute. | Test again in a minute. If it always happens, reduce API usage in other scripts. |
| `o vRx respondeu FAILED` | vRx received the query but returned an error. | Test again. If it persists, open a ticket with SEGARK support with the full message. |
| `Falha de TLS ao falar com o vRx` | The certificate of the address was not accepted. | Check that the address is the dashboard one (`*.vicarius.cloud`). Only turn off **Verify SSL** if your vRx uses its own certificate. |
| `redirecionamento recusado` | The address you entered redirects elsewhere. | Enter the final address of the dashboard, the same one that appears in the browser. |

## Security {#segurança}

- The key is **stored encrypted**, like the other CentralOps credentials, and **never appears** on screen, in logs, or in the connection test result.
- The key goes only in the request header, never in the address.
- CentralOps talks only to the address of your dashboard, over HTTPS, and does not follow redirects.
- The integration is **read-only**: no task, patch, or configuration is changed in vRx.

## Known limitations {#limitações-conhecidas}

- **Event types.** Vicarius publicly documents only the *detected CVE* type. CentralOps recognizes the others (mitigated, memory abuse, new asset/app) by the content of the event. If an event arrives as Base Event when you expected a finding, contact SEGARK support.
- **No IP in the inventory**, as explained in [vRx limits](#limites-do-vrx).
- **One vRx organization per integration.** For several dashboards, create one integration for each.

## References {#referências}

- Official vRx API documentation: [customer-portal.vicarius.io/api-integration](https://customer-portal.vicarius.io/api-integration)
- [Integrations overview](./overview.md)
