---
sidebar_position: 14
title: Probar rutas, ver el flujo y revertir cambios
description: Simula un cambio de ruta antes de activarlo, visualiza el camino Recolección → Enrutamiento → Destinos y vuelve a una versión anterior en caso de problema
---

# Probar rutas, ver el flujo y revertir cambios

Antes de que una regla de enrutamiento entre en producción, puedes simular lo que haría con eventos reales, seguir en la pantalla de **Flujo de datos** hacia dónde va todo y — si algo sale mal — devolver la ruta a una versión anterior. Son tres herramientas que hacen seguros los cambios de enrutamiento: **simular (prueba)**, **visualizar el flujo** y **revertir**.

**Quién las usa**: estas herramientas están disponibles solo para los administradores de la plataforma. Las pantallas de **Rutas**, **Flujo de datos** y **Destinos** aparecen únicamente en el perfil de administrador.

## Cuándo usar {#quando-usar}

- **Antes de publicar una regla nueva**: un analista creó una regla para enviar solo las alertas críticas de Sophos al SIEM. Simula primero para confirmar que los eventos correctos coinciden con la regla y que nada importante cae por error en el destino por defecto.
- **Investigar un destino que dejó de recibir**: el SOC nota que Splunk no recibe eventos hace una hora. Abre el **Flujo de datos** para ver si los eventos están llegando a la regla correcta o desviándose a otro destino.
- **Recuperarse de un mal cambio**: alguien ajustó la condición de una regla y el volumen en el destino por defecto se disparó. En lugar de rearmar la regla a mano, revierte a la última versión que funcionaba.

## Simular: prueba antes de publicar {#simular-teste-antes-de-publicar}

La simulación evalúa cómo una regla (nueva, editada o la actual) enrutaría eventos **sin entregar nada de verdad**. Ves a qué destino iría cada evento y qué reglas nunca se alcanzarían.

:::note[La simulación evalúa solo la condición y el destino]
Lo que responde la simulación es "¿esta regla toma este evento y a dónde va?". **No** aplica muestreo, **no** aplica supresión y **no** aplica el descarte del evento crudo (`drop_raw`) — todas esas etapas quedan fuera de la prueba. Una ruta puede pasar limpia en la simulación y aun así descartar buena parte del tráfico en producción.

Para ver el **desenlace real** de un evento — incluyendo **Suprimido**, **Muestreado fuera** o **En cuarentena** —, la herramienta es la [captura en vivo](../operations/live-capture.md), que graba tráfico real durante un tiempo determinado y muestra qué pasó con cada evento.
:::

### Cómo simular {#como-simular}

1. Abre el menú **Enruta → Rutas**.
2. Crea una regla nueva o abre una existente para editar.
3. Completa la regla: nombre, condición (qué evento toma), acción (reenviar o descartar), destino(s), prioridad y porcentaje de canario.
4. Antes de guardar, usa la opción de **simular** la regla. CentralOps reúne una muestra de eventos recientes y muestra a dónde iría cada uno.

### Leer el resultado de la simulación {#lendo-o-resultado-da-simulação}

El resultado resume lo que pasaría con la muestra de eventos:

| Qué aparece | Significado | Qué observar |
|---|---|---|
| Total evaluado | Cuántos eventos se probaron | Si es cero, no había eventos recientes para simular; inténtalo de nuevo después de que el pipeline reciba tráfico |
| Reenviados | Eventos que coincidieron con alguna regla de reenvío | Idealmente mayor que cero |
| Descartados | Eventos que coincidieron con una regla de descarte | Esperado si la regla existe para cortar ruido |
| Cayeron en el destino por defecto | Eventos que **no** coincidieron con ninguna regla y fueron al destino por defecto | Atención: un número alto indica que alguna regla no está tomando lo que debería |
| Distribución por destino | Cuántos eventos fueron a cada destino | Revisa la proporción; mucho volumen en el destino por defecto sugiere una condición mal configurada |
| Reglas inalcanzables | Reglas que nunca llegarían a ejecutarse | Crítico: una regla listada aquí **nunca** se ejecutará (consulta "Una regla que nunca se ejecuta" más abajo) |
| Ejemplos por evento | Detalle de eventos individuales y el destino de cada uno | Úsalo para inspeccionar un caso concreto que terminó en el destino por defecto |

