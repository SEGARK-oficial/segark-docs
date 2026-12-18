---
sidebar_position: 3
title: Detecciones
description: "Triaje de alertas de scheduled queries, búsquedas en vivo y correlaciones: severidad OCSF, estado abierto, reconocido o cerrado y supresión de ruido."
---

# Detecciones

La pantalla **Detecciones** muestra alertas durables generadas por búsquedas de seguridad (scheduled queries y correlaciones cross-source). Cada alerta aquí es un registro consultable, con estado de triaje (abierto, reconocido o cerrado) y supresión automática de ruido. A diferencia de los eventos en bruto de recolección (que se buscan en la [búsqueda de eventos](./search.md)), las Detecciones son análisis de primera clase, producidos por el motor de IA y las reglas que configures.

Para acceder, usa el menú **Detecta → Detecciones**.

**Quién puede verla:** todos los perfiles autenticados, con alcance por organización. Solo **Operator y superiores** pueden cambiar el estado (triaje).

## Cuándo usarla {#quando-usar}

- **Revisar los análisis activos del motor.** Las alertas Critical y High aquí son resultado de correlaciones o búsquedas programadas: prioriza por las detecciones abiertas.
- **Triaje: reconocer y cerrar.** Al investigar una alerta, reconócela para avisar al equipo que se está atendiendo; ciérrala cuando se resuelva.
- **Auditar supresiones.** La plataforma agrupa detecciones repetidas (mismo origen, misma ventana) en una sola alerta con el count incrementado: revisa el `count` para ver si hay spam.
- **Rastrear orígenes.** Ve si la detección vino de una query programada, una búsqueda en vivo o una regla de correlación. Las detecciones de correlación muchas veces señalan patrones multifuente y, por ahora, solo surgen después de ejecutar una búsqueda federada.

## Orígenes de una detección {#origens-de-uma-detecção}

| Origen | Qué significa |
|--------|-----------------|
| **Scheduled Query** | Una búsqueda que se ejecuta en un intervalo fijo (diaria, cada hora) y emite una alerta cuando encuentra una coincidencia. |
| **Live Query** | Una búsqueda disparada manualmente por el operador (on-demand) mediante la "Búsqueda federada" que generó una alerta. |
| **Correlation** | Una regla de correlación que evaluó los resultados de una búsqueda federada concluida y detectó un patrón de riesgo. En **Beta**: la evaluación no es continua; ocurre solo al final de una búsqueda federada. Consulta [Reglas de correlación](./correlation-rules.md). |

## Severidad (OCSF) {#severidade-ocsf}

La severidad sigue el estándar OCSF (Open Cybersecurity Schema Framework):

| Nivel | Significado |
|-------|-------------|
| **Critical (5)** | Falla de seguridad confirmada, ataque en curso o pérdida de control. Acción inmediata. |
| **High (4)** | Patrón de riesgo bien definido, evidencia sólida. Investigar en las próximas horas. |
| **Medium (3)** | Comportamiento sospechoso, pero sin confirmación. Investigar cuando haya tiempo. |
| **Low (1–2)** | Actividad anómala o informativa. Útil para trend analysis. |

## Permisos necesarios {#permissões-necessárias}

| Acción | Quién puede hacerla |
|------|-----------------|
| **Ver Detecciones** | Todos los perfiles autenticados (con alcance por organización). |
| **Triaje (Ack/Cerrar/Reabrir)** | Operator o superior (el mismo permiso de **QUERY_RUN**: ejecutar búsquedas en vivo). |

:::note[¿Error 403 al hacer triaje?]
Si recibes el error "acceso denegado" al intentar cambiar el estado de una detección, tu perfil es Viewer. Pide a un Operator que la marque como reconocida/cerrada, o solicita al administrador la promoción a Operator.
:::

## La pantalla {#a-tela}

### Filtros disponibles {#filtros-disponíveis}

| Filtro | Cómo funciona |
|--------|---------------|
| **Estado** | Abierta, Reconocida (Ack) o Cerrada. Elige uno o más para refinar. |
| **Severidad** | Critical, High, Medium, Low. Filtra por las que más importan ahora. |
| **Origen** | Scheduled Query, Live Query o Correlation. |
| **Fecha** | Últimas 24 h, 7 días, 30 días o intervalo personalizado. |

### Columnas de la lista {#colunas-da-lista}

