---
sidebar_position: 2
title: Cómo enriquecer un evento
description: Crea una tabla, escribe una política de enriquecimiento y prueba con dry-run antes de publicar, por la consola o por la API, marcando sitio y criticidad de la IP.
---

# Cómo enriquecer un evento

Esta guía crea, desde cero, un enriquecimiento completo: una tabla con el plan de direccionamiento de tu empresa, y una política que marca cada evento con el **sitio** y la **criticidad** de la IP de origen. Es el ejemplo más directo porque no depende de ninguna integración externa, solo de tus propios datos.

**Quién la usa**: el enriquecimiento es un recurso de administrador, con alcance por organización.

:::tip[Dos formas de hacer el mismo flujo]
Las pantallas de la consola (**Enriquece → Enriquecimiento**) ya tienen un formulario completo para crear tabla, publicar datos, escribir política y probar antes de publicar; es el camino más directo para la mayoría de los casos, y el que esta guía muestra primero. Para automatización, scripts, CI o importación masiva, la API REST expone exactamente los mismos pasos; la segunda mitad de esta guía muestra el mismo ejemplo con `curl`.
:::

## Antes de empezar: la llave maestra {#antes-de-começar-a-chave-mestra}

El enriquecimiento viene activado de fábrica, y lo que lo enciende y apaga es la pantalla **Configuración → Enriquecimiento**. Apagado, todo lo de esta guía funciona en la consola, pero no pasa nada con el tráfico real. La pestaña **Visión general** avisa cuando es ese el caso.

Las consultas **remotas** (VirusTotal, AbuseIPDB, GreyNoise, OTX) piden algo más: una instancia Redis solo para ellas, registrada en la misma pantalla. Sin ella, las consultas locales (tablas, GeoIP, OpenCTI, TAXII) funcionan y las remotas quedan paradas.

:::note[Variables de entorno]
`ENRICHMENT_ENABLED` y `ENRICH_REDIS_URL` sirven para el primer arranque. Una vez que la instalación existe, vale lo que está en la pantalla, y cambiar la variable no tiene efecto.
:::

## Por la consola {#pelo-console}

### 1. Mira lo que ya está disponible {#1-veja-o-que-já-está-disponível}

Abre **Enriquece → Enriquecimiento**. La pestaña **Catálogo** lista toda fuente de enriquecimiento disponible en tu instancia, plugin-driven, así que lo que aparece aquí refleja exactamente lo que el backend tiene registrado. Para este ejemplo, vas a usar **Tabla del cliente (CIDR)**, la fuente que hace coincidir una IP contra tu propia tabla, por el prefijo de red **más específico**.

![Catálogo de fuentes de enriquecimiento](/img/centralops/console/console-enriquecimento-catalogo.png)

Fíjate en el sello de egreso en cada tarjeta: las fuentes marcadas **sin egreso** nunca envían nada de tu ambiente hacia afuera; las fuentes marcadas **envía a terceros** (como VirusTotal) exigen opt-in, mira el aviso amarillo en la parte superior de la pestaña cuando hay alguna fuente así en el catálogo.

### 2. Crea la tabla {#2-crie-a-tabela}

En la pestaña **Tablas**, haz clic en **Nueva tabla**. Elige la organización, dale un nombre (`rede-corporativa`), una descripción, y el tipo de coincidencia:

| Tipo de coincidencia | Cómo coincide | Úsalo para |
|---|---|---|
| clave exacta | Igualdad exacta de la clave | Listas de usuarios, hosts, hashes, cualquier cosa que se compare al pie de la letra |
| CIDR | El prefijo de red **más específico** que contiene la IP | Planes de direccionamiento, inventario de red, listas de bloqueo por subred |

![Formulario de nueva tabla de enriquecimiento](/img/centralops/console/console-enriquecimento-nova-tabela.png)

La tabla nace **vacía**: crear solo reserva el nombre y el formato de la clave. Los datos entran en el próximo paso.

### 3. Publica los datos de la tabla {#3-publique-os-dados-da-tabela}

Haz clic en la tabla recién creada. En **Publicar nueva versión**, la opción **Planilla (CSV)** acepta el archivo de tu inventario o el contenido pegado. Elige la **Columna de la clave** y las **Columnas que se vuelven contexto**, y revisa la vista previa: dice cuántas filas son nuevas, cuántas cambian, cuántas salen y cuántas son inválidas. Las inválidas aparecen primero, y la publicación solo sigue sin ellas si lo confirmas.

Si prefieres JSON, usa `{clave: {campo: valor}}`, la misma forma que espera la API:

