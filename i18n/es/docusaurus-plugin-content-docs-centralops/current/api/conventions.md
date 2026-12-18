---
sidebar_position: 5
title: Convenciones
description: Paginación, formato de error, fechas, barra final en la URL, sondas de salud y límites de la API de CentralOps, incluido lo que no es uniforme y falla en silencio.
---

# Convenciones

Esta página reúne lo que se repite en toda la API. Vale la pena leerla antes de escribir el primer cliente, porque tres de los ítems siguientes fallan en silencio: devuelven `200` y un resultado incorrecto, en lugar de un error.

## Capas de protección {#camadas-de-proteção}

No todos los endpoints están protegidos de la misma manera. Hay tres niveles:

| Nivel | Dónde rige | Qué exige |
|-------|-----------|-------------|
| Público | `/livez`, `/readyz`, login, SSO | Nada |
| Autenticado | La mayoría de los endpoints | Un token válido, sin permiso específico |
| Con permiso | Escrituras y lecturas sensibles | Token válido **y** el permiso listado en la [referencia](reference.md) |

El nivel intermedio explica por qué muchos endpoints de lectura funcionan con cualquier rol: piden sesión, no permiso. El recorte por organización sigue vigente en todos.

## Sondas de salud {#sondas-de-saúde}

La aplicación expone `/livez` (el proceso está en pie) y `/readyz` (está listo para recibir tráfico). Ambas son públicas, sin token y sin el prefijo `/api`.

:::danger[En la dirección pública no existen, y `/health` engaña]
El nginx de la stack no tiene ruta para `/livez` ni `/readyz`. Ambas caen en el enrutamiento del sitio y devuelven la página de la consola, con `200`. Un monitor que solo mire el código de estado considerará todo saludable para siempre, incluso con la API caída.

Peor aún: `/health` **existe** en nginx y devuelve la palabra `healthy` sin consultar nada. Prueba que nginx arrancó, y nada más.

Para sondear de verdad, golpea el proceso de la API dentro de la red de la stack:

```bash
docker compose exec centralops curl -sf http://127.0.0.1:8000/readyz
```

Ese es el objetivo correcto en el healthcheck del contenedor y en el balanceador interno.
:::

Para el monitoreo de operación, la pregunta es otra y la respuesta está en `/api/integrations/pipeline-health`: indica si el **pipeline de datos** está saludable, exige token y responde con normalidad por la dirección pública.

## Formato de error {#formato-de-erro}

El cuerpo de error sigue el estándar de FastAPI:

```json
{ "detail": "Invalid or expired API token" }
```

Algunos endpoints agregan un envelope con código estable, junto al `detail`:

```json
{
  "error": {
    "code": "enrichment.source_sharing_requires_enterprise",
    "message": "Compartilhar fonte entre organizações exige Enterprise.",
    "details": {}
  },
  "detail": "Compartilhar fonte entre organizações exige Enterprise."
}
```

El `code` está en `error.code`, en la raíz, **nunca dentro de `detail`**. El campo `detail` siempre es un string, mantenido por compatibilidad con el formato estándar de FastAPI.

Prefiere comparar por `error.code` cuando exista: los mensajes cambian de redacción y se traducen, los códigos no.

### Estados que vas a encontrar {#status-que-você-vai-encontrar}

| Estado | Significado aquí |
|--------|------------------|
| `200` | Salió bien. Ojo: puede haber venido vacío por alcance, consulta más abajo. |
| `201` | Recurso creado. |
| `204` | Salió bien, sin cuerpo. Típico de eliminación. |
| `207` | Lote procesado con resultado mixto. Lee los contadores en el cuerpo. |
| `400` | La solicitud es inválida según las reglas de negocio. |
| `401` | Credencial ausente, inválida, expirada o desactivada. |
| `403` | Se autenticó, pero falta permiso o el recurso es de otra organización. |
| `404` | No existe **o** está fuera de tu alcance. Consulta más abajo. |
| `409` | Conflicto. Por ejemplo, eliminar una integración padre que aún tiene hijas activas. |
| `422` | El cuerpo no coincide con el esquema. |
| `429` | Superaste las 60 solicitudes por minuto, en ese token. Respeta el `Retry-After`. |
| `503` | Dependencia fuera de línea (Redis, base de datos, servicio externo). |

:::caution[`404` no siempre significa que no existe]
Varios endpoints devuelven `404` para un recurso que existe pero pertenece a otra organización, en lugar de `403`. Es a propósito: un `403` confirmaría que el id existe, y eso permitiría barrer ids para descubrir lo que tienen otros clientes.

