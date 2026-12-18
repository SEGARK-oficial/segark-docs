---
sidebar_position: 3
title: Permisos y alcance
description: Qué puede hacer tu token, cómo restringirlo por scope y por qué una respuesta vacía no siempre significa que no hay datos.
---

# Permisos y alcance

Lo que un token puede hacer sale de tres cosas, aplicadas en este orden:

1. **El rol** de quien emitió el token. Define el techo.
2. **Los scopes** del token. Recortan por debajo del techo, nunca por encima.
3. **El alcance de organización** del dueño. Define de qué tenants ve datos.

Equivocarse en cualquiera de las tres produce un error distinto, y la diferencia importa al depurar. Rol y scope insuficientes dan `403`. Un alcance de organización incorrecto suele dar `403` también, pero en algunas lecturas da **`200` con lista vacía**, que engaña mucho más.

## Los cuatro roles {#os-quatro-papéis}

No es posible crear un rol personalizado. Son estos cuatro, fijos en el código. La granularidad fina viene de los scopes del token, explicados más adelante.

| Rol | Idea | Permisos |
|-------|-------|------------|
| `viewer` | Solo mira | 7 |
| `operator` | Opera el día a día, no cambia reglas | 14 |
| `engineer` | Toca normalización y detección | 20 |
| `admin` | Todo, incluidos usuarios y credenciales | 24 |

## La matriz completa {#a-matriz-completa}

Esta tabla se genera a partir del código, no se escribe a mano.

| Permiso | Viewer | Operator | Engineer | Admin | Qué habilita |
|---|:--:|:--:|:--:|:--:|---|
| `integration.read` | sí | sí | sí | sí | Ver integraciones y el estado de la recolección |
| `integration.pause` | no | sí | sí | sí | Existe en el enum, pero **ningún endpoint lo usa**. Activar y desactivar la recolección se hace con el `PUT` de la integración, que exige `integration.write`. |
| `integration.reset` | no | sí | sí | sí | Poner en cero el cursor de recolección |
| `integration.write` | no | no | no | sí | Crear, editar y borrar integraciones, incluida la credencial |
| `mapping.read` | sí | sí | sí | sí | Ver mappings y versiones |
| `mapping.write` | no | no | sí | sí | Editar un mapping y publicar una versión |
| `mapping.rollback` | no | no | sí | sí | Volver a una versión anterior |
| `quarantine.read` | sí | sí | sí | sí | Ver los eventos que la normalización rechazó |
| `quarantine.discard` | no | sí | sí | sí | Descartar y reprocesar la cuarentena |
| `drift.read` | sí | sí | sí | sí | Ver campos nuevos detectados |
| `drift.ignore` | no | sí | sí | sí | Marcar un campo como ignorado |
| `drift.mark_mapped` | no | no | sí | sí | Marcar un campo como ya mapeado |
| `drift.delete` | no | no | sí | sí | Borrar la entrada de un campo detectado |
| `destination.read` | sí | sí | sí | sí | Ver destinos, salud y conteo de DLQ |
| `route.read` | sí | sí | sí | sí | Ver reglas de enrutamiento |
| `audit.read` | sí | sí | sí | sí | Cubre **un** endpoint: la auditoría de un mapping. La pista de la plataforma exige `user.manage`. |
| `query.run` | no | sí | sí | sí | Ejecutar una consulta en vivo en la fuente del cliente |
| `query.save` | no | no | sí | sí | Guardar una consulta y su programación |
| `correlation.preview` | no | no | sí | sí | Ningún endpoint del Core lo consume. Las reglas de correlación son Enterprise. |
| `mcp.use` | no | sí | sí | sí | Autenticarse en el [servidor MCP](mcp.md) (`/api/mcp`) con la propia clave. No habilita ninguna acción: cada herramienta exige el permiso de la ruta REST que llama. |
| `internal.tenant.read` | no | sí | sí | sí | Resolución de tenant entre servicios |
| `user.manage` | no | no | no | sí | Crear, editar y eliminar usuarios |
| `org.manage` | no | no | no | sí | Borrar los DATOS de una organización. Crear, editar y borrar la organización en sí exigen `user.manage`, y crear o borrar exigen además alcance global. |
| `secret.read` | no | no | no | sí | Leer la referencia de una credencial guardada en la bóveda |

:::caution[Tres permisos cuestan dinero o tocan datos de clientes]
`query.run` ejecuta consultas en la fuente del proveedor, lo que puede generar costo y carga en el entorno del cliente. `correlation.preview` lee muestras reales de eventos. `secret.read` alcanza referencias de credenciales.

