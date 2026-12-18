---
sidebar_position: 2
title: RBAC (Control de acceso)
description: "Los roles Viewer, Operator, Engineer y Admin de CentralOps: qué puede hacer cada uno, alcance por organización y subárbol, y ejemplos de asignación en MSSP."
---

# RBAC — Control de acceso por roles

CentralOps controla lo que cada usuario puede ver y hacer por medio de **roles**. Cada usuario recibe un rol, y el rol define el conjunto de permisos — desde solo visualizar hasta administrar toda la plataforma. Son cuatro roles, con permisos progresivos: **Viewer**, **Operator**, **Engineer** y **Admin**.

## Cuándo usar {#quando-usar}

- **Onboarding de un nuevo analista de SOC**: dar a un analista de triaje solo el rol Viewer, para que investigue alertas y eventos sin riesgo de modificar reglas ni pausar recolecciones.
- **Guardia (oncall) que limpia el pipeline**: un técnico de guardia necesita descartar y reprocesar eventos en cuarentena y pausar una integración con problemas, pero no debe tocar las reglas de normalización — el rol Operator cubre exactamente eso.
- **Separación de funciones para auditoría/compliance**: garantizar que solo el Admin cree destinos, configure el enrutamiento y gestione usuarios, manteniendo al resto del equipo con el mínimo privilegio necesario y con todo registrado en el historial.

## Alcance por organización y subárbol {#escopo-por-organização-e-subárvore}

CentralOps soporta entornos multicliente con jerarquías de organizaciones. La visibilidad de datos y los permisos de cada usuario se controlan por su **alcance de organización** y por el tipo de relación (nodo propio vs. subárbol).

### Tres personas principales: {#três-personas-principais}

**Admin Global (plataforma)**
- Sin organización definida (`is_global=True` u `organization_id` vacío)
- Ve y gestiona **todas las organizaciones** y todas las operaciones de plataforma
- Puede crear, editar y eliminar organizaciones
- Puede crear y gestionar otros admins globales
- Responsable de la infraestructura, el compliance global y los permisos a nivel de plataforma
- Caso de uso: equipo de infraestructura o administrador central

**Admin de MSP/Reseller (subárbol)**
- Con alcance a una organización padre (reseller o MSP) con visibilidad de subárbol
- Ve y gestiona la organización padre **y todas sus hijas** (clientes, subresellers, etc.)
- Puede crear usuarios dentro de su subárbol
- **No puede** crear ni eliminar organizaciones (acción de plataforma)
- **No puede** conceder el rol de admin global a nadie
- **No puede** gestionar integraciones autogestionadas (partner-managed)
- Caso de uso: proveedor de servicios gestionados (MSSP) o reseller que da soporte a múltiples clientes

**Admin de la Organización (tenant-admin)**
- Con alcance a una organización específica (hoja o nodo aislado) — solo ve esa organización
- Gestiona usuarios y configuraciones **solo de la propia organización**
- **No puede** crear, editar ni eliminar organizaciones
- **No puede** conceder el rol de admin global a nadie
- **No puede** gestionar integraciones autogestionadas (partner-managed)
- Ideal para: un cliente que tiene autonomía sobre sus propios usuarios y políticas

**Analista SOC con Visibilidad Global**
- Usuario con rol Operator o Engineer + `is_global=True`
- Acceso de lectura a **todas las organizaciones**, pero sin capacidad de crear/editar
- Se usa para correlación, investigación cross-tenant y análisis centralizado
- Genera auditoría si toca datos sensibles (incluso con acceso de lectura)

### Regla de visibilidad: {#regra-de-visibilidade}

- Un usuario con alcance a una organización **ve solo esa organización** (y sus hijas, si aplica)
- Los intentos de acceder a datos de otras organizaciones se bloquean con error 403 (acceso denegado)
- Esta restricción vale para todos los endpoints: mappings, integraciones, cuarentena, historial, etc.
- El aislamiento se aplica en el backend — no es posible eludirlo desde la UI

## Matriz de roles y permisos {#matriz-de-papéis-e-permissões}

La tabla muestra lo que cada rol puede hacer. "✓" = permitido; "—" = no permitido.

