---
sidebar_position: 5
title: Cola de reenvío y entrega a destinos
description: Diagnostica por qué un destino rechazó eventos, inspecciona la cola de reenvío por síntoma y reprocesa los eventos retenidos desde la interfaz, sin pérdidas.
---

# Cola de reenvío y entrega a destinos

Cuando un destino (por ejemplo Splunk, Amazon S3 o Microsoft Sentinel) **rechaza** un evento de forma definitiva — credencial inválida, formato que no acepta, evento demasiado grande —, CentralOps no lo descarta: lo guarda en la **cola de reenvío** de ese destino. Esta página muestra cómo inspeccionar esa cola, descubrir por qué falló la entrega y reprocesar los eventos desde la interfaz, sin perder nada.

:::info[Un destino caído no usa la cola de reenvío]
Cuando el destino está caído, lento o rechazando conexiones, los lotes **esperan en el estacionamiento** del data-plane y salen solos, en orden, cuando vuelve. La pestaña **Salud** del destino muestra el aviso **Esperando que el destino vuelva**, con cuántos lotes y eventos están detenidos y desde cuándo. No hay nada que reprocesar en ese caso. Consulta [Destino externo caído](./destination-down.md).
:::

:::info[Quién tiene acceso]
Las pantallas de **Destinos**, **Enrutamiento** y **Flujo de datos** solo aparecen para los administradores de la plataforma. Si no las ves en el menú, pide al administrador que realice los pasos de abajo.
:::

## Cuándo usar {#quando-usar}

Recurre a esta página cuando, en la operación del SOC, notes alguna de estas situaciones:

- **Un destino empezó a rechazar eventos.** Sentinel pasó a rechazar los eventos porque cambió la regla de recolección, o Splunk rechaza eventos demasiado grandes. Los eventos no se perdieron: quedaron en la cola de reenvío, con el motivo. Después de corregir la causa, reprocesas la cola.
- **Faltan eventos en una herramienta de búsqueda externa.** Un analista informa que las alertas de un conector dejaron de aparecer en Splunk a partir de cierta hora. Verificas la salud del destino y descubres rechazos acumulados en la cola de reenvío.
- **Se cambió una credencial o un certificado.** Un token de envío expiró y las entregas empezaron a ser rechazadas por error de autenticación. Después de que el administrador actualice la credencial, reprocesas la cola para reenviar lo que falló en ese intervalo.

## Dónde está en la interfaz {#onde-fica-na-interface}

Todo el trabajo de esta página ocurre en el menú **Enruta -> Destinos**. Abre la pantalla, ubica la tarjeta del destino en cuestión y usa las pestañas de **Salud** y de **cola de reenvío** de esa tarjeta.

> La cola de reenvío es la fase final del camino de un evento (la entrega). Es distinta de la **Cuarentena**, que captura problemas en una fase anterior (la normalización). Consulta la comparación al final de esta página.

## Síntoma 1: "Los eventos no llegaron a un destino" {#sintoma-1-eventos-não-chegaram-a-um-destino}

### Cómo diagnosticar {#como-diagnosticar}

1. Ve a **Enruta -> Destinos** y abre la tarjeta del destino.
2. En la pestaña **Salud**, revisa el estado:

| Estado | Qué significa |
|---|---|
| Sano | Conectado y entregando, sin rechazos recientes. |
| Degradado | Conectado, pero con rechazos en las últimas 24 horas. |
| Inestable | Se activó la protección contra destino inestable — el destino se está tratando como fuera de línea. |
| Apagado | El destino está desactivado y no recibe eventos. |

3. Mira el indicador de **rechazos en las últimas 24h**:
   - Si es mayor que cero, ve al **Síntoma 2** para descubrir el motivo.
   - Si es cero, pero aun así sospechas que los eventos no llegaron, verifica los puntos de abajo.

### Cuando el contador está en cero pero faltan eventos {#quando-o-contador-está-zerado-mas-faltam-eventos}

- **¿El destino está encendido?** En la pestaña **Salud**, el estado no puede ser Apagado. Si lo es, reactiva el destino (siguiente bloque).
- **¿Existe una ruta que apunte a este destino?** Ve a **Enruta -> Rutas** y confirma que hay al menos una regla que envía eventos a este destino. Sin ruta, ningún evento se reenvía y nada llega a la cola de reenvío.
- **¿Se están recolectando los eventos?** Ve a **Visión general -> Dashboard** y revisa el volumen de eventos normalizados recientes. Si la recolección en el origen se detuvo, el problema es anterior a la entrega.

