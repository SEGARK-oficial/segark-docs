---
sidebar_position: 8
title: "Los eventos con redacción de PII no llegan al destino"
description: Por qué los eventos de una ruta con redacción de PII no llegan al destino y van al destino predeterminado o a la cola de reenvío, y cómo encontrar la causa y resolverlo.
---

# Los eventos con redacción de PII no llegan al destino

Algunas rutas eliminan o enmascaran datos sensibles (e-mail, IP, documentos) antes de enviar los eventos a un destino externo: es la **redacción de PII**. Viene **activada de fábrica**: en una instalación normal, una ruta con reglas de redacción aplica la redacción y entrega al destino configurado, como se espera.

Para proteger el dato, la plataforma trabaja en modo "a prueba de fallos": si la ruta tiene redacción configurada pero la plataforma **no puede garantizar** que se aplicará, los eventos **no** salen hacia el destino externo. En lugar de arriesgarse a filtrar un dato sensible en claro, desvía esos eventos al **destino marcado como predeterminado** de la organización (cualquier destino puede tener ese rol; ya no es un Wazuh interno fijo). Si la organización no tiene ningún destino predeterminado, los eventos van a la **cola de reenvío** con el motivo "sin ruta", donde son visibles y reprocesables. Este comportamiento es intencional y no es lo que hay que arreglar; lo que necesitas descubrir es **por qué** falló la garantía.

Hay dos causas posibles, y no tienen el mismo peso:

| Causa | Qué significa |
|---|---|
| La **especificación de redacción de la ruta** no pudo interpretarse | Rara, porque las puertas normales ya la bloquean: la validación es del propio contrato de la API (vale para la pantalla, para llamadas directas y para el MCP) y la importación de un paquete de configuración rechaza el paquete completo antes de tocar la base de datos. Validar y aplicar son la **misma** función, así que una spec que pasa al guardar se aplica en producción. Quedan la escritura directa en la base de datos, datos anteriores a la existencia de la validación, o un registro corrupto. |
| Alguien **desactivó explícitamente** la redacción en el deploy, con `PII_REDACTION_ENABLED=false` | Excepcional. La clave nace **activada**; para llegar a ese estado alguien tuvo que cambiarla a propósito. No asumas que es el estado normal de tu entorno: confírmalo. |

:::warning[Cualquiera de las dos causas tumba el enrutamiento de toda la organización]
Las dos terminan en el mismo punto del código: la ruta no compila, y la plataforma descarta por completo la lista de rutas de esa organización. **Todas** las rutas se detienen (incluso las que no tienen ninguna redacción) y todo el tráfico de la organización va al destino predeterminado.

Por eso el síntoma es "varios destinos dejaron de recibir al mismo tiempo", y no "una ruta se detuvo". Y por eso **el síntoma por sí solo no dice cuál de las dos causas es**: el desvío masivo tiene exactamente la misma cara en ambos casos. Quien discrimina es el paso 1: preguntar al administrador si la variable fue desactivada.
:::

En la práctica, notas eventos que "desaparecen" del destino externo y aparecen en el destino predeterminado. No hubo pérdida de datos: fue la protección actuando. Esta página te ayuda a identificar y resolver esa situación desde la interfaz.

## Cuándo usar {#quando-usar}

- **Los eventos dejaron de llegar a un destino externo** (un SIEM de terceros, un data lake, etc.) que sabes que está configurado, pero siguen apareciendo en el destino predeterminado de la organización.
- **Acabas de configurar la redacción de PII** en una ruta y los eventos no están llegando al destino esperado.
- **No puedes guardar una ruta** con reglas de redacción porque la pantalla muestra un error de validación.
- **Aparecen picos en el contador de desvío (fallback)** en el Dashboard justo después de un cambio de configuración o una ventana de mantenimiento.

## Síntoma 1: los eventos no llegan al destino externo, pero llegan al destino predeterminado {#sintoma-1-eventos-não-chegam-ao-destino-externo-mas-chegam-ao-destino-padrão}

Los eventos de una ruta con redacción de PII dejan de aparecer en el destino externo y pasan a aparecer en el destino marcado como predeterminado de la organización (o en la cola de reenvío, si no hay uno).

### Qué verificar {#o-que-verificar}

**1. Confirma que la ruta tiene redacción de PII configurada**

