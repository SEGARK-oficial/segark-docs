---
sidebar_position: 6
title: "Destino externo fuera de línea"
description: "Cómo identificar y recuperar un destino (Splunk, Elasticsearch, S3, Sentinel, Kafka, OTLP) que dejó de recibir eventos, usando la interfaz de CentralOps"
---

# Destino externo fuera de línea

Cuando un destino externo deja de recibir eventos, CentralOps deja de entregarle los datos, activa la **protección contra destino inestable** y **estaciona** los lotes: esperan en el data-plane y salen solos, en orden, cuando el destino vuelve. Los eventos que el destino **rechaza definitivamente** (credencial inválida, formato que no acepta) van a la **cola de reenvío**. Esta página explica cómo reconocer esta situación en la interfaz, descubrir la causa y volver a poner el destino en línea.

> La configuración de destinos solo aparece para los administradores de la plataforma, en el menú **Enruta → Destinos**.

## Cuándo usar {#quando-usar}

Usa esta página cuando notes cualquiera de estas señales en la interfaz:

- Un destino aparece con un **badge rojo** ("no disponible") o amarillo ("degradado") en la pantalla **Enruta → Destinos**.
- La pestaña **Salud** del destino muestra el aviso **Esperando que el destino vuelva** (lotes estacionados).
- La **cola de reenvío** de un destino (Splunk, Elasticsearch, S3, Sentinel, Kafka u OTLP) está creciendo: el destino está rechazando eventos.
- El botón de **probar conexión** del destino falla.

Escenarios reales de SOC:

| Escenario | Qué observas |
| --- | --- |
| Splunk deja de aceptar eventos de madrugada porque el token expiró | Badge rojo en el destino Splunk, cola de reenvío subiendo, rechazos de tipo "autenticación" |
| El clúster Elasticsearch se sobrecarga en un pico de alertas | Destino degradado, latencia alta, aviso de lotes estacionados hasta que pueda con la carga |
| El equipo de nube renombra la regla de recolección (DCR) de Sentinel | Destino no disponible, rechazos de tipo "regla de recolección inválida" |

## Paso 1 — Confirma el fallo en la interfaz {#passo-1--confirme-a-falha-na-interface}

1. Abre **Enruta → Destinos**.
2. Haz clic en el destino con problemas.
3. Mira el **estado de salud** del destino. Los estados posibles son:

| Estado | Significado |
| --- | --- |
| Saludable | El destino responde y los eventos fluyen normalmente. |
| Degradado | Hay eventos acumulándose en la cola de reenvío en las últimas 24 h, pero el destino aún responde en parte. |
| No disponible | Se activó la protección contra destino inestable: CentralOps dejó de intentar entregar y está estacionando los lotes, que salen solos cuando el destino vuelve. |

4. Usa el botón de **probar conexión** del destino. Si la prueba falla, anota el tipo de error mostrado: indica la causa y orienta la corrección en las secciones de abajo.

## Paso 2 — Identifica el tipo de error {#passo-2--identifique-o-tipo-de-erro}

Si el destino está **rechazando** eventos, estos están en la **cola de reenvío**: ábrela y mira qué tipo de rechazo predomina. Si está **fuera de línea o lento** (tiempo agotado, conexión rechazada), la cola queda vacía y el aviso **Esperando que el destino vuelva** aparece en la pestaña **Salud**; usa la **prueba de conexión** para ver el error. Los tipos más comunes y la acción correspondiente:

| Tipo de rechazo | Causa probable | Acción |
| --- | --- | --- |
| Autenticación | Credencial (token, clave, usuario/contraseña) expirada o inválida | Rota la credencial del destino (Paso 3). |
| Exceso de solicitudes | El destino está recibiendo más de lo que aguanta | Reduce la velocidad de envío del destino (Paso 3). |
| Tiempo de respuesta agotado | El destino o la red está lento/no disponible | Verifica la disponibilidad del destino con el equipo responsable. |
| Carga demasiado grande | Los lotes de eventos superan el límite que acepta el destino | Reduce la velocidad de envío o ajusta el límite del destino. |
| Formato/esquema rechazado | El formato de los eventos no coincide con el esperado por el destino | Ajusta el mapeo (menú **Normaliza → Mapeos**) y revisa la salud del pipeline. |

## Paso 3 — Corrige según el tipo de destino {#passo-3--corrija-conforme-o-tipo-de-destino}