| Área | Acción | Viewer | Operator | Engineer | Admin |
|------|------|--------|----------|----------|-------|
| **Mappings** | Ver mappings | ✓ | ✓ | ✓ | ✓ |
| | Editar mappings y crear versiones | — | — | ✓ | ✓ |
| | Revertir a una versión anterior | — | — | ✓ | ✓ |
| **Integraciones (recolección)** | Ver integraciones | ✓ | ✓ | ✓ | ✓ |
| | Crear/editar integraciones y credenciales | — | — | — | ✓ |
| | Pausar/reanudar la recolección | — | ✓ | ✓ | ✓ |
| **Cuarentena** | Ver eventos en cuarentena | ✓ | ✓ | ✓ | ✓ |
| | Descartar y reprocesar eventos | — | ✓ | ✓ | ✓ |
| **Campos nuevos detectados (Drift)** | Ver campos detectados | ✓ | ✓ | ✓ | ✓ |
| | Marcar campo como "ignorar" | — | ✓ | ✓ | ✓ |
| | Marcar campo como "ya mapeado" | — | — | ✓ | ✓ |
| | Eliminar entrada de campo detectado | — | — | ✓ | ✓ |
| **Destinos** | Ver destinos | ✓ | ✓ | ✓ | ✓ |
| | Crear/editar destinos | — | — | — | ✓ |
| **Enrutamiento** | Ver reglas de enrutamiento | ✓ | ✓ | ✓ | ✓ |
| | Crear/editar reglas de enrutamiento | — | — | — | ✓ |
| **Captura en vivo** | Iniciar y detener una sesión de captura | — | — | — | ✓ |
| | Ver los eventos capturados | — | — | — | ✓ |
| | Exportar la sesión en CSV/NDJSON | — | — | — | ✓ |
| **Historial** | Consultar el historial de auditoría | ✓ | ✓ | ✓ | ✓ |
| **Búsquedas y consultas** | Ver eventos ya entregados (sin búsqueda en vivo) | ✓ | ✓ | ✓ | ✓ |
| | Ejecutar consulta/hunt EN VIVO en la fuente (query.run) | — | ✓ | ✓ | ✓ |
| | Triar detecciones (abrir/reconocer/cerrar) | — | ✓ | ✓ | ✓ |
| | Guardar consulta, programaciones y correlaciones (query.save) | — | — | ✓ | ✓ |
| | Crear/editar/eliminar reglas de correlación | — | — | ✓ | ✓ |
| **Acciones destructivas** | Bloquear IP/hash (ACTION_BLOCK) | — | — | — | ✓ |
| **Asistentes de IA (MCP)** | Conectar un asistente por el servidor MCP con la propia clave (mcp.use) | — | ✓ | ✓ | ✓ |
| **Administración** | Gestionar usuarios | — | — | — | ✓ |
| | Gestionar organizaciones | — | — | — | ✓* |
| | Ver credenciales almacenadas | — | — | — | ✓ |

*Nota: crear, editar y eliminar organizaciones es una **acción de plataforma** que exige **Admin Global** (sin alcance de organización). Un Admin de la organización puede gestionar usuarios dentro de su alcance, pero no puede crear ni eliminar organizaciones.

**Nota sobre la captura en vivo**: la captura graba el contenido real de los eventos de producción, por eso las tres capacidades son **exclusivas del Admin** — Viewer y Operator no acceden ni a la pantalla ni a la exportación. Cada exportación queda registrada en el **Historial de auditoría** (quién exportó, qué sesión y cuándo), y el archivo sale con los datos personales **enmascarados de forma predeterminada**. Consulta [Captura en vivo](../operations/live-capture.md).

## Qué hace cada rol {#o-que-cada-papel-faz}

### Viewer {#viewer}

**Para quién**: analista que investiga alertas y eventos, pero no ejecuta acciones.

**Puede**:
- Ver el Dashboard, los indicadores y las alertas.
- Ver detalles de eventos en cuarentena (solo lectura).
- Ver campos nuevos detectados (solo lectura).
- Consultar el Historial de auditoría.
- Mantener el catálogo de consultas curadas en **Detecta → Consultas guardadas** (lectura, sin disparar búsqueda en vivo en la fuente).
- Ver destinos, reglas de enrutamiento y mappings (solo lectura).

**No puede**:
- Ejecutar consulta/hunt EN VIVO en la fuente (necesita Operator) — eso dispara recolección en el cliente y cuesta $.
- Triar detecciones ni hacer triaje de resultados en vivo (necesita Operator).
- Guardar consultas, crear programaciones o reglas de correlación (necesita Engineer).
- Descartar cuarentena (necesita Operator).
- Editar mappings (necesita Engineer).
- Crear destinos o reglas de enrutamiento (necesita Admin).

**Ejemplo**: analista de SOC que solo hace triaje de alertas, sin modificar nada.

### Operator {#operator}

**Para quién**: técnico que monitorea el pipeline y ejecuta acciones de rutina.

