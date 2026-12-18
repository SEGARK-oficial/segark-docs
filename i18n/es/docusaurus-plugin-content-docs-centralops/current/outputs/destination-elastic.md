---
sidebar_position: 5
title: "Destino: Elasticsearch / OpenSearch"
description: Configura un destino para enviar tus eventos normalizados a un clúster Elasticsearch u OpenSearch, con entrega sin duplicación y soporte para eliminación LGPD.
---

# Destino: Elasticsearch / OpenSearch

Un **destino** Elasticsearch / OpenSearch envía los eventos ya normalizados por CentralOps a tu clúster de búsqueda. A partir de ahí, usas las herramientas de búsqueda y dashboards del propio clúster (Kibana / OpenSearch Dashboards) para investigar y visualizar los datos.

La entrega se hace sin duplicación: si el mismo evento se reenvía (por ejemplo, tras una inestabilidad de red), no aparece dos veces en el índice.

:::note[Quién configura]
Crear y editar destinos es una tarea de **administrador**. Las pantallas de **Destinos**, **Rutas** y **Flujo de datos** solo aparecen para quien tiene perfil de admin. Los analistas y operadores pueden seguir la salud del destino, pero no crearlo.
:::

## Cuándo usar {#quando-usar}

- **Centralizar varios colectores en un solo clúster.** Recolectas de Sophos, Wazuh y otras plataformas en regiones diferentes y quieres todos los eventos normalizados en un único Elasticsearch, listos para un dashboard unificado en Kibana.
- **Atender a varios clientes (MSSP) en el mismo clúster.** Prestas servicio a múltiples organizaciones y quieres enviar todo a un clúster compartido, manteniendo la separación por organización para consultas y para la eliminación de datos bajo demanda.
- **Retener eventos para conformidad.** Necesitas guardar un historial largo de eventos para auditoría y mantienes un índice dedicado de archivo, con la retención controlada en el propio clúster.

## Antes de empezar {#antes-de-começar}

Reúne esta información sobre el clúster de destino. Si no la tienes, pídela al administrador del clúster Elasticsearch / OpenSearch.

| Qué necesitas | Detalle |
|--------------------|---------|
| **Dirección del clúster** | La URL HTTPS del clúster (por ejemplo, `https://seu-cluster:9200`). |
| **Forma de autenticación** | Una clave de API (Elasticsearch) **o** un par usuario y contraseña (Basic Auth). |
| **Índice de destino** | El nombre del índice donde se escribirán los eventos. |
| **Permisos de la credencial** | La credencial debe poder crear/escribir en el índice y borrar registros (necesario para atender solicitudes de eliminación LGPD). |

### Sobre un certificado TLS propio {#sobre-certificado-tls-próprio}

Si el clúster usa un certificado emitido por una autoridad certificadora (CA) privada, CentralOps necesita reconocer esa CA para validar la conexión con seguridad. **Esta configuración la define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.**

## Cómo crear el destino {#como-criar-o-destino}

Ve al menú **Recolecta → Integraciones** para confirmar que tus colectores están activos y, a continuación, al menú **Enruta → Destinos** para crear el destino.

### 1. Iniciar un nuevo destino {#1-iniciar-um-novo-destino}

En la pantalla de **Destinos**, inicia la creación de un nuevo destino y elige el tipo **Elasticsearch / OpenSearch**.

### 2. Completar los datos de conexión {#2-preencher-os-dados-de-conexão}

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que reconozcas (ej.: "Elasticsearch Producción"). |
| **Dirección del clúster** | La URL HTTPS del clúster. |
| **Índice** | El índice de destino. |
| **Forma de autenticación** | Clave de API, usuario y contraseña, o sin autenticación. |
| **Validar certificado** | Déjalo **activado** siempre que sea posible. Desactivarlo reduce la seguridad de la conexión y solo debe usarse en entornos de prueba. |

### 3. Informar la credencial {#3-informar-a-credencial}

Pega la clave de API (o la contraseña) en el campo indicado. CentralOps cifra esa credencial automáticamente: el valor original nunca se muestra de vuelta ni aparece en los registros.

### 4. Probar la conexión {#4-testar-a-conexão}

Usa el botón de **probar conexión**. CentralOps verifica si puede alcanzar el clúster, si la credencial es válida y si el certificado es aceptado. Verás una confirmación de éxito o un mensaje que indica qué falló.

### 5. Guardar {#5-salvar}

