---
sidebar_position: 3
title: Resolver una tasa alta de cuarentena
description: "Muchos eventos en cuarentena por JSON inválido, campo obligatorio ausente o mapeo roto: diagnóstico en 3 pasos, corrección y limpieza masiva."
---

# Resolver una tasa alta de cuarentena

La **cuarentena** guarda los eventos que llegaron de una integración pero no pudieron normalizarse: JSON inválido, campo obligatorio faltante, tipo de campo erróneo o una regla del mapeo que se rompió. Esta página muestra cómo identificar la causa y limpiar la cola desde la interfaz.

> La cuarentena trata de eventos que **entraron** pero fallaron en la normalización. Una falla al **entregar** un evento ya normalizado a un destino (Wazuh, Splunk, S3, etc.) no es cuarentena: es la cola de reenvío. Consulta [Operación de destinos](../outputs/destination-operations.md).

## Cuándo usarlo {#quando-usar}

- **Pico repentino de cuarentena.** La tarjeta de cuarentena saltó de casi cero a decenas o cientos por hora y necesitas descubrir por qué.
- **Editaste un mapeo y los eventos empezaron a fallar.** Un cambio reciente puede haber roto una regla; es necesario confirmarlo y revertir.
- **Un proveedor cambió la API.** Las respuestas llegaron con campos nuevos, renombrados o con otro tipo, y el mapeo actual ya no los reconoce.

## Dónde ver el problema {#onde-ver-o-problema}

| Pantalla | Qué muestra |
|------|------------------|
| Menú **Visión general -> Dashboard**, tarjeta de cuarentena | Total de eventos en cuarentena creciendo en tiempo real. |
| Menú **Visión general -> Salud del pipeline**, tarjeta de cuarentena | Vista consolidada de la salud de la normalización; la tarjeta de cuarentena se pone roja cuando el volumen sube. |
| Menú **Normaliza -> Cuarentena** | La cola en sí: lista de eventos, proveedor, mensaje de error y acciones de reproceso/descarte. |

Compara la tarjeta de cuarentena con la tarjeta de la **cola de reenvío** en la misma pantalla de **Salud del pipeline**:

- **Solo sube la cuarentena:** el problema es de entrada (parse, mapeo o validación). La causa está en el proveedor o en el mapeo.
- **Solo sube la cola de reenvío:** el problema es de entrega a un destino (conectividad, cuota, formato). Consulta [Operación de destinos](../outputs/destination-operations.md).
- **Suben las dos:** hay más de un problema. Investiga por proveedor y por destino por separado.

## Diagnóstico en 3 pasos {#diagnóstico-em-3-passos}

### 1. ¿Qué cambió recientemente? {#1-o-que-mudou-recentemente}

Antes de tocar cualquier cosa, pregúntate:

- ¿El proveedor cambió la API (respuesta diferente)?
- ¿Se editó algún mapeo y pudo haber roto una regla?
- ¿Se creó una integración nueva?
- ¿Hubo un aumento de tráfico (cliente nuevo, ataque en curso, prueba de carga)?

### 2. ¿Qué proveedor está generando los errores? {#2-qual-fornecedor-está-gerando-os-erros}

1. Ve al menú **Normaliza -> Cuarentena**.
2. Sin filtro, observa la columna de plataforma/proveedor.
3. Identifica qué proveedores concentran los eventos.

Por ejemplo, si el 80 % de los eventos en cuarentena son de un solo proveedor, es ese el que está enviando datos que el mapeo no logra tratar.

### 3. ¿Cuál es el tipo de error? {#3-qual-é-o-tipo-de-erro}

Aún en **Normaliza -> Cuarentena**, abre uno o dos eventos del proveedor problemático y lee el mensaje de error. Los casos más comunes:

| Mensaje (ejemplos) | Qué significa |
|---------------------|-----------------|
| Campo obligatorio ausente (ej.: falta la hora del evento) | El proveedor dejó de enviar un campo o lo renombró. |
| Error de tipo (esperaba texto, recibió número) | El proveedor cambió el tipo de un campo. |
| Error de parse de JSON | El proveedor devolvió un JSON malformado. |
| Evento truncado en el almacenamiento | El evento era demasiado grande y se redujo para caber en el límite; el original no puede reprocesarse. |

