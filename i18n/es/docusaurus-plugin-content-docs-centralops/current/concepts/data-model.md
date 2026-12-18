---
sidebar_position: 3
title: Cómo se organizan los datos
description: Los principales elementos que manipulas en CentralOps (organizaciones, integraciones, destinos, eventos) y cómo se conectan.
---

# Cómo se organizan los datos

CentralOps recolecta eventos de seguridad de tus productos (Sophos, Wazuh, Microsoft Defender y otros), estandariza esos eventos en un formato único, decide a dónde debe ir cada uno y entrega a varios destinos al mismo tiempo. Esta página explica, en lenguaje de producto, los principales elementos que ves y manipulas en la interfaz — y dónde encontrar cada uno en el menú lateral.

No necesitas saber nada de bases de datos para usar CentralOps. El objetivo aquí es darte un mapa mental: qué es cada cosa, para qué sirve y en qué pantalla se trabaja con ella.

## Cuándo usar {#quando-usar}

Consulta esta página cuando:

- Eres nuevo en la plataforma y quieres entender los términos que aparecen en los menús (integración, destino, ruta, mapping, cuarentena, drift) antes de empezar a operar.
- Un evento "desapareció" y necesitas saber por dónde pasa — desde la recolección en la integración, pasando por la normalización, hasta la entrega en el destino — para descubrir en qué etapa se detuvo.
- Vas a planificar la atención de un cliente nuevo (escenario MSSP) y necesitas entender cómo el aislamiento por organización separa los datos de cada uno.

## Los elementos principales {#os-elementos-principais}

### Organización {#organização}

Una organización separa por completo los datos de cada cliente o unidad. Quien opera dentro de la organización A nunca ve datos de la organización B, aunque ambas usen la misma instalación de CentralOps.

- En una operación interna, normalmente hay una única organización.
- En una operación de MSSP (atendiendo a varios clientes), se crea una organización por cliente.

Dónde trabajarla: menú **Administración -> Organizaciones** (visible solo para administradores). Allí el administrador crea, renombra y gestiona las organizaciones.

### Jerarquía de tenants {#hierarquia-de-tenants}

Cuando trabajas con múltiples clientes, es posible organizar las organizaciones en una jerarquía (árbol) para reflejar relaciones comerciales — por ejemplo, un reseller que atiende a varios clientes finales.

En esa jerarquía:

- Una organización puede ser un **cliente final** (hoja del árbol) o un **reseller** (rama que tiene hijos). Un reseller está autorizado por el administrador de la plataforma para atender a clientes propios.
- Cada relación es **unidireccional**: una organización tiene una organización padre (excepto la raíz), formando una cadena jerárquica.
- Un **reseller puede tener un tope de clientes** — el número máximo de organizaciones hijas permitidas. Si no hay límite, el reseller puede crear cuantos clientes necesite.
- Los **roles y permisos** se asignan por organización y respetan la jerarquía: un administrador de reseller ve su propia organización y todos los clientes debajo de ella (su subárbol), pero no ve organizaciones hermanas ni las que están por encima. Un cliente final (hoja) se administra localmente y no tiene visibilidad sobre otras organizaciones.

Esa separación jerárquica mantiene los datos aislados incluso dentro de un árbol: cada organización sigue siendo un contenedor seguro de datos. Lo que cambia es la **visibilidad operativa** — un reseller puede monitorear y gestionar a sus clientes de forma centralizada.

Dónde trabajarla: la jerarquía y los límites se gestionan en el menú **Administración -> Organizaciones** (solo administradores globales o resellers con permiso).

### Integración {#integração}

Una integración es la conexión con un producto de origen — por ella CentralOps recolecta los eventos. Cada integración guarda las credenciales de ese producto y el estado de la recolección (hasta dónde ya leyó, cuál fue la última ejecución, si está saludable).

Lo que ves en cada integración:

- El producto de origen (por ejemplo, Sophos, Wazuh, Microsoft Defender).
- Si está activa o pausada.
- El estado de salud más reciente y la hora de la última recolección.

Las credenciales se guardan cifradas. Nunca ves contraseñas, tokens ni secretos en texto plano en la interfaz.

