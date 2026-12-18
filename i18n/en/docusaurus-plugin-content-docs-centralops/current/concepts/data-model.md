---
sidebar_position: 3
title: How data is organized
description: The main elements you handle in CentralOps (organizations, integrations, destinations, events) and how they connect.
---

# How data is organized

CentralOps collects security events from your products (Sophos, Wazuh, Microsoft Defender, and others), standardizes those events into a single format, decides where each one should go, and delivers to several destinations at the same time. This page explains, in product language, the main elements you see and handle in the interface — and where to find each one in the side menu.

You do not need to know anything about databases to use CentralOps. The goal here is to give you a mental map: what each thing is, what it is for, and on which screen you work with it.

## When to use {#quando-usar}

Consult this page when:

- You are new to the platform and want to understand the terms that appear in the menus (integration, destination, route, mapping, quarantine, drift) before you start operating.
- An event "disappeared" and you need to know the path it takes — from collection in the integration, through normalization, to delivery at the destination — to find out at which stage it stopped.
- You are going to plan service for a new customer (MSSP scenario) and need to understand how isolation by organization separates each one's data.

## The main elements {#os-elementos-principais}

### Organization {#organização}

An organization completely separates the data of each customer or unit. Anyone operating inside organization A never sees data from organization B, even if both use the same CentralOps installation.

- In an internal operation, there is usually a single organization.
- In an MSSP operation (serving several customers), you create one organization per customer.

Where to work with it: **Administration -> Organizations** menu (visible only to administrators). There the administrator creates, renames, and manages organizations.

### Tenant hierarchy {#hierarquia-de-tenants}

When you work with multiple customers, you can arrange organizations in a hierarchy (tree) to reflect business relationships — for example, a reseller serving several end customers.

In this hierarchy:

- An organization can be an **end customer** (leaf of the tree) or a **reseller** (branch that has children). A reseller is authorized by the platform administrator to serve its own customers.
- Each relationship is **one-directional**: an organization has a parent organization (except the root), forming a hierarchical chain.
- A **reseller can have a customer cap** — the maximum number of child organizations allowed. If there is no limit, the reseller can create as many customers as needed.
- **Roles and permissions** are assigned per organization and respect the hierarchy: a reseller administrator sees their own organization and all the customers below it (their subtree), but does not see sibling organizations or those above. An end customer (leaf) is administered locally and has no visibility into other organizations.

This hierarchical separation keeps data isolated even within a tree: each organization remains a secure data container. What changes is the **operational visibility** — a reseller can monitor and manage its customers centrally.

Where to work with it: the hierarchy and limits are managed in the **Administration -> Organizations** menu (global administrators or resellers with permission only).

### Integration {#integração}

An integration is the connection to a source product — it is how CentralOps collects events. Each integration stores that product's credentials and the collection state (how far it has read, when the last run was, whether it is healthy).

What you see in each integration:

- The source product (for example, Sophos, Wazuh, Microsoft Defender).
- Whether it is active or paused.
- The latest health status and the time of the last collection.

Credentials are stored encrypted. You never see passwords, tokens, or secrets in plain text in the interface.

Where to work with it: **Collect -> Integrations** menu.

### Destination {#destino}

A destination is a place where CentralOps delivers the already standardized events — for example, a SIEM, a data lake, or an external system. You can have several destinations per organization and send the same event simultaneously to all of them (simultaneous sending to several destinations).

Examples of supported destinations:

- Wazuh (default destination for those who migrated from the old configuration).
- Splunk.
- Elasticsearch.
- Cloud storage (data lake).
- Microsoft Sentinel.
- Messaging queues.
- OpenTelemetry-standard collection.

Each destination has its own change history and an audit trail: who changed what and when. The credentials of each destination are also encrypted and never appear in plain text — neither on screen nor in the change history.

Where to work with it: **Route -> Destinations** menu (visible only to administrators).

### Route (routing rule) {#rota-regra-de-roteamento}

A route is the rule that decides which destinations receive each event. You define a condition (for example, "high-severity Sophos events") and which destinations should receive them.

