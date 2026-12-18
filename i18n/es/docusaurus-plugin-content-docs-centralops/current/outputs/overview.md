---
sidebar_position: 1
title: Salidas y Enrutamiento (visión general)
description: Cómo CentralOps entrega el mismo evento a varios destinos (SIEM, data lakes, brokers) con enrutamiento, redacción de PII y cola de reenvío por destino.
---

# Salidas y Enrutamiento (visión general)

CentralOps es un pipeline de datos de seguridad que recolecta eventos de varias herramientas, estandariza esos eventos y los entrega a uno o más **destinos** (SIEM, data lakes, brokers de mensajes). En lugar de enviar todo a un único lugar fijo, tú decides — por regla — qué evento va a qué destino.

El camino de un evento es siempre el mismo: **Recolecta → Normalización → Enrutamiento → Destinos**.

**Quién hace qué:**

| Rol | Qué puede hacer |
|-------|------------------|
| Administrador | Crear y editar destinos y reglas de enrutamiento. |
| Operador | Pausar y reanudar destinos, seguir la salud. |
| Demás perfiles | Consultar la salud y el historial de entrega. |

## Cuándo usarlo {#quando-usar}

- **Reducir el costo del SIEM.** Pagas caro por volumen en el SIEM, así que quieres enviar solo las alertas críticas allí y llevar los eventos verbosos (actividad de archivos, flujo de red) a un data lake más barato, manteniendo todo retenido para investigación posterior.
- **Cambiar de SIEM sin riesgo.** Estás migrando del SIEM actual a uno nuevo y quieres empezar enviando una fracción pequeña de los eventos al nuevo destino, validar y aumentar poco a poco hasta cortar el 100 %.
- **Atender a varios clientes (MSSP).** Cada cliente tiene su propio destino y sus propias credenciales, y un cliente nunca puede ver los datos ni los destinos de otro.

## Las cuatro etapas del pipeline {#as-quatro-etapas-do-pipeline}

### 1. Recolección {#1-coleta}

Los colectores buscan los eventos en las herramientas de origen (por ejemplo, Sophos Central y Wazuh). Sigues y configuras los colectores en el menú **Recolecta → Colectores** y registras los orígenes en **Recolecta → Integraciones**.

### 2. Normalización {#2-normalização}

Los eventos de cualquier origen se convierten a un formato único y estandarizado. Junto con el evento van **metadatos internos** (plataforma, severidad, tipo de evento, origen) que el enrutamiento usa después para decidir el camino. Administras las reglas de conversión en el menú **Normaliza → Mapeos**.

### 3. Enrutamiento {#3-roteamento}

Para cada evento, el sistema decide:

- **Qué destinos** lo recibirán (pueden ser más de uno — el mismo evento se envía simultáneamente a varios destinos).
- **Qué redacción de PII** aplicar antes de enviar (puede ser diferente por destino).
- Si el evento debe **descartarse** (para cortar ruido o ahorrar).

Las reglas están en el menú **Enruta → Rutas** (solo admin).

### 4. Destinos {#4-destinos}

Cada destino es independiente:

- Tiene su **propia configuración** (dirección, credenciales, formato).
- Tiene su **propia cola de entrega**, con reintentos automáticos y una **cola de reenvío** para lo que no pasó a la primera.
- Reporta su **propia salud** (estado, rendimiento, latencia, errores).
- Si un destino se vuelve inestable, eso **no afecta a los demás**.

Los destinos están en el menú **Enruta → Destinos** (solo admin).

## Tipos de destino disponibles {#tipos-de-destino-disponíveis}

CentralOps entrega a los tipos de destino siguientes. Al crear un destino, eliges el tipo y el formulario pide los campos correctos para él.

| Tipo de destino | Para qué sirve |
|-----------------|----------------|
| Splunk (HEC) | Enviar a un índice de Splunk. |
| Elasticsearch | Enviar a un índice de Elastic. |
| Amazon S3 | Archivar en un bucket S3 (excelente para data lake / retención larga). |
| Microsoft Sentinel | Enviar a Sentinel mediante tabla de ingestión. |
| Apache Kafka | Publicar en un tópico de Kafka. |
| OpenTelemetry (OTLP) | Enviar a un colector de telemetría compatible. |
| Syslog | Enviar vía Syslog (formatos RFC 3164 y RFC 5424). |
| Archivo JSONL | Escribir en un archivo local, un evento por línea. |
| Webhook genérico | Integrar con SOAR, automatización o endpoints HTTP personalizados. |
| Datadog (Logs) | Centralizar la observabilidad de seguridad en Datadog. |
| Google SecOps (Chronicle) | Enviar al SIEM de Google. |
| Amazon Security Lake | Archivar en formato OCSF estandarizado en AWS. |

