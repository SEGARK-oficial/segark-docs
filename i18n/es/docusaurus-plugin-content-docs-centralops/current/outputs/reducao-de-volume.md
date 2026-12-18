---
sidebar_position: 15
title: Reducción de volumen
description: Las seis palancas que reducen el volumen entregado — qué corta cada una, dónde se configura, si respeta la protección de detección y dónde aparece el ahorro.
---

# Reducción de volumen

Todo evento entregado lleva, además del evento normalizado (OCSF), una copia del payload original del proveedor. Eso es excelente para peritaje y caro en el SIEM. La plataforma tiene **seis palancas** para reducir ese volumen, y actúan en puntos distintos del camino — lo que cambia bastante el efecto de cada una.

Esta página las presenta **en el orden en que actúan**. Ninguna nace cortando: por defecto, todo pasa.

## Las seis palancas, en orden {#as-seis-alavancas-em-ordem}

| # | Palanca | Dónde se configura | Qué corta | ¿Respeta **Proteger detección**? | Etiqueta en la tarjeta |
|---|---|---|---|---|---|
| 1 | **Poda del bruto** | Definición JSON del mapeo | Pedazos del payload del proveedor, en **todos** los destinos | No aplica (no es config de ruta) | **poda** |
| 2 | **Supresión** | Regla de ruta | Repeticiones de la misma firma dentro de una ventana | Sí | **supresión** |
| 3 | **Descartar** | Regla de ruta (acción) | El evento completo, en todos los destinos de la regla | No — es decisión explícita tuya | **descarte por ruta** |
| 4 | **Muestreo %** | Regla de ruta | Una fracción de los eventos de esa regla | Sí | **muestreo** |
| 5 | **Descartar el evento bruto** | Regla de ruta | El bloque bruto, **solo en la entrega de esa regla** | Sí | **descarte del bruto** |
| 6 | **Agregación** | Política de entrega del destino | Eventos repetidos, colapsados en uno solo | Por configuración (ver abajo) | **agregación** |

El ahorro de cada una aparece desglosado por causa en la tarjeta **Reducción de volumen y costo**, en **Enruta → Flujo de datos**. Consulta [Flujo de datos](../operations/fluxo-de-dados.md).

:::note[Existe una palanca ANTES de estas seis]
Las seis actúan sobre eventos que la plataforma **ya recolectó** — reducen lo que se **entrega**. Si el problema es que la recolección no soporta el volumen del origen, ninguna de ellas ayuda: el evento ya fue consultado, transferido y normalizado antes de descartarse.

Para ese caso existe el **[filtro de recolección](../pipelines/collection-filters.md)**, que restringe la propia consulta hecha al proveedor. Ahorra **transporte**, no entrega — y, a diferencia de estas seis, lo que corta **nunca entra en la plataforma**.
:::

---

## 1. Poda del bruto (en el mapeo) {#1-poda-do-bruto-no-mapeamento}

**Qué corta:** partes del payload original del proveedor — la copia bruta que viaja junto con el evento normalizado. Las operaciones disponibles son:

| Operación | Efecto |
|---|---|
| `drop` | Elimina el campo completo. Úsalo en lo que se volvió basura después de la extracción. |
| `keep_only` | Mantiene solo los hijos que listes y elimina los demás — incluso los que el proveedor invente en el futuro. |
| `drop_nulls` | Elimina todos los campos de valor nulo, a cualquier profundidad. |
| `max_bytes` | Acorta un texto largo. |
| `max_items` | Mantiene solo los primeros ítems de una lista. |

**Dónde se configura:** en la definición JSON del mapeo, en el bloque de reducción del bruto. **No aparece en el editor visual** — quien administra la plataforma edita el JSON. Consulta [Especificación del DSL](../normalization/dsl-spec.md).

**Alcance:** vale para **todos los destinos**, porque es conocimiento sobre el proveedor ("este campo es duplicado de lo que ya extrajimos"), no una decisión sobre el destino.

**Fidelidad:** la poda corre **después** de que las reglas de mapeo ya leyeron el payload completo. La normalización nunca pierde información por causa de ella.

**Protección de detección:** no aplica — la poda no descarta eventos, solo reduce la copia bruta, y no se configura por ruta.

:::note[La poda ocurre incluso con la contabilidad desactivada]
Si el mapeo declara la poda, se aplica. La variable de entorno correspondiente controla solo si el ahorro se **contabiliza** en la tarjeta — no si el corte ocurre. Si un campo desapareció del payload bruto y no sabes por qué, el mapeo es el primer lugar a revisar.
:::

---

## 2. Supresión por firma {#2-supressão-por-assinatura}

**Qué corta:** repeticiones. La regla arma una **firma** de cada evento y entrega solo los primeros N de cada firma por ventana de tiempo; el excedente se ahorra.