1. Abre el menú **Enruta → Rutas**.
2. Localiza la ruta esperada y abre su detalle.
3. Busca la sección de redacción de PII. Si hay reglas listadas (por ejemplo, enmascarar el e-mail del usuario o eliminar un campo de documento), la ruta **tiene** redacción configurada.

**2. Confirma el desvío en el Dashboard**

1. Abre el menú **Visión general → Dashboard**.
2. Localiza la información de enrutamiento y el contador de eventos desviados al destino interno predeterminado.
3. Si ese contador está **creciendo en los últimos minutos**, es señal de que eventos de una ruta con redacción están siendo desviados: exactamente el comportamiento "a prueba de fallos" descrito arriba.

**3. Mira si el desvío afecta solo a esa ruta o a todas**

Comprueba si los otros destinos externos siguen recibiendo. Si **todos** se detuvieron al mismo tiempo, confirmaste que el enrutamiento de la organización cayó por completo, pero **eso no dice cuál de las dos causas fue**: la variable desactivada y la spec inválida producen el mismo desvío masivo. Solo después de descartar la variable en el paso 1 tiene sentido buscar la ruta con la redacción modificada más recientemente, en el historial de **Enruta → Rutas**.

### Cómo resolver {#como-resolver}

#### Paso 1: confirma con el administrador si la redacción fue desactivada en el deploy {#passo-1-confirme-com-o-administrador-se-a-redação-foi-desligada-no-deploy}

Este es el **primer** ítem a descartar, porque es rápido y porque es el estado excepcional: `PII_REDACTION_ENABLED` nace activada. Pregunta al administrador de la plataforma, con estas palabras, si **alguien configuró `PII_REDACTION_ENABLED` en `false`** en el entorno.

- **Si la respuesta es sí**, esa es la causa. Y el alcance es mayor de lo que parece: basta que **una** ruta de la organización tenga redacción configurada para que **todas** sus rutas se detengan (las que tienen redacción y las que no) y todo el tráfico caiga en el destino predeterminado mientras la clave esté desactivada. La corrección es reactivarla (o quitar la variable, ya que el valor predeterminado es activada), lo que exige un nuevo deploy.
- **Si la respuesta es no** (el caso más común), la clave está activada y el desvío viene de la especificación de redacción de alguna ruta. Pasa al paso 2.

> La definición de esta variable de entorno la hace el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.

#### Paso 2: busca la ruta con la especificación de redacción problemática {#passo-2-procure-a-rota-com-a-especificação-de-redação-problemática}

1. En **Enruta → Rutas**, lista las rutas que tienen reglas de redacción de PII.
2. Mira el **historial** de cada una e identifica cuál se modificó por última vez, sobre todo si el cambio vino de fuera de la pantalla (importación de un paquete de configuración, llamada de API, carga inicial). La pantalla rechaza una especificación inválida al guardar; son las otras puertas de entrada las que producen el problema.
3. Abre la ruta sospechosa y **guarda la especificación de redacción de nuevo desde la pantalla**. La validación se ejecuta al guardar y señala la regla fuera de formato; la tabla del Síntoma 2 lista los errores más comunes.
4. Si prefieres volver al estado anterior, **restaura una versión del historial**. La restauración revalida la ruta antes de aplicarla (destinos, especificación de redacción y clave de supresión), así que una versión antigua que ya era inválida se rechaza en lugar de volver a poner la ruta rota en producción.

#### Si necesitas escalar {#se-precisar-escalar}

Al hablar con el administrador, informa:

- El **nombre de la ruta** afectada (visible en **Enruta → Rutas**).
- El **destino** que debería recibir los eventos.
- El **conteo de eventos desviados** observado en el Dashboard y desde cuándo viene subiendo.
- Si el desvío afecta a **una ruta o a todas** las rutas de la organización.

Corregida la causa, los **eventos nuevos** vuelven a seguir la ruta normalmente y a llegar al destino externo.

> **Los eventos que ya fueron desviados** quedaron guardados de forma segura en el destino predeterminado de la organización (o en la cola de reenvío, si no hay uno); no se perdieron. El reenvío de esos eventos antiguos al destino correcto es un procedimiento de auditoría que debe conducir el equipo de la plataforma, y no una acción inmediata en la interfaz.

