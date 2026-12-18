---
title: Updates
sidebar_position: 7
description: How the SEGARK EDR agent and detection content are updated in rings, with a quality gate, a kill-switch, and a rollback request.
---

# Updates

Two things are updated on endpoints, in different ways:

| What | How |
|---|---|
| **Detection content** (rules, signatures, models) | Automatic, ring by ring, with a quality gate, a kill-switch, and a rollback request. It is signed and verified by the agent. |
| **Agent version** | Automatic by default, controllable through **update rings**. |

The platform itself (console, API, gateway) does not update on its own: see [Update the platform](operacao/atualizar-plataforma.md).

The platform downloads new agent and content versions from the SEGARK distribution server using your license, with no configuration. If the license expires, agents keep protecting with what they already have, but stop receiving new versions.

## Agent update rings {#anéis-de-atualização-do-agente}

Use rings so that a new version reaches only a few servers first:

1. A **pilot** ring with staging servers receives the version first.
2. After a period with no problems, the next ring receives it.
3. Critical servers stay in the last ring.

Rings are in **Platform › Agent versions**, in the **Update rings** card. To put a device group in a ring, use the **Update rings by group** card, in **Deployment** (with **Linux** selected), inside **Versions, links, and advanced deployment options**: new installations of the group are born already in the ring. Each host's ring appears on the device, in the **Diagnostics** tab, and can be changed there; the host's own ring overrides the group's.

To force a host to update now, use **Update now** on the device or in bulk.

![Update rings with the agent version of each ring](/img/edr/atualizacoes/aneis.png)

## Detection content {#conteúdo-de-detecção}

Content uses the same rings, in order: the first ring receives each new package as soon as it arrives, and each following ring receives it only when the package passes the previous ring's **gate**:

- at least 24 hours in the previous ring;
- enough hosts of the previous ring already running the package;
- no host rejected the package;
- the package's new rules fired on at most 2% of those hosts.

With a single ring (the default), the content reaches everyone at once. The status of each ring is in **Platform › Antimalware content**, in the **AV content rings** card, where a platform administrator can **Promote**, **Roll back**, or **Release** a ring.

### Kill-switch {#kill-switch}

To stop a rule or a hash that is generating false positives, without waiting for a new package, use **Reputation › Suppressions**. The suppression reaches agents on the next policy update, including those that have already installed the package.

### Rollback request {#pedido-de-reversão}

If a new rule fires on many hosts right after arriving, the platform pauses the distribution of that content (no ring receives the package or a newer one) and opens a rollback request in **Platform › Antimalware content**. A platform administrator decides:

- **Confirm rollback**: the package is withdrawn, the rings return to the previous package, and the rules that fired are suppressed.
- **Dismiss**: distribution continues, with no suppression. Use this when the detections are a real attack.

Hosts never go back to an older package: those that have already installed the package keep it, and what changes is that the suppressed rules stop detecting.
