---
sidebar_position: 3
title: Platform configuration
description: Where the administrator configures collectors, destinations, routes, Microsoft Entra login, live capture, and secrets in CentralOps, all through the web interface.
---

# Platform configuration

CentralOps configuration is done on separate screens, each with its own function: event collection, output destinations, routing rules, and identity (login). This page explains what each screen does and how the administrator operates through it.

**Audience**: platform administrators only. All the actions described here are done through the web interface — you never need a terminal or commands.

## When to use {#quando-usar}

- **Connect a new SIEM**: you just bought Splunk (or Elastic, S3, Sentinel) and want events to start arriving there, without stopping the current delivery to Wazuh.
- **Separate sensitive data**: you need to send endpoint logs to the detection team and, at the same time, an anonymized copy (without PII) to a data lake, meeting LGPD/GDPR.
- **Enable corporate login**: the SOC will stop using local passwords and start signing in with the company's Microsoft account (Microsoft 365 / Entra).

## Where each thing lives {#onde-fica-cada-coisa}

There is no single "Configuration" screen that brings everything together. Each area has its own place in the side menu:

| What you want to do | Where to go (side menu) |
|-----------------------|------------------------|
| Configure event collection and delivery | **Collect → Collectors** |
| Register where events go (SIEM, lake, etc.) | **Route → Destinations** |
| Define the rules for who receives what | **Route → Routes** |
| See the end-to-end data flow | **Route → Data flow** |
| Configure corporate login (Microsoft) | **Administration → Settings** |
| Inspect live what is coming in and going out, event by event | **Administration → Settings → Live capture** |

The **Destinations**, **Routes**, and **Data flow** screens only appear for administrators.

## Collectors — collection and delivery {#coletores--coleta-e-envio}

On the **Collect → Collectors** screen you control how CentralOps receives events from integrations and how it delivers them to the main destination.

What you can adjust on this screen:

| Parameter | What it means |
|-----------|-----------------|
| Output address and port | Where the main stream is sent (normally your Wazuh). |
| Secure connection (TLS) | Turns on encryption in the transport of events. |
| Delivery mode | **Direct** (continuous delivery to the destination), **local file** (writes to disk as a fallback), or **both** (redundancy). |
| Batch size and interval | How many events to group before sending and how often. |
| Duplicate removal | For how long identical events are considered repeats and discarded. |
| Rate limits per vendor | How many events per minute each integration (Sophos, Microsoft Defender, NinjaOne, etc.) can send. |

These parameters apply to collection as a whole. To test the **output** path (address, port, TLS of a destination), use the **Test** button on the Destinations screen, which probes the configured destination.

:::note[Rate limits]
Per-vendor rate limits have a default value set by the infrastructure team at deploy time. If you need a different limit, talk to the platform administrator.
:::

## Destinations — where events go {#destinos--para-onde-os-eventos-vão}

On the **Route → Destinations** screen you register each place that will receive events. A destination is an output: a SIEM, a lake, a queue, or an observability collector.

Destination types available today:

| Type | Typical use |
|------|-----------|
| Syslog (modern or legacy format) | Send to a SIEM or concentrator that speaks Syslog. |
| JSON Lines file | Write events to a file (local or in S3). |
| Splunk | Send via Splunk HTTP Event Collector. |
| Elasticsearch | Index via the Bulk API. |
| Amazon S3 / MinIO | Archive to an object bucket. |
| Microsoft Sentinel | Send to the Sentinel table. |
| Apache Kafka | Publish to a Kafka topic. |
| OpenTelemetry (OTLP) | Forward logs/traces/metrics to an OTel collector. |

### How to register a destination {#como-cadastrar-um-destino}

1. Go to **Route → Destinations** and open the new destination form.
2. Choose the type (Splunk, S3, etc.). The fields change depending on the type.
3. Fill in the address, credentials, and other options.
4. Use the **test connection** button — it makes a live proof delivery, without saving.
5. Save once the test passes.

**Credentials stay protected**: tokens, API keys, and secrets you enter are never displayed back on screen or in logs. The screen shows only a **configured / not configured** indicator so you know whether the credential is already saved.

**Automatic route**: when you create a destination, CentralOps automatically generates a rule that sends everything to it. You can refine this rule later on the **Routes** screen.

For details on each destination type, see [Destinations](../outputs/destinations.md).

## Routing — who receives what {#roteamento--quem-recebe-o-quê}

On the **Route → Routes** screen you define the rules that decide which destinations each event goes to. Rules are evaluated in order, from top to bottom, and the first one that matches wins.

Each rule has:

| Field | What it does |
|-------|-----------|
| Order (priority) | Defines which one is evaluated first. |
| Condition | The matching criterion (e.g., by vendor, event type, source IP). |
| Action | **Send** to the destination, **drop** the event, or **copy** to several destinations (simultaneous delivery). |
| Destinations | The list of destinations that receive the event when the rule matches. |
| Stop or continue | Whether the rule ends the evaluation or lets the event move on to the next ones (simultaneous delivery to several destinations). |
| Anonymization (PII) | Mask, pseudonymize, or remove sensitive fields before delivery. |

**Safety net (a catch-all that you configure)**: the catch-all is not fixed to any product — you define it. There are two ways, and any destination (Elastic, S3, Splunk, Sentinel, syslog, Wazuh…) can take on the role: a **catch-all rule** (empty condition, lowest priority) or marking a **destination as default**. If an event matches no rule and there is no catch-all configured, it **does not disappear or go to a hidden destination**: it falls into the resend queue (DLQ) with the reason `unrouted`, visible and reprocessable after you create the catch-all rule or mark a destination as default.