**Puede** (todo lo del Viewer, más):
- Ejecutar consulta/hunt EN VIVO en la fuente (pull de alertas del cliente — cuesta $).
- Triar detecciones: abrir, reconocer (acknowledge) o cerrar.
- Descartar eventos de cuarentena.
- Reprocesar eventos de cuarentena (después de corregir el mapping).
- Pausar y reanudar la recolección de una integración.
- Marcar campos nuevos detectados como "ignorar".

**No puede**:
- Guardar consultas, crear programaciones o reglas de correlación (necesita Engineer).
- Editar mappings (necesita Engineer).
- Bloquear IP/hash (necesita Admin).
- Crear destinos o reglas de enrutamiento (necesita Admin).
- Abrir la captura en vivo, ver los eventos capturados ni exportarlos (necesita Admin).
- Gestionar usuarios (necesita Admin).

**Ejemplo**: persona de guardia (oncall) que sigue las alertas y limpia la cuarentena, sin tocar las reglas de normalización ni de enrutamiento.

### Engineer {#engineer}

**Para quién**: especialista en seguridad que personaliza la normalización de los eventos.

**Puede** (todo lo del Operator, más):
- Guardar consultas y crear programaciones de búsqueda.
- Crear, editar y eliminar reglas de correlación (threshold — detecciones cross-source).
- Editar mappings en el editor de mapeo, crear versiones y revertir a una versión anterior.
- Marcar campos nuevos detectados como "ya mapeados".
- Eliminar entradas de campos detectados.

**No puede**:
- Bloquear IP/hash (necesita Admin).
- Crear/editar destinos o reglas de enrutamiento (necesita Admin).
- Usar la captura en vivo para comprobar un mapping con tráfico real — la pantalla es solo para Admin. Pide a un Admin que ejecute la captura y comparta la exportación contigo.
- Gestionar integraciones de recolección — crear, eliminar, cambiar credenciales (necesita Admin).
- Gestionar usuarios (necesita Admin).

**Ejemplo**: ingeniero de seguridad que ajusta las reglas de normalización cada vez que un proveedor cambia el formato de los eventos.

### Admin {#admin}

**Para quién**: responsable de la plataforma, el compliance y la seguridad operativa. El Admin también opera todo desde la interfaz.

**Puede** (todo, más):
- Bloquear IP o hash (acción destructiva).
- Crear, editar y eliminar destinos (Syslog, Splunk HEC, Elastic, S3, Sentinel, Kafka, OTLP, entre otros).
- Configurar las credenciales de cada destino y probar la conexión.
- Crear, editar y eliminar reglas de enrutamiento, incluido el envío simultáneo a varios destinos y la eliminación de datos sensibles (PII) por regla.
- Iniciar y detener sesiones de [captura en vivo](../operations/live-capture.md), inspeccionar los eventos grabados y exportarlos en CSV/NDJSON (la exportación sale enmascarada de forma predeterminada y queda registrada en el Historial).
- Crear, eliminar y desactivar usuarios y cambiar el rol de cada uno (dentro del alcance de la organización).
- Gestionar organizaciones — **solo si es Admin Global** (sin alcance de organización).
- Configurar la retención de datos.
- Ver las credenciales almacenadas (credenciales de integraciones y de destinos). Esas credenciales se almacenan cifradas.
- Ejecutar la eliminación de datos para cumplir con LGPD/GDPR.

**Restricciones de alcance**:
- Un **Admin de la Organización** (con alcance a una org específica) gestiona usuarios y configuraciones solo de esa organización, no puede crear/eliminar organizaciones, no puede conceder `is_global=True` a nadie y no puede gestionar integraciones autogestionadas.
- Un **Admin Global** (sin alcance o `is_global=True`) puede ejecutar todas las acciones anteriores, incluida la gestión de la jerarquía completa de organizaciones.

> La clave de cifrado de la plataforma la define el equipo de infraestructura en el momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.

**Ejemplo**: administrador de la plataforma, responsable del compliance, la auditoría y la salida de datos hacia destinos externos.

## Permisos de búsqueda y correlación (Operator en adelante) {#permissões-de-busca-e-correlação-operator-em-diante}

A partir del rol Operator, dos tipos de permiso gobiernan todo lo que involucra consulta, investigación y detección:

### query.run — Ejecutar búsquedas en vivo y triar detecciones (Operator+) {#queryrun--rodar-buscas-ao-vivo-e-triar-detecções-operator}

- **Ejecutar consulta en vivo**: pull de alertas/eventos directamente de la fuente (Wazuh, Sophos, CrowdStrike, Defender, etc.). Toca al cliente final e incurre en costo.
- **Triar detecciones**: abrir, reconocer (acknowledge) o cerrar una detección que surgió de un análisis automatizado (consulta guardada, correlación o scheduled query).
- **Listar y detallar reglas de correlación**: leer el catálogo (no crear/editar).

