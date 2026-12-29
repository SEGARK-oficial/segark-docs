---
sidebar_position: 6
title: Referencia de endpoints
description: Referencia de las 215 operaciones de la API de CentralOps, agrupadas por etapa del pipeline, de la recolección a la administración, con el permiso que exige cada una.
---

# Referencia de endpoints

Son 215 operaciones en 174 rutas. Las tablas suman 217 filas porque dos de ellas, el inicio y el retorno del flujo de SSO, pertenecen a dos familias y aparecen en ambas.

Esta página las agrupa todas por la etapa del pipeline a la que pertenecen, porque así es como las vas a buscar en la práctica: el problema aparece en una etapa y quieres los endpoints de esa etapa.

## Cómo leer las tablas {#como-ler-as-tabelas}

La columna **Requiere** se extrajo del árbol de dependencias de la aplicación en ejecución, no de la lectura del código.

- Un permiso con nombre, como `integration.write`, significa que el rol del dueño del token necesita tenerlo.
- **`autenticado`** significa que basta un token válido, sin permiso específico. El recorte por organización sigue valiendo: solo ves lo que está en tu alcance.
- **`pública`** significa exactamente eso: responde sin ningún token. Son 8 en total, y conviene saber cuáles.
- **`+ alcance global`** significa que ser admin no basta, se necesita alcance de plataforma. Un admin de una organización recibe `403`.

:::caution[Un gate que la extracción no ve]
El árbol de dependencias no ve una verificación escrita dentro del cuerpo del handler. El caso conocido es la exigencia de alcance global, que en 14 rutas se invoca en el cuerpo, y esas 14 están marcadas arriba porque se buscaron aparte.

Si encuentras un `403` en un endpoint marcado solo como `autenticado`, la causa probable es un gate de este tipo. Conviene reportarlo para que se corrija la doc.
:::

:::caution[Casi la mitad de la API es de administrador]
92 de las 215 operaciones exigen `user.manage`, el permiso para crear y eliminar usuarios. Eso incluye cosas que no parecen administrativas, como toda la familia de enriquecimiento y buena parte de la escritura de destinos y rutas.

Conviene revisar esta página **antes** de decidir el rol de un token de automatización. Suma a eso los tres permisos que solo tiene el rol `admin` (`integration.write`, `org.manage`, `secret.read`) y la cuenta se vuelve aún mayor.

Si la tarea cae en una de esas, no existe un recorte por scope que lo resuelva: el rol del dueño tiene que ser admin.
:::

