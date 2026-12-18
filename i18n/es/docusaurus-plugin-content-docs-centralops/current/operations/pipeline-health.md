---
sidebar_position: 6
title: Salud del Pipeline
description: "Sigue la recolección por integración y la entrega por destino: eventos por minuto, atraso, cuarentena y cola de reenvío, para actuar antes de perder datos."
---

# Salud del Pipeline

La pantalla **Salud del Pipeline** muestra, en un único panel, si los eventos se están **recolectando** de tus integraciones y **entregando** a los destinos configurados — para que detectes problemas antes de que se conviertan en pérdida de datos.

La encuentras en el menú **Visión general → Salud del pipeline**.

## Cuándo usar {#quando-usar}

- **Ronda matutina del SOC**: abrir la pantalla al inicio del turno para confirmar que toda la recolección y toda la entrega están sanas antes de empezar el día.
- **"Dejé de ver eventos de un fabricante"**: un analista nota que desaparecieron alertas de un producto y necesita saber si el problema está en la recolección (integración detenida) o en la entrega (destino caído).
- **Riesgo de pérdida de datos**: la cola de reenvío de un destino está creciendo y el equipo necesita decidir si actúa ahora o escala al administrador.

## Visión general {#visão-geral}

El panel tiene **dos secciones**:

1. **Salud por integración** — una tarjeta por integración con eventos por minuto, atraso, campos nuevos detectados, eventos en cuarentena y estado.
2. **Salud por destino** — una lista con el estado y las métricas de cada salida configurada.

Ambas secciones reflejan la recolección del último minuto y el historial de las últimas 24 horas.

## Salud por integración {#saúde-por-integração}

### Qué muestra cada tarjeta {#o-que-cada-card-mostra}

| Campo | Descripción |
|-------|-----------|
| **Nombre** | Nombre de la integración (ej.: "Sophos - Acme"). |
| **Estado** | Sano, Degradado, No disponible o Esperando primera recolección. |
| **Eventos/min** | Tasa promedio de eventos recolectados en los últimos 5 minutos (vacío = aún no hubo recolección). |
| **Última recolección** | Hace cuánto tiempo la plataforma **conversó con el proveedor** por última vez sin error (`—` = nunca recolectó). Responde "¿la recolección está corriendo?" — y solo eso. |
| **Atraso de los datos** | De cuándo es el evento **más reciente que la recolección ya trajo**. Responde "¿lo que estoy viendo es de ahora o de ayer?". **La línea no aparece** cuando no es medible (consulta abajo). |
| **Backlog** | Etiqueta amarilla junto al estado. Significa que el último ciclo terminó en el **tope de eventos por ciclo**, es decir, quedó cola para el ciclo siguiente. |
| **Campos nuevos (24h)** | Cuántos CAMPOS envió el proveedor en las últimas 24h que el mapeo todavía no aprovecha — no es un conteo de eventos con error. Señal de que hay contexto disponible que se está descartando. Consulta [Campos nuevos (drift)](../pipelines/drift.md). |
| **Cuarentena (24h)** | Eventos retenidos por falla de mapeo, validación u ocultación de datos sensibles. |

### "Cuándo se ejecutó" y "de cuándo es el dato" son cosas distintas {#quando-rodou-e-de-quando-é-o-dado-são-coisas-diferentes}

Estos son los dos números más confundidos de la pantalla, y la diferencia entre ellos es el origen de un incidente real.

| | **Última recolección** | **Atraso de los datos** |
|---|---|---|
| Pregunta que responde | "¿La plataforma habló con el proveedor hace poco?" | "¿Hasta qué punto del pasado del proveedor ya hemos llegado?" |
| Se pone en cero cuando… | Cualquier ciclo termina sin error — **aunque ese ciclo haya procesado eventos de ayer** | Solo cuando la recolección realmente alcanza el presente del proveedor |
| Se vuelve alto cuando… | La recolección se detuvo, falló o está en pausa | La recolección está corriendo, pero **no da abasto con el volumen** |