No pongas ninguno de los tres en un token de automatización que no los necesite, aunque el rol del dueño los tenga.
:::

Escribir un destino y escribir una ruta siguen exigiendo `user.manage`, sin permiso propio. Solo la **lectura** de esas dos áreas se separó en `destination.read` y `route.read`, justamente para que un monitor no necesite un token capaz de administrar cuentas.

## Restringir el token por scope {#restringir-o-token-por-scope}

Por defecto, un token hereda **todos** los permisos del rol del dueño. Si un admin crea un token sin pensar, ese token puede borrar usuarios.

Para restringir, envía `scopes` al crear:

```bash
curl -X POST https://centralops.example.com/api/v1/tokens \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "monitor-somente-leitura",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["destination.read", "route.read", "integration.read"]
  }'
```

El permiso efectivo es la **intersección** entre los scopes del token y los permisos del rol del dueño:

```
efetiva = scopes do token ∩ permissões do papel
```

Dos consecuencias prácticas:

- Pedir un scope que el rol no tiene **no concede nada** al momento de usarlo. Un viewer con un token `scopes: ["user.manage"]` sigue sin tener `user.manage` en cada solicitud.
- Si el dueño es degradado después, el token se encoge junto con él, al instante. No existe un permiso congelado al momento de la emisión.

:::danger[El recorte por scope no contiene a quien tiene el token]
Emitir un token solo exige estar autenticado, sin un permiso específico. Un token restringido a `["mapping.read"]` puede llamar a `POST /api/v1/tokens` y crear **otro** token, sin ningún scope, que sale con el rol completo del dueño.

Es decir, el recorte por scope protege contra el uso accidental y contra una filtración que el atacante no perciba. **No** es una frontera de contención: quien tiene el token restringido consigue, en una llamada, un token sin restricción.

Si necesitas contención real, lo que debe ser pequeño es el rol del dueño. Usa una cuenta de servicio con el rol mínimo en lugar de restringir por scope un token de admin.
:::

:::caution[La intersección tiene una excepción conocida: `secret.read`]
La visibilidad de los campos de credencial en las lecturas de integración se decide mirando directamente el rol del dueño, sin pasar por el cálculo de scopes.

En la práctica, un token de un admin restringido a `["integration.read"]` sigue viendo los campos protegidos por `secret.read` en esas respuestas. El recorte no aplica allí.
:::

Para ver la lista de scopes válidos:

```bash
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/scopes
```

:::danger[Una lista de scopes vacía no es "ningún permiso", es "todos"]
El backend trata `scopes: []` igual que no haber enviado el campo. En ambos casos el token sale con el rol completo.

Si la intención era un token sin ningún poder, `[]` hace exactamente lo opuesto, en silencio. O listas al menos un scope, o no uses el campo y asume que el token hereda todo.
:::

## Alcance de organización {#escopo-de-organização}

Además de "qué puede hacer", existe "sobre qué organizaciones". Dos propiedades del dueño lo deciden:

| Rol | Ve todas las organizaciones cuando |
|-------|--------------------------------------|
| `admin` | `is_global = true` **o** `organization_id` vacío |
| `viewer`, `operator`, `engineer` | solo con `is_global = true` |

Un admin con organización definida e `is_global = false` es un **admin de organización**: administra su propia organización, no la plataforma.

Un viewer, operator o engineer con `is_global = true` es el analista que monitorea a todos los clientes con los permisos de su propio rol, sin poder administrativo.

:::caution[Ver las organizaciones hijas es una función Enterprise]
En la edición Community, quien no tiene alcance global ve **solamente su propia organización**, y nada de las hijas. La visibilidad de subárbol, que es el caso de uso de MSP y reventa, depende de un resolvedor que registra el paquete Enterprise.

La degradación no genera error: la misma automatización corriendo contra una instancia Community simplemente devuelve menos filas. Subexpone en lugar de filtrar, que es el lado seguro, pero nada avisa que faltaron datos.
:::

### La respuesta vacía que parece "no hay datos" {#a-resposta-vazia-que-parece-não-tem-dado}

Esta es la trampa que más tiempo cuesta, y no genera ningún error.

Cuando un token de alcance global llama a un endpoint de datos de tenant **sin nombrar la organización**, el sistema no agrega todos los tenants. Resuelve hacia la organización del propio dueño. En un admin de plataforma, esa organización es vacía, y la respuesta vuelve `200` con resultado vacío.

(Alcance global y organización vacía no son lo mismo: un usuario con `is_global = true` puede tener una organización definida, y entonces la respuesta viene de esa organización, no de todas.)

