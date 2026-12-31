---
sidebar_position: 4
title: Referencia de operadores de mapeo
description: Catálogo de los operadores disponibles en el editor de mapeo — qué hace cada uno, cuándo usarlo y qué ocurre cuando una conversión falla.
---

# Referencia de operadores de mapeo

Los operadores son las transformaciones que aplicas a cada campo al armar un mapeo de normalización. Convierten el valor que envía el proveedor (una fecha en texto, un "true"/"false", una puntuación de 0 a 1) al formato que CentralOps espera para búsqueda y correlación.

Usas estos operadores en el **editor de mapeo**, dentro del menú **Normaliza -> Mapeos**, al definir cómo cada campo de origen se convierte en un campo normalizado.

## Cuándo usarlos {#quando-usar}

- **Onboarding de un nuevo proveedor.** Agregaste una integración y los eventos llegan con fechas en texto, severidad como string y puntuaciones en otra escala. Usa los operadores de conversión para dejar todo en el estándar antes de guardar el mapeo.
- **Eventos cayendo en la cola de cuarentena.** En **Normaliza -> Cuarentena** ves eventos rechazados porque un campo no pudo convertirse (ej.: una fecha inválida). Esta página ayuda a identificar qué operador estaba involucrado y cómo ajustar la regla.
- **Refinar un mapeo existente.** Los alertas de un proveedor tienen texto en mayúsculas y minúsculas mezcladas, espacios de más o listas con elementos repetidos, lo que estorba a los filtros y agrupaciones. Usa operadores como minúscula, quitar espacios o quitar duplicados para dejar los datos consistentes.

## Qué ocurre cuando una conversión falla {#o-que-acontece-quando-uma-conversão-falha}

Cuando un operador no logra convertir un valor (por ejemplo, una fecha en formato inválido o un texto donde se esperaba un número), el evento se envía a la **cola de cuarentena** con el motivo de la falla. No se descarta: puedes revisar y reprocesar esos eventos en **Normaliza -> Cuarentena** después de corregir el mapeo.

A lo largo de esta página, "va a cuarentena" significa exactamente eso — el evento queda retenido y visible en la pantalla de Cuarentena hasta que ajustes la regla y reprocesees.

:::tip[Cómo probar antes de guardar]
El editor de mapeo permite probar el resultado de una regla contra eventos de ejemplo antes de publicar. Usa esa prueba para confirmar que la conversión produce el valor esperado y no manda eventos a cuarentena.
:::

---

## Operadores de conversión de valor {#operadores-de-conversão-de-valor}

Convierten un valor de un tipo a otro (texto, número, fecha, lista, sí/no). Son la categoría más usada en el día a día.

### Fecha en texto -> fecha interna (`iso_to_epoch`) {#data-em-texto---data-interna-iso_to_epoch}

Convierte una fecha/hora en texto (formato ISO-8601, como `2026-04-27T12:30:00Z`) al formato de hora interno usado por CentralOps: **milisegundos desde 1970**, que es como OCSF define el tipo `timestamp_t`. Son 13 dígitos, no 10.

| Situación | Resultado |
|----------|-----------|
| `2026-04-27T12:30:00Z` | convertido a la hora interna correspondiente |
| Fecha con zona horaria, ej. `...+05:00` | ajustada correctamente a la zona horaria indicada |
| El proveedor ya envía un número en **milisegundos** | se mantiene tal cual |
| El proveedor ya envía un número en **segundos** | multiplicado por 1000 |
| Campo vacío | va a cuarentena (define un valor predeterminado antes de la conversión para tratar la ausencia) |

**Cómo distingue CentralOps segundos de milisegundos.** Cuando el proveedor entrega la hora ya como número, no hay forma de saber la unidad por el tipo — CrowdStrike envía segundos, CloudWatch envía milisegundos. CentralOps usa el umbral de `100.000.000.000` (10<sup>11</sup>): por debajo de él el valor se lee como segundos y se multiplica por 1000; a partir de él ya se considera milisegundos. El umbral es seguro en ambos extremos — como segundos equivale al año 5138, y como milisegundos a marzo de 1973.

**Atención a la zona horaria.** Si el proveedor envía la fecha sin zona horaria (ej.: `2026-04-27T12:30:00`), CentralOps asume UTC. Si el proveedor opera en otra zona horaria, alinéalo con el administrador de la plataforma para evitar horas desplazadas.

### Fecha interna -> fecha en texto (`epoch_to_iso`) {#data-interna---data-em-texto-epoch_to_iso}