La simulación puede usar **eventos reales recientes** (CentralOps vuelve a leer el tráfico que pasó hace poco) — la prueba refleja la realidad, pero el conjunto cambia en cada ejecución. Repite la simulación algunas veces para tener confianza en el resultado.

## Visualizar el flujo: de lo que entra a lo que sale {#visualizar-o-fluxo-do-que-entra-ao-que-sai}

La pantalla de **Flujo de datos** muestra, en tiempo real, el camino de los eventos: qué reglas están coincidiendo y qué destinos están recibiendo. Es la forma de responder preguntas como "¿por qué los eventos no llegan a Splunk?" o "¿algún destino está sobrecargado?".

### Cómo abrirla {#como-abrir}

Abre el menú **Enruta → Flujo de datos**.

Ves un diagrama con:

- **Nodos de regla** — cada regla de enrutamiento activa, con la cantidad de eventos que está tomando por minuto.
- **Nodos de destino** — cada destino, coloreado según su salud (sano, inactivo o desactivado).
- **Flechas** que unen reglas con destinos, con la tasa de eventos por segundo.
- **Zoom, arrastre y detalles al pasar el mouse** para inspeccionar cualquier parte del flujo.

### Interpretar el flujo {#interpretando-o-fluxo}

Al mirar una **regla** en el diagrama:

| Qué aparece | Significado |
|---|---|
| Eventos por minuto que coinciden con la regla | Volumen alto = regla activa; cero = la condición no está tomando nada |
| Eventos efectivamente reenviados | En una regla de reenvío es **siempre igual** al número de arriba: ambos salen del mismo conteo de coincidencias. Ni el canario ni el muestreo los separan — el evento fuera del canario ni siquiera cuenta como coincidente en esa regla. La diferencia aparece solo cuando la acción es descartar, y entonces este número queda en cero |
| Eventos descartados por minuto | Normal si la regla existe para cortar ruido |

Al mirar un **destino** en el diagrama:

| Qué aparece | Significado | Qué hacer |
|---|---|---|
| Salud del destino | Sano, inactivo o desactivado | "Inactivo" = ningún evento llegando; verifica la regla que debería alimentarlo |
| Eventos por segundo entregados | Caudal actual del destino | Compara con lo esperado para tu operación |
| Volumen por minuto | Cuántos datos salen hacia el destino | Úsalo para detectar picos y planificar capacidad |

## Revertir: devolver una regla a una versión anterior {#reverter-voltar-uma-regra-a-uma-versão-anterior}

Todo cambio en una regla de enrutamiento queda registrado en el historial de esa regla. Revertir restaura una versión anterior sin necesidad de borrar y recrear la regla — útil para salir rápido de una mala configuración.

### Cuándo revertir {#quando-reverter}

- Un cambio de condición hizo que el volumen en el destino por defecto se disparara.
- Cambiaste el destino de una regla y empezó a dar error; vuelve al destino anterior.
- Un cambio de prioridad hizo que una regla dejara de ejecutarse; deshazlo.
- Una prueba de canario salió mal y quieres devolver la regla al estado anterior.

### Cómo revertir {#como-reverter}

1. Abre el menú **Enruta → Rutas** y selecciona la regla que quieres revertir.
2. Abre el historial de versiones de la regla. Cada entrada es un punto de restauración con **fecha, hora y quién hizo el cambio**, de la más reciente a la más antigua.
3. Identifica la versión que estaba funcionando (por ejemplo, la anterior al cambio que causó el problema).
4. Confirma la reversión a esa versión. La regla pasa a regir con esa configuración, y la reversión entra en el historial como una **nueva** entrada — no se borra nada, así que la traza de cambios queda completa para auditoría.

