---
sidebar_position: 13
title: Collection agent
description: Install the CentralOps agent on a client's Linux server to receive syslog, keep it on disk if the internet drops, and deliver everything over HTTPS.
---

# Collection agent

The agent is a small service you install on a Linux server in the client's network. Devices send syslog to it, and it delivers to CentralOps over HTTPS.

Use it when the devices cannot reach CentralOps, or when you do not want to lose logs if the internet drops.

- **Nothing is opened to the internet.** The connection always goes out from the agent to CentralOps.
- **An internet outage does not lose logs.** The agent keeps them on disk and sends them when the connection is back.
- **One agent serves many devices.** CentralOps tells them apart by IP.
- **You follow it on the screen.** It shows whether the agent is online, how much it receives, what is in the queue, and whether any event was lost.

The agent only receives syslog. For Windows Event Log or log files, use [Vector](./push-ingestion.md).

## Which path to use {#qual-caminho-usar}

| | Direct | Agent | Vector |
|---|---|---|---|
| How it works | The device sends to the [syslog receiver](./syslog-receiver.md) | The device sends to the agent, which delivers over HTTPS | Vector reads the source and delivers over [HTTPS](./push-ingestion.md) |
| What to install | Nothing | A `.deb` or `.rpm` package | Vector, with a configuration you write |
| If the connection drops | Over UDP, the event is lost | Kept on disk | Kept on disk, if you set it up |
| Shown on the Agents screen | No | Yes | No |
| Choose it when | The device reaches CentralOps over the internal network or a VPN | The path crosses the internet or the connection is unreliable | The source is not syslog, or you already use Vector |

## Before you start {#antes-de-começar}

- CentralOps **2.32.0** or newer, with an `https://` address.
- Administrator access in CentralOps.
- A Linux server in the client's network, with 1 CPU, 1 GB of memory, and 2 GB of free disk.
- Outbound HTTPS (443) from that server to CentralOps.
- Port 514 free on the server and open to the devices.
- For that client, an integration that receives syslog: **Fortinet FortiGate** or the [generic source](./custom-json.md). Create one in **Collect -> Integrations** if there is none yet.

Each version is tested on Debian 12, Ubuntu 22.04 and 24.04, Rocky Linux 9, AlmaLinux 8, and Amazon Linux 2023, on Intel or AMD processors. There is an ARM package too.

## Step 1: Create the agent {#passo-1-cadastrar-o-agente}

1. Open **Collect -> Agents** and click **New agent**.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Name | The site or the server, such as "Head office" |
   | Client | Who owns the devices |
   | Default integration | Optional. Receives whatever arrives from a device you have not registered yet |
   | Stream | Shown with the default integration. Tells how those events will be read |

3. Click **Create and show install steps**.

The screen shows the commands ready to run, with the address and the enrollment code filled in. The code is shown only once, is valid for 1 hour, and works for one enrollment. If it expires, click **Generate another code**.

## Step 2: Install on the server {#passo-2-instalar-no-servidor}