Dónde trabajarla: menú **Recolecta -> Integraciones**.

### Destino {#destino}

Un destino es un lugar al que CentralOps entrega los eventos ya estandarizados — por ejemplo, un SIEM, un data lake o un sistema externo. Puedes tener varios destinos por organización y enviar el mismo evento simultáneamente a todos ellos (envío simultáneo a varios destinos).

Ejemplos de destinos soportados:

- Wazuh (destino predeterminado de quien migró desde la configuración antigua).
- Splunk.
- Elasticsearch.
- Almacenamiento en la nube (data lake).
- Microsoft Sentinel.
- Colas de mensajería.
- Recolección en el estándar OpenTelemetry.

Cada destino tiene su propio historial de cambios y un registro de auditoría: quién cambió qué y cuándo. Las credenciales de cada destino también se guardan cifradas y nunca aparecen en texto plano — ni en pantalla, ni en el historial de cambios.

Dónde trabajarlo: menú **Enruta -> Destinos** (visible solo para administradores).

### Ruta (regla de enrutamiento) {#rota-regra-de-roteamento}

Una ruta es la regla que decide qué destinos reciben cada evento. Defines una condición (por ejemplo, "eventos de severidad alta de Sophos") y qué destinos deben recibirlos.

Cómo se evalúan las rutas:

- Cada ruta tiene una prioridad. Las de menor prioridad se evalúan primero.
- Una ruta puede terminar la evaluación en el primer acierto o clonar el evento y seguir evaluando otras rutas (así el mismo evento llega a varios destinos).
- Es posible liberar una ruta gradualmente para una fracción de los eventos, para probar antes de aplicarla a todo.
- Si ninguna ruta está activa, todos los eventos caen en un destino de seguridad predeterminado. Así nada se pierde silenciosamente.

Dónde trabajarla: menú **Enruta -> Rutas** (visible solo para administradores). Para visualizar cómo están fluyendo los eventos desde la recolección hasta la entrega, usa el menú **Enruta -> Flujo de datos** (también solo para administradores).

### Mapping (mapeo de campos) {#mapping-mapeamento-de-campos}

Un mapping es la regla que traduce los campos de un producto de origen al formato estandarizado de CentralOps. Cada combinación de producto y tipo de evento (por ejemplo, alertas de Sophos, eventos de seguridad de Wazuh) tiene su mapping.

Puntos importantes:

- Cada mapping mantiene un historial de versiones. Una versión está siempre en uso (la actual) y las anteriores quedan guardadas.
- Al editar un mapping, se crea una nueva versión que pasa a ser la actual; la anterior va al historial.
- Puedes volver a una versión anterior con un clic.
- Las versiones antiguas nunca se modifican, solo se guardan — esto garantiza un registro confiable.

Dónde trabajarlo: menú **Normaliza -> Mapeos**.

### Eventos en bruto y eventos normalizados {#eventos-brutos-e-eventos-normalizados}

Estos dos conceptos ayudan a entender el camino de un evento, aunque rara vez los manipules directamente:

- El evento en bruto es el evento tal como llegó del producto de origen, antes de cualquier tratamiento. Normalmente no aparece en la interfaz — solo lo ves cuando algo falla y el evento va a la cuarentena.
- El evento normalizado es el evento ya traducido por el mapping al formato único, listo para entregarse a los destinos. Solo los eventos procesados con éxito generan un evento normalizado.

Cada destino registra, en su propio historial, cuándo recibió el evento. Sigues ese camino en el menú **Enruta -> Flujo de datos** (solo administradores) y revisas lo que ya pasó en el menú **Visión general -> Historial**.

### Cuarentena {#quarentena}

La cuarentena guarda los eventos que fallaron en la validación o en la traducción — por ejemplo, cuando falta un campo obligatorio o un valor viene en un formato inesperado. Cada ítem muestra el mensaje del error, el tipo del problema y cuándo ocurrió.

Lo que puedes hacer con un ítem en cuarentena:

- Descartar: lo marca como ignorado; el evento no se reprocesa.
- Reprocesar: después de corregir el mapping, devuelve el evento a la cola para que se trate de nuevo.

Los ítems en cuarentena se guardan por un período limitado y después se eliminan automáticamente.

Dónde trabajarla: menú **Normaliza -> Cuarentena**.

### Drift (campos nuevos detectados) {#drift-campos-novos-detectados}

El drift muestra campos que aparecieron en los eventos de un producto pero que aún no están tratados en el mapping. Esto ocurre, por ejemplo, cuando un proveedor empieza a enviar un campo nuevo. Cada ítem indica el producto, el nombre del campo, cuántas veces se vio y cuándo se vio por última vez.

Lo que puedes hacer con un campo detectado:

- Ignorar: deja de avisar sobre ese campo.
- Marcar como tratado: indica que el campo ya se está atendiendo en el mapping.

Dónde trabajarlo: menú **Normaliza -> Drift**.

### Salud del pipeline {#saúde-do-pipeline}

La salud del pipeline reúne, en un solo lugar, indicadores de cómo se está comportando el flujo: qué se está recolectando, qué se está entregando y dónde hay problemas. Usa esta pantalla como punto de partida cuando algo parezca fuera de lo normal.

Dónde trabajarla: menú **Visión general -> Salud del pipeline**.

### Job de consulta (QueryJob) {#job-de-consulta-queryjob}

Un job de consulta es una búsqueda federada que disparas manualmente o mediante una regla de correlación. Consulta datos en múltiples fuentes de seguridad (Wazuh, Sophos, CrowdStrike, Defender y otras) de forma síncrona, filtrando por ventana de tiempo, y sigue el progreso de forma asíncrona.

Lo que ves en cada job:

- Un identificador único y opaco (job_id).
- Estado actual: en espera (submitted), en ejecución (running), finalizado (finished), parcialmente procesado (partial) o con error (failed).
- Total de resultados encontrados.
- Resultados separados por fuente — cada fuente muestra su propio resultado (per_source facets).

Lo que puedes hacer:

- Disparar una nueva búsqueda federada seleccionando las fuentes, escribiendo una consulta y eligiendo la ventana de tiempo.
- Seguir el progreso en tiempo real — no necesitas quedarte esperando la conclusión en una pantalla; puedes volver después mediante el identificador.

Dónde trabajarlo: menú **Detecta -> Búsqueda federada**.

### Detección (Detection) {#detecção-detection}

Una detección es un hallazgo de seguridad generado automáticamente — puede venir de una consulta que ejecutaste, de una regla de correlación que se ejecuta continuamente, o de una fuente externa (como una alerta de Sophos).

Lo que ves en cada detección:

- Origen: si vino de una consulta que ejecutaste (scheduled_query), de una búsqueda en vivo (live_query) o de una regla de correlación (correlation).
- Severidad en estándar OCSF (ej.: Alta, Media, Baja). El valor predeterminado es Alto.
- Estado: abierta (open) esperando acción, reconocida (ack) o cerrada (closed) tras la investigación.
- Cantidad de ocurrencias agregadas (count) y una clave de deduplicación (dedup_key).

Lo que puedes hacer:

- Filtrar por estado — mostrar solo lo que está abierto, reconocido o cerrado.
- Cambiar el estado de una detección — abrir, reconocer o cerrar.
- Investigar el evento asociado consultando los destinos donde llegó.

Dónde trabajarla: menú **Detecta -> Detecciones**.

### Regla de correlación (CorrelationRule) {#regra-de-correlação-correlationrule}

Una regla de correlación dispara una detección cuando ocurre un patrón de eventos. Por ejemplo, puede generar una alerta si hay "más de 5 fallas de inicio de sesión del mismo usuario dentro de 5 minutos".

Cómo funciona:

- Se define un nombre descriptivo, una ventana de tiempo (en segundos) y un campo para agrupar los resultados (ej.: usuario).
- Se escriben una o más condiciones (ej.: "el campo 'event_type' es igual a 'login_failure'").
- Se define el mínimo de ocurrencias para disparar la regla (predeterminado: 5).
- Opcionalmente, silencia detecciones duplicadas por un período (ej.: 1 hora).

