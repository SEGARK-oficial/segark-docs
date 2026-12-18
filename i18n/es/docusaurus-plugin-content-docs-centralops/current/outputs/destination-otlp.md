---
sidebar_position: 9
title: "Destino: OTLP"
description: Envía eventos normalizados (OCSF) a backends de observabilidad compatibles con OpenTelemetry, como Grafana, Datadog, Honeycomb o SigNoz.
---

# Destino: OTLP

El destino **OTLP** envía los eventos ya normalizados de CentralOps a cualquier backend de observabilidad compatible con **OpenTelemetry** (OTLP/HTTP). Así integras la plataforma con herramientas como Grafana, Datadog, Honeycomb, SigNoz o Jaeger sin necesidad de recolectores intermediarios.

La configuración de destinos la hace el administrador de la plataforma, en el menú **Enruta → Destinos**. Quien no tiene perfil de admin no ve esa pantalla, pero cualquier analista puede seguir la salud de los destinos una vez creados.

---

## Cuándo usarlo {#quando-usar}

- **Centralizar eventos de seguridad en el panel de observabilidad del SOC.** Tu equipo ya vive en Grafana o Datadog para métricas y logs de infraestructura. Enviar los eventos de CentralOps al mismo backend pone las alertas de seguridad junto a los datos de operación, sin cambiar de herramienta.
- **Correlacionar eventos de seguridad con telemetría de aplicación.** Al enviar los eventos a un backend OpenTelemetry, el equipo puede cruzar un intento de acceso sospechoso con traces y métricas de la misma ventana de tiempo durante una investigación.
- **Reenviar a una capa que la infraestructura ya mantiene.** El equipo de infraestructura ya opera un recolector OpenTelemetry que distribuye datos a otros sistemas. Solo apuntas el destino de CentralOps a la dirección que te indique y los eventos siguen el camino ya existente.

---

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Pide al responsable del backend de observabilidad (o al equipo de infraestructura) la información de abajo:

- **Dirección del destino (endpoint)** — la URL completa a la que se enviarán los eventos, normalmente terminada en `/v1/logs`. Ejemplo: `https://otel.exemplo.com:4318/v1/logs`.
- **Token de autenticación** (si se exige) — algunos backends piden un token para aceptar los datos.
- **Atributos de identificación** (opcional) — etiquetas como `service.name` o `deployment.environment` que ayudan a identificar el origen de los eventos en el destino.

**Backends compatibles:** Grafana, OpenTelemetry Collector, Datadog, Honeycomb, SigNoz, Jaeger y cualquier receptor que acepte OTLP/HTTP.

---

## Cómo configurar el destino {#como-configurar-o-destino}

Todos los pasos de abajo se hacen en la interfaz, en el menú **Enruta → Destinos** (visible solo para administradores).

1. **Abrir el registro.** En **Enruta → Destinos**, usa la acción de agregar un nuevo destino.
2. **Elegir el tipo.** Selecciona el tipo **OTLP/HTTP (OpenTelemetry)** y avanza.
3. **Completar los campos** (mira la tabla de abajo).
4. **Probar la conexión.** Usa el botón de probar conexión. CentralOps envía un evento de prueba a la dirección indicada; si el backend responde con éxito, la conexión es válida.
5. **Guardar.** Al guardar, el destino queda activo y los eventos comienzan a enviarse.

### Campos del formulario {#campos-do-formulário}

| Campo | Obligatorio | Qué completar |
|-------|-------------|-----------------|
| **Nombre** | Sí | Un nombre para identificar el destino (ej: `OTel - Produção`). |
| **Endpoint** | Sí | La dirección completa del destino, incluida la ruta `/v1/logs` (ej: `https://otel.exemplo.com:4318/v1/logs`). |
| **Headers** | No | Encabezados adicionales que exija el backend, en el formato indicado en el campo (ej: identificación de cliente). |
| **Atributos de recurso** | No | Etiquetas de identificación como `service.name` o `deployment.environment`. |
| **Validar TLS** | No | Mantiene la verificación del certificado HTTPS (viene activada por defecto). Desactívala solo si el backend usa un certificado propio sin cadena de confianza. |

**Autenticación por token:** si el backend exige un token, elige la opción de usar un secreto almacenado durante la creación. CentralOps agrega el token automáticamente en la solicitud; los encabezados manuales nunca reemplazan esa autenticación.

:::note[Certificado de CA propia]
Si tu backend usa una autoridad certificadora (CA) propia, el certificado correspondiente lo instala el equipo de infraestructura en el momento del despliegue. Si lo necesitas, habla con el administrador de la plataforma: no hay carga de certificados desde la interfaz.
:::

---

## Qué se envía al destino {#o-que-é-enviado-para-o-destino}

Cada evento normalizado se convierte en un registro de log en formato OpenTelemetry. CentralOps hace esta conversión automáticamente:

| Información del evento | Se convierte, en el destino, en |
|----------------------|------------------|
| Severidad | Nivel de severidad equivalente en el estándar OpenTelemetry. |
| Fecha/hora del evento | Marca de tiempo del registro. |
| Mensaje | Cuerpo (texto) del registro de log. |
| Identificador del evento | Atributo de rastreo, para localizar el mismo evento después. |
| Demás campos normalizados | Atributos del registro, preservados como clave y valor. |