### Cómo resolverlo {#como-resolver}

- **Destino apagado:** en la tarjeta del destino en **Enruta -> Destinos**, reactiva el destino con el control de activación de la propia tarjeta.
- **Sin ruta:** crea una regla en **Enruta -> Rutas** que dirija los eventos deseados a este destino.

## Síntoma 2: "Rechazos con un error específico" {#sintoma-2-rejeições-com-um-erro-específico}

### Cómo diagnosticar {#como-diagnosticar-1}

1. Ve a **Enruta -> Destinos** y abre la tarjeta del destino.
2. Abre la pestaña de la **cola de reenvío**.
3. Observa la agrupación por **tipo de error** — CentralOps clasifica cada falla en una categoría. Usa la tabla de abajo para entender la causa y el camino de solución:

| Tipo de error | Causa | Qué hacer |
|---|---|---|
| Evento demasiado grande | El evento supera el tamaño máximo aceptado por el destino — casi siempre porque el payload crudo del proveedor es enorme. | Recorta el payload crudo en el mapeo (bloque `raw_reduction`) **o** activa **Descartar el evento crudo** en la ruta de ese destino. Consulta el aviso justo debajo de la tabla. |
| Formato rechazado | El destino rechazó el formato del evento (campo con tipo inválido, estructura inesperada). | Revisa el mapeo y el formato que espera el destino. Antes de reactivar el tráfico, usa la prueba de vista previa descrita en la sección **Prevención**. |
| Autenticación | Credencial inválida o expirada. | Pide al administrador que actualice la credencial del destino. Revisa también la configuración de certificado/TLS. |
| Sin ruta (`unrouted`) | El evento no coincidió con ninguna regla de enrutamiento y no hay catch-all configurado, por lo que no tenía adónde ir. | En **Enruta -> Rutas**, crea una regla atrapa-todo (condición vacía) o marca un destino como predeterminado — cualquier destino puede asumir ese papel. Luego reprocesa la cola (Síntoma 5). Consulta [El evento fue al destino equivocado (o a ninguno)](./routing-misroute.md). |
| No clasificado | Error fuera de las categorías anteriores. | Abre el evento para ver el detalle del error y ganar contexto. |

Los problemas de red, el tiempo agotado y el destino caído **no aparecen aquí**: esos lotes esperan en el estacionamiento y salen solos (aviso **Esperando que el destino vuelva** en la pestaña **Salud**). Los registros antiguos con los tipos "Transporte", "Protección activada" o "Reintentos agotados" son de antes de ese cambio y pueden reprocesarse normalmente.

4. Haz clic en un evento de la cola para ver el contenido (ya con los datos sensibles ocultos) y el detalle específico del error.

:::warning[No uses la redacción de PII para reducir el tamaño del evento]

La redacción de PII existe para **cumplimiento**, no para control de tamaño, y es *fail-closed*: si la regla de enmascaramiento no puede aplicarse, se bloquea la entrega al destino real. Activarla para "encoger" el evento cambia un problema de tamaño por una detención de la entrega.

Para reducir el tamaño de verdad, hay dos palancas:

- **En el mapeo — vale para todos los destinos.** El bloque `raw_reduction` poda el payload crudo: `max_bytes` para blobs largos, `drop` / `keep_only` para subárboles que ya fueron extraídos al evento normalizado, `drop_nulls` para claves vacías. Consulta [Especificación del DSL](../normalization/dsl-spec.md).
- **En la ruta — vale para la entrega de esa regla (todos sus destinos).** Marca **Descartar el evento crudo**: la entrega de esa ruta va sin el bloque crudo y con el evento normalizado (OCSF) preservado. No surte efecto mientras **Proteger detección** esté activada en la ruta (es el valor por defecto) — desactiva primero la protección, de forma consciente.

El caso agudo es **Wazuh**: el `analysisd` **trunca silenciosamente** los eventos por encima de ~64 KiB (`OS_MAXSTR`) — el evento llega, pero cortado, sin ningún error que puedas notar.

