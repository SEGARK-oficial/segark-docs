---
sidebar_position: 4
title: Backfill (recolección histórica)
description: Recolecta eventos antiguos de una integración para cubrir brechas o traer historial, preservando la hora original, con pausa, reanudación y ajuste de velocidad.
---

# Backfill (recolección histórica)

El backfill recolecta eventos antiguos de una integración y los reprocesa por la plataforma, como si hubieran llegado en ese momento. Úsalo para llenar períodos en que la recolección estuvo detenida o para traer el historial de una integración recién agregada.

La fecha y la hora originales de cada evento se preservan — el backfill no "sella" los eventos con la hora actual.

## Cuándo usar {#quando-usar}

### Caso 1: la recolección de una integración estuvo detenida {#caso-1-a-coleta-de-uma-integração-ficou-parada}

La integración Sophos dejó de recolectar por 2 horas (por ejemplo, credenciales vencidas). Después de corregir el acceso, quieres recuperar los eventos de esas 2 horas que no entraron.

**Qué hacer:** ejecuta un backfill que cubra el período en que la recolección estuvo detenida.

### Caso 2: integración nueva, pero quieres el historial reciente {#caso-2-integração-nova-mas-você-quer-o-histórico-recente}

Acabas de agregar la integración Sophos hoy, pero necesitas los eventos de los últimos 7 días para tener contexto en las investigaciones.

**Qué hacer:** ejecuta un backfill que cubra los últimos 7 días.

### Caso 3: traer historial de un período bajo investigación {#caso-3-trazer-histórico-para-um-período-sob-investigação}

Durante una investigación, notas que necesitas eventos de un vendor correspondientes a un intervalo específico del mes pasado que aún no fueron recolectados.

**Qué hacer:** ejecuta un backfill solo para el intervalo de fechas relevante.

## Cómo iniciar un backfill {#como-iniciar-um-backfill}

1. Ve al menú **Recolecta -> Integraciones**.
2. Abre la integración de la que quieres recolectar el historial.
3. Inicia un backfill en la propia pantalla de la integración.
4. Indica el intervalo y la velocidad (consulta abajo) y confirma el inicio.

> El backfill es una operación de administrador. Si no ves la opción en la pantalla de la integración, pídele a un administrador de la plataforma.

### Intervalo de fechas {#intervalo-de-datas}

| Campo | Qué informar |
| --- | --- |
| Fecha/hora inicial | Desde cuándo recolectar los eventos. |
| Fecha/hora final | Hasta cuándo recolectar los eventos. |

- **Límite en el pasado:** depende de cuánto tiempo guarda el vendor el historial. Sophos, por ejemplo, suele mantener cerca de 90 días. No es posible recolectar más allá de lo que el vendor aún pone a disposición.
- **Futuro:** no se permite elegir fechas en el futuro.

### Velocidad de la recolección {#velocidade-da-recoleta}

Defines la velocidad máxima de la recolección (cuántas solicitudes por segundo hace la plataforma al vendor):

- **Más lento:** recolecta más lentamente, pero presiona menos la API del vendor. Buena elección si el vendor es sensible al volumen.
- **Más rápido:** termina antes, pero aumenta el riesgo de que el vendor rechace solicitudes por exceso de llamadas.
- **Predeterminado:** un valor intermedio y equilibrado.