1. Get the package from the [downloads page](https://github.com/SEGARK-oficial/centralops-agent/releases/latest). Not sure about the processor? Run `uname -m`: `x86_64` is `amd64` and `aarch64` is `arm64`.

2. In the folder with the file, install it.

   Debian and Ubuntu:

   ```bash
   sudo apt install ./centralops-agent_*_linux_amd64.deb
   ```

   Red Hat, Rocky, Alma, Oracle, and Amazon Linux:

   ```bash
   sudo dnf install ./centralops-agent_*_linux_amd64.rpm
   ```

3. Enroll the server. Copy the command from the screen, which already has the code:

   ```bash
   sudo centralops-agent enroll --url https://centralops.example.com --code coe_...
   ```

4. Start the service:

   ```bash
   sudo systemctl enable --now centralops-agent
   ```

In less than a minute the agent shows as **Online**.

## Step 3: Point the devices {#passo-3-apontar-os-equipamentos}

1. Open port 514 on the server's firewall, only for the devices' network.

   With `firewalld` (Red Hat family):

   ```bash
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=udp accept'
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=tcp accept'
   sudo firewall-cmd --reload
   ```

   With `ufw` (Ubuntu):

   ```bash
   sudo ufw allow from 10.0.0.0/24 to any port 514
   ```

2. In each device's syslog settings, enter the server's IP and port 514.

If the device lets you choose, use **TCP**. Over UDP, nobody tells you when a packet is lost on the way.

## Step 4: Register each device {#passo-4-cadastrar-cada-equipamento}

CentralOps needs to know which integration handles each device. That link is the **source**.

1. In **Collect -> Agents**, open the agent.
2. Under **Unregistered origins**, find the device's IP and click **Register source**.
3. Choose the integration, check the fields, and save. It applies to the next events.

:::warning[Without a source, the event is dropped]
What arrives from a device with no source is only kept if the agent has a **Default integration**. The events counted under **Unregistered origins** were not kept and do not come back.
:::

If the agent has a default integration, that list is empty, because nothing is dropped. In that case, register from the integration, under [Syslog sources](./syslog-receiver.md#cadastrar-uma-fonte): in **Arrives through**, choose the agent. The same field moves a source that arrives directly today to the agent.

If the device uses local time, fill in the **Device time zone**. See [Time and time zone](./syslog-receiver.md#horário-e-fuso).

Two clients can have the same network, such as `192.168.0.0/24`. With one agent in each, the events do not mix.

## Follow it {#acompanhar}

![Agent screen, with activity, server, and unregistered origins](/img/centralops/console/console-agente-en.png)

| State | What it means |
|---|---|
| **Waiting for install** | Created, but not enrolled on a server yet |
| **Online** | Sent a signal in the last 3 minutes |
| **No signal** | More than 3 minutes without a signal. Check that the server is on and has network |
| **Lost events** | There was a loss in the last 24 hours: more arrived than the server could read, or the queue filled up |
| **Revoked** | No longer delivers. It only comes back with a new code |

**Queue** shows how much is stored on the server, waiting to be sent. With a normal connection, it stays empty or close to it.

To be told outside the screen, turn on the [ready-made alerts](../operations/observability.md#alertas-prontos): there is one for a silent agent and another for lost events.

## Day to day {#no-dia-a-dia}

| To | On the server, run |
|---|---|
| Check that it is running | `systemctl status centralops-agent` |
| Read the log | `journalctl -u centralops-agent -f` |
| See the numbers | `curl -s http://127.0.0.1:18514/metrics` |

**Update.** Get the new package and repeat the `apt install` or the `dnf install`. The configuration, the credential, and the queue are kept, and the service restarts on its own.

**Replace the credential.** Click **Generate new code** and run `enroll` on the server. No restart needed.

**Move to another server.** Install the package on the new server and check that the old one's queue is empty. Click **Generate new code**, run `enroll` on the new server, and point the devices to its IP. The old one stops delivering as soon as the new one enrolls.

**Revoke.** The agent stops delivering right away. It keeps storing events on disk until the queue fills up. To bring it back, generate a new code.

**Delete.** Only possible with no sources linked to the agent. Events already received are kept.

**Uninstall:**

```bash
# Debian and Ubuntu: also deletes the credential and the queue
sudo apt purge centralops-agent

# Red Hat family: the second line deletes the credential and the queue
sudo dnf remove centralops-agent
sudo rm -rf /etc/centralops-agent /var/lib/centralops-agent
```

Then revoke or delete the agent on the screen.

## Settings {#ajustar}

The defaults work for most cases. The settings are in `/etc/centralops-agent/config.yaml` and apply after `sudo systemctl restart centralops-agent`.

| Setting | How to change it |
|---|---|
| Queue size | `max_bytes`. The default is 1 GiB compressed, around 5 to 10 GiB of logs |
| Port | `endpoint`, under both `udp` and `tcp` |
| Syslog with TLS | Remove the `#` from the `tls` block, on port 6514, and enter the certificate and the key. The file itself shows how to give the service access to the key |

**Behind a proxy.** Before `enroll`, fill in `HTTPS_PROXY` in `/etc/centralops-agent/agent.env`.

**CentralOps with a certificate from an internal CA.** Copy the CA certificate to the server and add this to `enroll`:

```bash
--ca-file /etc/centralops-agent/ca.pem
```

**Do you have your own proxy in front of CentralOps?** It has to accept 16 MiB on `/api/ingest/`. See [Batch size](./push-ingestion.md#tamanho-do-lote).

## What can be lost {#o-que-pode-se-perder}

| Situation | Loss |
|---|---|
| CentralOps down or internet out | None, until the queue fills up |
| Queue full | Over TCP, none: the device waits. Over UDP, whatever exceeds the limit |
| Server powered off suddenly | About 1 second of events |
| Agent restarting | Over UDP, whatever arrives in that interval |

After an outage, the same batch may be sent again. CentralOps recognizes the repeat and drops it.

On our test bench, with 1 CPU, the agent received 10,000 events per second over UDP and lost 0.01%. It used 10% of the CPU and 60 MB of memory.

## Troubleshooting {#solução-de-problemas}

The agent's own messages are in Portuguese.

| Symptom | What to do |
|---|---|
| The service does not start and mentions `Assertion failed` | It is not enrolled. Run `enroll`. |
| `address already in use` | Another program uses port 514, almost always `rsyslog`. Find it with `sudo ss -lunp 'sport = :514'`. Turn off its reception or change the agent's port. |
| `código inválido, vencido ou já usado` (code invalid, expired, or already used) | Generate another code on the screen and repeat `enroll`. |
| The certificate is not from a known CA | Use `--ca-file`. See [Settings](#ajustar). |
| `este servidor já foi o agente ...` (this server was already another agent) | The server still holds another agent's queue. The message has the commands to delete it. Whatever was not sent is lost. |
| The agent is **Online** but the log does not show up | Look at **Unregistered origins**. If the IP is there, [register the source](#passo-4-cadastrar-cada-equipamento). If it is not, the log does not reach the server: check the firewall and the IP set on the device. |
| `o CentralOps recusou este agente` (CentralOps refused this agent) | It was revoked, or the code was used on another server. Generate another one and run `enroll`. The events are still stored. |
| The log warns that the UDP buffer is smaller than requested | Check `sysctl net.core.rmem_max`. The package sets it to 8 MiB. In a container, set it on the host. |

## Verify the package {#conferir-o-pacote}

Each version comes with a signed `SHA256SUMS`. With [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) installed, also download `SHA256SUMS` and `SHA256SUMS.sigstore.json` and run:

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json \
  --certificate-identity-regexp '^https://github.com/SEGARK-oficial/centralops-agent/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
sha256sum --check --ignore-missing SHA256SUMS
```

The code is open: [SEGARK-oficial/centralops-agent](https://github.com/SEGARK-oficial/centralops-agent).

## Through the API {#pela-api}

Administrators only. See [Authentication](../api/authentication.md).

| Route | What it does |
|---|---|
| `GET /api/agents` | Lists the agents |
| `POST /api/agents` | Creates one and returns the enrollment code |
| `GET`, `PATCH`, `DELETE /api/agents/{id}` | Reads, changes, and deletes |
| `POST /api/agents/{id}/enroll-code` | Generates a new code |
| `POST /api/agents/{id}/revoke` | Revokes |

## Next steps {#próximos-passos}

- [Syslog receiver](./syslog-receiver.md): content classification, time zone, and testing a line.
- [Fortinet FortiGate](./fortinet-fortigate.md): step by step for the device.
- [Routes](../outputs/routing.md): choose where the events go.
