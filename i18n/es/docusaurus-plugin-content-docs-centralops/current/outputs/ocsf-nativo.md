---
sidebar_position: 4
title: Entregar OCSF 1.8 puro
description: Cómo apuntar destinos a un consumidor que espera OCSF puro sin el envelope de CentralOps, en dos topologías distintas.
---

# Entregar OCSF 1.8 puro

Algunos destinos esperan **un evento OCSF y nada más**. Es el caso de un SIEM nativo de OCSF, de una tabla cuyo DDL se escribió a partir del schema OCSF, o de un data lake que ya recibe todo normalizado.

Para esos, el envelope canónico de CentralOps estorba: trae el namespace `_centralops` y el `raw` del proveedor junto al evento normalizado.

## Qué cambia en la práctica {#o-que-muda-na-prática}

Todo destino de CentralOps entrega, por defecto, el **envelope canónico**:

```json
{
  "_centralops": { "event_id": "...", "organization_id": 7, "integration_id": 42 },
  "normalized": { "class_uid": 4001, "time": 1786000000000, "...": "..." },
  "raw": { "campo_do_fornecedor": "..." }
}
```

Con el formato **`ocsf`**, lo que sale es solo el núcleo:

```json
{ "class_uid": 4001, "time": 1786000000000, "...": "..." }
```

:::danger[Enviar el envelope a quien espera OCSF falla de las dos maneras, y las dos son malas]
Si el consumidor es tolerante, **descarta en silencio** lo que no reconoce. Ves "entregado" en ambos lados y el dato llega mutilado, sin que nadie lo note.

Si es estricto, **un campo de más tumba el lote completo**. La entrega se detiene, y el error apunta al consumidor, no al origen, así que la investigación empieza en el lugar equivocado.
:::

## Dos topologías de consumidor {#duas-topologias-de-consumidor}

CentralOps admite **dos maneras distintas** de entregar OCSF, dependiendo de cómo se modeló la tabla del consumidor.

### Topología 1: Una columna por campo OCSF {#topologia-1-uma-coluna-por-campo-ocsf}

La tabla tiene una columna para cada campo del evento normalizado.

**Configuración:**
- `payload`: `ocsf`
- `row_shape`: `flat` (predeterminado)

**Fila emitida:**

```json
{"class_uid": 1006, "time": 1786000000000, "metadata": {...}, "device": {...}}
```

**Ejemplo de DDL para ClickHouse:**

```sql
CREATE TABLE events_ocsf (
    class_uid UInt16,
    time UInt64,
    metadata String,
    device String,
    actor String,
    ...mais campos OCSF...
) ENGINE = MergeTree
ORDER BY (time, class_uid);
```

### Topología 2: Una columna de evento más etiquetas {#topologia-2-uma-coluna-de-evento-mais-rótulos}

La tabla tiene **una columna que recibe el evento completo** más columnas de etiqueta (ej.: `source_type`, `collector_id`).

**Configuración:**
- `payload`: `ocsf`
- `row_shape`: `wrapped`
- `event_key`: nombre de la columna que recibe el evento (ej: `event`)
- `row_fields`: pares columna=valor para las etiquetas (ej: `source_type=sophos_central`)

**Fila emitida:**

```json
{"event": {"class_uid": 1006, "time": 1786000000000, "...": "..."}, "source_type": "sophos_central"}
```

**Ejemplo de DDL para ClickHouse:**

```sql
CREATE TABLE events_wrapped (
    event String,
    source_type String
) ENGINE = MergeTree
ORDER BY tuple();
```

:::tip[Por qué dos topologías]
La primera (flat) es la predeterminada para quien quiere buscar por campos OCSF como `class_uid` o `device.hostname`.

La segunda (wrapped) es común en SIEMs que guardan el evento serializado en una sola columna (String o JSON) y usan la columna de etiqueta para el alcance de detecciones y paneles. Es el caso del nano SIEM.
:::

## Modo de falla: entrega silenciosa de filas vacías {#modo-de-falha-entrega-silenciosa-de-linhas-vazias}

Si eliges la forma equivocada para la tabla, el resultado es particularmente silencioso:

- La tabla espera `flat` (columna por campo).
- Configuras `wrapped` (evento anidado + etiquetas).
- Las claves emitidas son `event` y `source_type`.
- La tabla no tiene esas columnas, tiene `class_uid`, `time`, `metadata`, etc.
- Con `skip_unknown_fields=1` (predeterminado), ClickHouse descarta las claves desconocidas.
- HTTP responde **200**, `written_rows=1`.
- Tú ves entregado, el consumidor ve recibido, pero la fila está vacía.

**La prueba de conexión de CentralOps detecta este error**: compara las columnas emitidas con las de la tabla real y falla de forma explícita.

## Dónde configurar {#onde-configurar}

El campo **Payload** existe en tres tipos de destino:

| Destino | Cómo configurar |
|---------|-----------------|
| **HTTP (webhook genérico)** | Campo `Payload` en el formulario. Afecta el cuerpo del POST (array o NDJSON). |
| **Splunk HEC** | Campo `Payload` en el formulario. Afecta el contenido del campo `event` dentro del wrapper HEC. |
| **ClickHouse** | Campo `Payload` en el formulario. Afecta cada fila del `INSERT ... FORMAT JSONEachRow`. |

Las opciones son dos:

- **`envelope`** (predeterminado): el canónico, con `_centralops` y `raw`. Es el que sirve para investigar y correlacionar dentro de la plataforma.
- **`ocsf`**: solo el evento OCSF 1.8.

