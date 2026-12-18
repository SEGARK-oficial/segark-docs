---
title: Response
sidebar_position: 5
description: "Incident response in SEGARK EDR: isolate hosts, terminate processes, quarantine, automatic response in the policy and recorded Live Response, by role."
---

# Incident response

Response actions are signed by the platform and verified by the agent before they run. Every action is recorded in the audit trail.

## Actions {#ações}

| Action | Minimum role | Note |
|---|---|---|
| Isolate host | Responder | Blocks the network, except for the platform and the configured management networks |
| Scan now | Responder | On-demand scan |
| Clean threats | Responder | |
| Terminate process, delete file, upload and download file | Responder | |
| Collect diagnostics | Responder | Generates the agent's diagnostic package |
| Restore or delete from quarantine | Responder requests, **a different administrator approves** | Prevents a single person from releasing a malicious file |

Isolate, scan, and update also work in bulk, from the device list.

:::tip[Before isolating a server]
Confirm that the network you use to administer the server is in the management networks. Otherwise, isolation also cuts off your SSH.
:::

## Automatic response {#resposta-automática}

Besides the actions you request through the console, the agent can act on its own. Each type has its own control in the policy:

| Automatic response | Where it is controlled | Default |
|---|---|---|
| Terminate the process that opened or executed a malicious file | **Real-time scanning (on-access)** section | On |
| Terminate the process based on the Linux sensor's detection rules (for example, reverse shell) | **Sensor automatic response** section: **Run the rules' termination actions** and **Actually terminate** (off = log only) | On |
| Isolate the device on a detection | **Sensor automatic response** section | **Off** |
| Terminate the process of a behavioral engine rule | **Automatic response** tab of the policy | **Off** and in dry-run |

The first three depend on **Active prevention (customer acceptance)**: without it, detections only generate alerts.

The behavioral engine's response has a global kill switch, dry-run, a per-minute cap, and per-rule and per-version permission, and **in this version it does not execute any action**: in dry-run it only logs what it would do. See [Behavioral detection](operacao/deteccao-comportamental.md#4-resposta-automática).

## Live Response {#live-response}

A terminal on the host, opened from the console, with no inbound port on the endpoint.

- Requires the Responder role and MFA.
- The session is authenticated and **recorded from the first keystroke**. The transcript is append-only.

![Recorded and audited Live Response session](/img/edr/resposta/live-response.png)