:::warning[Un recolector con 15 horas de atraso ya apareció como "Sano"]
En julio de 2026, una integración Wazuh estaba procesando eventos creados **15 horas antes** y la tarjeta marcaba **atraso de 0 s** y estado **Sano** — porque cada ciclo terminaba sin error, y eso era lo único que el número medía. El SOC solo lo descubrió cuando un analista se extrañó por la hora de las alertas en el destino.

El **Atraso de los datos** existe exactamente para cerrar ese punto ciego. Si está en horas mientras la Última recolección está en segundos, la recolección **está funcionando y aun así estás viendo el pasado**. La guía completa está en [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).
:::

:::note[Línea ausente no quiere decir "al día"]
La línea **Atraso de los datos** **desaparece de la tarjeta** cuando la plataforma no puede medirla: el proveedor usa un marcador de posición que no es una fecha (paginación opaca), o ningún ciclo grabó posición todavía.

Desaparece en lugar de mostrar `0` o `—` a propósito: ambos se leen como "todo está al día", que es justamente la mentira que causó el incidente anterior. La ausencia de la línea significa **"no sé"**, y la etiqueta **Backlog** sigue apareciendo incluso en esos casos — es la única señal disponible para esas fuentes.
:::

### Integración con varios flujos: vale el peor {#integração-com-vários-fluxos-vale-o-pior}

Una integración puede recolectar más de un flujo (por ejemplo, detecciones y auditoría). El **Atraso de los datos** y el **Backlog** de la tarjeta son siempre los del **peor flujo** — el más atrasado, y "sí" si cualquiera de ellos alcanzó el tope.

No es un promedio ni una suma, y la razón es práctica: en un promedio, un flujo con 15 horas de atraso desaparece detrás de tres flujos al día — la forma exacta del incidente. La tarjeta responde "¿el pipeline de esta integración está al día?", y la respuesta es no si cualquier flujo no lo está.

La **Última recolección**, por contraste, es la del flujo que recolectó **más recientemente**. Son preguntas distintas: una pregunta "¿alguna recolección terminó ahora?", la otra "¿hasta dónde hemos llegado?".

### Cómo leer el estado {#como-ler-o-status}

El estado se decide **en orden**: vale la primera regla que aplica, y las siguientes ni siquiera se evalúan.

| Orden | Estado | Cuándo aparece |
|---|---|---|
| 1 | **Esperando primera recolección (gris)** | La integración nunca recolectó con éxito. No hay métrica para juzgar. |
| 2 | **No disponible (rojo)** | La última **recolección exitosa** fue hace **más de 5 minutos**, **o** hubo **3 o más fallas seguidas** de recolección. |
| 3 | **Degradado (amarillo)** | **Backlog confirmado** (las dos condiciones de abajo), **o** existe un **error registrado**. En ambos casos la recolección no se detuvo — pero algo no está bien. |
| 4 | **Sano (verde)** | Ninguno de los casos anteriores. |

Como la evaluación es en ese orden, una integración que tiene un error registrado **y** un atraso de recolección superior a 5 minutos aparece como **No disponible**, nunca como Degradado.

### El backlog confirmado exige las DOS condiciones {#backlog-confirmado-exige-as-duas-condições}

Para que la tarjeta quede amarilla por backlog, las dos cosas deben ser verdad al mismo tiempo:

1. El último ciclo terminó en el **tope de eventos por ciclo** (quedó cola), **y**
2. el **Atraso de los datos de ese mismo flujo** supera los **30 minutos**.

Ninguna de las dos sirve por sí sola, y no es rigor gratuito:

- **Atraso de los datos alto, sin tope alcanzado** = flujo sin eventos en el período. El marcador queda quieto a propósito, y eso es normal. Si eso pintara la tarjeta de amarillo, la mitad de la flota — todo flujo silencioso — quedaría amarilla y el indicador se ignoraría en la primera semana.
- **Tope alcanzado, sin atraso de los datos** = un pico que el tope absorbió dentro de la ventana, es decir, el tope haciendo exactamente lo que existe para hacer.

