---
sidebar_position: 11
title: "Redis lleno: estado de control"
description: Qué guarda Redis de CentralOps como estado de control, por qué no crece con el volumen de eventos y qué hacer cuando empieza a expulsar claves.
---

# Redis lleno: estado de control

El Redis de CentralOps guarda solo **estado de control**: cursores de recolección en
caché, bloqueos, tokens OAuth, estado del interruptor (circuit breaker) de cada destino, límites de tasa,
supresión por firma y contadores de observabilidad. Ningún evento se guarda en él.

Hasta la versión anterior al ADR-0018 Onda 5, el filtro de duplicados escribía una
clave por evento en Redis, y eso era lo que llenaba la memoria con volumen alto. Ese
filtro ahora corre en memoria, dentro del procesador de eventos, y Redis dejó
de crecer con la tasa de eventos.

## Cuándo usarlo {#quando-usar}

- Se disparó la alerta **CentralOpsDedupeEvicting** (el nombre viene de la época del filtro
  antiguo; hoy indica cualquier expulsión).
- Redis está cerca del límite de memoria.

## Qué ocurre cuando no cabe {#o-que-acontece-quando-não-cabe}

El Redis de caché usa la política `volatile-lru`: al alcanzar el límite, borra
claves con plazo de vencimiento para liberar espacio. Eso puede tumbar un token
OAuth en caché (la próxima recolección pide otro), soltar un bloqueo antes de tiempo (dos
ciclos del mismo stream pueden correr juntos) u olvidar el estado de un interruptor.
Nada de eso pierde eventos, pero genera trabajo repetido y ruido.

## Qué hacer {#o-que-fazer}

### 1. Revisa qué está ocupando espacio {#1-confira-o-que-está-ocupando}

```bash
redis-cli -a "$REDIS_PASSWORD" DBSIZE
redis-cli -a "$REDIS_PASSWORD" INFO memory | grep -E "used_memory_human|maxmemory_human"
redis-cli -a "$REDIS_PASSWORD" INFO stats | grep evicted_keys
redis-cli -a "$REDIS_PASSWORD" --scan --pattern 'dedupe:*' | head
```

Las claves `dedupe:*` son residuo de la versión anterior: expiran solas en hasta
24 horas después de la actualización. Si la memoria baja en ese plazo, no hay nada más que
hacer.

### 2. Aumenta el límite de memoria {#2-aumente-o-limite-de-memória}

Si la expulsión continúa sin claves `dedupe:*`, ajusta `REDIS_MAXMEMORY` en el `.env` y
confirma que el límite del contenedor (`deploy.resources.limits.memory`) sea mayor que
él.

:::note[El broker está en otra instancia]
La programación y la cola de tareas están en un Redis separado (`redis-control`), con
una política que **nunca** borra datos. La presión de memoria de la caché no afecta al
programador.
:::

## Duplicados en el destino {#duplicatas-no-destino}

El filtro de duplicados recuerda los eventos de la última hora (hasta 200 mil por
partición del tópico `raw`; ajústalo con `RAW_DEDUPE_WINDOW_SECONDS` y
`RAW_DEDUPE_WINDOW_MAX_IDS`). Un evento recolectado de nuevo después de ese plazo, o releído
justo después de que un procesador se reinició, puede llegar dos veces al destino. La
entrega es "al menos una vez"; consulta las garantías en
[Arquitectura](../concepts/architecture.md).

## Próximos pasos {#próximos-passos}

- [Latencia alta](./slo-burn.md) — cuando los datos llegan con retraso.
- [Cola de reenvío y entrega](./dlq-and-destination-delivery.md) — qué ocurre
  con el evento que no pudo entregarse.
