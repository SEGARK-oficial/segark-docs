---
sidebar_position: 9
title: "IRIS: case opened for the wrong customer"
description: "How to confirm and fix it when an alert opens (or fails to open) a case in IRIS for the wrong customer, using only the CentralOps interface."
---

# IRIS: case opened for the wrong customer

CentralOps can forward alerts to **DFIR-IRIS**, automatically opening an investigation case. For this to work, each CentralOps organization must be associated with the matching customer inside IRIS. When that association is missing or points to the wrong place, the case is created under the wrong customer — or no case is opened. This page shows how to confirm the problem and what to do, all through the web interface.

:::info[Who does what]
The association between a CentralOps organization and an IRIS customer is configured by the platform team. As an operator, your role is to **identify** the symptom, **check** that the IRIS integration is active and mapped, and **contact** the administrator when the fix is infrastructure work. The steps below make clear what you can resolve on your own and what needs escalation.
:::

## When to use {#quando-usar}

Use this guide when, in day-to-day operations, you notice one of these scenarios:

- **Case under the wrong customer.** An alert from one organization opened a case in IRIS, but the case appears under another customer (from another tenant) or under a customer that does not even exist.
- **No case was opened.** The alert was processed normally in CentralOps, but the expected case did not appear in IRIS — a sign that the organization is not yet associated with an IRIS customer.
- **Onboarding a new customer.** You just registered an organization and enabled the IRIS integration, and you want to confirm that the next alerts will open cases under the right customer before going to production.

## How to confirm in the interface {#como-confirmar-pela-interface}

### 1. Identify the alert's organization {#1-identifique-a-organização-do-alerta}

1. Search the events of that window in the destination that received them (in the EE, use **Detect -> Federated search** to query the destinations without leaving the console).
2. Find the event that opened (or should have opened) the case and open its details.
3. Note the **organization** the event belongs to. The IRIS case is routed according to this organization.

### 2. Confirm that the IRIS integration is active {#2-confirme-que-a-integração-iris-está-ativa}

1. Open the **Collect -> Integrations** menu.
2. Check that an **IRIS** integration exists and that its status is active/healthy.
3. If the integration is inactive or has a connection error, that is the reason no case is created. Contact the platform administrator to reactivate it.

### 3. Check the IRIS destination and the customer mapping (admin) {#3-confira-o-destino-iris-e-o-mapeamento-de-cliente-admin}

Forwarding to IRIS is handled as a **destination**. Anyone with an administrator profile can check the mapping:

1. Open the **Route -> Destinations** menu.
2. Find the destination of type **IRIS** and open its details.
3. Check that the organization identified in step 1 is **associated with the correct IRIS customer**. This association decides under which IRIS customer the case is opened.

What you may find:

| Situation | What it means | What to do |
| --- | --- | --- |
| Organization **without** an association to an IRIS customer | This is why no case was created | Contact the administrator to configure the association |
| Organization associated with the **wrong customer** | This is why the case went to the wrong customer | Contact the administrator to fix the association |
| Association **correct**, but cases are still wrong | The association is right; the problem is deeper | Go to **Escalation** |

:::note[Configuration done at deploy]
The technical link between the CentralOps organization and the IRIS customer is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator. This screen is for you to **check** the mapping, not to reconfigure it manually.
:::

## How to reprocess affected alerts {#como-reprocessar-alertas-afetados}

If several alerts went to the wrong customer (or did not generate a case) while the mapping was incorrect, once the association is fixed you can resend those events:

1. Ask the IRIS administrator to **close/discard the cases opened under the wrong customer**, to avoid duplicates.
2. In CentralOps, open the **Normalize -> Quarantine** menu and find the affected events.
3. **Reprocess** the events from Quarantine. With the association already fixed, they will be resent and will open the case under the right customer.

See [Quarantine](../operations/quarantine.md) for the full reprocessing walkthrough.

:::tip[Check the resend to destinations]
If delivery to IRIS was backed up during the problem, the administrator can follow the resend queue on the **Route -> Destinations** screen and reprocess whatever is pending, without touching the original alert.
:::

## How to prevent it before going to production {#como-prevenir-antes-de-ir-para-produção}

When you enable the IRIS integration for a new organization, confirm these points in the interface:

- The **IRIS** integration shows as active in **Collect -> Integrations**.
- The organization is **associated with an IRIS customer** in the IRIS destination under **Route -> Destinations** (check done by an administrator).
- A test alert from that organization opens the case **under the correct customer** inside IRIS.

If any of these points is not ready, the association setup is done by the infrastructure team. Talk to the platform administrator before releasing to production.

## Escalation {#escalonamento}

Contact the platform administrator (or the team responsible for IRIS) when:

- The IRIS integration shows an error in **Integrations** and you cannot reactivate it.
- The organization **has no** IRIS customer associated, or is associated with the wrong customer, and you do not have an administrator profile.
- The association looks **correct**, but cases keep landing under the wrong customer — in that case the problem may be on the IRIS side (for example, the customer really does not exist there).

When escalating, provide what helps the team find the case quickly:

- The name of the affected **organization**.
- The **event** involved (found in the destination that received it or, in the EE, in **Detect -> Federated search**).
- Under which **IRIS customer** the case appeared (wrong) or that **no case** was opened.

## Links {#links}

- [Quarantine](../operations/quarantine.md)
- [DFIR-IRIS documentation](https://docs.dfir-iris.org/)
