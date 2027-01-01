---
sidebar_position: 3
title: "Eventos que llegan horas después"
description: "Recolección sin errores, pero eventos con horas de retraso: confirma la acumulación, mide cuánto es descartable y elige entre filtrar en el origen, esperar u omitir."
---

# Eventos que llegan horas después

Este runbook trata un síntoma específico: **la recolección está funcionando, sin errores, y aun así los eventos llegan al destino con horas de retraso**.

Es distinto de "la integración dejó de recolectar" (consulta [Integración activa no está recolectando](./scheduler-stuck.md)) y distinto de "el destino está lento" (consulta [Latencia alta](./slo-burn.md)). Aquí la recolección avanza — solo que más lento que el reloj.

## Cuándo usar {#quando-usar}

- Un analista nota que las alertas en el destino tienen una hora de **hace horas**, aunque sigan llegando.
- La tarjeta de la integración en **Salud del pipeline** muestra **Última recolección en segundos** y **Retraso de los datos en horas**.
- La tarjeta se puso amarilla con **Backlog** marcado.
- La métrica `collector_cycles_skipped_locked_total` está subiendo de forma sostenida.

## La firma del problema {#a-assinatura-do-problema}

Cada ciclo de recolección tiene un **tope de eventos**. Existe para que un pico no deje al colector atrapado en un ciclo infinito. Cuando el volumen de la fuente es mayor que ese tope, ciclo tras ciclo, el colector avanza — pero demasiado lento.

El incidente que originó este runbook (julio de 2026, integración Wazuh):

| Señal | Valor |
|---|---|
| Eventos acumulados esperando recolección | **2.906.255** |
| De esos, descartados justo después por el enrutamiento | **97,6%** |
| Posición del cursor de recolección | **15 horas** atrás |
| Velocidad de avance | **0,47×** el reloj — el retraso crecía ~32 min/hora |
| Estado en la pantalla | **Saludable**, retraso 0 s |

La recolección gastaba el presupuesto de cada ciclo transportando eventos que la regla de enrutamiento descartaba enseguida. El tope estaba del lado equivocado del embudo.

:::danger[Un retraso que crece nunca se resuelve solo]
A 0,47× el reloj, el colector **pierde 32 minutos cada hora**. No sirve esperar: sin intervención, el retraso de 15 horas sería de 24 horas al día siguiente. Si el paso 2 muestra una velocidad por debajo de 1×, trátalo como un incidente, no como una cola que se vacía.
:::

## Paso 1: confirma que es retraso de datos, no de recolección {#passo-1-confirme-que-é-atraso-de-dado-não-de-coleta}

Abre **Visión general → Salud del pipeline** y mira los dos números de la tarjeta:

| Última recolección | Retraso de los datos | Lectura |
|---|---|---|
| Segundos | Segundos o minutos | Todo al día. El retraso reportado está en otro lugar — consulta [Latencia alta](./slo-burn.md). |
| Segundos | **Horas** | **Es este runbook.** La recolección corre y no vence el volumen. |
| Minutos o más | Cualquiera | La recolección se detuvo o falla. Consulta [Integración activa no está recolectando](./scheduler-stuck.md). |
| Segundos | la línea no aparece | No medible para esa fuente (la posición de recolección no es una fecha). Sigue por el paso 2 de todos modos, por la etiqueta **Backlog**. |

:::warning[Una última recolección reciente no es un certificado de salud]
"Última recolección" mide **cuándo la plataforma habló por última vez con el proveedor sin error**. Un ciclo que buscó eventos de ayer y terminó bien pone en cero ese número de la misma manera. Por eso mismo un colector con 15 horas de retraso pasó semanas marcando **0 s / Saludable**.
:::

## Paso 2: confirma la acumulación y mide la velocidad {#passo-2-confirme-o-acúmulo-e-meça-a-velocidade}

Un **Retraso de los datos** alto, por sí solo, **no prueba acumulación**: un flujo sin eventos en el período mantiene la posición de recolección detenida a propósito, y eso es normal. Lo que prueba la acumulación es la combinación con el tope de ciclo.