El efecto colateral aparece cuando un token pierde alcance. Pasa a recibir `404` donde antes recibía `200`, sin ningún `403` en el medio. **Si tu monitor solo alerta en `403` o superior, no ve esa pérdida de acceso.** Alerta también en `404` inesperado sobre un recurso que sabes que existe.
:::

El `403` suele traer el nombre del permiso que faltó, lo que ayuda mucho a depurar. La excepción es `internal.tenant.read`, que omite el nombre a propósito.

## Correlacionar una llamada con el log {#correlacionar-uma-chamada-com-o-log}

Toda respuesta trae `X-Correlation-Id`. Si envías ese header en la solicitud, el valor se reutiliza; si no lo envías, el servidor genera uno.

```bash
curl -i -H "Authorization: Bearer $TOKEN" \
     -H "X-Correlation-Id: minha-automacao-2026-08-13-001" \
     https://centralops.example.com/api/integrations/
```

Registra ese valor en el log de tu automatización. Al pedir soporte, vincula tu llamada con la línea de log del servidor sin necesidad de adivinar por hora.

## Paginación {#paginação}

No es uniforme, y fingir que lo es te llevaría a escribir un cliente que se rompe en la mitad de los endpoints.

**16 endpoints aceptan `limit`.** De ellos, solo 8 aceptan también `offset`. En los otros 8 puedes limitar el tamaño, pero no avanzar: no hay segunda página.

Entre los que tienen `limit` y `offset`, la mitad responde con este envelope:

```json
{ "total": 431, "items": [ ... ], "limit": 50, "offset": 0 }
```

La otra mitad responde de otra forma, a veces con un array puro. Revisa el esquema del endpoint antes de asumir que existe `total`.

**3 endpoints usan `page` y `size`.**

**Las demás listas no paginan.** Devuelven un array puro.

:::caution[Array puro no siempre significa "todo"]
Varios endpoints que devuelven un array aplican un `limit` predeterminado silencioso, por ejemplo 100. Recibes una lista aparentemente completa, sin `total` y sin indicación de que fue recortada.

Si el conteo coincide exactamente con un número redondo como 100, sospecha: pide un `limit` mayor y compara.

:::caution[Con `page` y `size` no sabes cuántas páginas existen]
De los 3 endpoints con `page` y `size`, uno devuelve `total`, `page` y `size` en el cuerpo (la lista de tenants de una integración) y otro devuelve `X-Total-Count`, `X-Page` y `X-Size` como headers (la lista de organizaciones). En el resto, la única forma de saber que terminó es pedir la siguiente página y recibir vacío.
:::

:::caution[Paginar por `offset` durante la escritura salta y repite registros]
No existe parámetro de ordenamiento. El orden es fijo por endpoint, y en varias listas es del más reciente al más antiguo.

Mientras paginas, el pipeline sigue insertando. Cada elemento nuevo empuja a los antiguos hacia adelante, así que el registro que estaba en la posición 50 pasa a la 51 y lo lees de nuevo en la página siguiente, o te saltas otro. En cuarentena e historial, que reciben escritura todo el tiempo, esto ocurre de verdad.

Para exportar todo con fidelidad, prefiere filtrar por una ventana de tiempo cerrada en el pasado, en lugar de barrer por offset.
:::

## Los nombres de parámetro no son uniformes {#nomes-de-parâmetro-não-são-uniformes}

El mismo concepto aparece con dos nombres según el endpoint:

- Organización: `organization_id` en unos, `org_id` en otros.
- En un mismo recurso, el nombre puede cambiar entre el parámetro de query y el campo del cuerpo.

No lo deduzcas. Consulta la [referencia](reference.md) o el esquema OpenAPI para cada endpoint. Un parámetro con nombre incorrecto suele **ignorarse en silencio**, y recibes `200` con el resultado sin filtrar.

## Fechas {#datas}

El formato de entrada es ISO 8601. En UTC:

```
2026-08-13T14:22:05Z
```

En la salida existen dos formas en la misma API. Los campos generados por el pipeline salen con `Z` y precisión de segundos. Los campos que vienen directamente de la base de datos salen sin zona horaria y con microsegundos. Al comparar fechas de orígenes distintos, normaliza antes.

:::danger[Una fecha inválida no da error, el filtro desaparece]
En algunos endpoints, entre ellos los de auditoría, una fecha que el servidor no puede interpretar (`13/08/2026`, `2026-13-45`, `ontem`) **no** genera `422`. El filtro simplemente deja de aplicarse, y recibes `200` con el conjunto completo, creyendo que filtraste.

Otros endpoints tipan la fecha en el esquema y devuelven `422` con normalidad. Como el comportamiento varía, no se puede confiar en que una fecha incorrecta siempre acuse error.

