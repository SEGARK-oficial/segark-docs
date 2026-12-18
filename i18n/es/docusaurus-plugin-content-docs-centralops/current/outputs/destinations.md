---
sidebar_position: 2
title: Destinos (catálogo y cómo configurar)
description: "A dónde CentralOps envía tus eventos: tipos de destino, cuándo usar cada uno y cómo crear, probar, monitorear y cambiar credenciales desde la interfaz."
---

# Destinos

Un **Destino** es un lugar a donde CentralOps envía tus eventos ya normalizados: un SIEM (Splunk, Sentinel, Elasticsearch), un bus de mensajes (Kafka), un data lake (S3), un servidor Syslog o un archivo local. Cada destino es independiente: puedes crear, probar la conexión, dar seguimiento a la salud, cambiar la credencial y reprocesar eventos que fallaron, todo desde la interfaz.

Destinos es una pantalla de administrador. La encuentras en el menú **Enruta → Destinos**.

---

## Cuándo usarlos {#quando-usar}

- **Reflejar tus alertas en el SIEM que tu equipo ya opera.** Si el SOC vive dentro de Splunk o de Microsoft Sentinel, crea un destino para ese SIEM y los eventos normalizados pasan a llegar allí automáticamente, en el formato que la herramienta espera.
- **Guardar todo a largo plazo para auditoría y cumplimiento.** Crea un destino S3 (o compatible) para archivar el historial completo de eventos de forma económica, cumpliendo requisitos de retención e investigación retroactiva.
- **Distribuir el mismo evento a varios equipos al mismo tiempo.** Puedes tener varios destinos activos (por ejemplo, Splunk para el SOC, Kafka para el equipo de datos y S3 para el archivo) y CentralOps hace el envío simultáneo a todos ellos.

---

## Cómo elegir el destino correcto {#como-escolher-o-destino-certo}

Usa esta tabla para decidir qué tipo de destino crear:

| Quieres... | Usa el tipo |
|--------------|-----------|
| Enviar al Splunk que ya es tu SIEM principal | **Splunk HEC** |
| Enviar a Microsoft Sentinel / Defender / Azure | **Microsoft Sentinel** |
| Enviar a Elasticsearch u OpenSearch | **Elasticsearch / OpenSearch** |
| Insertar en una base analítica columnar de alto volumen | **ClickHouse** |
| Reenviar a CrowdStrike Falcon Next-Gen SIEM | **CrowdStrike Falcon Next-Gen SIEM** |
| Buscar logs a escala y a largo plazo en CrowdStrike LogScale | **CrowdStrike Falcon LogScale** |
| Archivar a largo plazo para cumplimiento e investigación histórica | **Amazon S3** (o compatible: MinIO, R2, Ceph) |
| Publicar los eventos en un bus para que otros equipos los consuman | **Kafka** |
| Enviar a un stack de observabilidad (OpenTelemetry) | **OpenTelemetry (OTLP)** |
| Reenviar a un SIEM legado o al Wazuh Manager mediante Syslog | **Syslog RFC 3164** o **Syslog RFC 5424** |
| Generar un archivo local para pruebas, respaldo o staging | **Archivo JSONL** |
| Integrar con SOAR, automatización o webhooks personalizados | **Webhook genérico** |
| Centralizar logs de seguridad en la observabilidad de Datadog | **Datadog (Logs)** |
| Enviar al SIEM de Google (Chronicle) | **Google SecOps (Chronicle)** |
| Archivar en formato OCSF estandarizado en el data lake de AWS | **Amazon Security Lake** |

No necesitas elegir solo uno. Es común tener Splunk para la operación del día a día y S3 para retención, funcionando al mismo tiempo.

---

## Catálogo de destinos disponibles {#catálogo-de-destinos-disponíveis}

Todos los tipos a continuación están listos para usar. Al crear un destino, eliges el tipo en una lista y la interfaz muestra solo los campos de ese tipo.

### Splunk HEC {#splunk-hec}

Envío de eventos a Splunk (Enterprise o Cloud) mediante el HTTP Event Collector.

