---
sidebar_position: 2
title: Editor de mapeo — referencia de campos
description: Qué hace cada opción del editor de mapeo y cuándo usarla — traducir campos de un proveedor al estándar OCSF directamente desde la interfaz.
---

# Editor de mapeo — referencia de campos

El editor de mapeo es donde le enseñas a CentralOps a traducir los eventos de un proveedor al estándar único de la plataforma (OCSF). Cada regla que creas dice: "toma este campo del evento original y grábalo en este campo estandarizado", aplicando conversiones por el camino (texto a número, zona horaria de fecha, tablas de traducción, etc.).

Editas los mapeos en la interfaz, sin escribir código de infraestructura. La ruta es:

- Menú **Normaliza -> Mapeos** para ver y editar todos los mapeos.
- O, a partir de un conector específico, en **Recolecta -> Integraciones**, abre la integración y ve a su sección de mapeo.

Cada mapeo tiene una lista de **reglas**. Cada regla graba un campo del evento normalizado. Armas las reglas desde el editor y validas el resultado antes de guardar.

## Cuándo usar {#quando-usar}

Usa el editor de mapeo cuando:

- **Un nuevo proveedor entró en producción y los campos llegan "crudos".** Necesitas indicar qué campos del producto se convierten en severidad, hora, IP de origen, usuario, etc., para que los eventos lleguen correctos a los destinos, que es donde después buscas el evento (tu SIEM, data lake o bucket).
- **El proveedor envía la severidad como texto y el estándar espera número.** Ej.: el producto envía `high`, `medium`, `low` y OCSF necesita `4`, `3`, `2`. Creas una tabla de traducción en la regla (ver [Tabla de traducción](#tabela-de-tradução-value_map)).
- **Eventos importantes están yendo a parar a Cuarentena por falta de un campo crítico.** Marcas el campo como obligatorio para garantizar que cualquier evento sin él sea aislado para revisión en lugar de pasar a medias (ver [Campo obligatorio](#campo-obrigatório-required)).
- **El proveedor cambió el nombre de un campo o empezó a enviar la misma información en lugares distintos.** Agregas fuentes alternativas para la misma regla (ver [Fuentes alternativas](#fontes-alternativas-fallback_source)).

## Antes de empezar: validar antes de guardar {#antes-de-começar-validar-antes-de-salvar}

Siempre que termines de armar o ajustar reglas, ejecuta la **validación (ensayo/dry-run)** dentro del propio editor antes de guardar. Aplica el mapeo a eventos de ejemplo y muestra, campo por campo, lo que cada regla produciría. Úsala para comprobar que las severidades, horas y demás campos salen como esperas. Cuando estés satisfecho, guarda la nueva versión del mapeo — el historial de versiones queda registrado y se puede comparar.

---

## Estructura de una regla {#estrutura-de-uma-regra}

Cada regla responde dos preguntas: **de dónde viene el valor** y **a dónde va**. Las demás opciones son transformaciones aplicadas en el camino.

| Opción en la regla | Qué hace | ¿Obligatoria? |
|----------------|-----------|--------------|
| Campo de destino (`target`) | A qué campo estandarizado va el valor | Sí |
| Campo de origen (`source`) | De qué campo del evento original viene el valor | Sí* |
| Valor fijo (`const`) | Un valor constante, igual para todos los eventos | Sí* |
| Valor predeterminado (`default`) | Qué usar cuando el origen llega vacío | No |
| Conversión antes de la traducción (`pre_cast`) | Convierte el tipo antes de consultar la tabla de traducción | No |
| Tabla de traducción (`value_map`) | Cambia valores del proveedor por los valores estándar | No |
| Conversión de tipo (`type_cast`) | Convierte el formato final (fecha, número, texto) | No |
| Campo obligatorio (`required`) | Aísla el evento si este campo llega vacío | No |
| Fuentes alternativas (`fallback_source`) | Otros campos a probar si el principal llega vacío | No |
| Condición (`when`) | Solo aplica la regla si una condición es verdadera | No |
| Predeterminado esperado (`expected_always_default`) | Marca que es normal que este campo caiga siempre en el valor predeterminado | No |

\* Toda regla necesita **un campo de origen O un valor fijo** — nunca los dos al mismo tiempo.

---

### Campo de destino (`target`) {#campo-de-destino-target}

**Qué es:** el campo estandarizado (OCSF) que esta regla completa.

**Cómo informarlo:** la ruta del campo separada por punto, por ejemplo:

- `normalized.class_uid`
- `normalized.finding_info.title`
- `normalized.device.name`

**Recuerda:** el campo de destino nunca queda en blanco.

---

### Campo de origen (`source`) {#campo-de-origem-source}

**Qué es:** el campo del evento original (como lo envió el proveedor) de donde se lee el valor.

**Cómo informarlo:** el nombre del campo. Puede ser un campo simple, un campo anidado o una expresión de búsqueda:

| Ejemplo | Qué toma |
|---------|------------|
| `severity` | un campo simple en la raíz del evento |
| `device.name` | un campo dentro de otro |
| `createdAt \|\| raisedAt` | prueba `createdAt`; si está vacío, usa `raisedAt` |

**Comportamiento:**

- Si el origen llega vacío, la regla pasa al **valor predeterminado** (si existe).
- Una lista vacía cuenta como valor completado — no es lo mismo que vacío.

#### Expresiones avanzadas (JMESPath completo) {#expressões-avançadas-jmespath-completo}

El campo de origen no se limita a los tres formatos anteriores. Es una expresión
**[JMESPath](https://jmespath.org/)** completa, y el motor no restringe nada:
filtros, funciones, pipes y selecciones múltiples funcionan todos.

Esto importa en la práctica porque los proveedores usan marcadores para "campo vacío"
en lugar de omitir el campo. Windows, por ejemplo, envía `-` y `0x0`:

| Expresión | Para qué sirve |
|-----------|----------------|
| `[data.win.eventdata.param2][?@!='-']\|[0]` | ignora el valor cuando Windows envía `-` (vacío) |
| `([data.win.eventdata.subStatus][?@!='0x0'&&@!='0x00000000']\|[0]) \|\| data.win.eventdata.status` | usa `subStatus` solo si es significativo; si no, recurre a `status` |
| `to_number(data.win.eventdata.ipPort)` | convierte texto a número dentro de la propia expresión |

Otras funciones útiles: `length()`, `join()`, `sort_by()`, `keys()`, `contains()`.
La [especificación oficial de JMESPath](https://jmespath.org/specification.html)
rige íntegramente.

:::caution[Las expresiones avanzadas cuestan rendimiento]
Solo las rutas simples del tipo `a.b.c` (letras ASCII, números y `_`) usan el
resolvedor rápido. **Cualquier** filtro, pipe o función cae en el intérprete
completo de JMESPath — que ya se midió como el 64% del tiempo de normalización en un
mapping grande.

Usa las formas avanzadas donde valgan la pena (como el filtro de `-` de arriba, que una
ruta simple no puede expresar) y prefiere `a.b.c` cuando ambas
resuelven. En un mapping con más de 100 reglas, la diferencia es visible.
:::

#### Leer el resultado del preprocesamiento (`_`) {#ler-o-resultado-do-pré-processamento-_}

Un origen que **empieza con `_`** no lee el evento original: lee el resultado de las
etapas de **preprocesamiento** (`preprocess`). Úsalo cuando el valor necesita
extraerse antes — por ejemplo, un JSON incrustado dentro de un campo de texto.

Esta es una convención de CentralOps, no de JMESPath.

```json
{ "target": "normalized.device.name", "source": "_parsed.hostname" }
```

> **Origen o valor fijo, nunca los dos.** Cada regla usa **o** un campo de origen **o** un valor fijo. Si completas los dos, la validación acusa error (ver [Cuando algo sale mal](#quando-algo-dá-errado)).

---

### Valor fijo (`const`) {#valor-fixo-const}

**Qué es:** un valor constante, grabado igual en todos los eventos de ese proveedor — sin leer nada del evento original.

**Cuándo usarlo:** para campos OCSF que son siempre los mismos para un proveedor. Por ejemplo, el código de la clase del evento, o una etiqueta fija como `Detection Finding`.

**Comportamiento:** el valor fijo aún pasa por las etapas de **valor predeterminado**, **tabla de traducción** y **conversión de tipo**, si las configuras.

---

### Valor predeterminado (`default`) {#valor-padrão-default}

**Qué es:** qué grabar cuando el origen (o el valor fijo) llega vacío.

**Comportamiento:**

- Si el valor estaba vacío, se convierte en el valor predeterminado.
- Si el valor llegó completado, el predeterminado se ignora.

Es lo primero que se aplica después de leer el origen.

---

### Conversión antes de la traducción (`pre_cast`) {#conversão-antes-da-tradução-pre_cast}

**Qué es:** una conversión de tipo aplicada **antes** de consultar la tabla de traducción.

**Cuándo usarla:** el proveedor envía el valor en un tipo, pero tu tabla de traducción usa otro. Ejemplo clásico: el producto envía la severidad como número (`0` a `10`), pero las claves de tu tabla son texto (`high`, `medium`, `low`). Conviertes número a texto antes de la búsqueda.

Los tipos de conversión disponibles están en la [Referencia de operadores](operators-reference.md#operadores-de-conversão-de-valor).

---

### Tabla de traducción (`value_map`) {#tabela-de-tradução-value_map}

**Qué es:** una tabla que cambia los valores del proveedor por los valores que exige el estándar.

**Cuándo usarla:** el proveedor envía categorías en texto y OCSF espera códigos numéricos — el caso más común es la severidad.

| Valor del proveedor | Valor estandarizado |
|---------------------|-------------------|
| `critical` | `5` |
| `high` | `4` |
| `medium` | `3` |
| `low` | `2` |
| `info` | `1` |

**Comportamiento:**

- Si el valor de entrada está en la tabla, usa el valor traducido.
- Si no está, el valor pasa sin alteración (o cae en el **valor predeterminado**, si defines uno).
- La búsqueda por texto no distingue mayúsculas de minúsculas — `high` y `HIGH` se tratan igual.

---

### Conversión de tipo (`type_cast`) {#conversão-de-tipo-type_cast}

**Qué es:** la conversión del formato final del valor, aplicada al último.

**Ejemplos de uso:**

- Convertir una fecha en texto (ISO) al formato de hora del estándar.
- Forzar un texto a mayúsculas.
- Convertir un texto numérico en número.

Los tipos de conversión disponibles están en la [Referencia de operadores](operators-reference.md#operadores-de-conversão-de-valor).

---

### Campo obligatorio (`required`) {#campo-obrigatório-required}

**Qué es:** marca el campo como indispensable. Si el valor final llega vacío, el evento completo se aísla para revisión.

**Cuándo usarlo:** para campos OCSF que no pueden faltar — por ejemplo la hora del evento o el identificador del hallazgo. Al marcarlo como obligatorio, cualquier evento sin ese campo va a **Cuarentena** en lugar de seguir incompleto, lo que evita alertas "rotas" en las pantallas de operación.

**Qué pasa cuando falta:** el evento aparece en **Normaliza -> Cuarentena**, con el motivo indicando que faltó un campo del mapeo. Desde ahí revisas el evento, corriges el mapeo y reprocesas.

---

### Fuentes alternativas (`fallback_source`) {#fontes-alternativas-fallback_source}

**Qué es:** una lista de otros campos a probar, en orden, si el campo de origen principal llega vacío.

**Cuándo usarlas:** el proveedor coloca la misma información en campos distintos según el tipo de evento, o cambió el nombre del campo entre versiones. Listas las alternativas y la plataforma las prueba una por una.

**Comportamiento:**

1. Prueba el campo de origen principal.
2. Si llega vacío, prueba la primera alternativa.
3. Continúa hasta encontrar un valor completado.
4. Si todas llegan vacías, usa el **valor predeterminado**.

---

### Condición (`when`) {#condição-when}

**Qué es:** un filtro que hace que la regla corra **solo cuando** una condición sea verdadera.

**Cuándo usarla:** solo quieres completar un campo en ciertos eventos. Por ejemplo, grabar el correo del remitente únicamente cuando el evento realmente tenga un remitente.

**Comportamiento:** si la condición no se cumple, la regla se **omite** por completo — el campo de destino queda sin escribirse (a diferencia de grabar vacío).

Las condiciones disponibles están en la [Referencia de operadores](operators-reference.md#operadores-de-condição).

---

### Predeterminado esperado (`expected_always_default`) {#padrão-esperado-expected_always_default}

**Qué es:** una marca informativa. Indica que es normal que este campo siempre caiga en el valor predeterminado, porque el proveedor simplemente no proporciona esa información.

**Cuándo usarlo:** durante la validación, la plataforma avisa cuando una regla está usando siempre el valor predeterminado (señal de que puede estar mal configurada). Si sabes que es lo esperado — el proveedor no tiene ese dato — marca esta opción para que la advertencia no aparezca.

**Importante:** esta marca no cambia el resultado de la regla. Solo silencia la advertencia de validación para casos conocidos.

---

## Etapas de preparación (preprocess) {#etapas-de-preparação-preprocess}

Algunos proveedores entregan parte de la información "envuelta" — por ejemplo, un campo de texto que en realidad contiene otro evento en formato JSON. Las **etapas de preparación** corren una vez por evento, antes de cualquier regla, para "desenvolver" ese contenido y dejarlo disponible para que las reglas lo lean.

Hoy la operación de preparación disponible es la lectura de un campo de texto que contiene JSON, transformándolo en campos navegables. Después de la preparación, tus reglas pueden apuntar a los campos del interior de ese contenido.

| Qué informas | Significado |
|--------------------|-------------|
| La operación | Qué preparación aplicar (actualmente, leer texto JSON) |
| El campo de origen | De dónde viene el contenido envuelto, en el evento original |
| El destino interno | Dónde guardar el resultado para que las reglas lo usen |
| Tolerancia a errores | Si está activada, el contenido malformado se ignora en silencio en lugar de fallar |

Las operaciones de preparación disponibles están en la [Referencia de operadores](operators-reference.md#operador-de-pré-processamento).

---

## Reducción del evento bruto (`raw_reduction`) {#redução-do-evento-bruto-raw_reduction}

Todo evento entregado lleva, además del evento normalizado (OCSF), una copia del payload que envió el proveedor. Esa copia es útil para peritaje — y es también la mayor parte del volumen que pagas en el destino.

El bloque `raw_reduction` poda esa copia. Es **hermano** de las reglas (queda en el mismo nivel que `preprocess` y `rules`) y corre **después** de que todas las reglas ya leyeron el payload completo, de modo que la normalización nunca pierde fidelidad por causa de la poda.

| Operación | Qué hace |
|---|---|
| `max_bytes` | Acorta un texto largo a N bytes. El JSON sigue siendo válido — solo el valor queda más corto. |
| `max_items` | Mantiene solo los primeros N ítems de una lista. |
| `drop` | **Elimina el campo completo.** Úsalo en lo que se volvió basura después de la extracción. |
| `keep_only` | Mantiene solo los hijos listados bajo la ruta y elimina los demás — incluso campos que el proveedor agregue en el futuro. |
| `drop_nulls` | Elimina todos los campos de valor nulo, a cualquier profundidad. Es global: no recibe ruta. |

Una ruta puede atravesar listas con `[]`: `alerts[].evidences` aplica la operación al campo `evidences` de **cada** ítem de la lista `alerts`.

### Ejemplo {#exemplo}

```json
{
  "raw_reduction": [
    { "path": "rawData.lineage", "drop": true },
    { "path": "full_log", "max_bytes": 16384 },
    { "path": "alerts[].evidences", "drop": true },
    { "drop_nulls": true }
  ]
}
```

Este es el patrón que usan los mapeos de fábrica: descartar los subárboles que el preprocesamiento ya extrajo (se vuelven duplicado puro), acortar los textos gigantes y limpiar los campos nulos.

:::note[Dónde se edita este bloque]
El `raw_reduction` **no aparece en el editor visual de mapeo** — vive en la definición JSON, modificada por quien administra la plataforma. Si un campo que esperabas desapareció del payload bruto, aquí es donde se verifica.
:::

:::tip[Poda por mapeo x descarte por ruta]
El `raw_reduction` elimina lo que es basura para **todos los destinos** — es conocimiento sobre el proveedor. Para decidir si un destino específico recibe o no el payload bruto (el data lake lo quiere, el SIEM cobrado por volumen quizá no), usa la opción **Descartar el evento bruto** de la regla de enrutamiento. Consulta [Enrutamiento](../outputs/routing.md).
:::

---

## En qué orden ocurren las transformaciones {#em-que-ordem-as-transformações-acontecem}

Para cada regla, la plataforma aplica las opciones en este orden:

1. **Lee el origen** (o usa el valor fijo).
2. **Valor predeterminado** — si llega vacío, usa el predeterminado.
3. **Conversión antes de la traducción** — ajusta el tipo para la tabla.
4. **Tabla de traducción** — cambia el valor por el estandarizado.
5. **Conversión de tipo** — ajusta el formato final.
6. **Graba** en el campo de destino.

Conocer este orden ayuda a entender por qué, por ejemplo, la conversión de número a texto debe ir **antes** de la tabla de traducción de severidad.

---

## Construir listas de observables {#construir-listas-de-observáveis}

Hay un tipo especial de regla para armar **listas de observables** (IPs, correos, hashes, etc.) a partir de varios campos del evento a la vez. En lugar de una regla por ítem, describes cada observable que quieres extraer y la plataforma arma la lista.

Para cada ítem informas:

| Qué informas | Significado |
|--------------------|-------------|
| Nombre y tipo | Cómo identificar el observable (ej.: "dirección IP", "dirección de correo") |
| El campo de origen | De dónde leer el valor en el evento |
| Expandir lista | Si el campo ya es una lista (ej.: varios destinatarios), genera un observable por ítem |

A nivel de la regla también puedes:

- **Omitir vacíos** — no crea observables sin valor.
- **Eliminar duplicados** — descarta repeticiones, conservando la primera ocurrencia.

Para un paso a paso, consulta el [Cookbook](cookbook.md) y los [Casos de uso](use-cases.md).

---

## Cuando algo sale mal {#quando-algo-dá-errado}

Descubres problemas de mapeo en dos momentos.

### Al guardar (problema en la definición de la regla) {#ao-salvar-problema-na-definição-da-regra}

Si una regla está mal armada, la plataforma **bloquea el guardado** y muestra una advertencia de validación en la pantalla del editor, indicando qué regla o campo tiene el error. Los casos más comunes son:

- La expresión del campo de origen está escrita de forma inválida.
- El nombre de una conversión de tipo no existe.
- La regla tiene campo de origen **y** valor fijo al mismo tiempo.
- Faltó un campo obligatorio en la propia regla.

**Qué hacer:** corrige la regla señalada por la advertencia y ejecuta la validación nuevamente antes de guardar. Siempre accedes al editor por **Normaliza -> Mapeos** (o por la sección de mapeo de la integración en **Recolecta -> Integraciones**).

### Al procesar eventos (problema con un evento real) {#ao-processar-eventos-problema-com-um-evento-real}

Incluso con el mapeo guardado y válido, un evento específico puede fallar — por ejemplo, un campo obligatorio llegó vacío, o un valor no pudo convertirse (texto donde se esperaba número). En esos casos el evento va a **Cuarentena**.

**Qué hacer:**

1. Abre **Normaliza -> Cuarentena** para ver los eventos aislados y el motivo de cada uno.
2. Usa el motivo para identificar qué regla necesita ajuste (campo obligatorio, conversión, etc.).
3. Corrige el mapeo en el editor y reprocesa los eventos aislados.

Para una guía detallada, consulta [Resolución de problemas](troubleshooting.md).
