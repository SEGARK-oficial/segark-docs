---
title: USB and peripherals
description: How to see the flash drives, phones, and other peripherals used on SEGARK EDR hosts, and how to allow, set to read-only, or block a device based on what was seen.
---

# USB and peripherals

Device control decides what happens when someone connects a flash drive, a USB disk, a phone, a printer, or a Bluetooth or network adapter to the host: **allow**, **read-only**, or **block**.

There are two places in the console:

| Where | What for |
|---|---|
| **Protection › USB and peripherals** | See what the hosts have seen and decide a device's access. This is where you start. |
| **Policies › Workstations** or **Servers**, **USB and peripherals** tab | The rules: the default access per category, the mode (off, audit, or enforcement), and the exceptions list. |

The **USB and peripherals** page requires the **Analyst** role; changing a device's access requires **Administrator**.

## See what was connected {#ver-o-que-foi-conectado}

The **Devices seen** tab lists each device from the last 7 or 30 days: the name, the category, the VID and PID (and the serial number, when the device has one), on how many hosts it appeared, the last result, the last host, and the user logged in to Windows.

The totals at the top filter the list. Each number opens exactly the devices it counts:

| Total | Meaning |
|---|---|
| **Blocked** | The agent blocked it at least once in the period. |
| **Requested release** | Someone clicked **Request release** in the Windows block notice. |
| **Not enforced** | The policy said to block (or read-only) and the agent **could not**. The reason appears in the event (for example, "it is the system disk" or "enforcement failed"). The device remained usable: worth a look. |
| **Read-only** | The agent mounted the device without write access. |
| **Would be blocked** | Policy in **audit** mode: it would be blocked if it were in enforcement. |
| **Allowed** | Connected and allowed (by the category default or by an exception). |

The **Events** tab shows each event, from newest to oldest. **Events**, on a device's row, opens only that device's events. A **Connected** event on Windows is just the device arriving; the decision comes in the next event.

On a host, the same information appears on the device, **Protection › Host controls** tab, **USB and peripherals** section.

:::info[Screenshot]
`static/img/edr/usb/dispositivos-vistos.png`: the USB and peripherals page with the totals and the list of devices seen.
:::

## Allow, set to read-only, or block a device {#liberar-deixar-em-somente-leitura-ou-bloquear-um-dispositivo}

1. In **Protection › USB and peripherals**, on the device's row, click **Set access**.
2. Choose the **access**. **Read-only** only exists for devices that store files (flash drive, disk, card, optical media, phone).
3. Choose what it applies to:
   - **This unit only**: by serial number, only that device;
   - **The whole model**: any unit of that manufacturer and model (VID and PID).
4. If you want, set an **expiry** (1, 7, or 30 days) and the **name** that will appear in the policy.
5. Check the **policy**. The one that applies on the host where the device appeared is already selected, and the screen shows on how many devices it is applied.
6. Click **Publish to policy**.

The console saves the exception as a **new version** of the policy and publishes it, with a record in the audit trail. If your company requires a second administrator, the version waits for their approval. If an exception for the same device already exists, the console updates it instead of creating another one.

:::note[Pending draft]
If the policy has a version in draft or awaiting approval, the console does not publish the exception: it would go out with that version. Publish or discard that version in the policy's **Version history** and try again.
:::

:::info[Screenshot]
`static/img/edr/usb/definir-acesso.png`: the Set access dialog with the access, the scope (unit or model), the expiry, and the policy.
:::

## Exceptions in the policy {#exceções-na-política}

In the policy, **Settings** tab, **Device control** section, the **Per-device exceptions** list shows each exception with its name, the identification (VID, PID and serial, Bluetooth address, or instance ID), the access, the categories, and the expiry. **Edit** and **Add exception** open a form for those who need something that did not come from a device seen, such as a serial number pattern (`4C53*`). The most specific exception wins; in a tie, the most lenient one.

## Agent versions {#versões-do-agente}

| Agent | What it applies |
|---|---|
| Windows 3.3.0-dev.819 or newer | Everything: new categories (printers, scanners and webcams, Bluetooth file transfer, other USB), exceptions by serial pattern, USB class, Bluetooth address, and expiry, and the user notice by language. |
| Earlier Windows and Linux | Control by category for storage, optical media, phones, Bluetooth, and wireless network, and exceptions by VID, PID, serial, and instance ID. |

When the policy uses an item that part of the hosts do not apply, the editor warns you, and the review before publishing shows how many hosts end up without it. On those hosts, the device falls back to the category default, which may be **more restrictive**.
