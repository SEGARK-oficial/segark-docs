---
title: Release history
sidebar_position: 99
description: New features, fixes, and breaking changes for each version of the SEGARK EDR platform, with the signer image and a link to the full notes.
---

# Release history

The summary of each platform version lives here. The full list of changes is in the repository's [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) and in each [release](https://github.com/SEGARK-oficial/segark-edr/releases).

When applicable, each entry includes:

- **New features**
- **Fixes**
- **Breaking changes**, with what to do before updating

The roadmap is on the [Releases](https://www.segark.com/releases#edr) page of the website. To install a new version, follow [Update the platform](operacao/atualizar-plataforma.md).

## 1.3.1 (2026-12-11) {#131-2026-12-11}

A fixes release coming out of the lab: login collection per distribution, health warnings that would not go away, and an SSH false positive. Most of it is in the agent; update Linux agents to `3.3.0-dev.901`.

- **Logins on the RHEL family** (Oracle Linux, RHEL, Rocky, Alma, Fedora): the agent now reads logins from the journal, because `/var/log/secure` is readable only by root. Before, these hosts collected no SSH logins and showed **Log sources failing**. Debian and Ubuntu with rsyslog keep using `auth.log`; hosts with journald only use the journal. Requires agent `3.3.0-dev.901`.
- **Log sources failing** no longer counts the wtmpdb history on hosts that do not have it (every Ubuntu 24.04 and the RHEL family). On Debian 13 and Ubuntu 25.04 or newer, the installation now allows reading that history.
- **Dropped log lines** now shows only what was dropped since the previous status. A spike at boot kept the warning lit until the agent restarted.
- **Policy error** clears on its own when the agent talks to the platform again. Before, a host that came up before the platform kept the warning until the next policy change.
- **Full path in file detections** on any partition (`/run/sshd`, not `/sshd`): rules on `/run`, `/boot`, a separate `/home`, or an in-memory `/tmp` now see the real path.
- **SSH false positive:** the rule "SSH client or server binary changed" fired on the `/run/sshd` directory, which systemd creates on every SSH connection on Ubuntu. It now ignores directories (agent `3.3.0-dev.901`).
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.3.1`. Tested with agent `3.3.0-dev.901`.
- Full notes: [release v1.3.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.1).

## 1.3.0 (2026-12-10) {#130-2026-12-10}

A release with the console reorganized around everyday tasks: per-fleet policies, USB and encryption with their own area, and a leaner device page.

- **Workstation and server policies split in the menu** (**Policies › Workstations** and **Servers**). Inside the policy, Windows and Linux in tabs, help under the **?** and only the badges that need attention. The old addresses keep working. See [Policies](operacao/politicas.md).
- **USB and peripherals:** the devices the hosts have seen, the events, and **Set access** (allow, read-only, or block, per drive or model, with an expiry) straight from the seen device. See [USB and peripherals](operacao/usb-e-perifericos.md).
- **Encryption:** the state of BitLocker and LUKS across the fleet and recovery-password lookup by key ID across all devices. See [Disk encryption](operacao/criptografia.md).
- **Device page** with tabs per task: **Overview**, **Detections**, **Activity**, **Users**, **Protection**, **Response**, **Diagnostics**, and **Administration**. The overview shows the host's protection (encryption, USB, and firewall).
- **USB inventory fixes:** on Windows, a device arriving no longer counts as a release; a block the agent could not apply shows as **Not enforced**, with the reason; event resending by the Windows agent no longer duplicates.
- Agent version warnings in the policy state the required version, without internal names.
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.3.0`. Tested with agent `3.3.0-dev.870`; does not require updating the agent.
- Full notes: [release v1.3.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.0).

## 1.2.0 (2026-12-09) {#120-2026-12-09}

A release with the fixes from a real ransomware test (Gunra for Linux) in the SEGARK lab.

- **Honest containment in the ransomware alert:** "contained" now only appears when the sensor confirms it ended the attack process. Before, it was enough for the agent to request containment. The alert shows the state (detected, containment failed, partial containment, contained, reverted, partially reverted, or irreversible damage) and the reason; failed containment and irreversible damage are critical. See [Anti-ransomware](operacao/anti-ransomware.md#estados-do-alerta).
- **Active response that ended nothing** appears as "Active response failed", with how many processes had already exited.
- **Sensor down during an incident:** if the sensor goes down or restarts with ransomware or agent tampering open, a critical alert goes out immediately, inside the incident's case.
- **ELF machine learning on by default** in the threat protection policy: in blocking mode when the policy has the prevention acknowledgment, in alert mode without it. Base policies that were on the old default get a new, audited version; custom policies do not change. In this phase the model does not yet have a measured blocking threshold and, in practice, only alerts. See [Machine learning](operacao/machine-learning.md).
- **New executable waits for the verdict** (Linux agent from `3.3.0-dev.870`): a newly created ELF, outside a system package, only runs after local analysis and the reputation lookup, with up to 1.5 s of waiting on first execution. Strict mode, which denies every unknown new ELF, is an explicit choice for hardened servers.
- **SEGARK intelligence in prevention:** with the option on, the malware hashes from the SEGARK feed go into the devices' blocklist, after the tenant's own entries; the tenant's allow rules still apply as an exception.
- **Agent change that affects operations:** from agent `3.3.0-dev.870`, with self-protection in blocking mode, the files in `/etc/sensor-spl` and `/var/lib/sensor-spl` can no longer be edited by hand. Use the agent installer or put self-protection in audit mode first.
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.2.0`. Tested with agent `3.3.0-dev.870`.
- Full notes: [release v1.2.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.2.0).

## 1.1.0 (2026-12-08) {#110-2026-12-08}

- **Template image (Linux):** the agent seals the image with `prepare-image`, the image never registers, and each copy registers on first boot as a new device. See [Template image](instalacao/imagem-modelo.md).
- **Control policies:** device control (removable storage, Bluetooth, printers, and other categories, with exceptions), system firewall, and disk encryption (BitLocker on Windows, LUKS posture on Linux). Each host reports the state of each control, and blocks and tampering become alerts.
- **BitLocker recovery passwords** stored in the platform, encrypted per tenant. Requires the new secret `OPENEDR_RECOVERY_KEK` (generated by `openedr gen-secrets`); without it, the platform refuses to store the passwords.
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.1.0`. Tested with agent `3.3.0-dev.823`.
- Full notes: [release v1.1.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.1.0).

## 1.0.3 (2026-12-05) {#103-2026-12-05}

- **Cases:** a case's detections open beside it (from the **Detections** tab and from the timeline), with previous/next and Esc, without leaving the case.
- **Fewer repeated alerts:** the same rule across the processes of a chain (`bash` → `sudo` → `sh`) becomes a single alert, with the occurrences. A detection from another login session no longer joins a case merely because of time proximity.
- **Fixes:**
  - a VM that reverts to a snapshot, or has its disk restored from a backup, recovers the agent on its own within ~10 min, with a low "Device returned to a previous state" alert;
  - a console tab left open during the platform update no longer breaks the Live Response terminal;
  - four prebuilt data lake searches open again.
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.0.3`. Tested with agent `3.3.0-dev.747`.
- Full notes: [release v1.0.3](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.3).

## 1.0.2 (2026-12-05) {#102-2026-12-05}

- **Automatic cases:** a high or critical detection opens a case, and later detections of the same attack join it when they share a process, login session, executable, hash, or public address. Each link records the reason in the timeline. To turn it off: `OPENEDR_AUTO_CASES_ENABLED=false`.
- **Root cause** in each detection and case: how the attacker got in (SSH login and the brute force before it), who wrote the executable, and the chain up to the detection.
- **`/etc/ld.so.preload` protection** in the threat protection policy (off, audit, or block; recommended: block).
- Clearer agent tampering alerts: the operation, the command line, and the parent executable appear in the alert.
- Fix: a ransomware attack that continues after the alert is deleted opens a new alert.
- Signer `ghcr.io/segark-oficial/segark-edr-signer:1.0.2`.
- Full notes: [release v1.0.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.2).

## 1.0.1 (2026-12-03) {#101-2026-12-03}

- Platform and signer images for `x86_64` and `arm64`. Signer: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- The distribution server (`dl.segark.com`, stable tracks) and the SEGARK release keys come embedded in the platform: there is no longer an index address or a key to configure. The only options are the beta tracks or `off` on an isolated network.
- The [installation](instalacao/plataforma.md) stores the seeds of the signer's backup keys in the `signer-keys.offline` file, to take to the vault. It also edits the `.env` lines instead of duplicating them and sets `OPENEDR_NGINX_USER`, so nginx can read the certificate key on Linux.
- [Platform update](operacao/atualizar-plataforma.md) procedure, with what to do when coming from 1.0.0.
- Full notes: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03) {#100-2026-12-03}

- First public release of the platform source code, in the [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr) repository, under the Elastic License 2.0.
- Signer: image `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Full notes: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