## Acciones por tipo de error {#ações-por-tipo-de-erro}

### Campo obligatorio faltante {#campo-obrigatório-faltando}

**Causa:** el proveedor eliminó o renombró un campo.

1. Ve al menú **Normaliza -> Mapeos** y abre el mapeo del proveedor.
2. En el editor de mapeo, localiza la regla del campo que quedó faltante.
3. Apunta la regla al nuevo nombre del campo que envía el proveedor.
4. Guarda. Esto crea una nueva versión del mapeo.
5. Vuelve al menú **Normaliza -> Cuarentena** y reprocesa los eventos del proveedor.
6. Espera cerca de 1 minuto. Los errores deben desaparecer y la cuarentena volver a un valor bajo.

### Cambio de tipo de campo {#mudança-de-tipo-de-campo}

**Causa:** el proveedor empezó a enviar un campo con otro tipo (por ejemplo, texto en lugar de número).

1. Ve al menú **Normaliza -> Mapeos** y abre el mapeo del proveedor.
2. En el editor de mapeo, localiza la regla del campo afectado.
3. Ajusta la regla para convertir el valor al tipo que espera el modelo normalizado.
4. Guarda para generar la nueva versión.
5. Vuelve al menú **Normaliza -> Cuarentena** y reprocesa los eventos.

> Si no estás seguro de cómo ajustar la conversión de tipo, usa la función de vista previa del editor de mapeo (prueba la regla con una muestra) antes de guardar. Así confirmas el resultado sin afectar la producción.

### JSON inválido {#json-inválido}

**Causa:** el proveedor devolvió un JSON malformado. Es raro y casi siempre indica un problema del lado del proveedor.

1. Ve al menú **Normaliza -> Cuarentena** y expande un evento con este error.
2. Inspecciona el contenido en bruto del evento para confirmar que el JSON realmente está roto (comillas o escape incorrectos).
3. Si los eventos están corruptos y no hay forma de repararlos, descártalos desde la pantalla de Cuarentena.
4. Abre un ticket con el soporte del proveedor informando que la respuesta de la API llega con JSON inválido.

### Evento truncado en el almacenamiento {#evento-truncado-no-armazenamento}

**Causa:** el evento era demasiado grande y superó el límite de tamaño de la cuarentena. El contenido se redujo para caber y el original se perdió, por lo que **no hay forma de reprocesar** ese evento.

1. En la pantalla de **Cuarentena**, al expandir el evento, aparece marcado como truncado.
2. Acepta que ese evento específico no puede recuperarse.
3. Investiga por qué el evento es tan grande:
   - ¿El proveedor está enviando payloads gigantes (posible problema en la recolección)?
   - ¿Alguna regla de enmascaramiento está dejando la estructura inflada?

> El límite de tamaño de los eventos en cuarentena lo define el equipo de infraestructura al momento del deploy. Si necesitas aumentarlo, habla con el administrador de la plataforma. Si los destinos también rechazan eventos por tamaño, pide que se revise junto con él el límite del destino.

## Investigando la causa raíz {#investigando-a-causa-raiz}

### El proveedor cambió la API {#o-fornecedor-mudou-a-api}

Cuando todos (o casi todos) los eventos de un proveedor fallan de golpe, sospecha de un cambio de schema en la API.

1. En **Normaliza -> Cuarentena**, abre algunos eventos recientes del proveedor y compara el contenido en bruto con lo que espera el mapeo: ¿faltan campos? ¿surgieron campos nuevos? ¿cambiaron los tipos?
2. Si se confirma, actualiza el mapeo en **Normaliza -> Mapeos** según el nuevo formato y reprocesa la cola.
3. Registra un ticket con el proveedor informando la fecha en que cambió el formato.

### Un mapeo se rompió por error {#um-mapeamento-foi-quebrado-por-engano}

Si la cuarentena se disparó justo después de editar un mapeo, la edición es la principal sospechosa.

1. Ve al menú **Normaliza -> Mapeos** y abre el historial de versiones del mapeo.
2. Compara la versión actual con la anterior para ver qué cambió.
3. Si la versión anterior era correcta, revierte a ella desde el propio historial.
4. La cola de cuarentena suele limpiarse en menos de 1 minuto después del reproceso.

