---
sidebar_position: 10
title: Reglas de correlación
description: Detecta patrones cross-source en los resultados de una búsqueda federada y abre una Detección cuando un patrón alcanza un umbral
---

# Reglas de correlación

:::caution[Beta — evaluación bajo demanda, no continua]
Las reglas de correlación están en **Beta**. El motor **no** observa el pipeline de ingestión ni se ejecuta con un agendamiento propio: una regla solo se evalúa **al final de una búsqueda federada** (un QueryJob concluido), sobre los resultados de esa búsqueda. Mientras nadie ejecute una búsqueda federada, ninguna regla se ejecuta y no se crea ninguna Detección de correlación. No uses estas reglas como tu única cobertura de detección.
:::

Una **regla de correlación** examina los resultados de una búsqueda federada — que pueden venir de múltiples fuentes al mismo tiempo — y abre una **Detección** (una alerta de análisis) cuando un patrón específico aparece en ese conjunto de resultados. Por ejemplo: "si la misma IP falla al iniciar sesión 5 veces en 5 minutos dentro de los resultados de esta búsqueda, abrir una detección".

A diferencia de los eventos recolectados de las fuentes (que buscas mediante la [búsqueda de eventos](./search.md)), las Detecciones provienen del análisis: correlación, búsqueda en tiempo real o agendamientos. Aquí administras reglas de **tipo threshold** — el tipo más común. Los tipos más avanzados (secuencia de eventos, agregaciones) están en nuestro roadmap.

Para acceder, usa el menú **Detecta → Correlación**.

**Quién puede verlas:** todos los perfiles con acceso de lectura o superior. Solo **Engineer** y superiores pueden crear, editar o eliminar reglas.

## Cuándo usarlas {#quando-usar}

- **Materializar un patrón que acabas de buscar.** ¿≥5 intentos de login fallidos desde el mismo origen en pocos minutos? Puede ser fuerza bruta. Al ejecutar la búsqueda federada, la regla evalúa el resultado y se convierte en una Detección que triajeas en la pantalla de [Detecciones](./detections.md).
- **Reducir el ruido.** En lugar de alertar cada evento aislado (cada intento fallido es una alerta débil), agrupa y alerta solo cuando el patrón se vuelve sospechoso.
- **Correlación sin query.** No necesitas saber el lenguaje de búsqueda federada. Completa un formulario simple: campo para agrupar, umbral mínimo, ventana de tiempo, filtros simples.

## Modos de evaluación: batch vs inflight {#modos-de-avaliação-batch-vs-inflight}

Una regla puede ejecutarse en dos modos distintos, con diferencias críticas de latencia y semántica.

### Modo batch (predeterminado) {#modo-batch-padrão}

Defines la regla con `eval_mode='batch'`. Una regla habilitada se evalúa **solo cuando termina una búsqueda federada** (estado `finished` o `partial`), y **solo sobre los resultados de esa búsqueda**. No existe un disparador continuo:

- El pipeline de recolección **no** evalúa reglas de correlación. Los eventos ingeridos no pasan por el motor.
- **No** hay agendamiento propio (ninguna entrada del scheduler crea búsquedas para alimentar las reglas).
- Ejecutar una búsqueda federada es la única forma de disparar la evaluación — mediante **Detecta → Búsqueda federada**.

Consecuencia práctica: el alcance temporal de tu regla es el alcance de la búsqueda. Una regla de "10 fallas en 5 minutos" no ve nada que esté fuera del intervalo y de los filtros de la búsqueda que la activó.

:::caution[Beta — evaluación bajo demanda, no continua]
Batch está en **Beta** por el motivo anterior: necesitas ejecutar una búsqueda federada para que la regla se ejecute. No es monitoreo continuo.
:::

### Modo inflight (evaluación en vuelo) {#modo-inflight-avaliação-em-voo}

Defines la regla con `eval_mode='inflight'`. La regla se evalúa **por evento, en el pipeline de ingestión, antes de que el dato llegue al SIEM**. Se emite una Detection inmediatamente cuando el evento coincide con la regla — sin esperar una búsqueda federada.

Ventajas: latencia en tiempo real, no depende de búsquedas manuales.

Limitaciones importantes:
:::caution[En vuelo, todo camino parte de la RAÍZ del envelope]
El motor en vuelo resuelve `group_by_field` y el `field` de cada cláusula a partir de la
raíz del envelope, que tiene exactamente tres claves: **`_centralops`**,
**`normalized`** y **`raw`**. Un camino que comience con cualquier otra cosa —
`source.ip`, `user.name`, `severity_id` — se resuelve vacío en **todos** los eventos.

Desde la v2.9, una regla en vuelo con `group_by_field` fuera de esas raíces es
**rechazada en la compilación** (`group_by_root`) y aparece con el sello **No
evaluada** en la lista, en lugar de contar coincidencias y nunca disparar.

En el modo **batch** es diferente: allí el motor se ejecuta sobre el resultado de una búsqueda
federada, y los caminos son los del documento devuelto por el SIEM.
:::

