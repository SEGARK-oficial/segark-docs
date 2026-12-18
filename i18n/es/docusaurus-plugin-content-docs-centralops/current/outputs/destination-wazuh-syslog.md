---
sidebar_position: 3
title: "Destino: Syslog y JSONL"
description: Entrega eventos como Syslog RFC 3164 a Wazuh, RFC 5424 a Graylog, Splunk o QRadar, o escribe en un archivo JSONL local como copia durable.
---

# Syslog y JSONL

CentralOps puede entregar los eventos normalizados a un destino externo en formato **Syslog** (estándares RFC 3164 y RFC 5424) o escribirlos en un **archivo JSONL local**. Así integras la plataforma con Wazuh, Graylog, QRadar, Splunk y cualquier SIEM que reciba syslog — o mantienes una copia local de todo lo que pasó por la plataforma.

> **Quién configura:** solo el administrador crea y edita destinos y rutas (menú **Enruta → Destinos** y **Enruta → Rutas**). Cualquier analista o ingeniero puede seguir el estado de la entrega en **Visión general → Salud del pipeline**.

## Cuándo usarlo {#quando-usar}

| Escenario de SOC | Modo recomendado |
|---|---|
| Ya usas **Wazuh** como SIEM central y quieres que las alertas de Sophos, Defender, AWS, etc. lleguen allí normalizadas. | **Syslog RFC 3164** — Wazuh reconoce el JSON automáticamente. |
| Tu equipo investiga en **Graylog** (o Splunk Heavy Forwarder / QRadar) y quiere aprovechar los campos estructurados del syslog moderno. | **Syslog RFC 5424** — usa el bloque de datos estructurados. |
| Necesitas una **copia durable** de todos los eventos para auditoría, o un *fallback* por si el SIEM deja de estar disponible. | **Archivo JSONL local** — escribe cada evento en disco, independiente de la red. |

## Los tres modos de entrega {#os-três-modos-de-entrega}

| Modo | Adónde va | Cuándo elegirlo |
|------|---------------|-------------------|
| **Syslog RFC 3164** | Wazuh, QRadar, Splunk y SIEM que aceptan syslog clásico. | Es el camino recomendado para **Wazuh**: el evento va como JSON y se reconoce automáticamente. |
| **Syslog RFC 5424** | Graylog, Splunk Heavy Forwarder, QRadar. | Cuando el destino sabe leer los **datos estructurados** del syslog moderno. No es lo ideal para Wazuh estándar. |
| **Archivo JSONL local** | Un archivo en el propio servidor de CentralOps. | Buffer durable, auditoría o copia paralela de lo que sale hacia el SIEM. |

En todos los modos, cada evento sale ya **normalizado** y acompañado de los metadatos internos que la plataforma agrega (origen, integración y hora de recolección), para que el SIEM pueda filtrar y correlacionar. Cuando la ruta reduce el volumen, ese mismo bloque trae las **etiquetas de reducción** descritas más abajo — valen para los tres modos y cambian cómo debe leerse el dato.

## Syslog RFC 3164 (recomendado para Wazuh) {#syslog-rfc-3164-recomendado-para-wazuh}

Es el formato clásico de syslog. El evento viaja como JSON completo y Wazuh, en la configuración estándar, reconoce ese JSON por sí solo.

### Cómo configurar {#como-configurar}

1. Abre el menú **Enruta → Destinos**.
2. Agrega un nuevo destino y elige el tipo **Syslog RFC 3164**.
3. Completa los campos de conexión:

   | Campo | Qué informar |
   |-------|----------------|
   | **Host** | La dirección de tu receptor syslog (p. ej.: el servidor de Wazuh). |
   | **Puerto** | El puerto en que escucha el receptor (514 es el estándar de syslog). |
   | **Usar TLS** | Actívalo para cifrar la conexión. Recomendado siempre que el destino lo soporte. |

4. Usa la acción de **probar la conexión** en la propia pantalla. Si la prueba pasa, guarda el destino.
5. Ve a **Enruta → Rutas** y crea una ruta que envíe los eventos deseados a ese destino.

