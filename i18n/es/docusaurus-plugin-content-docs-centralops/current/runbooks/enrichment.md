---
sidebar_position: 12
title: "Enriquecimiento detenido o incompleto"
description: Qué hacer cuando los eventos llegan sin contexto, una fuente queda en pausa, la credencial es rechazada o una tabla deja de renovarse.
---

# Enriquecimiento detenido o incompleto

El enriquecimiento nunca frena la entrega. Cuando una fuente falla, el evento sigue hacia el destino sin ese contexto. Esta guía muestra cómo encontrar la causa y volver a la normalidad.

## Cuándo usarla

Se disparó una de estas alertas:

| Alerta | Qué significa |
|---|---|
| **CentralOpsEnrichmentSourceQuarantined** | Una fuente falló varias veces seguidas y quedó en pausa. Se prueba de nuevo cada cierto tiempo |
| **CentralOpsEnrichmentCredentialRejected** | El proveedor rechazó la clave de acceso |
| **CentralOpsEnrichmentUnanswered** | Más de la mitad de los eventos pasa sin respuesta de la fuente |
| **CentralOpsEnrichmentTableStale** | Un feed no se renueva desde hace más de 6 horas. Los eventos usan la última copia buena |
| **CentralOpsEnrichmentCacheUnavailable** | El Redis del enriquecimiento no responde |

O notaste eventos sin contexto en el destino. Si la regla está configurada para marcar fallas (**Si hay error**: `tag`), esos eventos llevan la etiqueta `enrich_degraded`.

## Cómo encontrar la causa

Abre **Enriquece → Enriquecimiento → Ejecución** en la organización afectada. Cada intento fallido aparece con su motivo:

| Motivo | Causa | Qué hacer |
|---|---|---|
| `auth` | Clave vencida, revocada o sin permiso | Cambia la credencial de la fuente y haz clic en **Probar** |
| `rate_limit` | Cuota del proveedor agotada | Restringe la regla con una condición o contrata más cuota |
| `http` | El proveedor no responde o devuelve un error | Revisa la red y la página de estado del proveedor |
| `timeout`, `deadline` | El proveedor responde más lento de lo que espera el lote | Nada, si es pasajero: la respuesta queda guardada y sirve a los próximos eventos. Si es constante, aumenta el tiempo de consulta por lote |
| `busy` | Las consultas anteriores de la fuente aún no terminaron | El proveedor es más lento que la llegada de eventos. Restringe la regla |
| `breaker_open` | La fuente está en pausa | Corrige la causa original, que aparece justo antes en la lista |
| `no_l2_cache` | El Redis del enriquecimiento no está configurado | Configúralo en **Configuración → Enriquecimiento** |
| `config` | La fuente o la tabla citada en la regla no existe o es de otro tipo | Corrige la regla o la fuente |
| `table_too_big` | La tabla supera el límite de memoria | Reduce la tabla o aumenta el límite de memoria por tabla |
| `parse` | La respuesta o el archivo llegó en un formato inesperado | En GeoIP, descarga la base de nuevo. En los feeds, revisa la dirección |

## Situaciones comunes

### La fuente está en pausa

Después de fallas seguidas, la fuente queda en pausa por 2 minutos. Si el nuevo intento también falla, la pausa se duplica, hasta 32 minutos. Cuando el proveedor vuelve a responder, la pausa termina sola.

### El feed dejó de renovarse

La última copia buena sigue en uso hasta 24 horas. Después se descarta, para que el evento no reciba información vencida. Usa **Probar** en la fuente para ver el error actual del servidor.

Si el error dice que el servidor **redirigió a otra dirección**, registra en la fuente la dirección final. Por seguridad, la credencial no acompaña una redirección hacia otro servidor.

### Se actualizó la base GeoIP

Basta con reemplazar el archivo en el directorio de las bases. La versión nueva empieza a valer sola, sin reiniciar nada.

### El Redis del enriquecimiento no responde

Las tablas y los feeds siguen funcionando. Las fuentes consultadas por internet gastan más cuota, porque cada proceso empieza a consultar por su cuenta. Comprueba que el servicio esté activo y usa **Probar conexión** en la pantalla de configuración.

## Ajustes finos

Los límites del día a día están en la pantalla de configuración. Estos otros son variables de entorno del procesador de eventos:

| Variable | Valor por defecto | Qué controla |
|---|---|---|
| `ENRICH_REMOTE_LATE_TIMEOUT_S` | `30` | Cuánto tiempo puede continuar una consulta después de que el lote siguió |
| `ENRICH_REMOTE_LATE_MAX_TASKS` | `32` | Cuántas consultas pueden estar en curso por proceso |
| `ENRICH_REDIS_TIMEOUT_S` | `0.25` | Espera máxima por el Redis del enriquecimiento |
| `ENRICH_TABLE_MAX_STALE_S` | `86400` | Cuánto tiempo sigue en uso la última copia buena de un feed |
| `ENRICH_TABLE_LOAD_TIMEOUT_S` | `300` | Tiempo máximo para cargar una tabla o un feed completo |
| `ENRICH_HTTP_MAX_BYTES` | `33554432` | Respuesta más grande que se acepta de un proveedor |

## Próximos pasos

- [Qué es el enriquecimiento](../enrichment/overview.md)
- [Cómo enriquecer un evento](../enrichment/how-to-enrich.md)
- [Redis lleno](./redis-capacity.md)