Quién tiene `query.run`: **Operator**, Engineer, Admin.

### query.save — Guardar consultas, programaciones y correlaciones (Engineer+) {#querysave--salvar-queries-agendamentos-e-correlações-engineer}

- **Guardar consulta**: persistir una búsqueda federada (multi-source) para reutilizarla en el futuro.
- **Crear programaciones**: ejecutar una consulta guardada en horarios recurrentes, generando detecciones automatizadas.
- **CRUD de reglas de correlación**: crear, editar y eliminar reglas de threshold para detectar patrones cross-source (ej.: "5 eventos de la misma IP en 5 minutos").

Quién tiene `query.save`: **Engineer**, Admin.

Ambos permisos son **org-scoped fail-closed**: un Engineer de la organización A no puede hacer consultas ni crear correlaciones de la organización B, aunque ambas estén en la misma instancia (multi-tenant).

### mcp.use — Conectar un asistente de IA por el servidor MCP (Operator+) {#mcpuse--conectar-um-assistente-de-ia-pelo-servidor-mcp-operator}

- **Qué habilita**: autenticarse en el endpoint `/api/mcp` (protocolo MCP) con la propia clave de API y usar las herramientas de CentralOps desde un asistente (Claude, Cursor, etc.).
- **Qué NO habilita**: ninguna acción. Cada herramienta llama a la API REST en nombre del analista, así que una herramienta de escritura sigue exigiendo el permiso de la ruta que llama (`mapping.write`, `quarantine.discard`...). Un Operator con `mcp.use` no publica un mapping por el asistente — recibe el mismo `403` que recibiría por REST.
- **Revocar**: revoca la clave de API del analista (o desactiva al usuario). Un token con scopes restringidos necesita incluir `mcp.use` para entrar.
- El servidor está **desactivado de forma predeterminada**; un admin de plataforma lo activa en Configuraciones › Asistentes (MCP). Consulta [Servidor MCP](../api/mcp.md).

Quién tiene `mcp.use`: **Operator**, Engineer, Admin.

## Ejemplos de asignación {#exemplos-de-atribuição}

### Empresa pequeña (cerca de 10 personas) {#empresa-pequena-cerca-de-10-pessoas}

| Rol | Personas | Perfil |
|-------|---------|--------|
| Admin | 2 | Responsable de infraestructura + responsable de seguridad |
| Engineer | 3 | Equipo de respuesta a incidentes que ajusta mappings |
| Operator | 3 | Monitoreo 24/7 |
| Viewer | 2 | Auditor externo, solo lectura |

### Proveedor de servicios gestionados (MSSP, 50+ clientes) {#provedor-de-serviços-gerenciados-mssp-50-clientes}

| Rol | Cantidad | Perfil |
|-------|-----------|--------|
| Admin global | 1 | Gestiona la jerarquía de organizaciones, destinos y enrutamiento global |
| Admin de reseller/MSP | 1 por reseller | Usuario Admin con alcance en la organización reseller, ve el subárbol de clientes |
| Admin de la organización | 1 por cliente | Usuario Admin con alcance restringido a una organización específica (no ve otras) |
| Engineer | 2-3 por organización | Personalizan los mappings de la organización |
| Operator | 5-10 por organización | Monitoreo |
| Viewer | según la necesidad | Consultas y análisis |

## Cómo asignar roles {#como-atribuir-papéis}

> Las pantallas de abajo solo aparecen para usuarios con rol Admin.

### Crear un nuevo usuario con rol {#criar-um-novo-usuário-com-papel}

1. Abre el menú **Administración → Usuarios**.
2. Inicia la creación de un nuevo usuario.
3. Completa el correo electrónico y selecciona el rol.
4. Confirma la creación. La plataforma genera un acceso temporal.
5. Comparte con el usuario el enlace para definir la contraseña.

### Cambiar el rol de un usuario existente {#alterar-o-papel-de-um-usuário-existente}

1. Abre el menú **Administración → Usuarios**.
2. Localiza al usuario en la lista.
3. Abre la edición del usuario y cambia el rol.
4. Guarda el cambio.

El cambio vale de inmediato. La sesión activa del usuario continúa, pero el siguiente acceso ya usa el nuevo rol.

## Cuentas de servicio (tokens de automatización) {#contas-de-serviço-tokens-de-automação}

Las **cuentas de servicio** son tokens usados por automatizaciones (sin un usuario humano detrás), creados y gestionados en el menú **Administración → Cuentas de servicio**.

