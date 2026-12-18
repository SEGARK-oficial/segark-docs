---
sidebar_position: 3
title: Configuración de la plataforma
description: Dónde el administrador configura colectores, destinos, rutas, login con Microsoft Entra, captura en vivo y secretos en CentralOps, todo desde la interfaz web.
---

# Configuración de la plataforma

La configuración de CentralOps se hace en pantallas separadas, cada una con su propia función: recolección de eventos, destinos de salida, reglas de enrutamiento e identidad (login). Esta página explica qué hace cada pantalla y cómo opera el administrador con ella.

**Público**: solo administradores de la plataforma. Todas las acciones descritas aquí se hacen desde la interfaz web — nunca necesitas terminal ni comandos.

## Cuándo usarla {#quando-usar}

- **Conectar un SIEM nuevo**: acabas de contratar un Splunk (o Elastic, S3, Sentinel) y quieres que los eventos empiecen a llegar allí, sin detener el envío actual a Wazuh.
- **Separar datos sensibles**: necesitas enviar logs de endpoint al equipo de detección y, al mismo tiempo, una copia anonimizada (sin PII) a un data lake, cumpliendo LGPD/GDPR.
- **Habilitar el login corporativo**: el SOC dejará de usar contraseñas locales y pasará a entrar con la cuenta Microsoft de la empresa (Microsoft 365 / Entra).

## Dónde está cada cosa {#onde-fica-cada-coisa}

No existe una única pantalla "Configuración" que reúna todo. Cada área tiene su propio lugar en el menú lateral:

| Qué quieres hacer | Adónde ir (menú lateral) |
|-----------------------|------------------------|
| Configurar la recolección y el envío de los eventos | **Recolecta → Colectores** |
| Registrar adónde van los eventos (SIEM, lake, etc.) | **Enruta → Destinos** |
| Definir las reglas de quién recibe qué | **Enruta → Rutas** |
| Ver el flujo de los datos de extremo a extremo | **Enruta → Flujo de datos** |
| Configurar el login corporativo (Microsoft) | **Administración → Configuraciones** |
| Inspeccionar en vivo lo que entra y sale, evento por evento | **Administración → Configuraciones → Captura en vivo** |

Las pantallas **Destinos**, **Rutas** y **Flujo de datos** solo aparecen para los administradores.

## Colectores — recolección y envío {#coletores--coleta-e-envio}

En la pantalla **Recolecta → Colectores** controlas cómo CentralOps recibe los eventos de las integraciones y cómo los entrega al destino principal.

Lo que puedes ajustar en esta pantalla:

| Parámetro | Qué significa |
|-----------|-----------------|
| Dirección y puerto de salida | Adónde se envía el flujo principal (normalmente tu Wazuh). |
| Conexión segura (TLS) | Activa el cifrado en el transporte de los eventos. |
| Modo de envío | **Directo** (envío continuo al destino), **archivo local** (escribe en disco como respaldo) o **ambos** (redundancia). |
| Tamaño del lote e intervalo | Cuántos eventos agrupar antes de enviar y cada cuánto tiempo. |
| Eliminación de duplicados | Por cuánto tiempo los eventos idénticos se consideran repetidos y se descartan. |
| Límites de tasa por proveedor | Cuántos eventos por minuto puede enviar cada integración (Sophos, Microsoft Defender, NinjaOne, etc.). |

Estos parámetros valen para la recolección en su conjunto. Para probar el camino de **salida** (dirección, puerto, TLS de un destino), usa el botón **Probar** en la pantalla de Destinos, que sondea el destino configurado.

:::note[Límites de tasa]
Los límites de tasa por proveedor tienen un valor predeterminado definido por el equipo de infraestructura en el momento del despliegue. Si necesitas un límite diferente, habla con el administrador de la plataforma.
:::

## Destinos — adónde van los eventos {#destinos--para-onde-os-eventos-vão}

En la pantalla **Enruta → Destinos** registras cada lugar que recibirá los eventos. Un destino es una salida: un SIEM, un lake, una cola o un colector de observabilidad.

Tipos de destino disponibles hoy:

| Tipo | Uso típico |
|------|-----------|
| Syslog (formato moderno o heredado) | Enviar a un SIEM o concentrador que habla Syslog. |
| Archivo JSON Lines | Escribir eventos en un archivo (local o en S3). |
| Splunk | Enviar mediante el HTTP Event Collector de Splunk. |
| Elasticsearch | Indexar mediante la Bulk API. |
| Amazon S3 / MinIO | Archivar en un bucket de objetos. |
| Microsoft Sentinel | Enviar a la tabla de Sentinel. |
| Apache Kafka | Publicar en un tópico de Kafka. |
| OpenTelemetry (OTLP) | Reenviar logs/traces/métricas a un colector OTel. |

