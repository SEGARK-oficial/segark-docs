---
sidebar_position: 7
title: "El evento fue al destino equivocado (o a ninguno)"
description: "Cuando un evento cae en el destino predeterminado, va al destino equivocado, se descarta sin querer o desaparece — cómo diagnosticar y corregir desde la pantalla de Enrutamiento."
---

# El evento fue al destino equivocado (o a ninguno)

El enrutamiento decide, regla por regla, a qué destinos va cada evento — o si se descarta. Cuando un evento llega al **destino predeterminado de seguridad** en lugar del destino que esperabas, termina en el lugar equivocado, se descarta sin querer o simplemente desaparece, casi siempre la causa está en una **regla de enrutamiento**: la regla está inactiva, la condición no coincide con el evento, o el orden de prioridad lo está estorbando.

Esta página es una guía de diagnóstico por síntoma. Para entender cómo funciona el enrutamiento en conjunto (prioridad, reglas exclusivas, descarte, porcentaje gradual), consulta antes **[Enrutamiento por regla](../outputs/routing.md)**.

:::info[Pantalla solo para administradores]
Las pantallas de **Rutas**, **Destinos** y **Flujo de datos** están en el grupo **Enruta** del menú y solo aparecen para los administradores de la plataforma. Si no las ves, pide a un administrador que siga los pasos de abajo.
:::

## Cuándo usar {#quando-usar}

- **Una alerta desapareció del SIEM caro.** Esperas que los eventos críticos de Sophos lleguen a Sentinel, pero el equipo de guardia no los encuentra allí — están cayendo en el destino predeterminado de seguridad y nadie los ve en la herramienta correcta.
- **El costo del data lake se disparó.** Una regla que debería descartar flujos de red ruidosos dejó de coincidir, o una regla nueva manda demasiados eventos a un destino que cobra por volumen.
- **Creé una regla y nunca se dispara.** Armaste una regla para un caso específico, pero el contador "Coincidieron" queda en cero, o la pantalla marca la regla como **inalcanzable**.
- **Los eventos llegan a más destinos de los esperados.** Un mismo evento aparece duplicado en varios destinos porque más de una regla lo está capturando.
- **El volumen cayó y ningún contador lo explica.** Los eventos desaparecen sin aparecer en "Descartados" y no hay ninguna regla de descarte que coincida con ellos.

## Antes de empezar: qué significa cada situación {#antes-de-começar-o-que-significa-cada-situação}

