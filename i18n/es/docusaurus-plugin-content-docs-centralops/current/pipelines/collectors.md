---
sidebar_position: 1
title: Colectores
description: Cómo CentralOps extrae eventos de tus proveedores de forma continua, qué seguir en la interfaz y qué hace la plataforma cuando la recolección falla.
---

# Colectores

Los **Colectores** son lo que mantiene a CentralOps extrayendo eventos de tus integraciones de seguridad (Sophos, Microsoft Defender, NinjaOne y otras) de forma continua y automática. No disparas la recolección manualmente: cada integración tiene su propio ritmo, y la plataforma busca los eventos nuevos en segundo plano, en el intervalo configurado para ese origen.

Esta página explica qué hacen los colectores, cuándo ocurre la recolección y dónde seguirlo todo desde la interfaz.

## Cuándo usar {#quando-usar}

Recurres a esta área principalmente para **seguir y diagnosticar** la recolección de eventos. Escenarios típicos de SOC:

- **Las alertas de un proveedor dejaron de llegar.** Notas que hace un tiempo no ves eventos nuevos de una integración y necesitas confirmar si la recolección está corriendo o si la credencial expiró.
- **La investigación apunta a un vendor "silencioso".** Durante un análisis notas un vacío en los datos de un origen y quieres verificar si hubo un error de recolección en ese período.
- **Triaje diario de salud.** Al comenzar el turno revisas rápidamente si todas las integraciones están recolectando con normalidad, antes de confiar en los paneles.

## Cómo funciona la recolección {#como-a-coleta-funciona}

En lenguaje de producto, sin entrar en infraestructura:

| Etapa | Qué ocurre |
|-------|----------------|
| Recolección continua | La plataforma consulta la API de cada proveedor en paralelo, en intervalos definidos por integración (de cerca de 1 minuto para detecciones en tiempo real, alertas e índices de SIEM, a unos minutos para logs de auditoría). Ejemplos: Sophos, Microsoft Defender, Wazuh Indexer, NinjaOne, Sentinel. |
| Solo lo nuevo | Cada recolección continúa desde donde terminó la anterior, así que la plataforma busca solo los eventos que aún no había visto, en lugar de empezar de cero. |
| Eliminación de duplicados | Si el mismo evento llega más de una vez, la copia repetida se descarta automáticamente. |
| Credenciales siempre válidas | Para integraciones que usan el login del proveedor, la plataforma renueva sola las credenciales de acceso, sin que tengas que reconectar cada vez. |

El resultado de esta etapa son los eventos en bruto, que siguen hacia la normalización, el enrutamiento y, por último, hacia los destinos configurados.

### Recolectar menos, cuando tiene sentido {#coletar-menos-quando-faz-sentido}

Por defecto la plataforma recolecta **todo** lo que el proveedor ofrece en ese flujo, y lo que no interesa se descarta después, en el enrutamiento. Esto funciona bien hasta que el volumen del origen supera lo que la recolección puede transportar: entonces el colector empieza a gastar cada ciclo trayendo eventos que se van a descartar enseguida, y comienza a quedarse atrás.

Para ese caso, algunas integraciones permiten restringir la **propia consulta** hecha al proveedor. Consulta [Filtro de recolección](./collection-filters.md).

### Recolección en tiempo real vs recolección por lotes {#coleta-em-tempo-real-x-coleta-em-lote}

La plataforma trata los orígenes con prioridades diferentes:

- **Tiempo real** — detecciones y alertas (por ejemplo, alertas de Sophos, incidentes de Defender). Se recolectan en los intervalos más cortos para que lleguen lo antes posible a tu flujo de trabajo.
- **Auditoría e historial** — actividades y logs de auditoría (por ejemplo, actividades de NinjaOne). Se recolectan con menos frecuencia, ya que un retraso de unos minutos no perjudica el análisis.

## Qué sigues en la interfaz {#o-que-você-acompanha-na-interface}

### Estado de cada integración {#status-de-cada-integração}

En el menú **Recolecta -> Integraciones** ves la lista de orígenes conectados y el estado de cada uno. Cuando una integración entra en error (por ejemplo, credencial expirada o inválida), aparece señalizada y se notifica al administrador para que reconecte.

### Salud de la recolección {#saúde-da-coleta}

En el menú **Visión general -> Salud del pipeline** sigues si la recolección está fluyendo:

- Si hay acumulación de eventos esperando procesamiento (señal de que la entrada es más rápida que el procesamiento en segundo plano).
- Alertas de error de integración, con el origen afectado.
- Indicadores que se ponen en rojo cuando una integración tiene un problema persistente.

Usa esta pantalla como primera parada cuando sospeches que algún proveedor dejó de enviar datos.

### Colectores {#coletores-1}

En el menú **Recolecta -> Colectores** ves el panorama de la recolección por integración: cuáles están activas, cuándo ocurrió la última recolección y cuántos eventos llegaron. Es la vista consolidada para el triaje del día a día.

## Qué hace la plataforma cuando algo sale mal {#o-que-a-plataforma-faz-quando-algo-dá-errado}

No necesitas intervenir en la mayoría de los fallos: la plataforma ya trata los casos comunes:

- **Error temporal** (límite de solicitudes del proveedor, tiempo agotado): la recolección se intenta de nuevo automáticamente poco después, sin perder eventos.
- **Error permanente** (credencial inválida o expirada): la integración entra en estado de error, el indicador de salud se pone en rojo y se alerta al administrador para que reconecte.
- **Reinicio de la plataforma**: las recolecciones en curso terminan de forma ordenada y se conserva el punto donde detenerse, así que no hay pérdida de datos.

## Recolección histórica (re-recolección) {#coleta-histórica-recoleta}

Cuando necesitas traer eventos de un período pasado, por ejemplo después de conectar una integración nueva o para llenar un vacío identificado en una investigación, es posible solicitar una **re-recolección histórica** de ese origen. CentralOps aplica la misma eliminación de duplicados, así que reprocesar un intervalo no genera eventos repetidos.

## Dimensionamiento y rendimiento {#dimensionamento-e-desempenho}

La capacidad de recolección (cuántos eventos procesa la plataforma en paralelo) la define el equipo de infraestructura al momento del deploy. Si notas una acumulación constante de eventos en la pantalla **Visión general -> Salud del pipeline** incluso en operación normal, habla con el administrador de la plataforma para evaluar el dimensionamiento. No hay una acción de escalado en la interfaz de usuario.

## Próximos pasos {#próximos-passos}

- **Seguir la salud del pipeline:** menú **Visión general -> Salud del pipeline**.
- **Recolección que llega con horas de retraso:** consulta [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).
- **Ver y gestionar las integraciones conectadas:** menú **Recolecta -> Integraciones**.
- **Entender cómo se normalizan los eventos:** consulta [Normalización](../normalization/overview.md).
- **Entender a dónde van los eventos después de la recolección:** consulta [Destinos](../outputs/destinations.md) y [Enrutamiento](../outputs/routing.md).
