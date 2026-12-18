---
sidebar_position: 4
title: "Latencia alta: datos que llegan con retraso"
description: "Qué verificar cuando los datos tardan en llegar a los destinos, qué mide realmente la tarjeta de latencia y cómo reaccionar desde la interfaz"
---

# Latencia alta: datos que llegan con retraso

Esta página te ayuda cuando los datos están tardando en aparecer en el destino. Antes de investigar, hay que separar dos cosas que suelen confundirse, y que **no** son el mismo número:

| Concepto | Qué es | ¿Lo mide CentralOps? |
|---|---|---|
| **De punta a punta** | Desde el instante en que el evento ocurre en el producto de origen hasta que aparece en el destino | **No.** Sigue siendo un objetivo de negocio legítimo ("la guardia necesita ver la alerta en hasta X minutos"), pero hoy ninguna pantalla de la plataforma muestra ese número |
| **Entrega del lote al destino** | Cuánto tardó CentralOps en empujar un lote ya listo hasta el destino | **Sí.** Es la tarjeta **latencia promedio (s)** en **Enruta -> Destinos** |

:::warning[La tarjeta no es de punta a punta]
El reloj de la tarjeta **latencia promedio (s)** empieza en el **envío** del lote y se detiene cuando el destino responde. Incluye la división del lote en partes y todos los reintentos. **No** incluye el tiempo que el evento estuvo detenido en el origen, ni la recolección, ni la normalización.

El valor está en **segundos**, no en minutos. Una tarjeta que marca `2` quiere decir "la entrega del lote tardó 2 segundos", no "los datos llevan 2 minutos de retraso".
:::

En la práctica: si el equipo se queja de un retraso de punta a punta, la tarjeta por sí sola no confirma ni desmiente la queja. Responde una pregunta más estrecha, "¿el cuello de botella está en la salida hacia este destino?", y así es como debe usarse.

## Cuándo usar {#quando-usar}

Usa esta guía en estos escenarios del día a día:

- Un cliente o equipo interno **reportó que los datos están llegando con retraso** a un destino (por ejemplo, el SIEM o el data lake) y necesitas descubrir si el cuello de botella es la recolección, la normalización o la entrega.
- Un destino específico aparece con **latencia promedio (s)** muy por encima de los demás en **Enruta -> Destinos**.
- La **cola de reenvío** de un destino está creciendo, señal de que las entregas están fallando o tardando.

## Cómo leer la tarjeta de latencia {#como-ler-o-cartão-de-latência}

Cada destino tiene su propia latencia de entrega, y un destino lento no significa que todos estén lentos. Como punto de partida para leer la tarjeta **latencia promedio (s)**:

| Latencia promedio del destino | Lectura |
|---|---|
| Menos de **2 s** | Normal. El destino acepta los lotes sin esfuerzo |
| **2 a 10 s** | Aceptable para lotes grandes o destinos naturalmente más lentos. Sigue la tendencia |
| **10 a 30 s** | Investiga. Normalmente es un lote dividido en muchas partes, un destino que devuelve errores y fuerza reintentos, o un destino realmente lento |
| Más de **30 s** | Señal fuerte de reintentos o de un lote muy dividido. No concluyas "se agotó el tiempo límite" solo por este número: el límite de 30 s es **por parte enviada**, y el número aquí es la suma del lote completo; un lote en cinco partes rápidas supera los 30 s sin que se haya alcanzado ningún tiempo límite |

:::note[Estos rangos son una referencia inicial, no un SLO de fábrica]
La plataforma no viene con ningún límite de latencia configurado, y no existe una alerta automática sobre este número. Un destino que siempre entrega en 6 segundos no tiene un defecto. Mide la línea base de cada destino durante una semana normal y trata como problema la **desviación de la propia línea base**, no el cruce de los rangos de arriba.
:::

Para revisar el valor actual:

1. Abre el menú **Enruta -> Destinos** y haz clic en el destino que quieres investigar.
2. Mira la tarjeta **latencia promedio (s)**: es el tiempo de entrega del lote hacia ese destino.
3. Repite para los demás destinos y observa si hay alguno con una latencia muy superior.

:::warning[Un gráfico que empieza desde cero no es un destino que se volvió lento]
Hasta la actualización en la que esta medición empezó a registrarse, la serie de latencia nunca recibía un solo punto: la tarjeta quedaba permanentemente vacía, para todos los destinos. El historial anterior a la actualización sigue vacío y **no** se rellenará retroactivamente.

Después de actualizar, el gráfico empieza desde cero y solo crece con las entregas nuevas. Una línea que sube de la nada en los primeros días es la serie llenándose, no el destino degradándose. Compara con la línea base solo después de acumular algunos días de datos.
:::

:::note[El indicador es por destino]
La latencia se mide **por destino**, en el momento de la entrega. No existe un número
único de "latencia general" en la pantalla de Salud del Pipeline: compara los destinos
entre sí, que es lo que señala el cuello de botella.
:::

## Paso a paso del diagnóstico {#passo-a-passo-do-diagnóstico}

### 1. Confirma si la entrega está lenta {#1-confirme-se-a-entrega-está-lenta}

En **Enruta -> Destinos**, abre cada destino y mira la **latencia promedio (s)**, siempre comparando con la línea base de ese destino. Unos segundos es lo esperado; decenas de segundos indican reintentos. Si el número está dentro de lo normal para todos los destinos, la entrega **no** es el cuello de botella: el retraso reportado está antes de ella, en la recolección o en la normalización, y debes ir directo al paso 3.

### 2. Descubre qué destino está lento {#2-descubra-qual-destino-está-lento}

Compara la **latencia promedio (s)** de cada destino:

- Si solo **un destino** desentona (por ejemplo, el SIEM en 25 s mientras los otros están en 1 a 2 s), el problema se concentra en ese destino. Ve a la sección **El destino está lento**.
- Si **todos los destinos** están lentos al mismo tiempo, el cuello de botella probablemente no es ninguno de ellos. Continúa con el siguiente paso.

### 3. Descubre qué etapa está lenta {#3-descubra-qual-etapa-está-lenta}

El recorrido de un evento tiene tres etapas, y solo la última se cronometra. En las dos primeras trabajas con señales indirectas:

| Etapa | Señal disponible | Dónde mirar |
|---|---|---|
| **Recolecta** | Hora de la última recolección exitosa, el **Retraso de los datos** (de cuándo es el evento más reciente ya traído) y errores recurrentes | **Recolecta -> Integraciones** y **Visión general -> Salud del pipeline** |
| **Normalización** | Eventos retenidos en cuarentena, campos nuevos sin mapear, error en la última ejecución | **Visión general -> Salud del pipeline** y **Normaliza -> Mapeos** |
| **Entrega al destino** | Tiempo cronometrado del lote, en segundos | **Enruta -> Destinos** (solo admin) |

:::note[No existe un cronómetro de normalización]
La pantalla de **Salud del Pipeline** no muestra "cuánto tardó la normalización". Muestra cuándo fue la última recolección exitosa, el retraso acumulado desde entonces, el error más reciente, los campos nuevos detectados y cuántos eventos fueron a la cuarentena en las últimas 24 horas. Usa esas señales para inferir dónde se va el tiempo; no busques un número de duración que la plataforma no recolecta.
:::

## Causas y qué hacer {#causas-e-o-que-fazer}

### Causa 1: la recolección del origen está lenta {#causa-1-a-coleta-da-origem-está-lenta}

La recolección se vuelve lenta cuando el producto de origen responde despacio, devuelve un volumen muy grande de eventos de una vez, o está limitando la cantidad de solicitudes.

Cómo identificarla:

- En **Recolecta -> Integraciones**, abre la integración sospechosa y revisa el estado y la hora de la última recolección. Recolecciones demoradas o con errores recurrentes indican un problema en el origen.
- En **Visión general -> Salud del pipeline**, compara los dos retrasos de la tarjeta. **Última recolección en segundos con Retraso de los datos en horas** es la firma de una recolección que corre sin errores y aun así no vence el volumen; en ese caso ve directo a [Eventos que llegan horas después](./collection-lag-backlog.md).

Qué puedes hacer desde la interfaz:

- **Origen que responde despacio:** aumenta el intervalo de recolección de la integración, si esa opción está disponible en la pantalla de la integración. Esto reduce la presión sobre el origen. Recuerda el efecto secundario: los datos pasan a llegar con una separación mayor entre recolecciones.
- **Volumen muy alto de eventos:** alinea con el cliente/origen si el volumen es esperado. Si buena parte de ese volumen la descartan las reglas de enrutamiento, el corte está en el lugar equivocado: empújalo hacia la consulta hecha al proveedor con el [filtro de recolección](../pipelines/collection-filters.md). Cuando sea posible, reduce también lo que se envía desde el propio producto de origen (filtros del lado del vendor).

Cuándo escalar:

- Si el origen está aplicando un límite de solicitudes y no puedes resolverlo ajustando el intervalo de recolección, **abre un ticket para el equipo de infraestructura**. El control fino del ritmo de recolección lo define la plataforma y no está expuesto en la interfaz.

### Causa 2: la normalización está lenta {#causa-2-a-normalização-está-lenta}

La normalización se vuelve lenta cuando el mapeo de un producto tiene muchas reglas condicionales encadenadas o transformaciones pesadas, haciendo que cada evento tarde más en convertirse.

Cómo identificarla:

- En **Visión general -> Salud del pipeline**, busca la combinación: recolección al día (última recolección reciente, sin retraso acumulado) y entrega normal en la tarjeta de **latencia promedio (s)**, pero el destino recibe menos de lo esperado. Una cuarentena que sube en la misma ventana refuerza la hipótesis de que el problema está en la conversión y no en el transporte.

Qué puedes hacer desde la interfaz:

1. Abre el menú **Normaliza -> Mapeos** y selecciona el mapeo del producto afectado.
2. En el editor de mapeo, **simplifica las reglas**: consolida condiciones encadenadas en reglas más directas y elimina transformaciones que no sean esenciales.
3. Para campos que no necesitan transformación, usa un valor predeterminado en lugar de una cadena larga de condiciones.
4. Antes de publicar, usa la opción de **probar el mapeo con un evento de ejemplo** en la propia pantalla de Mapeos para confirmar que el resultado sigue siendo correcto.

> El caché de transformaciones repetidas para acelerar la normalización está en el roadmap. Todavía no está disponible: no cuentes con esa función hoy.

### Causa 3: el destino está lento {#causa-3-o-destino-está-lento}

Esta es la causa más común cuando solo un destino aparece atrasado. Ocurre cuando el destino está limitando la recepción (rechazando lotes por exceso), está sobrecargado, o no responde. Cuando la cola de envío hacia ese destino crece, los eventos se van acumulando.

CentralOps tiene protecciones automáticas para esto:

- Una **protección contra destino inestable**, que pausa temporalmente el envío cuando el destino deja de responder, evitando que la cola de un destino problemático contamine a los demás.
- Una **cola de reenvío**, a donde van los eventos que no pudieron entregarse, de modo que puedan reenviarse cuando el destino vuelva a la normalidad.

Cómo identificarla (solo admin):

- En **Enruta -> Destinos**, localiza el destino lento y verifica el indicador de salud/retraso y el tamaño de la cola de envío. Un destino con la cola creciendo y entregas atrasadas es el causante.

Qué puedes hacer desde la interfaz (solo admin):

