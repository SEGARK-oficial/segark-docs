---
sidebar_position: 9
title: "Destination: OTLP"
description: Send normalized events (OCSF) to OpenTelemetry-compatible observability backends such as Grafana, Datadog, Honeycomb or SigNoz.
---

# Destination: OTLP

The **OTLP** destination sends CentralOps's already-normalized events to any **OpenTelemetry**-compatible observability backend (OTLP/HTTP). This is how you integrate the platform with tools such as Grafana, Datadog, Honeycomb, SigNoz or Jaeger without intermediate collectors.

Destinations are configured by the platform administrator, in the **Route → Destinations** menu. Anyone without an admin profile does not see that screen, but any analyst can follow the health of destinations once they are created.

---

## When to use {#quando-usar}

- **Centralize security events in the SOC's observability dashboard.** Your team already lives in Grafana or Datadog for infrastructure metrics and logs. Sending CentralOps events to the same backend puts security alerts next to operations data, without switching tools.
- **Correlate security events with application telemetry.** By sending events to an OpenTelemetry backend, the team can cross-reference a suspicious access attempt with traces and metrics from the same time window during an investigation.
- **Forward to a layer the infrastructure team already maintains.** The infrastructure team already operates an OpenTelemetry collector that distributes data to other systems. You just point the CentralOps destination at the address they give you, and events follow the existing path.

---

## What you need before you start {#o-que-você-precisa-antes-de-começar}

Ask the observability backend owner (or the infrastructure team) for the information below:

- **Destination address (endpoint)** — the full URL events will be sent to, normally ending in `/v1/logs`. Example: `https://otel.exemplo.com:4318/v1/logs`.
- **Authentication token** (if required) — some backends ask for a token to accept data.
- **Identification attributes** (optional) — labels such as `service.name` or `deployment.environment` that help identify the events' origin at the destination.

**Compatible backends:** Grafana, OpenTelemetry Collector, Datadog, Honeycomb, SigNoz, Jaeger and any receiver that accepts OTLP/HTTP.

---

## How to configure the destination {#como-configurar-o-destino}

All the steps below are done in the interface, in the **Route → Destinations** menu (visible to administrators only).

1. **Open the registration form.** In **Route → Destinations**, use the action to add a new destination.
2. **Choose the type.** Select the **OTLP/HTTP (OpenTelemetry)** type and continue.
3. **Fill in the fields** (see the table below).
4. **Test the connection.** Use the test connection button. CentralOps sends a test event to the address you entered; if the backend responds successfully, the connection is valid.
5. **Save.** When you save, the destination becomes active and events start being sent.

### Form fields {#campos-do-formulário}

| Field | Required | What to fill in |
|-------|-------------|-----------------|
| **Name** | Yes | A name to identify the destination (e.g., `OTel - Produção`). |
| **Endpoint** | Yes | The destination's full address, including the `/v1/logs` path (e.g., `https://otel.exemplo.com:4318/v1/logs`). |
| **Headers** | No | Extra headers the backend requires, in the format indicated in the field (e.g., customer identification). |
| **Resource attributes** | No | Identification labels such as `service.name` or `deployment.environment`. |
| **Validate TLS** | No | Keeps HTTPS certificate verification (enabled by default). Disable only if the backend uses its own certificate without a trusted chain. |

**Token authentication:** if the backend requires a token, choose the option to use a stored secret during creation. CentralOps adds the token to the request automatically; manual headers never replace this authentication.

:::note[Own-CA certificate]
If your backend uses its own certificate authority (CA), the corresponding certificate is installed by the infrastructure team at deploy time. If you need this, talk to the platform administrator — there is no certificate upload in the interface.
:::

---

## What is sent to the destination {#o-que-é-enviado-para-o-destino}

Each normalized event becomes a log record in OpenTelemetry format. CentralOps does this conversion automatically:

| Event information | Becomes, at the destination |
|----------------------|------------------|
| Severity | Equivalent severity level in the OpenTelemetry standard. |
| Event date/time | The record's timestamp. |
| Message | The log record's body (text). |
| Event identifier | A tracking attribute, so you can find the same event later. |
| Other normalized fields | Record attributes, preserved as key and value. |

