---
sidebar_position: 4
title: Credenciales y secretos de las integraciones
description: Cómo CentralOps cifra en reposo las credenciales de las integraciones, cómo verificar cuáles están configuradas y cómo reemplazar un secreto comprometido.
---

# Credenciales y secretos de las integraciones

Toda integración conectada a CentralOps (Sophos, Wazuh, etc.) necesita credenciales para recolectar eventos: claves de API, secretos de cliente, tokens OAuth o contraseñas. CentralOps guarda esas credenciales cifradas y nunca muestra el valor real en pantalla: solo ves que el secreto existe y cuándo fue actualizado por última vez.

**Público**: administrador de la plataforma.

## Cuándo usarlo {#quando-usar}

| Escenario | Qué hacer |
|---------|-------------|
| Un Client Secret de Sophos se filtró en un canal de chat y necesita ser invalidado | Genera una credencial nueva en el panel del proveedor y reemplaza el secreto desde la pantalla de edición de la integración (ver abajo). |
| Durante una auditoría de SOC necesitas confirmar qué integraciones tienen credencial configurada y cuándo fueron actualizadas | Usa la lista de integraciones en **Recolecta -> Integraciones** para verificar el estado de las credenciales. |
| Un analista reporta que una integración dejó de recolectar justo después de cambiar una contraseña en el proveedor | Edita la integración y vuelve a guardar la credencial actualizada; CentralOps prueba la conexión antes de guardar. |

## Cómo quedan protegidas tus credenciales {#como-suas-credenciais-ficam-protegidas}

No necesitas configurar nada para que esto ocurra. La plataforma se encarga de la protección automáticamente:

- Todas las credenciales de integración están **cifradas en reposo** por la plataforma.
- El valor real **nunca aparece en la interfaz**, ni siquiera para el administrador. Solo ves que el secreto existe y la fecha de la última actualización.
- Si alguien intenta alterar el valor almacenado, este se rechaza en lugar de usarse.
- Las contraseñas de los **usuarios de la plataforma** se tratan de forma distinta a las credenciales de integración: usan un resumen (hash) de un solo sentido (nadie puede recuperarlas, ni siquiera el administrador) y solo pueden **restablecerse**; consulta **Administración -> Usuarios**.

:::info[Configuración de infraestructura]
La forma en que se genera, almacena y rota la clave de cifrado de la plataforma la define el equipo de infraestructura al momento del deploy. Si necesitas modificarla o rotarla, habla con el administrador de la plataforma. Nada de esto se hace desde la interfaz.
:::

## Qué datos se cifran {#quais-dados-são-criptografados}

Los campos sensibles de cada integración están protegidos, tanto en las columnas de la tabla `integrations` como en el **store centralizado `integration_credentials`**:

| Campo | Almacenamiento | Ejemplo |
|-------|---------------|---------|
| **Secretos de integración (F1b+)** | `integration_credentials.secret_ref` | Client Secret, API Key, Token OAuth, Contraseña de API |
| **Secretos de destino** | `destination.secret_ref` | Token Splunk HEC, AWS Access Key, Clave de Kafka |
| **Identidad (SSO)** | `identity_config.entra_client_secret` | Microsoft Entra ID client secret |
| **Email** | `email_config.smtp_password` | Contraseña SMTP de la plataforma |
| **Columnas legadas** (obsoletas) | `integrations.{client_secret, manager_api_username, ...}` | Sophos/Wazuh pre-F1b (hoy NULL en su mayoría) |

## Verificar qué integraciones tienen credenciales {#conferir-quais-integrações-têm-credenciais}

1. Accede al menú **Recolecta -> Integraciones**.
2. La lista muestra cada integración y su estado de conexión.
3. Para cada integración puedes identificar si la credencial está configurada y cuándo fue actualizada por última vez.

Nunca verás el valor del secreto, solo la indicación de que existe. Esto es intencional: los valores de las credenciales jamás se muestran en la interfaz.

## Reemplazar un secreto comprometido {#substituir-um-segredo-comprometido}

Usa este procedimiento siempre que una credencial se filtre o deba renovarse (por ejemplo, un Client Secret que apareció en un canal de chat).

1. **En el panel del proveedor**, genera una credencial nueva (ej.: un nuevo Client Secret en Sophos). Esto invalida la credencial antigua en el origen.
2. En CentralOps, accede a **Recolecta -> Integraciones** y abre la integración afectada.
3. Usa la opción de **editar** la integración.
4. Completa el nuevo secreto en el formulario de edición.
5. Guarda.

Lo que hace CentralOps al guardar:

- Cifra la nueva credencial y la guarda en reposo.
- Prueba la conexión con el proveedor usando el nuevo secreto.
- Si la prueba pasa, la credencial antigua se reemplaza. Si la prueba falla, se mantiene la credencial anterior para no tumbar la recolección.

:::tip[Buena práctica]
Nunca compartas credenciales de proveedor por chat o correo electrónico. Regístralas siempre directamente desde el formulario de edición de la integración: así ya entran cifradas y nunca viajan en texto plano.
:::

## Rotación de la clave de cifrado {#rotação-de-chave-de-criptografia}

Cuando el equipo de infraestructura rota la clave de cifrado (KMS provider):

1. Todos los campos listados arriba se **vuelven a cifrar automáticamente** sin downtime.
2. El script `scripts/reencrypt_secrets.py` (P0) vuelve a cifrar:
   - `integration_credentials.secret_ref`
   - `destination.secret_ref` (nuevos destinos pluggable)
   - `identity_config.entra_client_secret` (Entra ID)
   - `email_config.smtp_password` (SMTP)
   - Columnas legadas en `integrations` (si las hay)

Si un operador **no ejecuta `reencrypt_secrets.py`** después de cambiar la clave del KMS:
- Los secretos cifrados con la clave ANTIGUA quedan **ilegibles** con la clave NUEVA.
- Las recolecciones y los destinos se detienen con un error de descifrado.
- ⚠️ **Crítico:** ejecuta siempre el re-encrypt como parte del plan de rotación.

Detalles técnicos en el script `scripts/reencrypt_secrets.py`.

## Cumplimiento (LGPD / GDPR y PCI DSS) {#conformidade-lgpd--gdpr-e-pci-dss}

Para fines de auditoría, conviene registrar que:

- Las credenciales de integración están **cifradas en reposo** (todas las columnas anteriores).
- El valor de las credenciales **nunca se muestra** en la interfaz.
- Los cambios de credencial y las acciones administrativas relacionadas quedan registrados en el **Historial** (menú **Visión general -> Historial**).
- Si Vault está activo (Fase 2+), cada lectura de secreto aparece en el **Vault audit log** con la identidad del servicio y el timestamp.

Los detalles técnicos del estándar de cifrado que usa la plataforma los define el equipo de infraestructura en el deploy. Si un auditor solicita esas evidencias técnicas, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿Enrutamiento y destinos?** Consulta [Enrutamiento](../outputs/routing.md).
- **¿Auditoría e historial?** Consulta [Historial y auditoría](../operations/history-audit.md).
- **¿Cumplimiento LGPD?** Consulta [LGPD y GDPR](../compliance/lgpd-gdpr.md).