- **Cuándo usarlo:** tu equipo ya opera Splunk como SIEM principal.
- **Qué informas:** dirección (URL) del HEC, índice, sourcetype y si la conexión usa TLS.
- **Credencial:** el token del HEC.

### Elasticsearch / OpenSearch {#elasticsearch--opensearch}

Ingesta de eventos en un clúster Elasticsearch u OpenSearch.

- **Cuándo usarlo:** buscas y armas dashboards en Elastic/OpenSearch (o Kibana).
- **Qué informas:** dirección del clúster, índice y el tipo de autenticación.
- **Credencial:** la API key (cuando la autenticación por clave esté seleccionada).
- **Diferenciales:** evita duplicar eventos en reenvíos y permite borrar eventos por criterio, atendiendo solicitudes de eliminación (LGPD).

### ClickHouse {#clickhouse}

Inserción de eventos en una base analítica columnar (ClickHouse OSS, ClickHouse Cloud o compatible) mediante la interfaz HTTP.

- **Cuándo usarlo:** indexas un volumen alto de eventos para análisis/consulta columnar (data lake de SIEM/observabilidad).
- **Qué informas:** URL, base de datos, tabla, usuario y si quieres ignorar campos sin columna correspondiente.
- **Credencial:** la contraseña del usuario de ClickHouse.
- **Detalles:** consulta [Destino: ClickHouse](./destination-clickhouse.md).

### CrowdStrike Falcon Next-Gen SIEM {#crowdstrike-falcon-next-gen-siem}

Reenvío de eventos a Falcon Next-Gen SIEM mediante un conector HEC.

- **Cuándo usarlo:** operas Falcon NG-SIEM y quieres los eventos normalizados allí para detección y correlación.
- **Qué informas:** la URL del conector HEC (generada en la consola de Falcon) y, opcionalmente, sourcetype/source.
- **Credencial:** el token de ingesta (HEC) de Falcon.
- **Detalles:** consulta [Destino: CrowdStrike Falcon Next-Gen SIEM](./destination-crowdstrike-ngsiem.md).

### CrowdStrike Falcon LogScale {#crowdstrike-falcon-logscale}

Reenvío de eventos a Falcon LogScale (ex-Humio) mediante un endpoint compatible con HEC.

- **Cuándo usarlo:** usas LogScale para la búsqueda de logs a escala y a largo plazo.
- **Qué informas:** la URL de ingesta de LogScale (depende de tu región/cloud) y, opcionalmente, sourcetype/source.
- **Credencial:** el token de ingesta de LogScale.
- **Detalles:** consulta [Destino: CrowdStrike Falcon LogScale](./destination-crowdstrike-logscale.md).

### Amazon S3 {#amazon-s3}

Almacenamiento de objetos para data lake o archivo a largo plazo. Funciona con S3 de AWS y con compatibles (MinIO, Cloudflare R2, Ceph).

- **Cuándo usarlo:** retención a largo plazo, cumplimiento e investigación histórica de bajo costo.
- **Qué informas:** nombre del bucket, región, prefijo de carpeta y si quieres compresión.
- **Credencial:** la clave secreta de acceso (o ninguna, cuando el entorno usa un rol de acceso de la propia nube).
- **Diferenciales:** compresión para reducir costos y eliminación de eventos por criterio (LGPD).

### Microsoft Sentinel {#microsoft-sentinel}

Ingesta en Microsoft Sentinel mediante la API de ingesta de logs.

- **Cuándo usarlo:** tu plataforma de seguridad es Microsoft Defender / Azure / Sentinel.
- **Qué informas:** el endpoint de ingesta, el identificador de la regla de recolección (DCR), el nombre del flujo y los datos de la aplicación de Entra ID (tenant y client).
- **Credencial:** el secreto de la aplicación (client secret).

### Kafka {#kafka}

Publicación de los eventos en un tópico de Apache Kafka.

- **Cuándo usarlo:** otros equipos consumen los eventos desde un bus de mensajes.
- **Qué informas:** los servidores de bootstrap, el tópico, el protocolo de seguridad y el usuario.
- **Credencial:** la contraseña SASL (cuando la autenticación SASL esté activada).

### OpenTelemetry (OTLP) {#opentelemetry-otlp}