Los 30 minutos equivalen a cerca de **diez ciclos seguidos golpeando el tope sin recuperar terreno**. Un pico que se drena en uno o dos ciclos no enciende nada. El recolector del incidente que originó el indicador estaba 15 horas atrás — treinta veces el límite.

:::info[El backlog es amarillo, no rojo — y la diferencia es tu reacción]
**Rojo** quiere decir "dejó de recolectar", y la reacción es credencial, red, token.
**Amarillo por backlog** quiere decir "recolecta, pero atrasado", y la reacción es otra: reducir lo que se recolecta con un [filtro de recolección](../pipelines/collection-filters.md), o pedir más capacidad al administrador de la plataforma.

Un flujo que está **detenido y atrasado** cae antes en la regla 2 (fallas o atraso de recolección) y aparece rojo de cualquier manera.
:::

Existen, por lo tanto, **dos límites de tiempo** en la pantalla, y miden cosas distintas: **5 minutos** de Última recolección ("dejó de recolectar") y **30 minutos** de Atraso de los datos ("va rezagado") — este último solo cuenta acompañado del tope alcanzado.

:::info[La cuarentena y los campos nuevos no cambian el color de la tarjeta]
Los contadores **Drift (24h)** — los campos nuevos — y **Cuarentena (24h)** aparecen en la tarjeta, pero son **informativos**: ninguno de los dos entra en el cálculo del estado. Un evento en cuarentena, por sí solo, no deja la tarjeta amarilla; mil campos nuevos no la dejan roja.

Esto importa especialmente ahora: la detección de campos nuevos pasó a comparar **ruta a ruta** dentro del evento, y el contador subió de forma expresiva en varias integraciones. Si una tarjeta quedó amarilla o roja, la causa es atraso de recolección, error en la recolección o backlog confirmado — no el número de campos nuevos.
:::

### Filtrar integraciones {#filtrar-integrações}

Usa los botones encima de las tarjetas:

- **Todos** — muestra todas (por defecto).
- **Sanas** — solo las verdes.
- **Con problema** — junta todo lo que no está verde: Degradado, No disponible y Esperando primera recolección.

### Investigar una integración con problema {#investigar-uma-integração-com-problema}

1. Haz clic en la tarjeta de la integración para abrir el panel de detalles.
2. En el panel ves:
   - El último error registrado (ej.: "401 Unauthorized", "429 Too Many Requests").
   - El gráfico de recolección de las últimas 24 horas.
   - El historial de campos nuevos y cuarentena.
   - Las acciones de **pausar** o **reanudar** la recolección.
   - La acción de **probar la conexión** de nuevo.

**Ejemplo: integración detenida**

1. La tarjeta está roja: la **Última recolección** pasó de 5 minutos, o hubo 3 fallas seguidas.
2. Abre los detalles y lee el último error.
3. Si es **"401 Unauthorized"**, las credenciales expiraron. Ve al menú **Recolecta → Integraciones** ([Integraciones](../integrations/overview.md)), abre la integración y actualiza las credenciales.
4. Si es **"429 Too Many Requests"**, el fabricante limitó la tasa de llamadas. La frecuencia de recolección se define en la configuración de la integración — redúcela si el error persiste.
5. Usa **probar la conexión**. Si pasa, fue un error pasajero: haz clic en **reanudar**.

## Salud por destino {#saúde-por-destino}

### Qué es un destino {#o-que-é-um-destino}

Un destino es una salida configurada para recibir los eventos enrutados: Wazuh, Splunk, Elastic, Syslog, S3, entre otros.

Cada destino es **independiente** — la falla de uno no afecta a los otros. Mientras un destino está caído, los eventos quedan guardados en la **cola de reenvío** y se entregan apenas vuelve, sin pérdida.

### Qué muestra la lista de destinos {#o-que-a-lista-de-destinos-mostra}