Las rutas están exactamente como las declara el servidor, incluida la barra final cuando existe. Cópialas de aquí en lugar de escribirlas, por la redirección explicada en [Convenciones](conventions.md#barra-no-final-da-url).

## Recolección {#coleta}

Todo lo que trae eventos hacia adentro: las integraciones con proveedores, el estado de cada colector, la re-recolección histórica y la ingesta por push.

Aquí es donde miras cuando la pregunta es "¿están entrando los datos?".

**Puntos de atención en esta área:**

- `POST /api/collectors/state/{integration_id}/{stream}/trigger` dispara una recolección real contra la API del proveedor y consume su cuota. La respuesta devuelve solo el identificador de la tarea, no el resultado. Ten en cuenta que el flujo forma parte de la ruta, y que la ruta exige solo un token válido: cualquier rol puede disparar una recolección.
- `reset-cursor` hace que el colector vuelva a empezar desde la ventana predeterminada del proveedor, típicamente una hora atrás. Esto genera duplicidad temporal hasta que pase el plazo de deduplicación. Es la operación correcta para destrabar un colector detenido, y es la única de esta familia que usa `integration.reset`.
- El backfill tiene límites rígidos: ventana máxima de 90 días, y la fecha inicial no puede estar más de 90 días en el pasado. Una integración padre de MSSP se rechaza con `422`, porque no tiene flujo propio.
- `test-connection` abre una conexión real con el proveedor y registra el resultado en el historial de salud.
- `DELETE` de integración tiene un límite de 5 por minuto por usuario. Una integración padre con hijas activas devuelve `409`, a menos que pidas cascada.
- `pipeline-health` no consulta al proveedor: agrega lo que ya está en la base de datos, con caché de 60 segundos. En el agregado de todas las integraciones la clave de caché es **por usuario**; en el de una sola integración, la clave es por integración y la caché se comparte entre usuarios. En ambos casos un número que no se mueve puede ser caché y no estancamiento, y el campo `cached_at` dice de cuándo es.
- `GET /api/integrations/daily-counts?day=AAAA-MM-DD` devuelve cuántos eventos procesó cada integración en un día UTC. Sirve para portales, facturación por volumen y alerta de fuente muda. El contrato está en [Conteo diario por integración](#contagem-diaria).
- Dos rutas se degradan en silencio sin la edición Enterprise: sincronizar tenants responde `200` con un aviso en el cuerpo en lugar de un error, y la selección de tenants guarda la elección sin materializar nada.

- `POST /api/ingest/{stream}` aparece como **pública** en la tabla, y eso merece una explicación: no está abierta, usa **otro sistema de autenticación**. En lugar del token de gestión, valida el token de ingesta de la propia integración, que no pasa por el árbol de permisos. Consulta la comparación en la [visión general](overview.md#dois-tipos-de-token-e-eles-não-se-substituem).

#### integrations (18) {#integrations-18}

| Endpoint | Requiere |
|---|---|
| `GET /api/integrations/` | autenticado |
| `POST /api/integrations/` | `integration.write` |
| `POST /api/integrations/bulk/deactivate` | `integration.write` |
| `GET /api/integrations/platforms` | autenticado |
| `DELETE /api/integrations/{integration_id}` | `integration.write` |
| `GET /api/integrations/{integration_id}` | autenticado |
| `PUT /api/integrations/{integration_id}` | `integration.write` |
| `PATCH /api/integrations/{integration_id}/auto-approve-policy` | `integration.write` |
| `GET /api/integrations/{integration_id}/collection-filters` | `integration.read` |
| `PUT /api/integrations/{integration_id}/collection-filters` | `integration.write` |
| `GET /api/integrations/{integration_id}/discovered-tenants` | autenticado |
| `GET /api/integrations/{integration_id}/health` | autenticado |
| `GET /api/integrations/{integration_id}/overview` | autenticado |
| `GET /api/integrations/{integration_id}/sophos-tenants` | `integration.read` |
| `GET /api/integrations/{integration_id}/sync-status` | autenticado |
| `POST /api/integrations/{integration_id}/sync-tenants` | `integration.write` |
| `POST /api/integrations/{integration_id}/tenants/select` | `integration.write` |
| `POST /api/integrations/{integration_id}/test-connection` | `integration.write` |

#### collectors (7) {#collectors-7}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/cost-summary` | autenticado |
| `GET /api/collectors/platforms-streams` | autenticado |
| `GET /api/collectors/state` | autenticado |
| `DELETE /api/collectors/state/{integration_id}/{stream}/cursor` | `integration.reset` |
| `POST /api/collectors/state/{integration_id}/{stream}/trigger` | autenticado |
| `GET /api/collectors/summary` | autenticado |
| `GET /api/collectors/vendors` | autenticado |

#### providers (3) {#providers-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/providers/platforms` | autenticado |
| `GET /api/providers/query-capabilities` | autenticado |
| `POST /api/providers/{platform}/test-connection` | autenticado |

#### backfill (5) {#backfill-5}

| Endpoint | Requiere |
|---|---|
| `GET /api/backfill-jobs/diagnostics` | `user.manage` |
| `GET /api/backfill-jobs/{job_id}` | `integration.read` |
| `POST /api/backfill-jobs/{job_id}/cancel` | `integration.write` |
| `POST /api/integrations/{integration_id}/backfill` | `integration.write` |
| `GET /api/integrations/{integration_id}/backfill-jobs` | `integration.read` |

#### collector-config (10) {#collector-config-10}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/config` | `user.manage` |
| `PUT /api/collectors/config` | `user.manage` + alcance global |
| `GET /api/collectors/config/capture-sessions` | `user.manage` |
| `POST /api/collectors/config/capture-sessions` | `user.manage` |
| `DELETE /api/collectors/config/capture-sessions/{session_id}` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/events` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/events/{event_id}` | `user.manage` |
| `GET /api/collectors/config/capture-sessions/{session_id}/export` | `user.manage` + alcance global |
| `POST /api/collectors/config/capture-sessions/{session_id}/stop` | `user.manage` |
| `GET /api/collectors/config/capture-vendors` | `user.manage` |

#### ingest (4) {#ingest-4}

| Endpoint | Requiere |
|---|---|
| `GET /api/ingest/integrations/{integration_id}` | `user.manage` |
| `DELETE /api/ingest/integrations/{integration_id}/token` | `user.manage` |
| `POST /api/ingest/integrations/{integration_id}/token` | `user.manage` |
| `POST /api/ingest/{stream}` | **pública** |

#### integration-daily-counts (1) {#contagem-diaria}

| Endpoint | Exige |
|---|---|
| `GET /api/integrations/daily-counts?day=AAAA-MM-DD` | `integration.read` |

Disponible en todas las ediciones. Muestra solo las integraciones de las organizaciones que el token alcanza.

```json
{
  "day": "2026-12-21",
  "closed": true,
  "counted_from": "2026-12-20",
  "items": [
    {"integration_id": 15, "organization_id": 41,
     "collected": 120345, "normalized": 120001, "quarantined": 300}
  ],
  "total": 1
}
```

| Campo | Qué es |
|---|---|
| `day` | Día UTC en que el evento fue **procesado**, no la hora del evento. |
| `closed` | `true` a partir de las 00:05 UTC del día siguiente. Hasta entonces el día sigue creciendo. |
| `counted_from` | Primer día contado por completo en la instalación. `null` mientras no se haya contado nada. |
| `normalized` | Eventos entregados al enrutamiento. El descarte por ruta, la supresión y el muestreo no reducen este número. |
| `quarantined` | Eventos enviados a cuarentena, incluso los que superaron el tope de escritura y no aparecen en pantalla. |
| `collected` | `normalized` + `quarantined` + descartados por la política OCSF. |

- **Cero es una medida; la ausencia no.** Una integración activa que no recibió nada aparece con ceros cuando `day` es igual o posterior a `counted_from`. Una integración ausente de `items` no fue medida ese día. Una integración padre (Sophos Partner) nunca aparece, porque no tiene flujo propio: se miden sus hijas.
- Los eventos repetidos y la recolección histórica (backfill) no cuentan.
- Un día futuro o con formato inválido devuelve `422`.
- El número se graba cada 10 segundos. Un procesador detenido a la fuerza pierde hasta ese intervalo, y un lote releído tras un cambio de procesador cuenta de nuevo, igual que se entrega de nuevo. Un lote que agota los intentos y va a la DLQ `__raw__` cuenta solo la parte ya entregada.
- Los días se guardan durante 120 días (`INTEGRATION_DAILY_COUNTS_RETENTION_DAYS`, mínimo 90).

#### pipeline-health (2) {#pipeline-health-2}

| Endpoint | Requiere |
|---|---|
| `GET /api/integrations/pipeline-health` | `integration.read` |
| `GET /api/integrations/{integration_id}/pipeline-health` | `integration.read` |

## Normalización {#normalização}

Cómo el evento crudo se convierte en OCSF, y qué hacer cuando no se convierte: mappings y versiones, campos nuevos detectados y la cuarentena.

Aquí es donde miras cuando el dato entró pero no llegó al destino en el formato correcto.

**Puntos de atención en esta área:**

- Descartar de la cuarentena es una eliminación definitiva, sin papelera. El registro de auditoría y la eliminación ocurren en la misma transacción.
- Descartar y reprocesar comparten el **mismo** permiso. Quien puede reprocesar puede borrar.
- El descarte en lote acepta hasta 500 identificadores. Un identificador de otra organización aparece como "no encontrado" en la lista de errores, en lugar de `403`, para no permitir un barrido.
- Si el reprocesamiento falla en la normalización, el evento sigue en la cuarentena con el error actualizado. No se marca como reprocesado.
- Los eventos en cuarentena expiran solos según el plazo de retención, por defecto 7 días.
- Publicar una versión de mapping vale para los colectores en unos 30 segundos. No hay ventana de confirmación.

#### mappings (12) {#mappings-12}

| Endpoint | Requiere |
|---|---|
| `GET /api/mappings` | `mapping.read` |
| `POST /api/mappings/dry-run` | `mapping.read` |
| `GET /api/mappings/normalize/type-casts` | `mapping.read` |
| `GET /api/mappings/samples` | `mapping.read` |
| `GET /api/mappings/{definition_id}` | `mapping.read` |
| `GET /api/mappings/{definition_id}/audit` | `audit.read` |
| `GET /api/mappings/{definition_id}/discover-fields` | `mapping.read` |
| `POST /api/mappings/{definition_id}/rollback` | `mapping.rollback` |
| `GET /api/mappings/{definition_id}/versions` | `mapping.read` |
| `POST /api/mappings/{definition_id}/versions` | `mapping.write` |
| `GET /api/mappings/{definition_id}/versions/{version_a_id}/diff/{version_b_id}` | `mapping.read` |
| `GET /api/mappings/{definition_id}/versions/{version_id}` | `mapping.read` |

#### ocsf (3) {#ocsf-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/ocsf/compliance` | `user.manage` |
| `GET /api/ocsf/policies` | `user.manage` |
| `PUT /api/ocsf/policies/{org_id}` | `user.manage` |

#### drift (6) {#drift-6}

| Endpoint | Requiere |
|---|---|
| `GET /api/drift` | `drift.read` |
| `POST /api/drift/bulk/ignore` | `drift.ignore` |
| `POST /api/drift/bulk/mark_mapped` | `drift.mark_mapped` |
| `DELETE /api/drift/{field_id}` | `drift.delete` |
| `POST /api/drift/{field_id}/ignore` | `drift.ignore` |
| `POST /api/drift/{field_id}/mark_mapped` | `drift.mark_mapped` |

#### quarantine (7) {#quarantine-7}

| Endpoint | Requiere |
|---|---|
| `GET /api/quarantine` | `quarantine.read` |
| `POST /api/quarantine/bulk/discard` | `quarantine.discard` |
| `GET /api/quarantine/bulk/ids` | `quarantine.read` |
| `POST /api/quarantine/bulk/reprocess` | `quarantine.discard` |
| `GET /api/quarantine/{event_id}` | `quarantine.read` |
| `POST /api/quarantine/{event_id}/discard` | `quarantine.discard` |
| `POST /api/quarantine/{event_id}/reprocess` | `quarantine.discard` |

## Enriquecimiento {#enriquecimento}

Agrega contexto al evento ya normalizado, antes de que se enrute.

**Puntos de atención en esta área:**

- Toda la familia exige `user.manage`. No hay un permiso de lectura separado para el enriquecimiento.
- La tabla y la política pertenecen **siempre** a una organización. No existe un recurso global aquí, y la organización es obligatoria.
- Compartir una fuente entre organizaciones exige la edición Enterprise. Sin ella, la respuesta es `403` con el código `enrichment.source_sharing_requires_enterprise`.
- El ensayo en seco (`dry-run`) ejercita solo las reglas locales. Las reglas que consultan un servicio externo vuelven marcadas como ignoradas, para no gastar cuota en cada tecla del operador. **Un ensayo verde no prueba que la fuente remota responda**; para eso existe la prueba de la fuente.
- Las métricas tienen un tope de 180 minutos, porque la serie viva solo guarda tres horas. Pedir una ventana mayor devolvería cero, que no se distingue de "la regla no se disparó".
- Una regla inválida se rechaza en la publicación, con `422`. No falla después, en el procesamiento.

#### enrichment (24) {#enrichment-24}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/enrichment/activity` | `user.manage` |
| `POST /api/collectors/enrichment/dry-run` | `user.manage` |
| `GET /api/collectors/enrichment/enrichers` | `user.manage` |
| `GET /api/collectors/enrichment/key-sources` | `user.manage` |
| `GET /api/collectors/enrichment/metrics` | `user.manage` |
| `GET /api/collectors/enrichment/policies` | `user.manage` |
| `POST /api/collectors/enrichment/policies` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/enable` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/rollback` | `user.manage` |
| `GET /api/collectors/enrichment/policies/{policy_id}/versions` | `user.manage` |
| `POST /api/collectors/enrichment/policies/{policy_id}/versions` | `user.manage` |
| `GET /api/collectors/enrichment/policies/{policy_id}/versions/{version_id}` | `user.manage` |
| `GET /api/collectors/enrichment/sources` | `user.manage` |
| `POST /api/collectors/enrichment/sources` | `user.manage` |
| `DELETE /api/collectors/enrichment/sources/{source_id}` | `user.manage` |
| `PATCH /api/collectors/enrichment/sources/{source_id}` | `user.manage` |
| `POST /api/collectors/enrichment/sources/{source_id}/test` | `user.manage` |
| `GET /api/collectors/enrichment/tables` | `user.manage` |
| `POST /api/collectors/enrichment/tables` | `user.manage` |
| `DELETE /api/collectors/enrichment/tables/{table_id}` | `user.manage` |
| `GET /api/collectors/enrichment/tables/{table_id}` | `user.manage` |
| `POST /api/collectors/enrichment/tables/{table_id}/rollback` | `user.manage` |
| `GET /api/collectors/enrichment/tables/{table_id}/versions` | `user.manage` |
| `POST /api/collectors/enrichment/tables/{table_id}/versions` | `user.manage` |

## Enrutamiento y entrega {#roteamento-e-entrega}

A dónde va el evento y si llegó: reglas de ruta, destinos, salud de la entrega y cola de muertos.

Aquí es donde miras cuando el dato se normalizó pero no apareció en el SIEM.

**Puntos de atención en esta área:**

- Crear un destino habilitado crea junto con él una ruta que ya empieza a recibir eventos en el ciclo siguiente. No existe un paso de activación.
- Toda ruta creada o editada vale en el siguiente ciclo de despacho, sin confirmación.
- Reordenar rutas exige la lista completa y ordenada. Un identificador fuera de tu alcance devuelve `403`, y uno inexistente devuelve `404` deshaciendo todo.
- `POST /{id}/test` abre una conexión real con el destino y descifra la credencial en memoria durante la prueba.
- Revocar la credencial de un destino también **deshabilita** el destino. La entrega se detiene hasta que configures la clave nueva.
- Reprocesar la cola de muertos de un destino global reenvía los eventos de **todas** las organizaciones.
- Las credenciales nunca aparecen en una respuesta, log ni auditoría. Las lecturas exponen solo si existe una credencial, no cuál es.
- El linaje depende de un recurso opcional. Con él apagado, la respuesta es una lista **vacía**, no un error: vacío aquí no significa "no entregó". Vive en caché con un plazo de unos 7 días y no sirve como archivo de conformidad.
- En la salud de una ruta, cero eventos coincidentes aparece como inactiva, no como enferma.

#### routes (13) {#routes-13}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/routes` | `route.read` |
| `POST /api/collectors/routes` | `user.manage` |
| `POST /api/collectors/routes/dry-run` | `user.manage` |
| `GET /api/collectors/routes/flow` | `route.read` |
| `POST /api/collectors/routes/reorder` | `user.manage` |
| `GET /api/collectors/routes/topology` | `route.read` |
| `DELETE /api/collectors/routes/{route_id}` | `user.manage` |
| `GET /api/collectors/routes/{route_id}` | `route.read` |
| `PUT /api/collectors/routes/{route_id}` | `user.manage` |
| `GET /api/collectors/routes/{route_id}/audit` | `route.read` |
| `GET /api/collectors/routes/{route_id}/health` | `route.read` |
| `GET /api/collectors/routes/{route_id}/metrics` | `route.read` |
| `POST /api/collectors/routes/{route_id}/rollback` | `user.manage` |

#### destinations (20) {#destinations-20}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/destinations` | `destination.read` |
| `POST /api/collectors/destinations` | `user.manage` |
| `GET /api/collectors/destinations/destination-types` | `destination.read` |
| `GET /api/collectors/destinations/health` | `destination.read` |
| `DELETE /api/collectors/destinations/{destination_id}` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}` | `destination.read` |
| `PUT /api/collectors/destinations/{destination_id}` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/audit` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/credential/audit` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/credential/revoke` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/credential/rotate` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/dlq` | `destination.read` |
| `POST /api/collectors/destinations/{destination_id}/dlq/reprocess` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/health` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/lineage` | `destination.read` |
| `GET /api/collectors/destinations/{destination_id}/metrics` | `destination.read` |
| `POST /api/collectors/destinations/{destination_id}/shadow` | `user.manage` |
| `GET /api/collectors/destinations/{destination_id}/tap` | `user.manage` |
| `POST /api/collectors/destinations/{destination_id}/test` | `user.manage` |
| `GET /api/collectors/lineage/{event_id}` | `user.manage` |

## Consulta y detección {#consulta-e-detecção}

Consulta en vivo sobre la fuente del cliente, programaciones, resultados y triaje de detecciones.

**Puntos de atención en esta área:**

- `query.run` protege exactamente una ruta en esta superficie: el cambio de estado de una detección. La ejecución de consultas en vivo contra el proveedor es Enterprise, así que en Community este permiso es más estrecho de lo que sugiere el nombre.
- Crear una programación es el disparador de la ejecución recurrente, y el resultado sale por e-mail solo a destinatarios de la misma organización.
- El eje de permisos cambia dentro de la misma familia: crear una programación exige `query.save`, pero listar y ver el historial exigen `mapping.read`.
- Leer el historial de resultados **poda** los resultados vencidos como efecto secundario.
- El archivo CSV de un resultado expira antes que el resultado en sí. Pasado el plazo, la descarga devuelve `410` mientras el JSON sigue visible.
- Una programación fuera de tu alcance devuelve `404`, no `403`, para no confirmar que existe.
- En detecciones, leer exige solo un token válido, pero cambiar el estado exige `query.run`.

#### queries (5) {#queries-5}

| Endpoint | Requiere |
|---|---|
| `GET /api/queries/` | `mapping.read` |
| `POST /api/queries/` | `query.save` |
| `DELETE /api/queries/{query_id}` | `query.save` |
| `GET /api/queries/{query_id}` | `mapping.read` |
| `PUT /api/queries/{query_id}` | `query.save` |

#### schedules (4) {#schedules-4}

| Endpoint | Requiere |
|---|---|
| `GET /api/schedules/` | `mapping.read` |
| `POST /api/schedules/` | `query.save` |
| `DELETE /api/schedules/{sched_id}` | `query.save` |
| `GET /api/schedules/{sched_id}/history` | `mapping.read` |

#### results (3) {#results-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/search/history` | autenticado |
| `GET /api/search/history/result/{search_id}` | autenticado |
| `GET /api/search/history/result/{search_id}/csv` | autenticado |

#### history (3) {#history-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/history/` | autenticado |
| `GET /api/history/audit` | `user.manage` |
| `GET /api/history/audit/csv` | `user.manage` |

#### detections (3) {#detections-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/detections` | autenticado |
| `GET /api/detections/{detection_id}` | autenticado |
| `PATCH /api/detections/{detection_id}` | `query.run` |

## Administración {#administração}

Usuarios, organizaciones, tokens, cuentas de servicio, identidad, licencia y configuración de la plataforma.

**Puntos de atención en esta área:**

- Borrar los datos de una organización es irreversible y exige un texto de confirmación exacto en el cuerpo. La limpieza del índice de búsqueda se hace con el mejor esfuerzo: si está fuera de línea, el trabajo termina como parcial y el resto concluye.
- Borrar una organización exige alcance **global**. Ser admin de esa organización no basta.
- Crear una organización toca la licencia, porque respeta el tope de organizaciones del plan.
- Activar o desactivar la licencia cambia en tiempo real lo que toda la instancia puede hacer, y exige un admin con alcance global. Un token de licencia inválido se rechaza con `400` y nunca se almacena.
- En el estado de la licencia, `expired_in_grace` verdadero significa licencia **ya vencida**, todavía dentro de la gracia. Las funciones siguen activas y se apagarán después. Tratar esto como "todo bien" es el error clásico.
- El historial general pide solo un token válido, pero la traza de auditoría y su CSV exigen `user.manage`.
- La captura en vivo graba **eventos reales del cliente**, con datos personales. La exportación viene enmascarada por defecto, y desactivar la máscara saca el dato crudo del sistema.
- La verificación de IRIS hace una llamada de salida en cada llamada, así que no conviene ponerla en un monitor de alta frecuencia. El estado "no configurado" es válido y no es un error.

#### auth (18) {#auth-18}

| Endpoint | Requiere |
|---|---|
| `GET /api/auth/admin-access` | `user.manage` |
| `POST /api/auth/bootstrap` | **pública** |
| `POST /api/auth/login` | **pública** |
| `POST /api/auth/logout` | autenticado |
| `GET /api/auth/me` | autenticado |
| `PATCH /api/auth/me` | autenticado |
| `PUT /api/auth/me/locale` | autenticado |
| `POST /api/auth/me/password` | autenticado |
| `GET /api/auth/me/profile` | autenticado |
| `POST /api/auth/me/sessions/revoke-others` | autenticado |
| `GET /api/auth/permissions` | autenticado |
| `GET /api/auth/sso/callback` | **pública** |
| `GET /api/auth/sso/login` | **pública** |
| `GET /api/auth/status` | **pública** |
| `GET /api/auth/users` | `user.manage` |
| `POST /api/auth/users` | `user.manage` |
| `DELETE /api/auth/users/{user_id}` | `user.manage` |
| `PUT /api/auth/users/{user_id}` | `user.manage` |

#### organizations (11) {#organizations-11}

| Endpoint | Requiere |
|---|---|
| `GET /api/organizations/` | autenticado |
| `POST /api/organizations/` | `user.manage` + alcance global |
| `POST /api/organizations/bulk/deactivate` | `user.manage` |
| `DELETE /api/organizations/{org_id}` | `user.manage` + alcance global |
| `GET /api/organizations/{org_id}` | autenticado |
| `PUT /api/organizations/{org_id}` | `user.manage` |
| `GET /api/organizations/{org_id}/customer-mappings` | `org.manage` |
| `DELETE /api/organizations/{org_id}/data` | `org.manage` |
| `GET /api/organizations/{org_id}/retention` | `integration.read` |
| `PUT /api/organizations/{org_id}/retention` | `org.manage` |
| `POST /api/organizations/{org_id}/sync-iris-customer` | `org.manage` |

#### api-tokens (4) {#api-tokens-4}

| Endpoint | Requiere |
|---|---|
| `GET /api/v1/tokens` | autenticado |
| `POST /api/v1/tokens` | autenticado |
| `GET /api/v1/tokens/scopes` | autenticado |
| `DELETE /api/v1/tokens/{token_id}` | autenticado |

#### service-accounts (8) {#service-accounts-8}

| Endpoint | Requiere |
|---|---|
| `GET /api/v1/service-accounts` | `user.manage` |
| `POST /api/v1/service-accounts` | `user.manage` |
| `DELETE /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `GET /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `PATCH /api/v1/service-accounts/{service_account_id}` | `user.manage` |
| `GET /api/v1/service-accounts/{service_account_id}/tokens` | `user.manage` |
| `POST /api/v1/service-accounts/{service_account_id}/tokens` | `user.manage` |
| `DELETE /api/v1/service-accounts/{service_account_id}/tokens/{token_id}` | `user.manage` |

#### identity (5) {#identity-5}

| Endpoint | Requiere |
|---|---|
| `GET /api/identity/config` | `user.manage` + alcance global |
| `PUT /api/identity/config` | `user.manage` + alcance global |
| `POST /api/identity/config/sync` | `user.manage` + alcance global |
| `GET /api/identity/config/sync-status` | `user.manage` + alcance global |
| `POST /api/identity/config/test` | `user.manage` + alcance global |

#### sso (2) {#sso-2}

| Endpoint | Requiere |
|---|---|
| `GET /api/auth/sso/callback` | **pública** |
| `GET /api/auth/sso/login` | **pública** |

#### emails (6) {#emails-6}

| Endpoint | Requiere |
|---|---|
| `GET /api/emails/` | `user.manage` |
| `POST /api/emails/` | `user.manage` + alcance global |
| `GET /api/emails/config` | `user.manage` |
| `PUT /api/emails/config` | `user.manage` + alcance global |
| `POST /api/emails/test` | `user.manage` |
| `DELETE /api/emails/{email_id}` | `user.manage` + alcance global |

#### licenses (3) {#licenses-3}

| Endpoint | Requiere |
|---|---|
| `DELETE /api/licenses` | `user.manage` + alcance global |
| `POST /api/licenses/activate` | `user.manage` + alcance global |
| `GET /api/licenses/status` | autenticado |

#### edition (1) {#edition-1}

| Endpoint | Requiere |
|---|---|
| `GET /api/edition` | autenticado |

#### config-bundle (2) {#config-bundle-2}

| Endpoint | Requiere |
|---|---|
| `GET /api/collectors/config/export` | `user.manage` |
| `POST /api/collectors/config/import` | `user.manage` |

#### dashboard (1) {#dashboard-1}

| Endpoint | Requiere |
|---|---|
| `GET /api/dashboard/summary` | autenticado |

#### iris (1) {#iris-1}

| Endpoint | Requiere |
|---|---|
| `GET /api/iris/health` | `org.manage` |

## Interno {#interno}

Resolución de tenant entre servicios. **No es una superficie pública**, y no debe ser usada por integraciones de clientes.

Acepta dos modos de autenticación: token con `internal.tenant.read`, o una clave compartida en el header, que la propia documentación del código marca como obsoleta. Si llegan los dos, el token prevalece. La respuesta trae la ruta de la credencial y el identificador del proveedor, es decir, datos sensibles del tenant.

#### internal (3) {#internal-3}

| Endpoint | Requiere |
|---|---|
| `GET /api/internal/tenants/by-iris-customer/{iris_customer_id}` | `internal.tenant.read` o clave interna |
| `GET /api/internal/tenants/by-sophos-tenant/{external_id}` | `internal.tenant.read` o clave interna |
| `GET /api/internal/tenants/{organization_id}` | `internal.tenant.read` o clave interna |

## La lista siempre actualizada {#a-lista-sempre-atual}

Esta página se escribe a mano y puede quedar rezagada respecto al código. La fuente que nunca se rezaga es el esquema publicado por la propia instancia. Consulta [Esquema OpenAPI](openapi.md) para revisarlo y generar un cliente.