Envío de los eventos como logs en el estándar OpenTelemetry (OTLP/HTTP) hacia stacks de observabilidad.

- **Cuándo usarlo:** centralizas logs y métricas en un stack de observabilidad (OpenTelemetry Collector y similares).
- **Qué informas:** el endpoint del colector y, opcionalmente, encabezados y atributos de recurso.
- **Credencial:** normalmente ninguna (la autenticación, cuando existe, va en los encabezados).

### Syslog RFC 3164 {#syslog-rfc-3164}

Reenvío mediante Syslog en el formato clásico (BSD), con el contenido en JSON.

- **Cuándo usarlo:** integración con Wazuh Manager u otro receptor Syslog tradicional.
- **Qué informas:** host, puerto y si la conexión usa TLS.
- **Credencial:** ninguna.

### Syslog RFC 5424 {#syslog-rfc-5424}

Reenvío mediante Syslog en el formato moderno, con datos estructurados.

- **Cuándo usarlo:** integración con SIEMs como QRadar, ArcSight o syslog-ng modernos.
- **Qué informas:** host, puerto y si la conexión usa TLS.
- **Credencial:** ninguna.

### Archivo JSONL {#arquivo-jsonl}

Escritura de los eventos en un archivo local, una línea por evento.

- **Cuándo usarlo:** pruebas, respaldo o área de preparación (staging).
- **Qué informas:** la carpeta donde se escriben los archivos.
- **Credencial:** ninguna.

### Webhook genérico {#webhook-genérico}

Envío de eventos mediante POST HTTP a cualquier endpoint (SOAR, automatización, integraciones ad-hoc).

- **Cuándo usarlo:** integración con una herramienta de orquestación, automatización o SOAR; webhooks en plataformas personalizadas.
- **Qué informas:** URL del endpoint, método HTTP (POST o PUT), modo de autenticación (ninguna, Bearer o Basic), formato de empaquetado (array de eventos o NDJSON), tipo de cuerpo (envelope estándar o eventos normalizados), encabezados personalizados y si valida el certificado TLS.
- **Credencial:** token Bearer o par de usuario y contraseña (Basic auth), según el modo elegido.
- **Diferenciales:** autenticación flexible, múltiples formatos de empaquetado, soporte para encabezados personalizados.

### Datadog (Logs) {#datadog-logs}

Ingesta de eventos en Datadog para observabilidad y análisis de seguridad.

- **Cuándo usarlo:** ya operas observabilidad en Datadog y quieres centralizar allí los logs de seguridad.
- **Qué informas:** sitio de Datadog (datadoghq.com, datadoghq.eu o endpoint personalizado), nombre del servicio, identificador de origen (ddsource) y tags para contexto.
- **Credencial:** la clave de API de Datadog (DD-API-KEY).
- **Diferenciales:** integración nativa con dashboards y alertas de Datadog.

### Google SecOps (Chronicle) {#google-secops-chronicle}

Envío de eventos al SIEM de Google mediante la API de ingesta de logs.

- **Cuándo usarlo:** usas Google SecOps (Chronicle) como SIEM o plataforma de análisis de amenazas.
- **Qué informas:** ID del proyecto, identificador de instancia, región, ubicación de los logs, tipo de log e identificador del reenviador (forwarder).
- **Credencial:** archivo de cuenta de servicio JSON (se autentica vía OAuth2).
- **Diferenciales:** análisis de amenazas integrado a Chronicle, enriquecimiento automático.

### Amazon Security Lake {#amazon-security-lake}

Archivado de eventos en formato Parquet OCSF en el data lake de seguridad de AWS.

- **Cuándo usarlo:** retención centralizada a nivel empresarial, investigación histórica y cumplimiento con el estándar OCSF.
- **Qué informas:** nombre del bucket S3, ID de la cuenta AWS, región, identificador de origen, compresión (Zstandard o Snappy).
- **Credencial:** clave de acceso secreta de AWS (o ninguna, cuando el entorno usa un rol de acceso de la propia instancia EC2/ECS).
- **Requisito previo:** el origen personalizado (custom source) debe estar registrado en Security Lake.
- **Diferenciales:** formato estandarizado (OCSF) compatible con análisis en herramientas diversas, sin límite práctico de retención.

