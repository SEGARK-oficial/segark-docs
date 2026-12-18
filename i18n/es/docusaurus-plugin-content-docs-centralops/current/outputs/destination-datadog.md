---
sidebar_position: 18
title: "Destino: Datadog Logs"
description: Envía eventos normalizados a Datadog Logs con API key y el sitio de tu región, para correlacionar alertas de seguridad con métricas y logs de operación.
---

# Destino: Datadog Logs

El destino **Datadog Logs** entrega tus eventos normalizados a Datadog Logs, la plataforma de observabilidad de Datadog. Úsalo cuando tu equipo de operaciones y seguridad necesita correlacionar eventos de seguridad con métricas y logs operativos, manteniendo todo en un único panel.

Esta pantalla solo aparece para los administradores de la plataforma.

## Cuándo usarlo {#quando-usar}

- **Ampliar la observabilidad más allá del SOC.** Recolectas alertas de seguridad (Wazuh, Sophos) y quieres que el equipo de operaciones y SRE las vea en el contexto más amplio de la salud de la aplicación en Datadog.
- **Correlación entre seguridad e infraestructura.** ¿Un pico de alertas coincide con una degradación de rendimiento? Datadog ayuda a conectar esos puntos.
- **Cumplimiento con un historial único.** Mantener todos los eventos centralizados en un repositorio de observabilidad que ya atiende auditorías.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

- **API key de Datadog** — generada en la consola de Datadog. CentralOps la guarda cifrada; nunca aparece en pantalla después de guardarla.
- **Sitio de Datadog** (predeterminado: `datadoghq.com`):
  - `datadoghq.com` — EE. UU. (predeterminado).
  - `datadoghq.eu` — Europa.
  - `us3.datadoghq.com` — EE. UU. (zona 3).
  - Consulta la [documentación de Datadog](https://docs.datadoghq.com/getting_started/site/) para tu región.
- **Service y ddsource** (opcional): campos de metadatos para organizar los logs en Datadog.

> La API key la genera quien administra la instancia de Datadog. En CentralOps solo informas el valor al crear el destino.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **Datadog Logs**.
4. Completa los campos siguientes.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificar este destino (p. ej.: "Datadog Prod"). |
| **Sitio** | El sitio de Datadog de tu región (predeterminado: `datadoghq.com`). |
| **Service** | Nombre del servicio (predeterminado: `centralops`). Aparece como campo `service` en los logs. |
| **DdSource** | Identificador del origen de los logs (predeterminado: `centralops`). Ayuda a Datadog a detectar el parser. |
| **Tags** | Tags de Datadog en formato `clave:valor,clave2:valor2` (p. ej.: `env:prod,team:soc`). Opcional. |
| **API Key** | La clave API copiada de Datadog. Queda cifrada después de guardar. |

### Probar y guardar {#testar-e-salvar}

Antes de guardar, usa el botón **Probar conexión**. CentralOps verifica:

- si puede alcanzar el Datadog Logs Intake;
- si la API key es válida;
- si la configuración es aceptada.

Si la prueba pasa, guarda. El destino queda **activo** (badge verde).

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

- **Envío en lotes.** Los eventos se agrupan para mayor eficiencia.
- **Formato OCSF anidado.** El evento normalizado llega en un campo `ocsf` dentro de la entrada de log de Datadog. El `service` y el `ddsource` ayudan a Datadog a procesar y enrutar.
- **Reintento automático.** Las fallas transitorias (timeouts, 5xx, 429) disparan un reenvío automático.
- **Entrega al menos una vez.** En caso de caída, un evento puede llegar duplicado a Datadog. Usa el ID único en `_centralops.event_id` para deduplicar.
- **Protección contra destino inestable.** Si Datadog falla de forma persistente, CentralOps pausa el envío y lo reanuda automáticamente.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta → Destinos** y selecciona tu destino Datadog.

El badge de salud muestra:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad. |
| Amarillo | Eventos llegando, pero hay elementos en la cola de reenvío. |
| Rojo | Envío pausado o Datadog no disponible. |
| Gris | Destino desactivado. |

En la vista del destino puedes seguir:

- **Eventos por segundo** — tasa de entrega en la última hora.
- **Latencia promedio** — tiempo de respuesta de Datadog.
- **Elementos en la cola de reenvío (24 h)** — eventos rechazados.

Para ver lo que no se entregó, abre la **cola de reenvío**. Cada elemento muestra el motivo exacto y el contenido del evento, útil para depurar.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"API key ausente" / destino inactivo** | La API key no se resolvió. Confirma que la credencial se guardó en la bóveda. Usa el botón para probar la conexión. |
| **"401 Unauthorized" / clave rechazada** | La API key es incorrecta, expiró o fue revocada. Genera una nueva clave en Datadog y actualiza el destino. |
| **"Sitio inválido"** | Confirma que el sitio es correcto (p. ej.: `datadoghq.eu` para Europa, no `datadoghq.com`). |
| **Eventos llegan, pero desaparecen de Datadog** | Confirma que el `service` y el `ddsource` no colisionan con otras integraciones. Si hay un parsing incorrecto, revisa los campos en Datadog Logs Intake. |
| **Muchos eventos en la cola de reenvío** | Datadog puede estar sobrecargado o alcanzaste la cuota de ingestión. Verifica la latencia promedio. Si persiste, contacta al soporte de Datadog para revisar la capacidad. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta → Destinos**, selecciona Datadog y revisa las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