- **Sin ventana de tiempo.** Un inflight se ejecuta sobre un único evento a la vez, por lo que `window_seconds` y `timestamp_field` se ignoran. Agrupar por `group_by_field` (p. ej.: `normalized.src_endpoint.ip`) reúne varios eventos de la misma IP en el mismo ciclo de recolección, pero no en una ventana temporal en el sentido de "últimos 5 minutos" — es "en este ciclo de recolección".
- **Sin conteo de threshold.** No existe `min_count`. Cada evento coincidente genera una Detection (o se descarta por supresión de dedup).
- **Operadores diferentes.** Inflight soporta tres operadores extra: `in`, `nin`, `exists`. Batch no los tiene.
- **Cardinalidad limitada.** El máximo de claves de dedup por regla por ciclo es 50. Si una regla genera más de 50 variaciones (p. ej.: 100 IPs diferentes en un ciclo), las coincidencias se siguen contando, pero no se crea ninguna Detection nueva después de la clave 50.

**Resumen:**

| Aspecto | Batch | Inflight |
|--------|-------|----------|
| **Disparador** | Fin de la búsqueda federada | Cada evento en el pipeline |
| **Latencia** | Demora hasta la próxima búsqueda | Tiempo real |
| **Ventana** | Sí, `window_seconds` | No, ignorada |
| **Mín. count** | Sí, `min_count` | No, ignorado (1 por evento) |
| **Group by** | Agrupa dentro de la búsqueda | Agrupa dentro del ciclo de recolección |
| **Operadores** | eq, ne, contains, gt/lt/gte/lte | +in, nin, exists |
| **Uso típico** | Investigación posterior a la recolección | Detección urgente en tiempo real |

## Autoría de reglas — operadores y gotchas {#autoria-de-regras--operadores-e-gotchas}

### Operadores de filtro {#operadores-de-filtro}

El campo `where_json` acepta un array de cláusulas, cada una con el formato:
```json
{ "field": "nome.do.campo", "op": "operador", "value": valor }
```

Operadores soportados:

| Operador | Significado | Ejemplo | Notas |
|----------|-------------|---------|-------|
| `eq` | Igual | `{ "field": "event.type", "op": "eq", "value": "auth_failed" }` | Predeterminado, puedes omitir `op`. Compara strings; distingue mayúsculas y minúsculas. |
| `ne` | Distinto | `{ "field": "user.name", "op": "ne", "value": "admin" }` | Vacuidad: campo ausente ≠ admin. Inyecta automáticamente `exists=true`. |
| `contains` | Contiene (substring) | `{ "field": "message", "op": "contains", "value": "error" }` | Busca la cadena dentro de la cadena del evento. |
| `gt`, `lt`, `gte`, `lte` | Mayor, menor, etc. | `{ "field": "severity", "op": "gte", "value": 3 }` | Convierte el lado izquierdo a float. "5" vs 3 funciona. |
| `in` (inflight) | Está en la lista | `{ "field": "normalized.src_endpoint.ip", "op": "in", "value": ["10.0.0.1", "10.0.0.2"] }` | **Array JSON, no cadena CSV.** Rechaza `"10.0.0.1,10.0.0.2"`. |
| `nin` (inflight) | No está en la lista | `{ "field": "normalized.src_endpoint.ip", "op": "nin", "value": ["10.0.0.1"] }` | Vacuidad + allowlist. Inyecta automáticamente `exists=true`. |
| `exists` (inflight) | El campo existe | `{ "field": "user.id", "op": "exists", "value": true }` | True/false. Raro usarlo manualmente (se inyecta automáticamente). |

### Gotchas y trampas {#gotchas-e-armadilhas}

**in / nin exigen una LISTA JSON**

Incorrecto:
```json
{ "field": "normalized.src_endpoint.ip", "op": "in", "value": "10.0.0.1,10.0.0.2" }
```
Esto se rechaza en la compilación (`bad_json`). Si quieres múltiples valores, usa un array:
```json
{ "field": "normalized.src_endpoint.ip", "op": "in", "value": ["10.0.0.1", "10.0.0.2"] }
```

**Los operadores negativos (ne, nin) coinciden por vacuidad — pero es seguro**

Si un evento no tiene el campo `user.name`, tanto `ne` como `nin` lo dejan pasar. Sin protección, una regla "no-admin" dispararía sobre eventos sin ID. El compilador lo cierra automáticamente inyectando `exists=true` — no lo ves ni necesitas escribirlo manualmente. Es transparente.

**La comparación numérica es automática, pero distingue mayúsculas y minúsculas**

```json
{ "field": "severity", "op": "gte", "value": 4 }
```

Si el evento tiene `"severity": "5"` (string), esto funciona — el motor convierte `"5"` a `5.0` antes de comparar. Pero:

```json
{ "field": "event_id", "op": "eq", "value": 1 }
```