Hace el camino inverso: convierte la hora interna (milisegundos) de vuelta a texto ISO-8601 con sufijo `Z`. Usa la **misma** regla de umbral de `iso_to_epoch`, así que un valor en segundos también se interpreta correctamente y la ida y vuelta entre ambos operadores cierra.

| Situación | Resultado |
|----------|-----------|
| Hora interna | `2026-04-27T12:30:00Z` |
| Campo vacío | va a cuarentena |

Si el proveedor envía una hora en texto que no puede interpretarse (ej.: `not-a-number`), el evento va a cuarentena.

### Cualquier valor -> texto (`to_str`) {#qualquer-valor---texto-to_str}

Convierte cualquier valor completado en texto. Útil cuando un campo numérico necesita volverse texto para búsqueda o visualización.

| Situación | Resultado |
|----------|-----------|
| Número `42` | `"42"` |
| Lista `[1, 2, 3]` | `"[1, 2, 3]"` |
| Campo vacío | va a cuarentena |

### Valor -> número entero (`to_int`) {#valor---número-inteiro-to_int}

Convierte texto o número decimal en un número entero.

| Situación | Resultado |
|----------|-----------|
| Texto `"42"` | `42` |
| Decimal `42.7` | `42` (corta la parte decimal, no redondea) |
| Ya entero | se mantiene |
| Texto sin número, ej. `"not-a-number"` | va a cuarentena |

**Atención.** Un campo de tipo sí/no no puede convertirse directamente en entero. Si necesitas transformar sí/no en `1`/`0`, usa el mapa de valores de la propia regla (asociando, por ejemplo, `true` a `1` y `false` a `0`).

### Valor -> sí/no (`to_bool`) {#valor---simnão-to_bool}

Convierte texto o número en un valor verdadero/falso.

| Entrada | Resultado |
|---------|-----------|
| `true`, `1`, `yes`, `y` (sin distinción de mayúsculas) | verdadero |
| `false`, `0`, `no`, `n`, vacío | falso |
| Número distinto de cero | verdadero |
| Número `0` | falso |
| Texto ambiguo, ej. `"maybe"` | va a cuarentena |

### Puntuación 0–1 -> porcentaje 0–100 (`score_to_percent`) {#pontuação-01---percentual-0100-score_to_percent}

Convierte una puntuación en la escala de 0 a 1 (ej.: confianza de un alerta) a un porcentaje de 0 a 100.

| Situación | Resultado |
|----------|-----------|
| `0.75` | `75` |
| Valor ya entre 0 y 100 | se mantiene |
| Valor fuera del intervalo, ej. `150` | va a cuarentena |
| Campo vacío | permanece vacío (sin error) |

**Atención.** Verifica primero la escala del proveedor. Si ya envía la puntuación de 0 a 100, no apliques esta conversión — espera valores entre 0 y 1 y rechazaría el valor.

### Texto en minúsculas (`lowercase`) y mayúsculas (`uppercase`) {#texto-em-minúsculas-lowercase-e-maiúsculas-uppercase}

Estandarizan el uso de mayúsculas y minúsculas del texto. Muy útiles para dejar búsquedas y agrupaciones consistentes (ej.: `HTTP`, `Http` y `http` se vuelven un único valor).

| Operador | `HTTP` se convierte en | Campo vacío |
|----------|-------------|-------------|
| Minúsculas | `http` | permanece vacío |
| Mayúsculas | `HTTP` | permanece vacío |

Aplicarlo a un valor que no es texto (un número, por ejemplo) envía el evento a cuarentena.

### Quitar espacios en los extremos (`trim`) {#remover-espaços-nas-pontas-trim}

Quita los espacios en blanco al inicio y al final del texto. Los espacios internos no se ven afectados.

| Situación | Resultado |
|----------|-----------|
| `"  exemplo  "` | `"exemplo"` |
| Campo vacío | permanece vacío |

### Envolver en lista (`to_array`) {#envolver-em-lista-to_array}

Transforma un valor único en una lista de un elemento. Si el valor ya es una lista, la mantiene tal cual. Útil para campos OCSF que siempre esperan una lista.

| Situación | Resultado |
|----------|-----------|
| `"exemplo"` | `["exemplo"]` |
| `["a", "b"]` | `["a", "b"]` |
| Campo vacío | lista vacía `[]` |

### Quitar duplicados (`dedup`) {#remover-duplicados-dedup}

Quita los elementos repetidos de una lista, preservando el orden de la primera aparición.

| Situación | Resultado |
|----------|-----------|
| `[1, 2, 1, 3]` | `[1, 2, 3]` |
| Lista vacía | lista vacía |
| Campo vacío | permanece vacío |

