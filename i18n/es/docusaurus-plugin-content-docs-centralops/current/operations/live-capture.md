---
sidebar_position: 10
title: Captura en vivo
description: "Graba una muestra del tráfico real por un tiempo limitado y ve, evento por evento, cómo llegó, en qué se convirtió y dónde terminó: entregado, descartado o retenido."
---

# Captura en vivo

La captura en vivo graba, por un tiempo determinado, una muestra del tráfico que pasa por el pipeline, y muestra, para cada evento, **cómo llegó**, **en qué se transformó** y **dónde terminó**. Es la herramienta para responder "¿por qué este evento no llegó a mi SIEM?".

A diferencia de las pantallas de métricas, que muestran números agregados, aquí ves el evento en sí.

## Cuándo usarla {#quando-usar}

- Un evento no apareció en el destino y necesitas descubrir en qué punto se detuvo.
- Acabas de crear o modificar una regla de mapeo y quieres verificar el resultado con tráfico real.
- Estás integrando un proveedor nuevo y quieres ver el formato exacto de lo que envía.
- Necesitas enviar un ejemplo real al soporte del proveedor o adjuntarlo a un ticket.

## Cómo iniciarla {#como-iniciar}

Ve a **Configuraciones → Captura en vivo**.

1. Elige la organización (los administradores globales deben nombrarla).
2. Opcionalmente, filtra por proveedor para grabar solo su tráfico.
3. Define la duración. La sesión **expira sola**: no queda grabando olvidada.
4. Inicia. Los eventos aparecen a medida que pasa el tráfico.

:::note[La ventana debe alcanzar una recolección]
Los eventos solo aparecen cuando hay recolección dentro de la ventana. Si el proveedor se consulta cada 5 minutos, una captura de 1 minuto puede terminar vacía sin que nada esté mal. La pantalla distingue "sesión activa y no pasó nada" de "hubo tráfico" para que no confundas los dos casos.
:::

## Qué muestra la pantalla {#o-que-a-tela-mostra}

Cada fila es un evento, con el **desenlace**: lo que realmente le ocurrió:

| Desenlace | Significado |
|---|---|
| **Entregado** | Salió hacia el destino. Una fila por destino. |
| **Falla en la entrega** | Llegó al envío pero el destino lo rechazó, estaba fuera de línea o el disyuntor estaba abierto. |
| **Descartado** | Una regla de enrutamiento con acción **Descartar** borró el evento. La fila muestra **cuál** regla. |
| **Sin ruta** | Ninguna regla coincidió y no había destino predeterminado: fue a la cola de reenvío. |
| **Muestreado fuera** | El muestreo de la regla ahorró este evento. |
| **Suprimido** | El rate-limit por firma de la regla ahorró este evento. |
| **En cuarentena** | Fue retenido en la normalización (mapeo ausente, campo obligatorio faltante, OCSF inválido). |
| **Bloqueado por residencia** | El par evento/destino fue excluido por un conflicto de residencia de datos. |
| **Loop bloqueado** | Evento de una fuente Wazuh que volvería al propio manager. |

Ese es el valor central de la pantalla: antes de ella, todo lo que se recolectaba pero **no** se entregaba quedaba invisible, y "no capturé nada" era indistinguible de "murió en el camino".

## Ver la transformación (la trayectoria del evento) {#ver-a-transformação-a-trajetória-do-evento}

Haz clic en **Inspeccionar** en una fila. Además del payload de ese registro, el panel
arma la **trayectoria**: los registros de todas las etapas del MISMO evento, en
orden de pipeline.

| Etapa | Qué es el payload |
|---|---|
| **Recolectado** | El bruto del proveedor, antes de cualquier normalización. |
| **Enrutado** | El envelope después de normalizar, antes de las transformaciones por destino. |
| **Entregado** | Lo que realmente salió, por destino: después de la redacción de PII, el descarte del bruto y la agregación. |

Esto existe porque el mismo evento aparece con **tres normalizaciones distintas**
en la lista, y antes nada las distinguía. Comparar un registro "en cuarentena" con
uno "entregado" era comparar cosas incomparables.

### Qué admite la pantalla (y por qué) {#o-que-a-tela-admite-e-por-quê}

:::warning[No es bit a bit]
"Recolectado" es el objeto **después del parse**, no los bytes del cable. Para las fuentes
que consultamos por API, el payload se deserializa en el recolector: el espaciado, el orden
de las claves y los escapes del proveedor dejan de existir antes de cualquier punto del
pipeline. Dos recolectores todavía preprocesan el payload (el de Wazuh desenvuelve el
resultado del índice; el de CloudWatch inyecta campos). El único camino donde existen los
bytes exactos es la ingesta por push.
:::

