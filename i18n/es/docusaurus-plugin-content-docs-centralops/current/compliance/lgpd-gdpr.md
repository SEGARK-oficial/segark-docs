---
sidebar_position: 2
title: LGPD / GDPR — Derecho al olvido
description: "Cumple con LGPD y GDPR en CentralOps: borra todos los datos de una organización (derecho al olvido) y enmascara datos personales por ruta antes del envío."
---

# LGPD / GDPR — Derecho al olvido y minimización de datos

CentralOps ofrece dos herramientas para cumplir con LGPD y GDPR desde la propia interfaz: **borrar todos los datos de una organización** (derecho al olvido) y **enmascarar campos personales antes de entregarlos a un destino externo** (minimización de datos).

**Quién puede usarlas**: solo los administradores de la plataforma.

## Cuándo usar {#quando-usar}

| Escenario | Herramienta |
|---------|------------|
| Un cliente canceló el contrato y pidió borrar todo lo que existe sobre él. | Derecho al olvido (borrar la organización). |
| Recibiste una solicitud formal de eliminación (GDPR art. 17) de un titular de datos. | Derecho al olvido (borrar la organización). |
| Necesitas enviar eventos completos a tu lago de datos, pero el equipo del SIEM no debe ver correos, IPs ni documentos personales. | Enmascaramiento de datos personales por ruta. |

---

## Parte 1 — Enmascarar datos personales por ruta (minimización) {#parte-1--mascarar-dados-pessoais-por-rota-minimização}

La LGPD (art. 6) y el GDPR piden que los datos personales sean "adecuados, pertinentes y limitados a lo necesario" para cada finalidad. No todo destino necesita recibir correo, IP o documento en texto abierto. Con el enmascaramiento por ruta, el **mismo evento** sale completo hacia un destino y enmascarado hacia otro.

Esto se configura mediante una **regla de enmascaramiento** dentro de cada ruta. El evento original guardado en CentralOps nunca se modifica — el enmascaramiento ocurre solo en la copia entregada al destino de esa ruta.

### Cómo configurar {#como-configurar}

1. Ve a **Enruta → Rutas**.
2. Abre la ruta que entrega al destino que debe recibir datos enmascarados (por ejemplo, la ruta del SIEM).
3. En la configuración de la ruta, agrega las reglas de enmascaramiento. Para cada campo personal, elige:

| Tipo de enmascaramiento | Qué hace | Cuándo usar |
|----------------------|-----------|-------------|
| **Ocultar** | Reemplaza el valor completo por un marcador fijo. El destino no ve nada del original. | Correos, documentos, cualquier campo que el destino no necesite correlacionar. |
| **Seudonimizar** | Transforma el valor en un código fijo. El destino logra correlacionar eventos del mismo titular sin ver el valor real. | Cuando el analista necesita agrupar eventos por "misma persona", pero no puede ver quién es. |
| **Parcial** | Revela solo un pedazo del valor (por ejemplo, los dos primeros grupos de una IP: `192.168.x.x`). | IPs e identificadores donde un prefijo ya basta para la investigación. |
| **Eliminar campo** | Borra el campo por completo de la entrega. | Campos sensibles que el destino ni siquiera debe saber que existieron. |

4. Guarda la ruta. A partir de ahí, todo evento que salga por esa ruta se enmascara antes de la entrega.

### Buenas prácticas {#boas-práticas}

- **Deja un destino sin enmascaramiento** (por ejemplo, la ruta del lago de datos) y aplica el enmascaramiento **solo** en la ruta del SIEM. Así preservas el dato crudo donde lo necesitas y proteges el destino que no debe verlo.
- El enmascaramiento nunca altera los metadatos internos del evento (los campos que CentralOps usa para enrutamiento y auditoría). Solo enmascaras los campos del contenido del evento.
- Si una regla no puede aplicarse con seguridad a un valor, CentralOps oculta el campo por completo en lugar de arriesgarse a filtrar el original.

> **Ejemplo práctico**: en la ruta del SIEM, configura el correo del usuario como **Seudonimizar** y la IP de origen como **Parcial** (mantener 2 grupos). El analista del SIEM sigue pudiendo agrupar intentos de login de la misma persona y ver la subred de origen, sin ver nunca el correo real ni la IP completa. En la ruta del lago de datos, no configures ninguna regla — allí el evento llega completo.

---

## Parte 2 — Derecho al olvido (borrar una organización) {#parte-2--direito-ao-esquecimento-apagar-uma-organização}

Cuando un cliente pide la eliminación de sus datos, borras **toda la organización** en CentralOps. La eliminación remueve los datos internos de la plataforma y, cuando el destino externo lo permite, dispara también la remoción en los destinos.

> **Atención**: la eliminación es **irreversible**. Los datos borrados no pueden recuperarse sin un backup externo (que es responsabilidad del equipo de infraestructura, fuera de CentralOps).

### Antes de empezar {#antes-de-começar}

