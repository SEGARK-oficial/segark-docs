---
sidebar_position: 2
title: Programación de recolecciones
description: Cómo CentralOps programa la recolección automática de cada integración, cómo seguir el estado y cómo pausar o reanudar una integración en mantenimiento.
---

# Programación de recolecciones

CentralOps recolecta eventos de tus proveedores de seguridad automáticamente, a intervalos regulares. No necesitas presionar ningún botón para que una integración activa siga trayendo datos: la plataforma busca nuevos eventos por sí sola, de forma continua y en segundo plano.

Esta página explica qué es esta programación, cómo seguir el estado de la recolección y cómo pausar o reanudar la recolección de una integración cuando lo necesites.

## Cuándo usarla {#quando-usar}

- **Ventana de mantenimiento en el proveedor.** El portal del proveedor (por ejemplo Sophos o Microsoft Defender) va a entrar en mantenimiento y quieres evitar errores de recolección en el período. Pausa la integración y reanúdala cuando termine el mantenimiento.
- **Investigar ruido o costo.** Una integración empezó a generar un volumen inesperado de eventos y quieres interrumpir la entrada de datos mientras analizas la causa, sin eliminar la integración.
- **Verificar una integración recién creada.** Acabas de conectar un proveedor y quieres confirmar que ocurrió la primera recolección y que los eventos están llegando antes de seguir con la configuración de enrutamiento y mapeos.

## Cómo funciona la recolección automática {#como-a-coleta-automática-funciona}

Apenas creas y activas una integración, CentralOps empieza a buscar nuevos eventos de ella en ciclos regulares. Cada proveedor tiene un ritmo de recolección propio, definido por la plataforma para equilibrar la actualidad de los datos y la estabilidad. En general:

- Los proveedores de alta prioridad (como alertas de Sophos e incidentes de Defender) se consultan con más frecuencia, en el rango de pocos minutos.
- Las fuentes más pesadas o de menor urgencia se consultan a intervalos mayores.

La frecuencia de recolección de cada proveedor la define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarla, habla con el administrador de la plataforma.

En cada recolección, la plataforma guarda el punto donde se detuvo, para que el siguiente ciclo continúe desde donde terminó el anterior y no traiga eventos repetidos.

## Seguir el estado de la recolección {#acompanhar-o-status-da-coleta}

Para ver si una integración está recolectando con normalidad:

1. Abre el menú **Recolecta -> Integraciones**.
2. Ubica la integración en la lista y observa el indicador de estado y la hora de la última recolección.

Qué indican las señales:

| Señal en pantalla | Qué significa | Qué hacer |
|---|---|---|
| Recolección reciente, sin errores | La integración está saludable y trae eventos en el intervalo esperado. | Nada. |
| "Esperando primera recolección" | La integración se creó hace poco y aún no completó el primer ciclo. | Espera unos minutos y actualiza la pantalla. |
| Sin recolección reciente / recolección atrasada | Los ciclos dejaron de correr al ritmo esperado. | Consulta la sección de problemas más abajo. |
| Error de autenticación o de conexión | Las credenciales del proveedor expiraron o la conexión falló. | Revisa las credenciales de la integración en la propia pantalla de **Integraciones**. |

Para una visión más completa de la salud del procesamiento (no solo de la recolección), usa el menú **Visión general -> Salud del pipeline**.

## Pausar la recolección de una integración {#pausar-a-coleta-de-uma-integração}

Pausar interrumpe los ciclos de recolección de esa integración sin eliminarla. La configuración y las credenciales se conservan.

1. Abre el menú **Recolecta -> Integraciones**.
2. Haz clic en la integración que deseas pausar.
3. Usa la acción de **pausar** la recolección en la pantalla de la integración.

Mientras esté pausada, la integración deja de buscar nuevos eventos. Los eventos ya recolectados siguen disponibles con normalidad.

## Reanudar la recolección {#retomar-a-coleta}

1. Abre el menú **Recolecta -> Integraciones**.
2. Haz clic en la integración pausada.
3. Usa la acción de **reanudar** la recolección.

La recolección vuelve a ocurrir en los intervalos normales en pocos instantes. El primer ciclo tras reanudar busca los eventos acumulados desde la pausa, sin traer duplicados.

## Queries programadas {#queries-agendadas}

Además de la recolección automática de los proveedores, los administradores pueden programar **queries que corren en horarios definidos** — por ejemplo, una búsqueda de "inicios de sesión de alto riesgo" ejecutada cada dos horas. Las queries programadas son **vendor-neutrales**: corren mediante el dialecto nativo de cada integración (OpenSearch DSL para Wazuh, FQL para CrowdStrike, KQL para Defender, etc.), sin atarse a un proveedor específico.

Cuando una query programada encuentra resultados, genera una **Detección de 1.ª clase** — un alerta consultable, con estado de triaje (abierto, reconocido o cerrado), severidad configurable y deduplicación automática de ruido. Además, puedes activar notificaciones por correo para resultados inmediatos.

Para crear o gestionar estas ejecuciones programadas, usa el menú **Detecta → Programaciones** (disponible solo para administradores). Los alertas producidos por queries programadas siguen las reglas de enrutamiento configuradas — consulta la página de Enrutamiento para entender cómo dirigirlos a los destinos correctos. Para revisar las Detecciones generadas, accede al menú **Detecta → Detecciones**.