1. Mira si la tarjeta marca **Backlog**. Marcado = el último ciclo terminó en el tope, es decir, quedó cola.
2. Anota el **Retraso de los datos** y repite la lectura **una hora después**:
   - **Disminuyó** → el colector se está recuperando. Estima el tiempo restante y decide si se puede esperar.
   - **Igual** → el colector empata con el origen. Nunca lo alcanzará solo.
   - **Aumentó** → el colector está perdiendo terreno. Ve al paso 3 ahora.
3. Si tienes acceso a las métricas, confirma con el mismo par:
   - `collector_watermark_lag_seconds` — la curva del retraso real; lo que importa es su pendiente, no el valor.
   - `increase(collector_cycles_skipped_locked_total[1h])` — ciclos omitidos porque el anterior seguía ejecutándose. Consistentemente mayor que cero significa que **el ciclo pasó a durar más que el intervalo programado**, que es la definición operativa de "no da abasto".

:::note[Los ciclos omitidos son protección, no pérdida]
Cuando un ciclo tarda más que el intervalo programado, el siguiente se **omite**. Eso es correcto: el ciclo en curso avanza la posición de recolección y el próximo retoma desde donde él termine. Antes de este bloqueo, dos o tres ciclos corrían al mismo tiempo sobre la **misma** posición, buscando **los mismos eventos** — trabajo duplicado que no avanzaba nada y además presionaba la fuente, volviendo cada ciclo más lento.
:::

## Paso 3: descubre cuánto del volumen es descartable {#passo-3-descubra-quanto-do-volume-é-descartável}

Esta es la pregunta que decide el resto. Si la mayor parte de lo que se está recolectando se descarta enseguida, no tienes un problema de capacidad — tienes un problema de **dónde ocurre el descarte**.

1. Abre **Enruta → Rutas** y lee las reglas que se aplican a esa integración.
2. Identifica las que **descartan** por severidad, tipo o proveedor.
3. Estima la proporción: si una regla descarta todo lo que está por debajo de cierta severidad, esa es la porción que se está transportando en vano. En el incidente, eran 97,6%.

Lo que descubras aquí marca el camino:

| Descubriste | Camino |
|---|---|
| La mayor parte del volumen la descarta el enrutamiento | **Paso 4** — filtro de recolección. Es la palanca correcta y la más rápida. |
| Casi todo lo que se recolecta se entrega | El cuello de botella es capacidad, no desperdicio. Avisa al administrador de la plataforma para evaluar el dimensionamiento de los colectores. |
| El origen tuvo un pico puntual (importación, barrido masivo) | Puede bastar con esperar — siempre que el paso 2 muestre que el retraso está **disminuyendo**. |

## Paso 4: activa el filtro de recolección {#passo-4-ligue-o-filtro-de-coleta}

Empuja el corte que el enrutamiento ya hace hacia dentro de la consulta al proveedor. El tope de cada ciclo pasa a gastarse con eventos que de hecho se entregarán.

El procedimiento, la tabla de niveles de Wazuh y las salvedades de fidelidad están en **[Filtro de recolección](../pipelines/collection-filters.md)**. En resumen:

1. **Recolecta → Integraciones**, abre la integración para editarla, sección **Filtros de recolección**.
2. Configura el filtro reflejando la regla de descarte que ya tienes (para Wazuh: nivel mínimo **7** equivale a descartar la severidad Informativo y Baja).
3. Guarda. Vale a partir del siguiente ciclo.
4. Vuelve a la Salud del pipeline y sigue la etiqueta **Backlog**: que desaparezca es la señal de que la recolección alcanzó el presente.

:::warning[Después de activar el filtro, deja de medir el éxito por el Retraso de los datos]
Cae mientras la acumulación se vacía — y después **se detiene, o vuelve a subir**, incluso con la recolección al día. La posición de recolección avanza hasta el último evento **que pasó el filtro**, y un ciclo sin ningún evento por encima del corte mantiene la posición detenida a propósito. Un filtro agresivo produce justamente ese flujo disperso.

Por eso el criterio pasa a ser la etiqueta **Backlog**: aparece cuando el último ciclo terminó en el tope, es decir, cuando **quedó trabajo para el ciclo siguiente**. Que desaparezca es la señal de que la recolección alcanzó el presente.