1. En **Enruta -> Destinos**, confirma si la **protección contra destino inestable** está activa para ese destino: indica que CentralOps ya detectó inestabilidad y está reteniendo el envío.
2. Cuando el destino vuelva a responder, **reprocesa la cola de reenvío** en la pantalla de Destinos para reenviar los eventos que quedaron acumulados.
3. Contacta al responsable del destino (por ejemplo, el administrador del SIEM o del data lake) para verificar el límite de recepción y la capacidad. Muchas veces la solución está del lado del destino: aumentar la capacidad de ingesta o liberar el límite.

Cuándo escalar:

- Ajustar el ritmo de envío hacia un destino, dedicar capacidad de procesamiento a un destino específico (aislamiento) o aumentar la capacidad de procesamiento en segundo plano son **acciones del equipo de infraestructura**. Si la cola de un destino no baja aunque el destino esté respondiendo, **abre un ticket para infraestructura/SRE** describiendo qué destino está afectado y desde cuándo.

## Cuando la latencia sube de repente {#quando-a-latência-sobe-de-repente}

Si la **latencia promedio (s)** de un destino estaba estable (por ejemplo, en torno a 1 segundo) y se disparó de golpe (por ejemplo, a 25 segundos), sigue este guion:

1. **Confirma el alcance:** en **Enruta -> Destinos**, mira si el retraso es en un solo destino o en todos.
2. **Verifica la recolección:** en **Recolecta -> Integraciones**, comprueba si alguna integración empezó a fallar o si entró un volumen de eventos muy por encima de lo normal (cliente nuevo, pico de tráfico).
3. **Verifica los destinos:** en **Enruta -> Destinos** (admin), mira si algún destino quedó no disponible o empezó a limitar la recepción: es la señal de que se activó la **protección contra destino inestable**.
4. **Estabiliza:** cuando el destino vuelva, **reprocesa la cola de reenvío** en la pantalla de Destinos para drenar la acumulación.
5. **Escala si es necesario:** si el retraso viene del volumen general o de un cuello de botella de procesamiento, y no de un único destino inestable, **abre un ticket para el equipo de infraestructura**. Aumentar la capacidad de recolección y de procesamiento en segundo plano es una acción de plataforma, hecha fuera de la interfaz.

> Aumentar la cantidad de procesamiento en segundo plano (workers) y la capacidad de la plataforma lo define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.

## Cómo prevenir {#como-prevenir}

- **Anota la línea base:** registra la **latencia promedio (s)** típica de cada destino en una semana normal. Es contra ese número que tiene sentido comparar después; los rangos de esta página son solo un punto de partida.
- **Sigue la tendencia:** revisa regularmente la **latencia promedio (s)** por destino en **Enruta -> Destinos** para notar la degradación antes de que se convierta en incidente. No existe una alerta automática de latencia en la plataforma; la revisión es manual, o la hace el equipo de infraestructura fuera de ella, sobre las métricas exportadas.
- **No prometas un objetivo de punta a punta que nadie mide:** si el contrato o el acuerdo interno habla de "evento visible en el SIEM en hasta X minutos", acuerden desde ya cómo se verificará ese número: hoy no sale de ninguna pantalla de CentralOps.
- **Planifica la capacidad:** si el volumen de eventos crece de forma consistente, anticipa el aumento de capacidad con el equipo de infraestructura.
- **Valida los destinos nuevos:** antes de poner un destino nuevo en producción, valídalo en un entorno de pruebas para entender su comportamiento bajo carga.

## Próximos pasos {#próximos-passos}

- **Monitorear la latencia por destino:** ve a **Enruta -> Destinos**. Para la salud general del procesamiento, consulta [Salud del Pipeline](../operations/pipeline-health.md).
- **Verificar la recolección:** ve a [Colectores](../pipelines/collectors.md).
- **Ajustar un mapeo:** ve a [Mapeos](../normalization/overview.md).
- **Configurar destinos:** ve a [Destinos](../outputs/destinations.md) (solo admin).
- **Enrutamiento de eventos:** ve a [Enrutamiento](../outputs/routing.md) (solo admin).