### Cómo registrar un destino {#como-cadastrar-um-destino}

1. Ve a **Enruta → Destinos** y abre el formulario de nuevo destino.
2. Elige el tipo (Splunk, S3, etc.). Los campos cambian según el tipo.
3. Completa dirección, credenciales y demás opciones.
4. Usa el botón de **probar conexión** — hace un envío de prueba en vivo, sin guardar.
5. Guarda cuando la prueba pase.

**Las credenciales quedan protegidas**: los tokens, claves de API y secretos que informas nunca se muestran de vuelta en la pantalla ni en los registros. La pantalla muestra solo un indicador de **configurado / no configurado** para que sepas si la credencial ya está guardada.

**Ruta automática**: al crear un destino, CentralOps genera automáticamente una regla que envía todo hacia él. Puedes refinar esa regla después en la pantalla de **Rutas**.

Para detalles de cada tipo de destino, consulta [Destinos](../outputs/destinations.md).

## Enrutamiento — quién recibe qué {#roteamento--quem-recebe-o-quê}

En la pantalla **Enruta → Rutas** defines las reglas que deciden a qué destinos va cada evento. Las reglas se evalúan en orden, de arriba hacia abajo, y gana la primera que coincide.

Cada regla tiene:

| Campo | Qué hace |
|-------|-----------|
| Orden (prioridad) | Define quién se evalúa primero. |
| Condición | El criterio de coincidencia (p. ej.: por proveedor, tipo de evento, IP de origen). |
| Acción | **Enviar** al destino, **descartar** el evento, o **copiar** a varios destinos (envío simultáneo). |
| Destinos | La lista de destinos que reciben el evento cuando la regla coincide. |
| Detener o continuar | Si la regla termina la evaluación o deja que el evento siga hacia las siguientes (envío simultáneo a varios destinos). |
| Anonimización (PII) | Enmascarar, seudonimizar o eliminar campos sensibles antes de la entrega. |

**Red de seguridad (catch-all que tú configuras)**: el catch-all no está fijo en ningún producto — lo defines tú. Hay dos formas, y cualquier destino (Elastic, S3, Splunk, Sentinel, syslog, Wazuh…) puede asumir el papel: una **regla atrapa-todo** (condición vacía, menor prioridad) o marcar un **destino como predeterminado**. Si un evento no coincide con ninguna regla y no hay catch-all configurado, **no desaparece ni va a un destino oculto**: cae en la cola de reenvío (DLQ) con el motivo `unrouted`, visible y reprocesable después de que crees la regla atrapa-todo o marques un destino como predeterminado.

### Caso de uso: copia anonimizada a un lake {#caso-de-uso-cópia-anonimizada-para-um-lake}

1. Crea el destino del lake en **Enruta → Destinos** (por ejemplo, un bucket S3).
2. En **Enruta → Rutas**, crea una regla que copie los eventos de endpoint a ese destino.
3. En la propia regla, activa la anonimización para enmascarar los campos sensibles (PII) antes de la entrega.
4. Los mismos eventos siguen yendo, íntegros, a tu SIEM principal mediante la regla correspondiente (o mediante el catch-all que configuraste como destino predeterminado).

**Anonimización de PII**: cuando activas la anonimización, los campos sensibles se enmascaran antes de salir, cumpliendo LGPD/GDPR. La protección es "a prueba de fallas": si la anonimización no puede aplicarse con seguridad, el evento no sale en texto plano — cae en la regla final y sigue íntegro solo hacia el destino predeterminado. Si la pantalla se niega a guardar una regla con anonimización, es señal de que esa funcionalidad no está habilitada en este entorno; en ese caso, habla con el administrador de la plataforma.

### Validar antes de aplicar {#validar-antes-de-aplicar}

Antes de activar una regla nueva, usa la función de **simulación** en la pantalla de Rutas: muestra a qué destinos iría un evento de ejemplo, sin entregar de verdad. Si algo sale mal después, la pantalla también permite revertir el último cambio.

Para más detalles, consulta [Enrutamiento](../outputs/routing.md), [Simulación de enrutamiento](../outputs/routing-dry-run.md) y [Anonimización de PII](../outputs/pii-redaction.md).

## Identidad y login corporativo (Microsoft Entra) {#identidade-e-login-corporativo-microsoft-entra}

En la pantalla **Administración → Configuraciones** el administrador habilita el login con la cuenta Microsoft de la empresa (Microsoft 365 / Entra), en lugar de contraseñas locales.

Lo que informas en esta pantalla:

| Campo | Qué es |
|-------|---------|
| Identificador del tenant y de la aplicación | Los datos del registro de CentralOps en Entra. |
| Secreto de la aplicación | La credencial de la app. Queda cifrada y nunca se muestra de vuelta — la pantalla muestra solo **configurado / no configurado**. |
| Mapeo de roles | Qué grupos de Entra se convierten en administrador, ingeniero, etc. dentro de CentralOps. |
| Rol predeterminado | Qué rol recibe un usuario si no cae en ningún grupo mapeado. |

**Probar la conexión**: la pantalla tiene una acción para validar la configuración con Entra al instante, confirmando que el tenant, la aplicación y el secreto son correctos antes de habilitar el login para todos.

**Cómo queda para el usuario**: con el login corporativo habilitado, la pantalla de entrada pasa a ofrecer la opción "Entrar con Microsoft".

**Sincronizar usuarios de Entra**: la importación automática de usuarios desde Microsoft Entra está en el roadmap y aún no está disponible para uso general. Por ahora, administra las cuentas en **Administración → Usuarios**.

## Captura en vivo (diagnóstico de entrega) {#captura-ao-vivo-diagnóstico-de-entrega}

En la pestaña **Administración → Configuraciones → Captura en vivo** grabas, durante una ventana definida, una muestra del tráfico real que pasa por el pipeline. La sesión **expira sola** al final de la ventana — no queda grabando olvidada.

Para cada evento la pantalla muestra el payload **tal como lo envió el proveedor** y **tal como se está entregando** (ya normalizado), además del **resultado**: entregado, descartado por regla, sin ruta, en cuarentena — y también **suprimido** y **muestreado hacia fuera**, que no aparecen en los contadores de evento de la regla (Coincidieron / Enviados / Descartados) — de ellos solo el volumen agregado, en bytes, aparece en la tarjeta **Reducción de volumen y costo** del Flujo de datos. Es el camino para responder "¿por qué este evento no llegó a mi SIEM?" sin depender del log del servidor.

La sesión puede descargarse en **CSV** o **NDJSON**, con los datos personales enmascarados por defecto. La pantalla y la exportación son **exclusivas del administrador**.

Detalles de uso, límites y privacidad en [Captura en vivo](../operations/live-capture.md).

## Secretos y cifrado (visión del administrador) {#segredos-e-criptografia-visão-do-administrador}

CentralOps guarda todas las credenciales sensibles (tokens de destino, secretos de SSO) cifradas. **No** administras claves de cifrado desde la interfaz — lo que ves en las pantallas es solo el indicador de **configurado / no configurado** junto a cada credencial, que muestra si ya se guardó de forma segura.

La elección del mecanismo de cifrado (bóveda local o un servicio de claves corporativo como HashiCorp Vault) y la clave maestra de la plataforma las define el equipo de infraestructura en el momento del despliegue. No hay, ni debe haber, una opción de "rotar la clave maestra" en la interfaz — es una operación de infraestructura.

:::note
La configuración del cifrado, de la clave maestra de la plataforma y de la bóveda de secretos la define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarla, habla con el administrador de la plataforma.
:::

## Sesión y seguridad de acceso {#sessão-e-segurança-de-acesso}

El tiempo de expiración de la sesión (logout por inactividad), las protecciones de cookie y el bloqueo temporal tras varios intentos de login fallidos los define el equipo de infraestructura en el momento del despliegue. No hay ajuste de estas opciones desde la interfaz.

:::note
Estas configuraciones las define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarlas, habla con el administrador de la plataforma.
:::

## Problemas comunes {#problemas-comuns}

| Síntoma | Qué verificar desde la interfaz |
|---------|-------------------------------|
| Un destino no está recibiendo eventos | En **Enruta → Rutas**, confirma que existe una regla que envía a ese destino y que está activa. Usa la **simulación** para ver adónde iría un evento de ejemplo. |
| No puedo guardar una regla con anonimización de PII | Esa funcionalidad no está habilitada en este entorno. Habla con el administrador de la plataforma. |
| La prueba de conexión de un destino falla | Revisa dirección, puerto y credenciales en el formulario del destino. Usa el botón de **probar conexión** para repetir la prueba. |
| El login con Microsoft no aparece en la pantalla de entrada | En **Administración → Configuraciones**, confirma que la identidad está habilitada y que la prueba de conexión con Entra pasó. |
| La plataforma está caída o devolviendo errores internos | Indica un problema de infraestructura. Habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **Administrar usuarios y roles** → [Usuarios](./users-and-roles.md)
- **Administrar organizaciones** → [Organizaciones](./organizations.md)
- **Eliminación de datos (LGPD)** → [Cumplimiento: LGPD/GDPR](../compliance/lgpd-gdpr.md)
- **Seguir la salud y la observabilidad del flujo** → [Observabilidad](../outputs/observability.md)