Fíjate en que son dos cosas diferentes en la misma pantalla: la **etiqueta** refleja solo el tope; que la **tarjeta se ponga amarilla** exige el par — tope alcanzado **y** retraso por encima de 30 minutos en el mismo flujo. Un flujo puede mostrar la etiqueta sin la tarjeta amarilla (acumulación pequeña, que se está vaciando) y puede tener un retraso alto **sin** la etiqueta (fuente silenciosa, no recolección atrasada). Detalles en [Filtro de recolección](../pipelines/collection-filters.md#confira-se-surtiu-efeito).
:::

:::warning[El filtro no recupera el pasado y no devuelve lo que omita]
El filtro actúa en las consultas siguientes. La acumulación que ya existe **sigue teniendo que vaciarse** — el filtro solo hace que el vaciado sea mucho más rápido, porque cada ciclo pasa a traer solo lo que interesa.

Y lo que se filtre **nunca entra a la plataforma**: no aparece en la captura en vivo, no genera un campo nuevo en el Drift y no queda disponible para una ruta futura. Los eventos siguen en el Wazuh de origen. Lee la sección de fidelidad en [Filtro de recolección](../pipelines/collection-filters.md) antes de activarlo.
:::

## Paso 5 (emergencia): omitir el backlog {#passo-5-emergência-pular-o-backlog}

Reservado para cuando el retraso es demasiado grande para vaciarlo y **ver el presente vale más que recuperar el pasado** — por ejemplo, una guardia ciega a lo que está ocurriendo ahora.

**Existe un botón para esto — no toques la base de datos ni Redis.** En **Recolecta → Colectores**, localiza la fila de esa integración y de ese flujo, haz clic en **Reset** y confirma en **¿Poner el cursor en cero?**. Es una acción de **administrador de la plataforma**; para los demás perfiles la llamada se rechaza.

El botón borra la posición de recolección en los **dos** lugares donde vive — la base de datos (fuente de la verdad, usada en el arranque en frío) y Redis (camino rápido, leído en cada ciclo) — en una sola operación. Es exactamente el par que necesita caer junto: un ciclo que todavía encontrara la posición antigua en Redis la regrabaría en la base de datos por encima, y el reset habría sido inocuo.

:::danger[El Reset borra más que la posición de recolección]
Elimina la **fila completa** de estado de ese `(integración, flujo)`, no solo el cursor. Se van con ella el **total acumulado de eventos recolectados**, la hora de la **última recolección exitosa**, el **último error** y el conteo de **fallas consecutivas**.

Mientras el siguiente ciclo no grabe la fila de nuevo, el flujo **desaparece de la pantalla de Colectores** y, si es el único flujo de esa integración, la tarjeta en Salud del pipeline vuelve a **Desconocido** — el estado de "nunca recolectó". Antes de hacer clic, anota los números que pretendes comparar después.
:::

:::warning[No salta al presente — recomienza en el lookback predeterminado del proveedor]
La recolección **no** parte de "ahora". Sin posición guardada, el colector recomienza desde el punto predeterminado de ese proveedor: en Wazuh (detecciones), **1 hora atrás**.

Dos consecuencias:

- **Lo que queda atrás es todo lo que hay entre la posición antigua y esa 1 hora** — ese intervalo deja de recolectarse.
- **La última hora se lee de nuevo.** Si la posición ya estaba cerca del presente, esa hora ya se había entregado: la deduplicación absorbe las repeticiones mientras el evento esté dentro de la ventana de dedupe configurada, pero algunos pueden reenviarse al destino. En el escenario de este runbook — colector con horas de retraso — no hay solapamiento: esa hora aún no se había recolectado.
:::

:::note[Si Redis está caído en ese momento, el reset "tiene éxito" sin efecto]
La limpieza de Redis es **best-effort**: si no está disponible en ese instante, la API igual responde éxito y la pantalla igual muestra **Cursor en cero**, pero la posición antigua sobrevive en el camino caliente y el ciclo siguiente retoma desde donde estaba.

Lo mismo vale para un ciclo que ya estaba en curso cuando hiciste clic: al terminar, graba su propia posición por encima. El reset no interrumpe un ciclo en curso.

Cómo saberlo: después del siguiente ciclo, el **Retraso de los datos** debe haber caído a como máximo una hora aproximadamente. Si sigue en las horas anteriores, el reset no tomó — repítelo, de preferencia justo después de que termine un ciclo.
:::

Después de omitir:

1. Confirma en la Salud del pipeline que el **Retraso de los datos** cayó a **cerca de una hora o menos** (y no a cero — consulta arriba desde dónde recomienza la recolección).
2. **Activa el filtro de recolección** (paso 4) antes que cualquier otra cosa. Sin eso, la acumulación vuelve a formarse por el mismo motivo y tendrás que omitir de nuevo.
3. Si el período omitido se necesita después, solo vuelve mediante un **[backfill](../pipelines/backfill.md) con el filtro desactivado** — y el backfill de un intervalo de horas con alto volumen no es rápido. Planifícalo fuera del pico.

## Si llegaste aquí por una alerta {#se-você-chegou-aqui-por-um-alerta}

- `CentralOpsCollectionStopped`: abre la integración y lee el último error. Corrige la credencial, el permiso o la red. No uses **Reset** antes de eso: recomienza desde un punto reciente y salta lo que quedó sin leer.
- `CentralOpsCollectionLagHigh`: sigue los pasos 1 a 4 de esta página.
- `CentralOpsRawProcessorLagHigh`: el procesamiento no sigue el ritmo de la entrada. Aumenta las réplicas de `collector-raw-processor`. Los eventos esperan hasta 24 horas.
- `CentralOpsRawProcessingRetrying`: revisa que Postgres, Redis y Kafka estén en línea. No se pierde nada mientras dure la cola (24 horas).
- `CentralOpsSyslogDroppingEvents`, `CentralOpsSyslogSpoolFilling`: consulta [Si el broker se cae](../integrations/syslog-receiver.md#se-o-broker-cair) y [Ráfagas en UDP](../integrations/syslog-receiver.md#rajadas-em-udp).
- `CentralOpsSyslogReceiverSilent`: mira si el contenedor `syslog-receiver` está en línea y lee su log.
- `CentralOpsEdgeAgentSilent`: mira si el servidor del agente está encendido, con red y salida HTTPS hacia CentralOps. En él, lee `journalctl -u centralops-agent`. Lo que ya recibió está guardado en disco.
- `CentralOpsEdgeAgentDroppingEvents`: abre el agente en la pantalla y mira la cola. Llena, el problema es la conexión con CentralOps. Vacía, fue una ráfaga en UDP: usa TCP en el equipo. Consulta [Qué se puede perder](../integrations/collection-agent.md#o-que-pode-se-perder).

En la 2.31.0 se corrigieron dos causas de recolección detenida: un evento demasiado grande y una búsqueda expirada en Sophos. Si la tuya se detuvo por una de ellas, actualiza y no uses **Reset**. Vuelve desde donde se detuvo.

## Cómo prevenir {#como-prevenir}

- **Incluye el Retraso de los datos en la ronda matutina, siempre leído junto con la etiqueta Backlog.** Es el único número que delata a un colector que corre sin error y está en el pasado — pero por sí solo no lo distingue de una fuente simplemente silenciosa, y en un flujo con filtro de recolección el silencio es lo normal. Consulta [Salud del pipeline](../operations/pipeline-health.md).
- **Siempre que crees una regla de enrutamiento que descarte mucho volumen, pregunta si el corte cabe en la recolección.** Descartar en el enrutamiento ahorra entrega; filtrar en la recolección ahorra transporte. Si el descarte es grande, el ahorro correcto es el segundo.
- **Activa las alertas listas.** Separan la recolección atrasada de la fuente que solo está callada. Consulta [Alertas listas](../operations/observability.md#alertas-prontos).
- **Después de conectar una fuente nueva de alto volumen**, revisa el Retraso de los datos en las primeras 24 horas: es cuando aparece el desajuste entre el volumen y el tope de ciclo.

## Próximos pasos {#próximos-passos}

- **[Filtro de recolección](../pipelines/collection-filters.md)** — la palanca que resuelve el caso común.
- **[Salud del pipeline](../operations/pipeline-health.md)** — qué mide cada indicador de la tarjeta.
- **[Integración activa no está recolectando](./scheduler-stuck.md)** — cuando la recolección se detuvo de verdad.
- **[Latencia alta](./slo-burn.md)** — cuando el cuello de botella está en la entrega al destino.
