---
sidebar_position: 1
title: Qué es el enriquecimiento
description: Agrega contexto al evento dentro del propio pipeline, geo, reputación, criticidad del activo, antes de enrutar y detectar
---

# Qué es el enriquecimiento

El **enriquecimiento** agrega contexto a un evento **dentro del pipeline**, antes de que sea enrutado y antes de que lo evalúen las reglas de detección. En lugar de que el analista abra una herramienta aparte para descubrir "¿esta IP es de qué sitio?" o "¿este indicador ya apareció en algún feed de amenazas?", el evento ya llega al destino con esa respuesta adjunta.

La etapa aparece en el menú como **Enriquece**, entre **Normaliza** y **Enruta**; ese es también el orden real en que el evento pasa por el pipeline: primero se normaliza al formato común (OCSF), luego gana contexto y solo entonces se enruta al destino y se evalúa con las reglas de detección.

![Catálogo de fuentes de enriquecimiento](/img/centralops/console/console-enriquecimento-catalogo.png)

## Las tres piezas {#as-três-peças}

| Pieza | Qué es | Ejemplo |
|---|---|---|
| **Enricher** | Una fuente de contexto ya lista en CentralOps | `table_cidr`, `opencti`, `virustotal` |
| **Tabla** | Un conjunto de datos **tuyo** que consulta un enricher | Lista de subredes de tu empresa, con el sitio y la criticidad de cada una |
| **Política** | El conjunto de reglas que dice **cuándo** enriquecer, **con cuál** enricher y **dónde** escribir el resultado | "Si la IP de origen coincide con el plan de direccionamiento, marca el sitio y la criticidad" |

Una política puede tener varias reglas. Cada regla elige un enricher, indica de dónde sacar la clave de búsqueda (por ejemplo, la IP de origen del evento) y adónde escribir cada campo del resultado.

## Dos momentos distintos {#dois-momentos-diferentes}

No todo enriquecimiento ocurre al mismo tiempo. Esto importa porque cambia **lo que el enriquecimiento puede hacer** con el evento.

| | **Por evento** | **Por lote** |
|---|---|---|
| Cuándo se ejecuta | Evento por evento, en el instante en que pasa por el pipeline | Al final de un grupo de eventos, de una sola vez |
| ¿Alimenta la detección en el pipeline? | **Sí** | No, llega demasiado tarde para eso |
| Ejemplos | Tablas del cliente, OpenCTI | VirusTotal |
| Por qué | La fuente ya está toda cargada en memoria, no necesita esperar la red | La fuente exige una llamada de red por indicador, y eso no puede ocurrir uno por uno sin trabar todo el pipeline |

En la pantalla de catálogo, cada tarjeta indica **por evento** o **por lote** al comienzo de la descripción; esa es la diferencia que señala.

En la práctica: si quieres que una regla de detección reaccione a "esta IP es reconocidamente maliciosa", el enricher debe ser de los que se ejecutan **por evento**. Un enricher **por lote** igualmente enriquece el evento antes de que llegue al destino, solo que no llega a tiempo de influir en la detección que se ejecutó dentro del propio pipeline.

## Dónde se escribe el resultado {#onde-o-resultado-é-escrito}

El enriquecimiento **nunca** altera los campos originales del evento, ni el dato bruto del proveedor, ni los campos ya normalizados en el formato OCSF. Todo lo que agrega queda en una sección propia del evento, reservada solo para eso.

Esto es intencional: los campos normalizados de un evento ya pasaron por una validación de conformidad, y sobrescribirlos después haría que esa validación mintiera sobre lo que realmente se entregó. Separar lo que vino del proveedor de lo que se agregó también deja claro, en el destino, qué es un hecho reportado y qué es contexto adjuntado por CentralOps.

## Dónde aparece el contexto en el destino {#onde-o-contexto-aparece-no-destino}

Depende del formato que recibe el destino:

| El destino recibe | Dónde está el contexto |
|---|---|
| **El sobre completo** (Kafka, S3, Elasticsearch, Sentinel, syslog y otros) | En `_centralops.enrichment`, con las etiquetas en `_centralops.enrichment_tags` |
| **Solo el evento OCSF** (nano, Chronicle, Datadog, Security Lake y cualquier destino configurado para enviar OCSF) | En `enrichments[]`, el campo que OCSF reserva para esto, con las etiquetas en `metadata.labels` |