### Qué llega a los destinos {#o-que-chega-aos-destinos}

Cada ejecución con resultados emite, por la misma vía de enrutamiento de los eventos recolectados, hasta tres tipos de evento OCSF 1.8, todos con la **misma severidad** configurada en la query:

| Evento | Clase OCSF | Qué lleva |
|--------|-------------|---------------|
| Ejecución del job | Scheduled Job Activity (1006) | Que la query corrió, cuántas filas llegaron, la ventana consultada y la traza hasta el resultado (`query_id`, `search_result_id`). Las filas van en `raw`, recortadas por bytes. |
| Hallazgo-resumen | Detection Finding (2004) | La tabla completa mapeada a OCSF dentro de `normalized.evidences[]`, con `count` = número de filas y la suma de los eventos de telemetría en `unmapped.events_total`. |
| Hallazgo por fila | Detection Finding (2004) | Un evento por fila, con `device`, `actor` y `process` en el nivel de la clase. Es la forma en que un SIEM que aplana JSON (como Wazuh) puede indexar campo por campo. |

La **forma del hallazgo** se elige por query (`finding_shape`): `both` (predeterminado) emite el resumen y un evento por fila; `per_row` solo los eventos por fila; `summary` solo el resumen. Por encima de `QUERY_FINDING_MAX_ROWS_PER_RUN` filas (200 por defecto) el excedente se declara en los eventos (`rows_over_cap`), nunca se descarta en silencio.

En las formas `both` y `per_row`, la **Detección es por fila**: la clave de deduplicación incluye la identidad de la fila (host, usuario, proceso, hash), así que la misma entidad encontrada en la ejecución siguiente incrementa la Detección existente y sale como *Update*, mientras que una entidad nueva nace como *Create*. La ventana de supresión cubre al menos dos cadencias de la programación.

El texto SQL de la query no sale en los eventos por defecto; `QUERY_EVENT_INCLUDE_STATEMENT=true` lo incluye en el evento de ejecución.

### Seguir la salud de una programación {#acompanhar-a-saúde-de-um-agendamento}

Cada query programada tiene un indicador de **salud** que muestra si está funcionando:

| Estado | Qué significa |
|--------|-----------------|
| **Healthy** | La query corrió con éxito en el último ciclo. |
| **Degraded** | La query falló una o pocas veces, pero sigue programada (ej.: rate limit temporal). |
| **Failing** | La query falla consecutivamente (ej.: credenciales vencidas, query inválida). |

Si una query programada queda en **Failing**, revisa las credenciales de la integración o la sintaxis de la búsqueda. Un alerta con fallas consecutivas no genera Detecciones — está silenciosa y requiere atención.

### Aislamiento de organización {#isolamento-de-organização}

Cuando una query programada encuentra resultados y tiene activada la flag **notificar por correo** (campo `notify_on_results`), CentralOps envía la notificación solo a los **correos registrados en la organización de la query**. Una query del tenant A no notifica correos de la organización B — esto garantiza que un resultado no se filtre entre tenants en entornos multi-tenant.

## Resolución de problemas {#resolução-de-problemas}

### Una integración aparece como "Sin recolección reciente" {#uma-integração-aparece-como-sem-coleta-recente}

1. Abre **Recolecta -> Integraciones** y confirma que la integración no esté **pausada**. Si lo está, reanuda la recolección.
2. Verifica si hay un aviso de error de autenticación o conexión en la integración. Si lo hay, revisa las credenciales del proveedor.
3. Abre **Visión general -> Salud del pipeline** para comprobar si el retraso afecta solo a esa integración o al procesamiento en general.
4. Si la integración sigue sin recolectar aun estando activa y con credenciales válidas, recurre al administrador de la plataforma o al soporte.

### La primera recolección no ocurre tras crear la integración {#a-primeira-coleta-não-acontece-após-criar-a-integração}

La primera recolección puede tardar unos minutos. Actualiza la pantalla de **Integraciones** y confirma el estado. Si pasa bastante tiempo aún en "Esperando primera recolección", revisa las credenciales de la integración y, si persiste, recurre al administrador de la plataforma.

### Los eventos llegan muy atrasados {#eventos-chegam-muito-atrasados}

Cuando llegan muchos eventos de una sola vez, puede haber un pequeño retraso de procesamiento. Sigue la situación en **Visión general -> Salud del pipeline**; el retraso suele normalizarse solo. Si persiste, habla con el administrador de la plataforma.

## Buenas prácticas {#boas-práticas}

- Para interrumpir temporalmente una fuente, **pausa la integración** en lugar de eliminarla — así conservas la configuración y reanudas con un clic.
- Antes de pausar, confirma con tu equipo que la fuente puede quedar sin recolectar en el período, para no crear lagunas en investigaciones.
- Usa **Visión general -> Salud del pipeline** como panel diario para identificar temprano cualquier integración que deje de recolectar.

## Próximos pasos {#próximos-passos}

- **Gestionar integraciones y credenciales:** menú **Recolecta -> Integraciones**.
- **Programar queries recurrentes (admin):** menú **Detecta -> Programaciones**.
- **Seguir la salud del procesamiento:** menú **Visión general -> Salud del pipeline**.
- **Dirigir eventos a los destinos correctos (admin):** consulta la página de Enrutamiento.
