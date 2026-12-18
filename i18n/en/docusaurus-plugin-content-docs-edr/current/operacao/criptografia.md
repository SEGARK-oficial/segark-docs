---
title: Disk encryption
description: How to track BitLocker and LUKS on hosts in SEGARK EDR, find who is unprotected or has no stored password, and locate the recovery password by key ID.
---

# Disk encryption

SEGARK EDR turns on and tracks **BitLocker** on Windows hosts and verifies **LUKS** encryption on Linux hosts. The BitLocker recovery password is stored, encrypted, on the platform, before the agent encrypts the volume.

There are two places in the console:

| Where | What for |
|---|---|
| **Protection › Encryption** | See the fleet: who is protected, encrypting, unprotected or without a stored password. And find a recovery password. |
| **Policies › Workstations** or **Servers**, **Encryption** tab | The rules: the mode (off, audit or enforcement), what to require encrypted, the protector (TPM only or TPM and PIN), the algorithm and password rotation. |

## View the fleet {#ver-a-frota}

In **Protection › Encryption**, **Devices** tab, the totals show the state of each active host. Each number opens the list of what it counts. The **Type** (workstations or servers) and **System** filters and the host search change the totals and the list together.

| State | Means |
|---|---|
| **Unprotected** | The agent reported the volume as unprotected, or outside what the policy requires. |
| **Need attention** | There is something to resolve, in any state: recovery password **not stored** on the platform, policy rejected by the agent, BitLocker error, pending restart or outdated state (agent service stopped). |
| **Encrypting** | Conversion is in progress; the list shows the percentage per volume. |
| **Protected** | Volumes encrypted and protected. |
| **No report** | The agent has not yet reported encryption: no encryption policy assigned or agent without the feature. |
| **Not supported** | The agent reported that the host does not offer encryption (for example, a Windows without BitLocker). |

Click a host's name to open the device on the **Protection › Host controls** tab, with the volumes, the TPM, who manages BitLocker and the stored passwords.

:::info[Screenshot]
`static/img/edr/criptografia/frota.png`: the Encryption page with the totals and the device list.
:::

## Find the recovery password {#encontrar-a-senha-de-recuperação}

Whoever is on the BitLocker recovery screen sees the **key ID**: 8 characters. It is not always known which computer it is.

1. Open **Protection › Encryption**, **Recovery passwords** tab.
2. Type the key ID and click **Search**. The search covers all devices, including those deleted within the retention period.
3. Click **Reveal** on the password's row. Enter the reason and the code from your authenticator (MFA).

Searching requires the **Responder** role; revealing requires **Administrator** with MFA. With **Rotate the recovery password after it is revealed** turned on in the policy (the default), the agent rotates the password right after, and the one that was revealed stops being valid.

Every reveal is recorded in the audit. The **See who revealed recovery passwords** link opens the **Audit** already filtered.

:::info[Screenshot]
`static/img/edr/criptografia/senha-recuperacao.png`: the key ID search with the result and the Reveal button.
:::

## Agent versions {#versões-do-agente}

BitLocker is turned on and tracked by the Windows agent. Two policy options require the Windows agent **3.3.0-dev.817 or newer**: **Ask the user for the startup PIN** and **Store in audit the passwords that already exist**. The policy editor marks each one. On Linux, the agent reports whether volumes are encrypted with LUKS, but does not encrypt the disk.