```json
{
  "10.0.0.0/16": {"site": "matriz",    "criticality": "normal"},
  "10.0.5.0/24":  {"site": "filial-sp", "criticality": "alta"},
  "10.9.0.0/24":  {"site": "dmz",       "criticality": "critica"}
}
```

Cada versión publicada queda guardada en el historial: publicar una nueva no borra la anterior, y puedes revertir a cualquier versión con un clic. Si otra persona publica mientras editas, la consola avisa y muestra qué cambió, en vez de borrar su trabajo.

### 4. Crea la política y escribe la regla {#4-crie-a-política-e-escreva-a-regra}

En la pestaña **Políticas**, haz clic en **Nueva política** y dale un nombre (`contexto-de-ativo`). Crear la política **no la habilita**: solo pasa a valer después del paso 6.

Haz clic en la política recién creada y, en el editor de reglas, haz clic en **Agregar regla**. Cada regla tiene los mismos cinco campos del formato de la API, consulta, tabla, origen de la clave, salidas, solo que como formulario en vez de JSON:

- **Consulta**: **Tabla del cliente (rangos de red, CIDR)**
- **Tabla**: `rede-corporativa`
- **Origen de la clave**: `normalized.src_endpoint.ip` (ya viene completado)
- **Salidas**: el campo del resultado `site` se graba en `_centralops.enrichment.src.site`; agrega una segunda salida para `criticality`
- **Si no encuentra**: `tag`, en vez de no hacer nada, marca el evento con una tag de "no reconocido", útil para después enrutar esos eventos a revisión

