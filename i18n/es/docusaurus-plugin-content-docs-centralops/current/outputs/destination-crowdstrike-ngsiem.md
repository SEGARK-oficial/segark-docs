---
sidebar_position: 12
title: "Destino: CrowdStrike Falcon Next-Gen SIEM"
description: Envía eventos normalizados a CrowdStrike Falcon Next-Gen SIEM mediante el conector HEC, en NDJSON y por lotes, con URL y token en la pantalla de Destinos.
---

# Destino: CrowdStrike Falcon Next-Gen SIEM

El destino **CrowdStrike Falcon Next-Gen SIEM** entrega los eventos ya normalizados por CentralOps directamente a tu Falcon Next-Gen SIEM, usando el conector HEC (HTTP Event Collector). Creas y gestionas todo desde la interfaz, en la pantalla de Destinos.

Esta pantalla solo aparece para los administradores de la plataforma.

:::note[No lo confundas con la integración CrowdStrike]
CrowdStrike tiene dos roles en CentralOps:
- **Integración (fuente):** recolecta detecciones de Falcon hacia CentralOps. Consulta [CrowdStrike Falcon](../integrations/crowdstrike.md).
- **Destino:** envía eventos normalizados de CentralOps a Falcon Next-Gen SIEM. Este documento.
:::

## Cuándo usarlo {#quando-usar}

- **Centralizar eventos en Falcon Next-Gen SIEM.** Recolectas de Sophos, Wazuh y otras fuentes y quieres que todos los eventos lleguen normalizados a Falcon para análisis y correlación en un solo lugar.
- **Alimentar la detección nativa de Falcon.** Los eventos salen de CentralOps ya normalizados y enriquecidos, listos para las reglas de detección y correlación de Falcon.
- **Mantener un feed continuo de datos de terceros.** Tienes múltiples fuentes de seguridad y quieres que Falcon las centralice junto con tus datos de endpoint.

## Lo que necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Para crear el destino, ten a mano:

- **URL del conector HEC en Falcon** — la URL que obtienes en **Next-Gen SIEM → Data connectors → HEC**. Ejemplo: `https://api.crowdstrike.com/data-collection/v1/...`.
- **Token de ingesta HEC** — la credencial generada en el mismo lugar en Falcon. CentralOps guarda este token cifrado; nunca aparece en pantalla después de guardarlo.

> La URL y el token HEC los genera en Falcon el equipo que administra ese entorno. En CentralOps solo informas esos valores al crear el destino.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **CrowdStrike Falcon Next-Gen SIEM**.
4. Completa los campos a continuación.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificar este destino (ej.: "Falcon Next-Gen SIEM - Acme"). |
| **Endpoint** | La URL completa del conector HEC, tal como se muestra en Falcon (ej.: `https://api.crowdstrike.com/data-collection/v1/...`). |
| **Credencial — ingest_token** | El token de ingesta copiado de Falcon. Queda cifrado después de guardar. |
| **Sourcetype** | El tipo con el que se marcarán los eventos en Falcon (predeterminado: `centralops`). |
| **Source** | Identifica el origen de los datos (opcional). |
| **Headers adicionales** | Cualquier header HTTP extra necesario (opcional). |
| **Verificar TLS** | Mantenlo activado para garantizar una conexión segura (predeterminado: activado). |

### Sobre la verificación TLS y los certificados propios {#sobre-a-verificação-tls-e-certificados-próprios}

Mantén **Verificar TLS** activado siempre que sea posible: garantiza que CentralOps está realmente hablando con tu Falcon.

Si tu entorno usa un certificado propio (autofirmado o de una autoridad interna), la confianza en ese certificado la define el equipo de infraestructura al momento del deploy. Si la conexión segura falla por causa del certificado, habla con el administrador de la plataforma.

### Probar y guardar {#testar-e-salvar}

Antes de guardar, usa el botón **Probar conexión**. CentralOps verifica, de una sola vez:

- si logra alcanzar el endpoint del HEC en Falcon;
- si Falcon acepta el token;
- si se acepta el formato de los eventos.

Si la prueba pasa, guarda. El destino queda **activo** (badge verde) y empieza a recibir los eventos enrutados hacia él.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada del funcionamiento interno: ya viene ajustado para una entrega eficiente. Solo conviene entender el comportamiento:

- **Formato NDJSON en el HEC.** Los eventos se envían como JSON Lines (un JSON por línea), encapsulados en el formato HEC que espera Falcon.
- **Envío por lotes.** Los eventos se agrupan y se envían en bloques, lo cual es más eficiente.
- **Reintento automático.** Si Falcon rechaza o queda no disponible por un instante, CentralOps intenta reenviar por sí solo.
- **Aislamiento por elemento.** Si un evento falla individualmente, se aísla; los demás siguen entregándose.
- **Entrega al menos una vez.** Ante una caída en el momento equivocado, un evento puede llegar duplicado. Cada evento lleva un identificador único.

Los parámetros finos de este comportamiento los define el equipo de infraestructura. Si necesitas ajustarlos, habla con el administrador de la plataforma.

## Dar seguimiento a la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta → Destinos** y selecciona el destino CrowdStrike Falcon Next-Gen SIEM.

El badge de salud muestra la situación actual:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad, sin elementos en la cola de reenvío. |
| Amarillo | Los eventos llegan, pero hay elementos detenidos en la cola de reenvío. |
| Rojo | Envío en pausa o Falcon no disponible. |
| Gris | Destino desactivado. |

En la vista del destino das seguimiento a las métricas en tiempo real:

- **Eventos por segundo** — ritmo de entrega en la última hora.
- **Volumen** — cuántos datos están saliendo en la última hora.
- **Latencia promedio** — cuánto tarda Falcon en responder.
- **Elementos en la cola de reenvío (24 h)** — cuántos eventos fueron rechazados en el último día.

Para ver los eventos que no pudieron entregarse, abre la **cola de reenvío** en la vista del destino. Cada elemento muestra el identificador del evento, el motivo del rechazo, la hora y el contenido exacto, útil para entender y corregir la causa.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **No conecta con Falcon** | ¿El endpoint está completo y es correcto, tal como se copió de Falcon? ¿Falcon está en línea? Si hay un firewall entre las redes, el equipo de infraestructura debe habilitar el acceso. |
| **Token rechazado (error 401 o 403)** | ¿Se pegó el token completo? Puede haber sido revocado o haber expirado en Falcon. Pide al equipo de Falcon que lo confirme o genere uno nuevo, y actualiza el destino. |
| **Endpoint inválido** | Verifica que copiaste la URL completa del conector HEC (**Next-Gen SIEM → Data connectors → HEC**), y no otra URL distinta de Falcon. |
| **Eventos rechazados por formato inválido** | Abre la cola de reenvío y revisa el contenido rechazado. Puede ser un evento mayor que el límite aceptado o un campo incompatible. Ajusta en la plataforma y los siguientes envíos volverán a pasar. |
| **Falla de certificado seguro (TLS)** | Ocurre cuando Falcon usa un certificado propio que la plataforma aún no reconoce. Esa confianza se configura en el deploy: habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta → Destinos**, selecciona Falcon Next-Gen SIEM y revisa las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
