---
sidebar_position: 6
title: "Destino: S3 / Object Store (data lake)"
description: Graba eventos normalizados en un bucket S3 o compatible (MinIO, Wasabi, Ceph, R2), por organización y fecha, sin duplicados, para auditoría y retención.
---

# Destino: S3 / Object Store (data lake)

El destino **S3 / Object Store** graba tus eventos normalizados en un bucket de almacenamiento (AWS S3 o compatible, como MinIO, Wasabi, Ceph y Cloudflare R2), formando un "lago frío" de datos: almacenamiento barato, de retención larga, ideal para auditoría y consulta bajo demanda. CentralOps organiza los archivos por organización y por fecha, y garantiza que el reenvío de un mismo lote no genere duplicados en el bucket.

Como implica la creación y la gestión de destinos, esta pantalla está disponible solo para los **administradores** de la plataforma. Los operadores y analistas pueden consultar el estado de entrega, pero la configuración la hace el admin.

## Cuándo usarlo {#quando-usar}

Usa el destino S3 cuando necesites almacenamiento durable y de bajo costo para grandes volúmenes de eventos, sin la urgencia de una consulta en tiempo real:

- **Retención de largo plazo para cumplimiento.** Mantener todas las alertas de Wazuh (o de cualquier integración) por 1 año, 5 años o 7 años para atender auditorías de LGPD, ISO o requisitos del cliente, sin inflar el costo de tu SIEM principal.
- **Data lake para el equipo de analytics/BI.** Centralizar todos los eventos normalizados en un único bucket para que el equipo de datos ejecute consultas analíticas (volumen de incidentes por mes, tendencias por severidad) con las herramientas de lago que ya utiliza.
- **Copia de seguridad independiente del SIEM.** Mantener un archivo histórico fuera de la plataforma de búsqueda caliente, como red de seguridad en caso de que un destino principal (Sentinel, Splunk, Elastic) deba reconstruirse o reindexarse.

## Cómo funciona el destino {#como-o-destino-funciona}

| Aspecto | Comportamiento |
|---------|---------------|
| **Formato de los archivos** | Una línea por evento, en texto JSON; por defecto los archivos se comprimen para ocupar menos espacio. |
| **Organización en el bucket** | Los archivos se separan por organización y por fecha (año/mes/día), lo que facilita localizar y consultar un período específico. |
| **Sin duplicados en el reenvío** | Cuando se reenvía el **mismo lote** de eventos, CentralOps sobrescribe el archivo existente en vez de crear una copia: el reenvío es seguro y no infla el bucket. |
| **Retención** | Este destino se clasifica como almacenamiento de retención larga, con aplicación automática del plazo de retención configurado. |

:::info[Sobre duplicados en la lectura]
Si un lote se reprocesa de forma **parcial** (por ejemplo, cuando algunos eventos vuelven por la cola de reenvío), CentralOps puede grabar un archivo nuevo en vez de sobrescribir; entonces, en casos raros, el mismo evento puede aparecer en dos archivos. Cada evento lleva un identificador único, y las herramientas de consulta del lago pueden eliminar duplicados por ese identificador al momento de leer. Esto es esperado y no indica un error.
:::

## Antes de empezar {#antes-de-começar}

Para que CentralOps pueda grabar en el bucket, tres cosas deben estar listas. Los dos primeros ítems son tareas de nube que normalmente quedan con el equipo de infraestructura o de cloud:

1. **Un bucket ya creado y accesible.** Se recomienda mantener desactivados el versionado y las reglas de ciclo de vida (lifecycle) del bucket: CentralOps ya se ocupa de la deduplicación y la retención, y esas opciones del proveedor pueden entrar en conflicto con ese control.
2. **Permiso de acceso al bucket.** CentralOps necesita permiso para leer, grabar, listar y borrar objetos en el bucket. Quien administra la cuenta de nube debe conceder ese permiso a la plataforma, ya sea mediante una identidad gestionada de la propia nube o mediante una clave de acceso. Si no administras la cuenta de nube, pide a tu administrador de nube que prepare el permiso antes de continuar.
3. **La credencial de acceso disponible en CentralOps**, si el acceso es por clave (mira el paso a paso de abajo).

