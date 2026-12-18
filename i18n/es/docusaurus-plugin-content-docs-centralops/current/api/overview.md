---
sidebar_position: 1
title: Visión general de la API
description: "Cómo se organiza la API de CentralOps: dirección base, tokens de gestión y de ingesta, versionado y qué automatizar, del monitoreo a la ingesta push."
---

# API de CentralOps

Todo lo que hace la consola, lo hace la API. La interfaz web no tiene atajo privado: se autentica y llama exactamente a los mismos endpoints que llamas tú desde un script.

Esta sección es para quien tiene un token en la mano (o va a crear uno) y quiere automatizar algo.

## Cuándo usar {#quando-usar}

- **Monitoreo externo.** Un Zabbix, un Grafana o un script de guardia que pregunta cada tanto si la recolección está al día y si la entrega está en pie.
- **Automatización de operación.** Destrabar un recolector detenido, reprocesar eventos en cuarentena, disparar una recolección después de corregir un mapping.
- **Ingesta por push.** Enviar eventos de una fuente que CentralOps aún no recolecta por sí solo.
- **Inventario y auditoría.** Exportar lo que está configurado, quién cambió qué y cuándo.

## Dirección base {#endereço-base}

Casi todos los endpoints están bajo `/api`, en el mismo host de la consola:

```
https://centralops.example.com/api
```

No existe un subdominio separado ni un puerto distinto para la API. Si la consola abre en `https://centralops.example.com`, la API responde en `https://centralops.example.com/api`.

Las excepciones están en la raíz, fuera de `/api`: `/livez` y `/readyz`, que son las sondas de salud, públicas y sin token. Son las que apuntas en un balanceador o en un healthcheck de contenedor.

:::caution[El versionado no es uniforme, y eso es un hecho, no una recomendación]
Solo la gestión de tokens y de cuentas de servicio vive bajo `/api/v1` (12 operaciones). Todo lo demás responde directamente en `/api`, sin número de versión en la ruta.

Es decir: `/api/v1/tokens` existe, pero `/api/v1/integrations` no. Es `/api/integrations`. Al armar las URLs, sigue la referencia en lugar de asumir que `/v1` vale para todo.
:::

## Dos tipos de token, y no se sustituyen {#dois-tipos-de-token-e-eles-não-se-substituem}

Esta es la confusión más común, y cuesta tiempo porque el error que produce es un `401` seco, sin explicación.

| | Token de gestión | Token de ingesta |
|---|---|---|
| **Formato** | `copsk_...` | `coi_<id de la integración>_...` |
| **Sirve para** | Leer y operar toda la plataforma | Solo empujar eventos hacia adentro |
| **Representa** | Una persona o una cuenta de servicio | Una integración específica |
| **¿Respeta rol y permiso?** | Sí | No aplica |
| **Dónde nace** | Perfil del usuario, o cuentas de servicio | En la propia integración de push |
| **Usado en** | Todos los endpoints de esta sección | Solo `POST /api/ingest/{stream}` |

Un token `copsk_` no autentica en el envío de eventos, y un token `coi_` no lista ninguna integración. Si recibiste `401` en un endpoint que jurabas que era correcto, antes que nada verifica cuál de las dos familias está en el header.

Observa que la ruta de envío exige el segmento del flujo: es `POST /api/ingest/{stream}`, no `POST /api/ingest`. Los endpoints que **gestionan** el token de ingesta están bajo `/api/ingest/integrations/{id}/token` y usan el token de gestión, como el resto de la API.

La ingesta por push tiene documentación propia en [Ingesta por push](../integrations/push-ingestion.md). El resto de esta sección trata del token de gestión.

## El modelo mental del sistema {#o-modelo-mental-do-sistema}

La API refleja el camino que recorre un evento. Conocer el camino ayuda a encontrar el endpoint correcto sin buscar en toda la lista:

1. **Integración** extrae (o recibe) eventos de un proveedor. Sophos, Wazuh, CrowdStrike, Defender y afines.
2. **Mapping** normaliza el evento crudo a OCSF, el formato canónico.
3. **Enriquecimiento** agrega contexto al evento ya normalizado.
4. **Ruta** decide a dónde va.
5. **Destino** entrega. SIEM, data lake, syslog.

Cuando algo no llega al destino, el problema está en uno de esos cinco puntos, y existe un grupo de endpoints para inspeccionar cada uno. La [referencia](reference.md) está organizada en ese orden.

Dos válvulas de escape completan el diseño:

- **Cuarentena**: evento que la normalización rechazó.
- **DLQ**: evento normalizado que el destino rechazó.

## Formato {#formato}

Solicitud y respuesta son JSON. Envía `Content-Type: application/json` en todo lo que tenga cuerpo.

Unos pocos endpoints de exportación devuelven CSV o NDJSON.

:::caution[El esquema OpenAPI declara esas exportaciones como JSON]
Los endpoints que devuelven CSV o NDJSON aparecen en el esquema como `application/json`, porque el tipo real se define en la respuesta y no en la declaración de la ruta.

Esto rompe al cliente generado automáticamente: intenta interpretar CSV como JSON y falla. Si tu automatización descarga exports, trata esos endpoints a mano en lugar de usar el cliente generado.
:::

## Por dónde empezar {#por-onde-começar}

1. [Autenticación](authentication.md): crear el token, usarlo en el header, entender qué pasa cuando expira.
2. [Permisos y alcance](permissions.md): decidir qué rol y qué scopes necesita el token. Vale la pena leerlo antes de crear, porque un token nace con el poder del dueño si no lo restringes.
3. [Convenciones](conventions.md): paginación, formato de error, fechas. Lo que vale para todo endpoint.
4. [Referencia](reference.md): el mapa completo, por familia.
5. [Recetas](recipes.md): tareas listas, con `curl`, para los casos más solicitados.

:::tip[La lista siempre actualizada viene de tu instancia]
La aplicación genera un esquema OpenAPI a partir del propio código. Es la fuente que nunca queda desactualizada.

Un aviso para ahorrar tiempo: por la dirección pública **no** responde, porque el nginx del stack bloquea `/openapi.json` y `/docs` en el borde. [Esquema OpenAPI](openapi.md) muestra cómo obtenerlo de todos modos y qué ajustar antes de generar un cliente.
:::