El prefijo `_centralops.enrichment.` del campo "Graba en" es fijo y no editable. Así el enriquecimiento nunca escribe encima del evento original (mira [Dónde se escribe el resultado](./overview.md#onde-o-resultado-é-escrito)). Si el campo trae datos personales, incluye su ruta en las reglas de enmascaramiento (mira [Datos personales](./overview.md#dados-pessoais)).

Dos campos evitan errores que no dan error:

- **Campo del resultado** se vuelve una lista cuando el enricher declara lo que devuelve. Nombrar un campo que la fuente no devuelve no causa una falla: la regla corre, no encuentra nada, y no se escribe nada.
- **Tags** entran como chips, con sugerencia de las tags que las otras reglas ya usan. `asset_conhecido` y `asset_known` son tags distintas para el runtime, y la regla que consume la tag equivocada simplemente deja de coincidir, sin error en ningún lugar.

### 4.1. Condiciones: cuándo corre la regla {#41-condições-quando-a-regra-roda}

Cada regla tiene un campo **Cuándo aplicar**. Por defecto es "Siempre". Las otras opciones miran dos lugares distintos:

| Condición | Mira | Ejemplo |
|---|---|---|
| Si el campo existe / es igual a / está en la lista | El evento | solo consultar TI cuando `normalized.src_endpoint.ip` exista |
| Si NO | Invierte cualquiera de las anteriores | omitir cuando la IP sea interna |
| Si el evento ya tiene la tag / NO tiene la tag | Tags que reglas **anteriores** escribieron | solo consultar la fuente de pago cuando el CMDB local no encontró |

**Una condición por regla.** No existe "Y"/"O" en el formato, y eso es deliberado: una condición compuesta se escribe encadenando reglas, una marcando con una tag y la siguiente reaccionando a esa tag. El botón **Agregar alternativa** arma ese par por ti, con la tag ya coincidiendo en ambos lados, que es la parte fácil de equivocarse a mano.

El caso común es la cascada "primero lo barato, después lo caro":

1. La regla `cmdb` consulta la tabla local y marca `achou_no_cmdb` cuando acierta.
2. La regla `ti-remota` corre con **Si el evento NO tiene la tag** `achou_no_cmdb`.

Así la consulta de pago solo sale para lo que la tabla local no resolvió.

### 5. Prueba antes de publicar {#5-teste-antes-de-publicar}

En el editor, el panel **Probar antes de publicar** ejecuta tu política contra un evento. Pega un evento o haz clic en **Usar evento real**, que trae un evento reciente de la organización ya normalizado. Después haz clic en **Probar**. La prueba usa las tablas publicadas de la organización, no publica nada y no consulta servicios externos.

![Editor de reglas con el resultado de la prueba por regla](/img/centralops/console/console-enriquecimento-editor-regras-dryrun.png)

Cada regla responde por sí misma: **acertó**, con los campos que grabaría; **no encontró**; **no se aplica**, con la condición o el campo que faltó; o **no probada**, cuando depende de un proveedor externo. Debajo queda el evento como saldría después de las reglas. Ajusta la regla y prueba de nuevo cuantas veces necesites; publica solo cuando el resultado coincida con lo esperado.

### 6. Publica la versión y habilita {#6-publique-a-versão-e-habilite}

La barra inferior resume lo que cambia esta publicación. Escribe un mensaje y haz clic en **Publicar v1**. Con una versión publicada, haz clic en **Habilitar**, en la parte superior de la página, para que la política valga para los eventos nuevos de esta organización.

Si otra versión entró en vigor mientras editabas, la consola avisa antes de guardar, dice qué cambió y te deja elegir entre **Recargar** y **Publicar encima**. Lo que escribiste no se pierde.

:::warning[Una política por organización]
El worker aplica **una sola** política por organización. Por eso la consola **se niega a habilitar una segunda** mientras otra esté en vigor (la API devuelve `409 enrichment.policy_already_active` con el nombre de la vigente): para cambiar, deshabilita la antigua y habilita la nueva.

En la pestaña **Políticas**, el sello dice lo que está pasando, no solo lo que se pidió: **en vigor** es la que el worker aplica; **habilitada, no aplicada** solo aparece en instalaciones anteriores a esta regla, que aún tengan dos activadas — el worker aplica la más antigua y avisa en el log (`enrich.policy_shadowed`). La pestaña **Ejecución** muestra la misma información junto a "Aprovechamiento por regla".
:::

:::warning[Publicar reemplaza todas las reglas]
Publicar no hace merge: la versión nueva es la lista completa de reglas del editor. Por eso el editor **se abre ya con las reglas de la versión vigente**, y el sello "Editando desde vN" en la parte superior dice de dónde vinieron. Borrar una regla del editor y publicar es como se elimina una regla; nada más desaparece solo.

En el historial, **Cargar en el editor** trae las reglas de cualquier versión antigua para revisar y publicar por encima. Es distinto de **Revertir a esta**, que cambia la versión vigente al instante, sin pasar por el editor.
:::

![Tabla publicada y política activa](/img/centralops/console/console-enriquecimento-politicas.png)

### 7. Haz seguimiento {#7-acompanhe}

Empieza por la **Visión general**. Responde dos preguntas para la organización elegida:

- **¿Está funcionando?** El paso a paso revisa política, caché, fuentes, tablas y las consultas más recientes. Solo queda en verde cuando hay consultas respondidas. Una configuración completa sin consultas aparece como "aún sin prueba de que funciona", y un fallo reciente quita el verde aunque todo haya funcionado una hora antes.
- **¿Está valiendo la pena?** Cada regla muestra cuántas veces encontró contexto, cuántas no encontró y cuántas quedaron sin respuesta. Cuando se puede saber la causa, aparece al lado, por ejemplo "la tabla está vacía" o "ningún mapeo graba este campo".

Para investigar, abre la pestaña **Ejecución**. Si algo falla, la [guía de solución de problemas](../runbooks/enrichment.md) explica qué hacer con cada motivo.

**Consultas** lista cada intento de ir a buscar datos, con el mensaje del proveedor cuando falla. Aquí aparecen token incorrecto (`401 Unauthorized`), DNS roto y colección TAXII vacía, sin necesidad de abrir el log del worker. Hay un registro por carga de tabla, que solo ocurre cuando cambia la versión o vence el plazo del feed, y uno por consulta remota, uno por lote. No hay registro por evento, y eso es un límite de diseño: grabar por evento convertiría el log de diagnóstico en un cuello de botella del camino caliente.

**Aprovechamiento por regla** muestra cuánto coincidió cada regla en la ventana. Una regla que venía con 90% de acierto y bajó a cero **con las consultas funcionando** cambió de formato en el origen, no de credencial. Una regla que no se disparó ninguna vez aparece como "No se disparó en la ventana", no como 0% de acierto: las dos situaciones piden acciones opuestas, y confundirlas te lleva a tocar la tabla cuando el problema es que la política está desactivada.

El log guarda las últimas 200 consultas por organización, por 24 horas. Sirve para un diagnóstico inmediato; para un historial largo, usa las métricas exportadas por OpenTelemetry.

Para fuentes de threat intel (TAXII, OpenCTI), el registro de carga también dice **cuánto se descartó y por qué** (`descartados na carga: expired=4800, revoked=12`). Una tabla pequeña con mucho descarte es un feed viejo, no un feed pequeño. Un indicador que vence *después* de la carga deja de coincidir al instante, sin esperar la próxima carga; esto aparece en la métrica `collector_enrich_indicators_skipped_total{reason="expired_at_lookup"}`.

### 8. Del IOC a la Detection: el paquete embebido {#8-do-ioc-à-detection-o-pacote-embarcado}

Enriquecer solo marca el evento. Para que la marca se convierta en una alerta, la detección en vuelo necesita una regla, y la ruta necesita enviar la alerta al SIEM. Las tres piezas ya vienen conectadas por una convención de **tags**:

| Tag en la regla de enriquecimiento | Qué significa | Regla del paquete que se dispara |
|---|---|---|
| `ioc:ip` | la IP coincidió con una lista de bloqueo o un indicador | **[IOC] Dirección en lista de bloqueo** (agrupa por IP de origen) |
| `ioc:hash` | el hash de archivo coincidió con un indicador | **[IOC] Hash de archivo malicioso** (agrupa por host) |
| `ioc:domain` | el dominio o URL coincidió con un indicador | **[IOC] Dominio de comando y control** (agrupa por host) |

Toda organización ya tiene estas tres reglas en **Detección → Reglas**, **desactivadas**: activar una de ellas cambia lo que llega al SIEM, y esa es decisión tuya. Para usar:

1. En la regla de enriquecimiento que consulta tu fuente de threat intel, agrega `tags: ["ioc:ip"]` (o `ioc:hash` / `ioc:domain`).
2. Habilita la regla correspondiente del paquete. Evalúa `_centralops.enrichment_tags` por evento, en el mismo ciclo en que corrió el enriquecimiento.
3. Si quieres enviar **solo el match** al SIEM, crea una ruta con la condición `detection_matched` y deja que la ruta predeterminada descarte el resto.

Borrar una regla del paquete es definitivo: el boot no la recrea. Las reglas del paquete aparecen con `template_key` (`ioc.ip_blocklist`, `ioc.malicious_hash`, `ioc.c2_domain`) en la API, para que las distingas de las tuyas.

## Vía API (automatización y scripts) {#via-api-automação-e-scripts}

El mismo flujo de arriba, llamando a la API REST directamente, útil para CI, scripts de bootstrap, importación masiva de tablas grandes, o cualquier automatización que no pase por un navegador.

### Antes de empezar {#antes-de-começar}

Vas a necesitar:

- **Acceso de administrador** a tu instalación de CentralOps.
- Una forma de llamar a la API, la URL base es `https://<seu-console>/api/collectors/enrichment`.
- Autenticación: un **token de API personal**, enviado en el encabezado `Authorization: Bearer copsk_...`. Genera uno en **Cuenta → Tokens**, en el menú de tu usuario. (Si estás probando desde la sesión del propio navegador, los ejemplos de abajo funcionan igual cambiando el header por autenticación de sesión.)

Los ejemplos usan `curl`. Cambia `$TOKEN` por tu token y `$HOST` por la dirección de tu consola.

```bash
export HOST="https://seu-console.exemplo.com"
export TOKEN="copsk_xxxxxxxxxxxxxxxx"
```

### 1. Mira lo que ya está disponible {#1-veja-o-que-já-está-disponível-1}

Todo enriquecimiento usa una fuente del catálogo. Para este ejemplo, vas a usar `table_cidr`, la fuente que hace coincidir una IP contra tu propia tabla, por el prefijo de red **más específico**.

```bash
curl -s "$HOST/api/collectors/enrichment/enrichers" \
  -H "Authorization: Bearer $TOKEN" | jq '.[] | {name, mode, egress, key_kinds}'
```

Verás algo como:

```json
{"name": "table_exact", "mode": "local", "egress": "none", "key_kinds": ["ip","domain","url","file_hash","cve","mac","user","container_id"]}
{"name": "table_cidr",  "mode": "local", "egress": "none", "key_kinds": ["ip"]}
{"name": "opencti",     "mode": "local", "egress": "internal", "key_kinds": ["ip","domain","url","file_hash","mac"]}
{"name": "virustotal",  "mode": "remote","egress": "third_party", "key_kinds": ["ip","domain","file_hash"]}
```

### 2. Crea la tabla {#2-crie-a-tabela-1}

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/tables" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "rede-corporativa",
    "match_mode": "cidr",
    "description": "Plano de endereçamento: matriz, filiais e DMZ"
  }'
```

`match_mode` define cómo se compara la clave:

| `match_mode` | Cómo coincide | Úsalo para |
|---|---|---|
| `exact` | Igualdad exacta de la clave | Listas de usuarios, hosts, hashes, cualquier cosa que se compare al pie de la letra |
| `cidr` | El prefijo de red **más específico** que contiene la IP | Planes de direccionamiento, inventario de red, listas de bloqueo por subred |

La respuesta trae el `id` de la tabla; guárdalo, es lo que vas a usar en el próximo paso:

```bash
export TABLE_ID="2086c3af-2bb0-4cd9-9bc8-4ccce95d13ee"
```

### 3. Publica los datos de la tabla {#3-publique-os-dados-da-tabela-1}

Una tabla recién creada **no tiene ningún dato hasta que publicas una versión**. Solo después de publicar cuenta con entradas.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/tables/$TABLE_ID/versions" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rows": {
      "10.0.0.0/16": {"site": "matriz",    "criticality": "normal"},
      "10.0.5.0/24":  {"site": "filial-sp", "criticality": "alta"},
      "10.9.0.0/24":  {"site": "dmz",       "criticality": "critica"}
    },
    "commit_message": "inventário inicial"
  }'
```

Cada versión queda guardada, publicar una nueva no borra el historial, y puedes revertir a una anterior en cualquier momento (`POST .../tables/{id}/rollback`).

:::tip[Una fila errónea no tumba la carga completa]
Si alguna clave no es un CIDR/IP válido, se **descarta y se cuenta** en `invalid_rows` en la respuesta; el resto de la tabla se publica normalmente. Verifica siempre ese número: si viene mayor que cero, alguna fila de tu archivo necesita corrección.
:::

### 4. Crea la política {#4-crie-a-política}

La política es lo que decide **cuándo** aplicar el enriquecimiento y **dónde** escribir el resultado.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "contexto-de-ativo",
    "description": "Marca o evento com site e criticidade do ativo de origem"
  }'