:::note[Forma de autenticación]
La elección entre usar la identidad gestionada de la nube (sin clave explícita) o una clave de acceso, y el permiso correspondiente, la define el equipo de infraestructura en el momento del despliegue y de la configuración de la cuenta de nube. Si necesitas cambiarla, habla con el administrador de la plataforma o con el administrador de nube.
:::

## Paso 1: Crear el destino {#passo-1-criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Haz clic en el botón de crear un nuevo destino.
3. En tipo de destino, elige la opción **S3 / Object Store**.
4. Dale al destino un nombre claro (por ejemplo, "Data Lake - Producción"), que ayude a identificarlo después en las pantallas de enrutamiento y de salud.

## Paso 2: Completar la configuración {#passo-2-preencher-a-configuração}

Completa los campos del formulario. Los nombres pueden variar ligeramente en la pantalla; abajo está lo que significa cada uno y dónde obtenerlo:

| Qué informar | Descripción |
|----------------|-----------|
| **Nombre del bucket** | El bucket de destino, ya creado por el equipo de nube. |
| **Región** | La región del bucket (por ejemplo, la región de AWS donde se creó). |
| **Prefijo / carpeta raíz** | Carpeta base dentro del bucket donde se guardarán los archivos. Útil para separar ambientes (producción, prueba). |
| **Endpoint** | Complétalo solo si usas un almacenamiento compatible que no sea AWS (MinIO, Wasabi, Ceph, R2). Para AWS S3, déjalo en blanco. La dirección correcta la entrega tu equipo de nube. |
| **Compresión** | Mantén la compresión activada (predeterminado) para ahorrar espacio, salvo indicación contraria. |

**Credencial de acceso:**

- **Si el acceso usa la identidad gestionada de la nube:** marca la opción correspondiente y no completes ninguna clave: la plataforma usa el permiso ya concedido a la propia infraestructura.
- **Si el acceso usa clave:** informa el identificador de la clave de acceso y guarda la parte secreta de la credencial en la bóveda de la plataforma, usando el botón de guardar credencial. La parte secreta se cifra y nunca queda visible en texto plano.

## Paso 3: Probar la conexión {#passo-3-testar-a-conexão}