Además, el desplazamiento de zona horaria se descarta: `2026-08-13T00:00:00-03:00` se trata como medianoche **UTC**, no como las tres de la madrugada UTC.

Envía siempre ISO 8601 en UTC, y verifica la cantidad de resultados cuando apliques un filtro de fecha por primera vez.
:::

## Barra al final de la URL {#barra-no-final-da-url}

Algunas rutas se declaran con barra final. Llamar sin la barra devuelve `307` hacia la versión con barra.

Esto rompe a los clientes que no siguen redirecciones, y rompe peor a los que las siguen pero **descartan el header `Authorization`** en el camino (varios clientes lo descartan por seguridad al redirigir). El síntoma es un `401` o `405` sin explicación, solo en esos endpoints.

Usa la URL exacta de la referencia, y configura tu cliente para preservar los headers al seguir redirecciones.

## Llamar desde un navegador {#chamando-de-um-navegador}

Antes de los headers, la lista de orígenes permitidos: por defecto trae solo direcciones de desarrollo local. Una página alojada en otro dominio es bloqueada por CORS antes que cualquier otra cosa, y el administrador debe agregar el origen en la configuración.

Superada esa barrera, viene la segunda: CORS está configurado sin `expose_headers`. JavaScript en **otro origen** no puede leer ningún header personalizado de la respuesta. `X-Total-Count`, `X-Page`, `X-Size`, `X-Correlation-Id` e incluso `Retry-After` vuelven como `null` en `response.headers.get()`.

Esto hoy no se ve en la consola porque se sirve desde el mismo proceso, es decir, mismo origen. Si vas a construir una página en otro dominio, cuenta solo con el cuerpo de la respuesta.

## Cuerpo y tipo de contenido {#corpo-e-tipo-de-conteúdo}

Envía `Content-Type: application/json` en toda solicitud con cuerpo.

Se salen de JSON:

- Exportaciones en CSV (historial de auditoría, resultados de búsqueda).
- Exportaciones en NDJSON (captura en vivo).
- Ingesta por push, que acepta JSON y NDJSON.

:::caution[En la ingesta, el formato se adivina por el contenido, no por el `Content-Type`]
El endpoint de ingesta decide si el cuerpo es NDJSON mirando si hay saltos de línea y si el texto empieza con `[`. Un JSON único y formateado con sangría (que empieza con `{` y tiene saltos de línea) se trata como NDJSON, cada línea se convierte en un error de parseo, y el lote completo se pierde con una respuesta de éxito.

Envía JSON compacto, en una sola línea, o NDJSON de verdad.
:::

## Límite de solicitudes {#limite-de-requisições}

**60 solicitudes por minuto, por token.** Una única ventana deslizante, fija en el código, sin variable de entorno que la ajuste. Superarla devuelve `429` con `Retry-After` en segundos.

Además del límite, conviene conocer el costo de cada llamada: **cada solicitud autenticada por token verifica un hash Argon2id**, que es deliberadamente costoso (algo como 50 ms y decenas de megabytes de memoria), y no hay caché de esa verificación. Cada llamada también escribe la fecha del último uso del token en la base de datos.

La consecuencia práctica: el polling agresivo consume CPU y memoria del servidor incluso cuando la respuesta es pequeña. Para monitoreo, un intervalo de 60 segundos es holgado y barato.

Prefiere endpoints que devuelven todo de una vez en lugar de barrer recurso por recurso. Los principales son `GET /api/collectors/destinations/health` (todos los destinos), `GET /api/integrations/pipeline-health` (todas las integraciones) y `GET /api/collectors/state` (todos los recolectores). Treinta destinos en una llamada en lugar de treinta llamadas es la diferencia entre caber y superar el límite.

## Escrituras que duelen {#escritas-que-doem}

Algunos endpoints tienen un efecto mucho mayor de lo que sugiere su nombre. Están marcados en la [referencia](reference.md), pero vale la pena la lista corta:

- **Disparar recolección o backfill** hace una llamada real a la API del proveedor y consume su cuota.
- **Reiniciar el cursor de un recolector** provoca recolección repetida y duplicidad temporal, hasta que pasa el plazo de deduplicación.
- **Descartar la cuarentena** elimina de verdad, sin papelera.
- **Revocar la credencial de un destino** también deshabilita el destino, es decir, detiene la entrega hasta que configures la nueva clave.
- **Crear un destino habilitado** crea junto con él una ruta que empieza a recibir eventos en el ciclo siguiente.
- **Eliminar los datos de una organización** es irreversible y exige un texto de confirmación exacto en el cuerpo.
