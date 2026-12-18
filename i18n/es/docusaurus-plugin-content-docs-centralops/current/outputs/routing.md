---
sidebar_position: 12
title: Enrutamiento por regla
description: Decide, por regla, a qué destinos va cada evento, o si se descarta, con prioridad, envío simultáneo y descarte de ruido.
---

# Enrutamiento por regla

El **Enrutamiento** decide, para cada evento que pasa por CentralOps, **qué destino o destinos lo recibirán**, o si debe descartarse. Las decisiones se toman mediante **reglas** que tú creas, con base en características del evento (proveedor, severidad, tipo, organización, geografía, etc.). Cada regla tiene una **prioridad**, y las reglas se evalúan en orden.

Con el enrutamiento puedes **enviar el mismo evento a varios destinos al mismo tiempo**, **migrar tráfico poco a poco** de un destino a otro, y **descartar ruido** para reducir el costo del SIEM.

> Esta es una pantalla **solo para administradores**. La encuentras en el menú **Enruta → Rutas**. Los analistas y operadores pueden consultar y simular reglas; crear, editar y reordenar reglas exige el perfil de administrador.

---

## Cuándo usarlo {#quando-usar}

- **Control de costos en el SIEM.** Quieres mandar solo los eventos de alta severidad a un SIEM caro (ej.: Microsoft Sentinel) y llevar los eventos verbosos y de bajo valor a un data lake económico, o descartarlos por completo.
- **Migración gradual entre destinos.** El SOC va a cambiar de SIEM y no quiere un corte "big bang". Empiezas enviando el 10 % de los eventos críticos al destino nuevo, observas durante algunos días y vas aumentando hasta el 100 %.
- **Aislamiento por cliente o residencia de datos.** En un escenario MSSP/multi-tenant, cada cliente necesita que sus eventos vayan solo a su destino; o los eventos de origen en la Unión Europea deben quedarse en un destino en la UE (GDPR/LGPD).

---

## Conceptos clave {#conceitos-chave}

### Regla de enrutamiento {#regra-de-roteamento}

Una **regla** asigna eventos a uno o más destinos. Al crear o editar una regla en la pantalla **Enruta → Rutas**, defines:

| Campo | Qué significa |
|-------|-----------------|
| **Nombre** | Etiqueta legible para la regla (ej.: "Sophos crítico → Sentinel"). |
| **Prioridad** | Orden de evaluación: cuanto menor el número, más temprano se evalúa la regla. Deja espacios entre los números (10, 20, 30…) para poder encajar reglas nuevas después. |
| **Condición** | Las características que el evento necesita tener para "coincidir" con la regla. Una condición vacía coincide con todos los eventos (regla "atrapa-todo"). |
| **Acción** | **Enviar** (manda el evento a los destinos elegidos) o **Descartar** (elimina el evento). |
| **Destinos** | Los destinos que reciben el evento cuando la acción es Enviar. |
| **Exclusiva** | Cuando está activada, la evaluación **se detiene** apenas la regla coincide (el evento va solo a esta regla). Cuando está desactivada, el evento también sigue hacia las siguientes reglas: así se logra el **envío simultáneo a varios destinos**. |
| **Porcentaje gradual** | De 0 a 100. La regla se aplica solo a esa fracción de los eventos que coinciden con ella; el resto sigue hacia las siguientes reglas. Úsalo para migrar poco a poco. 100 = regla aplicada a todos. |
| **Activa** | Activa o desactiva la regla sin necesidad de borrarla (útil para probar). |
| **Redacción de PII** | Elimina o enmascara campos sensibles (ej.: nombre de usuario, IP de origen) **antes** de enviar el evento a los destinos de esta regla. |
| **Proteger detección** | **Activada por defecto.** Mientras esté activada, esta regla **nunca** es muestreada, suprimida ni tiene el evento en bruto descartado: las palancas de ahorro se ignoran en ella. Desactívala solo en las reglas donde reducir el volumen es seguro. |
| **Muestreo** | De 0 a 100. Entrega solo esa fracción de los eventos a los destinos de la regla; el resto se ahorra. Se ignora mientras **Proteger detección** esté activada. |
| **Supresión** | Rate-limit por firma: deja pasar N eventos "iguales" por ventana de tiempo y ahorra el excedente. Consulta **Reducir el ruido repetitivo** más abajo. |
| **Descartar el evento en bruto** | Elimina el payload original del proveedor de la entrega de **esta** regla, preservando el evento normalizado (OCSF). Déjalo desactivado en la regla del data lake, donde el evento en bruto es necesario para la pericia, y actívalo en el SIEM cobrado por volumen: suele ser el mayor ahorro individual. |

