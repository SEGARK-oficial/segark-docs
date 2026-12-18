---
title: Alerts
sidebar_position: 1
description: "Alert triage in the SEGARK EDR console: status, process tree, behavioral alert chain, confidence, severity, and the Incident story."
---

# Alerts

Each detection becomes an alert under **Detections**, sorted by severity.

## Alert lifecycle {#ciclo-de-um-alerta}

| Status | When to use |
|---|---|
| **New** | Nobody has looked at it yet. |
| **Under investigation** | Someone has taken it. Assign it to yourself so the team knows. |
| **Resolved** | The threat has been handled. |
| **False positive** | It was not a threat. Consider an exclusion in the policy so it does not recur. |

You can change the status and assignee of several alerts at once, and leave notes on each one.

## What to look at in an alert {#o-que-olhar-em-um-alerta}

- **Process tree**: who started what, down to the detected process.
- **Device timeline**: what happened on the host before and after.
- **Related events**: files, connections, and DNS tied to the detection.
- **Detection source**: behavioral rule, antivirus, reputation, anti-ransomware, or machine learning. Filter by source to separate, for example, what the ML model flagged.
- **Incident story**: the process tree with what each process did (see [below](#história-do-incidente)).

![Alert detail with the process tree and the response actions](/img/edr/alertas/detalhe.png)

To act on the host from the alert, see [Response](operacao/resposta.md).

## Behavioral alert {#alerta-comportamental}

A rule from the [behavioral engine](operacao/deteccao-comportamental.md) promoted to an alert opens a detection like any other. Its detail includes the **Behavioral chain** card:

- the rule, with its identifier and version (`OEDR-BHV-0152 v1`, for example), and the title;
- the severity and the confidence;
- the first and last event of the sequence;
- the agent's rule pack;
- the step-by-step chain: each step with the event type, the time, the PID, and the evidence (process, command line, file, network destination...).

![Behavioral alert detail with the Behavioral chain card](/img/edr/alertas/cadeia-comportamental.png)

If the card says **No chain**, the agent did not send the chain or the platform rejected it as invalid. The alert is kept either way.

Observations from the engine in shadow mode do **not** become alerts: they stay on the device, under the **Activity › Timeline** tab.

### Confidence and severity {#confiança-e-gravidade}

These are two different measures, and the console always shows them separately:

| | What it tells you |
|---|---|
| **Severity** | The impact, if the detection is correct. |
| **Confidence** | How sure the rule is: low, medium, or high. |

Only behavioral rules report confidence. For other detections, the console shows **confidence not reported**. During triage, an alert with high severity and low confidence calls for confirmation before any drastic action.

## Incident story {#história-do-incidente}

The Incident story brings together, on a single screen, the detection's process, its ancestors and descendants, and what each of them did.

To open it:

- in the detection detail, use the **Incident story** button;
- in a device's process tree, use the **Incident story** link on a process.

You need the analyst role or higher. Each time you open it, it is recorded in the audit trail.

![Incident story with the process tree, the items for each process, and the prevalence](/img/edr/investigacao/historia-do-incidente.png)

### What the screen shows {#o-que-a-tela-mostra}

- **Alert behavioral chain**, at the top, when the detection comes from a behavioral rule.
- **Processes and what each one did**: the tree, with the investigated process marked. For each process: files, connections, DNS queries, detections, and observations from the engine in shadow mode.
- **Prevalence in the organization**: on how many hosts and how many times the same hash, the same image, and the same command line appeared in the last 30 days. Something seen on a single host deserves more attention than something present across the whole fleet.

Ancestors older than the stored telemetry (an `sshd` that has been running for weeks, for example) appear based on the lineage the agent recorded at the time of detection.

### Strong link and weak link {#ligação-forte-e-ligação-fraca}

Each item says how it was linked to the process. Do not read a weak link as proof of cause.

| Mark | Strength | When |
|---|---|---|
| **guid** | Strong | The event carries the process identity. Applies to processes, detections, and observations. |
| **PID + window** | Weak | The event carries only the PID: it is linked to the process when the PID is the same and the time falls within the process's lifetime on the host. Applies to files, connections, and DNS. |

The **different executable** mark on an item indicates that the event's executable is not the process's executable: the PID was probably reused by another process that the telemetry did not see.

### Limits and trimming {#limites-e-recorte}

The story is bounded to stay fast. You adjust the limits on the screen itself:

| Limit | Default | Options |
|---|---|---|
| Descendant levels | 4 | 1, 2, 4, or 8 |
| Total processes | 150 | 50, 150, or 500 |
| Window (before and after the process start) | 6 h | 1, 6, 24, or 72 h |
| Items per process and type | 20 | 5, 20, or 100 |

When a limit cuts the story, the screen shows **Story trimmed by limits** and says what was cut: ancestors beyond the limit, descendants below the last level, processes cut by the cap, or lists with more items. Raise the indicated limit to see the rest.

The story does not cross hosts: lateral movement between servers does not appear in it. Detections from old agents, without the process identity, have no story; in those cases the console offers the process tree by PID.