Con `row_shape=wrapped`, los campos adicionales son:

- **`Forma de la fila`**: elige `wrapped`.
- **`Columna del evento`**: nombre de la columna que recibe el evento completo (ej: `event`).
- **`Columnas de etiqueta`**: pares `columna=valor` literales (ej: `source_type=sophos`, uno por línea).

Nada más cambia. Autenticación, lote, reintento y disyuntor siguen igual.

:::tip[No hay conversión en el medio del camino]
El "OCSF puro" es literalmente el bloque que el pipeline ya normalizó y validó contra el manifiesto OCSF 1.8. No existe una segunda transformación aquí, a propósito: podría divergir del normalizador y producir dos OCSF distintos para el mismo evento.

Esto también significa que la calidad de lo que sale depende del mapping del proveedor. Si un campo no está en el OCSF entregado, no está en el mapping.
:::

## Ejemplo: ClickHouse con tabla flat (columna por campo) {#exemplo-clickhouse-com-tabela-flat-coluna-por-campo}

Creaste una tabla modelada a partir del schema OCSF, con una columna para cada campo.

| Campo | Valor |
|---|---|
| URL | `https://198.51.100.10:8443` |
| Base de datos | `siem_database` |
| Tabla | `events_ocsf_native` |
| Usuario | `ocsf_ingest` |
| **Payload** | **`ocsf`** |
| **Forma de la fila** | **`flat`** |

Cosas que evitan una investigación larga:

**CentralOps habla con ClickHouse por la interfaz HTTP** (puerto 8123 por defecto), no por el protocolo nativo (9000). Si la documentación de tu destino solo menciona el puerto nativo, busca el HTTP: suele estar habilitado en el mismo servicio. Un destino que solo publique el 9000 no es alcanzable por este sink.

**`Ignorar campos desconocidos` sigue activado por defecto.** Con `payload: ocsf` esto se vuelve una red de protección útil, porque la tabla puede no tener columna para todo campo OCSF. Pero también esconde errores de modelado: si sospechas que estás perdiendo campos, desactívalo temporalmente y mira qué rechaza el servidor.

## Ejemplo: ClickHouse con tabla wrapped (evento anidado + etiquetas) {#exemplo-clickhouse-com-tabela-wrapped-evento-aninhado--rótulos}

Tu tabla tiene una columna JSON para el evento y columnas para etiquetas.

| Campo | Valor |
|---|---|
| URL | `https://198.51.100.10:8443` |
| Base de datos | `siem_database` |
| Tabla | `events_wrapped` |
| Usuario | `ocsf_ingest` |
| **Payload** | **`ocsf`** |
| **Forma de la fila** | **`wrapped`** |
| **Columna del evento** | **`event`** |
| **Columnas de etiqueta** | **`source_type=sophos_central`** (una por línea) |

Con esta configuración, la fila emitida es:

```json
{"event": {"class_uid": 1006, ...}, "source_type": "sophos_central"}
```

Las columnas `event` y `source_type` deben existir en la tabla. La prueba de conexión lo valida.

## Ejemplo: HTTP con Bearer {#exemplo-http-com-bearer}

| Campo | Valor |
|---|---|
| URL | `https://198.51.100.1/api/ingest` |
| Método | `POST` |
| Modo de autenticación | `bearer` |
| Credencial | el token (queda cifrado en la bóveda) |
| Formato del lote | `array` o `ndjson`, según lo que acepte el destino |
| **Payload** | **`ocsf`** |
| Headers | pares adicionales que exija el destino, por ejemplo un identificador de origen |

El campo **Headers** es un editor de pares. Úsalo cuando el destino pida un encabezado propio además de la autenticación.

:::caution[El modo de autenticación es una lista, y eso es a propósito]
Elige `bearer` o `basic` en la lista. Antes el campo aceptaba texto libre, y un valor mal escrito no daba error: CentralOps simplemente no enviaba ningún encabezado de autenticación, y el destino respondía `401` sin explicar por qué.
:::

## Ejemplo: Splunk HEC {#exemplo-splunk-hec}

| Campo | Valor |
|---|---|
| URL | `https://198.51.100.1:8088` |
| Sourcetype | un sourcetype que describa OCSF en tu convención |
| Credencial | el token HEC |
| **Payload** | **`ocsf`** |

El identificador del evento sigue yendo en `fields`, fuera del evento. Es metadato de transporte, sirve para la deduplicación en el indexador, y no contamina el OCSF entregado.

## Verificar que funcionó {#conferindo-que-funcionou}

Después de guardar, usa **Probar** en la página de detalles del destino. Abre una conexión real e informa lo que respondió el otro lado.

Para verificar el formato, usa el botón **Simular** (ícono de ojo): muestra la fila exacta que se emitirá, sin entregarla.

Si el consumidor acepta el lote pero los eventos aparecen vacíos o sin clasificación, el sospechoso suele ser el mapping del proveedor, no el destino. Un evento que no pasó por la normalización se entrega vacío a propósito en modo `ocsf`, justamente para no enviar el formato equivocado en silencio.

## Compatibilidad {#compatibilidade}

El destino HTTP tenía antes un campo `body` con los valores `envelope` y `normalized`. Sigue funcionando: `normalized` equivale a `ocsf`. La configuración ya guardada no necesita cambios, y el campo nuevo es el que aparece en el formulario.