:::note[Destino Wazuh predeterminado]
El destino **Wazuh** ya viene listo y entrega exactamente como en la versión anterior del producto, sin cambio de comportamiento. Aparece en la lista de destinos como cualquier otro. Consulta [Destino Wazuh](./destination-wazuh-syslog.md).
:::

Para la lista completa con los detalles de cada tipo, consulta el [Catálogo de Destinos](./destinations.md).

## Conceptos principales {#conceitos-principais}

### Destino {#destino}

Un destino es donde llegan los eventos. Al registrarlo, informas:

| Ítem | Qué es |
|------|---------|
| Tipo | El tipo de destino (Splunk, Elastic, S3, etc.). |
| Configuración | Dirección, credenciales y formato. Las credenciales se guardan cifradas y nunca aparecen en texto en la pantalla. |
| Entrega | Cómo el destino agrupa y reenvía los eventos (consulta abajo). |
| Prueba de conexión | Un botón que valida las credenciales y confirma que el destino es accesible antes de guardar. |

#### Opciones de entrega {#opções-de-entrega}

Cada destino tiene ajustes de entrega en el propio formulario. En lenguaje de producto, controlan:

| Ajuste | Qué hace |
|--------|-----------|
| Tamaño del lote | Cuántos eventos juntar antes de enviar de una vez. |
| Reintentos automáticos | Cuántas veces reenviar cuando hay una falla temporal. |
| Tiempo límite | Cuánto esperar la respuesta del destino antes de considerarlo falla. |
| Envíos simultáneos | Cuántos lotes pueden estar en tránsito al mismo tiempo (aumentar acelera, dentro de lo que el destino aguanta). |
| Protección contra destino inestable | Si el destino empieza a fallar mucho, el sistema pausa los envíos por un tiempo y vuelve a intentar después, en lugar de insistir y empeorar. |

:::tip
Cada destino tiene su **propia cola de reenvío**. Si un destino rechaza un evento, va a la cola de reenvío **de ese destino** — no se pierde ni perjudica a los otros destinos.
:::

### Regla de enrutamiento {#regra-de-roteamento}

Una regla dice qué eventos van a qué destinos. Armas las reglas en el menú **Enruta → Rutas** (solo admin). Cada regla tiene:

| Campo | Qué hace |
|-------|-----------|
| Prioridad | Orden en que se evalúan las reglas (la de número menor se evalúa primero). |
| Condición | El filtro que define a qué eventos se aplica la regla (por ejemplo, eventos de Sophos con severidad alta). |
| Acción | Enviar el evento a los destinos elegidos, o descartarlo. |
| Destinos | Qué destinos reciben el evento. |
| Regla final | Si se marca, el evento se detiene en esta regla. Si no, el evento se copia y sigue evaluándose en las siguientes (así se envía el mismo evento a varios destinos). |
| Porcentaje gradual (canary) | Aplica la regla solo a una fracción de los eventos (por ejemplo, 10 %). Sirve para liberar un cambio poco a poco. |
| Proteger detección | **Activada por defecto.** Mientras esté activada, la regla nunca se muestrea, suprime ni tiene el evento bruto descartado — las tres palancas siguientes simplemente se ignoran en ella. |
| Muestreo % | Entrega solo esa fracción de los eventos a los destinos de la regla. 100 = entrega todo (el predeterminado). |
| Supresión | Deja pasar solo N eventos "iguales" por ventana de tiempo y ahorra el excedente. Viene desactivada. |
| Descartar el evento bruto | Elimina el payload original del proveedor de la entrega de **esta** regla, preservando el evento normalizado (OCSF). Viene desactivado. |

Estas cuatro últimas filas forman el bloque de ahorro de la regla y van juntas: mientras **Proteger detección** esté activada — y nace activada en toda regla —, marcar muestreo, supresión o descarte del bruto **no hace nada**. El detalle de cada una está en la [Guía de Enrutamiento](./routing.md).

**Ejemplo de conjunto de reglas:**

1. **Prioridad 10** — los eventos con severidad alta van a Wazuh **y** Sentinel al mismo tiempo; no es regla final, así que el evento continúa.
2. **Prioridad 20** — los eventos de actividad de archivos se descartan (corte de ruido).
3. **Prioridad 30** — cualquier otro evento va a Wazuh (regla final de garantía, para que nada se pierda).

