---
sidebar_position: 7
title: Esquema OpenAPI
description: Dónde encontrar el esquema de tu instancia, por qué la dirección pública no lo sirve y qué ajustar antes de generar un cliente.
---

# Esquema OpenAPI

La aplicación genera su propio esquema a partir del código, así que describe exactamente la versión que está corriendo ahí, incluida cualquier diferencia respecto a esta documentación.

| Ruta | Qué es |
|---------|---------|
| `/openapi.json` | El esquema, en JSON |
| `/docs` | Interfaz interactiva, permite disparar llamadas |
| `/redoc` | Lectura en formato de referencia |

Observa que esos tres no están bajo `/api`.

## Por la dirección pública no responden {#pelo-endereço-público-eles-não-respondem}

:::danger[nginx bloquea los tres en el borde, con un 404 fijo]
El stack que acompaña al proyecto publica el sitio mediante un nginx, y este tiene reglas que devuelven `404` para `/docs`, `/docs/`, `/redoc`, `/redoc/` y `/openapi.json`. El bloqueo es incondicional: no mira `APP_ENV`, no mira ninguna configuración.

Es decir, `curl https://centralops.example.com/openapi.json` devuelve `404` incluso en una instancia de desarrollo con todo activado. El esquema existe, pero quien responde por él es el proceso de la API, y nginx no deja llegar hasta allí.
:::

Para obtener el esquema, consulta directamente el proceso de la API, que escucha en el puerto 8000 dentro de la red del stack:

```bash
docker compose exec centralops \
  curl -s http://127.0.0.1:8000/openapi.json > centralops-openapi.json
```

Si quieres abrir la interfaz interactiva para el equipo, el cambio es en nginx: cambia el `return 404` por una restricción de origen, en el archivo de configuración del servicio de frontend.

```nginx
location = /docs {
    allow 10.0.0.0/8;   # sua rede interna
    deny all;
    proxy_pass http://centralops:8000;
}
```

## Cuando la API desactiva los tres por cuenta propia {#quando-a-api-desliga-os-três-por-conta-própria}

Además del bloqueo en nginx, la propia aplicación decide si publica o no. Publica cuando `APP_ENV` es distinto de `production`.

El valor pasa por una normalización antes de la comparación, con eliminación de espacios y conversión a minúsculas. Entonces `Production`, `PRODUCTION` y ` production ` cuentan normalmente como producción, y desactivan las tres rutas.

:::caution[Lo que escapa del gate es una palabra distinta, no una capitalización distinta]
`prod`, `producao`, `prd` y similares **no** se reconocen como producción. Una instancia que arrancó con uno de ellos tiene Swagger activo dentro del contenedor, y el mismo detalle afecta otras protecciones que dependen del entorno.

Como nginx bloquea el borde, abrir `/docs` en la dirección pública **no sirve como prueba**: devuelve `404` de cualquier forma, y "no cargó" no prueba nada. Para comprobarlo de verdad, pregúntale al proceso:

```bash
docker compose exec centralops \
  curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/docs
```

`200` significa Swagger activo dentro del contenedor. Si esperabas producción, revisa la ortografía de `APP_ENV`.
:::

Existe una variable `ENABLE_API_DOCS` en el código, que forzaría el estado en ambos sentidos. Conviene saber que **ninguno de los deployments que acompañan al proyecto la reenvía**: el compose lista las variables una a una, sin `env_file`, y el chart tampoco la incluye. Ponerla en el entorno del host no tiene efecto por sí solo; habría que agregarla antes al deployment.

## Un problema para generar clientes {#um-problema-para-gerar-cliente}

El esquema **no declara autenticación en ningún lugar**. El bloque `components` trae solo `schemas`: la clave `securitySchemes` no existe (un `jq '.components.securitySchemes'` devuelve `null`, no un objeto vacío), y ninguna de las 215 operaciones declara `security`.

Tres consecuencias prácticas:

1. En `/docs`, no existe el botón de autorizar. Navegas y lees los esquemas, pero probar un endpoint protegido desde la interfaz no funciona.
2. Un cliente generado por herramienta sale **sin ninguna capa de autenticación**, y la forma habitual de configurar credenciales en el cliente generado no funciona (consulta abajo).
3. Una auditoría automatizada que lea el esquema reportará todas las operaciones como sin autenticación. Es un falso positivo, y caro de refutar, porque su evidencia es el documento oficial de la propia API.

El campo `info.version` también está en `0.1.0`, que no acompaña la versión del producto. No uses ese número para decidir compatibilidad.

## Generando un cliente {#gerando-um-cliente}

```bash
npx @openapitools/openapi-generator-cli generate \
  -i centralops-openapi.json \
  -g python \
  -o ./cliente-centralops
```

:::caution[Configurar `api_key` en el cliente generado no funciona aquí]
En el cliente Python del generador, el diccionario `api_key` de la configuración solo se consulta a través de las definiciones de seguridad que vinieron del esquema. Como el esquema no declara ninguna, ese diccionario se ignora y no se envía ningún header.

Inyecta el header directamente en el cliente:

```python
import os
import openapi_client

config = openapi_client.Configuration(host="https://centralops.example.com")
client = openapi_client.ApiClient(config)
client.set_default_header("Authorization", f"Bearer {os.environ['CENTRALOPS_TOKEN']}")
```

El equivalente en otros lenguajes es el mecanismo de header predeterminado del cliente generado, no la configuración de credenciales.
:::

Trata también el `Retry-After` del `429`, que el esquema no describe. El generador no crea esa lógica por sí solo.

## Comparando con tu instancia {#comparando-com-a-sua-instância}

Si algo de esta documentación no coincide con lo que ves, manda la instancia. Para encontrar la diferencia rápido, con el esquema ya descargado:

```bash
# Existe mesmo esse endpoint na minha versão?
jq '.paths | keys[]' centralops-openapi.json | grep quarantine

# Quais campos esse corpo aceita?
jq '.components.schemas.ApiTokenCreate' centralops-openapi.json
```

Si encuentras una divergencia, es un defecto de documentación. Abre un issue con el fragmento del esquema, porque la documentación equivocada cuesta más que la documentación faltante.