Guarda el destino. Queda activo y empieza a recibir eventos. En la lista de destinos, un indicador de salud muestra la situación actual (consulta [Seguir la salud](#acompanhar-a-saude-do-destino)).

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada de esto: es el comportamiento predeterminado del destino. Conviene conocerlo para interpretar la pantalla de salud:

- **Envío en lotes.** Los eventos se agrupan y se envían en lotes al clúster, lo que mantiene la entrega eficiente en alto volumen.
- **Sin duplicación.** Cada evento lleva un identificador único. Si un lote se reenvía tras un fallo, los eventos que ya llegaron se reconocen y no se escriben de nuevo.
- **Intentos automáticos.** Los fallos temporales (clúster ocupado, no disponible por instantes) generan nuevos intentos automáticos, con espera creciente entre ellos.
- **Protección contra destino inestable.** Si el clúster empieza a fallar de forma persistente, CentralOps pausa el envío por un corto período para no sobrecargarlo, y se reanuda solo cuando vuelve a responder.
- **Cola de reenvío.** Los eventos que no pudieron entregarse (por ejemplo, rechazados por el clúster) quedan guardados en una cola de reenvío, donde puedes inspeccionarlos e intentar enviarlos de nuevo.

### Ajustes avanzados de entrega {#ajustes-avançados-de-entrega}

Parámetros como el tamaño del lote, el número de intentos y el tiempo límite tienen valores predeterminados que atienden a la mayoría de los casos. Cuando el clúster exige un ajuste fino (por ejemplo, lotes menores porque está sobrecargado), el equipo de infraestructura puede revisar esos valores. **Si necesitas cambiarlos, habla con el administrador de la plataforma.**

## Eliminación de datos (LGPD / GDPR) {#exclusão-de-dados-lgpd--gdpr}

Cuando necesitas eliminar los datos de una organización para atender una solicitud de eliminación, CentralOps elimina esos eventos del clúster de destino de forma completa: tanto los que ya fueron entregados como los que aún estaban en la cola de reenvío. La eliminación es segura de repetir: borrar algo que ya no existe no causa error.

Este flujo lo conduce el administrador de la plataforma desde las pantallas de administración. Como CentralOps mantiene la separación por organización al momento de la escritura, la eliminación alcanza exactamente los eventos de la organización indicada.

## Seguir la salud del destino {#acompanhar-a-saude-do-destino}

### Indicador de salud {#indicador-de-saúde}

En la pantalla **Enruta → Destinos**, cada destino muestra un indicador de salud:

| Color | Significado |
|-----|-------------|
| **Verde** | Eventos entregándose normalmente, sin pendientes. |
| **Amarillo** | Los eventos están llegando, pero hay ítems en la cola de reenvío. |
| **Rojo** | Entrega interrumpida: el clúster no está disponible o está rechazando los eventos. |
| **Gris** | Destino desactivado. |

### Métricas {#métricas}

Al abrir el destino, sigues indicadores como eventos por segundo, volumen de datos, tiempo de respuesta del clúster y cantidad de eventos en la cola de reenvío en las últimas 24 horas. Sirven para identificar cuellos de botella y caídas de rendimiento.

### Cola de reenvío {#fila-de-reenvio}

Al abrir el destino, encuentras la cola de reenvío con los eventos que no pudieron entregarse, cada uno con el motivo y la hora. Allí puedes:

- **Inspeccionar el evento** para entender por qué fue rechazado.
- **Reenviar el evento** para volver a ponerlo en la cola de entrega una vez corregida la causa.

## Resolución de problemas {#resolução-de-problemas}

Como usuario de la interfaz, sigues el destino por el color del indicador y por los mensajes de error mostrados en la pantalla. La mayoría de las causas involucran al propio clúster Elasticsearch / OpenSearch, que normalmente administra otro equipo.

| Qué ves | Qué suele significar | Qué hacer |
|---------------|--------------------------|-----------|
| Fallo al conectar / "no se pudo alcanzar el clúster" | La dirección es incorrecta, el clúster está fuera de línea, o hay un bloqueo de red entre CentralOps y el clúster. | Confirma la dirección informada en el destino. Si es correcta, pide al administrador del clúster que verifique si está en línea y accesible. |
| Error de autenticación / "credencial inválida" | La clave de API o la contraseña expiró, fue revocada o no tiene permisos suficientes. | Genera o pide una nueva credencial con permiso para escribir y borrar en el índice, y actualízala en el destino. |
| Error de certificado / "certificado no confiable" | El clúster usa un certificado de una autoridad que CentralOps aún no reconoce. | Habla con el administrador de la plataforma para registrar el certificado del clúster. |
| Indicador rojo con la cola de reenvío creciendo | El clúster está rechazando escrituras: común cuando se queda sin espacio en disco o tiene problemas internos. | Avisa al administrador del clúster Elasticsearch / OpenSearch. Cuando se restablezca, los eventos de la cola de reenvío pueden reenviarse. |

Si el problema persiste incluso después de verificar estos puntos, contacta al administrador de la plataforma con el nombre del destino y la hora en que comenzó el error.

## Casos de uso detallados {#casos-de-uso-detalhados}

### Centralizar varios colectores en un solo clúster {#centralizar-vários-coletores-em-um-só-cluster}

1. En **Recolecta → Integraciones**, confirma que los colectores (por ejemplo, Sophos y Wazuh) están activos y recolectando.
2. Crea un único destino Elasticsearch apuntando al clúster central.
3. En Kibana (u OpenSearch Dashboards), arma un panel unificado. Puedes separar los eventos por plataforma de origen usando los campos que CentralOps completa en cada evento.

### Aislamiento por organización (MSSP) {#isolamento-por-organização-mssp}

1. Crea un único destino para el clúster compartido.
2. CentralOps ya marca cada evento con la organización de origen al momento de la escritura, así que las consultas por cliente son directas en Kibana.
3. Cuando llega una solicitud de eliminación de un cliente, el administrador de la plataforma ejecuta la eliminación LGPD y los eventos de esa organización se eliminan del clúster.

### Conformidad y retención {#conformidade-e-retenção}

1. En tu clúster, crea un índice dedicado para archivo de largo plazo.
2. Crea un destino apuntando a ese índice.
3. Configura la política de retención deseada (por ejemplo, varios años) en el propio clúster Elasticsearch / OpenSearch.

## Próximos pasos {#próximos-passos}

- **¿Confirmar que los datos están llegando?** Ve al menú **Detecta → Queries guardadas** y busca los eventos.
- **¿Eventos sin entrega?** Abre el destino en **Enruta → Destinos** y revisa la cola de reenvío.
- **¿Agregar otro destino?** Consulta [Destinos: Visión general](./overview.md).
- **¿Entender cómo se dirigen los eventos?** Consulta [Enrutamiento](./routing.md).
