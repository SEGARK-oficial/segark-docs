---
sidebar_position: 4
title: Integration credentials and secrets
description: How CentralOps encrypts integration credentials at rest, how to check which ones are configured, and how to replace a compromised secret.
---

# Integration credentials and secrets

Every integration connected to CentralOps (Sophos, Wazuh, etc.) needs credentials to collect events: API keys, client secrets, OAuth tokens, or passwords. CentralOps stores these credentials encrypted and never shows the real value on screen — you only see that the secret exists and when it was last updated.

**Audience**: platform administrator.

## When to use {#quando-usar}

| Scenario | What to do |
|---------|-------------|
| A Sophos Client Secret leaked in a chat channel and needs to be invalidated | Generate a new credential in the vendor's console and replace the secret on the integration's edit screen (see below). |
| During a SOC audit you need to confirm which integrations have a credential configured and when they were updated | Use the integration list in **Collect -> Integrations** to check the credential state. |
| An analyst reports that an integration stopped collecting right after a password change at the vendor | Edit the integration and re-enter the updated credential; CentralOps tests the connection before saving. |

## How your credentials are protected {#como-suas-credenciais-ficam-protegidas}

You don't need to configure anything for this to happen. The platform handles protection automatically:

- All integration credentials are **encrypted at rest** by the platform.
- The real value **never appears in the interface** — not even for the administrator. You only see that the secret exists and the date of the last update.
- If someone tries to tamper with the stored value, it is rejected instead of being used.
- Passwords of **platform users** are handled differently from integration credentials: they use a one-way hash (they cannot be recovered by anyone, not even the administrator) and can only be **reset** — see **Administration -> Users**.

:::info[Infrastructure configuration]
How the platform's encryption key is generated, stored, and rotated is defined by the infrastructure team at deploy time. If you need to change or rotate it, talk to the platform administrator. None of this is done through the interface.
:::

## Which data is encrypted {#quais-dados-são-criptografados}

The sensitive fields of each integration are protected, both in the columns of the `integrations` table and in the **centralized `integration_credentials` store**:

| Field | Storage | Example |
|-------|---------------|---------|
| **Integration secrets (F1b+)** | `integration_credentials.secret_ref` | Client Secret, API Key, OAuth Token, API Password |
| **Destination secrets** | `destination.secret_ref` | Splunk HEC Token, AWS Access Key, Kafka Key |
| **Identity (SSO)** | `identity_config.entra_client_secret` | Microsoft Entra ID client secret |
| **Email** | `email_config.smtp_password` | Platform SMTP password |
| **Legacy columns** (deprecated) | `integrations.{client_secret, manager_api_username, ...}` | Sophos/Wazuh pre-F1b (now NULL in most cases) |

## Check which integrations have credentials {#conferir-quais-integrações-têm-credenciais}

1. Go to the **Collect -> Integrations** menu.
2. The list shows each integration and its connection state.
3. For each integration you can tell whether the credential is configured and when it was last updated.

You will never see the secret's value — only the indication that it exists. This is intentional: credential values are never displayed in the interface.

## Replace a compromised secret {#substituir-um-segredo-comprometido}

Use this procedure whenever a credential leaks or needs to be renewed (for example, a Client Secret that appeared in a chat channel).

1. **In the vendor's console**, generate a new credential (e.g., a new Client Secret in Sophos). This invalidates the old credential at the source.
2. In CentralOps, go to **Collect -> Integrations** and open the affected integration.
3. Use the **edit** option for the integration.
4. Enter the new secret in the edit form.
5. Save.

What CentralOps does when you save:

- Encrypts the new credential and stores it at rest.
- Tests the connection with the vendor using the new secret.
- If the test passes, the old credential is replaced. If the test fails, the previous credential is kept so collection doesn't go down.

:::tip[Best practice]
Never share vendor credentials by chat or email. Always register them directly through the integration's edit form — that way they are encrypted from the start and never travel in plain text.
:::

## Encryption key rotation {#rotação-de-chave-de-criptografia}

When the infrastructure team rotates the encryption key (KMS provider):

1. All the fields listed above are **re-encrypted automatically** with no downtime.
2. The `scripts/reencrypt_secrets.py` script (P0) re-encrypts:
   - `integration_credentials.secret_ref`
   - `destination.secret_ref` (new pluggable destinations)
   - `identity_config.entra_client_secret` (Entra ID)
   - `email_config.smtp_password` (SMTP)
   - Legacy columns in `integrations` (if any)

If an operator **does not run `reencrypt_secrets.py`** after changing the KMS key:
- Secrets encrypted with the OLD key become **unreadable** with the NEW key.
- Collections and destinations stop with a decryption error.
- ⚠️ **Critical:** always run the re-encrypt as part of the rotation plan.

Technical details are in the `scripts/reencrypt_secrets.py` script.

## Compliance (LGPD / GDPR and PCI DSS) {#conformidade-lgpd--gdpr-e-pci-dss}

For audit purposes, it is worth noting that:

- Integration credentials are **encrypted at rest** (all the columns above).
- The credential value is **never displayed** in the interface.
- Credential changes and related administrative actions are recorded in the **History** (menu **Overview -> History**).
- If Vault is active (Phase 2+), each secret read appears in the **Vault audit log** with the service identity and timestamp.

The technical details of the encryption standard used by the platform are defined by the infrastructure team at deploy time. If an auditor requests this technical evidence, talk to the platform administrator.

## Next steps {#próximos-passos}

- **Routing and destinations?** See [Routing](../outputs/routing.md).
- **Audit and history?** See [History and audit](../operations/history-audit.md).
- **LGPD compliance?** See [LGPD and GDPR](../compliance/lgpd-gdpr.md).