You do not need to configure this mapping: it happens transparently for any OTLP destination.

---

## What this destination guarantees {#o-que-esse-destino-garante}

| Feature | Available | Note |
|---------|------------|------------|
| Sending over HTTPS (TLS) | Yes | Encrypted communication with certificate verification. |
| Batch sending | Yes | Events are grouped and sent in blocks, which improves performance. |
| Connection test | Yes | Through the test connection button on the registration screen. |
| Automatic resend on failure | Yes | If the destination responds with a temporary error (rate limit or unavailability), CentralOps tries again a few times before giving up. |
| Duplicate removal | No | The OTLP protocol does not remove duplicates. Use the event identifier to deduplicate in the backend itself, if you need to. |
| Retroactive erasure (LGPD/GDPR) | No | OTLP does not guarantee removal of events already delivered to the destination. |

---

## Monitor and troubleshoot {#acompanhar-e-resolver-problemas}

Once the destination is active, follow delivery on the **Route → Destinations** screen and in **Overview → Pipeline health**. When a destination shows errors, the status is visible there — you need no external tool to diagnose it.

The table below lists the most common situations and what to do **in the interface**:

| Symptom | What it usually means | What to do |
|---------|--------------------------|-----------|
| Connection failure / destination unreachable | The address is incorrect or the backend is not reachable over the network. | Confirm with the infrastructure team that the address you entered is correct and reachable, and review the **Endpoint** field in the destination's registration. |
| Authentication error | The token expired or is invalid. | Generate a new token in the observability backend and update the destination's secret in its registration. |
| Address rejected by the destination | The **Endpoint** is missing the expected path (e.g., the `/v1/logs` is missing). | Edit the destination and confirm the address includes the full path given by the backend. |
| Rate limit reached | The backend is receiving too many events and asked to slow down. | CentralOps slows down and retries on its own. If it persists, ask the backend owner to raise the limit. |
| Destination unavailable or restarting | The backend is temporarily down. | CentralOps will resend automatically. Follow the status on the **Destinations** screen; if it does not return to normal, notify the team that operates the backend. |
| Event too large | The batch or an individual event exceeds the limit the backend accepts. | Ask the backend owner to raise the accepted size limit. |
| Certificate error (TLS) | The backend's certificate is not trusted by CentralOps. | If it is your organization's own certificate, it must be installed by the infrastructure team. Talk to the platform administrator. |

In all these cases, CentralOps keeps undelivered events in a **retry queue**, so nothing is lost while the destination is unavailable.

---

## Integration examples {#exemplos-de-integração}

### Grafana {#grafana}

1. In Grafana, get the OTLP address and generate an access token (in Grafana's connection settings).
2. In CentralOps, in **Route → Destinations**, create an OTLP destination with that address and token.
3. Events start appearing in Grafana's logs view.

### Datadog {#datadog}

1. In Datadog, generate an API key (in organization settings → API keys).
2. Confirm with Datadog what the current OTLP address for log ingestion is — this address changes by region and ingestion method, so always use what is in Datadog's current documentation.
3. In CentralOps, create an OTLP destination with the address and key you were given.
4. Events appear in Datadog's logs section.

### OpenTelemetry collector maintained by infrastructure {#coletor-opentelemetry-mantido-pela-infraestrutura}

When the infrastructure team already operates an OpenTelemetry collector that distributes data to other systems (for example, a data lake or a SIEM), you just need to point the destination at it:

1. Ask the infrastructure team for the collector's address (something like `http://otel-collector:4318/v1/logs`).
2. In CentralOps, create an OTLP destination with that address.
3. From then on, the collector takes care of distributing events to wherever infrastructure has already configured.

---

## Next steps {#próximos-passos}

- **Follow delivery:** see the [Dashboard](../operations/dashboard.md) and the **Overview → Pipeline health** screen.
- **Configure other destinations:** see the [Destinations overview](./overview.md).