**Atención.** Para listas de valores simples (textos, números) la eliminación funciona con normalidad. Para listas de elementos compuestos, prefiere la regla de construcción de lista (descrita más abajo), que ofrece control fino sobre por qué campo deduplicar.

### Tácticas MITRE de Sophos -> formato OCSF (`mitre_tactic_to_ocsf`) {#táticas-mitre-do-sophos---formato-ocsf-mitre_tactic_to_ocsf}

Convierte las tácticas MITRE en el formato que envía la integración de Sophos al formato OCSF usado por CentralOps.

| Situación | Resultado |
|----------|-----------|
| Tácticas en formato Sophos | convertidas al formato OCSF |
| Elementos sin táctica completada | descartados silenciosamente |
| Elementos incompletos (falta identificador o nombre) | va a cuarentena |
| Campo vacío | permanece vacío |

**Atención.** Este operador es específico del formato de la integración de Sophos. Si otro proveedor envía tácticas MITRE en un formato diferente, no se aplica — habla con el administrador de la plataforma sobre el soporte del formato de ese proveedor.

### IDs MITRE ATT&CK -> formato OCSF (`mitre_ids_to_ocsf`) {#ids-mitre-attck---formato-ocsf-mitre_ids_to_ocsf}

Convierte una lista de identificadores de MITRE ATT&CK, como `T1059.004`, `T1071` y `TA0011`, en los objetos de ataque de OCSF. Una técnica con subtécnica se convierte en `technique` + `sub_technique`; una táctica se convierte en `tactic`. Solo se completa el identificador: el nombre no se inventa.

| Situación | Resultado |
|----------|-----------|
| `T1059.004` | técnica `T1059` y subtécnica `T1059.004` |
| `TA0011` | táctica `TA0011` |
| Identificador fuera del formato | descartado (el resto de la lista se convierte) |
| Identificador repetido | sale una vez |
| Campo vacío | permanece vacío |

---

## Operadores de condición {#operadores-de-condição}

Permiten aplicar una regla solo cuando se cumple una condición. Si la condición es falsa, la regla se ignora para ese evento. Úsalos cuando un campo solo debe completarse en ciertos casos (ej.: definir la dirección del tráfico solo cuando el proveedor informa que es de salida).

### El campo existe (`exists`) {#campo-existe-exists}

Verdadero cuando el campo de origen está completado (no vacío). Útil para copiar un valor solo cuando realmente viene en el evento.

- Una lista u objeto vacío cuentan como "existe".
- Un campo ausente o vacío cuenta como "no existe".

### El campo es igual a (`equals`) {#campo-é-igual-a-equals}

Verdadero cuando el campo de origen es exactamente igual a un valor que defines.

- La comparación distingue tipo y mayúsculas: `"Outbound"` es diferente de `"outbound"`, y el número `3` es diferente del texto `"3"`.
- Si el campo está vacío, la condición es falsa.

### El campo está en una lista (`in`) {#campo-está-em-uma-lista-in}

Verdadero cuando el valor del campo es uno de los valores de una lista que defines (ej.: severidad `critical` o `high`).

- El orden de los valores en la lista no importa.
- Si el campo está vacío, la condición es falsa.
- La lista de valores es fija, definida en la propia regla.

### Negación (`not`) {#negação-not}

Invierte una condición: la regla se aplica cuando la condición interna es falsa. Por ejemplo, "completar la dirección del tráfico solo cuando no sea `unknown`".

Evita encadenar negaciones dentro de negaciones — queda difícil de leer. Prefiere reescribir la condición de forma directa.

---

## Operador de preprocesamiento {#operador-de-pré-processamento}

Corre una vez por evento, antes de las demás reglas, para preparar datos que están "envueltos" dentro de un campo.

### Interpretar texto JSON (`json_parse`) {#interpretar-texto-json-json_parse}

Algunos proveedores envían parte del alerta como un texto JSON dentro de un único campo. Este operador interpreta ese texto y expone los campos internos para que puedas mapearlos con normalidad en las reglas siguientes.

Al configurarlo, indicas:

| Campo | Para qué sirve |
|-------|----------------|
| Campo de origen | de dónde extraer el texto JSON dentro del evento en bruto |
| Destino | dónde guardar el resultado interpretado, para usarlo en las reglas siguientes |
| Modo tolerante | cuando está activado, los textos con error se ignoran en silencio; cuando está desactivado, un texto inválido manda el evento a cuarentena |

**Comportamiento:**