| Columna | Qué muestra |
|--------|-------------|
| **Estado** | Abierta (●), Reconocida (◐), Cerrada (✓). |
| **Severidad** | Nivel de riesgo, con color destacado. |
| **Título** | Resumen de lo que se detectó (ej.: "5 intentos fallidos en 1 h"). |
| **Origen** | Scheduled Query, Live Query o Correlation. |
| **Count** | Cuántas veces la misma detección (mismo `dedup_key`) reincidió. En detecciones de **correlación**, cuenta **ejecuciones de la regla**, no eventos correlacionados; consulta [Deduplicación y supresión](#deduplicação-e-supressão). |
| **Primera vista** | Cuándo se registró el primer evento del grupo. |
| **Última vista** | Cuándo se agregó al grupo la detección más reciente. |

## Deduplicación y supresión {#deduplicação-e-supressão}

Las detecciones con el **mismo ``dedup_key``** (origen, campo clave) dentro de la **misma ventana de supresión** (predeterminado: 3600 segundos = 1 hora) se agrupan en una sola alerta.

**Ejemplo:** una query se dispara 5 veces para el mismo usuario a lo largo de 50 minutos. En lugar de 5 alertas, ves 1 alerta con `count=5` y `last_seen` actualizado.

Beneficio: reduce el ruido y evita que cierres la misma alerta varias veces.

:::caution[`count` cuenta reincidencias, no eventos]
El `count` se incrementa en **1 con cada nueva ocurrencia de la misma detección**; es decir, cada vez que el origen reincide en ese `dedup_key`. **No** es el número de eventos que componen el patrón.

Esto importa especialmente en las detecciones de **correlación**: allí el `count` refleja **cuántas veces se ejecutó la regla y volvió a coincidir en esa clave** (una vez por búsqueda federada concluida), y no cuántos eventos se correlacionaron. Una regla "10 fallas de SSH desde la misma IP" que coincidió una sola vez aparece con `count=1`, no `count=10`. Para saber cuántos eventos formaron el patrón, abre el detalle de la detección y mira los eventos, no la columna Count.
:::

## Paso a paso {#passo-a-passo}

### Ver las detecciones abiertas del día {#ver-detecções-abertas-do-dia}

1. En el menú, abre **Detecta → Detecciones**.
2. Filtra **Estado** = Abierta.
3. Filtra **Fecha** = Últimas 24 h.
4. Confirma. La lista muestra solo las detecciones abiertas recientes.

### Reconocer una detección (Ack) {#reconhecer-uma-detecção-ack}

1. Localiza la detección en la lista.
2. Abre el detalle o usa la acción **Reconocer**.
3. El estado cambia a **Reconocida**: avisa al equipo que estás investigando.

### Cerrar una detección {#fechar-uma-detecção}

1. Cuando termines la investigación, abre el detalle de la detección.
2. Usa la acción **Cerrar**.
3. La detección cambia a **Cerrada**. Si se dispara de nuevo (fuera de la ventana de supresión), aparece una nueva alerta.

### Reabrir una detección {#reabrir-uma-detecção}

1. Si la investigación no resolvió el problema, abre la detección cerrada.
2. Usa la acción **Reabrir**.
3. El estado vuelve a **Abierta**.

### Detalle de una detección {#detalhe-de-uma-detecção}

Haz clic en la alerta para ver:

- **Severidad** — nivel de riesgo.
- **Estado** — Abierta / Reconocida / Cerrada.
- **Origen** — qué query o correlación la generó.
- **Regla** — nombre de la regla de correlación (si aplica).
- **Conteo** — cuántas veces reincidió la detección (ejecuciones que volvieron a coincidir, no eventos).
- **Primera/Última vista** — intervalo del grupo.
- **Dedup key** — clave de deduplicación (interno; útil para debug).

## Casos de uso rápidos {#casos-de-uso-rápidos}

| Pregunta | Cómo responderla |
|----------|----------------|
| ¿Tengo alertas Critical para hacer triaje? | Filtra Severidad = Critical y Estado = Abierta. Haz clic en cada una para investigar. |
| ¿Qué tema está generando más alertas? | Filtra por Origen (ej.: Scheduled Query) y mira la distribución. |
| ¿Es un falso positivo? | Filtra por regla/origen y ve si aparecen repetidamente muchas alertas parecidas. Si es así, revisa la regla con un Engineer. |
| ¿Cómo veo el evento que originó la detección? | Abre el detalle. Si hay un enlace a un evento (Search Result), haz clic para ver los datos en bruto. |

## Qué esperar (y límites) {#o-que-esperar-e-limites}

- **Solo triaje aquí.** Esta pantalla sirve para reconocer y cerrar alertas de análisis. No es el lugar para investigar eventos en bruto: usa la [búsqueda de eventos](./search.md) para datos completos.
- **Dedup inteligente.** Las alertas con el mismo patrón (dedup_key) en un intervalo corto se agrupan. Después de la ventana de supresión (predeterminado 1 hora), una nueva alerta de la misma regla es legítima.
- **Retención.** Las detecciones se almacenan de forma durable. Los eventos muy antiguos pueden no aparecer en búsquedas rápidas: usa la [búsqueda de eventos](./search.md) o los destinos configurados para el historial a largo plazo.

## Próximos pasos {#próximos-passos}

- **¿Investigar la raíz de una alerta?** Busca en el destino los eventos de recolección que generaron la detección. Consulta [dónde buscar eventos](./search.md).
- **¿Crear o editar reglas de correlación?** Ve a **Detecta → Correlación** (visible solo para Engineer y superiores).
- **¿Ejecutar una búsqueda on-demand?** Ve a **Detecta → Búsqueda federada** ([Búsqueda federada](./federated-search.md)).
