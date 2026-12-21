---
title: Machine learning
sidebar_position: 4
description: SEGARK EDR's ELF and PE machine learning models for Linux and Windows executables, the off, report, alert, and block modes, and what applies in this version.
---

# Machine learning

:::caution[Lab]
Since version 1.2.0 the **ELF** model **comes on** in the threat protection policy: in **block** mode when the policy has the prevention acceptance, in **alert** mode without it. In this phase the published model does not yet have a measured block range and, in practice, **only alerts**: it does not block or quarantine files. The **PE** model remains off.
:::

SEGARK EDR has two machine learning models that give each executable a risk score. They complement signatures and behavioral rules: they catch malware variations that do not have a signature yet.

| Model | Evaluates | Where it runs |
|---|---|---|
| ELF | Linux executables | Linux agent, in real-time scanning and in scans |
| PE | Windows executables | Windows agent (pre-release) |

- The analysis runs on the host itself, without sending the file.
- Only numeric attributes of the file leave the host, and only if [intelligence sharing](https://www.segark.com/en/privacy#inteligencia) is on.
- Models are updated as signed content, together with the rules. Publishing a new model does not turn anything on.
- An ML alert appears in **Detections** with the **Machine learning** source. Filter by that source during triage.

## The modes {#os-modos}

| Mode | What happens |
|---|---|
| **Off** | Nothing is calculated. Default for PE. |
| **Report** | The model scores and logs, without generating an alert. Use it to measure the noise in your environment. |
| **Alert** | A file above the threshold becomes an alert-only detection: access is allowed, nothing is terminated or quarantined. |
| **Block** (ELF only) | Default for ELF with the prevention acceptance. It denies execution of an ELF in the model's block range, when the signed model declares that range as measured. The model in this phase does not declare it, so the effect is the same as alert mode. |

If another layer (signature, hash database, blocklist, reputation) decides to block the same file, its block proceeds as usual.

Move from one mode to the next only after reviewing the results of the previous one.

## What turns on each model in this version {#o-que-liga-cada-modelo-nesta-versão}

| | ELF (Linux) | PE (Windows) |
|---|---|---|
| Who sets the mode | The device's signed policy | A registry key, on the host itself |
| Through the console | In the threat protection policy. The device's effective policy shows the mode the agent receives | Not yet: the console does not manage the key |
| Block | Only with the prevention acceptance; in this phase the model does not block yet | Does not exist |

### Turn on the PE model on a Windows evaluation host {#ligar-o-modelo-de-pe-num-host-windows-de-avaliação}

In an elevated prompt (Administrator), choose the mode:

```bat
:: 1 = relatório (só registra no log do agente)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 1 /f /reg:64

:: 2 = alerta (detecção só de alerta no console)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 2 /f /reg:64

:: 0 = desligado (o padrão)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 0 /f /reg:64
```

The agent rereads the key every 30 seconds, without restarting. Any value other than `1` or `2` counts as off.

In alert mode, each file generates at most one alert per model every 24 hours. To silence a false positive, add the file's SHA-256 to **Allowed files (SHA-256)** in the policy, or the path to **On-demand scan exclusions (Windows)**.