Un token de automatización **nunca tiene más permisos que el usuario que lo creó**, y puede configurarse con un acceso aún más restringido que el de ese usuario. Así, incluso si el token se filtra, el daño posible queda limitado al alcance que definiste.

**Ejemplo**: integraciones con pipelines de CI/CD, webhooks de terceros y automatizaciones de punta a punta, sin depender de la credencial de una persona.

Para crear y gestionar tokens, accede al menú **Administración → Cuentas de servicio**.

### Token de monitoreo (solo lectura) {#token-de-monitoramento-somente-leitura}

Para monitoreo externo — Zabbix, un script de health check, un dashboard de
terceros — restringe el token a los scopes de lectura en lugar de heredar los
permisos de la cuenta:

| Scope | Habilita |
|-------|--------|
| `destination.read` | listar destinos, salud, conteo de DLQ, métricas y estado del circuit breaker |
| `route.read` | listar rutas, topología, flow y salud/métricas por ruta |

Un token con estos dos scopes **lee** el estado del pipeline y recibe 403 en
cualquier escritura — crear/editar/eliminar destino o ruta, reprocesar DLQ, rotar
credencial — y también en `Administración → Usuarios`. Si el token se filtra, el alcance
es lectura de configuración y de indicadores operativos.

Dos lecturas quedan **fuera** de estos scopes por exponer otra clase de dato, y
siguen exigiendo Admin: el **tap en vivo** de un destino (muestra lo que está
circulando en ese momento) y el **historial de acceso a credenciales**.

Si el mismo perfil también necesita **destrabar un colector detenido**, agrega
`integration.reset` (Operator en adelante). Pone en cero el cursor de recolección, lo que hace
recolectar de nuevo la ventana y puede generar duplicidad temporal hasta que el TTL de deduplicación
expire — por eso no está entre los scopes de lectura.

## ¿Puedo crear roles personalizados? {#posso-criar-papéis-personalizados}

No, y en la mayoría de los casos no lo necesitas. Los cuatro roles son fijos, pero el control fino existe en otra capa.

**Para automatización, usa scopes de token.** Al crear un token (de usuario o de cuenta de servicio), elige **Restringir a scopes específicos** y marca solo lo que esa automatización necesita. El permiso efectivo es la intersección entre el rol del dueño y los scopes marcados, así que un token de un Engineer puede quedar con un único scope, `quarantine.read`. Esto es más granular que cualquier rol personalizado: son 20 scopes combinables libremente, por token, sin afectar a nadie más.

:::warning[Restringir sin marcar nada no restringe]
Un token en modo restringido con cero scopes marcados equivale a heredar el rol completo. La consola bloquea ese envío justamente porque el resultado sería el opuesto al pretendido.
:::

**Para separar clientes, usa el alcance de organización.** Un usuario con alcance solo ve su propia organización (y, en Enterprise, su subárbol). Eso ya resuelve el caso "esta persona solo atiende al cliente X" sin inventar un rol nuevo.

**Lo que resolvería un rol personalizado** es un recorte de permisos que ninguno de los cuatro roles da y que deba valer para una PERSONA, de forma duradera, en cada una de sus sesiones. Por ejemplo: "puede revertir un mapping pero no editar". Hoy eso se aproxima eligiendo el rol inmediatamente superior y auditando el uso.

Los roles personalizados exigirían una tabla de roles, una tabla de unión con permisos, la migración de los cuatro actuales, y cambiar la consulta en memoria por una consulta a la base de datos en el camino de toda solicitud autenticada, además de reflejarlo en el mapeo de roles del SSO (`entra_role_map`). Es un cambio de arquitectura en el núcleo de seguridad, no una configuración: si tu caso no está cubierto por las dos alternativas anteriores, abre un issue describiendo el recorte que falta.

## Consideraciones de seguridad {#considerações-de-segurança}

- **Mínimo privilegio**: asigna siempre el menor rol que permita a la persona hacer su trabajo.
- **Auditoría**: todo cambio de permisos queda registrado y puede consultarse en la pantalla de Historial.
- **Aislamiento entre organizaciones**: un Engineer de la organización A no puede acceder a los mappings de la organización B, aunque las dos estén en la misma instancia. Un Admin de la organización A no puede crear/eliminar organizaciones ni conceder privilegios globales.
- **Credenciales**: solo el Admin puede ver los valores de las credenciales almacenadas (de integraciones y de destinos). Esas credenciales se almacenan cifradas.
- **Delegación con límite**: un Admin con alcance a una organización nunca puede elevar a otro usuario por encima de su propio techo de permisos. Las acciones de plataforma (crear/eliminar organizaciones, conceder `is_global=True`) exigen Admin Global.