Si el evento tiene `"event_id": "1"` (string), esto **no** funciona — `eq` compara strings y `"1"` ≠ `1`. Usa `"1"` como valor.

**Caminos de campo con punto**

```json
{ "field": "raw.user.name", "op": "eq", "value": "alice" }
```

Navega `raw` → `user` → `name`. Si en algún nivel no es un dict, se resuelve a `None` (y `eq` no coincide).

**Los arrays no se navegan**

Si `raw.events` es una lista, un path como `raw.events.0.type` no funciona — se resuelve a `None`. El motor no sabe entrar en arrays. Agrupa por un campo de nivel superior, no por dentro de listas.

## Cómo funciona: tipo threshold {#como-funciona-tipo-threshold}

Al final de una búsqueda federada, la regla **threshold** sigue este flujo sobre los resultados devueltos:

1. **Agrupa** los eventos del resultado por un campo (p. ej.: `source.ip`, usando notación de camino con punto).
2. **Filtra** (opcional) — solo los eventos que cumplen los criterios de la cláusula `where`.
3. **Cuenta** los eventos dentro de una ventana de tiempo (p. ej.: últimos 5 minutos), usando el **campo de timestamp** configurado.
4. **Dispara** — cuando el conteo ≥ `min_count`, emite una Detección.
5. **Suprime** — no dispara de nuevo por la misma clave de agrupación durante la ventana de supresión (p. ej.: 1 hora).

:::caution[La ventana solo existe si hay campo de timestamp]
La ventana de tiempo se aplica **solo** cuando `window_seconds > 0` **y** `timestamp_field` está completado. Si dejas `timestamp_field` vacío, la ventana se **desactiva** y la regla pasa a contar **todos** los eventos del grupo presentes en el resultado de la búsqueda, sin ningún recorte temporal — lo que suele generar falsos positivos. No existe fallback al "timestamp de ingestión".

Si el campo está completado pero los valores son inválidos o están ausentes en los eventos, el comportamiento es **fail-closed**: el conteo va a cero y la regla no dispara (en lugar de convertirse silenciosamente en "N en cualquier tiempo"). Completa siempre `timestamp_field` con un campo que exista realmente en los eventos de esa fuente.
:::

**Ejemplo práctico:**

| Campo | Valor |
|-------|-------|
| **Nombre** | Múltiples fallas de login desde la misma IP |
| **group_by_field** | `source.ip` |
| **min_count** | 5 |
| **window_seconds** | 300 (5 minutos) |
| **timestamp_field** | `event.timestamp` (obligatorio para que la ventana valga) |
| **where** | `[{field: "event.category", op: "eq", value: "authentication"}]` |
| **suppression_window_seconds** | 3600 (1 hora) |

Resultado: cuando termine una búsqueda federada, si el resultado contiene 5 o más eventos de autenticación de la misma IP dentro de una ventana de 5 minutos, se abre una Detección. La misma regla no vuelve a disparar para esa IP durante los próximos 60 minutos, aunque se ejecuten otras búsquedas.

## Cómo funciona: tipo sequence (entre fuentes, en vuelo) {#como-funciona-tipo-sequence-entre-fontes-em-voo}

Una regla `rule_type='sequence'` con `eval_mode='inflight'` une eventos de **fuentes diferentes** por la misma entidad dentro de una ventana: por ejemplo, una falla de MFA en Okta y un proceso sospechoso en Sophos para el **mismo usuario** en 15 minutos. Cada fuente es una **pierna**, y cada pierna dice dónde está la clave de unión en ella — eso resuelve que Okta escriba `normalized.user.name` y Sophos escriba `normalized.actor.user.name`.

```json
{
  "rule_type": "sequence",
  "eval_mode": "inflight",
  "window_seconds": 900,
  "legs_json": [
    { "label": "okta_mfa_fail", "stream": "okta.system_log",
      "where": [ { "field": "normalized.class_uid", "op": "eq", "value": 3002 },
                 { "field": "normalized.status_id", "op": "eq", "value": 2 } ],
      "join_path": "normalized.user.name" },
    { "label": "sophos_process", "stream": "sophos.siem_event",
      "where": [ { "field": "normalized.class_uid", "op": "eq", "value": 2004 } ],
      "join_path": "normalized.actor.user.name" }
  ]
}
```

1. **Cada pierna se evalúa como una regla común** en el ciclo de recolección de su fuente (el `stream` de la pierna se convierte en una cláusula más). El camino por evento sigue siendo puro: nada de estado ni I/O allí.
2. **Al final del ciclo**, cada pierna coincidente se anota en Redis bajo la clave (regla, valor de unión), con un puntero al evento y TTL igual a la ventana. La pierna de Sophos puede llegar en un ciclo, un worker y una integración diferentes de los de la pierna de Okta.
3. **Dispara** cuando todas las piernas se vieron para el mismo valor dentro de la ventana. La Detección nace con un puntero por pierna (`unmapped.legs[]` en el evento 2004): id del evento, stream, plataforma e instante de cada uno. No viaja ningún payload del cliente.
4. **Cierra el estado**: la próxima Detección de la misma entidad exige piernas nuevas.

