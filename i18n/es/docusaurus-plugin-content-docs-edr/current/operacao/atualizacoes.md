---
title: Actualizaciones
sidebar_position: 7
description: Cómo el agente y el contenido de detección de SEGARK EDR se actualizan por anillos, con puerta de calidad, kill-switch y solicitud de reversión.
---

# Actualizaciones

Hay dos cosas que se actualizan en los endpoints, de maneras distintas:

| Qué | Cómo |
|---|---|
| **Contenido de detección** (reglas, firmas, modelos) | Automático, anillo por anillo, con puerta de calidad, kill-switch y solicitud de reversión. Está firmado y el agente lo verifica. |
| **Versión del agente** | Automática por defecto, controlable mediante **anillos de actualización**. |

La plataforma en sí (consola, API, gateway) no se actualiza sola: consulta [Actualizar la plataforma](operacao/atualizar-plataforma.md).

La plataforma descarga las versiones nuevas del agente y del contenido desde el servidor de distribución de SEGARK con tu licencia, sin configuración. Si la licencia vence, los agentes siguen protegiendo con lo que ya tienen, pero dejan de recibir versiones nuevas.

## Anillos de actualización del agente {#anéis-de-atualização-do-agente}

Usa anillos para que una versión nueva llegue primero a pocos servidores:

1. Un anillo **piloto** con servidores de homologación recibe la versión primero.
2. Después de un período sin problemas, lo recibe el anillo siguiente.
3. Los servidores críticos quedan en el último anillo.

Los anillos están en **Plataforma › Versões do agente** (Versiones del agente), tarjeta **Anéis de atualização** (Anillos de actualización). Para poner un grupo de dispositivos en un anillo, usa la tarjeta **Anéis de atualização por grupo** (Anillos de actualización por grupo), en **Implantação** (Implantación) (con **Linux** seleccionado), dentro de **Versões, links e opções avançadas de implantação** (Versiones, enlaces y opciones avanzadas de implantación): las instalaciones nuevas del grupo ya nacen en el anillo. El anillo de cada host aparece en el dispositivo, pestaña **Diagnóstico**, y se puede cambiar ahí; el anillo del propio host prevalece sobre el del grupo.

Para forzar que un host se actualice ahora, usa **Atualizar agora** (Actualizar ahora) en el dispositivo o en lote.

![Anillos de actualización con la versión del agente de cada anillo](/img/edr/atualizacoes/aneis.png)

## Contenido de detección {#conteúdo-de-detecção}

El contenido usa los mismos anillos, en orden: el primer anillo recibe cada paquete nuevo en cuanto llega, y cada anillo siguiente solo lo recibe cuando el paquete pasa la **puerta** del anillo anterior:

- al menos 24 horas en el anillo anterior;
- suficientes hosts del anillo anterior ya ejecutando el paquete;
- ningún host rechazó el paquete;
- las reglas nuevas del paquete se dispararon en como máximo el 2 % de esos hosts.

Con un solo anillo (el valor predeterminado), el contenido llega a todos de una vez. El estado de cada anillo está en **Plataforma › Conteúdo antimalware** (Contenido antimalware), tarjeta **Anéis de conteúdo AV** (Anillos de contenido AV), donde un administrador de la plataforma puede **Promover**, **Recuar** (Retroceder) o **Soltar** (Liberar) un anillo.

### Kill-switch {#kill-switch}

Para detener una regla o un hash que está generando falsos positivos, sin esperar un paquete nuevo, usa **Reputação › Supressões** (Reputación › Supresiones). La supresión llega a los agentes en la siguiente actualización de política, incluso a los que ya instalaron el paquete.

### Solicitud de reversión {#pedido-de-reversão}

Si una regla nueva se dispara en muchos hosts justo después de llegar, la plataforma pausa la distribución de ese contenido (ningún anillo recibe el paquete ni uno más nuevo) y abre una solicitud de reversión en **Plataforma › Conteúdo antimalware**. Un administrador de la plataforma decide:

- **Confirmar rollback**: el paquete se retira, los anillos vuelven al paquete anterior y las reglas que se dispararon se suprimen.
- **Descartar**: la distribución continúa, sin supresión. Úsalo cuando las detecciones sean un ataque real.

Los hosts nunca vuelven a un paquete más antiguo: quien ya instaló el paquete se queda con él, y lo que cambia es que las reglas suprimidas dejan de detectar.
