---
sidebar_position: 7
title: DFIR-IRIS
description: "Optional integration to send incident response cases to DFIR-IRIS, with each organization linked to its customer in IRIS"
---

# DFIR-IRIS integration

DFIR-IRIS is an incident response platform. CentralOps can send cases to IRIS as an **optional destination** — it is never required for event collection and delivery to work. If IRIS is down or never gets configured, the rest of the platform keeps operating normally.

The core idea: CentralOps keeps each **organization** linked to the **corresponding customer in IRIS** automatically. This way, when a case is opened, it lands on the right customer inside IRIS, with nobody needing to type identifiers by hand.

## When to use {#quando-usar}

- **A SOC that opens formal IR cases.** Your team works alerts in CentralOps, but records and conducts the formal investigation (timeline, evidence, tasks) inside DFIR-IRIS. The integration ensures each case is born already linked to the right customer.
- **MSSP / multi-customer operation.** You serve several organizations and want each one's cases to stay isolated in IRIS, with no risk of mixing data between customers.
- **Onboarding a new customer.** When you register a new organization in CentralOps, you want it to already appear as a customer in IRIS, ready to receive cases, without manual registration in two places.

## How it works {#como-funciona}

| What you see | What CentralOps does underneath |
|---------------|----------------------------------|
| You register an **organization** in CentralOps | The organization gets its own identifier, which accompanies all of its events |
| You turn on the IRIS integration | CentralOps **links each organization to a customer in IRIS** — it creates the customer if it does not exist yet |
| A case is opened for an organization | The case goes to the correct customer in IRIS, using that link |

Important points:

- The organization → IRIS customer link is **automatic and auditable**. You do not need to memorize or paste any identifier.
- Creating the customer in IRIS is **best-effort**: if IRIS is unavailable at the moment, event delivery is **not** blocked. You can try the link again later.
- IRIS is just one more **destination**. You can use CentralOps without it and turn it on whenever you want.

## Prerequisite: IRIS must be connected {#pré-requisito-o-iris-precisa-estar-conectado}

The technical connection to IRIS (server address and access credential) is defined by the infrastructure team at deploy time. This configuration is not on a CentralOps screen.

:::info[Who configures what]
The IRIS server URL and the access credential **are defined by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.**

The linking of organizations to IRIS customers (described below), on the other hand, is done by you, through the CentralOps interface.
:::

As a security best practice, ask infrastructure to have CentralOps access IRIS through a **dedicated service account** with the minimum privilege — only what is needed to read and create customers, never an administrator account. This reduces the impact if the credential is compromised.

## Link organizations to IRIS {#associar-organizações-ao-iris}

After the connection to IRIS is active, you link the organizations to their customers in IRIS.

### Sophos customers (Partner) {#clientes-sophos-partner}

For organizations that arrive via the Sophos Central Partner integration, the link is **attempted automatically** when you approve the customer (tenant). If the attempt fails (for example, IRIS momentarily down), the customer's approval is **not** blocked.

To retry for organizations that are already approved, use the **sync/refresh the integration** option on the Sophos integration screen:

1. Go to **Collect → Integrations**.
2. Open the corresponding Sophos Central integration.
3. Trigger the **refresh/sync** option now.

### Manually registered organizations {#organizações-cadastradas-manualmente}

For organizations you register by hand (Sophos outside the Partner model, Wazuh, or any other vendor), do the linking from the organization itself:

1. Go to **Administration → Organizations** *(available only to administrators)*.
2. Open the desired organization.
3. Trigger the **link to IRIS** option (sync the customer in IRIS).

If the organization already has a link and you need to redo it — for example, you changed the IRIS server or want to fix a wrong link — use the **relink/force** option on the same screen.

:::tip[Turned on IRIS with a full database?]
If you enabled IRIS when you already had many organizations registered, repeat the linking step for each one. If there are many, ask the platform administrator to run the linking in bulk.
:::

## Check that the link worked {#conferir-se-a-associação-funcionou}

To confirm that an organization is correctly linked to IRIS:

1. Go to **Administration → Organizations**.
2. Open the organization.
3. Check, on the organization's screen, whether it appears **linked to IRIS** (with the corresponding customer).

If the link does not appear or shows an error, see the **Troubleshooting** section below.

## Troubleshooting {#resolução-de-problemas}

| Symptom | What to check |
|---------|-----------------|
| **"IRIS not configured"** when trying to link | The connection to IRIS has not yet been configured at deploy time. Talk to the platform administrator. |
| **The link fails** even with IRIS connected | It may be a network problem between CentralOps and IRIS, an invalid credential, or insufficient permissions on the service account. This is resolved by the infrastructure team — open a ticket with the platform administrator. |
| **Syncing does not link my organization** | Confirm whether the organization is Partner or manual. If it is **manual**, use the linking step on the organization's screen (not the Sophos integration sync). If it is **Partner**, confirm that the customer is **approved** — pending or excluded customers are not linked. |
| **I need to remove a link with IRIS** | Removing a link through the interface is **not yet available** (under construction). For now, talk to the platform administrator to remove it. |

## Edge integration with Wazuh {#integração-de-borda-com-wazuh}

If your Wazuh environment already creates cases in IRIS from alerts, that routine keeps working alongside CentralOps. Each event that CentralOps routes to Wazuh carries the organization identifier, and Wazuh uses that identifier to open the case on the right IRIS customer.

The configuration of this edge routine lives on the Wazuh side and is maintained by the infrastructure team. **If your Wazuh → IRIS routine already exists and needs to be adjusted for the new model, talk to the platform administrator.**

## Next steps {#próximos-passos}

- **Organizations and multi-customer** → [Organizations](../administration/organizations.md)
- **Other delivery destinations** → [Routing and destinations](../outputs/routing.md)
- **Manage Partner customers** → [Sophos Central](./sophos.md)
- **Integrations overview** → [Integrations](../integrations/overview.md)