Cada regla que encontró algo se convierte en un elemento de la lista:

```json
{
  "class_uid": 4001,
  "src_endpoint": { "ip": "10.0.0.5" },
  "enrichments": [
    {
      "name": "src_endpoint.ip",
      "value": "10.0.0.5",
      "type": "asset_context",
      "provider": "table_cidr",
      "short_desc": "redes-internas",
      "data": { "src": { "site": "central", "criticality": "alta" } }
    }
  ]
}
```

En Security Lake, `data` llega como texto JSON, porque el formato Parquet exige un tipo fijo por columna.

### Datos personales {#dados-pessoais}

Si la ruta enmascara o elimina un campo, su valor también sale enmascarado en `enrichments[]`. Cuando la ruta elimina el campo por completo, o cuando la regla consulta un campo del dato bruto (`raw`), que esos destinos no reciben, `value` trae `unavailable` y el contexto se mantiene.

La información agregada también se puede enmascarar. Si tu tabla guarda el nombre o el correo del responsable, incluye la ruta del campo en las reglas de enmascaramiento, por ejemplo `_centralops.enrichment.src.responsable`. Haz lo mismo con los campos que repiten el valor consultado, como el nombre del indicador en algunos feeds.

## Egreso: cuando un dato tuyo sale hacia un tercero {#egresso-quando-um-dado-seu-sai-para-um-terceiro}

Algunos enrichers **consultan un servicio externo**, lo que significa que un indicador de tu entorno (una IP, un hash de archivo) sale de tu infraestructura para verificar reputación. Otros son **100 % internos**: o consultan algo que ya es tuyo (tu instancia de OpenCTI, tu propia tabla), o no hacen ninguna llamada de red.

Cada tarjeta del catálogo muestra un sello de egreso:

| Sello | Significado |
|---|---|
| **sin egreso** | No hace ninguna llamada externa, tablas del cliente |
| **interno** | Consulta un servicio, pero es **tuyo** (p. ej.: tu propia instancia de OpenCTI), nada sale fuera de tu infraestructura |
| **envía a tercero** | Envía el indicador a un servicio de **terceros** (p. ej.: VirusTotal) |

:::caution[Trata el sello de egreso como una decisión de privacidad, no como un detalle técnico]
Antes de habilitar una regla que usa un enricher con egreso a terceros, confirma que tu organización puede enviar ese tipo de indicador hacia fuera; en algunos entornos (datos de clientes bajo NDA, sectores regulados) esto puede no ser aceptable. El aviso aparece destacado en la parte superior del catálogo siempre que hay al menos una fuente así.

El gate `when` de la regla se evalúa **antes** de la llamada externa, así que lo que bloquea no sale de tu infraestructura ni consume cuota del proveedor.
:::

## Una organización a la vez, salvo en Enterprise {#uma-organização-por-vez-salvo-no-enterprise}

Un token con alcance de organización ve **solo la propia**. Si operas un SOC que atiende a varios clientes y ves solo uno de ellos, no es una falla: así funciona la edición Community. Ver el subárbol de organizaciones hijas es una funcionalidad Enterprise.

Dos salidas: usar un token de **alcance global**, o la edición Enterprise, que habilita la vista de subárbol y el uso compartido de una fuente entre la matriz y las hijas elegidas. La propia pantalla avisa cuando estás viendo una sola organización.

## Las pantallas de la consola {#as-telas-do-console}

La consola tiene seis pestañas en **Enriquece → Enriquecimiento**:

- **Visión general**, la pestaña de entrada. Responde dos preguntas para la organización elegida. *¿Está funcionando?*: una lista de pasos revisa la política vigente, la caché dedicada, las fuentes, las tablas y las consultas más recientes. El verde solo aparece con consultas respondidas, y tres fallos seguidos bastan para quitarlo. Cada paso que bloquea trae el motivo y el botón que lleva al lugar donde resolverlo. *¿Está valiendo la pena?*: cada regla muestra cuántas veces encontró contexto, cuántas no encontró y cuántas quedaron sin respuesta.

  ![Visión general del enriquecimiento de una organización](/img/centralops/console/console-enriquecimento-visao-geral.png)