### Cliente nuevo o gran volumen {#cliente-novo-ou-grande-volume}

Cuando solo una parte de los eventos falla (y no el 100 %), el problema tiende a ser de calidad de datos, no de schema.

1. Busca los eventos ya entregados en el destino que los recibió (en EE, usa **Detecta -> Búsqueda federada**).
2. Filtra por las últimas 24 horas y por la plataforma de origen en cuestión.
3. Compara el volumen de antes con el de ahora y estima el porcentaje en cuarentena.

Si el porcentaje de error subió (por ejemplo, de 1 % a 3 %), las causas probables son:

- Un cliente nuevo enviando datos "sucios" (muchos campos inválidos).
- Actividad anormal, como un ataque en curso.
- Una prueba de carga del lado del proveedor.

Identifica qué cliente o qué tipo de evento está fallando y trata el origen.

### Confusión con el enmascaramiento de datos (redacción de PII) {#confusão-com-mascaramento-de-dados-redação-de-pii}

Si una regla de enrutamiento aplica **enmascaramiento de datos** (eliminación de información sensible) antes de enviar a un destino, algunos campos pueden desaparecer y dar la impresión de que el evento "se perdió". Esto **no es cuarentena**: los eventos se normalizaron con éxito.

Para confirmarlo, consulta los eventos en el destino (no en la Cuarentena), filtrando por la plataforma de origen en las últimas horas, y verifica que aparezcan con normalidad. En EE, la misma comprobación puede hacerse en **Detecta -> Búsqueda federada**. Si están allí, la reducción de contenido es el enmascaramiento actuando, y no un error.

> Las reglas de enrutamiento y de enmascaramiento están en el menú **Enruta -> Rutas**, disponible solo para administradores. Si no eres administrador y sospechas que el enmascaramiento es demasiado agresivo, habla con el administrador de la plataforma.

## Limpiando muchos eventos a la vez {#limpando-muitos-eventos-de-uma-vez}

Cuando hay cientos o miles de eventos en la cola, elige el enfoque según la causa.

| Enfoque | Cuándo usarlo | Cómo hacerlo |
|-----------|-------------|------------|
| Corregir y reprocesar | El error es mapeable (nombre o tipo de campo). Es la opción preferida. | Corrige el mapeo en **Normaliza -> Mapeos**, vuelve a **Normaliza -> Cuarentena** y reprocesa la cola. El reproceso se ejecuta en segundo plano; espera algunos minutos. |
| Descartar todo | Los eventos son ruido o de prueba y no vale la pena reprocesarlos. | En **Normaliza -> Cuarentena**, filtra por el proveedor y descarta los eventos seleccionados. No son recuperables desde la cuarentena. |
| Recolección histórica | El error afecta a muchos eventos antiguos, no solo a los recientes. | Tras corregir el mapeo, solicita una recolección histórica de la integración (por ejemplo, de los últimos días). Los eventos antiguos vuelven a procesarse con el mapeo corregido. |

## Prevención {#prevenção}

- Da seguimiento a la tarjeta de cuarentena en **Visión general -> Salud del pipeline** y en **Visión general -> Dashboard** para detectar picos a tiempo.
- Usa el historial de versiones de los mapeos: permite revertir un cambio con pocos clics.
- Tras una actualización grande de un proveedor, prueba el mapeo (vista previa con muestra) antes de aplicarlo en producción.
- Registra los cambios de formato de los proveedores para reaccionar más rápido la próxima vez.
- Si los eventos empiezan a llegar truncados, esto indica que el límite de tamaño puede estar demasiado bajo. Habla con el administrador de la plataforma para revisarlo.

## Próximos pasos {#próximos-passos}

- **¿Editar o revertir un mapeo?** Ve a [Mappings](../normalization/overview.md).
- **¿Hacer triaje de eventos en cuarentena?** Ve a [Cuarentena](../operations/quarantine.md).
- **¿Falla al entregar a un destino?** Ve a [Operación de destinos](../outputs/destination-operations.md).
- **¿Enrutamiento y enmascaramiento?** Ve a [Enrutamiento](../outputs/routing.md).