---

## Cómo crear un destino {#como-criar-um-destino}

1. Ve a **Enruta → Destinos**.
2. Haz clic en el botón para crear un nuevo destino.
3. Ponle un **nombre** que identifique el destino (por ejemplo, "Splunk Producción").
4. Elige el **tipo** en la lista: la interfaz ajusta los campos según el tipo seleccionado.
5. Completa los **campos de conexión** que aparezcan (dirección, índice, tópico, bucket, etc.).
6. Si el tipo exige **credencial**, escríbela en el campo indicado. La credencial se cifra al guardar y **nunca se muestra de vuelta**: la pantalla solo indica que hay una credencial guardada.
7. Guarda.

Al guardar, el destino aparece en la lista. A partir de ahí puedes probar la conexión y dar seguimiento a la salud.

### Ajustes de entrega (opcional) {#ajustes-de-entrega-opcional}

Cada destino tiene una **política de entrega** con valores predeterminados que funcionan bien en la mayoría de los casos. Solo necesitas tocar esto si quieres optimizar para un escenario específico:

| Ajuste | Para qué sirve |
|--------|----------------|
| **Tamaño del lote** | Cuántos eventos agrupa CentralOps antes de enviar. Lotes mayores reducen el número de solicitudes; menores reducen la latencia. |
| **Reenvío automático (retry)** | Cuántas veces reintentar, con espera creciente, cuando el destino falla temporalmente. |
| **Protección contra destino inestable** | Pausa los envíos automáticamente cuando el destino acumula fallas seguidas y vuelve solo después de un tiempo, evitando martillar un destino caído. |
| **Modo de simulación (shadow)** | CentralOps formatea y valida los eventos, pero **no los envía**. Útil para previsualizar antes de activar de verdad. |
| **Entrega en orden (ordered)** | Los eventos llegan al destino en el orden en que entraron al pipeline, incluso después de una caída. Actívalo solo si el destino correlaciona por el orden de llegada, como las reglas de secuencia y de frecuencia de Wazuh. A cambio, el destino entrega un lote a la vez y, después de una caída, solo recibe datos nuevos cuando termine de salir lo atrasado. |

Deja los campos en blanco para usar los valores predeterminados del tipo.

:::note
Algunos ajustes más avanzados de procesamiento (concurrencia, límites de cola, tiempo límite de envío) los define el equipo de infraestructura al momento del deploy. Si necesitas modificarlos, habla con el administrador de la plataforma.
:::

:::caution[Campos aún sin efecto]
Los campos de **capa de almacenamiento** (hot/cold) y **días de retención** son informativos en esta versión: puedes completarlos para registrar la intención, pero aún **no ejecutan** cambio de almacenamiento ni expiración automática. Trátalos como una anotación hasta que esta función se libere.
:::

### Enrutamiento automático {#roteamento-automático}

Al crear un destino, CentralOps ya lo incluye automáticamente en el flujo de eventos: no necesitas configurar nada para empezar a recibir eventos en él. Si quieres un control fino sobre qué eventos van a qué destinos, usa la pantalla **Enruta → Rutas** (también solo para administradores).

---

## Probar la conexión {#testar-a-conexão}

Antes de confiar en un destino nuevo, prueba la conexión. Esto valida la credencial y la conectividad **sin** necesidad de esperar eventos reales.

1. En la lista de **Destinos**, localiza el destino.
2. Activa la opción de **probar conexión** junto a él.
3. El resultado aparece al instante:
   - **Éxito:** el destino respondió y la interfaz muestra la latencia (por ejemplo, "conectado, 42 ms").
   - **Falla:** la interfaz muestra el motivo específico (por ejemplo, "tiempo agotado al conectar").

La prueba usa la credencial solo en memoria y no envía eventos.

### Previsualizar el formato (simulación) {#pré-visualizar-o-formato-simulação}

Si quieres ver **exactamente cómo sale el evento** hacia ese destino antes de activarlo, usa el **modo de simulación (shadow)** en la política de entrega. CentralOps formatea un evento de muestra en el formato del destino y muestra el resultado, sin enviar nada de verdad.

