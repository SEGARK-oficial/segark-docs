---
sidebar_position: 8
title: Recetas
description: "Recetas con curl para la API de CentralOps: monitoreo externo de solo lectura, destrabar un colector detenido, triaje de cuarentena, recolección histórica e inventario."
---

# Recetas

Cada receta trae el rol y los scopes mínimos, los endpoints y qué observar en la respuesta. Los ejemplos asumen dos variables:

```bash
export CENTRALOPS_URL="https://centralops.example.com"
export TOKEN="copsk_..."
```

## Monitoreo externo, solo lectura {#monitoramento-externo-somente-leitura}

El caso de Zabbix, de Grafana o del script de guardia: preguntar cada cierto tiempo si el pipeline está en pie, sin poder tocar nada.

**Token:** rol `viewer`, con scopes `integration.read`, `destination.read` y `route.read`.

Ese es el conjunto mínimo que ve la recolección y la entrega. No lee credenciales ni administra cuentas.

:::caution[Ese token aún puede disparar una recolección]
Disparar un ciclo de recolección (`POST /api/collectors/state/{id}/{stream}/trigger`) exige solo un token válido, sin un permiso específico. Ningún recorte por scope cierra esa puerta, porque no hay un permiso que recortar.

En la práctica el riesgo es bajo, ya que disparar una recolección no destruye nada, pero consume cuota del proveedor. Conviene saber que "solo lectura" aquí significa "no modifica la configuración", no "no causa ningún efecto".
:::

```bash
curl -X POST "$CENTRALOPS_URL/api/v1/tokens" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "zabbix-producao",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["integration.read", "destination.read", "route.read"]
  }'
```

### Las tres preguntas que vale la pena hacer {#as-três-perguntas-que-valem-a-pena}