Lo que puedes hacer:

- Crear una nueva regla manualmente.
- Activar o desactivar una regla.
- Guardar el historial y las versiones de la regla.
- Abrir una detección que fue disparada por una correlación para investigar.

Dónde trabajarla: menú **Detecta -> Correlación**.

### Historial y registro de auditoría {#histórico-e-trilha-de-auditoria}

CentralOps registra las acciones realizadas — quién las hizo, qué se hizo, cuándo y en qué organización — para trazabilidad y conformidad. Los cambios en rutas y en destinos también quedan registrados, lo que permite responder preguntas como "¿quién modificó esta ruta y cuándo?" y deshacer cambios volviendo a un estado anterior.

Dónde seguirlo: menú **Visión general -> Historial**.

### Tu sesión y tus accesos {#sua-sessão-e-seus-acessos}

Cuando entras a la plataforma, se crea una sesión de uso que expira después de un tiempo, exigiendo un nuevo inicio de sesión. Las contraseñas y los tokens nunca se guardan en texto plano.

Dónde trabajarlo: la gestión de personas y accesos está en **Administración -> Usuarios** y **Administración -> Cuentas de servicio**. Para ocuparte de tu propia cuenta, abre el menú del avatar en la esquina superior derecha: **Perfil y seguridad** para la contraseña y las sesiones, y **Tokens de API** para generar credenciales de uso programático en tu nombre.

## Cómo se conecta todo {#como-tudo-se-conecta}

A alto nivel, el camino de un evento es:

1. La **integración** recolecta el evento del producto de origen.
2. El **mapping** traduce el evento al formato estandarizado.
   - Si la traducción falla, el evento va a la **cuarentena**.
   - Si aparecen campos no tratados, surgen en el **drift**.
3. Las **rutas** deciden a qué **destinos** se entregará el evento.
4. Cada **destino** entrega el evento y registra lo que recibió.

Todo esto ocurre dentro de una **organización**, que mantiene los datos de cada cliente o unidad completamente separados.

Para ver ese camino en funcionamiento, en tiempo real, usa el menú **Enruta -> Flujo de datos** (solo administradores).

## Retención: por cuánto tiempo se guardan los datos {#retenção-por-quanto-tempo-os-dados-ficam-guardados}

Para que la plataforma no acumule datos indefinidamente, cada tipo de información tiene un plazo de retención y se limpia automáticamente después. A grandes rasgos:

| Tipo de dato | Permanece guardado por |
|---|---|
| Eventos en bruto y normalizados | Período corto (algunos días) |
| Ítems en cuarentena | Algunos días |
| Campos nuevos detectados (drift) | Algunos meses |
| Historial y registros de auditoría | Más largo, por exigencia de conformidad |
| Tu sesión de uso | Algunas horas, hasta que necesites iniciar sesión de nuevo |

Los plazos exactos de retención los define el equipo de infraestructura en el momento del deploy. Si necesitas ajustarlos para tu organización, habla con el administrador de la plataforma.

## Sobre la seguridad de las credenciales {#sobre-segurança-das-credenciais}

Nunca necesitas manejar claves o secretos directamente. Las credenciales de integraciones y de destinos se guardan cifradas y nunca aparecen en texto plano — ni en las pantallas, ni en los historiales de cambios. La forma exacta en que se configura esa protección es responsabilidad del equipo de infraestructura en el momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.

## Límites {#limites}

Algunos límites vale la pena conocer:

- La cantidad de usuarios, destinos, rutas y mappings por organización es, en la práctica, libre.
- Hay un tope para la cantidad de integraciones por organización. Si te acercas a ese límite, habla con el administrador de la plataforma.
- Los ítems en cuarentena y los eventos tienen plazo de retención (consulta la sección anterior).

Estos límites se definen en el momento del deploy. Si necesitas un valor distinto del que aparece en tu instalación, habla con el administrador de la plataforma.

## Consulta también {#veja-também}

- [Retención](../compliance/retention.md) — detalles sobre por cuánto tiempo se conserva cada tipo de dato.