Abre la sección **Salud por destino** para ver cada salida:

| Campo | Descripción |
|-------|-----------|
| **Nombre** | Nombre del destino (ej.: "Wazuh por defecto", "Splunk Prod"). |
| **Estado** | Sano, degradado, con problema o desactivado. |
| **Eventos/s** | Eventos enviados por segundo en la última hora. |
| **Volumen** | Throughput en bytes por minuto en la última hora. |
| **Cola de reenvío** | Cantidad de eventos esperando reentrega tras una falla. |
| **Protección del destino** | Indica si la protección automática contra destino inestable está activa. |

### Cómo leer el estado {#como-ler-o-status-1}

- **Sano (verde)**: destino conectado, tasa de envío normal, sin fallas recientes.
- **Degradado (amarillo)**: latencia alta, cola de reenvío creciendo o desconexiones esporádicas.
- **Con problema (rojo)**: destino caído, fallas persistentes o muchos eventos en la cola de reenvío.
- **Desactivado (gris)**: destino deshabilitado — no recibe eventos.

### Protección contra destino inestable y cola de reenvío {#proteção-contra-destino-instável-e-fila-de-reenvio}

Cuando un destino empieza a fallar repetidamente, CentralOps activa automáticamente una **protección contra destino inestable**: en lugar de insistir con un destino que está caído, los nuevos eventos se desvían a la **cola de reenvío**.

- Mientras la protección está activa, los eventos siguen a la cola de reenvío de forma segura, sin perderse.
- CentralOps prueba el destino periódicamente por su cuenta. Cuando vuelve a responder, la protección se desactiva y los eventos de la cola de reenvío se entregan automáticamente.
- No necesitas activar ni desactivar esta protección — es automática. Tu función es corregir la causa raíz (credencial, certificado, red) para que el destino vuelva.

### Investigar un destino con problema {#investigar-um-destino-com-problema}

1. Haz clic en la tarjeta del destino para abrir los detalles.
2. En el panel ves:
   - Las últimas fallas, con mensaje de error y hora.
   - La tasa de reentrega.
   - El historial de envío de las últimas 24 horas.
   - La acción de **reprocesar la cola de reenvío**.
   - Las acciones de **deshabilitar** o **habilitar** el destino.

**Ejemplo: destino caído**

1. El destino está rojo y marcado como desconectado.
2. Abre los detalles y lee el error (ej.: "Connection refused", "TLS certificate expired").
3. Si es un destino tipo Splunk, confirma con el responsable el token y la dirección del destino.
4. Si es un problema de red, certificado o firewall entre CentralOps y el destino, habla con el administrador de la plataforma o con el equipo de red — esos ajustes quedan fuera de la interfaz de CentralOps.
5. Una vez corregido, la protección se desactiva automáticamente en pocos segundos. Usa **reprocesar la cola de reenvío** para entregar los eventos que quedaron acumulados.

## Casos de uso paso a paso {#casos-de-uso-passo-a-passo}

### Ronda matutina {#ronda-matinal}

1. Abre **Visión general → Salud del pipeline**.
2. ¿Todas las integraciones en verde? La recolección está corriendo.
3. Echa un vistazo al **Atraso de los datos** de cada tarjeta, incluso en las verdes: es el número que dice si lo que estás viendo es de ahora. Minutos, bien; horas **con la etiqueta Backlog**, investiga. Horas **sin** Backlog es una fuente sin eventos en el período — lo normal en flujos con [filtro de recolección](../pipelines/collection-filters.md) activado.
4. ¿Todos los destinos en verde? No hay riesgo de pérdida de eventos.
5. Cualquier amarillo o rojo: haz clic en la tarjeta para investigar.

### "Los eventos están llegando con horas de atraso" {#os-eventos-estão-chegando-com-horas-de-atraso}