Límites: mínimo de 2 y máximo de `INFLIGHT_MAX_LEGS` (4) piernas; la ventana es obligatoria y respeta `INFLIGHT_MAX_WINDOW_SECONDS`; sin Redis la regla no dispara (fail-closed, contado en `sequence_unavailable`); una clave que aún no se cerró aparece en `sequence_below`. La v1 es un **conjunto**: no se exige el orden entre las piernas.

:::note[Disponibilidad]
El motor está en el Core. En la consola Enterprise, la secuencia se arma en el editor de reglas (tipo **Secuencia entre fuentes**, un carril por pierna); la API expone `rule_type` y `legs`.
:::

## Cómo funciona: tipo absence (ausencia de evento, en vuelo) {#como-funciona-tipo-absence-ausência-de-evento-em-voo}

Una regla `rule_type='absence'` con `eval_mode='inflight'` alerta cuando un evento que **siempre llega deja de llegar**: el cliente que no creó el punto de restauración de hoy, el host que dejó de enviar heartbeat. Los dos motores anteriores solo despiertan cuando llega un evento; la ausencia necesita un reloj, y el motor tiene uno.

```json
{
  "rule_type": "absence",
  "eval_mode": "inflight",
  "where": [
    { "field": "_centralops.event_type", "op": "eq", "value": "sophos.detection" },
    { "field": "normalized.metadata.event_code", "op": "eq", "value": "XDR-veeam-restorepointcreated" }
  ],
  "group_by_field": "_centralops.customer_name",
  "window_seconds": 93600,
  "absence_forget_seconds": 604800,
  "suppression_window_seconds": 21600
}
```

Los campos cambian de rol: `where` es el **evento esperado**, `group_by_field` es la **clave vigilada** (cada valor distinto es una entidad que necesita aparecer), `window_seconds` es el **plazo** de silencio tolerado (60 s a 7 días — tope propio, no los 3600 s de la ventana deslizante) y `absence_forget_seconds` dice después de cuánto silencio la clave **deja de ser esperada** (vacío = 3 × plazo). `suppression_window_seconds` es la cadencia con que se reafirma la misma clave callada.

1. **Cada evento lo evalúa el matcher como cualquier regla en vuelo**; nada de estado ni I/O allí.
2. **Al final del ciclo**, el flush graba en Redis el último avistamiento de cada clave y un **latido del observador** — incluso en un ciclo sin coincidencias. La presencia nunca se convierte en Detection.
3. **Cada minuto**, un tick lee el hash de cada regla y decide: una clave callada más allá del plazo (más un margen) se convierte en Detection y sale como evento 2004 con `finding_info.types = ["inflight", "absence"]`; una clave callada más allá del olvido sale de la vigilancia sin alertar; una clave que **volvió** cierra su propia Detection (y emite el 2004 de cierre con `DETECTION_LIFECYCLE_EVENTS`).
4. **El tick solo alerta cuando prueba que estaba mirando.** Un latido más viejo que `ABSENCE_OBSERVER_MAX_AGE_SECONDS` (15 min) ⇒ ninguna alerta para la regla, contado en `absence_unobservable`. Cuando el `where` fija `_centralops.stream`, el tick además verifica el watermark del colector: atraso más allá del plazo **con** tope alcanzado ⇒ regla retenida (`absence_source_lagging`). Redis caído en cualquier extremo ⇒ ninguna alerta.

La vigilancia es **aprendida**: una clave pasa a ser esperada al verse por primera vez. Un Redis vaciado reinicia la vigilancia sin falsa alarma — la ausencia nunca alerta sobre lo que no aprendió. Una clave vista una única vez y nunca más alerta al final del plazo; para un host efímero eso es ruido, y el olvido es el botón que separa los dos casos.

Límites: `ABSENCE_MAX_KEYS_PER_RULE` (5000) claves vigiladas por regla (las claves nuevas más allá del tope se descartan, `absence_key_cap`); `ABSENCE_MAX_ALERTS_PER_TICK` (200) Detections nuevas por tick, compartido entre las reglas; la regla cuenta en el tope de reglas por ciclo como cualquier regla en vuelo. `ABSENCE_AUTO_CLOSE=false` desactiva el cierre automático.

:::note[Disponibilidad]
El motor (presencia en el flush, decisión del tick) está en el Core. El tick se ejecuta en el beat de la consola Enterprise, que también expone el tipo **Ausencia** en el editor de reglas.
:::

## Permisos {#permissões}

| Acción | Permiso | Quién lo tiene |
|------|-----------|----------|
| Ver la lista de reglas | `query.run` | Viewer, Operator, Engineer, Admin |
| Crear / Editar / Eliminar regla | `query.save` | Engineer, Admin |

## La pantalla {#a-tela}

### Lista de reglas {#lista-de-regras}