### Confirma el resultado {#confirme-o-resultado}

Justo después de revertir, haz una nueva **simulación** de la regla (mismo paso a paso de la sección "Simular") para confirmar que el comportamiento volvió a lo esperado — por ejemplo, que el volumen en el destino por defecto se normalizó.

## Ciclo seguro de cambio de ruta {#ciclo-seguro-de-mudança-de-rota}

Para cualquier cambio de enrutamiento, sigue este ciclo:

1. **Simula** la regla y ve a dónde irían los eventos.
2. **Guarda** la regla.
3. **Espera algunos minutos** para que el pipeline acumule tráfico real.
4. **Abre el Flujo de datos** y verifica: ¿las tasas están sanas? ¿El volumen en el destino por defecto es normal?
5. **Si algo está mal**, abre el historial de la regla y **revierte** a la versión anterior.
6. **Simula de nuevo** para confirmar que la reversión lo resolvió.

## Problemas comunes {#problemas-comuns}

### Muchos eventos cayendo en el destino por defecto {#muitos-eventos-caindo-no-destino-padrão}

**Qué ves**: la simulación o el **Flujo de datos** muestra que la mayoría de los eventos va al destino por defecto, en lugar de a las reglas específicas.

**Causas probables**:
- La condición de la regla es demasiado restrictiva y no coincide con los eventos reales (por ejemplo, se escribió para un proveedor, pero los eventos vienen de otro).
- No existe ninguna regla "atrapa-todo" al final de la lista que sirva de red de seguridad.
- Una regla de descarte está cortando eventos sin querer.

**Cómo corregirlo**:
- Revisa la condición simulando con eventos reales y mirando los ejemplos por evento, para ver por qué no coinciden.
- Asegura una regla final, sin condición, que sirva de red de seguridad para todo lo que no se trató antes.

### Una regla que nunca se ejecuta {#uma-regra-que-nunca-executa}

**Qué ves**: la simulación lista una regla como **inalcanzable**.

**Causa**: una regla anterior, marcada como **final**, ya toma esos eventos e interrumpe la evaluación antes de llegar a tu regla.

**Ejemplo**: una regla de prioridad alta sin condición (toma todo) y marcada como final impide que se ejecute cualquier regla de prioridad más baja.

**Cómo corregirlo**:
- Reordena las reglas, poniendo la más específica **antes** de la que toma todo (la prioridad menor se ejecuta primero).
- O desmarca la opción "final" en la regla que toma todo, para que la evaluación continúe en las reglas siguientes.

### Un destino aparece con error o sin recibir eventos {#um-destino-aparece-com-erro-ou-sem-receber-eventos}

**Qué ves**: en el **Flujo de datos**, un destino aparece como desactivado, inactivo o con error de conexión.

**Causa probable**: el destino fue desactivado, la credencial expiró o la dirección es incorrecta.

**Cómo corregirlo**:
1. Abre el menú **Enruta → Destinos** y haz clic en el destino.
2. Usa el botón de **probar la conexión** para validar credencial y dirección.
3. Si falla, corrige los datos y guarda.
4. Vuelve y haz una **simulación** para confirmar que la regla todavía apunta a un destino válido.

:::note
Las direcciones técnicas, las credenciales y los parámetros de bajo nivel de los destinos los define el equipo de infraestructura al momento del deploy. Si necesitas modificarlos, habla con el administrador de la plataforma.
:::

## Próximos pasos {#próximos-passos}

- **¿Quieres crear o ajustar reglas?** Consulta [Enrutamiento por regla](./routing.md).
- **¿Probar un cambio en una fracción del tráfico?** Consulta [Enrutamiento canario](./routing-canary.md).
- **¿Necesitas el desenlace real de un evento, y no la simulación?** Consulta [Captura en vivo](../operations/live-capture.md).
- **¿Un destino no está recibiendo?** Consulta [Salidas y enrutamiento (visión general)](./overview.md).
- **¿Necesitas el historial completo para auditoría?** Consulta [Historial y auditoría](../operations/history-audit.md).
