---
sidebar_position: 13
title: Cutover gradual de SIEM (canary)
description: Migra eventos de un SIEM a otro poco a poco, del 0% al 100% hacia el destino nuevo, con el mismo camino por evento y ningún evento perdido.
---

# Cutover gradual de SIEM (canary)

El cutover gradual (canary) permite migrar eventos de un destino a otro **poco a poco**, sin apagar el destino antiguo de una sola vez. Eliges un porcentaje (del 0% al 100%) de los eventos que deben ir al destino nuevo; el resto sigue yendo al destino antiguo. A medida que ganas confianza, vas aumentando el porcentaje hasta llegar al 100%.

El sistema garantiza que **el mismo evento siempre sigue el mismo camino**, incluso cuando necesita reenviarse tras una falla temporal. No necesitas preocuparte por eventos que "saltan" de un destino a otro ni por duplicados al aumentar el porcentaje.

**Quién usa esta pantalla**: los administradores configuran el cutover; los analistas e ingenieros de seguridad siguen el avance.

## Cuándo usar {#quando-usar}

- **Cambiar de SIEM** — estás migrando del SIEM actual a uno nuevo (por ejemplo, de un Splunk antiguo a un Splunk nuevo) y quieres validar la calidad y el volumen de los datos en el destino nuevo antes de apagar el antiguo.
- **Probar un destino nuevo con tráfico real** — agregaste un destino (un data lake, otro SIEM, un broker de mensajes) y quieres enviar una muestra pequeña del tráfico de producción real, sin arriesgar perder eventos si algo sale mal.
- **Reducir el riesgo de un cambio grande** — en lugar de redirigir el 100% de los eventos de una vez, prefieres ir del 10% al 25%, 50% y 100%, observando la salud del destino en cada etapa y pudiendo retroceder en cualquier momento.

## Cómo funciona, en una frase {#como-funciona-em-uma-frase}

Una ruta con un porcentaje de cutover **menor al 100%** entrega al destino nuevo solo una fracción de los eventos que cumplen su condición. La fracción es estable: aumentar el porcentaje nunca quita eventos que ya iban al destino nuevo, y los reenvíos de un mismo evento siempre toman el mismo camino.

## Configurar un cutover gradual {#configurar-um-cutover-gradual}

El cutover se hace en la pantalla de enrutamiento, en **Enruta -> Rutas** (disponible solo para administradores). El punto de partida es una ruta que ya entrega el 100% de los eventos al destino antiguo.

### Paso 1 — Crear la ruta de cutover hacia el destino nuevo {#passo-1--criar-a-rota-de-cutover-para-o-destino-novo}

1. Ve al menú **Enruta -> Rutas**.
2. Agrega una nueva ruta.
3. Completa los campos del formulario:

| Campo | Qué poner |
|-------|---------------|
| Nombre | Algo claro, ej.: "Splunk nuevo (canary)" |
| Prioridad | Un número **menor** que el de la ruta antigua, para que esta ruta se evalúe primero |
| Condición | Los mismos criterios de la ruta antigua (ej.: eventos del proveedor Sophos) |
| Destino | El destino **nuevo** |
| Porcentaje de cutover | Empieza **pequeño**, ej.: 10% |
| Terminar en esta ruta | Sí, si quieres que el evento se detenga aquí (sin envío simultáneo a otros destinos) |

4. Guarda la ruta.

Listo: a partir de ahora, cerca del 10% de los eventos que cumplen la condición van al destino nuevo. El otro 90% "pasa de largo" y sigue siendo atendido por la ruta antigua.

> **Mantén las dos rutas activas durante el cutover.** El objetivo del canary es justamente que las dos rutas coexistan: la nueva recibe la fracción que definiste y la antigua recibe el resto. Solo desactivas la ruta antigua al final, cuando el porcentaje llegue al 100% (Paso 4).

### Paso 2 — Seguir la salud durante el cutover {#passo-2--acompanhar-a-saúde-durante-o-cutover}

Con el cutover en marcha, verifica que el destino nuevo esté recibiendo la fracción esperada y que no haya fallas de entrega.

1. Ve al menú **Enruta -> Rutas** y abre la ruta de cutover para ver sus métricas.
2. Observa tres números:

| Indicador | Qué significa |
|-----------|-----------------|
| Eventos que cumplieron la condición | Total de eventos elegibles (ej.: todos los eventos Sophos) |
| Eventos entregados a la ruta nueva | Cuántos fueron efectivamente al destino nuevo |
| Reenvíos pendientes (cola de reenvío) | Debe estar en cero o muy bajo |

El cutover está saludable cuando los **eventos entregados** corresponden, aproximadamente, al porcentaje que configuraste (por ejemplo, con 10% configurado, cerca de 1 de cada 10 eventos elegibles), y la **cola de reenvío** está cerca de cero.

Para una vista del flujo de extremo a extremo — origen, rutas y destinos lado a lado, con la proporción cambiando a medida que ajustas el porcentaje — usa el menú **Enruta -> Flujo de datos** (disponible solo para administradores). La proporción mostrada puede tardar cerca de un minuto en reflejar cambios recientes.

### Paso 3 — Aumentar el porcentaje poco a poco {#passo-3--aumentar-a-porcentagem-aos-poucos}

Después de seguirlo durante 15 a 30 minutos y confirmar que el destino nuevo está saludable:

1. Vuelve a **Enruta -> Rutas** y abre la ruta de cutover.
2. Aumenta el porcentaje de cutover, por ejemplo del 10% al 25%.
3. Guarda.