1. Aún en el formulario del destino, usa el botón de **probar la conexión**.
2. CentralOps intenta alcanzar el bucket y confirma el acceso. Si todo está bien, verás una confirmación de que el bucket es accesible.
3. Si la prueba falla, consulta la sección [Resolución de problemas](#resolução-de-problemas) de abajo antes de guardar.

Al terminar, guarda el destino.

## Paso 4: Enviar eventos al destino {#passo-4-enviar-eventos-para-o-destino}

Crear el destino solo lo registra; solo recibe eventos después de que creas una regla de enrutamiento que apunte a él.

1. En el menú lateral, abre **Enruta → Rutas**.
2. Crea una nueva regla de envío.
3. Define, en la regla:
   - **La condición** — qué eventos van a este destino. Déjala sin condición para enviar todo, o filtra (por ejemplo, solo eventos de severidad alta).
   - **El destino** — selecciona el destino S3 que acabas de crear.
4. Activa y guarda la regla.

## Paso 5: Confirmar que los datos están llegando {#passo-5-confirmar-que-os-dados-estão-chegando}

1. En el menú lateral, abre **Visión general → Salud del pipeline**.
2. Localiza tu destino S3 en la lista.
3. El estado debe aparecer como **Activo** (verde). Si aparece inactivo o con error, es posible que la credencial no se haya resuelto: mira [Resolución de problemas](#resolução-de-problemas).

Después de eso, los archivos comienzan a aparecer en el bucket, separados por organización y por fecha. Quien consulta el lago (el equipo de analytics o de BI) apunta la herramienta de consulta a la carpeta configurada.

## Retención y eliminación de datos {#retenção-e-remoção-de-dados}

El destino S3 ofrece dos controles importantes para el cumplimiento, disponibles en la propia pantalla del destino, en **Enruta → Destinos**:

### Aplicar la retención (limpieza de datos antiguos) {#aplicar-a-retenção-limpeza-de-dados-antigos}

El destino aplica automáticamente el plazo de retención configurado: los archivos más antiguos que el plazo definido se eliminan del bucket. La fecha usada para decidir qué borrar proviene de la **fecha del propio evento** (reflejada en la organización por año/mes/día), no de la fecha en que se grabó el archivo: esto evita que un archivo reescrito "rejuvenezca" y escape de la retención, lo que podría abrir una brecha de cumplimiento.

El **plazo de retención predeterminado** es de 1 año. El valor exacto y la programación de esta limpieza los define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiar el plazo (por ejemplo, a 7 años por exigencia regulatoria), habla con el administrador de la plataforma.

### Borrar los datos de una organización (derecho al olvido — LGPD) {#apagar-os-dados-de-uma-organização-direito-ao-esquecimento--lgpd}

Cuando haga falta atender una solicitud de eliminación bajo la LGPD, el destino permite **borrar todos los datos de una organización** guardados en el bucket. La acción elimina todos los archivos de esa organización (de todos los períodos) y registra lo que se borró para fines de auditoría. Por ser una operación irreversible y sensible, está restringida a administradores y debe hacerse de forma deliberada, en la pantalla del destino.

## Resolución de problemas {#resolução-de-problemas}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"Sin credencial S3" / destino inactivo** | La credencial no se resolvió. Si el acceso es por identidad gestionada de la nube, confirma que la opción correspondiente esté marcada. Si es por clave, confirma que la parte secreta se guardó en la bóveda. Luego, usa el botón de probar la conexión. |
| **"Acceso denegado" / clave inválida** | La credencial o el permiso es incorrecto. Confirma el identificador de la clave y pide al equipo de nube que verifique que el permiso de lectura, escritura, listado y eliminación en el bucket esté concedido. Si usas un almacenamiento no-AWS, confirma con el equipo que la dirección (endpoint) sea correcta. |
| **"Conexión rechazada" / tiempo agotado** | La plataforma no pudo alcanzar el almacenamiento. Generalmente es la red o el firewall bloqueando el acceso: algo que el equipo de infraestructura debe verificar. CentralOps intenta reenviar automáticamente cuando el problema es temporal. |
| **Los archivos no aparecen en el bucket** | Confirma en **Visión general → Salud del pipeline** que el destino esté **Activo**. Verifica también en **Normaliza → Cuarentena** si los eventos no fueron retenidos por algún problema de normalización. Recuerda que los archivos se organizan por la fecha del evento, así que busca en la carpeta de la fecha correspondiente. |
| **Eventos duplicados en el bucket** | Es esperado en reenvíos parciales (algunos eventos vuelven por la cola de reenvío). La eliminación de duplicados se hace al momento de la consulta, por el identificador único de cada evento. El reenvío de un mismo lote completo nunca duplica. |

## Consultar datos ya grabados (search-in-place) {#consultar-dados-já-gravados-search-in-place}

Cuando los eventos están en el bucket S3, puedes hacer búsquedas estructuradas directamente en los archivos guardados, sin reingerir ni cargar todo de nuevo. Usa la pantalla **Detecta → Búsqueda federada** y selecciona la integración de origen S3/Lake.

El dialecto es **Filtros JSON estructurados**: una sintaxis simple de key/value que no requiere SQL:

```json
{
  "filters": [
    { "field": "severity", "op": "gte", "value": 4 },
    { "field": "source", "op": "eq", "value": "sophos" }
  ],
  "limit": 1000
}
```

Los datos consultados quedan aislados por organización: cada org ve solo sus propios eventos guardados en el bucket. Si el bucket está en una región distinta o tiene un endpoint personalizado, esa configuración viene del momento en que se creó el destino.

Para detalles y ejemplos, mira [Búsqueda federada — Filtros JSON](../operations/federated-search.md#filtros-json-lakes3).

## Próximos pasos {#próximos-passos}

- **¿Confirmar que los datos están llegando?** Mira [Salud del Pipeline](../operations/pipeline-health.md).
- **¿Algún evento quedó retenido?** Mira [Cuarentena](../operations/quarantine.md).
- **¿Configurar qué eventos van al lago?** Mira [Enrutamiento](./routing.md).
- **¿Agregar otros destinos?** Mira la [visión general de destinos](./overview.md).