```

Guarda el `id` devuelto:

```bash
export POLICY_ID="a1b2c3d4-..."
```

Crear la política **no la habilita**: solo pasa a valer después del paso 6.

### 5. Escribe la regla y publica la versión {#5-escreva-a-regra-e-publique-a-versão}

Una versión de la política es una lista de reglas. Cada regla tiene cinco partes:

| Campo | Qué hace |
|---|---|
| `id` | Identificador único de la regla dentro de la política |
| `enricher` | Qué fuente usar (`table_cidr`, `table_exact`, `opencti`, `virustotal`, ...) |
| `table` | Nombre de la tabla a consultar (solo para los enrichers de tabla) |
| `key.source` | De dónde tomar el valor a buscar, una ruta dentro del evento normalizado |
| `outputs` | Lista de `{from, target}`: qué campo del resultado escribir, y en qué campo del evento |

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/versions" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rules": [
      {
        "id": "asset",
        "enricher": "table_cidr",
        "table": "rede-corporativa",
        "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
        "outputs": [
          { "from": "site",        "target": "_centralops.enrichment.src.site" },
          { "from": "criticality", "target": "_centralops.enrichment.src.criticality" }
        ],
        "tags": ["asset_known"],
        "on_miss": "tag"
      }
    ],
    "commit_message": "v1"
  }'
```