Repite cada 15 a 30 minutos, subiendo de forma gradual: 25% -> 50% -> 75% -> 100%. En cada etapa, revisa las métricas del Paso 2 antes de subir de nuevo. Si algo parece estar mal, puedes reducir el porcentaje para retroceder.

### Paso 4 — Concluir y desactivar la ruta antigua {#passo-4--concluir-e-desativar-a-rota-antiga}

Cuando el porcentaje llega al **100%**, todos los eventos elegibles ya van al destino nuevo. A partir de ahí:

1. Ve a **Enruta -> Rutas** y abre la ruta antigua.
2. Desactiva la ruta antigua (se recomienda conservarla en el historial) o elimínala, si estás seguro de que ya no la necesitarás.
3. Guarda el cambio.

> **Consejo:** definir el porcentaje de cutover en 0% tiene el mismo efecto que desactivar la ruta — ningún evento va hacia ella — pero la ruta sigue existiendo. Es una forma rápida de "pausar" una ruta sin borrarla.

## Entiende los eventos que "pasan de largo" {#entenda-os-eventos-que-passam-adiante}

Cuando un evento **no entra** en la fracción del cutover, simplemente ignora la ruta nueva y sigue siendo evaluado por las rutas siguientes. Eso es lo que hace que el 90% restante llegue al destino antiguo.

| ¿El evento entró en la fracción del cutover? | ¿Terminar en esta ruta? | Qué ocurre |
|---------------------------------------|----------------------|----------------|
| Sí | Sí | Va al destino nuevo y **se detiene** aquí |
| Sí | No | Va al destino nuevo y **sigue** siendo evaluado (envío simultáneo a otros destinos) |
| No | Sí o No | **Pasa de largo** y es evaluado por las rutas siguientes |

## Red de seguridad: ningún evento se pierde {#rede-de-segurança-nenhum-evento-se-perde}

Si un evento no cumple ninguna ruta — o si el porcentaje de cutover está en 0% y no hay otra ruta que lo atienda — no se descarta. CentralOps mantiene un destino de seguridad predeterminado que recibe esos eventos, garantizando que nada se pierda durante una migración.

## Diagnosticar rutas que nunca se evalúan {#diagnosticar-rotas-que-nunca-são-avaliadas}

Si creas rutas con prioridades inconsistentes, una ruta puede quedar "escondida" detrás de otra y nunca evaluarse. Por ejemplo, si dos rutas tienen la misma condición y ambas terminan la evaluación, la de mayor prioridad nunca será alcanzada — los eventos siempre se detienen en la primera.

La pantalla de enrutamiento señala esas rutas con un aviso de ruta inalcanzable. Haz clic en la ruta para ver el motivo y ajustar las prioridades.

Importante: una ruta con un porcentaje de cutover **menor al 100%** nunca esconde otra ruta, porque la fracción que ella no atiende siempre pasa de largo hacia las rutas siguientes.

## Resolución de problemas {#resolução-de-problemas}

### Los eventos no están entrando en la fracción de cutover (0% en lugar de lo esperado) {#os-eventos-não-estão-entrando-na-fração-de-cutover-0-em-vez-do-esperado}

Causa probable: la condición de la ruta no está coincidiendo con los eventos.

1. Revisa el campo usado en la condición (por ejemplo, proveedor x plataforma).
2. Revisa el valor exacto esperado, con atención a mayúsculas y minúsculas (ej.: "sophos" x "Sophos").
3. Usa la validación de ruta en **Enruta -> Rutas** (probar la ruta con un evento de ejemplo) para ver si la condición coincide. Consulta [Validar rutas antes de publicar](./routing-dry-run.md).
4. Verifica en las métricas de la ruta si hay eventos que cumplen la condición (el indicador de "eventos que cumplieron" debe ser mayor que cero).

### La ruta de cutover quedó en 100% y ya nada llega a la ruta antigua {#a-rota-de-cutover-ficou-em-100-e-nada-mais-chega-à-rota-antiga}

Ese es el comportamiento esperado cuando el cutover está completo y la ruta termina la evaluación: todos los eventos se detienen en el destino nuevo y nada "pasa de largo". Si querías que parte de los eventos siguiera yendo también al destino antiguo (envío simultáneo), ajusta la ruta de cutover para que **no** termine en esta ruta. Si la intención era concluir la migración, basta con desactivar la ruta antigua (Paso 4).

Si la ruta antigua fue desactivada o eliminada, los eventos que ninguna otra ruta atiende siguen al destino de seguridad predeterminado. Revisa en **Enruta -> Rutas** si la ruta antigua aún existe.

### El mismo evento parece caer en fracciones diferentes cada vez {#o-mesmo-evento-parece-cair-em-frações-diferentes-a-cada-momento}

Esto puede ocurrir cuando los eventos llegan sin un identificador propio — sin él, el sistema no logra distribuirlos de forma estable. Verifica que la integración de origen esté entregando un identificador para cada evento. Puedes inspeccionar un evento en la pantalla de búsqueda en **Detecta -> Consultas guardadas** para revisar los metadatos internos del evento.

## Próximos pasos {#próximos-passos}

- **¿Iniciar un cutover?** Empieza con 5% a 10% y haz seguimiento durante 15 minutos antes de subir.
- **¿Ver métricas de la ruta?** Ve a **Enruta -> Rutas** y abre la ruta.
- **¿Comparar dos destinos antes de publicar?** Usa la validación de ruta en **Enruta -> Rutas**. Consulta [Validar rutas antes de publicar](./routing-dry-run.md).
- **¿Entender el enrutamiento por completo?** Consulta [Enrutamiento por regla](./routing.md) y la [Visión general de salidas y enrutamiento](./overview.md).
