---
title: Behavioral detection
sidebar_position: 3
description: Turn on the behavioral engine in shadow mode, promote rules to alert, disable a rule, and configure automatic response safely.
---

# Behavioral detection

The behavioral engine recognizes **sequences** of suspicious actions on a host, not an isolated event. Example: a file is downloaded, made executable, and then executed. Each rule has an identifier (`OEDR-BHV-0152`, for example), a version, a severity, and a confidence. Rules come in a signed package, together with the agent.

The engine runs on the host itself, in the Linux agent's sensor. The Windows agent also ships the engine, but it is in pre-release (see [Windows agent](instalacao/agente-windows.md)).

:::info[Nothing turns on by itself]
The engine ships **off** in every policy. Each step below is your decision, made per policy, and starts with a pilot group.
:::

## The stages {#as-etapas}

| Stage | On the host | In the console |
|---|---|---|
| **Off** (default) | Nothing is evaluated. | Nothing. |
| **Shadow** | The engine evaluates all rules and reports each sequence that completes. It does not alert and does nothing on the host. | Observations on the device, to measure the noise of each rule. |
| **Alert** | Only the rules you promoted, each at a specific version. The others stay in shadow. | Detections in **Detections**, with the event chain ([Alerts](operacao/alertas.md#alerta-comportamental)). |
| **Automatic response** | Terminate the process, only for rules in alert with permission. **In this version no action is executed** (see [below](#4-resposta-automática)). | Counters of proposals and refusals per device. |

## 1. Turn on shadow mode in a pilot group {#1-ligar-a-sombra-num-grupo-piloto}

1. Create a pilot group with a few servers and a **Threat protection** policy just for it.
2. In the policy's **Settings** tab, **Behavioral engine (shadow mode)** section, change **Mode** to **Shadow**.
3. Create the version and publish it. The agent receives it with the next applied policy and turns the engine on without restarting.

Turning on shadow mode is not a risky change: it only observes, so it does not wait for a second administrator.

To follow along, open the device, **Activity › Timeline** tab, **Behavioral engine (shadow mode)** card. It shows:

- the "Shadow mode: observation only" notice;
- the engine's health: effective mode and policy mode, rules loaded and disabled, dropped events, failures;
- the count of observations per rule in the period (click the rule to filter);
- each observation with rule, severity, confidence, ATT&CK, and the step-by-step chain.

![Behavioral engine card on the device, with the per-rule count and one observation open](/img/edr/comportamental/dispositivo.png)

Each host sends at most 60 observations per minute, and 10 per rule. Anything beyond that is counted as dropped, without silencing the other rules.

:::tip[How long to measure]
Let shadow mode run for at least a week in the pilot, under the servers' normal load, before promoting any rule.
:::

## 2. Disable a noisy rule {#2-desligar-uma-regra-ruidosa}

To silence a rule without waiting for a new package, use the **Disabled rules (kill-switch)** field in the same section of the policy. Enter the identifiers, one per item:

```text
OEDR-BHV-0103
```

The rule stops evaluating and emitting with the next applied policy; nothing changes for the other rules. Disabling overrides everything: a rule in the kill-switch neither alerts nor responds, even if promoted. Like shadow mode, this change does not wait for a second administrator.

An identifier that the agent's package does not have is accepted and shown as counted on the device card.

## 3. Promote a rule to alert {#3-promover-uma-regra-a-alerta}

Promotion is done per rule **and per version**, based on the shadow measurement. Only administrators promote.

1. Open the **Threat protection** policy, **Promotion to alert** tab.
2. Import the shadow measurement report (`sombra.json`), or paste its content, and click **Validate proposal**. The report brings the evidence per rule and the proposal.
3. Review the **Evidence per rule** table: measured version, observations, distinct hosts, observations per host per day (the false positive rate), lab result, and human review.
4. The platform checks the proposal against your fleet. A rule is **blocked** when devices report another version of it, when it is in this policy's kill-switch, or when it is already in alert at the same version. With the engine off in the policy, all rules are blocked. Warnings that do not block: rule with no recent observation, measured package that no device in the policy uses, measurement older than 14 days.
5. Check the rules you accept. For each proposed rule you leave out, write the reason: it goes to the audit trail.
6. Click **View the new version's diff**, review the before and after, write the note, and create the version (it stays as a draft).
7. Publish the version in the next step. The policy's devices start alerting on those rules with the next applied policy.

![Promotion to alert screen, with the evidence per rule and the new version's diff](/img/edr/comportamental/promocao.png)

Promotion changes only the accepted rules: the engine mode and the policy's kill-switch stay as they were. Each promotion is recorded in the audit trail with who, when, the version created and the starting one, the SHA-256 of the imported file, and the accepted, rejected, and blocked rules.

### When a rule changes version {#quando-uma-regra-muda-de-versão}

The alert applies to the rule **at the promoted version**. When a new package brings another version of it, the agent returns it to shadow on its own, until you promote the new version with a new measurement. The rule also loses its response permission.

The device card shows this in **Rules in alert / with mode on another version**: a number greater than zero in the second part indicates a promoted rule that went back to shadow.

## 4. Automatic response {#4-resposta-automática}

In the **Automatic response** tab of the same policy you configure the behavioral engine's response. It only applies to rules **already in alert** at the policy's current version.

| Control | Default | What it does |
|---|---|---|
| **Global kill switch** | Off | Without it, no rule responds. |
| **Dry-run** | On | The agent only logs what it would do. |
| **Actions-per-minute cap** | 5 | From 1 to 60 per device. Above the cap the agent refuses, and the host's response stays paused until a new policy version arrives (or the agent restarts). |
| **Permission per rule and version** | None | The action allowed for that rule at that version: **Terminate the process**. |

:::danger[Read before turning on]
With the switch on and outside dry-run, the agent can **terminate a process automatically**, including a **legitimate** process when the rule produces a false positive. Turn it on in dry-run first and watch the proposals and refusals for a few days.
:::

Turning on the switch, leaving dry-run, and adding a permission are **risky changes**:

- the console asks you to type `ACEITO O RISCO` to create and to publish the version;
- the publication is recorded in the audit trail with the diff;
- if the company turns on **Require approval from a second administrator**, the version waits for another administrator's approval.

Turning off any of these controls is not risky and does not wait for approval.

:::note[In this version no action is executed]
The current agent has no executor for the behavioral response. In dry-run it logs what it would do; outside dry-run it refuses the action with the reason **no executor** and nothing is terminated. The engine's automatic response only applies to the Linux agent.
:::

Even with everything on, the agent refuses the action when:

- the process is no longer the one from the detection (the PID was reused or the process has already ended);
- the target is a critical system process or one of the agent itself, on a fixed list that the policy does not change;
- the executable belongs to the system and the rule does not have high confidence;
- the agent cannot read the executable to check the hash, such as in `/tmp`, which the agent cannot see. It shows as **unreadable hash**, even in dry-run.

The **Response state per device** card, below the form, shows for each host the policy version it receives, the switch, dry-run, the proposed, refused, dry-run, and executed actions, and the refusals by reason.

![Automatic response screen, with the risk notice, the switch, dry-run, and the state per device](/img/edr/comportamental/resposta.png)

## Limits of this version {#limites-desta-versão}

- On old kernels, some of the rules do not fire, because the sensor does not receive the events they depend on. See each system's restrictions in [Endpoint requirements](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos).
- On Windows (pre-release), the engine follows the same shadow and alert policy, but it has not yet been validated on a customer host, and automatic response does not apply.
- To diagnose the engine on a host, see [Linux agent troubleshooting](solucao-de-problemas/agente-linux.md#motor-comportamental).
