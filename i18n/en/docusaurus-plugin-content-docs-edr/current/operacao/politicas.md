---
title: Policies
sidebar_position: 2
description: Where the SEGARK EDR workstation and server policies live, how to read and change a policy on Windows and Linux, the safe defaults and how to roll out a change with a pilot group.
---

# Protection policies

A policy defines what the agent detects, what it blocks and what it collects. The platform signs it before it reaches the host: the agent does not accept a tampered policy.

## Where they live {#onde-ficam}

Workstations and servers have separate policies, each in its own place in the menu:

| Menu | For |
|---|---|
| **Policies › Workstations** | Desktops and laptops |
| **Policies › Servers** | Hosts that declare themselves servers |

In each one, tabs separate the policy types: **Threat protection**, **Data collection**, **Exclusions**, **Isolation**, **Integrity (FIM)** (servers only), **USB and peripherals**, **Firewall** and **Encryption**. The top of the page shows how many hosts are in that fleet, by operating system.

Each host follows the **first active policy in the list** that targets it (by group, tag or directly). The **base policy**, always last, applies to the rest. To change the order, use **Edit order**.

The groups used as targets live in **Endpoints › Groups**. Approval by a second administrator is under the **Settings** button on the policies page.

What the [USB and peripherals](operacao/usb-e-perifericos.md) policy and the [encryption](operacao/criptografia.md) policy produce on the hosts has its own area in the **Protection** menu.

## Inside a policy {#dentro-de-uma-política}

- **Windows and Linux in tabs.** The same policy applies to both systems. The editor opens on the tab of the operating system with the most hosts in that policy. A common setting appears on both tabs (changing it in one changes it in the other); exclusive ones carry the **Windows only** or **Linux only** mark.
- **Help in the "?".** Next to each setting, the **?** explains what it does, which agent component it depends on and why changing it is sensitive.
- **Badges only for what needs attention.** **Not recommended** marks a value different from the safe default, with **Restore recommended** next to it. **Requires approval** appears when the company requires a second administrator.
- **Agent version.** When an option depends on a newer agent, the section says so in one line and states which version is needed.

## Safe defaults {#padrões-seguros}

Every new policy starts from these values:

| Protection | Default |
|---|---|
| Active prevention (customer acceptance) | On: without it, blocking on access and process termination become alert-only (detection mode) |
| Real-time scanning | On |
| Block malicious file on access | On |
| Terminate the process through the Linux sensor's detection rules (for example, reverse shell) | On |
| [Behavioral engine](operacao/deteccao-comportamental.md) | **Off**, including its automatic response (see below) |
| Anti-ransomware | Blocking, with file restoration ([details](operacao/anti-ransomware.md)) |
| Agent self-protection | Blocks changes to the agent's files and processes (reduced on old kernels: see the [requirements](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos)) |
| Uninstall | Requires a maintenance token |
| Cloud reputation | On (only the file's SHA-256 leaves the host) |
| Automatic isolation on detection | **Off**: isolating a server because of a false positive takes it off the network |
| Scheduled scan | **Off**: on servers, real-time scanning already covers the files in use |
| Machine learning | **Off** ([details](operacao/machine-learning.md)) |

The form marks anything that departs from these values with **Not recommended** and warns when a change weakens protection.

:::note[Two different automatic responses]
The **Terminate the process through the sensor's detection rules** line refers to the Linux sensor's detection rules, in the **Sensor automatic response** section of the policy. The behavioral engine's response is a different thing: it lives in the policy's **Automatic response** tab and ships with the lock off and in dry-run. In this version it does not execute any action.
:::

## Behavioral engine in the policy {#motor-comportamental-na-política}

The **Threat protection** policy controls the behavioral engine in three places:

| Where | What it controls | Default |
|---|---|---|
| **Settings** tab, **Behavioral engine (shadow mode)** section | Engine mode (off or shadow) and the disabled rules (kill-switch) | Off, no rules disabled |
| **Promotion to alert** tab | Which rules, in which version, become alerts | None |
| **Automatic response** tab | Lock, dry-run, per-minute cap and per-rule permission | Lock off, dry-run on, cap of 5 per minute, no permissions |

The step-by-step for each one is in [Behavioral detection](operacao/deteccao-comportamental.md).

## Change safely {#mudar-com-segurança}

1. **Create a pilot group** (in **Endpoints › Groups**) with a few hosts and a policy just for it.
2. To validate new rules, use **audit** mode (alert only) in that policy.
3. Watch the alerts for a few days and create **exclusions** for whatever is legitimate.
4. Return to blocking mode and only then extend to the other groups.

:::note[Four eyes]
With **Require approval from a second administrator** on (the **Settings** button on the policies page), risky changes, such as turning off anti-ransomware, adding exclusions or turning on the behavioral engine's automatic response, are published only after **another administrator** approves. The option ships off: turn it on if your company requires four eyes. Whether it is on or not, every change stays in the audit trail with who, when and what changed.
:::

![Policy form with the Not recommended badge](/img/edr/politicas/formulario.png)