**1. ¿Están entrando los datos?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/state"
```

Devuelve una fila por integración y flujo. Los campos que importan:

| Campo | Para qué sirve |
|-------|----------------|
| `watermark_at` | Hasta qué momento el colector **ya procesó** de verdad |
| `last_success_at` | Cuándo el colector se ejecutó sin error por última vez |
| `consecutive_failures` | Cuántos intentos seguidos fallaron |
| `last_run_capped` | El ciclo llegó al tope y se detuvo a mitad del backlog |
| `last_error` | El mensaje del último error |

:::danger[Monitorea `watermark_at`, no `last_success_at`]
Esta es la diferencia que ya costó 15 horas de retraso pasando por saludable en producción.

`last_success_at` responde "¿el colector se ejecutó?". Se actualiza en cada ciclo exitoso, **incluso cuando el ciclo procesó eventos de ayer**. Un colector con un backlog enorme se ejecuta, tiene éxito, actualiza ese campo, y sigue medio día atrasado. Una alerta basada en él se mantiene verde todo el tiempo.

`watermark_at` responde "¿hasta cuándo llegó?". Es la antigüedad del dato más reciente que efectivamente pasó. Si está tres horas atrás, tú estás tres horas atrás, sin importar cuántos ciclos hayan tenido éxito.

Alerta por la antigüedad de `watermark_at`. Usa `last_run_capped` como señal de apoyo: verdadero significa que el ciclo se detuvo en el tope y aún hay backlog, es decir, la distancia no se cerrará sola al ritmo actual.

Un detalle antes de salir a alertar: `watermark_at` es **legítimamente nulo** para colectores cuyo cursor no es una fecha. No todo proveedor pagina por tiempo, y en esos el campo nunca se completa. Tratar el nulo como "infinitamente atrasado" genera una falsa alarma permanente. O excluyes esos flujos de la regla, o tratas el nulo como "no aplicable" y recurres a `consecutive_failures` en ellos.
:::

```bash
# Idade do watermark, em minutos, por integração e fluxo
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/state" \
| jq -r --arg agora "$(date -u +%FT%TZ)" '
  .[] | [ .integration_name,
          .stream,
          ((($agora | fromdateiso8601) - ((.watermark_at // "1970-01-01T00:00:00") + "Z" | fromdateiso8601)) / 60 | floor),
          .consecutive_failures,
          .last_run_capped ] | @tsv'
```

La salida queda así, con la antigüedad en minutos en la tercera columna:

```
edr-corp        detections   180   0   false
fw-perimetro    events         2   3   true
```

La primera fila es el caso que importa: tres horas de retraso, y **ninguna falla**. Una alerta que solo mirara `consecutive_failures` no vería nada raro ahí.

El `+ "Z"` en medio de la expresión está porque `watermark_at` viene sin zona horaria, y `fromdateiso8601` exige el sufijo. Consulta la nota sobre los dos formatos de fecha en [Convenciones](conventions.md#datas).

**2. ¿La entrega está en pie?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/collectors/destinations/health"
```

Ese es el endpoint **por lotes**: una llamada trae todos los destinos. Prefiérelo siempre a recorrer destino por destino, porque el costo por solicitud no es despreciable (consulta [Convenciones](conventions.md#limite-de-requisições)).

Observa el estado del interruptor de circuito (circuit breaker) y el conteo de la cola de mensajes muertos. Una cola creciendo significa que CentralOps está normalizando bien y que el destino es quien está rechazando.

**3. ¿El pipeline está saludable en conjunto?**

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/integrations/pipeline-health"
```

Agrega recolección, cuarentena y campos nuevos por integración. Recuerda que la respuesta tiene caché de 60 segundos por usuario: el campo `cached_at` indica de cuándo es. Si consultas cada 30 segundos, la mitad de las lecturas vienen repetidas, y un número estático puede ser caché en lugar de estancamiento.

### Ritmo sugerido {#ritmo-sugerido}

Un intervalo de 60 segundos es holgado. Las tres llamadas anteriores suman tres solicitudes por ciclo, contra un tope de **60 por minuto** en ese token. Incluso cada 10 segundos quedas en 18 por minuto, con margen.

## Destrabar un colector detenido {#destravar-um-coletor-parado}

**Token:** rol `operator`, scope `integration.reset`.

Cuando `consecutive_failures` está alto y `last_error` apunta a cursor inválido o posición perdida, poner el cursor en cero hace que el colector recomience.

```bash
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/collectors/state/42/detections/cursor"
```

:::caution[Esto genera duplicidad temporal]
El colector vuelve a partir de la ventana predeterminada del proveedor, típicamente una hora atrás. Los eventos de esa ventana se recolectan de nuevo.

La deduplicación absorbe la mayor parte, pero tiene plazo. Reset es la herramienta correcta para un colector trabado, y no es una herramienta de rutina.
:::

Para forzar un ciclo sin tocar el cursor:

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/collectors/state/42/detections/trigger"
```

Esto dispara una llamada real a la API del proveedor y consume su cuota. La respuesta trae el identificador de la tarea, no el resultado: verifica el efecto leyendo de nuevo el estado de recolección unos segundos después.

## Triaje de cuarentena {#triagem-de-quarentena}

**Token:** rol `operator`, scopes `quarantine.read` y `quarantine.discard`.

La cuarentena es donde quedan los eventos que la normalización rechazó.

```bash
# O que está parado, e por quê
curl -s -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/quarantine?limit=50&offset=0" \
| jq '.total, (.items[] | {id, error_kind, error_detail})'

# Depois de corrigir o mapping, reprocessar em lote
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$CENTRALOPS_URL/api/quarantine/bulk/reprocess" \
  -d '{"ids": ["3f2a1c8e-...", "9b7d4e02-...", "c14f8a55-..."]}'
```

Dos detalles que tumban el primer intento: el campo se llama `ids` (no `event_ids`), y los identificadores son **strings**, porque el id de un evento en cuarentena es un UUID, no un número. Vale igual para el descarte.

:::danger[Descartar borra de verdad]
`bulk/discard` elimina los eventos definitivamente. No existe papelera ni deshacer.

Y los dos verbos comparten el mismo permiso: un token que puede reprocesar también puede borrar. No existe forma de conceder solo el reprocesamiento.
:::

Dos cosas que observar en la respuesta del reprocesamiento:

- Un identificador de otra organización vuelve como "no encontrado" en la lista de errores, no como `403`. Esto es intencional, para no permitir el barrido de identificadores.
- Si el evento vuelve a fallar en la normalización, permanece en la cuarentena con el error actualizado. Reprocesar no garantiza la salida.

El lote acepta hasta 500 identificadores por llamada.

## Recolectar de nuevo un período después de corregir un mapping {#recoletar-um-período-depois-de-corrigir-um-mapping}

**Token:** rol `admin` (la creación de backfill exige `integration.write`).

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$CENTRALOPS_URL/api/integrations/42/backfill" \
  -d '{
    "streams": ["detections"],
    "from_ts": "2026-08-01T00:00:00Z",
    "to_ts": "2026-08-07T00:00:00Z"
  }'

# Acompanhar. O id do trabalho é um UUID em texto, devolvido na criação.
curl -s -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/backfill-jobs/3f2a1c8e-5b40-4c9a-9f11-7d2e6a8b0c34"
```

El campo es `streams`, en plural y como **lista**, incluso para un solo flujo. `stream` en singular devuelve `422`.

Límites que aplica el servidor:

- Ventana máxima de 90 días por trabajo.
- La fecha inicial no puede estar a más de 90 días en el pasado.
- La integración padre de MSSP se rechaza con `422`, porque no tiene flujo propio.

Cancelar no interrumpe al instante. El trabajador termina la página actual y sale limpio en la iteración siguiente:

```bash
curl -X POST -H "Authorization: Bearer $TOKEN" \
  "$CENTRALOPS_URL/api/backfill-jobs/3f2a1c8e-5b40-4c9a-9f11-7d2e6a8b0c34/cancel"
```

:::tip[Si el backfill parece no empezar nunca]
Existe un endpoint de diagnóstico que verifica si la API y los trabajadores están hablando con el mismo intermediario de mensajes:

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/backfill-jobs/diagnostics"
```

Exige permiso de administrador. Es el primer lugar donde mirar cuando una tarea se acepta con `201` y después no pasa nada.
:::

## Inventario para auditoría {#inventário-para-auditoria}

**Token para el inventario:** basta el rol `viewer`.

```bash
# O que está configurado
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/integrations/" \
| jq -r '.[] | [.id, .name, .platform, .is_active] | @tsv'
```

**Para el registro de auditoría, el token debe ser de admin.** No existe recorte por scope que lo resuelva:

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$CENTRALOPS_URL/api/history/audit"
```

:::caution[`GET /api/history/` no es el registro de auditoría de la plataforma]
Son dos cosas diferentes, y la confusión te hace concluir que "no hay registro".

`GET /api/history/` devuelve, para quien **no** es admin, solo las entradas del propio usuario. Un token de auditoría con rol `viewer` recibe una lista casi vacía, y la causa no es el alcance de la organización.

El registro completo está en `GET /api/history/audit` (y `/audit/csv` para exportar), y ambos exigen `user.manage`.

`GET /api/history/` además **no acepta ningún parámetro**: un `?limit=100` se ignora en silencio y la respuesta trae la tabla completa.
:::

## Una guía de verificación para automatizaciones nuevas {#um-roteiro-de-verificação-para-automação-nova}

Antes de poner cualquier automatización en producción:

1. Llama a un endpoint que ella **necesita** y confirma `200`.
2. Llama a un endpoint al que **no debería** acceder y confirma `403`. Si viene `200`, el token es más amplio de lo que piensas.
3. Fuerza un error de autenticación (cambia un carácter del token) y confirma que tu automatización trata el `401` sin entrar en un bucle.
4. Confirma que respeta el `Retry-After` de un `429`.
5. Registra el `X-Correlation-Id` de cada llamada en tu log. Eso convierte "no funcionó anoche" en una búsqueda de un minuto.

El paso 2 es el que más gente se salta, y es el que atrapa un token creado con un alcance amplio por error.
