---
sidebar_position: 2
title: Filtro de recolección
description: "Restringe la consulta al proveedor en lugar de descartar en el enrutamiento: qué ahorra el filtro de recolección, qué cuesta en fidelidad y cómo activarlo."
---

# Filtro de recolección

El **filtro de recolección** hace que CentralOps le pida menos al proveedor. En lugar de traer todos los eventos y descartar los no deseados después, la propia consulta al proveedor ya sale restringida, y lo que no llegó nunca ocupó transporte, procesamiento ni cola.

**Nace desactivado** en toda integración. Si nunca abres esta pantalla, la recolección sigue exactamente como siempre fue.

## Por qué existe {#por-que-ele-existe}

En julio de 2026, una integración Wazuh en producción entregaba al SIEM eventos creados **horas antes**. La recolección corría sin un solo error; el panel marcaba todo en verde.

Los números del diagnóstico:

| | |
|---|---|
| Eventos acumulados esperando recolección | **2.906.255** |
| De esos, cuántos descartaban las reglas de enrutamiento | **97,6 %** (solo 69.859 serían entregados) |
| Dónde estaba el cursor de recolección | **15 horas** atrás del presente |
| Velocidad de recuperación | **0,47×** el reloj: el retraso crecía ~32 min cada hora |

La recolección gastaba todo el presupuesto de cada ciclo transportando ruido. Cada ciclo traía el tope de eventos, ese lote pasaba por normalización y enrutamiento, y la regla de enrutamiento tiraba **97 de cada 100**. El trabajo útil era el 2,4 % del trabajo hecho, y por eso el recolector nunca alcanzaba el presente.

:::danger[Descartar en el enrutamiento no ahorra recolección]
Una regla de enrutamiento que descarta la severidad baja **no hace que el recolector busque menos**. El evento ya fue consultado al proveedor, transferido por la red, contado, normalizado y evaluado: el descarte ocurre al final de esa cola, no antes.

Si tu enrutamiento ya tira la mayor parte de lo que entra, el descarte está en el lugar equivocado: está ahorrando **entrega**, cuando el cuello de botella es la **recolección**.
:::

## ¿Filtrar en la recolección o descartar en el enrutamiento? {#filtrar-na-coleta-ou-descartar-no-roteamento}

Las dos cosas parecen iguales en el resultado (el evento no llega al destino) y son completamente distintas en costo y reversibilidad.

| | **Filtro de recolección** | **Descarte en el enrutamiento** |
|---|---|---|
| Dónde actúa | En la consulta hecha al proveedor | Después de recolectar y normalizar |
| Qué ahorra | **Transporte**: llamadas al proveedor, red, tiempo de ciclo, cola | **Entrega**: volumen y costo en el destino |
| Alcance | Toda la integración: vale para todos los destinos | Solo la ruta donde está la regla |
| ¿El evento entra a la plataforma? | **No** | Sí (aparece en la captura en vivo, en el drift, y puede ir a otra ruta) |
| ¿Sirve para acelerar una recolección atrasada? | **Sí**: es la única palanca que lo hace | No |
| ¿Sirve para recortar el costo de un SIEM específico? | No con precisión: recorta para todos los destinos | **Sí** |

**Usa el filtro de recolección cuando** la recolección no vence el volumen: la tarjeta de Salud del pipeline muestra **Retraso de los datos** en horas y la etiqueta **Backlog**, y sabes que buena parte de lo que llega se descarta enseguida.

**Usa el descarte en el enrutamiento cuando** el problema es costo o ruido en un destino específico, y quieres mantener el evento disponible para otro destino, para investigación o para una regla futura. Las seis palancas de esa familia están en [Reducción de volumen](../outputs/reducao-de-volume.md).

**Usa los dos** cuando tenga sentido: el filtro de recolección recorta lo que nadie quiere en ningún lugar; el enrutamiento decide qué recibe cada destino de lo que sobró.

:::warning[Lo que se filtra en el origen NUNCA entra a la plataforma]
Esta es la diferencia que cuesta caro si se descubre después. El evento no filtrado no es "descartado más temprano": simplemente **no existe** para CentralOps:

- **no aparece en la captura en vivo**, ni siquiera si abres la captura el minuto siguiente;
- **no genera un campo nuevo en el Drift**: si el proveedor empieza a mandar un campo solo en los eventos filtrados, no te enteras;
- **no queda disponible para una ruta futura**: crear mañana una regla que necesite esos eventos no los trae de vuelta;
- **no cuenta en ningún informe** de volumen o de reducción de la plataforma.

A cambio, los eventos **siguen existiendo en el Wazuh de origen**, íntegros, sujetos a la retención de allá. CentralOps simplemente deja de transportarlos. Si los necesitas después, la fuente sigue ahí, pero el camino es recolectar de nuevo, no consultar la plataforma.
:::

## Activar el filtro no cambia el pasado {#ligar-o-filtro-não-muda-o-passado}

El filtro actúa **en la próxima consulta al proveedor**, y solo en ella:

- **Activarlo** no reprocesa ni borra nada de lo que ya fue recolectado. Los eventos que ya están en la plataforma siguen allí, consultables y enrutables.
- **Desactivarlo** no recupera lo que se omitió mientras el filtro estuvo activo. Ese período simplemente no se recolectó.

Para recuperar a propósito un intervalo que quedó fuera, el camino es explícito y tiene tres pasos: **desactiva el filtro, ejecuta un [backfill](./backfill.md) del período, vuelve a activar el filtro**. No hay atajo: la recolección histórica **respeta el mismo filtro** de la integración, así que un backfill con el filtro activo volvería a omitir exactamente los mismos eventos.

## Cómo configurarlo {#como-configurar}

1. Ve al menú **Recolecta → Integraciones**.
2. Abre la integración para **editar** y localiza la sección **Filtros de recolección**.
3. Ajusta el filtro del flujo deseado. Al activar un filtro, la pantalla pide una **confirmación** explícita: es la última parada antes de que la plataforma deje de recolectar algo.
4. Guarda. Para volver atrás, usa **Quitar filtro** (o **Quitar todos los filtros**).

El cambio vale a partir del siguiente ciclo de recolección: no es necesario reiniciar nada ni pausar la integración.

Cada cambio queda registrado en la auditoría con el valor **antes y después**, porque activar un filtro hace que la plataforma deje de recolectar eventos que hoy recolecta, y lo que no se recolectó no se recupera solo.

:::note[No se puede configurar al crear la integración]
La sección solo aparece **después de que la integración existe**. Al registrar un origen nuevo, el resumen de lo que se recolectará indica cuántos filtros ofrece ese proveedor, pero la configuración se hace en una edición posterior. En la práctica: la integración nace recolectando todo, y decides filtrar después de ver el volumen real.

Si la sección desaparece con un mensaje de error en lugar de aparecer, los filtros **no** se desactivaron: la pantalla solo no logró leerlos. Lo que esté activo sigue vigente.
:::

### Ejemplo: Wazuh, recolectar solo lo que interesa {#exemplo-wazuh-coletar-só-o-que-interessa}

El recolector de detecciones de Wazuh ofrece el filtro **Nivel mínimo de la regla** (`rule.level`), de 0 a 16. El valor predeterminado es **0**, que recolecta todo.

El mapeo predeterminado traduce el nivel de Wazuh a la severidad normalizada así:

| `rule.level` en Wazuh | Severidad normalizada |
|---|---|
| 0 – 3 | Informativo |
| 4 – 6 | Bajo |
| 7 – 11 | Medio |
| 12 – 14 | Alto |
| 15 – 16 | Crítico |

Con esta tabla, traduces la regla de enrutamiento que ya tienes al valor del filtro:

| Si tu enrutamiento hoy descarta… | …configura el nivel mínimo en |
|---|---|
| Severidad **Informativo** | **4** |
| Severidad **Informativo y Bajo** | **7** |
| Todo lo que esté por debajo de **Alto** | **12** |

En el caso del incidente descrito arriba, la regla descartaba Informativo y Bajo, es decir, **nivel mínimo 7**. El mismo 97,6 % sigue descartándose; la diferencia es que pasa a descartarse **antes de ser transportado**, y el ciclo pasa a gastar el tope de eventos en algo útil.

:::tip[Empieza por lo que el enrutamiento ya descarta]
El filtro más seguro de activar es el que refleja una decisión que ya tomaste. Si una regla de enrutamiento descarta esa severidad desde hace meses y nadie lo ha echado en falta, empujar ese mismo recorte a la recolección no cambia lo que ve el SOC: cambia solo el costo de llegar allí.