Muestra todas las reglas de tu organización. En la parte superior, cuatro contadores: total, habilitadas, en vuelo y **no evaluadas** (habilitadas que quedaron fuera del tope por ciclo). La búsqueda filtra por nombre, descripción o campo de agrupación; al lado, el filtro por modo (**Todas / En vuelo / En lote**).

| Columna | Qué muestra |
|--------|------------|
| **Nombre** | Identificador de la regla (p. ej.: "Múltiples fallas de login"). |
| **Estado** | Kill switch inline: habilitada (verde) o deshabilitada. El sello **No evaluada** aparece en la regla en vuelo que quedó fuera del tope por ciclo o cuyo filtro no compila. |
| **Severidad / Prioridad** | Severidad de la Detección y `eval_priority` (orden de evaluación en vuelo). |
| **Agrupar por** | Campo de agrupación; en una secuencia, el sello `secuencia · N piernas`. |
| **Agendamiento / SIEM** | Cadencia de la búsqueda propia (batch) y si la Detection sale como evento (en vuelo). |
| **Mín. eventos / Ventana** | Conteo y ventana en segundos. |
| **Acciones** | Métricas (contadores de 24 h), editar, quitar. |

### El editor (Studio) {#o-editor-studio}

**+ Nueva regla** y **Editar** abren el mismo editor, en lugar del catálogo. Tiene tres partes:

1. **Encabezado** — nombre, descripción, **modo de evaluación** (batch / en vuelo) y, en vuelo, el **tipo** (umbral / secuencia). Los dos modos se describen lado a lado; el elegido se ilumina. Al editar una regla existente, cambiar el modo muestra un aviso de lo que cambia de semántica — avisa, no bloquea.
2. **Flujo** — el grafo de la regla, en el orden en que el motor se ejecuta: **Fuente → Filtros → Agrupar → Ventana → Detección**. En una secuencia, cada pierna es un carril (**Fuente → Filtros → Unión**) y todas convergen en el nodo **Unión**, seguido de **Ventana → Detección**; el nodo punteado **Agregar pierna** crea el siguiente carril. Cada nodo resume lo que está configurado (p. ej.: `2 filtro(s)`, `≥ 5 en 300s`), muestra el conteo de pendientes cuando se bloquea el envío y, después de una prueba contra muestras, cuántas coincidieron (`12/50 coinciden`). Hacer clic en un nodo lleva a la sección que lo configura; las flechas del teclado mueven entre nodos.
3. **Secciones** — una por nodo, siempre visibles, en el mismo orden del flujo. A la derecha, el panel **Antes de guardar** lista las pendientes por sección (con atajo a cada una) y los botones de guardar/cancelar.

Qué configura cada sección:

- **Fuente** — en **batch**, la búsqueda que alimenta la regla: manual (solo en la búsqueda federada) o cada N minutos con una búsqueda guardada y su ventana. En **vuelo**, el stream de origen (`_centralops.stream`), elegido entre los que la organización recolecta; la elección entra como el primer filtro y aparece también en la lista de filtros — es una sola verdad, en dos vistas.
- **Filtros** — las condiciones (`campo · operador · valor`). Los operadores `en`, `no en` y `existe` solo existen en vuelo. Abajo, **Probar contra muestras** ejecuta la regla sobre una muestra real del vendor y tipo elegidos (prellenados por la fuente) y muestra, por cláusula, si el camino se resolvió y si el valor coincidió.
- **Agrupar** — el campo de agrupación: en batch, la clave de la agregación; en vuelo, la clave de dedup de la Detection. El selector de campos viene del **inventario de la organización** (`GET /mappings/key-sources`): cada sugerencia dice si el camino está **mapeado**, es del **catálogo** OCSF o una etiqueta del **envelope**, y qué vendors lo producen; los caminos del vendor de la fuente elegida suben al tope. Un camino escrito que no consta en el inventario recibe un aviso — la regla compila, pero puede que nunca se resuelva.
- **Unión** (secuencia) — resume los caminos de unión de cada pierna y agrega piernas. En cada **pierna**: etiqueta, stream, el camino de unión **de esa fuente** (p. ej.: `normalized.user.name` en Okta, `normalized.actor.user.name` en Sophos), los filtros y la prueba contra muestras de la propia pierna.
- **Ventana** — mínimo de eventos y ventana en segundos; en batch, el campo de timestamp (obligatorio siempre que haya ventana). En vuelo la ventana va de 10 s a 3600 s y usa el reloj de recepción.
- **Detección** — estado, severidad OCSF, prioridad de evaluación, supresión y, en vuelo, el envío de la Detection al SIEM (evento OCSF 2004) y el tope de claves por ciclo.

### Crear una regla {#criar-uma-regra}

1. Haz clic en **+ Nueva regla**.
2. Dale nombre a la regla y elige el **modo** (y, en vuelo, el **tipo**).
3. Recorre el flujo: fuente, filtros, agrupación, ventana, detección. Usa **Probar contra muestras** antes de guardar.
4. Haz clic en **Crear regla**. Si falta algo, el nodo correspondiente se ilumina y el panel **Antes de guardar** señala la sección.