> **Sobre el certificado (TLS):** si tu SIEM usa un certificado público (Let's Encrypt, DigiCert, etc.), no hay que hacer nada más que activar TLS. Si usa un certificado interno/propio, CentralOps necesita confiar en su autoridad certificadora (CA). **Esa CA la instala en la plataforma el equipo de infraestructura en el momento del despliegue.** Si la prueba de conexión reporta un error de certificado, habla con el administrador de la plataforma para que se agregue la CA de tu SIEM.

### Qué recibe Wazuh {#o-que-o-wazuh-recebe}

Wazuh recibe la alerta como JSON y ve, además de los campos del evento, un bloque de **metadatos internos** que agrega la plataforma — con la integración de origen, la plataforma y la hora de recolección. Usa esos campos en Wazuh para filtrar por origen (p. ej.: separar lo que vino de Sophos de lo que vino de Defender).

#### Etiquetas de reducción — lee esto antes de sacar cualquier conclusión {#rótulos-de-redução--leia-antes-de-concluir-qualquer-coisa}

Si la ruta que alimenta este destino tiene la reducción de volumen activada (**Enruta → Rutas**), el mismo bloque de metadatos trae etiquetas que **cambian la lectura del dato**:

| Etiqueta | Qué significa | Qué hacer con ella |
|--------|-----------------|---------------------|
| `_centralops.raw_dropped: true` | El evento **bruto del proveedor fue eliminado por esta ruta**. El evento normalizado llegó íntegro; solo la copia original no vino. | No abras un ticket con el proveedor por un campo ausente: fuimos **nosotros** quienes lo cortamos, en esta entrega. Para ver el bruto, consulta otra ruta que lo preserve (el data lake, por ejemplo) o pide al administrador que desactive el descarte en esta ruta. |
| `_centralops.sample_rate` | La **fracción de los eventos que esta ruta entregó** (`0.1` = 1 evento entregado por cada 10 que pasaron). La etiqueta solo se estampa cuando el muestreo realmente actuó: en una ruta con **Proteger detección** activada no se muestrea nada y la etiqueta no viene. | Reescala cualquier conteo hecho a partir de aquí — divide por el valor de la etiqueta (con `0.1`, multiplica por 10). |

Ignorar estas dos etiquetas lleva al analista a una conclusión errónea sobre el dato que está viendo: sin `raw_dropped`, "el proveedor dejó de enviar este campo"; sin `sample_rate`, un panel de conteo muestra una fracción del volumen real y un pico de actividad pasa inadvertido.

> **¿Los eventos no aparecen en Wazuh?** En la configuración estándar, Wazuh reconoce automáticamente los eventos en formato RFC 3164 enviados por CentralOps. Si aun así no aparecen, pide al administrador de Wazuh que confirme que el reconocimiento de eventos en JSON está activo en el receptor.

:::info[Anti-loop: Wazuh como fuente]
Si recolectaste eventos **de un Wazuh** y estás intentando enrutarlos de vuelta **al mismo Wazuh** mediante un destino syslog, serán **suprimidos** para evitar un loop infinito (evento recolectado → reenviado → recolectado de nuevo). Esa supresión se registra en el log como `loop_blocked`. Si quieres reenviarlos a otro Wazuh, usa una dirección de red diferente para cada uno. Para más detalles, consulta la documentación de [Wazuh](../integrations/wazuh.md).
:::

## Syslog RFC 5424 (Graylog, Splunk, QRadar) {#syslog-rfc-5424-graylog-splunk-qradar}

Es el formato de syslog moderno, con un bloque de **datos estructurados** que destinos como Graylog saben extraer en campos propios.

### Cómo configurar {#como-configurar-1}

El paso a paso es el mismo que el de RFC 3164 — en **Enruta → Destinos**, elige el tipo **Syslog RFC 5424** e informa **Host**, **Puerto** y **Usar TLS**. Luego crea la ruta en **Enruta → Rutas**.

> **No uses RFC 5424 para Wazuh estándar.** Wazuh, en la configuración común, no lee el JSON cuando viene en este formato. Para Wazuh, prefiere **RFC 3164**.

## Archivo JSONL local {#arquivo-jsonl-local}

En este modo, cada evento se escribe como una línea de JSON en un archivo en el propio servidor de CentralOps, con un archivo nuevo cada día. Sirve como buffer durable y copia de auditoría.

### Cómo configurar {#como-configurar-2}

1. En **Enruta → Destinos**, agrega un destino del tipo **Archivo JSONL (local)**.
2. Crea la ruta correspondiente en **Enruta → Rutas**.

> **Dónde quedan los archivos y por cuánto tiempo:** la carpeta de escritura y la política de retención/limpieza de los archivos JSONL las define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiar la ubicación, el período de retención o la compresión de los archivos, habla con el administrador de la plataforma.

### Para qué sirve {#para-que-serve}

- **Buffer durable:** los eventos se escriben en disco, independiente de que el SIEM esté accesible.
- **Fallback:** si el syslog se cae, los eventos se acumulan localmente en lugar de perderse.
- **Auditoría:** mantienes una copia local de todo lo que pasó por la plataforma.

## Seguir la entrega {#acompanhar-a-entrega}

Cualquier usuario puede verificar si los eventos están saliendo, sin necesitar acceso de administrador.

1. Abre el menú **Visión general → Salud del pipeline**.
2. Ubica el destino o la ruta que quieres seguir.
3. Observa el indicador de estado:
   - **Verde / saludable** — los eventos se están entregando con normalidad.
   - **Rojo / con error** — pasa el mouse sobre el indicador para ver el mensaje del error (por ejemplo, falla de conexión o de certificado).

En esa pantalla también sigues el volumen de eventos, la latencia y la cantidad de eventos aún en espera de envío.

## Resolución de problemas {#resolução-de-problemas}

| Síntoma | Qué verificar |
|---------|-----------------|
| **La prueba de conexión falla.** | Confirma **Host** y **Puerto** en la pantalla del destino (**Enruta → Destinos**). Si el destino está en otra red, el acceso de red entre la plataforma y el SIEM es responsabilidad del equipo de infraestructura — habla con el administrador. |
| **Error de certificado en la prueba de conexión.** | CentralOps no confía en la autoridad certificadora de tu SIEM. Pide al administrador de la plataforma que agregue la CA del destino. Consulta la nota sobre el certificado en la sección de RFC 3164. |
| **La prueba pasa, pero los eventos no llegan al SIEM.** | En **Enruta → Rutas**, revisa que la ruta no tenga un filtro demasiado restrictivo (por ejemplo, filtrando solo severidad "crítica" y descartando el resto). En **Visión general → Salud del pipeline**, confirma que el destino está saludable y que hay eventos saliendo. |
| **Los eventos llegan a Wazuh, pero en un formato inesperado.** | Confirma que la ruta está usando **Syslog RFC 3164** (y no 5424). Si aun así Wazuh no reconoce el contenido, pide al administrador de Wazuh que verifique el reconocimiento de eventos en JSON en el receptor. |
| **Espera de envío acumulándose.** | En **Visión general → Salud del pipeline**, un número alto de eventos en espera suele indicar que el destino está lento o no disponible. Verifica el estado del destino y el mensaje de error en el indicador. |

## Casos de uso {#casos-de-uso}

### Centralizar varias plataformas en Wazuh {#centralizar-várias-plataformas-no-wazuh}

Crea una ruta por plataforma de origen, todas apuntando al destino **Syslog RFC 3164** de Wazuh:

- Eventos de Sophos → Syslog RFC 3164 (Wazuh)
- Eventos de Defender → Syslog RFC 3164 (Wazuh)
- Eventos de AWS → Syslog RFC 3164 (Wazuh)

Todos llegan a Wazuh ya normalizados y con los metadatos de origen, lo que permite filtrar por plataforma directamente allí.

### Enviar en paralelo a Wazuh y Graylog {#enviar-em-paralelo-para-wazuh-e-graylog}

Usa el **envío simultáneo a varios destinos** con filtros diferentes por ruta:

- Severidad alta/crítica → Syslog RFC 3164 (Wazuh)
- Severidad media o superior → Syslog RFC 5424 (Graylog)

Así Wazuh recibe lo prioritario y Graylog guarda una visión más granular para investigación y auditoría.

### Buffer local con fallback de syslog {#buffer-local-com-fallback-de-syslog}

Crea dos rutas para los mismos eventos:

- Todos los eventos → Archivo JSONL local
- Todos los eventos → Syslog RFC 3164 (Wazuh)

El archivo JSONL funciona como caché durable: si el syslog deja de estar disponible, los eventos siguen preservados localmente.

## Próximos pasos {#próximos-passos}

- **Crear la ruta de entrega:** menú **Enruta → Rutas**.
- **Ajustar cómo se mapean los campos:** menú **Normaliza → Mapeos**.
- **Seguir la salud de la entrega:** menú **Visión general → Salud del pipeline**.