Lo que **no** se debe hacer es usar el filtro para experimentar con un recorte nuevo: ahí el riesgo de perder algo que aún no sabes que necesitas es real, e irreversible.
:::

### Verifica que surtió efecto {#confira-se-surtiu-efeito}

Después de guardar, da seguimiento en **Visión general → Salud del pipeline** a la tarjeta de esa integración:

- **Eventos/min** baja: es lo esperado, y es el filtro funcionando.
- **Backlog** debe dejar de aparecer. **Esta es la prueba de que el filtro resolvió**: la etiqueta desaparece en el primer ciclo que termina sin alcanzar el tope de eventos, es decir, cuando la recolección pasó a dar abasto con el volumen del origen.
- **Retraso de los datos** baja mientras aún haya acumulación por drenar. Una vez que la recolección alcanza el presente, **deja de ser un indicador de velocidad**: consulta el aviso a continuación antes de usarlo como criterio.

Si la etiqueta **Backlog** sigue apareciendo después de algunos ciclos, el filtro no fue lo bastante agresivo para el volumen de esa fuente, o el cuello de botella es otro. Consulta [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).

:::warning[Con el filtro activo, el Retraso de los datos sube, y eso es normal]
La posición de recolección de Wazuh es la hora del **último evento que pasó el filtro**. Un ciclo que consulta al proveedor y no encuentra ningún evento por encima del nivel mínimo **mantiene la posición detenida**, a propósito: no hubo nada que marcar como consumido.

El filtro crea exactamente ese régimen. Cuanto más agresivo el recorte, más escaso el flujo, y más tiempo pasa la posición detenida entre un evento y el siguiente. En una fuente donde aparecen eventos de nivel 12 o más cada hora, el **Retraso de los datos oscila hasta una hora con la recolección perfectamente al día**: el número mide el silencio de la fuente, no la lentitud del recolector.

Por eso el criterio de éxito es la etiqueta **Backlog**, y no el Retraso de los datos. Es también por eso que la tarjeta **no se pone amarilla** solo porque el retraso subió: se necesitan **las dos** condiciones al mismo tiempo: retraso superior a 30 minutos **y** último ciclo terminado en el tope. Retraso alto **sin** Backlog es flujo escaso; retraso alto **con** Backlog es una recolección que no vence el volumen.
:::

:::warning[Si al activar el filtro desaparecen las alertas graves, detente]
Síntoma raro y específico de Wazuh: configuras el nivel mínimo 7 y lo que desaparece son justamente las alertas **críticas**, en lugar de las ruidosas.

Esto indica que el campo `rule.level` fue redefinido como texto en tu Indexer, en lugar del tipo numérico de la plantilla oficial de Wazuh. Comparado como texto, "7" es mayor que "16": el filtro corta lo contrario de lo pretendido, en silencio.

Desactiva el filtro de inmediato y pide al administrador de Wazuh que verifique el tipo del campo `rule.level` en el índice.
:::

## Cada proveedor ofrece lo que sabe filtrar {#cada-fornecedor-oferece-o-que-sabe-filtrar}

La pantalla se arma a partir de lo que **declara cada integración**. No existe una lista fija de filtros:

- Una integración cuyo proveedor no permite restringir la consulta **no muestra la sección Filtros de recolección**. No es una limitación de tu instalación: es el proveedor el que no ofrece ese recorte en la API.
- Un flujo puede tener filtro y otro de la misma integración no tenerlo. Los filtros son por **flujo** (detecciones, auditoría…), no por integración.
- Cuando un proveedor pasa a ofrecer un recorte nuevo, aparece en la pantalla en la siguiente actualización, sin nada que configurar.

Hoy **Wazuh (detecciones)** es la integración con filtro de recolección declarado.

## Próximos pasos {#próximos-passos}

- **¿La recolección está atrasada?** Consulta [Eventos que llegan horas después](../runbooks/collection-lag-backlog.md).
- **¿Quieres entender los indicadores de la tarjeta?** Consulta [Salud del pipeline](../operations/pipeline-health.md).
- **¿Quieres recortar costo en el destino, sin dejar de recolectar?** Consulta [Reducción de volumen](../outputs/reducao-de-volume.md).
- **¿Necesitas recuperar un período omitido?** Consulta [Backfill](./backfill.md).
