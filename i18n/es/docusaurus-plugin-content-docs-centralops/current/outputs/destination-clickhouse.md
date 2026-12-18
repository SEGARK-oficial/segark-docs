---
sidebar_position: 11
title: "Destino: ClickHouse"
description: Envía eventos normalizados a ClickHouse desde la pantalla de Destinos, en lotes con reintento automático, para análisis columnar, dashboards y BI vía SQL.
---

# Destino: ClickHouse

El destino **ClickHouse** entrega los eventos ya normalizados por CentralOps directamente a tu ClickHouse, una base de datos columnar optimizada para análisis de alto volumen y baja latencia. Creas y administras todo desde la interfaz, en la pantalla de Destinos.

Esta pantalla solo aparece para los administradores de la plataforma.

## Cuándo usarlo {#quando-usar}

- **Almacenar un gran volumen de eventos para análisis en tiempo real.** ClickHouse está optimizado para la ingestión y la consulta rápida de miles de millones de registros; ideal para SIEM y observabilidad con retención larga.
- **Alimentar dashboards e investigación analítica.** Los eventos salen de CentralOps ya normalizados y quedan listos para que armes agregaciones, series temporales y correlaciones en ClickHouse.
- **Integrar con herramientas de BI y análisis.** Los datos en ClickHouse pueden ser consumidos por Grafana, Metabase o cualquier herramienta de BI que hable SQL, sin necesidad de replicarlos en otro lugar.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Para crear el destino, ten a mano:

- **Dirección de ClickHouse**: la URL de tu instancia, incluido el puerto HTTPS (por ejemplo, `https://clickhouse.exemplo.com:8443`). Quien administra ClickHouse proporciona esa dirección.
- **Usuario**: generalmente `default` o un usuario dedicado creado en ClickHouse.
- **Contraseña del usuario**: CentralOps guarda esa contraseña cifrada; nunca aparece en pantalla después de guardarla.
- **Base de datos (database) y tabla**: la base de datos predeterminada es `default` y la tabla predeterminada es `centralops_events`. La tabla debe tener columnas que correspondan a los campos de los eventos normalizados (o deja activado "Ignorar campos desconocidos" para mayor flexibilidad).

> La tabla en ClickHouse la crea el equipo que administra ese entorno, o la creas tú antes vía SQL. En CentralOps solo informas qué base de datos y tabla usar.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Recolecta -> Integraciones** para confirmar que tus fuentes ya están recolectando; luego ve a **Enruta -> Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **ClickHouse**.
4. Completa los campos siguientes.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificar este destino (p. ej.: "ClickHouse Análisis"). |
| **URL** | La dirección completa de la instancia de ClickHouse, con `https://` y el puerto (p. ej.: `https://clickhouse.exemplo.com:8443`). |
| **Base de datos** | La base de datos en ClickHouse (predeterminado: `default`). |
| **Tabla** | El nombre de la tabla (predeterminado: `centralops_events`). Informa SOLO el nombre de la tabla; si necesitas especificar la base de datos, usa el campo Base de datos, no califiques el nombre aquí. |
| **Usuario** | El usuario de ClickHouse (predeterminado: `default`). |
| **Contraseña** | La contraseña del usuario. Queda cifrada después de guardar. |
| **Payload** | Qué enviar por evento: `envelope` (canónico de CentralOps, con `_centralops` y `raw`) u `ocsf` (solo el evento OCSF 1.8, para un consumidor nativo de OCSF). Predeterminado: `envelope`. |
| **Forma de la fila** | `flat` (predeterminado): las claves del evento son columnas de la tabla. `wrapped`: el evento va completo en UNA columna, definida por el campo "Columna del evento", más columnas de etiqueta. |
| **Columna del evento** | Solo con la forma `wrapped`: nombre de la columna que recibe el evento completo (p. ej.: `event`). |
| **Columnas de etiqueta** | Solo con la forma `wrapped`: pares `columna=valor` separados por línea, para columnas fijas junto al evento (p. ej.: `source_type=meu_feed`). Sin plantilla, solo valores literales. |
| **Ignorar campos desconocidos** | Recomendado activado: CentralOps no falla si hay columnas en la tabla que no existen en los eventos (los valores predeterminados se ignoran en el INSERT). |
| **async_insert** | Por defecto desactivado. Cuando se activa, usa el modo de INSERT asíncrono de ClickHouse (igualmente espera la persistencia). |
| **Verificar TLS** | Mantenlo activado para garantizar una conexión segura. |
| **CA bundle** | Ruta a un certificado personalizado (opcional). Normalmente la define el equipo de infraestructura en el momento del despliegue. |

### Sobre la verificación TLS y los certificados propios {#sobre-a-verificação-tls-e-certificados-próprios}

Mantén **Verificar TLS** activado siempre que sea posible, garantiza que CentralOps realmente está hablando con tu ClickHouse.

Si tu ClickHouse usa un certificado propio (autofirmado o de una autoridad interna), la confianza en ese certificado la define el equipo de infraestructura en el momento del despliegue. Si la conexión segura falla por el certificado, habla con el administrador de la plataforma para que registre el certificado correcto. No necesitas manejar archivos de certificado desde la interfaz.

### Guardar el destino {#salvar-o-destino}

Haz clic en **Guardar** para crear el destino. Queda **activo** (badge verde) y empieza a recibir los eventos enrutados hacia él.

### Probar la conexión {#testar-a-conexão}

Después de crear el destino, abre la página de detalles y usa el botón **Probar** (ícono de play) en el encabezado. CentralOps verifica:

- conectividad con la instancia de ClickHouse;
- credencial (usuario y contraseña);
- existencia de la base de datos y la tabla;
- compatibilidad entre las columnas emitidas y las de la tabla (detecta el error silencioso de forma+payload incompatibles).

Si la prueba pasa, la conexión está OK. Si falla, el informe detallado ayuda a identificar el problema: falta de permisos, tabla no encontrada o incompatibilidad de esquema.

> La prueba de conexión valida la configuración sin enviar datos reales; úsala antes de activar el enrutamiento hacia ese destino en producción.

### Simular la forma de la fila {#simular-a-forma-da-linha}

Usa el botón **Simular** (ícono de ojo) para visualizar exactamente cuál será la fila JSON enviada a ClickHouse, con tu configuración actual de `payload` y `row_shape`. Esto ayuda a confirmar que el formato coincide con la tabla antes de activar el enrutamiento.

La simulación muestra la forma sin enviar datos; es solo una vista previa para verificación.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada del funcionamiento interno, ya viene ajustado para una entrega eficiente a ClickHouse. Vale la pena entender el comportamiento:

- **Envío en lotes.** Los eventos se agrupan y se envían en bloques, lo que es más eficiente que enviarlos uno por uno. Cada fila del INSERT es un evento en formato JSON.
- **Reintento automático.** Si ClickHouse rechaza o queda no disponible por un instante, CentralOps intenta reenviar por sí solo, esperando un poco más entre cada intento.
- **Protección contra destino inestable.** Si ClickHouse empieza a fallar de forma persistente, CentralOps pausa el envío por un breve período y vuelve a intentar automáticamente.
- **Entrega al menos una vez.** En una caída en el momento equivocado, un evento puede llegar duplicado. Cada evento lleva un identificador único (`event_id`), así que puedes hacer dedup en ClickHouse usando ese campo.

Los parámetros finos de este comportamiento (tamaño del lote, número de intentos, límites de la protección contra destino inestable) los define el equipo de infraestructura en el momento del despliegue. Si necesitas ajustarlos, habla con el administrador de la plataforma.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta -> Destinos** y selecciona el destino ClickHouse.

El badge de salud muestra la situación actual:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad, sin elementos en la cola de reenvío. |
| Amarillo | Eventos llegando, pero hay elementos detenidos en la cola de reenvío. |
| Rojo | Envío pausado por la protección contra destino inestable o ClickHouse no disponible. |
| Gris | Destino desactivado. |

En la vista del destino sigues las métricas en tiempo real:

- **Eventos por segundo**: ritmo de entrega en la última hora.
- **Volumen**: cuántos datos están saliendo en la última hora.
- **Latencia promedio**: cuánto tarda ClickHouse en responder.
- **Elementos en la cola de reenvío (24 h)**: cuántos eventos fueron rechazados en el último día.

Para ver los eventos que no pudieron entregarse, abre la **cola de reenvío** en la vista del destino. Cada elemento muestra el identificador del evento, el motivo del rechazo informado por ClickHouse, la hora y el contenido exacto que fue rechazado, útil para entender y corregir la causa.

Para una visión más amplia de cómo recorren los datos la plataforma hasta los destinos, usa **Enruta -> Flujo de datos** y **Visión general -> Salud del pipeline**.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **No conecta con ClickHouse, "You must use port 8123 for HTTP"** | ¿Usaste el puerto 9000? Ese es el protocolo nativo TCP de ClickHouse, solo para clientes nativos. Este destino habla HTTP. Usa 8123 (u 8443 con TLS). |
| **No conecta con ClickHouse** | ¿La URL está completa, con `https://` y el puerto correcto? ¿ClickHouse está en línea? Si hay un firewall entre las redes, el equipo de infraestructura debe liberar el acceso al puerto. |
| **La prueba falla con "banco/tabela não encontrados"** | ¿Escribiste el nombre calificado (`database.table`) en el campo Tabla? Sepáralos: `database` en el campo Base de datos, `table` en el campo Tabla. ClickHouse cita los identificadores con acento grave por separado, así que un punto en el nombre pasa a ser parte LITERAL del identificador. |
| **Usuario/contraseña rechazados (error 401 o 403)** | ¿El usuario existe en ClickHouse? ¿La contraseña se escribió correctamente? ¿El usuario tiene permiso de INSERT en la tabla? Verifica en ClickHouse y actualiza el destino. |
| **La prueba falla con "nenhuma chave corresponde" o "linhas VAZIAS"** | La forma (`flat` o `wrapped`) no coincide con la tabla. Si la tabla tiene una columna de evento más columnas de etiqueta, usa la forma `wrapped`. Si tiene una columna por campo OCSF, usa `flat`. Usa el botón Simular (ícono de ojo) para ver qué fila se emitirá. |
| **Eventos rechazados por columna faltante** | ¿La tabla tiene todas las columnas que usan los eventos normalizados, o "Ignorar campos desconocidos" está activado? Si hay campos nuevos que quieres guardar, agrega las columnas a la tabla en ClickHouse. |
| **Envío pausado / "demasiadas solicitudes"** | ClickHouse puede estar sobrecargado. La protección contra destino inestable vuelve a intentar sola tras un breve intervalo; si persiste, contacta al equipo de ClickHouse para revisar la carga o los límites. |
| **Falla de certificado seguro (TLS)** | Ocurre cuando ClickHouse usa un certificado propio que la plataforma aún no reconoce. Esa confianza se configura en el despliegue, habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta -> Destinos**, selecciona ClickHouse y revisa las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./destinations.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