En batch la regla pasa a evaluarse en la próxima búsqueda federada; en vuelo, a partir del próximo ciclo de recolección.

### Editar una regla {#editar-uma-regra}

1. Haz clic en **Editar** en la fila de la regla. El editor se abre con su flujo ya armado.
2. Modifica lo que necesites y haz clic en **Guardar cambios**.

Si la regla está habilitada, los cambios valen a partir de la próxima búsqueda federada (batch) o del próximo ciclo de recolección (vuelo) — nada se reevalúa retroactivamente.

### Activar / Desactivar {#ativar--desativar}

En el botón de acciones, elige **Activar** o **Desactivar**. Las reglas desactivadas se ignoran en la evaluación.

### Eliminar una regla {#excluir-uma-regra}

Haz clic en el botón de acciones y elige **Eliminar**. Se pide confirmación antes de quitarla.

## Detecciones generadas {#detecções-geradas}

Cuando una regla dispara, se crea una **Detección** con:

- **Fuente**: "correlation" (distinto de "scheduled_query" o "live_query").
- **Severidad**: la que elegiste al crear la regla.
- **Estado**: empieza en "open" — la triajeas en [Detecciones](./detections.md).
- **Clave de dedup**: incluye la clave de agrupación, garantizando que los eventos del mismo grupo no generen duplicados mientras la supresión esté activa.
- **Conteo (`count`)**: empieza en 1 y se incrementa en cada **nueva evaluación de la regla** que reincide en la misma clave de dedup. **No** refleja cuántos eventos se correlacionaron — para eso, mira los eventos en el detalle de la Detección. Consulta [Detecciones](./detections.md#deduplicação-e-supressão).

Ves las Detecciones en **Detecta → Detecciones**.

## Diagnóstico: por qué la regla no dispara {#diagnóstico-por-que-a-regra-não-dispara}

Tu regla está creada y habilitada, pero no genera Detections. Estas son las causas reales, en orden de frecuencia.

### 1. Eval_mode equivocado {#1-eval_mode-errado}

Creaste la regla en modo `batch`, pero esperabas que se ejecutara en tiempo real. O la creaste en `inflight` y esperabas que se ejecutara al final de la búsqueda federada.

**Diagnóstico:** abre la regla. Revisa el campo `eval_mode` (puede estar en pestañas o settings). Cámbialo según sea necesario.

- Batch se ejecuta solo después de que termina una búsqueda federada (necesitas ejecutar una búsqueda manualmente).
- Inflight se ejecuta en el pipeline de recolección, por evento, en tiempo real.

### 2. Regla deshabilitada {#2-regra-desabilitada}

El `Estado` de la regla es "Desactivada" (gris). Las reglas desactivadas no se evalúan.

**Diagnóstico:** en la lista de reglas, busca el ícono de estado. Si está gris, haz clic en acciones → **Activar**.

### 3. Modo batch: ninguna búsqueda ejecutada {#3-modo-batch-nenhuma-busca-executada}

La regla está en batch, pero nunca ejecutaste una búsqueda federada que pudiera activarla.

**Diagnóstico:** ve a **Detecta → Búsqueda federada**, ejecuta una búsqueda que cubra las fuentes y el período de interés, y espera a que concluya. La regla se evalúa al final.

### 4. Where_json no compila {#4-where_json-não-compila}

La cláusula `where` tiene un error de sintaxis o semántica que la vuelve inválida. La regla se rechaza en el boot.

Razones posibles (busca en el **log de la aplicación** el mensaje de rechazo):
- `bad_json`: JSON malformado, u operador numérico (gt/lt/gte/lte) con valor no numérico, o `in`/`nin` sin array, o campo `field` ausente.
- `empty_where`: array vacío o sin ninguna cláusula (en inflight, una regla vacía dispararía el 100 % de los eventos).
- `unknown_op`: operador no reconocido (p. ej.: `"op": "match"`, que no existe).
- `over_cap`: más de 10 cláusulas en una regla (límite inflight).

**Diagnóstico:** abre la regla, valida el JSON — usa un validador de JSON en línea si es necesario. Revisa los operadores: son solo `eq`, `ne`, `contains`, `gt`, `lt`, `gte`, `lte` + `in`, `nin`, `exists` (inflight).

### 5. Modo batch: campo de timestamp vacío o inválido {#5-modo-batch-campo-de-timestamp-vazio-ou-inválido}

Configuraste una ventana (`window_seconds > 0`), pero dejaste `timestamp_field` vacío o apuntando a un campo que no existe.

**Diagnóstico:** abre la regla. Revisa `timestamp_field` — ¿está completado? Si es así, ¿realmente existe en los eventos de esa fuente? Ejecuta una investigación / búsqueda federada para ver un evento de ejemplo, verifica el camino del campo.

Si el campo realmente está ausente o vacío, la **ventana se desactiva en silencio** y la regla pasa a contar todos los eventos del grupo presentes en el resultado de la búsqueda, sin recorte temporal — esto genera un falso positivo, no una falla de disparo, pero es una forma silenciosa de "tu regla no hace lo que esperabas".

### 6. Campo podado por el mapeo (`raw_reduction`) {#6-campo-podado-pelo-mapeamento-raw_reduction}

La fuente está mapeada con un bloque `raw_reduction` que **elimina** o **acorta** el campo que tu regla intenta usar. Ten en cuenta que hoy el campo puede haberse borrado por completo, no solo truncado.

**Diagnóstico:** el bloque `raw_reduction` **no es editable desde el editor visual de mapeo** — vive en la definición JSON y lo modifica quien administra la plataforma. Pide la definición actual del mapeo y verifica si el campo de tu regla cae en algún spec `drop`, `keep_only`, `max_bytes` o `drop_nulls`. Si cae, ajusta el mapeo o reescribe la regla sobre un campo que sobreviva a la poda. Consulta [Especificación del DSL](../normalization/dsl-spec.md).

### 7. El path atraviesa un array {#7-path-atravessa-array}

Un campo de tu `where` está dentro de una lista, p. ej.: `raw.events.0.type`.

**Diagnóstico:** revisa la estructura de los datos. Si el campo está dentro de un array (p. ej.: `events` es una lista), el motor no sabe navegar dentro. Usa un campo de nivel superior, o agrupa por un campo que no requiera entrar en la lista.

### 8. Group_by_field no se resuelve (inflight) {#8-group_by_field-não-resolve-inflight}

Modo inflight: configuraste `group_by_field` apuntando a un campo que no existe o está dentro de un array.

**Diagnóstico:** cada evento coincidente produce una Detection usando `group_by_field` como clave. Si el campo no existe en el evento, la Detection no se crea — en su lugar, ves un error `group_by_unresolved` en los logs. Verifica el campo, o déjalo en blanco (NULL) si quieres una Detection por regla por ciclo.

### 9. Ausencia: el observador estaba detenido {#9-ausência-o-observador-estava-parado}

Una regla de ausencia habilitada que no alerta puede estar **retenida a propósito**: el último tick no encontró el latido del observador (worker detenido, regla fuera del tope por ciclo, Redis no disponible en el flush) o la fuente fijada tenía backlog. Revisa el contador `absence_unobservable` / `absence_source_lagging` en las métricas de la regla y el estado del último tick. Eso no es "la fuente está callada"; es "el motor no pudo afirmar nada".

## Límites y roadmap {#limites-e-roadmap}

### Límites generales {#limites-gerais}

- **Cuota por organización**: existe un límite de reglas por organización. Si recibes un error 409 (Conflict), consulta al administrador.
- **Sin filtros complejos**: los filtros `where` soportan operadores simples: `eq`, `ne`, `contains`, `gt`/`lt`/`gte`/`lte`. Para lógica avanzada (OR, NOT, wildcards), usa la [Búsqueda federada](./search.md) y analiza manualmente.

### Límites específicos de inflight {#limites-específicos-do-inflight}

- **50 reglas por ciclo**: máximo de reglas inflight cargadas y evaluadas en un ciclo de recolección. La carga ordena y corta en el tope — **sin offset, sin cursor y sin rotación**. No hay oleadas ni cola: el **mismo** conjunto se ejecuta en cada ciclo y las excedentes **nunca** se evalúan; esperar no lo resuelve. **Quién sobrevive al corte es decisión tuya**, mediante el campo `eval_priority` de la regla (orden: `eval_priority` **decreciente**, `id` creciente como desempate). Toda regla nace con `eval_priority = 0`, así que sin ninguna prioridad definida el corte queda siendo el histórico — las de **menor `id`**, es decir, las más antiguas — y la regla que acabas de escribir es la primera en quedar fuera. Sube su `eval_priority` para fijarla — en el campo **Prioridad de evaluación** de la sección Detección del editor, o mediante el `PATCH` de la regla en la API. El worker emite un `warning` en cada ciclo truncado **nombrando las reglas cortadas**, y la pantalla **Detecta → Correlación** marca la fila con el sello **No evaluada**.
- **10 cláusulas por regla**: máximo de predicados en el `where_json` de una regla inflight. Una regla con 11 cláusulas se rechaza en compile-time.
- **500 comparaciones por evento (presupuesto validado en el boot)**: el producto `INFLIGHT_MAX_RULES_PER_CYCLE × INFLIGHT_MAX_WHERE_CLAUSES` no puede pasar de 500 — es el trabajo máximo del matcher en el hot path. **No existe acumulador en tiempo de ejecución**: ninguna regla se descarta por las cláusulas de otra, y el tope de cláusulas se mide regla por regla (ver el ítem anterior). El guard es de **boot** — elevar los dos topes más allá de 500 en el `.env` hace que la aplicación **no arranque**, con el error señalando cuál reducir.
- **50 claves de dedup por regla por ciclo**: si una regla genera más de 50 variaciones (p. ej.: 100 IPs diferentes en un ciclo usando `group_by_field="normalized.src_endpoint.ip"`), las primeras 50 generan Detections, las demás no — pero **todas las coincidencias se siguen contando en los logs**. Ningún evento se pierde. Esto suele indicar que `group_by_field` tiene una cardinalidad muy alta (p. ej.: un ID único por evento). Ajusta la regla o revisa la agrupación.

:::note[Qué hacer al alcanzar los topes]
- **¿Demasiadas reglas?** Sube la `eval_priority` de las que necesitan ejecutarse (campo **Prioridad de evaluación** del editor, o `PATCH` en la API) — pasan al frente en el corte, y las demás siguen guardadas y visibles. Luego revisa cuáles aún tienen sentido y deshabilita las menos importantes.
- **¿Demasiadas cláusulas?** Simplifica la lógica del `where` — combina predicados o usa campos más específicos.
- **¿Demasiadas claves de dedup?** Revisa `group_by_field` — quizá sea demasiado granular. P. ej.: si agrupas por `user.id` y tienes miles de usuarios por ciclo, cada uno genera una clave diferente. Considera agrupar por `user.department` o dejarlo en blanco (una Detection por regla).
:::

### Roadmap {#roadmap}

- **Batch**: disparador continuo en el pipeline (inflight ya cubre esto). Agendamiento propio (sin necesidad de ejecutar una búsqueda manual).
- **Tipo**: secuencia ORDENADA (A → B → C; la v1 del tipo `sequence` es un conjunto, sin orden), agregaciones (suma, promedio), reglas SQL personalizadas.
- **Batch: sin `timestamp_field`**: fallback automático al timestamp de ingestión (hoy la ventana se desactiva en silencio).

## Paso a paso {#passo-a-passo}

### Crear una regla para detectar fuerza bruta {#criar-uma-regra-para-detectar-brute-force}

1. Abre **Detecta → Correlación**.
2. Haz clic en **+ Nueva regla**.
3. Completa:
   - **Nombre**: "Brute-force SSH"
   - **Descripción**: "Múltiples conexiones SSH fallidas desde la misma IP"
   - **Campo de agrupación**: `normalized.src_endpoint.ip`
   - **Umbral mínimo**: 10
   - **Ventana de tiempo**: 300 (5 minutos)
   - **Campo de timestamp**: `event.timestamp` (sin él la ventana de 5 minutos no se aplica)
   - **Filtros**: agrega `event.action eq "ssh_login_failed"`
   - **Severidad**: High
   - **Supresión**: 3600

4. Haz clic en **Guardar**.

5. Abre **Detecta → Búsqueda federada** y ejecuta una búsqueda que cubra las fuentes y el período de interés.

Cuando esa búsqueda termine, la regla se evalúa sobre sus resultados: si hay 10 o más fallas de SSH de la misma IP dentro de una ventana de 5 minutos, se crea una Detección. Repite la búsqueda siempre que quieras reevaluar — la regla no se ejecuta sola.

### Revisar y triajear una Detección generada {#revisar-e-triagem-de-uma-detecção-gerada}

1. Abre **Detecta → Detecciones**.
2. Filtra por estado "open".
3. Haz clic en una Detección con `source = "correlation"`.
4. En el detalle, mira la regla que la generó y los eventos que la activaron.
5. Cambia el estado a "acknowledged" (investigando) o "closed" (resuelto/falso positivo).

### Ajustar una regla que genera muchos falsos positivos {#ajustar-uma-regra-que-gera-muitos-falsos-positivos}

1. Abre **Detecta → Correlación**.
2. Haz clic en editar en la regla problemática.
3. **Revisa primero el campo de timestamp.** Si está vacío, la ventana no se está aplicando y la regla cuenta todos los eventos del grupo en el resultado de la búsqueda — esa es la causa más común de falsos positivos. Complétalo con un campo que exista en los eventos de esa fuente.
4. Aumenta `min_count` (p. ej.: de 5 a 10).
5. O reduce `window_seconds` para exigir una concentración mayor en menos tiempo.
6. O agrega un filtro más específico en la cláusula `where`.
7. Haz clic en **Guardar**. Los cambios valen a partir de la próxima búsqueda federada.

## Próximos pasos {#próximos-passos}

- **¿Quieres triajear las Detecciones generadas?** Ve a **Detecta → Detecciones** ([Detecciones](./detections.md)).
- **¿Quieres que tus reglas se ejecuten?** Ejecuta una **Detecta → Búsqueda federada** ([Búsqueda federada](./federated-search.md)) — es lo que dispara la evaluación de las reglas habilitadas.
- **¿Quieres ver todos los eventos?** Busca en el destino que los recibió. Consulta [dónde buscar eventos](./search.md).
