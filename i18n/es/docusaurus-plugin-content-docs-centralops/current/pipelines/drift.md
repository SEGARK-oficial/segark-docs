---
sidebar_position: 3
title: Campos nuevos detectados (drift)
description: Descubre campos que los proveedores empezaron a enviar y que el mapeo aún no aprovecha, mira muestras y marca cada uno como mapeado o ignorado.
---

# Campos nuevos detectados (drift)

CentralOps detecta automáticamente cuándo llega un evento con un campo que aún no está siendo aprovechado por tu regla de mapeo. Esos campos nuevos se reúnen en una lista para que decidas qué hacer con cada uno.

## Cuándo usar {#quando-usar}

- **El proveedor actualizó la integración.** Sophos (o Defender, NinjaOne, etc.) empezó a enviar campos nuevos en una actualización. Quieres saber cuáles son y si vale la pena incorporarlos a los eventos normalizados.
- **Sospechas que estás perdiendo contexto.** Una investigación quedó sin un dato que esperabas tener (por ejemplo, la confianza de la detección o el tipo de malware). La lista de campos nuevos muestra lo que está llegando pero aún no aparece en los eventos tratados.
- **Auditoría de completitud.** Antes de una revisión de conformidad, quieres confirmar que estás recolectando todos los campos relevantes de cada proveedor y que nada importante se marcó como ignorado por error.

## Qué es un "campo nuevo detectado" {#o-que-é-campo-novo-detectado}

Cuando llega un evento con un campo que tu regla de mapeo aún no usa, CentralOps registra ese campo como **nuevo detectado** en lugar de descartarlo silenciosamente.

Por qué importa: los campos no aprovechados quedan **invisibles** en el evento normalizado, aunque sean útiles. Ejemplos típicos:

- Confianza de la detección (ideal para priorizar y filtrar alertas).
- Tipo/familia del malware (contexto de la amenaza).
- Estado de remediación (si el archivo fue eliminado o puesto en cuarentena por el proveedor).

Si esos campos pasan desapercibidos, pierdes contexto que ya estaba disponible en el origen.

## Aislamiento entre organizaciones {#isolamento-entre-organizações}

La detección de campos nuevos está **aislada por organización**. Solo ves los campos nuevos de tu propia organización, y el mismo campo desconocido en organizaciones diferentes se trata como una entrada separada. No hay mezcla de datos entre clientes de un mismo proveedor.

## Dónde encontrarlo en la interfaz {#onde-encontrar-na-interface}

Accede al menú **Normaliza -> Drift**. El Dashboard (menú **Visión general -> Dashboard**) también suele destacar los campos nuevos en una tarjeta de resumen, con atajo a la pantalla completa.

La pantalla lista los campos detectados con la siguiente información:

| Columna | Descripción |
|--------|-----------|
| Campo | Ruta COMPLETA del campo recibido, incluyendo el anidamiento (ej.: `data.win.eventdata.logonType`, `rule.mitre.id`). La detección compara ruta por ruta, así que los campos nuevos dentro de estructuras ya mapeadas también aparecen. |
| Proveedor | Plataforma de origen (Sophos, Defender, etc.). |
| Tipo | Tipo inferido del valor (texto, número, verdadero/falso, lista o estructura anidada). |
| Conteo | Cuántas veces se vio el campo desde la primera observación (acumulado, sin ventana). Como la detección muestrea una fracción de los eventos, este conteo refleja los eventos muestreados — el volumen real es proporcionalmente mayor. |
| Visto por última vez | Fecha y hora del evento más reciente que trajo ese campo. |
| Valor de muestra | Una descripción del FORMATO del valor (`<ipv4>`, `<email>`, `<timestamp>`, `<string len=42>`), no el valor en sí. Es suficiente para elegir el campo OCSF de destino sin guardar datos del cliente. |
| Estado | Nuevo, ignorado o ya mapeado. |
| Acción | Ignorar o marcar como mapeado. |

## Qué se guarda como muestra {#o-que-é-guardado-como-amostra}

:::info[La muestra está enmascarada de forma predeterminada]
La columna **Valor de muestra** no guarda el valor recibido: guarda un **clasificador de formato** — `<ipv4>`, `<email>`, `<uuid>`, `<timestamp>`, `<path_win>`, `<sha256>`, `<string len=42>`. Eso es suficiente para que decidas a qué campo del evento normalizado apuntar ese dato, sin almacenar el dato del cliente.

Por qué importa la diferencia: un campo **no mapeado** es justamente donde caen el nombre de usuario, el host, la dirección IP, la ruta de archivo y la línea de comandos. Y el registro no es pasajero — la pantalla es visible para el perfil **Viewer** y el registro dura el plazo de retención (90 días de forma predeterminada).

Si tu organización tiene base legal para ver el contenido real, pide al administrador de la plataforma que ajuste `DRIFT_SAMPLE_VALUE_MODE`: `raw` guarda el valor real truncado a 200 caracteres, y `none` no guarda ninguna muestra. El valor predeterminado es `masked`, y el ajuste vale para toda la plataforma, no por organización.
:::

## Qué hacer con un campo nuevo {#o-que-fazer-com-um-campo-novo}

Cuando aparece un campo nuevo, tienes tres caminos.

### Opción A: ignorar el campo {#opção-a-ignorar-o-campo}

Úsala cuando el campo realmente es irrelevante (por ejemplo, un identificador interno del proveedor que no aporta a la investigación).

1. En la pantalla **Normaliza -> Drift**, localiza el campo.
2. Usa la acción de **ignorar** en la fila del campo.
3. El estado cambia a **ignorado** y el campo deja de aparecer en la lista de nuevos. Los datos originales siguen preservados, por si necesitas revisarlos después.