- Campo vacío en el origen: no se interpreta nada, sigue vacío.
- Texto JSON válido: los campos internos quedan disponibles para las reglas.
- Texto malformado: va a cuarentena (o se ignora, si el modo tolerante está activado).
- Los eventos con payload JSON muy grande se rechazan automáticamente por protección de la plataforma, incluso en modo tolerante. Ese límite lo define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarlo, habla con el administrador de la plataforma.

**Recomendaciones:**

- Activa el modo tolerante para proveedores con problemas ocasionales de codificación, para no poner en cuarentena eventos por un registro aislado.
- Si usas más de un preprocesamiento en el mismo mapeo, dale destinos diferentes a cada uno para evitar conflictos.

---

### Leer pares `clave=valor` (`kv_parse`) {#ler-pares-chavevalor-kv_parse}

Muchos equipos envían el log así: `srcip=10.0.0.1 action="deny" msg="puerto cerrado"`. Este operador separa los pares y guarda cada uno como campo.

- Las comillas son opcionales.
- Si la clave aparece dos veces, vale la primera.
- Las claves que empiezan con `_` se ignoran.
- El límite es de 512 pares y 1 MiB por evento, incluso en modo tolerante. Por encima de eso, el evento va a la cuarentena.

### Leer la hora de FortiGate (`fortios_time`) {#ler-a-hora-do-fortigate-fortios_time}

Averigua la hora del evento a partir de los campos de FortiGate: `eventtime` o, si falta, `date`, `time` y `tz`. Sin `tz`, usa la zona registrada en la [fuente syslog](../integrations/syslog-receiver.md#cadastrar-uma-fonte). Si no se puede saber la hora, queda vacío y vale la regla siguiente del mapeo.

---

## Tipos de regla {#tipos-de-regra}

Además de los operadores anteriores, una regla puede ser de uno de estos tipos.

### Regla simple (valor único) {#regra-simples-valor-único}

Es el tipo predeterminado. Completa un campo normalizado con un único valor (texto, número, fecha, sí/no), aplicando opcionalmente una conversión.

### Regla de construcción de lista (`array_builder`) {#regra-de-construção-de-lista-array_builder}

Tipo especial para armar listas de observables OCSF (direcciones IP, correos, hashes, etc.) a partir de varios orígenes en una sola regla.

En cada elemento de la lista defines el nombre y el tipo del observable, de dónde extraer el valor y, opcionalmente:

- **Ignorar vacíos** — no incluye elementos cuyo valor de origen está vacío (activado por defecto).
- **Expandir** — cuando el origen es una lista, genera un observable por elemento.
- **Quitar duplicados por campo** — evita observables repetidos.

Los elementos de este tipo de regla nunca mandan el evento a cuarentena por valor ausente: los valores vacíos simplemente no entran en la lista.

Para un paso a paso completo, consulta la [receta de construcción de observables en el cookbook](cookbook.md).

---

## Cómo encontrar el operador correcto {#como-encontrar-o-operador-certo}

| Necesitas... | Usa | Categoría |
|-----------------|-----|-----------|
| Corregir/convertir una fecha en texto a la hora interna | `iso_to_epoch` | conversión |
| Convertir la hora interna a texto ISO | `epoch_to_iso` | conversión |
| Transformar un número en texto para búsqueda | `to_str` | conversión |
| Garantizar que el valor es un número entero | `to_int` | conversión |
| Interpretar `true`/`false` como sí/no | `to_bool` | conversión |
| Convertir puntuación 0–1 a porcentaje 0–100 | `score_to_percent` | conversión |
| Estandarizar mayúsculas/minúsculas para búsqueda | `lowercase` / `uppercase` | conversión |
| Quitar espacios en los extremos | `trim` | conversión |
| Envolver un valor único en una lista | `to_array` | conversión |
| Quitar elementos repetidos de una lista | `dedup` | conversión |
| Convertir tácticas MITRE de Sophos a OCSF | `mitre_tactic_to_ocsf` | conversión |
| Convertir IDs MITRE ATT&CK (T1059.004, TA0011) a OCSF | `mitre_ids_to_ocsf` | conversión |
| Aplicar la regla solo si el campo existe | `exists` | condición |
| Aplicar la regla solo si el campo es igual a un valor | `equals` | condición |
| Aplicar la regla solo si el campo está en una lista | `in` | condición |
| Aplicar la regla solo si una condición NO se cumple | `not` | condición |
| Interpretar un texto JSON incrustado en el evento | `json_parse` | preprocesamiento |
| Separar pares `clave=valor` | `kv_parse` | preprocesamiento |
| Averiguar la hora de un evento de FortiGate | `fortios_time` | preprocesamiento |
| Armar una lista de observables OCSF | `array_builder` | tipo de regla |