Lees "0 resultados" y concluyes que no hay datos. En realidad, la pregunta es la que no nombró al cliente.

```bash
# Token global, sem dizer a organização: volta vazio
curl -H "Authorization: Bearer $TOKEN" \
     "https://centralops.example.com/api/mappings/samples?vendor=sophos&event_type=detections"

# Mesma pergunta, nomeando o tenant: volta o dado
curl -H "Authorization: Bearer $TOKEN" \
     "https://centralops.example.com/api/mappings/samples?vendor=sophos&event_type=detections&org_id=7"
```

Fíjate en dos detalles que cuestan un intento cada uno: `event_type` es obligatorio en este endpoint (sin él la respuesta es `422`, no una lista vacía), y el parámetro de organización aquí se llama **`org_id`**, no `organization_id`.

La regla práctica: si usas un token global y una lectura de datos de tenant volvió vacía, **nombra la organización antes de concluir cualquier cosa**.

Los nombres no son uniformes en la API. Algunos endpoints usan `organization_id`, otros `org_id`, y el mismo recurso puede usar un nombre en la query y otro en el cuerpo. La [referencia](reference.md) y el esquema OpenAPI traen el nombre correcto por endpoint. Un parámetro con nombre equivocado suele ignorarse en silencio.

### Cruzar organizaciones {#cruzar-organizações}

Un token con alcance a una organización que intenta leer datos de otra es bloqueado en el backend, y no existe ningún camino por la interfaz que lo eluda.

La respuesta, sin embargo, **no siempre es `403`**. Varios endpoints devuelven `404` a propósito, para no confirmar que el recurso existe. Al tratar errores en una automatización, considera las dos.

## Descubrir qué puede hacer el token {#descobrir-o-que-o-token-pode}

Aquí viene una limitación que conviene conocer antes de perder tiempo: **ningún endpoint responde "qué puede hacer este token".** Los dos candidatos obvios responden otra cosa.

| Endpoint | Qué devuelve realmente |
|----------|------------------------------|
| `GET /api/auth/permissions` | La matriz completa de rol × permiso. Una tabla de referencia, igual para todos. No mira tu token. |
| `GET /api/auth/me` | El perfil y los permisos **del dueño** del token, por su rol. Ignora los scopes de la credencial que usaste. |

El segundo engaña de verdad. Un token restringido a `["mapping.read"]`, emitido por un admin, hace que `/api/auth/me` responda con los 23 permisos. Un cliente que se autoconfigure leyendo esa respuesta habilitará funciones que reciben `403` en el primer uso.

Mientras esto no cambie, trata los scopes que pediste al crear como la fuente de verdad, y valida con una llamada real al endpoint que te interesa antes de poner la automatización en producción.

:::danger[La creación no rechaza un scope fuera del rol]
`POST /api/v1/tokens` valida solamente que cada scope exista. **No** verifica si cabe en el rol del dueño.

Un viewer que pida `scopes: ["user.manage"]` recibe `201 Created`, con el scope guardado. El token no gana el poder (la intersección con el rol sigue valiendo en cada solicitud), pero nada avisa al momento de la emisión: lo descubres con el `403`, en producción.

Verifica contra la matriz de arriba antes de emitir.
:::

Un detalle de robustez que también sorprende: si el campo de scopes del token queda corrupto en la base de datos, el sistema lo lee como "sin restricción" y el token pasa a valer el rol completo. La falla **escala** la credencial en lugar de degradarla. Es un motivo más para que el rol del dueño sea lo más pequeño posible, en lugar de confiar solo en el recorte por scope.

## Eligiendo el perfil correcto {#escolhendo-o-perfil-certo}

| Quieres | Rol | Scopes sugeridos |
|-----------|-------|------------------|
| Monitorear la salud, sin tocar nada | `viewer` | `destination.read`, `route.read`, `integration.read` |
| Monitorear y destrabar un recolector detenido | `operator` | lo anterior, más `integration.reset`, `integration.pause` |
| Limpiar la cuarentena en la guardia | `operator` | `quarantine.read`, `quarantine.discard` |
| Publicar un mapping por pipeline | `engineer` | `mapping.read`, `mapping.write` |
| Inventario y auditoría de mappings | `viewer` | `audit.read`, `integration.read`, `mapping.read` |
| Pista de auditoría de la plataforma | `admin` | no hay recorte: exige `user.manage` |

Para el caso de monitoreo, [Recetas](recipes.md) trae el paso a paso completo con un ejemplo de recolección periódica.
