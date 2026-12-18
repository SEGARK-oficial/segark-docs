---
sidebar_position: 3
title: Cuarentena
description: "Triaje de los eventos que fallaron en la validación o en el mapeo: ve el error exacto, corrige la regla y reprocesa, o descarta el ruido en masa."
---

# Cuarentena

La pantalla de **Cuarentena** reúne los eventos que la plataforma no pudo procesar, porque llegaron malformados, perdieron un campo obligatorio o chocaron con una regla de mapeo desactualizada. En lugar de descartar esos eventos silenciosamente, CentralOps los guarda aquí para que decidas qué hacer: descartar lo que es ruido o reprocesar después de corregir la regla de mapeo.

La Cuarentena está en el menú **Normaliza -> Cuarentena**.

:::note[Quién puede actuar]
Cualquier persona con acceso de lectura puede ver la cola y abrir los detalles de un evento. Las acciones de descartar y reprocesar exigen permiso de operación. Si los botones aparecen deshabilitados para ti, habla con el administrador de la plataforma.
:::

## Cuándo usar {#quando-usar}

- **Un proveedor cambió el formato de los eventos.** De repente decenas de eventos del mismo proveedor (por ejemplo, Sophos) caen en cuarentena con el mismo error de "campo obligatorio ausente". Usas la Cuarentena para confirmar el cambio, ajustar la regla de mapeo y reprocesar el lote.
- **Investigar una caída en el volumen de un destino.** El equipo nota que los eventos de un proveedor dejaron de llegar al SIEM. La Cuarentena muestra si están siendo bloqueados en la validación y cuál es el error exacto.
- **Limpiar ruido conocido.** Un proveedor envía eventos de prueba o paquetes corruptos que nunca deberían normalizarse. Filtras por proveedor y descartas el lote de una vez.

## Qué va a cuarentena {#o-que-vai-para-quarentena}

Un evento va a cuarentena cuando no pasa alguna etapa de validación:

| Situación | Qué significa |
| --- | --- |
| Fallo de lectura | El evento llegó corrupto o con formato inválido (JSON roto, codificación errónea) y la plataforma no pudo interpretarlo. |
| Campo obligatorio ausente | La regla de mapeo espera un campo que no vino en el evento (por ejemplo, fecha/hora o severidad). |
| Valor inválido | Un campo vino con un tipo o valor que la regla no acepta (por ejemplo, texto donde se esperaba un número, o una severidad fuera de la lista permitida). |
| Integración no reconocida | El evento llegó de una integración que fue eliminada o que aún no se sincronizó con la plataforma. |

Los eventos que pasan la validación **no** van a cuarentena: siguen directo a la normalización y, a continuación, se envían a los destinos configurados.

## La cuarentena no es lo mismo que la cola de reenvío {#quarentena-não-é-o-mesmo-que-fila-de-reenvio}

Son dos situaciones diferentes, en puntos diferentes del camino del evento:

| | Cuarentena | Cola de reenvío (por destino) |
| --- | --- | --- |
| **Dónde está** | Menú **Normaliza -> Cuarentena** | Menú **Enruta -> Destinos**, dentro de cada destino |
| **Qué pasó** | El evento **no pudo salir** de la plataforma: falló en la lectura, normalización o validación. | El evento se procesó y se envió, pero un **destino específico rechazó** la entrega (conexión caída, formato incompatible, destino temporalmente protegido). |
| **Cómo resolver** | Descartar el evento o corregir la regla de mapeo y reprocesar. | Reenviar el evento al destino cuando vuelva a funcionar. |

Resumen: **cuarentena** = el evento no salió de la plataforma. **Cola de reenvío** = el evento salió, pero el destino no lo aceptó.

La cola de reenvío se describe en [Destinos y Enrutamiento](../outputs/destinations.md). El resto de esta página trata de la cuarentena.

## Cómo hacer el triaje {#como-fazer-a-triagem}

### Paso 1 — Abrir la Cuarentena {#passo-1--abrir-a-quarentena}

Ve al menú **Normaliza -> Cuarentena**. La lista muestra, para cada evento:

- Cuándo se recibió.
- De qué proveedor / integración vino.
- Una descripción corta del error.
- Las acciones disponibles.

### Paso 2 — Abrir y revisar el detalle {#passo-2--abrir-e-revisar-o-detalhe}

1. Haz clic en un evento para expandir los detalles.
2. Mira el contenido original del evento, exactamente como lo envió el proveedor.
3. Lee el error específico (por ejemplo, "campo obligatorio 'timestamp' ausente" o "valor inválido en el campo 'severity'").
4. Decide: ¿es un problema en tu regla de mapeo (algo a corregir) o una anomalía del proveedor (ruido a descartar)?

### Paso 3 — Elegir la acción {#passo-3--escolher-a-ação}

**Descartar** — para eventos que son ruido y nunca deberían normalizarse.

- Úsalo cuando el proveedor envió un evento malformado, un evento de prueba, o cuando el campo faltó por un cambio del propio proveedor que no quieres tratar.
- El evento sale de la cola y no se reprocesa ni se envía a ningún destino.

**Reprocesar** — para eventos que fallaron por una regla de mapeo y que ya corregiste.