### Características que puedes usar en la condición {#características-que-você-pode-usar-na-condição}

La condición de una regla compara características del evento ya normalizado. Son **diez**, y la lista es cerrada: no existen otras:

| Característica | Qué es | Ejemplos |
|---------------|---------|----------|
| **Proveedor** (`vendor`) | El proveedor de la integración de origen. | `sophos`, `wazuh`, `microsoft_defender` |
| **Plataforma** (`platform`) | La plataforma de origen (cuando difiere del proveedor). | `sophos`, `microsoft_defender` |
| **Organización** (`organization_id`) | La organización/tenant a la que pertenece el evento. | una de tus organizaciones |
| **Severidad** (`severity_id`) | La severidad normalizada del evento, en escala creciente. | `5`, `8`, `10` |
| **Flujo** (`stream`) | El flujo de datos del proveedor. | `alerts`, `cases`, `sysmon` |
| **Tipo de evento** (`event_type`) | La categoría del evento. | `process_activity`, `network_activity`, `file_activity` |
| **Integración** (`integration_id`) | La integración específica que recolectó el evento. Úsala cuando tienes varias integraciones del mismo proveedor y quieres tratar solo una de ellas. | una de tus integraciones |
| **Cliente** (`customer_id`) | Identificador del cliente/tenant en el sistema. | usado en escenarios multi-tenant |
| **Geografía** (`data_geography`) | La región de origen del evento. | `US`, `EU`, `APAC`, `global` |
| **Coincidió detección** (`detection_matched`) | Si el evento coincidió con alguna regla de detección en vuelo. Es la única característica que no describe el ORIGEN del evento, sino lo que la plataforma descubrió sobre él. | `true` (coincidió) o ausente (no coincidió) |

