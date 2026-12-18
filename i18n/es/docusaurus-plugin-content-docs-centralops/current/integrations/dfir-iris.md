---
sidebar_position: 7
title: DFIR-IRIS
description: "Integración opcional para enviar casos de incident response a DFIR-IRIS, con cada organización asociada a su cliente en IRIS"
---

# Integración DFIR-IRIS

DFIR-IRIS es una plataforma de respuesta a incidentes (incident response). CentralOps puede enviar casos a IRIS como un **destino opcional** — nunca es obligatorio para que la recolección y la entrega de eventos funcionen. Si IRIS está caído o ni siquiera llegó a configurarse, el resto de la plataforma sigue operando con normalidad.

La idea central: CentralOps mantiene cada **organización** vinculada al **cliente correspondiente en IRIS** de forma automática. Así, cuando se abre un caso, este cae en el cliente correcto dentro de IRIS, sin que nadie tenga que escribir identificadores a mano.

## Cuándo usarla {#quando-usar}

- **SOC que abre casos formales de IR.** Tu equipo trabaja alertas en CentralOps, pero registra y conduce la investigación formal (línea de tiempo, evidencias, tareas) dentro de DFIR-IRIS. La integración garantiza que cada caso nazca ya vinculado al cliente correcto.
- **MSSP / operación multicliente.** Atiendes varias organizaciones y quieres que los casos de cada una queden aislados en IRIS, sin riesgo de mezclar datos entre clientes.
- **Onboarding de un nuevo cliente.** Al registrar una nueva organización en CentralOps, quieres que ya aparezca como cliente en IRIS, lista para recibir casos, sin registro manual en dos lugares.

## Cómo funciona {#como-funciona}

| Lo que ves | Lo que CentralOps hace por debajo |
|---------------|----------------------------------|
| Registras una **organización** en CentralOps | La organización recibe un identificador propio, que acompaña todos sus eventos |
| Activas la integración con IRIS | CentralOps **asocia cada organización a un cliente en IRIS** — crea el cliente si aún no existe |
| Se abre un caso para una organización | El caso va al cliente correcto en IRIS, usando esa asociación |

Puntos importantes:

- La asociación organización → cliente en IRIS es **automática y auditable**. No necesitas memorizar ni pegar ningún identificador.
- La creación del cliente en IRIS es **best-effort**: si IRIS no está disponible en ese momento, la entrega de los eventos **no** se bloquea. Puedes intentar la asociación de nuevo más tarde.
- IRIS es solo un **destino** más. Puedes usar CentralOps sin él y activarlo cuando quieras.

## Requisito previo: IRIS debe estar conectado {#pré-requisito-o-iris-precisa-estar-conectado}

La conexión técnica con IRIS (dirección del servidor y credencial de acceso) la define el equipo de infraestructura en el momento del despliegue. Esa configuración no está en una pantalla de CentralOps.

:::info[Quién configura qué]
La URL del servidor IRIS y la credencial de acceso **las define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarlas, habla con el administrador de la plataforma.**

La asociación de las organizaciones a los clientes de IRIS (descrita abajo), en cambio, la haces tú, desde la interfaz de CentralOps.
:::

Como buena práctica de seguridad, pide a infraestructura que CentralOps acceda a IRIS mediante una **cuenta de servicio dedicada** con el mínimo privilegio — solo lo necesario para leer y crear clientes, nunca una cuenta de administrador. Esto reduce el impacto si la credencial se ve comprometida.

## Asociar organizaciones a IRIS {#associar-organizações-ao-iris}

Una vez activa la conexión con IRIS, asocias las organizaciones a sus clientes en IRIS.

### Clientes Sophos (Partner) {#clientes-sophos-partner}

Para las organizaciones que llegan mediante la integración Sophos Central Partner, la asociación se **intenta automáticamente** cuando apruebas al cliente (tenant). Si el intento falla (por ejemplo, IRIS momentáneamente caído), la aprobación del cliente **no** se bloquea.

Para reintentar con las organizaciones que ya están aprobadas, usa la opción de **sincronizar/actualizar la integración** en la pantalla de la integración Sophos:

1. Ve a **Recolecta → Integraciones**.
2. Abre la integración Sophos Central correspondiente.
3. Acciona la opción de **actualizar/sincronizar** ahora.

### Organizaciones registradas manualmente {#organizações-cadastradas-manualmente}

Para las organizaciones que registras a mano (Sophos fuera del modelo Partner, Wazuh, o cualquier otro vendor), haz la asociación desde la propia organización:

1. Ve a **Administración → Organizaciones** *(disponible solo para administradores)*.
2. Abre la organización deseada.
3. Acciona la opción de **asociar a IRIS** (sincronizar el cliente en IRIS).

Si la organización ya tiene una asociación y necesitas rehacerla — por ejemplo, cambiaste de servidor IRIS o quieres corregir un vínculo equivocado — usa la opción de **reasociar/forzar** en la misma pantalla.

:::tip[¿Activaste IRIS con la base ya llena?]
Si habilitaste IRIS cuando ya tenías muchas organizaciones registradas, repite el paso de asociación para cada una. Si son muchas, pide al administrador de la plataforma que ejecute la asociación en lote.
:::

## Comprobar que la asociación funcionó {#conferir-se-a-associação-funcionou}

Para confirmar que una organización quedó correctamente vinculada a IRIS:

1. Ve a **Administración → Organizaciones**.
2. Abre la organización.
3. Verifica, en la pantalla de la organización, que aparezca **asociada a IRIS** (con el cliente correspondiente).

Si la asociación no aparece o muestra un error, consulta la sección **Resolución de problemas** más abajo.

## Resolución de problemas {#resolução-de-problemas}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"IRIS no configurado"** al intentar asociar | La conexión con IRIS aún no se configuró en el despliegue. Habla con el administrador de la plataforma. |
| **La asociación falla** aun con IRIS conectado | Puede ser un problema de red entre CentralOps e IRIS, una credencial inválida o permisos insuficientes de la cuenta de servicio. Lo resuelve el equipo de infraestructura — abre un ticket con el administrador de la plataforma. |
| **Sincronizar no asocia mi organización** | Confirma si la organización es Partner o manual. Si es **manual**, usa el paso de asociación en la pantalla de la organización (no la sincronización de la integración Sophos). Si es **Partner**, confirma que el cliente esté **aprobado** — los clientes pendientes o excluidos no se asocian. |
| **Necesito eliminar una asociación con IRIS** | La eliminación de una asociación desde la interfaz aún **no está disponible** (en construcción). Por ahora, habla con el administrador de la plataforma para eliminarla. |

## Integración de borde con Wazuh {#integração-de-borda-com-wazuh}

Si tu entorno Wazuh ya crea casos en IRIS a partir de las alertas, esa rutina sigue funcionando junto a CentralOps. Cada evento que CentralOps enruta a Wazuh lleva el identificador de la organización, y Wazuh usa ese identificador para abrir el caso en el cliente correcto de IRIS.

La configuración de esa rutina de borde está del lado de Wazuh y la mantiene el equipo de infraestructura. **Si tu rutina Wazuh → IRIS ya existe y necesita ajustarse al nuevo modelo, habla con el administrador de la plataforma.**

## Próximos pasos {#próximos-passos}

- **Organizaciones y multicliente** → [Organizaciones](../administration/organizations.md)
- **Otros destinos de entrega** → [Enrutamiento y destinos](../outputs/routing.md)
- **Administrar clientes del Partner** → [Sophos Central](./sophos.md)
- **Visión general de las integraciones** → [Integraciones](../integrations/overview.md)