Fíjate en que todo `target` empieza con `_centralops.enrichment`: es la regla fija del sistema: el enriquecimiento nunca escribe encima del evento normalizado, solo en la sección reservada para él (mira [Qué es el enriquecimiento](./overview.md#onde-o-resultado-é-escrito)).

`on_miss: "tag"` decide qué hacer cuando la IP **no** coincide con ningún rango de la tabla: en vez de no hacer nada, marca el evento con una tag de "no reconocido", útil para después enrutar esos eventos a una cola de revisión. Las otras opciones son `"skip"` (no hace nada) y `"default"` (graba un valor predeterminado, si declaras uno en `outputs[].default`).

Si la regla tiene un error, un campo desconocido, un `target` fuera de `_centralops.enrichment`, o una tabla que no existe, la API responde **422** con el motivo, en el momento del commit. La política inválida nunca llega a correr contra tráfico real.

### 6. Prueba antes de habilitar {#6-teste-antes-de-habilitar}

Antes de activar la política de verdad, prueba con un evento de ejemplo, sin publicar nada y sin tocar el tráfico real:

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/dry-run" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "rules": [
      {
        "id": "asset",
        "enricher": "table_cidr",
        "table": "rede-corporativa",
        "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
        "outputs": [
          { "from": "site", "target": "_centralops.enrichment.src.site" }
        ]
      }
    ],
    "sample": {
      "_centralops": { "organization_id": 1 },
      "normalized": { "src_endpoint": { "ip": "10.0.5.7" } },
      "raw": {}
    },
    "tables": { "asset": { "10.0.5.7": { "site": "filial-sp" } } }
  }'