---

## Dar seguimiento a la salud {#acompanhar-a-saúde}

La pantalla de **Destinos** muestra la salud de todos los destinos a la vez, con eventos por segundo, volumen y estado de cada uno:

| Estado | Qué significa | Qué hacer |
|--------|-----------------|-------------|
| **Saludable** | Todo bien, sin fallas recientes | Ninguna acción |
| **Degradado** | Funcionando, pero hay eventos que no fueron aceptados en las últimas 24 h | Abre el destino y revisa la cola de reenvío |
| **Inestable** | Los envíos fueron pausados por la protección contra destino inestable (muchas fallas seguidas) | Espera la recuperación automática o revisa la credencial y la disponibilidad del destino |
| **Desactivado** | El destino está apagado | Reactívalo, si corresponde |
| **No disponible** | No fue posible leer la salud en este momento | Inténtalo de nuevo; si persiste, habla con el administrador de la plataforma |

### Cola de reenvío (eventos que no fueron aceptados) {#fila-de-reenvio-eventos-que-não-foram-aceitos}

Cuando un destino rechaza o no logra recibir un evento, este va a la **cola de reenvío** de ese destino. Al abrir el destino, ves los eventos detenidos, agrupados por el motivo de la falla, y puedes **reprocesarlos** (intentar enviar de nuevo) directamente desde la interfaz.

### Eventos recientes y métricas {#eventos-recentes-e-métricas}

En el detalle de cada destino también encuentras:

- **Eventos recientes** que pasaron por ese destino, para una verificación rápida.
- **Métricas a lo largo del tiempo:** eventos por segundo, volumen, rechazos y latencia promedio.

---

## Credenciales {#credenciais}

La credencial de un destino (token, contraseña, clave) siempre está **cifrada** y nunca se muestra de vuelta: la pantalla solo indica que existe.

| Acción | Cuándo usarla | Cómo hacerlo |
|------|-------------|------------|
| **Cambiar la credencial** | Renovación periódica o token vencido | En el detalle del destino, informa la nueva credencial. El envío pasa a usar la nueva sin interrupción. |
| **Revocar la credencial** | La credencial fue comprometida | Revoca desde la interfaz. El destino se desactiva y deja de recibir eventos hasta que registres una nueva credencial. |

Toda lectura, cambio o revocación de credencial queda registrada en el historial del destino, para auditoría.

---

## Historial y trazabilidad {#histórico-e-rastreabilidade}

- **Historial de cambios:** cada destino guarda el registro de creación, edición y eliminación. Las credenciales nunca aparecen en claro en este historial.
- **Trazabilidad del evento:** puedes verificar por qué destinos pasó un evento específico y el resultado de la entrega en cada uno. Este rastro queda disponible por un período limitado (algunos días).

---

## Problemas comunes {#problemas-comuns}

| Síntoma | Causa probable | Qué hacer |
|---------|----------------|-------------|
| La prueba pasa, pero los eventos no llegan | Destino desactivado o sin ruta | Verifica el estado en la pantalla de Destinos; ajusta el enrutamiento en **Enruta → Rutas** |
| La cola de reenvío crece y el destino queda "inestable" | Credencial vencida o destino caído | Prueba la conexión; cambia la credencial si es necesario; verifica que el destino esté disponible |
| Error de evento demasiado grande | El evento superó el tamaño aceptado por el destino | Reduce el tamaño del lote o ajusta la normalización |
| Error de autenticación | Token inválido o revocado | Cambia la credencial y revisa el historial del destino |
| Latencia alta | El destino está lento o sobrecargado | Verifica el rendimiento del destino; los ajustes finos de concurrencia los hace el equipo de infraestructura |
| Eventos duplicados | Reenvío tras una falla temporal en destinos que garantizan "al menos una vez" | Es esperable; la deduplicación queda a cargo del destino final |

---

## Próximos pasos {#próximos-passos}

- **Controlar qué eventos van a cada destino:** [Enrutamiento](./routing.md)
- **Ajustar la normalización antes del envío:** [Mapeo y Normalización](../normalization/overview.md)
- **Ver métricas y rastros de entrega:** [Observabilidad](./observability.md)
