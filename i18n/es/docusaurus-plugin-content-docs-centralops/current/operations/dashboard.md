---
sidebar_position: 1
title: Dashboard
description: "Indicadores casi en tiempo real de recolección, normalización, enrutamiento y entrega: embudo del pipeline, EPS, cuarentena y cola de reenvío por destino."
---

# Dashboard

El Dashboard es la primera pantalla de la plataforma (menú **Visión general -> Dashboard**). Reúne, en un solo lugar, los indicadores que muestran si los eventos están **llegando** desde tus fuentes, **normalizándose** correctamente y **entregándose** a los destinos configurados.

La pantalla acompaña los dos extremos del flujo:

- **Entrada (recolección):** salud de las integraciones, tasa de ingesta de eventos y eventos que quedaron retenidos para corrección.
- **Salida (entrega):** destinos activos, tasa de entrega por destino y eventos que no pudieron entregarse y esperan reenvío.

Quien es Viewer ve todos los indicadores. Quien es administrador ve, además, los atajos para reprocesar reenvíos, ajustar el enrutamiento y operar destinos.

## Cuándo usar {#quando-usar}

- **Check-in matutino del SOC:** al empezar el turno, abrir el Dashboard para responder "¿los eventos siguieron fluyendo durante la madrugada?" y "¿alguna fuente dejó de enviar datos?".
- **Durante un incidente:** confirmar rápidamente si un pico de eventos es real (y no una falla de recolección) y si los eventos están llegando a los destinos donde el equipo investiga.
- **Verificación de entrega:** después de configurar o cambiar un destino, comprobar si los eventos volvieron a fluir y si la cola de reenvío no está creciendo.

## Indicadores de entrada (recolección) {#indicadores-de-entrada-coleta}

### Embudo del pipeline {#funil-do-pipeline}

Vista de extremo a extremo del flujo: cuántos eventos fueron **recolectados**, **normalizados**, **enrutados** y **entregados** en la ventana actual. Una caída brusca entre dos etapas indica dónde investigar — por ejemplo, muchos eventos recolectados pero pocos normalizados apuntan a la Cuarentena; muchos enrutados pero pocos entregados apuntan a un destino con problemas.

Las tarjetas de indicadores resumen la misma historia:

| Indicador | Qué muestra |
|---|---|
| **Ingesta (EPS)** | Eventos por segundo entrando por tus fuentes. |
| **Cobertura de mapping** | Proporción entre los campos que el mapeo aprovecha y el total observado (aprovechados + nuevos detectados). Una caída justo después de una actualización suele significar que el proveedor empezó a enviar campos nuevos, no que el mapeo haya empeorado. |
| **Cuarentena 24h** | Tasa (o volumen) de eventos retenidos por error de normalización. |
| **Enrutados (/min)** | Eventos procesados por las reglas de enrutamiento y el porcentaje descartado (drop). |
| **Destinos** | Cuántos destinos están saludables respecto al total. |
| **Fuentes activas** | Cuántas integraciones están recolectando y cuántas presentan error. |

### Tasa de eventos {#taxa-de-eventos}

Gráfico con el volumen de eventos procesados por minuto en las últimas 24 horas. Los picos pueden indicar un ataque en curso o una recolección histórica (recolección de datos antiguos) recién iniciada.

### Salud de la recolección {#saúde-da-coleta}

Resumen del estado de tus integraciones. Haz clic para abrir el detalle por fuente en **Recolecta -> Integraciones**.

| Color | Situación |
|---|---|
| Verde | Todas las fuentes activas y recolectando normalmente |
| Amarillo | Al menos una fuente con un problema leve (ej.: límite de solicitudes alcanzado, credencial cerca de expirar) |
| Rojo | Una fuente importante detenida hace varios minutos |

### Eventos en cuarentena {#eventos-em-quarentena}

Cantidad de eventos que quedaron retenidos porque no pudieron interpretarse o mapearse (por ejemplo, después de un cambio en la API de un proveedor). Haz clic para abrir la pantalla **Normaliza -> Cuarentena** y tratar la cola.

| Color | Rango | Lectura |
|---|---|---|
| Verde | 0 | Ningún error; los mapeos están funcionando |
| Amarillo | Pocos eventos | Revisa el mapeo si el número sigue subiendo |
| Rojo | Muchos eventos | Probable cambio en el formato de la fuente; trátalo con prioridad |

Más detalles en [Cuarentena](./quarantine.md). Esta cola es distinta de la cola de reenvío de salida descrita abajo.

### Últimos eventos normalizados {#últimos-eventos-normalizados}

Lista de los eventos más recientes, con hora, fuente, severidad y un título corto. Haz clic en un ítem para expandirlo y ver el contenido completo del evento (solo lectura).

## Indicadores de salida (entrega) {#indicadores-de-saída-entrega}

### Destinos y salud agregada {#destinos-e-saúde-agregada}

Muestra cuántos destinos están activos y el estado general de la entrega. Haz clic para abrir **Enruta -> Destinos**, donde cada destino tiene su propio indicador. (La pantalla **Destinos** aparece solo para administradores.)

| Estado | Qué significa |
|---|---|
| Saludable | Conexión OK y ninguna falla en las últimas 24h |
| Degradado | Conexión OK, pero hay eventos esperando reenvío |
| No disponible | Destino bloqueado temporalmente por la protección contra destino inestable, tras fallas repetidas |
| Desactivado | Destino inactivo |