Guarda los nombres entre comillas invertidas: **esa misma lista de diez es el único vocabulario aceptado también en la clave de supresión**; consulta [Reducir el ruido repetitivo](#reduzir-ruído-repetitivo-supressão).

### Enrutar por lo que encontró la detección {#rotear-pelo-que-a-detecção-encontrou}

`detection_matched` es diferente de las otras nueve: no dice de dónde vino el evento, dice que **coincidió con una regla de detección**. La plataforma detecta antes de enrutar, por lo que esa información ya existe en el momento en que la ruta decide el destino.

Es lo que hace posible el patrón que más dinero ahorra: **detectar sobre todo el volumen y mandar al SIEM caro solo lo que interesa.** Una regla con condición `detection_matched = casou` y destino en el SIEM; otra, de menor prioridad, mandando el resto al almacenamiento económico. El evento que no coincidió con nada nunca llega a ser cobrado por el SIEM, pero fue analizado.

Dos cosas sobre cómo se escribe:

- **Es solo "coincidió" o "no coincidió".** No existe condición por identificador de regla ni por severidad de la detección, a propósito: una característica con valores ilimitados convertiría la pantalla de condición en un campo libre y ataría tus rutas a IDs de reglas que cambian.
- **"No coincidió" es AUSENCIA, y se escribe con el operador `existe`.** El evento que coincidió lleva la marca; el que no coincidió simplemente no la tiene. Para la ruta del "resto", usa `detection_matched` con el operador **existe = falso**. Intentar `detection_matched = falso` se rechaza al guardar, con un error: ese valor no existe en ningún evento y la ruta nunca entregaría nada, antes de que lo descubras por el panel vacío tres días después.

---

## Cómo funciona la condición {#como-a-condição-funciona}

Al armar la condición, eliges una característica y cómo debe compararse. Cuando usas más de una característica en la misma regla, **todas deben ser verdaderas al mismo tiempo** para que el evento coincida con la regla.

Las comparaciones disponibles incluyen:

| Comparación | Qué hace |
|------------|-----------|
| **Igual a** | La característica es exactamente el valor informado. |
| **Distinto de** | La característica no es el valor informado. |
| **Mayor que / Mayor o igual** | Para valores numéricos, como la severidad. |
| **Menor que / Menor o igual** | Para valores numéricos. |
| **Está en la lista** | La característica es uno de los valores informados. |
| **No está en la lista** | La característica no es ninguno de los valores informados. |
| **Existe / No existe** | La característica está presente (o ausente) en el evento. |

La pantalla **valida la condición mientras escribes**: si eliges una característica inexistente o una comparación inválida, recibes un aviso al instante y la regla no puede guardarse hasta que la corrijas. Los destinos también se verifican: solo puedes apuntar a destinos que existan y sean visibles para ti.

---

## Cómo se evalúan las reglas {#como-as-regras-são-avaliadas}

Para cada evento, CentralOps recorre las reglas en orden:

1. **Por prioridad.** Las reglas se evalúan de la menor prioridad a la mayor. Las reglas **desactivadas** se omiten.
2. **Porcentaje gradual.** Si la regla está configurada para aplicarse solo a una parte de los eventos, el evento puede "caer" a la siguiente regla. Los eventos iguales siempre reciben el mismo tratamiento, por lo que el comportamiento es estable y predecible.
3. **Acción.** Si la regla **descarta**, el evento se elimina y la evaluación termina allí. Si la regla **envía**, el evento se reenvía a los destinos de la regla.
4. **Exclusiva o no.** Si la regla es **exclusiva**, la evaluación se detiene. Si no lo es, el evento también sigue hacia las siguientes reglas, permitiendo que llegue a varios destinos.
5. **Red de seguridad (catch-all que tú configuras).** Un evento que no coincide con ninguna regla (o coincide con una regla sin destinos) va al **catch-all**, y el catch-all lo defines tú, no está atado a ningún producto. Hay dos formas de configurarlo, y cualquier destino (Elastic, S3, Splunk, Sentinel, syslog, Wazuh…) puede ser el catch-all:
   - una **regla atrapa-todo** (condición vacía, menor prioridad, exclusiva); o
   - marcar un **destino como predeterminado** (`is_default`): el predeterminado de tu organización tiene precedencia sobre uno global compartido.

   Si un evento no coincide con ninguna regla **y no hay catch-all configurado**, **no desaparece ni va a un destino oculto**: se envía a la cola de reintento/cuarentena (DLQ) con el motivo **`unrouted`**, donde queda visible y puede **reprocesarse** después de que crees la regla atrapa-todo o marques un destino como predeterminado. Los eventos de **fuente Wazuh** son la excepción: se suprimen para evitar un loop infinito (consulta Anti-loop: Wazuh como fuente y destino en [Wazuh](../integrations/wazuh.md)).

### Ejemplo de flujo {#exemplo-de-fluxo}

Imagina tres reglas, en este orden de prioridad:

1. **Severidad ≥ 8 → enviar a "Sentinel"** (no exclusiva)
2. **Tipo de evento = file_activity → descartar** (exclusiva)
3. **Atrapa-todo → enviar al destino predeterminado** (exclusiva)

| Evento | Regla 1 | Regla 2 | Regla 3 | Destinos finales |
|--------|---------|---------|---------|-----------------|
| Severidad 9, process_activity | coincide → Sentinel, continúa | no coincide | coincide → destino predeterminado | Sentinel **y** destino predeterminado |
| Severidad 4, file_activity | no coincide | coincide → descartado | — | ninguno (evento eliminado) |
| Severidad 4, network_activity | no coincide | no coincide | coincide → destino predeterminado | destino predeterminado |

---

## Migración gradual de destino {#migração-gradual-de-destino}

Cuando necesitas migrar eventos de un destino a otro sin un corte abrupto, usa el **porcentaje gradual** de una regla:

1. **Empieza pequeño.** Crea la regla apuntando al destino nuevo con el porcentaje en **10 %**. Solo el 10 % de los eventos que coinciden con la regla van al destino nuevo; el otro 90 % sigue hacia las siguientes reglas (y continúa yendo al destino antiguo). Da seguimiento durante 1–2 días.
2. **Aumenta.** Sube el porcentaje a **50 %**: la mitad de los eventos en cada destino. Observa.
3. **Concluye.** Sube a **100 %**: migración completa.

Como el tratamiento es determinístico, un mismo evento siempre recibe la misma decisión, por lo que la transición es estable y auditable.

---

## Descarte de ruido (control de costos) {#descarte-de-ruído-controle-de-custo}

Una regla con acción **Descartar** elimina los eventos que coinciden con ella sin enviarlos a ningún destino. Úsala para recortar eventos verbosos y de bajo valor que solo encarecen el SIEM (por ejemplo, flujos de red masivos o resúmenes de procesos).

Los eventos descartados se **cuentan aparte** en las métricas de la regla, de modo que siempre ves cuánto se está recortando y puedes confirmar que ningún descarte es demasiado amplio.

---

## Reducir el ruido repetitivo (supresión) {#reduzir-ruído-repetitivo-supressão}

Mientras que **Descartar** elimina todo lo que coincide con la condición, la **supresión** deja pasar una muestra y ahorra el exceso: agrupa eventos "iguales" por una firma y entrega solo los N primeros de cada grupo por ventana de tiempo.

Tres campos definen el comportamiento:

| Campo | Qué hace |
|---|---|
| **Clave de supresión** | Qué características forman la firma del grupo, separadas por coma. Vacío = supresión desactivada. |
| **Cuántos pasan** | Cuántos eventos de cada firma se entregan por ventana. `0` desactiva la supresión. |
| **Ventana (segundos)** | Cada cuánto tiempo se reinicia el conteo. |

### La clave de supresión solo acepta características de enrutamiento {#a-chave-de-supressão-só-aceita-características-de-roteamento}

Esta es la parte que más genera equivocaciones. La firma se arma a partir de las **mismas diez características usadas en la condición de la regla**, las de la tabla en [Características que puedes usar en la condición](#características-que-você-pode-usar-na-condição): `vendor`, `platform`, `organization_id`, `severity_id`, `stream`, `event_type`, `integration_id`, `customer_id`, `data_geography` y `detection_matched`. Las informas separadas por coma (ej.: `vendor,severity_id`).

**Los campos del log no valen.** `src_ip`, `dst_ip`, `user`, `agent.name`, `rule.id` y similares **no** existen en ese vocabulario. Si intentas usarlos, la plataforma rechaza la configuración con un error; antes, la aceptaba en silencio y el resultado era desastroso: todos los eventos caían en la misma firma y prácticamente **todo el tráfico se descartaba**.

**Los identificadores únicos por evento también se rechazan.** `event_id` y `collected_at` existen en el evento, pero cambian en cada ocurrencia: la firma nunca se repetiría y la supresión **nunca se dispararía**. En lugar de quedar activada sin ningún efecto, la plataforma acusa un error al guardar. Es la misma falla silenciosa del párrafo anterior, pero en el extremo opuesto.

:::warning[Elige la clave con cuidado]
Una clave **demasiado gruesa** (por ejemplo, solo `vendor`) agrupa todo el tráfico de la integración en un único balde, y ahorras casi todo, incluso lo que necesitabas ver. Prefiere combinaciones que distingan de verdad, como `vendor,severity_id`, y confirma el efecto en la [Captura en vivo](../operations/live-capture.md) antes de aumentar la ventana.
:::

Ejemplo: con clave `vendor,severity_id`, "cuántos pasan" = 10 y ventana de 60 segundos, cada combinación de proveedor y severidad entrega como máximo 10 eventos por minuto; el excedente se ahorra y se contabiliza como volumen evitado.

La supresión **preserva siempre la primera ocurrencia** de cada grupo en la ventana: nunca pierdes la primera señal de un evento nuevo.

### El fail-safe de detección {#o-fail-safe-de-detecção}

La supresión, el muestreo y el descarte del evento en bruto se **ignoran** en reglas con **Proteger detección** activada (el valor predeterminado). Esto es intencional: una regla que alimenta la detección no pierde eventos por una decisión de ahorro sin que alguien desactive la protección conscientemente.

La supresión es solo una de las palancas de ahorro; para elegir entre ella, el muestreo, el descarte del evento en bruto y las demás, y en el orden correcto, consulta [Reducir volumen y costo](./reducao-de-volume.md).

---

## Redacción de PII por regla {#redação-de-pii-por-regra}

Una regla puede **eliminar o enmascarar campos sensibles** antes de enviar el evento a sus destinos. Por ejemplo, una regla que manda eventos de la UE a un data lake puede enmascarar el nombre del usuario y eliminar la IP de origen.

El efecto está **aislado a esa regla**: el evento llega al destino de esa regla ya sin los campos sensibles, mientras que los otros destinos (de otras reglas) siguen recibiendo el evento completo.

---

## Operaciones en la pantalla de Enrutamiento {#operações-na-tela-de-roteamento}

Todo se hace en la pantalla **Enruta → Rutas**:

| Lo que quieres hacer | Cómo hacerlo en la pantalla |
|-----------------------|--------------------|
| **Ver las reglas** | La pantalla lista todas las reglas, con prioridad, estado (activa/inactiva) e indicador de salud. |
| **Crear una regla** | Usa la opción de nueva regla y completa nombre, prioridad, condición, acción y destinos. La condición se valida mientras escribes. |
| **Editar una regla** | Abre la regla en la lista y modifica los campos. Todo cambio queda registrado en el historial. |
| **Reordenar prioridades** | Arrastra las reglas en la lista para cambiar el orden de evaluación. |
| **Simular antes de guardar** | Usa la opción de simulación ("dry-run") para probar reglas candidatas contra eventos recientes y ver a dónde iría cada uno, **sin guardar nada**. Evalúa solo la **coincidencia de la condición**: la supresión, el muestreo y el descarte del evento en bruto no se simulan. |
| **Ver métricas de una regla** | Abre la regla para ver el gráfico de eventos que coincidieron, se enviaron y se descartaron, a lo largo del tiempo. |
| **Ver historial y deshacer** | Cada regla tiene un historial de cambios; puedes restaurar una versión anterior desde él. La restauración se revalida antes de grabarse; consulta [Qué se revalida al restaurar una versión](#o-que-é-revalidado-ao-restaurar-uma-versão). |

> El **catch-all lo configuras tú**, no lo impone el sistema: crea una regla atrapa-todo (condición vacía, menor prioridad) o marca un destino como predeterminado. Sin catch-all configurado, los eventos no enrutados no desaparecen: van a la DLQ con el motivo `unrouted` (visibles y reprocesables). La garantía de cero pérdida viene de esa red DLQ, no de una regla de sistema oculta.

---

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Crear, editar, borrar y reordenar reglas** exige el perfil de **administrador**.
- Cada administrador trabaja sobre las reglas **de su organización** más las reglas globales del sistema.
- **Todo queda auditado**: cada cambio registra quién lo hizo, cuándo, y la versión anterior, y puedes restaurarla.

### Qué se revalida al restaurar una versión {#o-que-é-revalidado-ao-restaurar-uma-versão}

Restaurar no es "pegar de vuelta lo que estaba guardado". Antes de grabar, la plataforma verifica cuatro cosas en la versión antigua:

| Qué se verifica | Por qué puede haberse roto en el intervalo |
|---|---|
| **Existencia de los destinos** | Un destino al que apuntaba la versión antigua puede haber sido borrado desde entonces. |
| **Condición de la regla** | Una característica válida en su momento puede ya no existir. Y el estrago aquí es el contrario de lo que se espera: una condición inválida no deja de coincidir: coincide con **todo**, y la regla pasa a capturar tráfico que no es suyo. |
| **Spec de redacción de PII** | La configuración de enmascaramiento grabada en el historial se revalida campo por campo, en lugar de escribirse tal como vino. |
| **Clave de supresión** | La clave puede citar una característica que ya no se acepta, y una clave inválida tumbaría el tráfico en silencio. |

Si cualquiera de las cuatro es inválida, la **restauración se rechaza con un error** y la regla actual queda intacta. Esto es intencional: es preferible que veas el mensaje y corrijas a mano a que la plataforma resucite una configuración rota y descubras por el volumen desaparecido.

Al **importar un paquete de configuración** de otro entorno, las verificaciones son casi las mismas (la importación valida la condición, la spec de redacción de PII y la clave de supresión), con una diferencia que importa: **no verifica que los destinos referenciados existan**. Un paquete traído de otro entorno puede entrar con una regla que apunta a un destino que no existe aquí, y la falla solo aparecerá en la entrega, en la cola de reenvío. Después de importar, revisa los destinos de las reglas que llegaron.

---

## Dar seguimiento al enrutamiento {#acompanhar-o-roteamento}

Cada regla lleva tres conteos a lo largo del tiempo:

- **Coincidieron**: eventos que cumplieron la condición.
- **Enviados**: los mismos eventos que coincidieron, cuando la acción de la regla es **Reenviar**.
- **Descartados**: los mismos eventos que coincidieron, cuando la acción de la regla es **Descartar**.

:::warning[El gráfico de la regla cuenta COINCIDENCIA, no entrega]
"Enviados" y "Descartados" son el conteo de **Coincidieron** reclasificado según la acción de la regla, no el conteo de lo que realmente salió por la red. En una regla con acción Reenviar, Enviados es siempre igual a Coincidieron.

La consecuencia práctica es que **ninguna palanca de reducción aparece en este gráfico**:

- **Suprimido**: la supresión corre *antes* del enrutamiento, por lo que el evento no entra en ningún conteo: ni Coincidieron, ni Enviados, ni Descartados.
- **Muestreado hacia afuera**: el evento coincide con la regla y se cuenta en Coincidieron **y en Enviados**, aunque nunca haya sido entregado.

Fue exactamente así como una clave de supresión mal elegida llegó a tirar casi todo el tráfico de una integración **sin mover una sola barra del gráfico**. Si el volumen desapareció y los conteos de la regla no lo explican, el camino es la [Captura en vivo](../operations/live-capture.md), que muestra evento por evento el desenlace real: es la única pantalla donde aparecen los desenlaces **Suprimido** y **Muestreado hacia afuera**. En bytes, el volumen que esas palancas evitaron aparece agregado en la tarjeta **Reducción de volumen y costo** ([Flujo de datos](../operations/fluxo-de-dados.md)).

Quien recolecta métricas vía OpenTelemetry/Prometheus tiene allí los contadores por ruta (`collector_suppressed_total` y `collector_events_dropped_total{reason="sample"}`), pero no se exponen en ninguna pantalla ni en la API de la plataforma.
:::

Además de estos, un evento puede terminar en otros desenlaces, todos visibles en la [Captura en vivo](../operations/live-capture.md) (**Configuración → Captura en vivo**), que es la pantalla que muestra el destino final de cada evento:

- **Muestreado hacia afuera**: descartado por el muestreo de la ruta (`sample_percent` por debajo de 100).
- **Suprimido**: descartado por el rate-limit por firma de la ruta (consulta [Reducir el ruido repetitivo](#reduzir-ruído-repetitivo-supressão), arriba).
- **Sin ruta**: ninguna regla coincidió y no hay destino predeterminado: va a la cola de reenvío.
- **Bloqueado por residencia**: el par evento/destino fue excluido por un conflicto de residencia de datos.
- **Loop bloqueado** (exclusivo de Wazuh): evento de fuente Wazuh que se entregaría de vuelta al propio manager, lo que crearía un lazo infinito (consulta la nota en [Wazuh](../integrations/wazuh.md)). Es una supresión intencional, no una pérdida.

Estos números aparecen en el gráfico de la propia regla en la pantalla **Enruta → Rutas**. Para ver el panorama completo del camino de los eventos entre integraciones y destinos, con caudal por destino y dibujo visual del flujo, usa la pantalla **Enruta → Flujo de datos** (también solo para administradores).

---

## Solución de problemas {#solução-de-problemas}

### Un evento no está llegando al destino esperado {#um-evento-não-está-chegando-ao-destino-esperado}

1. En **Enruta → Rutas**, abre la regla que debería reenviar el evento y verifica la condición: ¿realmente coincide con el tipo de evento que esperas?
2. Usa la **simulación** ("dry-run") con eventos recientes para ver, paso a paso, a dónde iría el evento.
3. Mira el indicador de **salud** y el gráfico de la regla: ¿está recibiendo eventos?
4. En **Enruta → Destinos**, verifica la salud del destino objetivo (cola y estado). El problema puede estar en el destino, no en la regla.
5. Revisa el **historial** de la regla: ¿fue modificada recientemente?

### Se están descartando muchos eventos {#muitos-eventos-estão-sendo-descartados}

1. En la pantalla **Enruta → Flujo de datos**, identifica qué reglas están descartando más eventos.
2. Abre esas reglas en **Enruta → Rutas** y ve si la condición es demasiado amplia.
3. Usa la **simulación** con eventos recientes para confirmar qué haría cada regla. **Atención**: la simulación prueba solo la **coincidencia de la condición**; no reproduce supresión, muestreo ni descarte del evento en bruto.
4. Si el volumen desaparecido no aparece en "Descartados", la causa probablemente es supresión o muestreo. Confirma en la [Captura en vivo](../operations/live-capture.md), mirando los desenlaces **Suprimido** y **Muestreado hacia afuera**.
5. Si el descarte es intencional (control de costos), da seguimiento a las métricas para garantizar que no está atrapando más de lo que debería.

### Una regla aparece como "inalcanzable" {#uma-regra-aparece-como-inalcançável}

La pantalla marca una regla como **inalcanzable** cuando otra regla de mayor prioridad ya "cubre" todos sus casos; es decir, la regla nunca llega a evaluarse. Por ejemplo, una regla exclusiva que envía todo de "proveedor A o B" siempre cubrirá una regla posterior solo para "proveedor A".

No es un error, pero es un desperdicio. **Acción**: reordena las reglas o revisa la lógica de la condición para que la regla vuelva a ser alcanzable.

---

## Casos de uso completos {#casos-de-uso-completos}

### Tiering económico {#tiering-econômico}

Manda lo crítico al SIEM caro, descarta el ruido y lleva el resto al data lake económico:

1. **Severidad ≥ 7 → enviar al SIEM** (no exclusiva).
2. **Tipo de evento en la lista [network_flow, process_summary] → descartar**.
3. **Atrapa-todo → enviar al data lake** (exclusiva).

Resultado: los eventos críticos van al SIEM, los eventos verbosos se descartan, y todo el resto se archiva en el data lake.

### Aislamiento por tenant {#isolamento-por-tenant}

Garantiza que los eventos de cada cliente vayan solo a su destino:

1. **Organización = Cliente A → enviar al destino del Cliente A** (exclusiva).
2. **Organización = Cliente B → enviar al destino del Cliente B** (exclusiva).

Resultado: ningún evento de un cliente se filtra al destino de otro.

### Residencia de datos (GDPR/LGPD) {#residência-de-dados-gdprlgpd}

Mantén los eventos en la región donde deben estar:

1. **Geografía = EU → enviar al destino en la UE** (exclusiva).
2. **Geografía = US → enviar al destino en EE. UU.** (exclusiva).

Como refuerzo, el enrutamiento **bloquea automáticamente** el envío cuando la región del destino no coincide con la geografía del evento, y es conservador: nunca bloquea si no tiene la información de geografía.

---

## Próximos pasos {#próximos-passos}

- **¿Crear tu primera regla?** Ve a **Enruta → Rutas** y agrega una nueva regla.
- **¿Entender los destinos?** Consulta la [visión general de destinos](./overview.md).
- **¿Recortar volumen y costo con seguridad?** Consulta [Reducir volumen y costo](./reducao-de-volume.md): reúne todas las palancas (descarte, supresión, muestreo, descarte del evento en bruto) y el orden recomendado para aplicarlas.
- **¿Ver el camino de los eventos de punta a punta?** Ve a **Enruta → Flujo de datos**.
- **¿Verificar el desenlace real de cada evento?** Consulta [Captura en vivo](../operations/live-capture.md).
- **¿Investigar eventos que quedaron retenidos?** Consulta [Cuarentena y cola de reenvío](../operations/quarantine.md).