**Dónde se configura:** en la regla, en **Enruta → Rutas**, sección **Reducción de volumen**:

| Campo | Qué hace |
|---|---|
| **Clave de supresión** | Qué características forman la firma. |
| **Permitidos por ventana** | Cuántos eventos de cada firma pasan. **0 = desactivada** (es el predeterminado). |
| **Ventana (s)** | Cada cuánto tiempo se reinicia el conteo. Predeterminado: 30 segundos. |

**La clave solo acepta las diez características de enrutamiento** (proveedor, plataforma, organización, severidad, flujo, tipo de evento, integración, cliente, geografía y coincidió-detección). Un campo del log — `src_ip`, `user`, `dst_ip` — es **rechazado con error** al guardar. También se rechazan características que son únicas por evento, como el identificador del evento y la hora de recolección: una firma única por evento nunca suprimiría nada.

**Protección de detección:** sí. Una regla protegida nunca suprime, aunque los campos estén completados.

**Garantía:** la **primera ocurrencia de cada firma siempre pasa**. Nunca pierdes la primera señal de algo nuevo.

:::warning[La supresión es invisible en los contadores de la regla]
Corre **antes** del enrutamiento. Por eso el evento suprimido no entra en **Coincidieron**, **Enviados** ni **Descartados** — nunca llegó allí. Y no existe un contador de supresión en ninguna pantalla: lo que existe es el resultado **Suprimido**, por evento, en la [Captura en vivo](../operations/live-capture.md) y — para quien recolecta métricas OpenTelemetry/Prometheus — el contador `collector_suppressed_total`, fuera del producto. En bytes, el volumen evitado aparece agregado en la tarjeta de reducción.

Por el mismo motivo, la **simulación de reglas** ("dry-run") no ayuda aquí: solo prueba si la condición coincide. **No** simula supresión, muestreo ni descarte del bruto.
:::

Una clave demasiado gruesa (solo `vendor`, por ejemplo) mete todo el tráfico de la integración en un único balde y ahorra casi todo, incluso lo que necesitabas ver. Si **ninguna** característica de la clave existe en el evento, la plataforma no suprime — pero el aviso queda solo en el log del servidor, sin nada en pantalla. Confirma el efecto en la Captura en vivo antes de aumentar la ventana.

---

## 3. Descartar (acción de la regla) {#3-descartar-ação-da-regra}

**Qué corta:** el evento completo. La evaluación termina ahí y no va a ningún destino.

**Dónde se configura:** en la regla, en **Enruta → Rutas**, eligiendo la acción **Descartar** en lugar de **Enviar**.

**Protección de detección:** no. Descartar es una decisión explícita y consciente tuya, expresada en la propia regla — la protección existe para impedir que palancas *estadísticas* se coman eventos sin que nadie lo haya pedido, no para vetar un descarte deliberado.

**No existe variable de entorno que desactive el descarte.** Es configuración de ruta, siempre activa. Quien controla el corte es la condición de la regla — por eso mantén la condición estrecha y sigue el contador **Descartados**.

---

## 4. Muestreo % {#4-amostragem-}

**Qué corta:** una fracción de los eventos que coinciden con la regla. `100` (el predeterminado) entrega todo; `10` entrega uno de cada diez.

**Dónde se configura:** campo **Muestreo %** de la regla.

**Protección de detección:** sí. Mientras la protección esté activada, el campo queda deshabilitado y la regla nunca se muestrea.

**Estabilidad:** la elección es determinística por evento — el mismo evento siempre toma el mismo camino, incluso en un reintento. No hay sorteo en cada pasada.