Si no sabes cuál es el mejor valor, empieza por el predeterminado y ajusta según el comportamiento (consulta [Ajustar la velocidad](#ajustar-a-velocidade)).

## Qué ves durante el backfill {#o-que-você-vê-durante-o-backfill}

Después de iniciar, la recolección corre en segundo plano. Puedes cerrar la página: continúa aunque no estés mirando.

Mientras corre, la plataforma:

1. Recolecta los eventos del vendor dentro del intervalo elegido, respetando la velocidad definida.
2. Normaliza cada evento con el mapeo actual de la integración. Los eventos que no puedan normalizarse van a **Cuarentena**.
3. Entrega los eventos normalizados a los destinos, siguiendo las mismas reglas de la recolección normal (consulta [Destinos y entrega](#destinos-e-entrega)).

Al final, la plataforma indica que el backfill se completó y cuántos eventos se importaron.

## Seguir el progreso {#acompanhar-o-progresso}

Sigue la recolección en la pantalla **Visión general -> Salud del pipeline**. Allí ves, para el backfill en curso:

- Si aún está en ejecución o ya terminó.
- Cuántos eventos ya se importaron y el porcentaje completado.
- La tasa de importación y una estimación del tiempo para terminar.

No necesitas ninguna herramienta externa ni acceso técnico al entorno: todo lo necesario para monitorear el backfill está en esa pantalla.

### Cuánto tiempo suele tardar {#quanto-tempo-costuma-levar}

La duración depende de tres factores principales:

- **Tamaño del intervalo:** cuanto mayor el período, más tiempo toma (7 días toman cerca de 7 veces el tiempo de 1 día).
- **Velocidad elegida:** una velocidad más baja vuelve la recolección proporcionalmente más lenta.
- **El propio vendor:** algunas APIs de vendor responden más lento, lo que está fuera del control de la plataforma.

Como referencia, recolectar 7 días de una integración con bajo volumen de eventos (unos pocos cientos en total) suele tardar algunos minutos a la velocidad predeterminada.

## Pausar y reanudar {#pausar-e-retomar}

Puedes pausar un backfill en curso en cualquier momento y reanudarlo después:

- Al **pausar**, la recolección se detiene de inmediato, sin descartar lo que ya se recolectó.
- La plataforma guarda el punto exacto en que se detuvo.
- Al **reanudar**, continúa desde donde se había detenido, sin repetir lo que ya se recolectó.

Esto es útil, por ejemplo, para pausar una recolección grande durante el horario pico y reanudarla más tarde.

## Ajustar la velocidad {#ajustar-a-velocidade}

Si es necesario, puedes aumentar o reducir la velocidad de la recolección mientras ocurre.

| Situación | Qué hacer |
| --- | --- |
| El vendor está aceptando bien las solicitudes y tienes prisa | Aumenta la velocidad para terminar antes. |
| El vendor empezó a rechazar solicitudes por exceso de llamadas | Reduce la velocidad para aliviar la presión. |
| La recolección está más lenta de lo esperado | Aumenta un poco la velocidad; si no mejora, el cuello de botella puede ser el propio vendor. |

Cuando el vendor rechaza solicitudes temporalmente por volumen, la plataforma reduce el ritmo y reintenta automáticamente — no necesitas hacer nada más que, si quieres, reducir la velocidad.

## Reprocesar historial con un nuevo mapeo {#reprocessar-histórico-com-um-novo-mapeamento}

Un escenario común es traer historial y, después, querer reaplicar un mapeo actualizado sobre esos eventos.

1. Ejecuta el backfill del período deseado.
2. Ajusta el mapeo de la integración en **Normaliza -> Mapeos**. Los eventos nuevos pasan a usar el mapeo actualizado automáticamente.
3. Si eventos del historial quedaron en **Cuarentena** (por falla de normalización), reprocésalos en **Normaliza -> Cuarentena** después de ajustar el mapeo.

> Los eventos del historial que **ya fueron normalizados** con un mapeo anterior no se reaplican automáticamente cuando cambias el mapeo. Reprocesar en masa eventos ya normalizados **aún no está disponible en la interfaz** — no cuentes con ese paso hoy. Si necesitas garantizar un mapeo específico sobre todo el historial, ajusta el mapeo **antes** de iniciar el backfill.

## Recolectar de varias integraciones al mismo tiempo {#recolher-de-várias-integrações-ao-mesmo-tempo}

Puedes ejecutar backfills de integraciones distintas en paralelo. Inicia la recolección en cada integración por separado, en su respectiva pantalla en **Recolecta -> Integraciones**. Corren de forma independiente y no compiten entre sí.

## El backfill respeta el filtro de recolección {#o-backfill-honra-o-filtro-de-coleta}

Si la integración tiene un [filtro de recolección](./collection-filters.md) activado, **la recolección histórica aplica el mismo filtro**. Un backfill no es una puerta trasera para traer lo que el filtro corta.

Esto es intencional: sin esta regla, la recolección volvería llena de eventos que el enrutamiento descarta enseguida, gastando todo el job en lo que decidiste no recolectar.

Para recuperar a propósito un período que el filtro omitió, el camino es explícito:

1. **Desactiva** el filtro de recolección de la integración.
2. Ejecuta el backfill del período deseado.
3. **Reactiva** el filtro.

Mientras el filtro esté desactivado, la recolección corriente también vuelve a traer todo — planifica la ventana.

## Destinos y entrega {#destinos-e-entrega}

El backfill sigue exactamente las mismas reglas de entrega de la recolección normal:

- Los eventos se entregan a los mismos destinos configurados para la integración.
- Cuando hay reglas de enrutamiento definidas, los eventos pueden enviarse simultáneamente a varios destinos, según esas reglas.
- Las mismas reglas de ocultación de datos sensibles (PII) de la recolección normal valen para el backfill.

Para entender cómo funcionan los destinos y el enrutamiento, consulta [Enrutamiento y Destinos](../outputs/routing.md).

## Si algo sale mal {#se-algo-der-errado}

| Síntoma | Qué verificar / hacer |
| --- | --- |
| El backfill se detuvo antes de completarse | Revisa el estado en **Visión general -> Salud del pipeline**. Pausa y reanuda la recolección. Si sigue deteniéndose, reduce la velocidad. Si persiste, habla con el soporte de la plataforma. |
| La recolección está muy lenta | Aumenta un poco la velocidad. Si no mejora, el cuello de botella probablemente es la API del vendor — espera o habla con el soporte. |
| El vendor está rechazando solicitudes por exceso de llamadas | Reduce la velocidad de la recolección. La plataforma ya reintenta automáticamente; reducir el ritmo evita nuevos rechazos. |
| Muchos eventos del backfill cayeron en Cuarentena | Revisa el mapeo de la integración en **Normaliza -> Mapeos** y reprocesa los eventos en **Normaliza -> Cuarentena**. |

## Próximos pasos {#próximos-passos}

- **¿Seguir el progreso?** Ve a [Salud del Pipeline](../operations/pipeline-health.md).
- **¿Eventos en cuarentena?** Ve a [Cuarentena](../operations/quarantine.md).
- **¿Ajustar el mapeo?** Ve a [Mappings](../normalization/overview.md).