No hace falta configurar este mapeo: ocurre de forma transparente para cualquier destino OTLP.

---

## Qué garantiza este destino {#o-que-esse-destino-garante}

| Recurso | Disponible | Observación |
|---------|------------|------------|
| Envío por HTTPS (TLS) | Sí | Comunicación cifrada con verificación de certificado. |
| Envío en lotes | Sí | Los eventos se agrupan y se envían en bloques, lo que mejora el rendimiento. |
| Prueba de conexión | Sí | Con el botón de probar conexión en la pantalla de registro. |
| Reenvío automático ante fallas | Sí | Si el destino responde con un error temporal (límite de tasa o indisponibilidad), CentralOps lo intenta de nuevo algunas veces antes de rendirse. |
| Eliminación de duplicados | No | El protocolo OTLP no elimina duplicados. Usa el identificador del evento para deduplicar en el propio backend, si lo necesitas. |
| Borrado retroactivo (LGPD/GDPR) | No | OTLP no garantiza la eliminación de eventos ya entregados en el destino. |

---

## Seguimiento y resolución de problemas {#acompanhar-e-resolver-problemas}

Cuando el destino está activo, sigue la entrega en la pantalla de **Enruta → Destinos** y en **Visión general → Salud del pipeline**. Cuando un destino presenta errores, el estado queda visible allí: no necesitas ninguna herramienta externa para diagnosticar.

La tabla de abajo lista las situaciones más comunes y qué hacer **desde la interfaz**:

| Síntoma | Qué suele significar | Qué hacer |
|---------|--------------------------|-----------|
| Falla de conexión / destino inaccesible | La dirección es incorrecta o el backend no es accesible por la red. | Confirma con el equipo de infraestructura que la dirección indicada es correcta y accesible, y revisa el campo **Endpoint** en el registro del destino. |
| Error de autenticación | El token venció o es inválido. | Genera un nuevo token en el backend de observabilidad y actualiza el secreto del destino en el registro. |
| Dirección rechazada por el destino | El **Endpoint** no tiene la ruta esperada (ej: falta el `/v1/logs`). | Edita el destino y confirma que la dirección incluye la ruta completa indicada por el backend. |
| Límite de tasa alcanzado | El backend está recibiendo demasiados eventos y pidió reducir el ritmo. | CentralOps reduce el ritmo y reintenta por sí solo. Si persiste, pide al responsable del backend que aumente el límite. |
| Destino no disponible o reiniciándose | El backend está temporalmente fuera de línea. | CentralOps reenviará automáticamente. Sigue el estado en la pantalla de **Destinos**; si no se normaliza, avisa al equipo que opera el backend. |
| Evento demasiado grande | El lote o un evento individual supera el límite aceptado por el backend. | Pide al responsable del backend que aumente el límite de tamaño aceptado. |
| Error de certificado (TLS) | El certificado del backend no es confiable para CentralOps. | Si es un certificado propio de tu organización, debe instalarlo el equipo de infraestructura. Habla con el administrador de la plataforma. |

En todos estos casos, CentralOps mantiene los eventos no entregados en una **cola de reenvío**, así que no se pierde nada mientras el destino esté no disponible.

---

## Ejemplos de integración {#exemplos-de-integração}

### Grafana {#grafana}

1. En Grafana, obtén la dirección OTLP y genera un token de acceso (en las configuraciones de conexiones de Grafana).
2. En CentralOps, en **Enruta → Destinos**, crea un destino OTLP con esa dirección y token.
3. Los eventos empiezan a aparecer en la visualización de logs de Grafana.

### Datadog {#datadog}

1. En Datadog, genera una clave de API (en configuraciones de la organización → claves de API).
2. Confirma con Datadog cuál es la dirección OTLP actual para la ingesta de logs: esa dirección cambia según la región y el método de ingesta, así que usa siempre la que figure en la documentación vigente de Datadog.
3. En CentralOps, crea un destino OTLP con la dirección y la clave indicadas.
4. Los eventos aparecen en la sección de logs de Datadog.

### Recolector OpenTelemetry mantenido por la infraestructura {#coletor-opentelemetry-mantido-pela-infraestrutura}

Cuando el equipo de infraestructura ya opera un recolector OpenTelemetry que distribuye datos a otros sistemas (por ejemplo, un data lake o un SIEM), solo necesitas apuntar el destino hacia él:

1. Pide al equipo de infraestructura la dirección del recolector (algo como `http://otel-collector:4318/v1/logs`).
2. En CentralOps, crea un destino OTLP con esa dirección.
3. A partir de ahí, el recolector se encarga de distribuir los eventos hacia donde la infraestructura ya lo configuró.

---

## Próximos pasos {#próximos-passos}

- **Seguir la entrega:** mira el [Dashboard](../operations/dashboard.md) y la pantalla de **Visión general → Salud del pipeline**.
- **Configurar otros destinos:** mira la [visión general de Destinos](./overview.md).