Todas las correcciones de abajo se hacen en la pantalla del destino, en **Enruta → Destinos**. Selecciona el destino y edita la configuración indicada.

### Credencial expirada (cualquier destino) {#credencial-expirada-qualquer-destino}

Este es el caso más común cuando el rechazo es de **autenticación**.

1. Abre el destino en **Enruta → Destinos**.
2. Ve al área de **credenciales** del destino.
3. Usa la opción de **rotar/actualizar credencial** y pega el nuevo valor (token de Splunk, clave de acceso de AWS, usuario y contraseña de Kafka, etc.).
4. Guarda y usa el botón de **probar conexión** para confirmar.

### Exceso de solicitudes o tiempo agotado {#excesso-de-requisições-ou-tempo-esgotado}

Cuando el destino está sobrecargado (rechazos por **exceso de solicitudes**, **tiempo agotado** o **carga demasiado grande**):

1. Abre el destino en **Enruta → Destinos** y edítalo.
2. Reduce la **velocidad de envío** (número de envíos simultáneos) del destino a un valor menor.
3. Guarda y prueba de nuevo. Aumenta la velocidad poco a poco cuando el destino se estabilice.

### Splunk {#splunk}

- Errores comunes: autenticación, tiempo de respuesta agotado, fallo al confirmar la recepción.
- Si el rechazo es de **autenticación**, genera un nuevo token en Splunk y actualiza la credencial del destino (pasos de arriba).
- Verifica en el campo de dirección del destino que la URL de Splunk sea correcta (sin barra al final).
- Si los rechazos son por sobrecarga, reduce la velocidad de envío.

### Elasticsearch / OpenSearch {#elasticsearch--opensearch}

- Errores comunes: autenticación, exceso de solicitudes, formato/esquema rechazado.
- Si la credencial expiró, rótala en el destino.
- En caso de **exceso de solicitudes**, reduce la velocidad de envío.
- En caso de **formato/esquema rechazado**, verifica el mapeo en **Normaliza → Mapeos** y la salud del pipeline en **Visión general → Salud del pipeline**. Si el clúster tiene un problema de índice, contacta al equipo responsable de Elasticsearch.

### S3 {#s3}

- Errores comunes: autenticación (credenciales de acceso), tiempo agotado, carga demasiado grande.
- Si la credencial expiró, rota la clave de acceso en el destino.
- Si hay un bloqueo de permisos (el destino no puede escribir en el bucket), los permisos del bucket se definen en el proveedor de nube. Contacta al equipo responsable de la cuenta de nube.

### Azure Sentinel {#azure-sentinel}

- Errores comunes: autenticación, regla de recolección (DCR) inválida, tiempo agotado.
- CentralOps renueva el acceso automáticamente. Si el fallo de autenticación persiste, revisa en el destino la dirección y la regla de recolección configuradas.
- Si el rechazo es de **regla de recolección inválida**, la regla puede haber sido renombrada o eliminada en el portal de Azure:
  1. Pide al equipo de nube que confirme, en el portal de Azure, que la regla de recolección existe y está habilitada, y que proporcione el identificador actualizado.
  2. En **Enruta → Destinos**, edita el destino Sentinel, actualiza el identificador de la regla de recolección y guarda.

### Kafka {#kafka}

- Errores comunes: autenticación (SASL), broker no disponible, esquema incompatible.
- Si el rechazo es de **autenticación**, edita el destino Kafka y verifica que el mecanismo de autenticación coincida con el del broker; rota usuario y contraseña si es necesario.
- Si el tópico no existe en Kafka o el esquema es incompatible, la creación del tópico y el registro del esquema se hacen del lado de Kafka. Contacta al equipo responsable de Kafka.

### OTLP (OpenTelemetry) {#otlp-opentelemetry}

- Errores comunes: tiempo agotado, formato inválido, certificado/TLS.
- En caso de **tiempo agotado**, reduce la velocidad de envío del destino.
- Los problemas de certificado (TLS) con certificados propios o cadenas personalizadas dependen de una configuración hecha en el servidor. **Esta configuración la define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.**

## Paso 4 — Prueba y sigue la recuperación {#passo-4--teste-e-acompanhe-a-recuperação}

1. Usa el botón de **probar conexión** del destino. Si pasa, el destino está respondiendo de nuevo.
2. Sigue el destino durante unos minutos en **Enruta → Destinos**:
   - El estado debe volver a **saludable**.
   - El aviso **Esperando que el destino vuelva** desaparece cuando sale el último lote estacionado. No hay nada que hacer: salen solos, en el orden en que llegaron.
   - Si el destino rechazó eventos durante el problema (credencial, formato), reprocesa la **cola de reenvío** después de corregir la causa (consulta [Cola de reenvío](./dlq-and-destination-delivery.md)).