- [ ] Ten la **solicitud de eliminación por escrito** del cliente (correo o formulario).
- [ ] Ten un **motivo documentado** ("contrato cancelado", "solicitud de eliminación GDPR", etc.) — se registra en la auditoría.
- [ ] Confirma con el equipo de infraestructura si se hizo un **backup**, en caso de que aún necesites los datos.

### Paso a paso {#passo-a-passo}

1. **Abre la organización.** Ve a **Administración → Organizaciones** y ubica la organización que vas a borrar.
2. **Inicia la solicitud de eliminación.** Dentro de la organización, activa la opción de borrar/expurgar los datos. Aparece un aviso de confirmación que informa que la acción es irreversible y lista lo que se removerá (eventos, rutas, destinos, usuarios y mapeos).
3. **Confirma las condiciones.** Marca que tienes backup (si corresponde) y que notificaste al cliente.
4. **Escribe la confirmación exacta.** Para evitar una eliminación accidental, el sistema te pide escribir una frase de confirmación exactamente como se muestra (incluyendo el identificador de la organización). Si escribes mal, la operación se cancela por seguridad.
5. **Indica el motivo.** Completa el motivo de la eliminación — queda registrado en el log de auditoría.
6. **Confirma el expurgo.** Al confirmar, CentralOps crea un **trabajo de eliminación** que se ejecuta en segundo plano.

### Qué sucede durante la eliminación {#o-que-acontece-durante-a-exclusão}

El trabajo de eliminación pasa por los estados **pendiente → en ejecución → concluido** (o **parcial**, si algún destino externo no pudo limpiarse). Cada trabajo recibe un **identificador propio** para que lo sigas.

Durante la ejecución, CentralOps remueve **todos** los datos de la organización dentro de la plataforma, incluyendo:

- Integraciones y collectors (Sophos, Wazuh, etc.).
- Mapeos de normalización y su historial de versiones.
- Rutas de enrutamiento y sus reglas de enmascaramiento.
- Destinos configurados y los vínculos con identificadores externos.
- Eventos de entrada, eventos normalizados y eventos en cuarentena.
- La cola de reenvío (eventos que fallaron en la entrega).
- Registros de auditoría de enrutamiento y de envío, y el historial general.
- Usuarios de la organización y la propia organización.
- Datos temporales en memoria (cursores, caché, programaciones).

### Remoción en los destinos externos {#remoção-nos-destinos-externos}

Cuando el destino lo permite, el trabajo de eliminación también **dispara la remoción de los datos ya entregados** al destino. El comportamiento depende del tipo de destino:

| Destino | ¿Remoción automática? | Qué necesitas hacer |
|---------|---------------------|--------------------------|
| **Elastic** | Sí. CentralOps remueve los datos de la organización. | Nada — se hace automáticamente. |
| **S3 / lago de datos** | Sí. CentralOps remueve los objetos de la organización. | Nada — se hace automáticamente. |
| **Splunk** | No. Splunk no tiene remoción masiva por organización. | Borra manualmente en Splunk mediante las políticas de retención. |
| **Microsoft Sentinel** | No. La retención la controla el workspace. | Borra manualmente en Sentinel mediante las políticas de retención. |
| **Kafka** | No. La retención es por tópico. | Ajusta la retención (TTL) del tópico junto con el equipo responsable de Kafka. |
| **OTLP / tracing** | No. La retención es del backend de tracing (Jaeger, Tempo, etc.). | Ajusta la retención en el backend de tracing. |

Cuando todos los destinos pudieron limpiarse, el trabajo termina como **concluido**. Si algún destino no admite remoción automática (Splunk, Sentinel, Kafka, OTLP) o no estaba disponible, el trabajo termina como **parcial** — y debes hacer la limpieza manual en esos destinos.

### Qué NO se borra — y por qué {#o-que-não-é-apagado--e-por-quê}

- **Log de auditoría de la eliminación**: cada eliminación genera un comprobante que **sobrevive** a la remoción de los datos. Es la prueba legal de que la eliminación se ejecutó (quién la pidió, cuándo, motivo y qué se removió). Puedes descargarlo en la pantalla de detalles del trabajo de eliminación.
- **Backups externos**: los backups hechos por el equipo de infraestructura quedan fuera del control de CentralOps. Si la solicitud exige borrar también los backups, trátalo con el equipo de infraestructura.

---

## Seguir y confirmar la eliminación {#acompanhar-e-confirmar-a-exclusão}

Sigue el avance en la pantalla de detalles del trabajo de eliminación, dentro de **Administración → Organizaciones**. Allí ves:

- El **estado** actual (pendiente, en ejecución, concluido o parcial).
- El **progreso** de las etapas (cuáles ya terminaron).
- El **resultado por destino** (cuántos registros se removieron en cada destino y cuáles exigen limpieza manual).

