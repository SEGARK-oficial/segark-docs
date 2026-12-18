---
title: Anti-ransomware
sidebar_position: 3
description: How SEGARK EDR's anti-ransomware detects and contains ransomware with decoy files and restoration, the modes, the exclusions, and what to do after an alert.
---

# Anti-ransomware

Anti-ransomware recognizes a program, or a network share client (SMB/Samba), encrypting or destroying files in sequence. It uses the file change pattern and **decoy files** spread across folders that ransomware usually sweeps.

## Modes {#modos}

| Mode | What happens |
|---|---|
| **Off** | Nothing. |
| **Audit** | Generates the alert, without interrupting. Use it in pilot groups or for legitimate programs that rewrite many files, until you create the exclusion. |
| **Block** (default) | Contains the attack and, with restoration on, undoes the changes from the copies saved before each change. |

On Linux, restoration covers **user data only**: never system paths and never files written by a package manager. Older agents receive audit mode, without restoration, until they are updated.

## After an alert {#depois-de-um-alerta}

The alert has high severity and MITRE ATT&CK technique T1486. On the alert, whoever has the Responder role can:

- **Redo rollback**, to restore again if some file did not come back;
- **Release** the program, when it was legitimate (and then create the exclusion in the policy).

These actions are available for Linux hosts.

## Alert states {#estados-do-alerta}

The alert only says **contained** when the sensor confirms it terminated the attack's process and nothing else happened afterward. Requesting containment is not enough. The state appears at the top of the alert, with the reason:

| State | When | Severity |
|---|---|---|
| **Detected: block requested, containment not confirmed** | The agent requested containment and the confirmation has not arrived yet | High |
| **Containment failed** | No attack process was terminated, or the attack continued after termination | Critical |
| **Partial containment** | Part of the processes was terminated, but some stayed active | Critical |
| **Contained** | The attack was terminated and nothing else happened afterward | High |
| **Contained and reverted** | Contained, and the rollback restored everything | High |
| **Contained, partially reverted** | Contained, and the rollback restored only part | High |
| **Contained, with irreversible damage** | Contained, but there are files lost without a copy | Critical |

Severity only goes up on its own, never down. When the alert is in a case, the state change appears in the case timeline.

If the sensor goes down or restarts while a ransomware attack or an agent tampering is open, a critical **sensor down during incident** alert goes out immediately, in the same case. In that situation, isolate the host and check it through Live Response.

## Exclusions {#exclusões}

Backup and compression programs can look like ransomware. Exclude by path or by the executable's fingerprint (SHA-256) in the policy. Adding an exclusion requires approval from a second administrator.

![Ransomware alert with the Redo rollback and Release actions](/img/edr/anti-ransomware/alerta.png)