```

La respuesta muestra el evento **después** de enriquecido (`enriched`), cuántos `hits`/`misses` tuvo cada regla, y `bytes_added`, cuántos bytes agregaría el enriquecimiento a este evento específico. El campo `tables` en la solicitud permite simular el contenido de la tabla sin necesidad de publicar nada, útil para diseñar la regla incluso antes de que la tabla exista.

### 7. Habilita la política {#7-habilite-a-política}

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/enable?enabled=true" \
  -H "Authorization: Bearer $TOKEN"
```

A partir de aquí, todo evento nuevo de esa organización pasa por la regla.

### 8. Confirma en la consola {#8-confirme-no-console}

La consola lee el mismo estado que la API acaba de escribir, no necesita ningún paso extra para "sincronizar". Abre **Enriquece → Enriquecimiento** y verifica:

- En la pestaña **Tablas**, `rede-corporativa` aparece con 3 entradas.
- En la pestaña **Políticas**, `contexto-de-ativo` aparece como **active**, con 1 regla.

![Tabla publicada y política activa](/img/centralops/console/console-enriquecimento-politicas.png)

## Usando una fuente lista (OpenCTI, VirusTotal) {#usando-uma-fonte-pronta-opencti-virustotal}

El mismo formato de regla vale para los enrichers del catálogo; solo cambia el `enricher` y, en vez de `table`, la regla cita una **fuente configurada** con `source`.

### Antes: crea la fuente {#antes-crie-a-fonte}

Una fuente es la instancia de un enricher **en esta organización**: la dirección con que habla y la credencial con que se autentica. En **Enriquecimiento → Fuentes**, haz clic en **Nueva fuente**, elige el enricher, completa la configuración (el formulario sale del propio schema del enricher) e informa la credencial.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "vt-producao",
    "enricher": "virustotal",
    "secret": "sua-chave-de-api"
  }'
```

:::caution[La credencial sube una vez y no vuelve]
`secret` es write-only: el servidor la cifra y la guarda; la respuesta trae solo `secret_configured: true`. Esto no es por comodidad: la referencia cifrada **es** el secreto utilizable, y la bóveda la descifra sin verificar de qué organización vino. Si la API la devolviera, un administrador podría pegarla en otra organización y usar la credencial ajena. Para cambiar la clave, envía un `secret` nuevo; para eliminarla, envía `""`.
:::

Lo mismo vale para la configuración: los campos con "secret" en el nombre son **rechazados** en el cuerpo de `config` (422). La credencial entra solo por el campo `secret`.

### Prueba la fuente antes de escribir la regla {#teste-a-fonte-antes-de-escrever-a-regra}

En el formulario de la fuente, el botón **Probar** consulta el servicio de verdad con la credencial grabada, en modo reducido (una página, pocos registros). Devuelve el error real del proveedor: clave rechazada, DNS que no resuelve, certificado, schema GraphQL incompatible.

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources/$SOURCE_ID/test" \
  -H "Authorization: Bearer $TOKEN"
```

Sin esta prueba, la única señal de credencial incorrecta sería un evento saliendo sin contexto en el destino, horas después, con el error enterrado en el log del worker.

### Una fuente para varias organizaciones (MSP) {#uma-fonte-para-várias-organizações-msp}

Si tu matriz atiende clientes como organizaciones hijas, registra la credencial **una vez** y elige qué hijas la usan. En el formulario aparece la lista de organizaciones hijas; en la API, el campo es `shared_organization_ids`:

```bash
curl -s -X POST "$HOST/api/collectors/enrichment/sources" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "vt-msp",
    "enricher": "virustotal",
    "organization_id": 1,
    "secret": "sua-chave-de-api",
    "shared_organization_ids": [7, 12]
  }'
```

La lista es editable después de la creación: envía un `PATCH` con la lista nueva, y las organizaciones que salgan pierden el acceso en el ciclo siguiente. La organización dueña nunca sale de la lista.

La lista alcanza solo a las hijas que existen **en el momento**. Para que la credencial atienda el subárbol completo, incluidos los clientes que entren después, marca **Todas las organizaciones hijas, incluidas las creadas después** en el formulario (en la API, `"share_with_descendants": true`). La hija nueva recibe la fuente en cuanto se crea. Desmarcar después **no** elimina a las hijas actuales: quedan en la lista, y quitar la credencial a varios clientes sigue siendo una edición explícita de la lista.