> La visualización de progreso en tiempo real y la lista consolidada de trabajos de eliminación están en evolución. El comportamiento exacto de la pantalla puede variar según la versión de la plataforma.

### Descargar el comprobante de eliminación {#baixar-o-comprovante-de-exclusão}

En la pantalla de detalles del trabajo, descarga el **log de auditoría de la eliminación**. Resume quién lo solicitó, cuándo, el motivo, cuántos registros se borraron y el resultado en cada destino. Guarda ese archivo para fines de compliance y como prueba de ejecución.

### SLA de eliminación {#sla-de-exclusão}

- El trabajo comienza apenas haya capacidad de procesamiento en segundo plano — normalmente en menos de 1 hora.
- Los datos borrados son **irrecuperables** sin un backup externo.

---

## Casos de uso detallados {#casos-de-uso-detalhados}

### El cliente cancela el contrato {#cliente-cancela-o-contrato}

1. Documenta la solicitud (guarda el correo del cliente).
2. Ve a **Administración → Organizaciones** y abre la organización.
3. Inicia la solicitud de eliminación y sigue el paso a paso de confirmación.
4. Espera la conclusión (normalmente menos de 1 hora).
5. Revisa el resultado por destino en la pantalla del trabajo.
6. Descarga el log de auditoría de la eliminación.
7. Responde al cliente confirmando la eliminación y adjunta el comprobante.

### Solicitud de eliminación GDPR (art. 17) {#pedido-de-exclusão-gdpr-art-17}

1. Confirma si el titular corresponde a una organización completa.
2. Si es así, borra la organización con el paso a paso de arriba.
3. Si el titular es solo una persona dentro de una organización con varias personas, habla con el administrador de la plataforma antes de continuar — la separación de un único titular dentro de una organización todavía está en evolución.
4. Revisa el resultado por destino. Si queda **parcial**, haz la limpieza manual en los destinos que no admiten remoción automática (Splunk, Sentinel, Kafka, OTLP).
5. Informa al equipo de compliance sobre las eventuales acciones manuales pendientes.

### Minimización — SIEM enmascarado, lago de datos completo {#minimização--siem-mascarado-lago-de-dados-completo}

1. En **Enruta → Rutas**, crea o abre la ruta del SIEM y configura las reglas de enmascaramiento (por ejemplo, seudonimizar el correo y enmascarar parcialmente la IP).
2. Mantén la ruta del lago de datos **sin** reglas de enmascaramiento.
3. Resultado: el lago recibe correo e IP completos; el SIEM recibe el correo seudonimizado y la IP parcial.

---

## Solución de problemas {#solução-de-problemas}

### El trabajo de eliminación quedó detenido por mucho tiempo {#o-trabalho-de-exclusão-ficou-parado-por-muito-tempo}

- Espera algunos minutos: las eliminaciones con muchos eventos pueden tardar.
- Si sigue detenido, habla con el administrador de la plataforma para que verifique el procesamiento en segundo plano.

### La organización no se borró por completo {#a-organização-não-foi-totalmente-apagada}

- Verifica si el trabajo terminó como **parcial**.
- Mira en el resultado por destino si algún destino quedó con fallas (por ejemplo, Elastic o S3 no disponible en ese momento).
- Vuelve a ejecutar el trabajo de eliminación cuando el destino regrese, o haz la limpieza manual en el destino.

### Los datos todavía aparecen en Splunk o en Sentinel {#os-dados-ainda-aparecem-no-splunk-ou-no-sentinel}

Esto es esperado: Splunk y Sentinel no ofrecen remoción automática por organización.

1. En el log de auditoría de la eliminación, confirma que el destino aparece marcado como sin remoción automática.
2. Borra manualmente mediante la política de retención del propio destino (Splunk o Sentinel).
3. Informa al equipo de compliance de que la limpieza del destino externo se hizo manualmente.

---

## Checklist de compliance {#checklist-de-compliance}

- [ ] Solicitud de eliminación documentada (correo, formulario, etc.).
- [ ] Backup hecho antes, si es necesario (con el equipo de infraestructura).
- [ ] Trabajo de eliminación concluido (estado concluido o parcial).
- [ ] Log de auditoría de la eliminación descargado y guardado.
- [ ] Resultado por destino revisado.
- [ ] Destinos sin remoción automática (Splunk, Sentinel, Kafka, OTLP) limpiados manualmente, si corresponde.
- [ ] Cliente notificado de la conclusión.
- [ ] Equipo de compliance informado.

## Próximos pasos {#próximos-passos}

- **¿Configurar la retención de datos?** Consulta [Retención](./retention.md).
- **¿Gestionar rutas y enmascaramiento?** Consulta [Enrutamiento](../outputs/routing.md).
- **¿Gestionar destinos?** Consulta [Destinos](../outputs/destinations.md).
- **¿Gestionar organizaciones?** Consulta [Organizaciones](../administration/organizations.md).
- **¿Consultar la auditoría?** Consulta [Historial](../operations/history-audit.md).