- Requisito previo: tú (o alguien del equipo) ya ajustó la regla de mapeo en la pantalla **Normaliza -> Mapeos**.
- El evento vuelve al procesamiento en segundo plano, se normaliza de nuevo con la regla actualizada y sigue a los destinos configurados.

### Paso 4 — Confirmar que funcionó {#passo-4--confirmar-que-funcionou}

Después de reprocesar:

- **Funcionó:** el evento desaparece de la cuarentena y se entrega a los destinos.
- **Falló de nuevo:** el evento vuelve a la cuarentena con un nuevo error. Vuelve al paso 2.
- **Se entregó, pero un destino lo rechazó:** el evento aparece en la cola de reenvío de ese destino (menú **Enruta -> Destinos**).

## Corregir la regla de mapeo y reprocesar {#corrigir-a-regra-de-mapeamento-e-reprocessar}

El caso más común es un evento que falló porque el proveedor pasó a enviar un campo con otro nombre. El flujo de punta a punta es:

1. En la **Cuarentena**, abre el evento y lee el error (por ejemplo, "campo obligatorio 'severity' ausente").
2. Mira el contenido original del evento. Supón que trae la severidad en un campo llamado `alert_level` en lugar de `severity`.
3. Ve al menú **Normaliza -> Mapeos** y abre la regla del proveedor correspondiente.
4. En el editor de mapeo, apunta el campo de severidad a `alert_level` y guarda una nueva versión de la regla.
5. Vuelve a la **Cuarentena**, abre el evento y haz clic en reprocesar.
6. Tras unos segundos, el evento sale de la cuarentena y se envía normalmente.

:::tip
El editor de mapeo es un formulario guiado en la pantalla **Mapeos**; no necesitas escribir código suelto aquí. Para detalles sobre cómo armar y probar una regla, consulta la página de [Mapeos](../normalization/overview.md). Prueba siempre el ajuste reprocesando **un** evento antes de aplicarlo a un lote entero.
:::

## Filtros {#filtros}

Usa los filtros para enfocarte en el triaje que importa en el momento.

- **Por proveedor / integración:** muestra solo los eventos de un proveedor (por ejemplo, "todos los errores de Sophos de esta mañana").
- **Por tipo de error:** fallo de lectura, campo obligatorio ausente, valor inválido o integración no reconocida.
- **Por fecha:** últimas 24 horas (predeterminado), últimos 7 días o un intervalo personalizado.

## Acciones en masa {#ações-em-massa}

Cuando hay muchos eventos del mismo tipo (por ejemplo, un cambio de proveedor que tumbó un lote entero):

1. Filtra por el proveedor o tipo de error.
2. Selecciona los eventos y usa la acción en masa de **descartar** para limpiar ruido, o de **reprocesar** después de corregir la regla de mapeo.

Empieza siempre validando con un único evento antes de reprocesar cientos.

## Ejemplos de triaje {#exemplos-de-triagem}

### Un proveedor cambió el formato de los eventos {#um-fornecedor-mudou-o-formato-dos-eventos}

**Síntoma:** muchos eventos del mismo proveedor en cuarentena con el error "campo X ausente".

1. Abre tres eventos diferentes y compara el contenido original: busca un campo nuevo que antes no existía, o un campo que desapareció.
2. Ve al menú **Normaliza -> Mapeos**, abre la regla del proveedor y ajusta el campo afectado.
3. Reprocesa **un** evento para confirmar.
4. Si funcionó, vuelve a la Cuarentena y reprocesa el lote en masa.

### Falsos positivos de validación {#falsos-positivos-de-validação}

**Síntoma:** eventos en cuarentena con error de valor inválido, pero el campo tiene un valor que parece legítimo.

1. Abre el evento y compara el valor original con lo que espera la regla (por ejemplo, el evento trae la severidad como texto, pero la regla espera un número).
2. En **Mapeos**, ajusta la regla para convertir el campo al formato esperado.
3. Reprocesa el evento y confirma.

### Campo obligatorio faltante {#campo-obrigatório-faltando}

**Síntoma:** error "campo obligatorio 'timestamp' ausente".

1. Si el campo existe en el evento original con otro nombre, apunta la regla a ese nombre en **Mapeos**.
2. Si el proveedor realmente no envía el campo, configura en la regla un valor predeterminado para él.
3. Reprocesa y confirma.

## Observaciones {#observações}

- **La cuarentena no es un descarte definitivo.** Siempre puedes reprocesar un evento después de corregir la regla.
- **Todo queda registrado.** Cada descarte y cada reprocesamiento quedan en el historial, con quién lo hizo y cuándo.
- **Retención.** Los eventos permanecen en la cuarentena por un período limitado y después se eliminan automáticamente. El tiempo exacto de retención lo define el equipo de infraestructura al momento del deploy. Si necesitas cambiarlo, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿Están cayendo muchas cosas en la cuarentena?** Consulta [Solución de problemas en Mapeos](../normalization/troubleshooting.md).
- **¿Necesitas ajustar una regla de mapeo?** Consulta [Mapeos](../normalization/overview.md).
- **¿Quieres entender a dónde van los eventos después de normalizados?** Consulta [Destinos y Enrutamiento](../outputs/destinations.md) y [Configurar Rutas](../outputs/routing.md).