### Opción B: marcar como mapeado (ya tratado) {#opção-b-marcar-como-mapeado-já-tratado}

Úsala cuando ya ajustaste la regla de mapeo para aprovechar el campo y solo quieres sacarlo de la lista de pendientes.

1. Anota el campo que apareció en **Normaliza -> Drift**.
2. Ve al menú **Normaliza -> Mapeos** y abre la regla de mapeo del proveedor correspondiente.
3. En el editor de mapeo, incluye el campo deseado y guarda. CentralOps crea una nueva versión de la regla.
4. Vuelve a **Normaliza -> Drift** y usa la acción de **marcar como mapeado** en la fila del campo.
5. El estado pasa a **mapeado** y el campo sale de la lista de pendientes.

### Opción C: incluir el campo en los eventos normalizados {#opção-c-incluir-o-campo-nos-eventos-normalizados}

Úsala cuando el campo es importante y quieres que pase a aparecer en todos los eventos de aquí en adelante. El flujo es el mismo de la Opción B — el punto central es, en el editor de mapeo (**Normaliza -> Mapeos**), crear la regla que lleva el campo de origen a un campo del evento normalizado y guardar la nueva versión.

Después de guardar:

- Los eventos **nuevos** ya incluyen el campo.
- Para recuperar eventos antiguos que quedaron retenidos por falta de ese campo, reprocésalos desde la pantalla **Normaliza -> Cuarentena**. Consulta [Cuarentena](../operations/quarantine.md).

## Filtros disponibles {#filtros-disponíveis}

La pantalla **Normaliza -> Drift** permite filtrar la lista para enfocarte en lo que importa:

- **Por proveedor** — responde preguntas como "¿qué campos nuevos empezó a enviar Sophos?".
- **Por estado** — **nuevo** (visto pero aún no tratado), **ignorado** (decidiste descartarlo) o **mapeado** (ya lo incorporaste).
- **Por tipo** — texto, número, verdadero/falso, lista o estructura anidada.

## Acciones masivas {#ações-em-massa}

Cuando aparecen muchos campos nuevos a la vez (por ejemplo, tras una gran actualización del proveedor), filtra por proveedor y estado **nuevo** y aplica la acción a todos los campos seleccionados — ignorarlos todos de una vez, o marcarlos todos como mapeados si ya ajustaste las reglas de mapeo correspondientes.

:::note
La disponibilidad de las acciones masivas puede variar según la versión de la plataforma. Si no encuentras esos controles en la pantalla, trata los campos individualmente mediante la columna **Acción**.
:::

## Ejemplos de flujo {#exemplos-de-fluxo}

### El proveedor actualizó los campos enviados {#o-fornecedor-atualizou-os-campos-enviados}

1. Abre **Normaliza -> Drift**.
2. Filtra por proveedor (ej.: Sophos).
3. Revisa los campos nuevos e identifica cuáles son relevantes.
4. Para los relevantes, ajusta la regla en **Normaliza -> Mapeos** y guarda.
5. Marca esos campos como mapeados en la pantalla Drift.
6. Si hay eventos retenidos por falta de esos campos, reprocésalos en **Normaliza -> Cuarentena**.

### "¿Qué datos estoy perdiendo?" {#que-dados-estou-perdendo}

1. Abre **Normaliza -> Drift**.
2. Ordena por la columna **Conteo** (del más frecuente al menos frecuente).
3. Los campos de arriba son los candidatos más fuertes a incorporarse.
4. Decide campo por campo: ignorar o incluir en el mapeo.

### Auditoría de completitud {#auditoria-de-completude}

1. Abre **Normaliza -> Drift** y filtra por estado **ignorado**.
2. Revisa: ¿esos campos realmente son irrelevantes o solo faltó mapearlos?
3. Para los que faltan, ajusta la regla en **Normaliza -> Mapeos**.

## Retención de los registros {#retenção-dos-registros}

El plazo predeterminado es de **90 días por organización**. Pasado ese período **sin que el campo aparezca de nuevo**, el registro se elimina mediante la limpieza automática diaria. Si el campo vuelve a llegar después, se detecta otra vez como nuevo.

Ese plazo **no está fijado en el deploy**: es por organización y admite cualquier valor entre 1 y 3650 días. Todavía **no hay pantalla** para editarlo — hoy el ajuste lo hace el administrador mediante la API (`PATCH /api/organizations/{id}/retention`). Consulta [Retención de datos](../compliance/retention.md).

:::warning[Un campo que sigue llegando nunca expira]
El conteo del plazo parte de la columna **Visto por última vez**, y esa fecha se reescribe en cada nueva ocurrencia del campo. Es decir: mientras el proveedor siga enviando el campo, el registro se renueva indefinidamente y nunca vence. Solo desaparece después de que pasa el plazo completo **sin** que el campo aparezca ninguna vez.

Consecuencia práctica: un campo recurrente mantiene guardado por tiempo indeterminado lo que haya en la columna **Valor de muestra**. Por eso la muestra viene enmascarada de forma predeterminada.
:::

## Próximos pasos {#próximos-passos}

- **¿Ajustar una regla de mapeo?** Consulta [Mappings](../normalization/overview.md).
- **¿Muchos eventos retenidos?** Consulta [Solución de problemas de normalización](../normalization/troubleshooting.md).
- **¿Reprocesar eventos retenidos?** Consulta [Cuarentena](../operations/quarantine.md).
- **¿Cambiar por cuánto tiempo se guardan los registros?** Consulta [Retención de datos](../compliance/retention.md).
