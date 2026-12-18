---
sidebar_position: 1
title: What enrichment is
description: Add context to the event inside the pipeline itself (geo, reputation, asset criticality) before routing and detecting
---

# What enrichment is

**Enrichment** adds context to an event **inside the pipeline**, before it is routed and before it is evaluated by detection rules. Instead of the analyst opening a separate tool to find out "what site is this IP from?" or "has this indicator ever shown up in a threat feed?", the event already arrives at the destination with that answer attached.

The stage appears in the menu as **Enrich**, between **Normalize** and **Route**; this is also the real order in which the event passes through the pipeline: first it is normalized to the common format (OCSF), then it gains context, and only then is it routed to the destination and evaluated by detection rules.

![Catalog of enrichment sources](/img/centralops/console/console-enriquecimento-catalogo.png)

## The three pieces {#as-três-peças}

| Piece | What it is | Example |
|---|---|---|
| **Enricher** | A ready-made source of context in CentralOps | `table_cidr`, `opencti`, `virustotal` |
| **Table** | A set of **your own** data that an enricher queries | List of your company's subnets, with the site and criticality of each |
| **Policy** | The set of rules that says **when** to enrich, **with which** enricher, and **where** to write the result | "If the source IP matches the addressing plan, tag the site and criticality" |

A policy can have several rules. Each rule chooses an enricher, says where to take the lookup key from (for example, the event's source IP), and where to write each field of the result.

## Two different moments {#dois-momentos-diferentes}

Not all enrichment happens at the same time. This matters because it changes **what the enrichment can do** with the event.

| | **Per event** | **Per batch** |
|---|---|---|
| When it runs | Event by event, at the instant it passes through the pipeline | At the end of a group of events, all at once |
| Feeds in-pipeline detection? | **Yes** | No, it arrives too late for that |
| Examples | Customer tables, OpenCTI | VirusTotal |
| Why | The source is already fully loaded in memory, with no need to wait for the network | The source requires one network call per indicator, and that cannot happen one by one without stalling the whole pipeline |

On the catalog screen, each card says **per event** or **per batch** at the start of the description; that is the difference it indicates.

In practice: if you want a detection rule to react to "this IP is known to be malicious", the enricher must be one that runs **per event**. A **per batch** enricher still enriches the event before it reaches the destination; it just does not arrive in time to influence the detection that ran inside the pipeline itself.

## Where the result is written {#onde-o-resultado-é-escrito}

Enrichment **never** changes the event's original fields, neither the vendor's raw data nor the fields already normalized in OCSF format. Everything it adds goes into a dedicated section of the event, reserved just for this.

This is deliberate: an event's normalized fields have already passed a conformance validation, and overwriting them afterward would make that validation lie about what was actually delivered. Separating what came from the vendor from what was added also makes it clear, at the destination, what is reported fact and what is context attached by CentralOps.

## Egress: when your data leaves for a third party {#egresso-quando-um-dado-seu-sai-para-um-terceiro}

Some enrichers **query an external service**, which means an indicator from your environment (an IP, a file hash) leaves your infrastructure to check reputation. Others are **100% internal**: they either query something that is already yours (your OpenCTI instance, your own table), or make no network call at all.

Each catalog card shows an egress badge:

| Badge | Meaning |
|---|---|
| **no egress** | Makes no external call, customer tables |
| **internal** | Queries a service, but it is **yours** (e.g., your own OpenCTI instance); nothing leaves your infrastructure |
| **sends to third party** | Sends the indicator to a **third-party** service (e.g., VirusTotal) |

:::caution[Treat the egress badge as a privacy decision, not a technical detail]
Before enabling a rule that uses an enricher with third-party egress, confirm that your organization can send that type of indicator outside; in some environments (customer data under NDA, regulated sectors) this may not be acceptable. The warning appears highlighted at the top of the catalog whenever there is at least one such source.

The rule's `when` gate is evaluated **before** the external call, so whatever it blocks does not leave your infrastructure or consume the provider's quota.
:::

## One organization at a time, except in Enterprise {#uma-organização-por-vez-salvo-no-enterprise}

A token scoped to an organization sees **only its own**. If you run a SOC that follows several customers and see only one of them, this is not a failure: it is how the Community edition works. Seeing the subtree of child organizations is an Enterprise feature.

Two ways out: use a **global-scope** token, or the Enterprise edition, which enables the subtree view and the sharing of a source between the parent and the chosen children. The screen itself warns you when you are viewing only one organization.

## The console screens {#as-telas-do-console}

The console has six tabs in **Enrich → Enrichment**:

- **Overview**, the entry tab. It answers "is it working in this organization, and what is missing?" with a list of steps: subsystem on, dedicated cache, sources and tables in order, policy in effect. Each blocking step comes with the reason and the button that takes you to where it is resolved, and those that depend on a global administrator are marked as such. A step that does not affect your organization appears in gray, with no alarm — an organization that only uses customer tables is not warned about the external-lookup cache.

- **Catalog**, all available enrichment sources, with mode (per event/per batch), key types it accepts, and egress badge. Clicking a card already opens the source registration with the enricher chosen.
- **Sources**, the configured sources: the instance of an enricher in this organization, with the address and the credential. Enrichers that require a credential (OpenCTI, VirusTotal) need a source before they appear in a rule. The list shows, per source, the egress badge, whether there is a credential, the result of the **last test** with the provider's message, and how many child organizations it is shared with. The **Test** button queries the service for real and returns the provider's actual error, without publishing anything; the result is saved, so "never tested" and "tested and failing" are distinct states on the screen.
- **Tables**, the tables your organization has already created, with number of entries and size. The **New table** button creates a table, and each card opens the version history; publishing new data or reverting to a previous version is all form-based, with no need for the API. The content comes in through a **spreadsheet (CSV)** or JSON: with CSV you choose the key column and which columns become context, and the screen shows, before publishing, which rows are invalid (with the row number and the reason), what is new, what changes, and **what leaves the table**. That last point matters because publishing replaces the entire version, it does not merge.

  ![Organization enrichment tables](/img/centralops/console/console-enriquecimento-tabelas.png)

- **Policies**, the policies already created, whether they are active, and how many rules they have. The **New policy** button creates a policy, and each card opens the rule editor; writing rules, testing with a dry run, and enabling are steps of the same modal. The editor opens already with the rules of the current version, because publishing replaces the entire list, it does not merge.

  ![Enrichment policies](/img/centralops/console/console-enriquecimento-politicas.png)

- **Execution**, to answer "is this working?". It shows which policy is actually in force (the worker applies one per organization, the oldest enabled). It lists each lookup attempt with the provider's message when it fails, and the hit rate of each rule in the window. The two readings together distinguish a credential problem (the lookup fails) from a data problem (the lookup works and the hit rate drops), which call for opposite actions.

The guide [How to enrich an event](./how-to-enrich.md) shows the complete step by step through the console, with the REST API as an alternative for automation and scripts.

## Where the installation configuration lives {#onde-fica-a-configuração-da-instalação}

Batch enrichment (VirusTotal, AbuseIPDB, OTX, GreyNoise) needs a **dedicated cache** shared between the collection processes. Without it, these sources do not run — this is a design decision, not a failure: the rest of the product's cache holds duplicate control, whose silent removal would reappear as a redelivered event in the SIEM.

This address, along with the lookup budgets, the automatic pause of a failing source, and the table memory limits, lives in **Administration → Configuration → Enrichment**, and only a global administrator edits it. These are parameters of the entire installation: one cache, one budget, one limit for all organizations.

Two things to know about this screen:

- The **Test connection** button uses the form's values, including a password you have not saved yet, and does not write anything. It also refuses to point at the product's main instance and tells you why.
- The password is sent once and encrypted by the server; the API never returns it. Leaving the field empty when saving **keeps** the one that is there.

A change reaches all collection processes within seconds, without restarting any container.

## Next steps {#próximos-passos}

- **Want to set up your first table and policy?** See [How to enrich an event](./how-to-enrich.md).
- **Want to know what each ready-made source offers?** See the [Source catalog](./catalog.md).