Optamos por una sola línea, con lista de organizaciones, en vez de copiar la fuente a cada hija. Copiar obligaría a rotar la misma credencial en N lugares, y bastaría olvidar uno para dejar a un cliente llamando a la API con una clave revocada.

:::note[Compartir entre organizaciones es Enterprise]
En la edición Community cada fuente atiende una organización. Esto acompaña el alcance: ver el subárbol de organizaciones hijas también es Enterprise, así que en Community ni siquiera existe cómo elegirlas. Un intento de compartir responde **403**.
:::

### Una política para todas las hijas (MSP) {#uma-política-para-todas-as-filhas-msp}

No existe una política global: cada organización tiene **su** política, con versiones e historial propios, y el worker lee solo la de la organización del evento. Para no tener que escribir la misma política N veces, la matriz marca su política como **plantilla** y el producto publica una copia versionada en cada hija. La regla cita tabla y fuente por **nombre**, y el nombre se resuelve dentro de cada hija. Por eso, combinar la plantilla con una fuente compartida con todo el subárbol es el camino más corto.

En el editor de la política de la matriz, en el panel **Plantilla de la matriz**:

1. **Marcar como plantilla.** La verificación previa muestra, por hija, si puede recibir (`ready`), si ya tiene esta versión (`up_to_date`), si falta tabla o fuente (`blocked`) o si una política propia activada se impone sobre la plantilla (`overridden`).
2. **Mantener las hijas sincronizadas.** Con esta opción, publicar o revertir la plantilla la reaplica en las hijas, y una hija creada después recibe la plantilla al instante. Sin ella, cada aplicación es manual.
3. **Activar la política en las hijas.** Por defecto la copia nace **desactivada**, y quien opera cada cliente decide cuándo activarla. Márcalo para que la copia entre en vigor de inmediato.

Por la API:

```bash
# modelo sincronizado, ligando nas filhas (aplica na hora)
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/template?is_template=true&sync=true&enable_children=true" \
  -H "Authorization: Bearer $TOKEN"

# aplicação pontual, sem sincronizar
curl -s -X POST "$HOST/api/collectors/enrichment/policies/$POLICY_ID/apply-template" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"organization_ids": [7, 12], "enable": true}'
```

Una hija que ya tiene una política **propia** activada nunca se sobrescribe: vale una política por organización, y la plantilla queda fuera de ella (`overridden`). Para que pase a seguir la plantilla, desactiva la política propia y aplica de nuevo.

:::note[La plantilla de la matriz es Enterprise]
En la edición Community, usa **Copiar a otra organización** en el editor: es el mismo mecanismo, una organización por vez.
:::

### Después: la regla cita la fuente por nombre {#depois-a-regra-cita-a-fonte-pelo-nome}

```json
{
  "id": "vt",
  "enricher": "virustotal",
  "source": "vt-producao",
  "when": { "lacks_tag": ["asset_known"] },
  "key": { "source": "normalized.src_endpoint.ip", "kind": "ip" },
  "outputs": [
    { "from": "malicious", "target": "_centralops.enrichment.vt.malicious" }
  ]
}
```

Un enricher que exige credencial **sin** `source` se rechaza en el commit con 422, en vez de convertirse en una política publicada que no hace nada.

El `when` de arriba no es decoración: en el seam remoto decide **qué claves salen** hacia el tercero, no solo lo que se escribe en el evento. Sin él, se consulta el lote completo.

Dos diferencias importantes a considerar antes de usar una fuente externa:

- **OpenCTI** corre **por evento** (misma velocidad que las tablas propias) y no envía nada hacia afuera, la instancia es tuya.
- **VirusTotal** corre **por lote**, y la clave pública libera solo **4 consultas por minuto**. Sin un `when` restrictivo en la regla (por ejemplo, solo consultar IPs que todavía no fueron marcadas como conocidas por otra regla), la cuota se agota en segundos. Mira el aviso de egreso en la tarjeta del catálogo antes de habilitar.

## Problemas comunes {#problemas-comuns}

### La política no hace nada después de habilitada {#a-política-não-faz-nada-depois-de-habilitada}

Empieza por la pestaña **Visión general**: si falta un paso, dice cuál es. Con todo configurado, abre la pestaña **Ejecución** y mira **Consultas**. Lo que ves allí separa los dos casos:

| Qué aparece | Qué es | Qué hacer |
|---|---|---|
| Nada registrado | Ningún ciclo corrió con la política activa, o el enriquecimiento está apagado | Verifica **Configuración → Enriquecimiento**, si hay integración recolectando, y si la política está habilitada |
| Consulta con error (`401`, DNS, timeout) | Credencial o red | Corrige la fuente en la pestaña **Fuentes** y usa **Probar conexión** |
| Consulta OK, regla en "No se disparó" | El gate nunca pasó, o el campo de la clave nunca existió en el evento | Revisa **Cuándo aplicar** (la tag que espera puede no escribirse nunca, y un gate con campo o lista vacía nunca coincide) y verifica **Origen de la clave** contra un evento real en el dry-run |
| Consulta OK, acierto en 0% | La clave existe pero no coincide con el contenido de la tabla | Compara el valor real del campo con las claves publicadas en la tabla |
| Badge "sin respuesta" en la regla | La consulta no respondió: credencial, red, presupuesto o caché remoto ausente | Mira el motivo en **Consultas**; el porcentaje de acierto está diluido y no indica un problema de datos |

Si la pestaña está totalmente vacía: la política puede haberse habilitado sin ninguna versión publicada, o la tabla referenciada por una regla no existe. Verifica con `GET /api/collectors/enrichment/policies/{id}`, si `current_version_id` está vacío, publica una versión (paso 5); y si aparece el sello **sin versión publicada** en la pestaña **Tablas**, vuelve al paso 3.

### Las reglas desaparecieron después de publicar {#regras-sumiram-depois-que-publiquei}

Publicar reemplaza la lista completa de reglas de la política, no hace merge. Si el editor tenía menos reglas que la versión anterior, la versión nueva quedó con menos reglas.

Recupera desde el historial: **Cargar en el editor** en la versión que estaba correcta, verifica las reglas y publica de nuevo. Ninguna versión antigua se borra, así que realmente no se perdió nada.

### La consulta funciona pero el acierto cayó {#a-consulta-funciona-mas-o-acerto-caiu}

Una consulta respondiendo y un acierto en caída es un problema de **datos**, no de credencial: probablemente cambió el formato del campo en el origen. Ejecuta el dry-run con un evento reciente y compara el valor real del campo en **Origen de la clave** con lo que existe como clave en la tabla.

### Publicar la versión de la política da 422 "tabla inexistente" {#publicar-a-versão-da-política-dá-422-tabela-inexistente}

La regla referencia, en `table`, un nombre que no existe **en esta organización**. Las tablas no se comparten entre organizaciones, verifica el nombre exacto en la pestaña **Tablas** o vía `GET /api/collectors/enrichment/tables`.

### Publicar la versión de la política da 422 "fuente inexistente" {#publicar-a-versão-da-política-dá-422-fonte-inexistente}

La regla cita, en `source`, una fuente que esta organización no ve: no es la dueña y la fuente no fue compartida con ella. Una fuente de otro tenant con el mismo nombre no cuenta. Verifica en la pestaña **Fuentes** de la organización, o comparte la fuente de la matriz con la hija. Una fuente **deshabilitada** no impide publicar.

### Habilitar la política da 409 "ya está en vigor" {#habilitar-a-política-dá-409-já-está-em-vigor}

Solo una política vale por organización, y la base de datos lo garantiza. Deshabilita la que está en vigor antes de habilitar otra. En bases antiguas que tenían dos activadas, la actualización mantuvo activada la más antigua, que era la que el worker ya aplicaba, y desactivó las demás.

### No puedo borrar una tabla {#não-consigo-apagar-uma-tabela}

Una tabla referenciada por alguna política no se puede borrar: borrarla rompería la regla en silencio en cada ciclo. Elimina la regla que la usa (o deshabilita la política) antes de borrar la tabla.

### `invalid_rows` mayor que cero al publicar una versión de tabla CIDR {#invalid_rows-maior-que-zero-ao-publicar-uma-versão-de-tabela-cidr}

Alguna clave de la tabla no es una IP ni un rango CIDR válido (ej.: un texto mal digitado). Esas filas se descartan, la fila exacta no viene en la respuesta hoy, así que revisa el archivo de origen en busca de patrones obvios (espacios, máscara faltante) y publica de nuevo.

## Próximos pasos {#próximos-passos}

- **¿Quieres entender los conceptos antes de configurar?** Mira [Qué es el enriquecimiento](./overview.md).
- **¿Quieres saber qué hace y qué exige cada fuente del catálogo?** Mira [Catálogo de fuentes](./catalog.md).