:::warning[El "recolectado" puede ya no estar]
Es el registro más **antiguo** de la trayectoria y, por lo tanto, el primero en salir
cuando el anillo de retención se llena. La pantalla lo dice explícitamente en lugar de
mostrar un panel vacío: un panel vacío se leería como "el proveedor no envió
nada".
:::

:::warning[Los registros previos a la entrega no pasaron por la redacción de PII]
La redacción se configura **por ruta**, y también alcanza el bloque bruto. Un
evento descartado, muestreado fuera o suprimido aparece aquí **en claro**,
incluido lo que el destino habría recibido redactado. Esos registros llevan la
etiqueta "PII no redactada".
:::

:::warning[Con agregación, el evento individual no existe en el destino]
Cuando un destino tiene la agregación activada, el lote se colapsa en métricas
sintéticas antes de salir. El evento original no se entrega individualmente, y
ningún recurso de la captura recupera eso. El registro se marca como agregado.
:::

### Cómo salió por el cable {#como-saiu-no-fio}

Cuando la sesión se inicia con la opción de wire, el registro de entrega lleva el
payload formateado para ese destino, con un **nivel de fidelidad**, porque
"lo que produce el formateador" no es el byte entregado para todos los destinos:

| Nivel | Significado |
|---|---|
| **Exacto** | Es el payload por evento. La nota dice cuál es el empaquetado del lote que lo rodea. |
| **No determinístico** | Syslog: la marca de tiempo, el hostname y el PID se recalculan en cada envío: la línea mostrada nunca será idéntica a la entregada. |
| **Parcial** | Falta una pieza con significado (la línea de acción del `_bulk`, que define la idempotencia; el envelope de solicitud de OTLP). |
| **Sin representación por evento** | El destino graba el **lote completo** comprimido o en columnas (S3, Security Lake). No existe wire por evento, por lo tanto **no hay vista previa**: mostrar un fragmento llevaría a una comparación errónea. |

## Exportar lo capturado {#exportar-o-que-foi-capturado}

Los botones **Exportar CSV** y **NDJSON** descargan la sesión completa.

- **CSV** — se abre directo en Excel. Una fila por evento, con columnas de desenlace,
  ruta, destino, **etapa**, **identificador del evento** y **nivel de fidelidad
  del wire**. Las columnas originales mantienen el orden: las hojas de cálculo y scripts que ya
  consumen el archivo siguen funcionando.
- **NDJSON** — una línea JSON por evento, con la trayectoria completa: etapa,
  tipo de payload, si pasó por la redacción, versión de la configuración del destino en
  el momento de la entrega y el bloque de wire cuando exista.

Usa el identificador del evento para unir las filas de las varias etapas del mismo
evento en el archivo exportado.

Los datos personales se **enmascaran** en el archivo, incluidos los campos OCSF por
ruta (línea de comandos, nombre de dispositivo, direcciones). La máscara preserva la
**estructura**: un identificador de usuario se convierte en `[PII]` pero sigue existiendo,
para que la correlación no se pierda. Exportar **sin** máscara exige permiso de
plataforma: ver en pantalla y extraer un archivo son cosas distintas.

:::info[La captura puede ser muestreada]
Una sesión puede iniciarse capturando una fracción del tráfico. Cuando esto
ocurre, **la ausencia de un evento no prueba que no pasó**. La pantalla
señala la tasa efectiva.
:::

## Límites y privacidad {#limites-e-privacidade}

- La sesión expira sola y hay un tope de sesiones simultáneas por organización.
- El tráfico capturado queda en un almacenamiento temporal con expiración automática: la captura no es un repositorio de eventos.
- Los secretos (tokens, contraseñas, claves de API) se eliminan antes de grabar, incluso cuando aparecen en medio de un texto.
- La captura muestra tráfico real de clientes: trata la pantalla y los archivos exportados con el mismo cuidado que los datos de producción.

## Próximos pasos {#próximos-passos}

- [Campos nuevos (drift)](../pipelines/drift.md) — descubrir lo que envía el proveedor y aún no usas.
- [Enrutamiento](../outputs/routing.md) — las reglas que deciden el desenlace de cada evento.
- [Cuarentena](./quarantine.md) — reprocesar lo que quedó retenido.