Lo que sale muestreado se **etiqueta**: consulta [Etiquetas que acompañan la entrega](#rótulos-que-acompanham-a-entrega).

---

## 5. Descartar el evento bruto {#5-descartar-o-evento-bruto}

**Qué corta:** el bloque bruto del sobre — el payload original del proveedor — **solo en la entrega de esa regla**. El evento normalizado (OCSF) se conserva íntegro.

**Dónde se configura:** casilla **Descartar el evento bruto** de la regla.

**Protección de detección:** sí, y este es el punto que más confunde: en una regla **protegida**, marcar la casilla **no hace absolutamente nada**. Si la marcaste y el volumen no bajó, verifica la protección antes de buscar el defecto en otro lugar.

**Alcance:** es la decisión por destino que el mapeo no puede tomar. El mismo evento va **íntegro** al data lake por una regla y **liviano** al SIEM por otra. Suele ser el mayor ahorro individual, porque el bloque bruto es normalmente la mayor parte del sobre.

---

## 6. Agregación (rollup por destino) {#6-agregação-rollup-por-destino}

**Qué corta:** eventos repetidos, colapsados en un único evento que lleva el conteo del grupo.

**Dónde se configura:** en la **política de entrega del destino**, no en la ruta — el agrupamiento se declara en el JSON de entrega por el administrador de la plataforma. Agrupamiento vacío (el predeterminado) significa desactivada.

**Es la única palanca desactivada por defecto** también en la plataforma: además de la configuración del destino, exige que la variable de entorno correspondiente esté activada.

**Protección de detección:** por configuración, no por bloqueo automático. Como la agregación se activa **en el destino**, la garantía es que no apuntes a un destino agregador la ruta que alimenta detección — la copia completa va al data lake por una ruta separada.

**Seguro de protección:** si la variedad de grupos explota, el lote pasa **intacto** en lugar de agregarse. La palanca degrada a "no agregó", nunca a "tumbó el worker".

---

## Etiquetas que acompañan la entrega {#rótulos-que-acompanham-a-entrega}

Cuando la plataforma corta algo, **lo avisa en el evento entregado**. Esa es la diferencia entre que el analista concluya "el proveedor no envió este campo" y "lo cortamos aquí, a propósito".

| Etiqueta | Cuándo aparece | Cómo debe leerla el analista |
|---|---|---|
| `_centralops.raw_dropped: true` | Entrega de una regla con **Descartar el evento bruto** activado. | **Nosotros** eliminamos el payload bruto en esta entrega. No es ausencia del proveedor — el bruto existe y llegó íntegro por las otras rutas. |
| `_centralops.sample_rate` | Entrega de una regla muestreada. Fracción entregada, de 0 a 1. | Este evento representa una muestra. **Reescala los conteos aguas abajo** por ese factor antes de sacar conclusiones de volumen. |
| `_centralops.suppress_count` | Evento **liberado** por una regla con supresión activada. | La **posición** de este evento dentro de la ventana de su firma (de 1 hasta *Permitidos por ventana*). **No** dice cuántas repeticiones se suprimieron después de él — con el valor 1, lo más común, la etiqueta es siempre `1`, haya la ventana tragado diez eventos o diez mil. Para dimensionar lo que se suprimió, usa el resultado **Suprimido** en la Captura en vivo. |
| `_aggregate` | Evento resultante de una agregación, con el conteo y los campos del grupo. | Esta línea no es un evento, es un resumen de varios. |

---

## Tiering: el mismo evento, dos destinos {#tiering-o-mesmo-evento-dois-destinos}

La ganancia real no viene de elegir **una** palanca, sino de tratar cada destino según lo que cuesta y para qué sirve:

- **Data lake / almacenamiento barato — recibe íntegro.** El peritaje necesita el payload bruto. Deja **Descartar el evento bruto** desactivado y no muestrees esta ruta.
- **SIEM cobrado por volumen — recibe liviano.** Activa **Descartar el evento bruto**, considera el muestreo para telemetría de bajo valor y suprime el ruido repetitivo.

**La decisión es por ruta.** El mismo evento sale completo hacia un destino y podado hacia el otro, en la misma pasada — la copia entregada a cada ruta es independiente. No es necesario elegir entre peritaje y factura baja.

Un diseño común, con tres reglas:

1. Severidad ≥ 7 → **SIEM**, bruto descartado (no exclusiva).
2. Tipo de evento en la lista de ruido conocido → **Descartar**.
3. Captura-todo → **data lake**, íntegro (exclusiva).

Consulta [Enrutamiento por regla](./routing.md) para armar las reglas y [Flujo de datos](../operations/fluxo-de-dados.md) para comprobar el resultado.

---

:::danger[Desactivar la protección de detección es una decisión de riesgo]
**Proteger detección nace activada en toda regla** — incluso en las reglas antiguas, creadas antes de que existiera la opción, que se tratan como protegidas. Mientras está activada, la regla nunca se muestrea, suprime ni descarta el bruto.

Al desactivarla, autorizas que eventos de **esa** regla dejen de entregarse por decisión de ahorro — incluidos eventos que alimentarían una detección. La plataforma pide confirmación explícita, y con razón: una detección que no se dispara no deja rastro, y el hueco solo aparece en el siguiente incidente.

Desactívala solo en rutas donde reducir volumen sea comprobadamente seguro (telemetría de bajo valor), nunca en la ruta que alimenta el SIEM de detección.
:::

## Próximos pasos {#próximos-passos}

- **¿Ver cuánto se está cortando?** [Flujo de datos](../operations/fluxo-de-dados.md).
- **¿Comprobar el efecto evento por evento?** [Captura en vivo](../operations/live-capture.md).
- **¿Armar las reglas?** [Enrutamiento por regla](./routing.md).
- **¿Podar el payload del proveedor?** [Especificación del DSL](../normalization/dsl-spec.md).