1. Compara los dos atrasos en la tarjeta: **Última recolección** en segundos y **Atraso de los datos** en horas es la firma clásica — la recolección corre, pero no da abasto con el volumen.
2. Revisa si la tarjeta marca **Backlog**. Si lo marca, el recolector termina cada ciclo en el tope y queda cola.
3. Si es así, el camino es reducir el volumen recolectado en el origen — consulta [Filtro de recolección](../pipelines/collection-filters.md) — o pedir más capacidad al administrador.
4. El diagnóstico completo, con el paso a paso y la palanca de emergencia, está en [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).

### "No veo eventos en Wazuh" {#não-vejo-eventos-no-wazuh}

1. Verifica si la integración de origen está en verde (recolectando).
2. **Si está recolectando, pero Wazuh no recibe:**
   - Verifica si el destino Wazuh está en verde.
   - Si está en rojo, probablemente la protección está activa, la cola de reenvío está llena o hay un problema de certificado.
   - Corrige la causa y usa **reprocesar la cola de reenvío**.
3. **Si la integración está en rojo (no recolecta):**
   - Mira el último error (¿401? ¿429? ¿tiempo agotado?).
   - Prueba la conexión. Si falla por credencial, actualízala en **Recolecta → Integraciones**.

### "Eventos en cuarentena" {#eventos-em-quarentena}

1. La tarjeta de integración muestra "Cuarentena (24h)" mayor que cero.
2. Abre los detalles para ver los eventos recientes.
3. Causa común: faltó un campo obligatorio del estándar de normalización, o el fabricante envió un valor inválido.
4. Ve al menú **Normaliza → Cuarentena** para revisar, reprocesar o descartar esos eventos. Consulta [Cuarentena](./quarantine.md).

### "La cola de reenvío de un destino está creciendo" {#a-fila-de-reenvio-de-um-destino-está-crescendo}

1. El destino está amarillo o rojo y la cola de reenvío superó los 100 eventos.
2. Abre los detalles para ver las últimas fallas.
3. Si la protección contra destino inestable está activa: corrige la causa en el destino (¿token expirado? ¿dirección equivocada?) y espera a que la protección se desactive sola.
4. Si la protección no está activa, pero la cola sigue creciendo, el destino puede estar lento o limitando la tasa de recepción. Ese tipo de ajuste de tiempo de espera y límite de envío lo define el equipo de infraestructura al momento del deploy. Si necesitas modificarlo, habla con el administrador de la plataforma.
5. Usa **reprocesar la cola de reenvío** cuando el destino esté sano de nuevo.

## Limitaciones {#limitações}

- **Actualización**: las métricas se actualizan cada 1 a 2 minutos — no es tiempo real.
- **Historial**: la tarjeta muestra solo las últimas 24 horas. Para tendencias de largo plazo, exporta los eventos a un destino de análisis.
- **Atraso de los datos**: solo existe para fuentes cuya posición de recolección es una fecha. Las fuentes con paginación opaca simplemente no muestran esa línea; no es un defecto.
- **Sin historial de atraso**: el Atraso de los datos es el valor **de ahora**. La pantalla no guarda su curva — para seguir la tendencia, usa la métrica exportada `collector_watermark_lag_seconds` (consulta [Observabilidad](./observability.md)).
- **Acceso**: los operadores ven todas las métricas. Los administradores también ven los errores detallados y las acciones de corrección.

## Próximos pasos {#próximos-passos}

- **¿Integración con problema?** Ve a **Recolecta → Integraciones** ([Integraciones](../integrations/overview.md)).
- **¿Eventos que llegan con horas de atraso?** Consulta [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md) y [Filtro de recolección](../pipelines/collection-filters.md).
- **¿Evento en cuarentena?** Ve a **Normaliza → Cuarentena** ([Cuarentena](./quarantine.md)).
- **¿Quieres enrutar eventos de forma selectiva?** Ve a **Enruta → Rutas** ([Enrutamiento](../outputs/routing.md)).
- **¿Quieres configurar nuevos destinos?** Ve a **Enruta → Destinos** ([Destinos](../outputs/destinations.md)).