Panorama de las palancas en [Reducción de volumen y costo](../outputs/reducao-de-volume.md).

:::

## Síntoma 3: "Muchos eventos en la cola de reenvío" {#sintoma-3-muitos-eventos-na-fila-de-reenvio}

### Cómo diagnosticar {#como-diagnosticar-2}

1. En **Enruta -> Destinos**, abre la tarjeta del destino.
2. En la pestaña **Salud**, mira el total acumulado y el total de las últimas 24 horas en la cola de reenvío.
3. En la pestaña de la **cola de reenvío**, observa la distribución por **tipo de error**. Normalmente un único tipo concentra la mayor parte de las fallas — ese es el problema que debes atacar primero.

**Siguiente paso:** identifica el tipo de error predominante y aplica la acción correspondiente de la tabla del **Síntoma 2**.

## Síntoma 4: "El destino perdió la conectividad" {#sintoma-4-destino-perdeu-a-conectividade}

### Cómo diagnosticar {#como-diagnosticar-3}

1. En **Enruta -> Destinos**, abre la tarjeta del destino y ve a la pestaña **Salud**.
2. Verifica el estado de la protección contra destino inestable:
   - **Abierta:** el destino se está tratando como fuera de línea y las entregas se están reteniendo.
   - **En prueba:** CentralOps está sondeando el destino para ver si ya volvió.
3. Usa la **prueba de conexión** de la tarjeta del destino. Un resultado positivo muestra que la conexión y la latencia están sanas. Si la prueba falla, verifica:
   - ¿La dirección (host/URL) configurada es correcta?
   - ¿La red logra alcanzar el destino?
   - ¿La credencial o el token sigue siendo válido?
   - ¿El certificado (TLS) del destino es válido?

### Cómo resolverlo {#como-resolver-1}

- **Credencial expirada:** pide al administrador que actualice la credencial del destino. La configuración de credenciales y certificados la trata el administrador en la propia pantalla del destino.
- **Problema de red:** acude al equipo responsable de la red o del destino.
- **Certificado inválido:** el paquete de certificados (CA) usado para validar el destino lo define el equipo de infraestructura al momento del deploy. Si necesitas modificarlo, habla con el administrador de la plataforma.

Una vez restablecida la conectividad, los lotes estacionados salen solos — el aviso **Esperando que el destino vuelva** desaparece cuando sale el último. Solo lo que el destino rechazó definitivamente (la cola de reenvío) necesita el **Síntoma 5**.

## Síntoma 5: "Necesito reprocesar los eventos de la cola de reenvío" {#sintoma-5-preciso-reprocessar-os-eventos-da-fila-de-reenvio}

### Antes de reprocesar, confirma {#antes-de-reprocessar-confirme}

1. **El problema de fondo ya se resolvió** (credencial actualizada, destino en línea de nuevo, red restablecida). Reprocesar antes de eso solo generará nuevos rechazos.
2. **El reenvío es seguro.** CentralOps identifica cada evento de forma única, así que reprocesar no duplica eventos que ya se habían entregado.

### Cómo reprocesar {#como-reprocessar}

1. Ve a **Enruta -> Destinos** y abre la tarjeta del destino.
2. Abre la pestaña de la **cola de reenvío**.
3. Elige el alcance:
   - **Todos los eventos de la cola:** usa la acción de reprocesar la cola completa del destino.
   - **Eventos seleccionados:** marca los eventos deseados en la lista y reprocesa solo esos.
4. Confirma. El reprocesamiento se ejecuta en segundo plano — no necesitas mantener la pantalla abierta.

### Cómo seguir el resultado {#como-acompanhar-o-resultado}

- Permanece en la pestaña de la **cola de reenvío**: el contador de eventos pendientes disminuye a medida que avanza el reprocesamiento.
- Cuando el contador llega a cero, todos los eventos se reentregaron con éxito.
- Si aún quedan eventos en la cola o aparecen nuevos rechazos, el problema de fondo no se resolvió por completo. Vuelve a los síntomas 2 y 4 para investigar el tipo de error restante.

## Eventos sin procesar {#eventos-não-processados}

Algunos eventos se detienen antes de llegar a cualquier destino. Quedan en una lista aparte, con el evento guardado tal como llegó. Los casos más comunes:

- El procesamiento falló varias veces con el mismo evento.
- El evento es demasiado grande para Kafka.
- La integración se desactivó o se eliminó con eventos todavía en la cola.

Cuando hay alguno, **Enruta -> Destinos** muestra el aviso **Eventos sin procesar**. Para tratarlos:

1. Haz clic en **Ver y reprocesar**. La lista muestra los 50 más recientes; **Cargar más** trae los anteriores.
2. Abre un evento y mira la integración, el stream y el tipo de error.
3. Corrige la causa.
4. Haz clic en **Reprocesar** en la fila, o en **Reprocesar todo**. El evento pasa de nuevo por todo el procesamiento.

Un evento demasiado grande vuelve a la lista incluso después de reprocesar, y la fila explica por qué.

La lista guarda los eventos durante 30 días. Después se borran.

## Prevención {#prevenção}

### 1. Valida el formato antes de encender un destino nuevo {#1-valide-o-formato-antes-de-ligar-um-destino-novo}

Antes de enviar tráfico real, usa la prueba de vista previa disponible en la tarjeta del destino (en **Enruta -> Destinos**). Muestra cómo quedará el evento al enviarse, permitiéndote confirmar formato y tamaño sin arriesgar una avalancha de rechazos.

### 2. Prueba la conexión {#2-teste-a-conexão}

Usa la **prueba de conexión** de la tarjeta del destino siempre **antes** de dirigirle tráfico de producción.

### 3. Sigue la salud de los destinos {#3-acompanhe-a-saúde-dos-destinos}

- Usa la pantalla **Enruta -> Destinos** para ver el estado de cada destino de forma continua.
- Para una visión de punta a punta del camino de los eventos hasta los destinos, usa **Enruta -> [Flujo de datos](../operations/fluxo-de-dados.md)**.
- Define alertas para situaciones como rechazos por encima de un límite diario, protección contra destino inestable activada o destino sin flujo de entrada. La creación y el ajuste de esas alertas se hace junto con el equipo de infraestructura.

### 4. Política de retención de la cola de reenvío {#4-política-de-retenção-da-fila-de-reenvio}

Los eventos en la cola de reenvío se preservan con fines de auditoría e investigación. Periódicamente:

- Revisa los tipos de error y los detalles de los eventos retenidos en la pestaña de la **cola de reenvío**.
- Reprocesa o descarta los eventos después de confirmar que la causa se resolvió.

## Cola de reenvío vs. Cuarentena {#fila-de-reenvio-x-quarentena}

Son dos colas distintas, en fases distintas del camino del evento. Saber cuál usar evita buscar el evento en el lugar equivocado.

| Aspecto | Cola de reenvío | Cuarentena |
|---|---|---|
| Fase | Entrega al destino (etapa final) | Normalización (etapa inicial) |
| Origen del problema | El destino rechazó o no recibió el evento | Falla al interpretar/normalizar el evento de entrada |
| Ejemplos de error | Evento demasiado grande, autenticación, formato rechazado, transporte | Evento crudo inválido, campo obligatorio ausente |
| Dónde inspeccionar | **Enruta -> Destinos**, pestaña de la cola de reenvío del destino | **Normaliza -> Cuarentena** |
| Quién suele tratarla | Administrador del destino y equipo de operación | Quien cuida las integraciones y los mapeos |

## Si el problema persiste {#se-o-problema-persistir}

Si, aun después de los pasos anteriores, el destino sigue fallando:

1. **Reúne las evidencias desde la interfaz:** anota el estado en la pestaña **Salud**, el tipo de error predominante y el detalle de algunos eventos en la pestaña de la **cola de reenvío**, además de cuándo empezaron las fallas y qué se intentó ya.
2. **Acude al soporte de la plataforma** por el canal de soporte de tu organización, adjuntando la información anterior.
3. **Verifica el lado del destino:** si las evidencias apuntan al propio destino (Splunk, Elasticsearch, Sentinel, etc.), acude también al administrador de ese sistema.

## Próximos pasos {#próximos-passos}

- **¿Problema en la normalización?** Consulta [Cuarentena y normalización](../operations/quarantine.md).
- **¿Configurar adónde van los eventos?** Consulta [Enrutamiento de eventos](../outputs/routing.md).
- **¿Visión general de la salud de los destinos?** Consulta [Salud del Pipeline](../operations/pipeline-health.md).