| Situación | Qué está ocurriendo en la práctica |
|----------|-----------------------------------|
| El evento cae en el **destino predeterminado de seguridad** | El evento se procesó y no se perdió, pero no pasó por ninguna regla específica. No recibió el enriquecimiento, el enmascaramiento ni el destino que configuraste — lo que puede causar alertas perdidas o datos incompletos en el SIEM de destino. |
| El evento va al **destino equivocado** | Una regla está coincidiendo con el evento cuando no debería, o el orden de prioridad hizo que otra regla "capture" el evento primero. |
| El evento se **descartó** | Una regla con acción **Descartar** coincidió con el evento y lo borró. Puede ser intencional (corte de ruido) o un efecto colateral de una condición demasiado amplia. |
| El evento **desapareció y nada en "Descartados" lo explica** | La **supresión** o el **muestreo** de la ruta borró el evento sin que ninguna regla de descarte estuviera involucrada. Ninguna de las dos entra en el contador "Descartados". Consulta el [Síntoma 5](#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte). |
| La regla aparece como **inalcanzable** | Una regla de mayor prioridad ya cubre todos los casos de esta regla, que por eso nunca llega a evaluarse. |

Para todo lo que es **coincidencia de condición y destino**, la herramienta principal de diagnóstico es la **simulación** ("dry-run") en la pantalla de Enrutamiento: prueba las reglas contra eventos recientes y muestra, sin guardar nada, a dónde iría cada evento. Para saber el **desenlace real** de un evento — incluido cuando fue suprimido o muestreado hacia afuera — la herramienta es la [captura en vivo](../operations/live-capture.md), porque la simulación no reproduce esas etapas.

---

## Síntoma 1: el evento cae en el destino predeterminado en lugar de la regla específica {#sintoma-1-evento-cai-no-destino-padrão-em-vez-da-regra-específica}

### Diagnóstico {#diagnóstico}

Ve a **Enruta -> Rutas** y sigue, en orden:

1. **¿La regla está activa?** Localiza la regla en la lista y revisa el estado. Si está inactiva, las reglas inactivas se saltan en la evaluación — ese ya es el motivo. Salta a la acción **1A**.
2. **¿La regla está coincidiendo con el evento?** Usa la **simulación** ("dry-run") con eventos recientes. Para el evento que esperabas enrutar, mira el resultado:
   - Si la simulación muestra el evento yendo a tu destino, la regla está bien — el problema puede estar en el destino (consulta [Próximos pasos](#próximos-passos)).
   - Si la simulación muestra el evento cayendo en el destino predeterminado, la condición **no coincidió**. Continúa en el paso 3.
3. **¿La condición corresponde al evento real?** Abre la regla y compara la condición con las características del evento que mostró la simulación. Los errores más comunes:
   - La condición espera un **proveedor** (por ejemplo, Sophos) y el evento es de otro proveedor.
   - La condición exige una **severidad mínima** (por ejemplo, ≥ 4) y el evento tiene una severidad menor, así que no pasa.
   - La condición usa un campo con un valor escrito distinto de lo que trae el evento.

### Acciones {#ações}

#### 1A. Reactivar la regla {#1a-reativar-a-regra}

En la lista de **Enruta -> Rutas**, cambia el estado de la regla a **activa**. Después, ejecuta la **simulación** de nuevo con eventos recientes y confirma que el evento ahora va al destino correcto antes de darlo por resuelto.

#### 1B. Corregir la condición {#1b-corrigir-a-condição}

Abre la regla y ajusta la condición para que coincida con el evento que quieres enrutar — por ejemplo, incluir el proveedor correcto, bajar el umbral de severidad, o aceptar más de una geografía de datos. La condición se **valida mientras escribes**, así que los campos u operadores inválidos se señalan al instante.

Después de guardar, ejecuta la **simulación** otra vez para confirmar que el evento pasó a enrutarse como se esperaba. Todo cambio queda registrado en el historial de la regla.

---

## Síntoma 2: la regla existe pero nunca se usa (inalcanzable) {#sintoma-2-a-regra-existe-mas-nunca-é-usada-inalcançável}

### Diagnóstico {#diagnóstico-1}

Las reglas se evalúan **de la menor prioridad a la mayor**. Si una regla anterior es **exclusiva** (hace que la evaluación se detenga en el primer acierto) y su condición ya cubre todos los casos de tu regla, tu regla nunca llega a evaluarse.

1. En **Enruta -> Rutas**, revisa si tu regla está marcada como **inalcanzable** en la lista.
2. Mira la lista en orden de prioridad y busca una regla anterior, **exclusiva**, cuya condición sea más amplia y "se trague" los eventos de tu regla. Ejemplo: una regla exclusiva de prioridad alta que captura "todo evento de Sophos" siempre cubrirá una regla posterior solo para "Sophos con severidad 5".

### Acciones {#ações-1}

#### 2A. Reordenar las reglas {#2a-reordenar-as-regras}

En la lista de **Enruta -> Rutas**, **arrastra** tu regla a una posición anterior a la de la regla que la estaba bloqueando. Las prioridades se reajustan automáticamente a medida que reordenas. A continuación, confirma que la marca de **inalcanzable** desapareció.

> El **catch-all (destino predeterminado de seguridad) lo configuras tú**: una regla captura-todo (condición vacía, menor prioridad) o un destino marcado como predeterminado. Si no hay catch-all, los eventos no enrutados no desaparecen — van a la DLQ con el motivo `unrouted` (visibles y reprocesables). Si existe una regla captura-todo, mantenla como la última (menor prioridad) para no ensombrecer a las demás.

#### 2B. Hacer que la regla bloqueadora no sea exclusiva {#2b-tornar-a-regra-bloqueadora-não-exclusiva}

Si no tiene sentido reordenar, abre la regla que estaba bloqueando y márcala como **no exclusiva**. Así, después de enviar el evento a su destino, la evaluación **continúa** con las reglas siguientes — incluida la tuya. Úsalo cuando quieras que el mismo evento llegue a más de un destino (envío simultáneo).

---

## Síntoma 3: el evento se envía a demasiados destinos (duplicado) {#sintoma-3-o-evento-é-enviado-a-destinos-demais-duplicado}

### Diagnóstico {#diagnóstico-2}

Un evento llega a varios destinos cuando más de una regla coincide con él y ninguna de esas reglas es **exclusiva** — es decir, cada una envía a su destino y deja que la evaluación siga.

1. En **Enruta -> Rutas**, abre la regla sospechosa y revisa si está marcada como **no exclusiva**.
2. Ejecuta la **simulación** con eventos recientes y mira, para el evento en cuestión, **cuántos destinos** recibe. Si son más de los que quieres, hay reglas superpuestas coincidiendo con el mismo evento.

### Acciones {#ações-2}

#### 3A. Hacer que la regla sea exclusiva {#3a-tornar-a-regra-exclusiva}

Si solo **una** regla debe procesar el evento, ábrela y márcala como **exclusiva**. La evaluación pasa a detenerse en ella, y el evento va a un único destino. Confirma con la **simulación** que el evento ahora recibe solo el destino esperado.

#### 3B. Afinar las condiciones para evitar la superposición {#3b-afinar-as-condições-para-evitar-sobreposição}

Si el envío simultáneo es deseado, pero algunas reglas equivocadas están coincidiendo, mantén las reglas **no exclusivas** y restringe la condición de cada una para que no se superpongan. Por ejemplo, una regla solo para un proveedor y otra solo para otro proveedor nunca coinciden con el mismo evento; en cambio, dos reglas por rango de severidad que se cruzan (una "≥ 4" y otra "≥ 3") capturarán el mismo evento al mismo tiempo.

---

## Síntoma 4: el evento se descarta sin querer {#sintoma-4-o-evento-é-descartado-sem-querer}

### Diagnóstico {#diagnóstico-3}

El contador **Descartados** cuenta una sola cosa: eventos borrados por una regla con acción **Descartar**. Si el número es mayor de lo que esperas, la causa está en la condición de alguna de esas reglas.

1. En **Enruta -> Rutas**, busca reglas con acción **Descartar** y revisa la condición de cada una.
2. Ejecuta la **simulación** con eventos recientes y mira **cuántos eventos** se están descartando. Si es más de lo esperado, identifica qué regla de descarte está coincidiendo con los eventos que quieres preservar comparando su condición con las características de esos eventos.
3. Para tener el panorama de qué reglas descartan más, usa **Enruta -> Flujo de datos**.

Si **ninguna** regla de descarte coincide con los eventos que desaparecieron, ese contador no explicará nada — el corte vino de otra palanca. Ve al [Síntoma 5](#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte).

### Acciones {#ações-3}

- **Desactivar la regla de descarte** si no debería estar actuando: cambia el estado a inactiva en la lista de **Enruta -> Rutas**.
- **Afinar la condición** si el descarte es válido, pero demasiado amplio: abre la regla y restringe la condición para que capture solo el ruido que realmente quieres cortar (por ejemplo, solo la fuente ruidosa, con la severidad más baja).

En ambos casos, ejecuta la **simulación** después y confirma que el conteo de descartados volvió a lo esperado.

---

## Síntoma 5: el volumen cayó y no hay regla de descarte {#sintoma-5-o-volume-caiu-e-não-há-regra-de-descarte}

### Diagnóstico {#diagnóstico-4}

Dos palancas de reducción de costo borran eventos sin que ninguna regla de descarte esté involucrada — y ninguna de las dos aparece en el contador **Descartados**:

| Palanca | Qué hace | Qué aparece en los contadores de la ruta |
|---|---|---|
| **Supresión** | Limita cuántos eventos con la misma firma pasan por ventana de tiempo | Se ejecuta **antes** del enrutamiento: el evento suprimido no entra en **Coincidieron**, ni en **Enviados**, ni en **Descartados**. Desaparece de los tres conteos al mismo tiempo |
| **Muestreo** | Deja pasar solo una fracción de los eventos de la ruta | **Nada.** La coincidencia se cuenta antes del muestreo, así que el evento muestreado hacia afuera sigue sumando en **Coincidieron** *y* en **Enviados**, como si se hubiera entregado |

:::danger[Los contadores de la ruta no delatan ninguna de las dos]
No existe un patrón de barras que revele el problema — ni "Coincidieron alto con Enviados bajo", ni nada parecido. En una regla de reenvío, **Enviados es siempre igual a Coincidieron**, con o sin muestreo. No pierdas tiempo buscando la señal en el gráfico: ve directo a la captura en vivo (paso 4).
:::

Sigue este orden, en **Enruta -> Rutas**, abriendo la ruta sospechosa:

1. **Mira Permitidos por ventana (`suppress_allow`).** Cero significa supresión desactivada — es el valor de fábrica de toda ruta. Cualquier valor mayor que cero quiere decir que solo esa cantidad de eventos con la misma **Clave de supresión** (`suppress_key`) pasa en cada ventana (30 segundos de forma predeterminada); el resto se borra. Anota también cuál es la clave configurada — es la que decide qué considera la plataforma "el mismo evento". La primera ocurrencia de cada firma siempre pasa.
2. **Mira Muestreo %.** 100 mantiene todo. Por debajo de eso, solo esa fracción de los eventos que coinciden con la regla llega a los destinos.
3. **No esperes respuesta de ningún contador de la pantalla.** "Descartados" solo cuenta lo que una regla con acción **Descartar** borró. La supresión y el muestreo existen como métricas OpenTelemetry/Prometheus (`collector_suppressed_total` y `collector_events_dropped_total{reason="sample"}`), fuera de la interfaz — ninguna pantalla ni ninguna API de CentralOps lee esos números. Si no recolectas esas métricas, el paso 4 no es una alternativa: es el único camino.
4. **Confirma evento por evento en la [captura en vivo](../operations/live-capture.md).** Es la pantalla que muestra los desenlaces **Suprimido** y **Muestreado hacia afuera** por evento, con el identificador de la ruta responsable al lado. Es la evidencia que cierra el diagnóstico.

:::warning[La simulación no simula supresión ni muestreo]
El **dry-run** de la pantalla de Enrutamiento evalúa **solo la coincidencia de condición y el destino**. No aplica supresión, no aplica muestreo y no aplica el descarte del evento en bruto. Una ruta puede pasar limpia en la simulación y aun así estar descartando casi todo el tráfico en producción. Para el desenlace real de un evento, usa la captura en vivo.
:::

### Acciones {#ações-4}

Mitigación inmediata, de la más quirúrgica a la más amplia:

| Qué hacer | Efecto | Dónde |
|---|---|---|
| Poner en cero **Permitidos por ventana** (`suppress_allow`) | Desactiva la supresión solo en esa ruta | **Enruta -> Rutas**, en la propia ruta |
| Volver a activar **Proteger detección** (`protect_detection`) | La ruta vuelve a no ser nunca muestreada, suprimida ni a tener el evento en bruto descartado | **Enruta -> Rutas**, en la propia ruta |
| Pedir al administrador `REDUCTION_SUPPRESS_ENABLED=false` | Kill-switch de entorno: desactiva la supresión en **todas** las rutas de una vez | Variable de entorno, definida en el deploy |

Prefiere las dos primeras: son por ruta, valen para los eventos nuevos apenas guardas, y las haces tú mismo. El kill-switch de entorno sirve para cuando la caída es amplia y necesitas detener el problema antes de descubrir qué ruta es la culpable — y requiere al administrador de la plataforma.

**Proteger detección** nace activada en toda ruta nueva, y mientras esté activada ninguna de estas palancas actúa. Si se desactivó en algún momento, ese es el cambio que abrió la puerta a la caída de volumen — revisa el historial de la ruta.

Una salvedad: la protección **no** alcanza la agregación. La agregación es opt-in por **destino** (en su política de entrega), no por ruta, y sigue valiendo incluso en una ruta protegida — si el volumen cayó y el destino tiene agregación configurada, esa es una pista aparte.

#### El riesgo de una clave de supresión demasiado gruesa {#o-risco-de-uma-chave-de-supressão-grossa-demais}

La **Clave de supresión** solo acepta **labels de enrutamiento**: `vendor`, `platform`, `organization_id`, `severity_id`, `stream`, `event_type`, `integration_id`, `customer_id`, `data_geography` y `detection_matched`. Un campo del log (`src_ip`, `user`, `dst_ip`) se rechaza con un error de validación — no es posible suprimir "por IP de origen".

Cuantos menos labels tenga la clave, más eventos distintos colapsan en la misma firma. Una clave solo con `vendor` trata **todo** el tráfico de ese proveedor como si fuera un evento repetido: con **Permitidos por ventana** en 5, pasan 5 eventos cada 30 segundos para todo el proveedor, y todo lo demás se borra. Compón la clave con suficientes labels para separar de verdad el ruido repetido de la señal.

En el extremo, si **ningún** label de la clave se resuelve en el evento, la firma no identifica nada y agrupar por ella sería idéntico a "descartar todo". En ese caso la plataforma **ignora la supresión** y registra un aviso en el log del servicio, diciendo que la `suppress_key` no resolvió ningún label. Ese aviso es la única señal — **no** aparece en ninguna pantalla. Si sospechas de una clave mal armada, pide al administrador que lo busque en el log.

---

## Síntoma 6: solo parte de las copias del evento llega (migración gradual) {#sintoma-6-só-parte-das-cópias-do-evento-chega-migração-gradual}

### Diagnóstico {#diagnóstico-5}

Una regla puede estar configurada para aplicarse a **solo una parte de los eventos** (porcentaje gradual). En ese caso, solo esa fracción de los eventos que coinciden con la regla va a sus destinos; el resto "cae" a la siguiente regla o al destino predeterminado. Eso es lo esperado durante una migración de destino hecha con seguridad.

En **Enruta -> Rutas**, abre la regla y mira el porcentaje gradual configurado. Si está, por ejemplo, en 10%, solo el 10% de los eventos sigue por esa regla — lo cual es normal al comienzo de una migración.

### Acción {#ação}

Si la migración ya debería estar completa, sube el porcentaje gradualmente hasta **100%**:

1. Empieza en **10%** y haz seguimiento durante 1–2 días.
2. Sube a **50%** y observa.
3. Concluye en **100%**.

Como el tratamiento es determinista, un mismo evento siempre recibe la misma decisión, así que la transición es estable. Sigue el gráfico de la regla (conteos **Coincidieron / Enviados / Descartados**) para confirmar que los eventos están fluyendo.

---

## Prevención {#prevenção}

Antes de guardar una regla nueva, revisa en la propia pantalla de **Enruta -> Rutas**:

- **¿La condición es válida?** La pantalla valida mientras escribes. Usa la **simulación** con eventos recientes antes de guardar.
- **¿El destino existe?** Selecciona el destino en la lista de destinos disponibles de la regla, en lugar de escribir nombres a mano.
- **¿El orden de prioridad es claro?** La lista muestra las reglas en el orden de evaluación; arrastra para ajustar.
- **¿No quieres envío simultáneo?** Marca la regla como **exclusiva**.
- **¿Estás migrando poco a poco?** Empieza con el porcentaje gradual en **10%**.
- **¿Vas a tocar supresión o muestreo?** Deja **Proteger detección** activada en cualquier ruta que alimente detección, y no confíes en la simulación para comprobar el efecto — no ejecuta esas etapas. Sube **Permitidos por ventana** a partir de un valor alto y sigue el volumen en el destino.

### Monitoreo continuo {#monitoramento-contínuo}

- Sigue el gráfico de cada regla (conteos **Coincidieron / Enviados / Descartados**) en la pantalla de **Enruta -> Rutas**. Recuerda que **ni la supresión ni el muestreo entran en "Descartados"** — y la supresión no entra en ninguno de los tres. Para verlos, usa la [captura en vivo](../operations/live-capture.md).
- Para la visión de extremo a extremo — caudal por destino, reglas que más descartan y el diseño del flujo entre integraciones y destinos — usa **Enruta -> Flujo de datos**.
- Todo cambio de regla queda **registrado en el historial** (quién, cuándo y qué). Si un cambio reciente causó el problema, puedes abrir el historial de la regla y **restaurar una versión anterior**. Al restaurar, el sistema revalida la regla — destinos (un destino pudo haberse borrado en ese intervalo), la especificación de redacción de PII y la clave de supresión. Si la versión antigua tiene una clave de supresión inválida, la restauración se rechaza en lugar de reactivar una ruta rota.

## Cuándo escalar {#quando-escalar}

Si el problema continúa después de los pasos anteriores, avisa al administrador de la plataforma con estas evidencias, todas obtenidas en la UI:

- El resultado de la **simulación** ("dry-run") con eventos recientes, mostrando a dónde van los eventos.
- El **historial** de la regla involucrada.
- La descripción de lo que esperabas versus lo que observaste (destino esperado x destino real).
- Si el caso es volumen que desapareció, la **exportación de la captura en vivo** (CSV o NDJSON) con los desenlaces por evento — es la única evidencia que distingue "suprimido" de "muestreado hacia afuera" de "nunca llegó". La captura es una pantalla de administrador.

El **catch-all (destino predeterminado de seguridad)** es configurable en la propia UI: una regla captura-todo (condición vacía) o un destino marcado como predeterminado — cualquier destino puede asumir ese papel. Sin catch-all configurado, los eventos no enrutados van a la DLQ con el motivo `unrouted` (visibles y reprocesables — consulta [Destino con problemas de entrega](./dlq-and-destination-delivery.md)). Otros ajustes base del reenvío los define la infraestructura en el deploy; si necesitas cambiarlos, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿El evento ni siquiera se está recolectando?** Consulta [Collectors](../pipelines/collectors.md).
- **¿El evento se enrutó pero no llegó al destino?** Consulta [Destino con problemas de entrega](./dlq-and-destination-delivery.md).
- **¿Necesitas ver el desenlace de un evento específico?** Consulta [Captura en vivo](../operations/live-capture.md).
- **¿Quieres entender el modelo de enrutamiento por completo?** Consulta [Enrutamiento por regla](../outputs/routing.md).