### Use case: anonymized copy to a lake {#caso-de-uso-cópia-anonimizada-para-um-lake}

1. Create the lake destination in **Route → Destinations** (for example, an S3 bucket).
2. In **Route → Routes**, create a rule that copies endpoint events to that destination.
3. On the rule itself, turn on anonymization to mask the sensitive fields (PII) before delivery.
4. The same events keep going, intact, to your main SIEM through the corresponding rule (or through the catch-all you configured as the default destination).

**PII anonymization**: when you turn on anonymization, sensitive fields are masked before leaving, meeting LGPD/GDPR. The protection is "fail-safe": if anonymization cannot be applied safely, the event does not go out in plain text — it falls to the final rule and goes intact only to the default destination. If the screen refuses to save a rule with anonymization, it is a sign that this feature is not enabled in this environment; in that case, talk to the platform administrator.

### Validate before applying {#validar-antes-de-aplicar}

Before activating a new rule, use the **simulation** feature on the Routes screen: it shows which destinations a sample event would go to, without actually delivering it. If something goes wrong afterward, the screen also lets you revert the last change.

For more details, see [Routing](../outputs/routing.md), [Routing simulation](../outputs/routing-dry-run.md), and [PII anonymization](../outputs/pii-redaction.md).

## Identity and corporate login (Microsoft Entra) {#identidade-e-login-corporativo-microsoft-entra}

On the **Administration → Settings** screen the administrator enables login with the company's Microsoft account (Microsoft 365 / Entra), instead of local passwords.

What you enter on this screen:

| Field | What it is |
|-------|---------|
| Tenant and application identifier | The data from CentralOps' registration in Entra. |
| Application secret | The app's credential. It is stored encrypted and never displayed back — the screen shows only **configured / not configured**. |
| Role mapping | Which Entra groups become administrator, engineer, etc. inside CentralOps. |
| Default role | Which role a user gets if they do not fall into any mapped group. |

**Test the connection**: the screen has an action to validate the configuration with Entra right away, confirming that the tenant, application, and secret are correct before enabling login for everyone.

**What it looks like for the user**: with corporate login enabled, the sign-in screen starts offering the "Sign in with Microsoft" option.

**Sync Entra users**: automatic user import from Microsoft Entra is on the roadmap and is not yet available for general use. For now, manage accounts in **Administration → Users**.

## Live capture (delivery diagnostics) {#captura-ao-vivo-diagnóstico-de-entrega}

In the **Administration → Settings → Live capture** tab you record, over a defined window, a sample of the real traffic that passes through the pipeline. The session **expires on its own** at the end of the window — it does not keep recording forgotten.

For each event the screen shows the payload **as the vendor sent it** and **as it is being delivered** (already normalized), plus the **outcome**: delivered, dropped by rule, no route, quarantined — and also **suppressed** and **sampled out**, which do not appear in the rule's event counters (Matched / Sent / Dropped) — only their aggregate volume, in bytes, appears on the **Volume & cost reduction** card of the Data flow. It is the way to answer "why did this event not reach my SIEM?" without depending on server logs.

The session can be downloaded as **CSV** or **NDJSON**, with personal data masked by default. The screen and the export are **administrator-only**.

Usage details, limits, and privacy are in [Live capture](../operations/live-capture.md).

## Secrets and encryption (administrator view) {#segredos-e-criptografia-visão-do-administrador}

CentralOps stores all sensitive credentials (destination tokens, SSO secrets) encrypted. You do **not** manage encryption keys through the interface — what you see on the screens is only the **configured / not configured** indicator next to each credential, showing whether it has already been saved securely.

The choice of encryption mechanism (local vault or a corporate key service such as HashiCorp Vault) and the platform's master key are defined by the infrastructure team at deploy time. There is not, and should not be, a "rotate master key" option in the interface — that is an infrastructure operation.

:::note
The configuration of encryption, the platform's master key, and the secrets vault is defined by the infrastructure team at deploy time. If you need to change it, talk to the platform administrator.
:::

## Session and access security {#sessão-e-segurança-de-acesso}

The session expiration time (logout on inactivity), cookie protections, and the temporary lockout after several failed login attempts are defined by the infrastructure team at deploy time. There is no adjustment of these options through the interface.

:::note
These settings are defined by the infrastructure team at deploy time. If you need to change them, talk to the platform administrator.
:::

## Common problems {#problemas-comuns}

| Symptom | What to check in the interface |
|---------|-------------------------------|
| A destination is not receiving events | In **Route → Routes**, confirm that a rule sending to that destination exists and is active. Use **simulation** to see where a sample event would go. |
| I cannot save a rule with PII anonymization | That feature is not enabled in this environment. Talk to the platform administrator. |
| A destination's connection test fails | Check the address, port, and credentials in the destination form. Use the **test connection** button to repeat the proof. |
| Microsoft login does not appear on the sign-in screen | In **Administration → Settings**, confirm that the identity is enabled and that the connection test with Entra passed. |
| The platform is down or returning internal errors | This indicates an infrastructure problem. Talk to the platform administrator. |

## Next steps {#próximos-passos}

- **Manage users and roles** → [Users](./users-and-roles.md)
- **Manage organizations** → [Organizations](./organizations.md)
- **Data deletion (LGPD)** → [Compliance: LGPD/GDPR](../compliance/lgpd-gdpr.md)
- **Monitor flow health and observability** → [Observability](../outputs/observability.md)