> **Cómo funciona la protección contra destino inestable:** tras algunos fallos seguidos, CentralOps deja de intentar entregar y estaciona los lotes, en lugar de insistir y sobrecargar el destino. Pasado un corto período de espera, hace un intento de prueba. Si pasa, vuelve a entregar normalmente y los lotes estacionados salen; si falla, espera un poco más antes de intentarlo de nuevo. Por eso, después de corregir la causa, la recuperación puede tardar algunos minutos hasta el siguiente intento de prueba. Un destino fuera de línea no retiene a los otros: cada uno espera y vuelve por su cuenta.

## Cuánto esperan los lotes {#quanto-tempo-os-lotes-esperam}

Los lotes estacionados se guardan por **7 días** (por defecto). Pasado ese plazo, el data-plane los borra y los eventos se pierden. Para un destino que va a estar fuera por más tiempo, pide al administrador de la plataforma que aumente la retención del estacionamiento (`KAFKA_PARKED_RETENTION_MS`) antes del plazo, o que apague las rutas que apuntan a él.

### Si la cola de espera baja despacio {#se-a-fila-de-espera-cai-devagar}

CentralOps junta los lotes del mismo destino y de la misma organización en una sola solicitud, y mantiene hasta cuatro solicitudes al mismo tiempo. Si aun así la cola no baja, el destino recibe más de lo que logra grabar. En este orden:

1. Averigua en el destino por qué tarda cada solicitud.
2. Si aguanta más, aumenta `KAFKA_PARKED_INFLIGHT_PER_PARTITION`.
3. Para ganar tiempo, aumenta `KAFKA_PARKED_RETENTION_MS`.

Los valores predeterminados están en [Configuración](../deployment/configuration.md#data-plane-dedupe-e-estacionamento). Un destino configurado para entregar en orden sigue recibiendo una solicitud por vez.

## Prevención {#prevenção}

Para reducir la posibilidad de que un destino caiga sin aviso:

- **Prueba la conexión periódicamente.** Usa el botón de **probar conexión** en **Enruta → Destinos** de vez en cuando, especialmente en destinos cuyas credenciales expiran (tokens de corta duración, claves rotadas por el equipo de nube).
- **Monitorea el estacionamiento y la cola de reenvío.** En **Enruta → Destinos**, el aviso **Esperando que el destino vuelva** y una cola de reenvío que sube son las primeras señales de un destino con problemas.
- **Activa las alertas listas.** Dos de ellas tratan de la cola de espera: **lotes esperando hace 30 minutos** (aviso) y **lote esperando hace más de 5 días** (crítica, porque a los 7 días se borra). Consulta [Alertas listas](../operations/observability.md#alertas-prontos).
- **Sigue la salud del pipeline.** La pantalla **Visión general → Salud del pipeline** muestra la salud general de la entrega y ayuda a identificar destinos degradados antes de una caída completa.
- **Mantén las credenciales al día.** Acuerda con los equipos dueños de los destinos (Splunk, nube, Kafka) un aviso antes de rotar credenciales, para rotar la credencial en CentralOps en la misma ventana.

> La consola todavía no envía notificaciones. Para recibirlas por correo, Telegram o Teams, usa el Alertmanager que viene con el stack de observabilidad.

## Cuándo escalar {#quando-escalar}

Escala si, después de corregir la causa y probar, el destino sigue no disponible, el aviso de lotes estacionados no desaparece o la cola de reenvío no se drena:

1. **Reúne evidencias desde la interfaz:**
   - El estado del destino y el resultado de la **prueba de conexión**.
   - El tipo de rechazo predominante en la **cola de reenvío** (una captura de pantalla ayuda).
   - Identificación del destino (nombre y tipo).
2. **Contacta al equipo dueño del destino:**
   - Splunk: equipo responsable de Splunk.
   - Elasticsearch / OpenSearch: equipo de base de datos o infraestructura.
   - S3 / Sentinel / Kafka: equipo de nube o de operaciones.
3. **Contacta al administrador de la plataforma** si la causa parece estar en la propia entrega de CentralOps (por ejemplo, todos los destinos del mismo tipo cayeron al mismo tiempo) o si la corrección exige un cambio de configuración hecho en el deploy.
