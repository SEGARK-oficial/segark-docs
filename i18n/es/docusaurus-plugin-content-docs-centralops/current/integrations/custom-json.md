---
sidebar_position: 11
title: Fuente genérica (JSON)
description: Trae cualquier producto que exporte JSON — tú creas el stream, CentralOps crea el mapeo OCSF, y el edge-collector hace POST al endpoint de ingesta
---

# Fuente genérica (JSON), `custom_json`

FortiGate y Windows Event Log llegan por [ingesta push](./push-ingestion.md) con un stream fijo cada uno. La **fuente genérica** usa el mismo transporte para cualquier producto que exporte JSON — un firewall que no está en el catálogo, un SaaS con webhook, un script interno. La diferencia es que **los streams son tuyos**: creas cuantos quieras, cada uno con su propio mapeo OCSF.

:::tip[Qué cambia respecto a las otras fuentes push]
Nada en el transporte. Lo que cambia es que el stream nace **de una definición de mapeo** (`vendor = custom_json`, `event_type = custom_json.<stream>`), y no de código. Crear el stream crea el mapeo; el endpoint pasa a aceptarlo al instante; los workers y el planificador descubren el stream solos.
:::

## Paso 1: Crear la integración {#passo-1-criar-a-integração}

En **Integraciones → Nueva integración**, elige **Fuente genérica (JSON)**. No hay credenciales de API — la credencial es el token de ingesta, generado en el siguiente paso. Una integración por organización, como en las demás fuentes push.

## Paso 2: Crear el primer stream {#passo-2-criar-o-primeiro-stream}

En la página de la integración, el panel **Ingesta push** muestra la sección **Streams de esta fuente**. Indica:

| Campo | Qué es |
|---|---|
| Nombre del stream | Slug corto (`a-z`, `0-9`, `_`, `-`; hasta 63 caracteres). Se convierte en la ruta del endpoint: `/api/ingest/<stream>`. |
| Clase OCSF | La clase que representan los eventos de ese stream. Si dudas, usa **Base Event (0)** y refina después. |
| Descripción | Opcional. Aparece en la lista de mapeos. |

Al crear, CentralOps guarda la definición de mapeo y una **versión 1** con el esqueleto OCSF válido para la clase: `class_uid`, `category_uid`, `severity_id` y `time` (de la marca de recepción). Nada cae en cuarentena por campo obligatorio ausente antes de que toques el mapeo.

También se puede crear por API:

```bash
curl -X POST https://centralops.example.com/api/mappings/custom-streams \
  -H "Content-Type: application/json" \
  -d '{"stream": "firewall-x", "ocsf_class_uid": 4001, "description": "Firewall X"}'
```

Respuesta `201` con `definition_id`, `endpoint` y `current_version_id`. Un nombre inválido devuelve `422 mapping.invalid_stream_name`; un nombre repetido, `409 mapping.stream_exists`; una clase fuera del catálogo, `422 mapping.invalid_class_uid`.

## Paso 3: Generar el token y enviar eventos {#passo-3-gerar-o-token-e-enviar-eventos}

Genera el token en el mismo panel (ver [Ingesta push](./push-ingestion.md#passo-2-gerar-o-token-de-ingestão)). El envío es NDJSON, un objeto por línea:

```bash
curl -X POST "https://centralops.example.com/api/ingest/firewall-x" \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary $'{"ts":"2026-09-05T12:00:00Z","src":"10.0.0.1","action":"deny"}\n{"ts":"2026-09-05T12:00:01Z","src":"10.0.0.2","action":"allow"}'
```

El token es de la **integración**, no del stream: el mismo token sirve para todos los streams que crees. Un stream que no existe devuelve `404 ingest.unknown_stream`.

Con Vector, es un sink `http` apuntando al endpoint del stream — el panel genera el snippet listo.

## Paso 4: Refinar el mapeo {#passo-4-refinar-o-mapping}

En **Normalización → Mapeos**, el stream aparece como `custom_json / custom_json.<stream>`. A partir de las muestras que ya llegaron:

1. Apunta `normalized.time` al campo de tiempo del producto (el esqueleto usa `_ingest.received_at`).
2. Mapea los campos de la clase (`src_endpoint.ip`, `action_id`, `user.name`…). El panel de **campos descubiertos** lista lo que traen los eventos y lo que aún no está mapeado.
3. Haz el dry-run y publica la versión 2.

Cada stream es un mapeo independiente: un producto con dos tipos de evento (tráfico y autenticación, por ejemplo) queda mejor en dos streams que en uno solo con clase `Base Event`.

## Cómo se propagan los streams {#como-os-streams-se-propagam}

El registro de colectores consulta la base de datos (`mapping_definitions` con `vendor = custom_json`) antes de responder que un stream no existe, con caché de 5 segundos por proceso. Así:

- el proceso de la API que creó el stream lo conoce al instante;
- los workers y el planificador lo ven en el siguiente ciclo;
- al crear un stream, las integraciones `custom_json` activas se vuelven a registrar en el planificador para ganar la entrada de drenaje del stream nuevo (best-effort — la reconciliación periódica lo corrige si Redis está caído en ese instante).

Los streams son **globales** (como toda definición de mapeo): se crean una vez y valen para todas las organizaciones; cada organización tiene su propia integración y su propio token.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable |
|---|---|
| `404 ingest.unknown_stream` justo después de crear | Estás enviando a otro nodo de la API dentro de la ventana de 5 s. Inténtalo de nuevo. |
| Eventos aceptados pero nada en los destinos | La versión actual del mapeo no emite lo que la ruta espera. Revisa la cuarentena y el dry-run del mapeo. |
| `422 mapping.invalid_class_uid` | La clase no está en el catálogo OCSF soportado. Usa `0` (Base Event) o una de las listadas en la pantalla. |