Para armar reglas paso a paso, consulta la [Guía de Enrutamiento](./routing.md). Para liberar un cambio poco a poco, consulta [Enrutamiento gradual (canary)](./routing-canary.md).

### Redacción de PII por regla {#redação-de-pii-por-regra}

Cada regla puede ocultar o eliminar campos sensibles (como nombre de usuario o IP de origen) **antes** de enviar al destino. Como la redacción es por regla, el mismo evento puede llegar:

- **Completo** al data lake (S3), para tener el dato íntegro guardado.
- **Enmascarado** al SIEM, donde no necesitas el dato sensible en texto claro.

Esto permite guardar el dato íntegro en un destino barato y enviar una versión reducida al destino caro. Consulta [Redacción de PII](./pii-redaction.md).

### Cola de reenvío por destino {#fila-de-reenvio-por-destino}

Cuando un destino rechaza un evento, no se descarta: va a la **cola de reenvío** de ese destino. El tratamiento depende del motivo:

| Situación | Qué ocurre |
|----------|----------------|
| Evento demasiado grande para el destino | Se rechaza y queda en la cola de reenvío. Para que quepa, corta el payload bruto en el mapeo (bloque `raw_reduction`) o activa **Descartar el evento bruto** en la regla que alimenta ese destino. Las dos palancas solo valen para eventos **nuevos**: lo que ya está en la cola guarda el payload tal como se grabó, y reprocesar no lo reduce — se rechazará de nuevo. La redacción de PII **no** sirve para esto: es de cumplimiento, es *fail-closed* y puede detener la entrega en lugar de reducir el evento. Consulta [Reducción de volumen y costo](./reducao-de-volume.md). |
| Credencial inválida o expirada | No sirve de nada repetir; el evento queda retenido hasta que corrijas la credencial. |
| Falla temporal del destino (sobrecarga, indisponibilidad momentánea) | El sistema reintenta solo, esperando cada vez un poco más entre los intentos. |

Los eventos retenidos en la **normalización** quedan en **Normaliza → Cuarentena**. En cambio, lo que un **destino rechazó** queda en la cola de reenvío de ese destino, en **Enruta → Destinos** — son dos colas diferentes, con causas diferentes.

### Salud de cada destino {#saúde-de-cada-destino}

Cada destino tiene su propio panel de salud, con:

- **Estado**: saludable, degradado o inactivo.
- **Rendimiento**: eventos por segundo y volumen de datos.
- **Tasa de éxito y de error**: porcentaje de eventos aceptados y rechazados.
- **Cola**: tamaño de la cola y si se está acumulando.
- **Último éxito y último error**: cuándo ocurrió cada uno.

Para ver el panel de un destino, ve a **Enruta → Destinos**, abre el destino y revisa la pestaña de salud. Para la visión general de todo el pipeline, usa **Visión general → Salud del pipeline**. Consulta también [Observabilidad](./observability.md).

## Configuración rápida {#configuração-rápida}

### 1. Crear un destino {#1-criar-um-destino}

1. Ve a **Enruta → Destinos** e inicia la creación de un nuevo destino.
2. Elige el tipo en la lista — la interfaz pide solo los campos necesarios para ese tipo.
3. Completa la dirección, las credenciales y el formato.
4. Usa la **Prueba de conexión** para confirmar que es accesible.
5. Guarda.

### 2. Crear una regla de enrutamiento {#2-criar-uma-regra-de-roteamento}

1. Ve a **Enruta → Rutas** e inicia una nueva regla.
2. Dale un nombre claro (por ejemplo, "Sophos crítico a Sentinel").
3. Define la prioridad.
4. Define la condición (por ejemplo, eventos de Sophos con severidad alta).
5. Elige los destinos.
6. Márcala como regla final si es exclusiva.
7. Guarda.

### 3. Revisar la salud {#3-conferir-a-saúde}

1. Ve a **Visión general → Salud del pipeline** para ver el estado de cada destino.
2. Para detalles de un destino específico (rendimiento, cola, errores recientes), ábrelo en **Enruta → Destinos**.

## Qué ocurre cuando se procesa un evento {#o-que-acontece-quando-um-evento-é-processado}

En lenguaje de producto, sin detalles técnicos:

1. **Recolecta** — el colector busca el evento en la herramienta de origen.
2. **Normalización** — el evento se convierte al formato estándar y gana los metadatos internos que usa el enrutamiento.
3. **Enrutamiento** — las reglas se evalúan por prioridad y definen a qué destinos va el evento y qué redacción aplicar a cada uno.
4. **Entrega** — para cada destino, el evento se agrupa en un lote, se formatea en el formato de ese destino y se envía en segundo plano, con reintentos en caso de falla temporal.
5. **Resultado** — los eventos aceptados aparecen en el rendimiento del destino; los eventos rechazados van a la cola de reenvío y quedan visibles en **Normaliza → Cuarentena**.

## Casos de uso detallados {#casos-de-uso-detalhados}

### Tiering económico {#tiering-econômico}

- Las alertas críticas (severidad alta) van al **SIEM** (Sentinel), con retención corta y datos enmascarados.
- Los eventos verbosos (actividad de archivos, flujo de red) van al **data lake** (S3), con retención larga y datos íntegros.
- Todo lo demás va a **Wazuh** estándar, como garantía.

Resultado: reduces el gasto del SIEM caro y mantienes todo retenido en el almacenamiento barato.

### Migración gradual de SIEM {#migração-gradual-de-siem}

- Empieza enviando una fracción pequeña de los eventos al nuevo SIEM (por ejemplo, 10 %), manteniendo el resto en el destino actual.
- Sigue la salud del nuevo destino y aumenta la fracción poco a poco.
- Cuando tengas confianza, corta el 100 % hacia el nuevo destino.

Todo esto se hace ajustando el porcentaje gradual de la regla — sin rehacer la configuración. Consulta [Enrutamiento gradual (canary)](./routing-canary.md).

### Aislamiento por cliente (MSSP) {#isolamento-por-cliente-mssp}

- Cada cliente tiene su propio destino, con sus propias credenciales.
- Un cliente nunca ve los destinos ni las reglas de otro.

## Resolución de problemas {#resolução-de-problemas}

### El evento no llega al destino {#o-evento-não-chega-ao-destino}

1. En **Enruta → Rutas**, revisa la condición de la regla — ¿realmente coincide con el evento que esperas?
2. En **Enruta → Destinos**, abre el destino y usa la **Prueba de conexión**.
3. En **Visión general → Salud del pipeline**, verifica si el destino tiene la cola acumulándose.
4. En **Normaliza → Cuarentena**, mira si el evento fue retenido y por qué.

### La cola del destino está creciendo {#a-fila-do-destino-está-crescendo}

La cola crece cuando la entrega es más lenta que la llegada de eventos.

1. Abre el destino en **Enruta → Destinos** y mira el tamaño de la cola en la pestaña de salud.
2. Aumenta los **envíos simultáneos** en la configuración de entrega del destino, dentro de lo que el destino puede aguantar.
3. Verifica que el destino esté respondiendo: usa la **Prueba de conexión** en el propio destino para comprobar que es accesible y responde rápido.

### La cola de reenvío está creciendo {#a-fila-de-reenvio-está-crescendo}

Muchos eventos están siendo rechazados.

1. En **Enruta → Destinos**, abre el destino y mira la cola de reenvío, agrupada por tipo de error. (La Cuarentena es otra cosa: guarda fallas de **normalización**, no rechazos de destino, y no tiene filtro por destino.)
2. Si los eventos son demasiado grandes, corta el payload bruto en el mapeo (bloque `raw_reduction`) o activa **Descartar el evento bruto** en la regla de ese destino. Vale solo para eventos nuevos — lo que ya está en la cola no se reduce al reprocesarse. No recurras a la redacción de PII para esto — consulta [Reducción de volumen y costo](./reducao-de-volume.md).
3. Si es una falla de credencial, usa la **Prueba de conexión** del destino y actualiza la credencial.

## Próximos pasos {#próximos-passos}

- [Catálogo de Destinos](./destinations.md) — todos los tipos y sus campos.
- [Destino Wazuh](./destination-wazuh-syslog.md) — configurar el destino predeterminado.
- [Splunk HEC](./destination-splunk-hec.md) — configurar Splunk.
- [Guía de Enrutamiento](./routing.md) — armar reglas de enrutamiento.
- [Redacción de PII](./pii-redaction.md) — ocultar datos sensibles por regla.
- [Observabilidad](./observability.md) — seguir la salud de la entrega.
- [Normalización](../normalization/overview.md) — cómo se estandarizan los eventos.
