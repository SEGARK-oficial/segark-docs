---
sidebar_position: 13
title: "Destino: CrowdStrike Falcon LogScale"
description: Envía eventos normalizados a CrowdStrike Falcon LogScale con URL HEC y token de ingestión, configurando todo en la pantalla de Destinos de CentralOps.
---

# Destino: CrowdStrike Falcon LogScale

El destino **CrowdStrike Falcon LogScale** entrega los eventos ya normalizados por CentralOps directamente a tu LogScale (antes Humio), usando una ingesta de datos de alto rendimiento. Creas y administras todo desde la interfaz, en la pantalla de Destinos.

Esta pantalla solo aparece para los administradores de la plataforma.

## Cuándo usarlo {#quando-usar}

- **Indexar eventos en LogScale para búsquedas en tiempo real.** Recolecta de múltiples integraciones (Falcon, Sophos, Wazuh) y agrega todo en LogScale para buscar, filtrar y armar dashboards en un solo lugar.
- **Correlacionar amenazas de CrowdStrike con otros datos.** Los eventos salen de CentralOps ya normalizados y enriquecidos, listos para que LogScale los correlacione con tus alertas y análisis de comportamiento.
- **Mantener un repositorio escalable de logs de seguridad.** LogScale fue diseñado para alta escala. Redirigues tus eventos normalizados y dejas la retención y la búsqueda bajo control de LogScale.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Para crear el destino, ten a mano:

- **URL de ingestión de LogScale** — el endpoint HEC de tu entorno LogScale. La encuentras en la consola de LogScale (por ejemplo, `https://cloud.us.humio.com/api/v1/ingest/hec` para cloud US). Quien administra LogScale proporciona esa dirección.
- **Token de ingestión** — una credencial generada en LogScale. CentralOps guarda ese token cifrado; nunca aparece en pantalla después de guardarlo.
- **Tipo de origen (sourcetype)** — opcional. Ayuda a LogScale a categorizar tus eventos.
- **Fuente (source)** — opcional. Asigna el origen de los datos (host o integración).

> El token y la URL de ingestión los genera en LogScale el equipo que administra ese entorno. En CentralOps solo informas esos valores al crear el destino.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Recolecta -> Integraciones** para confirmar que tus fuentes ya están recolectando; luego ve a **Enruta -> Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **CrowdStrike Falcon LogScale**.
4. Completa los campos siguientes.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificar este destino (p. ej.: "LogScale Producción"). |
| **Endpoint** | La URL de ingestión HEC completa (p. ej.: `https://cloud.us.humio.com/api/v1/ingest/hec`). |
| **Credencial — ingest_token** | El token de ingestión copiado de LogScale. Queda cifrado después de guardar. |
| **Sourcetype** | El tipo de origen con el que se marcarán los eventos en LogScale (opcional). |
| **Source** | Identifica el origen de los datos en LogScale (opcional). |
| **Headers adicionales** | Encabezados HTTP personalizados, si es necesario (opcional). |
| **Verificar TLS** | Mantenlo activado para garantizar una conexión segura. |

### Sobre la verificación TLS y los certificados propios {#sobre-a-verificação-tls-e-certificados-próprios}

Mantén **Verificar TLS** activado siempre que sea posible — garantiza que CentralOps realmente está hablando con tu LogScale.

Si LogScale usa un certificado propio (autofirmado o de una autoridad interna), la confianza en ese certificado la define el equipo de infraestructura en el momento del despliegue. Si la conexión segura falla por el certificado, habla con el administrador de la plataforma para que registre el certificado correcto. No necesitas manejar archivos de certificado desde la interfaz.

### Probar y guardar {#testar-e-salvar}

Antes de guardar, usa el botón **Probar conexión**. CentralOps verifica, de una sola vez:

- si puede alcanzar el endpoint de ingestión;
- si LogScale acepta el token;
- si el formato de los eventos es aceptado.

Si la prueba pasa, guarda. El destino queda **activo** (badge verde) y empieza a recibir los eventos enrutados hacia él.

> La prueba de conexión sustituye cualquier verificación manual: no hace falta comprobar la conectividad fuera de la plataforma.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada del funcionamiento interno — ya viene ajustado para una entrega eficiente a LogScale. Vale la pena entender el comportamiento:

- **Envío en lotes.** Los eventos se agrupan y se envían en bloques, lo que es más eficiente que enviarlos uno por uno.
- **Reintento automático.** Si LogScale rechaza o queda no disponible por un instante, CentralOps intenta reenviar por sí solo, esperando un poco más entre cada intento.
- **Protección contra destino inestable.** Si LogScale empieza a fallar de forma persistente, CentralOps pausa el envío por un breve período y vuelve a intentar automáticamente, evitando inundar un destino con problemas.
- **Entrega al menos una vez.** En una caída en el momento equivocado, un evento puede llegar duplicado a LogScale. Cada evento lleva un identificador único, así que puedes eliminar duplicados en el propio LogScale con una búsqueda por ese identificador.

Los parámetros finos de este comportamiento (tamaño del lote, número de intentos, límites de la protección contra destino inestable) los define el equipo de infraestructura en el momento del despliegue. Si necesitas ajustarlos, habla con el administrador de la plataforma.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta -> Destinos** y selecciona el destino LogScale.

El badge de salud muestra la situación actual:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad, sin elementos en la cola de reenvío. |
| Amarillo | Eventos llegando, pero hay elementos detenidos en la cola de reenvío. |
| Rojo | Envío pausado por la protección contra destino inestable o LogScale no disponible. |
| Gris | Destino desactivado. |

En la vista del destino sigues las métricas en tiempo real:

- **Eventos por segundo** — ritmo de entrega en la última hora.
- **Volumen** — cuántos datos están saliendo en la última hora.
- **Latencia promedio** — cuánto tarda LogScale en responder.
- **Elementos en la cola de reenvío (24 h)** — cuántos eventos fueron rechazados en el último día.

Para ver los eventos que no pudieron entregarse, abre la **cola de reenvío** en la vista del destino. Cada elemento muestra el identificador del evento, el motivo del rechazo informado por LogScale, la hora y el contenido exacto que fue rechazado — útil para entender y corregir la causa.

Para una visión más amplia de cómo recorren los datos la plataforma hasta los destinos, usa **Enruta -> Flujo de datos** y **Visión general -> Salud del pipeline**.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **No conecta con LogScale** | ¿La URL está completa, con `https://` y la ruta correcta? ¿LogScale está en línea? Si hay un firewall entre las redes, el equipo de infraestructura debe liberar el acceso. |
| **Token rechazado (error de autenticación — 401 o 403)** | ¿El token se pegó completo? Puede haber sido revocado o haber expirado en LogScale. Pide al equipo de LogScale que lo confirme o genere uno nuevo, y actualiza el destino. |
| **Eventos rechazados por formato inválido** | Abre la cola de reenvío y revisa el contenido rechazado. En general es un evento mayor que el límite aceptado o un campo inusual. Ajusta en LogScale y los siguientes envíos vuelven a pasar. |
| **Envío pausado / "demasiadas solicitudes"** | LogScale puede estar sobrecargado o haber alcanzado la cuota de ingestión. La protección contra destino inestable vuelve a intentar sola tras un breve intervalo; si persiste, contacta al equipo de LogScale para revisar la capacidad o la cuota. |
| **Falla de certificado seguro (TLS)** | Ocurre cuando LogScale usa un certificado propio que la plataforma aún no reconoce. Esa confianza se configura en el despliegue — habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta -> Destinos**, selecciona LogScale y revisa las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
