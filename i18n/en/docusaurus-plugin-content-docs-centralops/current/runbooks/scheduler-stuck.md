---
sidebar_position: 2
title: Active integration is not collecting
description: Integration marked as Active stopped bringing in events? Check its state and the health of collection, see the common scenarios, and know when to contact the admin.
---

# Active integration is not collecting

When an integration shows as **Active**, CentralOps should automatically fetch events from it from time to time. This page helps you understand what to look at when an active integration stops bringing in data (for example, the last collection was more than 15 minutes ago) and decide what to fix in the interface and when to contact the platform administrator.

## When to use it {#quando-usar}

- The **Sophos** integration (or another vendor's) is **Active**, but you notice that no new events from that source have appeared for a good while.
- In an investigation you notice a "hole" in the timeline: events from a source simply disappeared from a certain time, even though the integration remains active.
- The home dashboard shows a source with the collection indicator delayed and you need to know whether it is a credential problem, a slow destination, or something only the platform team can resolve.

## How the flow works (to understand the symptom) {#como-o-fluxo-funciona-para-entender-o-sintoma}

CentralOps works like a conveyor belt: it **collects** events at the source, **normalizes** them (standardizes the fields), **routes** them by rule, and **delivers** them to the destinations.

That is why "collected" and "delivered" are different things. An integration can be collecting normally and yet events take a while to reach the final destination because the delivery stage is slow. Knowing which stage the delay is in helps you pick the right path below.

## Step 1: confirm the integration's state {#passo-1-confirme-o-estado-da-integração}

1. Open the **Collect -> Integrations** menu.
2. Click the integration that stopped collecting.
3. Check two fields:
   - **State**: it should be **Active**. If it is **Paused** or **Error**, that is the main problem.
   - **Last collection**: it should be recent (a few minutes). If it is very late, go to the scenarios below.

## Step 2: check the overall health of collection {#passo-2-confira-a-saúde-geral-da-coleta}

Open the **Overview -> Pipeline health** menu. This screen shows, in a consolidated way, whether background processing is flowing and whether events are piling up waiting to be delivered. Use it to tell apart:

- **A problem only with that integration** (credential, source unavailable) -> handle it in the integration itself, see the scenarios below.
- **General backlog / slow delivery to several destinations** -> likely a delivery bottleneck; see Scenario C and, if it persists, contact the administrator.

## Scenarios and what to do {#cenários-e-o-que-fazer}

### Scenario A: the integration is in Error or Paused {#cenário-a-a-integração-está-em-erro-ou-pausada}

| State | What it means | What to do in the UI |
| --- | --- | --- |
| **Paused** | Collection was suspended manually. | In **Collect -> Integrations**, open the integration and reactivate collection. |
| **Error** | CentralOps tried to collect and failed (usually a connection or credential problem). | See Scenario B. |

### Scenario B: expired or invalid credentials {#cenário-b-credenciais-expiradas-ou-inválidas}

**Symptom**: the integration goes into **Error**, usually with an unauthorized message (for example, "401").

**How to resolve in the UI**:

1. Open **Collect -> Integrations** and click the integration.
2. Edit the credentials and enter the new data (for example, a new Sophos client secret).
3. Use the **test the connection** option before saving.
4. If the test passes, save.

The state returns to **Active** and collection usually resumes shortly. If the test keeps failing even with new credentials, confirm with whoever administers the vendor account that the access is still valid.

### Scenario C: collection works, but events take a while to reach the destination {#cenário-c-coleta-funciona-mas-os-eventos-demoram-a-chegar-ao-destino}

**Symptom**: **Last collection** is recent (that is, the integration is collecting), but the processed events appear delayed at the destinations.

This points to the **delivery** stage, not collection. A slow or unavailable destination holds up sending and creates a backlog.

**How to investigate in the UI**:

1. Open **Overview -> Pipeline health** and see whether there is a backlog of events waiting for delivery.
2. (Administrator only) Open **Route -> Destinations** and check whether any destination has the unstable-destination protection triggered or a growing retry queue. On that screen you can monitor and reprocess the events that were held.
3. (Administrator only) Open **Route -> Routes** to confirm which destinations that source's events are being sent to.

If the destination (for example, Wazuh, Splunk, or cloud storage) is unavailable or refusing events, delivery only normalizes when the destination comes back. In the meantime, short failures are retried automatically and what does not get through goes to the destination's **retry queue**. When the destination comes back, reprocess the queue with the **Reprocess** button in **Route -> Destinations**; if it does not shrink, contact the platform administrator.

### Scenario D: the integration disappeared from the list {#cenário-d-a-integração-sumiu-da-lista}

**Symptom**: the integration that was collecting no longer appears in **Collect -> Integrations**.

**How to resolve in the UI**:

1. Re-register the integration in **Collect -> Integrations**, filling in the access details again.
2. Save. Within moments CentralOps automatically schedules collection from that source again.

### Scenario E: nothing above fixes it {#cenário-e-nada-acima-resolve}

If the state is **Active**, the credentials are valid, there is no stuck destination, and collection still does not resume, the problem is probably in the background processing infrastructure (outside the reach of the interface).

In that case, contact the platform administrator with this information:

- Name of the affected integration and the approximate time collection stopped.
- What you have already checked (state, credentials, destinations).
- A screenshot of the **Overview -> Pipeline health** screen.

Collection scheduling and background processing are set by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.

## Prevention {#prevenção}

- Regularly check the **Overview -> Pipeline health** screen to notice delays before they become holes in collection.
- Keep the integrations' credentials renewed: many vendors expire secrets periodically.
- When the product routes one source to several destinations at the same time, remember that a single slow destination can delay delivery; that is why it is worth checking **Route -> Destinations** (administrator) when investigating delays.

## Next steps {#próximos-passos}

- **Monitor the health of processing?** Open **Overview -> Pipeline health**.
- **Review an integration with a problem?** Open **Collect -> Integrations**.
- **Check where events are going?** (administrator) Open **Route -> Routes** and **Route -> Destinations**.