How routes are evaluated:

- Each route has a priority. Those with a lower priority number are evaluated first.
- A route can end the evaluation at the first match or clone the event and keep evaluating other routes (so the same event reaches several destinations).
- You can roll a route out gradually to a fraction of events, to test it before applying it to everything.
- If no route is active, all events fall to a default safety destination. This way nothing is silently lost.

Where to work with it: **Route -> Routes** menu (visible only to administrators). To visualize how events are flowing from collection to delivery, use the **Route -> Data flow** menu (also administrators only).

### Mapping (field mapping) {#mapping-mapeamento-de-campos}

A mapping is the rule that translates the fields of a source product into CentralOps's standardized format. Each combination of product and event type (for example, Sophos alerts, Wazuh security events) has its own mapping.

Important points:

- Each mapping keeps a version history. One version is always in use (the current one) and the previous ones are stored.
- When you edit a mapping, a new version is created and becomes the current one; the previous one goes to the history.
- You can go back to a previous version with one click.
- Old versions are never changed, only stored — this guarantees a reliable trail.

Where to work with it: **Normalize -> Mappings** menu.

### Raw events and normalized events {#eventos-brutos-e-eventos-normalizados}

These two concepts help you understand the path of an event, even if you rarely handle them directly:

- The raw event is the event as it arrived from the source product, before any processing. It normally does not appear in the interface — you only see it when something fails and the event goes to quarantine.
- The normalized event is the event already translated by the mapping into the single format, ready to be delivered to the destinations. Only successfully processed events generate a normalized event.

Each destination records, in its own history, when it received the event. You follow this path in the **Route -> Data flow** menu (administrators only) and review what has already passed through in the **Overview -> History** menu.

### Quarantine {#quarentena}

Quarantine holds the events that failed validation or translation — for example, when a required field is missing or a value comes in an unexpected format. Each item shows the error message, the type of problem, and when it happened.

What you can do with a quarantined item:

- Discard: marks it as ignored; the event is not reprocessed.
- Reprocess: after fixing the mapping, returns the event to the queue to be handled again.

Quarantined items are kept for a limited period and then removed automatically.

Where to work with it: **Normalize -> Quarantine** menu.

### Drift (new fields detected) {#drift-campos-novos-detectados}

Drift shows fields that appeared in a product's events but are not yet handled in the mapping. This happens, for example, when a vendor starts sending a new field. Each item shows the product, the field name, how many times it was seen, and when it was last seen.

What you can do with a detected field:

- Ignore: stops warning about that field.
- Mark as handled: indicates that the field is already being taken care of in the mapping.

Where to work with it: **Normalize -> Drift** menu.

### Pipeline health {#saúde-do-pipeline}

Pipeline health gathers, in one place, indicators of how the flow is behaving: what is being collected, what is being delivered, and where there are problems. Use this screen as a starting point when something looks out of the ordinary.

Where to work with it: **Overview -> Pipeline health** menu.

### Query job (QueryJob) {#job-de-consulta-queryjob}

A query job is a federated search that you trigger manually or via a correlation rule. It queries data in multiple security sources (Wazuh, Sophos, CrowdStrike, Defender, and others) synchronously, filtering by time window, and tracks progress asynchronously.

What you see in each job:

- A unique, opaque identifier (job_id).
- Current status: waiting (submitted), running (running), finished (finished), partially processed (partial), or with an error (failed).
- Total results found.
- Results separated by source — each source shows its own result (per_source facets).

What you can do:

- Trigger a new federated search by selecting the sources, writing a query, and choosing the time window.
- Follow progress in real time — you do not have to wait for completion on one screen; you can come back later using the identifier.

Where to work with it: **Detect -> Federated search** menu.

### Detection (Detection) {#detecção-detection}

A detection is an automatically generated security finding — it may come from a query you ran, from a correlation rule that runs continuously, or from an external source (such as a Sophos alert).

What you see in each detection:

- Origin: whether it came from a query you ran (scheduled_query), from a live search (live_query), or from a correlation rule (correlation).
- Severity in the OCSF standard (e.g., High, Medium, Low). The default is High.
- Status: open (open) awaiting action, acknowledged (ack), or closed (closed) after investigation.
- Number of aggregated occurrences (count) and a deduplication key (dedup_key).

What you can do:

- Filter by status — show only what is open, acknowledged, or closed.
- Change a detection's status — open, acknowledge, or close.
- Investigate the associated event by querying the destinations where it arrived.

Where to work with it: **Detect -> Detections** menu.

### Correlation rule (CorrelationRule) {#regra-de-correlação-correlationrule}

A correlation rule fires a detection when a pattern of events occurs. For example, it can generate an alert if "more than 5 login failures for the same user within 5 minutes".

How it works:

- You define a descriptive name, a time window (in seconds), and a field to group results by (e.g., user).
- You write one or more conditions (e.g., "field 'event_type' equals 'login_failure'").
- You define the minimum number of occurrences to fire the rule (default: 5).
- Optionally, you silence duplicate detections for a period (e.g., 1 hour).

What you can do:

- Create a new rule manually.
- Enable or disable a rule.
- Save the rule's history and versions.
- Open a detection that was fired by a correlation to investigate.

Where to work with it: **Detect -> Correlation** menu.

### History and audit trail {#histórico-e-trilha-de-auditoria}

CentralOps records the actions performed — who did them, what was done, when, and in which organization — for traceability and compliance. Changes to routes and destinations are also recorded, which lets you answer questions like "who changed this route and when?" and undo changes by returning to a previous state.

Where to follow it: **Overview -> History** menu.

### Your session and your access {#sua-sessão-e-seus-acessos}

When you sign in to the platform, a usage session is created that expires after some time, requiring a new login. Passwords and tokens are never stored in plain text.

Where to work with it: people and access management is in **Administration -> Users** and **Administration -> Service accounts**. To take care of your own account, open the avatar menu in the upper right corner: **Profile and security** for password and sessions, and **API tokens** to generate credentials for programmatic use on your behalf.

## How it all connects {#como-tudo-se-conecta}

At a high level, the path of an event is:

1. The **integration** collects the event from the source product.
2. The **mapping** translates the event into the standardized format.
   - If the translation fails, the event goes to **quarantine**.
   - If unhandled fields appear, they show up in **drift**.
3. The **routes** decide to which **destinations** the event will be delivered.
4. Each **destination** delivers the event and records what it received.

All of this happens inside an **organization**, which keeps the data of each customer or unit completely separate.

To see this path in action, in real time, use the **Route -> Data flow** menu (administrators only).

## Retention: how long data is kept {#retenção-por-quanto-tempo-os-dados-ficam-guardados}

So that the platform does not accumulate data indefinitely, each type of information has a retention period and is cleaned automatically afterward. In general terms:

| Type of data | Kept for |
|---|---|
| Raw and normalized events | Short period (a few days) |
| Quarantined items | A few days |
| New fields detected (drift) | A few months |
| History and audit trails | Longer, as required by compliance |
| Your usage session | A few hours, until you need to log in again |

The exact retention periods are defined by the infrastructure team at deploy time. If you need to adjust them for your organization, talk to the platform administrator.

## About credential security {#sobre-segurança-das-credenciais}

You never need to handle keys or secrets directly. Credentials for integrations and destinations are stored encrypted and never appear in plain text — neither on screens nor in change histories. The exact way this protection is configured is the responsibility of the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.

## Limits {#limites}

A few limits are worth knowing:

- The number of users, destinations, routes, and mappings per organization is, in practice, unlimited.
- There is a cap on the number of integrations per organization. If you get close to this limit, talk to the platform administrator.
- Quarantined items and events have a retention period (see the section above).

These limits are defined at deploy time. If you need a value different from what appears in your installation, talk to the platform administrator.

## See also {#veja-também}

- [Retention](../compliance/retention.md) — details on how long each type of data is kept.