## Síntoma 2: la ruta no se guarda por una regla de redacción inválida {#sintoma-2-a-rota-não-salva-por-causa-de-uma-regra-de-redação-inválida}

Al crear o editar una ruta con redacción de PII, la pantalla muestra un error de validación y no permite guardar.

### Qué verificar {#o-que-verificar-1}

La plataforma valida las reglas de redacción **antes** de guardar, así que el error indica que alguna regla está fuera del formato aceptado. Los motivos más comunes son:

| Problema | Cómo corregirlo |
|----------|---------------|
| La regla apunta a un campo de uso interno del evento | Apunta la regla solo a campos de datos del evento (el contenido bruto o normalizado), nunca a los metadatos internos del evento. |
| La regla apunta al evento completo, y no a un campo específico | Indica el campo exacto a redactar (por ejemplo, el e-mail del usuario), no el evento como un todo. |
| La acción elegida no está soportada | Usa una de las acciones disponibles: enmascarar, generar hash, mostrar parcialmente o eliminar el campo. |
| Parámetros numéricos inválidos | Al enmascarar con tamaño fijo, usa un número entero positivo. Al mostrar parcialmente, define cuántas partes conservar (inicio y/o final). |

### Cómo resolver {#como-resolver-1}

1. Ajusta la regla señalada en el mensaje de error según la tabla de arriba.
2. Guarda de nuevo. Si aún hay error, el mensaje indicará la siguiente regla a corregir.

## Síntoma 3: el evento llega al destino con la marca de redacción aplicada {#sintoma-3-o-evento-chega-ao-destino-com-a-marca-de-redação-aplicada}

Un evento aparece en el destino trayendo, junto con él, una lista de las redacciones que se le aplicaron (por ejemplo, indicando que el e-mail fue enmascarado y que un campo de documento fue eliminado).

### Cómo resolver {#como-resolver-2}

Esto es **esperado y correcto**; no se necesita ninguna acción.

- El evento fue redactado según las reglas de la ruta.
- La lista de redacciones aplicadas sirve como registro de auditoría (muestra exactamente qué se enmascaró o eliminó).
- El destino recibe la versión reducida del evento, sin los datos sensibles originales.

## Cómo evitar el problema {#como-evitar-o-problema}

Antes de poner en producción una ruta con redacción de PII:

- **Crea y edita la redacción siempre desde la pantalla** de creación/edición de la ruta (consulta el Síntoma 2). La pantalla valida antes de guardar; es el camino que no deja pasar una especificación inválida. Cuando la ruta venga de una importación de paquete de configuración o de una llamada de API, ábrela después en la pantalla y guarda una vez para confirmar que es válida.
- **Prueba con un volumen pequeño** usando el modo canario de la ruta (una fracción baja del tráfico), en **Enruta → Rutas**, antes de dirigir todo el flujo.
- **Sigue el Dashboard** en **Visión general → Dashboard** para confirmar que los eventos están llegando al destino y que el contador de desvío no está subiendo.

> La redacción de PII viene activada por defecto. Si aun así quieres confirmar que nadie la desactivó en tu entorno (`PII_REDACTION_ENABLED=false`), pídeselo al administrador de la plataforma: es una variable definida en el deploy, fuera de la interfaz.

## Cuándo escalar {#quando-escalar}

Si el problema continúa después de las verificaciones anteriores, reúne la información visible en la interfaz y envíala al administrador de la plataforma o a soporte:

- El **nombre de la ruta** afectada (en **Enruta → Rutas**).
- El **destino** que debería recibir los eventos.
- El **conteo de eventos desviados** que muestra el Dashboard y hace cuánto viene creciendo.
- El **mensaje de error mostrado en pantalla**, si el problema es al guardar la ruta (Síntoma 2).
- La respuesta del administrador sobre `PII_REDACTION_ENABLED` (activada, que es el valor predeterminado, o desactivada en el deploy).

Con esa información, el equipo de la plataforma puede separar los dos escenarios: una clave desactivada en el entorno, que se resuelve reactivándola en el deploy, o una especificación de redacción que la plataforma no puede interpretar, que se resuelve en la propia ruta.

## Páginas relacionadas {#páginas-relacionadas}

- [Rutas y enrutamiento](../outputs/routing.md)
- [Eventos desviados al Wazuh interno](../runbooks/dispatcher.md)