- **Catálogo**, todas las fuentes de enriquecimiento disponibles, con modo (por evento/por lote), tipos de clave que acepta y sello de egreso. Al hacer clic en una tarjeta se abre el registro de fuente con el enricher ya elegido.
- **Fuentes**, las fuentes configuradas: la instancia de un enricher en esta organización, con la dirección y la credencial. Los enrichers que exigen credencial (OpenCTI, VirusTotal) necesitan una fuente antes de aparecer en una regla. La lista muestra, por fuente, el sello de egreso, si hay credencial, el resultado de la **última prueba** con el mensaje del proveedor, y con cuántas organizaciones hijas se comparte. El botón **Probar** consulta el servicio de verdad y devuelve el error real del proveedor, sin publicar nada; el resultado queda guardado, así que "nunca probada" y "probada y fallando" son estados distintos en la pantalla.
- **Tablas**, las tablas que tu organización ya creó, con cantidad de entradas y tamaño. El botón **Nueva tabla** crea una tabla, y cada tarjeta abre el historial de versiones; publicar datos nuevos o revertir a una versión anterior es todo con formulario, sin necesidad de API. El contenido entra por **hoja de cálculo (CSV)** o por JSON: con CSV eliges la columna de la clave y qué columnas se convierten en contexto, y la pantalla muestra, antes de publicar, qué filas son inválidas (con el número de línea y el motivo), qué es nuevo, qué cambia y **qué sale de la tabla**. Este último punto importa porque publicar reemplaza la versión completa, no hace mezcla.

  ![Tablas de enriquecimiento de la organización](/img/centralops/console/console-enriquecimento-tabelas.png)

- **Políticas**, las políticas ya creadas, si están vigentes y cuántas reglas tienen. El botón **Nueva política** crea una política, y cada tarjeta abre su página: escribir reglas, probar, publicar y habilitar quedan ahí. El editor se abre con las reglas de la versión vigente, porque publicar reemplaza la lista completa.

  ![Políticas de enriquecimiento](/img/centralops/console/console-enriquecimento-politicas.png)

- **Ejecución**, para investigar. Lista cada intento de consulta, con el mensaje del proveedor cuando falla, y el aprovechamiento de cada regla en la ventana. Las dos lecturas separan un problema de credencial (la consulta falla) de un problema de datos (la consulta responde y los aciertos caen). La [guía de solución de problemas](../runbooks/enrichment.md) dice qué hacer en cada caso.

La guía [Cómo enriquecer un evento](./how-to-enrich.md) muestra el paso a paso completo por la consola, con la API REST como alternativa para automatización y scripts.

## Dónde está la configuración de la instalación {#onde-fica-a-configuração-da-instalação}

El enriquecimiento por lote (VirusTotal, AbuseIPDB, OTX, GreyNoise) necesita una **caché dedicada** compartida entre los procesos de recolección. Sin ella esas fuentes no se ejecutan — es una decisión de diseño, no una falla: la caché del resto del producto guarda el control de duplicados, cuya eliminación silenciosa reaparecería como un evento reentregado en el SIEM.

Esa dirección, junto con los presupuestos de consulta, la pausa automática de fuentes con falla y los límites de memoria de las tablas, está en **Configuración → Enriquecimiento**, y solo un administrador global la edita. Son parámetros de toda la instalación: una caché, un presupuesto, un límite para todas las organizaciones.

Dos cosas que debes saber sobre esa pantalla:

- El botón **Probar conexión** usa los valores del formulario, incluida una contraseña que aún no guardaste, y no graba nada. También se niega a apuntar a la instancia principal del producto y explica por qué.
- La contraseña se envía una vez y el servidor la cifra; la API nunca la devuelve. Dejar el campo vacío al guardar **mantiene** la que ya está.

Un cambio llega a todos los procesos de recolección en segundos, sin reiniciar ningún contenedor.

## Próximos pasos {#próximos-passos}

- **¿Quieres configurar tu primera tabla y política?** Consulta [Cómo enriquecer un evento](./how-to-enrich.md).
- **¿Quieres saber qué ofrece cada fuente lista?** Consulta [Catálogo de fuentes](./catalog.md).