> La **protección contra destino inestable** pausa automáticamente el envío a un destino que viene fallando mucho, para no acumular errores. Cuando el destino vuelve a responder, el envío se retoma.

### Tasa de entrega por destino {#taxa-de-entrega-por-destino}

Tabla con los destinos más activos en las últimas 24h, mostrando el nombre y el tipo del destino (por ejemplo, Wazuh, Splunk, Sentinel, S3), el volumen entregado y el estado actual. Haz clic en un destino para ver los detalles de salud y la cola de reenvío.

### Cola de reenvío {#fila-de-reenvio}

Total de eventos que **no pudieron entregarse** a un destino y quedaron esperando un nuevo intento.

| Color | Rango | Lectura |
|---|---|---|
| Verde | 0 | Todo se entrega normalmente |
| Amarillo | Pocos eventos acumulados | Verifica el destino afectado y vacía la cola |
| Rojo | Muchos eventos acumulados | Investiga con prioridad (credencial expirada, destino caído, red) |

Haz clic para abrir la cola y filtrar por destino y por tipo de error (por ejemplo, credencial inválida, tiempo límite excedido, destino bloqueado temporalmente).

### Rutas activas {#rotas-ativas}

Muestra cuántas reglas de enrutamiento están activas y el volumen de eventos que pasó por cada una en las últimas 24h. Si no hay ninguna regla activa, los eventos siguen al destino marcado como predeterminado de la organización — y, en su ausencia, van a la cola de reenvío en lugar de perderse.

Haz clic para abrir **Enruta -> Rutas**, donde es posible ajustar las condiciones y los destinos de cada ruta. (Las pantallas **Rutas** y **Flujo de datos** aparecen solo para administradores.)

> No existe un interruptor global del enrutamiento: las reglas de ruta son siempre el camino de despacho de los eventos. Lo que se activa o desactiva es cada ruta individualmente, en la pantalla **Enruta -> Rutas**.

## Flujos de trabajo {#fluxos-de-trabalho}

### Investigación rápida de entrada {#investigação-rápida-de-entrada}

1. Abre **Visión general -> Dashboard**.
2. Mira el **embudo del pipeline** y la **tasa de eventos** y revisa si hay picos o caídas inesperados.
3. Revisa **Salud de la recolección** para identificar la fuente con problemas.
4. Revisa **Últimos eventos normalizados** para identificar la fuente y el patrón.
5. Si hay muchos eventos en cuarentena, ve a [Cuarentena](./quarantine.md).
6. Para investigar eventos específicos, busca en el destino que los recibió. Consulta [dónde buscar eventos](./search.md).

### Verificación de entrega {#verificação-de-entrega}

1. Mira **Destinos y salud agregada**. ¿Hay algún destino no disponible?
2. Si es así:
   - Abre **Enruta -> Destinos** y selecciona el destino.
   - Usa la acción de probar conexión para validar la conectividad y la credencial.
   - Si la prueba falla, rota la credencial o avisa al responsable del destino. Consulta [Operar destinos](../outputs/destination-operations.md).
3. Si la cola de reenvío está por encima de cero:
   - Abre la cola e identifica el tipo de error predominante.
   - Credencial inválida: rota la credencial del destino.
   - Tiempo límite o destino bloqueado: espera la reanudación automática y prueba el destino de nuevo.
   - A continuación, reprocesa la cola de reenvío en la pantalla de Destinos. Consulta [Operar destinos](../outputs/destination-operations.md).

### Monitoreo continuo {#monitoramento-contínuo}

- **Inicio del turno:** revisa el **embudo del pipeline** y la **salud de la recolección** para saber si los eventos fluyeron normalmente durante la madrugada; para el triaje de detecciones, ve a **Detecta -> Detecciones**.
- **A lo largo del día:** verifica que la tasa de eventos esté dentro de lo normal, que todos los destinos estén saludables y que la cola de reenvío no esté creciendo.
- **Señal de alerta:** si la cola de reenvío empieza a crecer o los destinos pasan a Degradado/No disponible, investiga de inmediato — generalmente es una credencial expirada, la red o un destino caído.

## Limitaciones {#limitações}

- El Dashboard muestra solo las **últimas 24 horas**. Para otras ventanas de tiempo, busca en el destino. Consulta [dónde buscar eventos](./search.md).
- Los datos se actualizan aproximadamente **cada minuto**, no en tiempo real instantáneo.
- Las agregaciones son por fuente (entrada) y por destino (salida). Para cortes personalizados, por ejemplo por proveedor o por organización, busca en el destino. Consulta [dónde buscar eventos](./search.md).

## Próximos pasos {#próximos-passos}

- **¿Muchos eventos en cuarentena?** Ve a [Cuarentena](./quarantine.md) y después a la [guía de solución de problemas de normalización](../normalization/troubleshooting.md).
- **¿Destino no disponible o cola de reenvío creciendo?** Ve a [Operar destinos](../outputs/destination-operations.md).
- **¿Ajustar reglas de enrutamiento?** Ve a [Enrutamiento](../outputs/routing.md).
- **¿Búsqueda avanzada e historial?** Consulta [dónde buscar eventos](./search.md).
