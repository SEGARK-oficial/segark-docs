---
sidebar_position: 2
title: Autenticación
description: Cómo crear un token de CentralOps, usarlo en el header y qué sucede cuando expira, es revocado o supera el límite de solicitudes.
---

# Autenticación

La API usa un token en el header `Authorization`. No hay intercambio de código ni refresh token: el token es la credencial completa, en cada solicitud.

(Existe un `POST /api/auth/login` con usuario y contraseña, pero sirve a la consola: devuelve una cookie de sesión. Para automatización, usa token.)

```bash
curl -H "Authorization: Bearer copsk_SEU_TOKEN_AQUI" \
     https://centralops.example.com/api/integrations/
```

La barra final no es un adorno. Sin ella el servidor devuelve `307` hacia la versión con barra, y el `curl` de arriba, sin `-L`, entrega un cuerpo vacío sin ningún error. Consulta [Convenciones](conventions.md#barra-no-final-da-url).

El token siempre empieza con `copsk_`. Si el tuyo no empieza así, no es un token de gestión. Consulta la comparación de las dos familias en la [visión general](overview.md#dois-tipos-de-token-e-eles-não-se-substituem).

:::danger[Escribe `Bearer` con B mayúscula]
La comparación del scheme es literal, sin normalizar mayúsculas. `Bearer copsk_...` funciona. `bearer copsk_...` **no**: el servidor no lo reconoce como token, intenta autenticar por cookie, no la encuentra y devuelve `401` diciendo que falta autenticación. El mensaje no menciona el scheme, así que parece un token inválido.

Esto muerde de verdad porque varias bibliotecas HTTP normalizan las cabeceras a minúsculas. El nombre del header (`authorization`) puede venir en minúsculas sin problema; lo que no puede es la palabra `Bearer` dentro del valor.

Para completar la trampa, el endpoint de ingesta acepta el scheme en cualquier caso de mayúsculas. Los dos caminos del mismo producto tratan esto de forma distinta, así que funcionar en uno no garantiza funcionar en el otro.
:::

## Crear un token {#criar-um-token}

### Desde la consola {#pelo-console}

1. Abre el menú de tu usuario y ve a **Tokens de API**.
2. Haz clic en crear, ponle un nombre que diga para qué sirve. "zabbix-produccion" ayuda más que "token1" el día que necesites revocar.
3. Elige la expiración.
4. Decide si el token hereda tus permisos o queda restringido a scopes específicos. Lee [Permisos y alcance](permissions.md) antes de elegir, porque el valor por defecto es heredar todo.
5. Copia el token.

### Desde la API {#pela-api}

Crear un token personal no exige ningún permiso además de estar autenticado. Cualquier usuario, incluso un `viewer`, emite tokens para sí mismo sin aprobación. Emitir un token de **cuenta de servicio** es distinto: exige `user.manage`.

```bash
curl -X POST https://centralops.example.com/api/v1/tokens \
  -H "Authorization: Bearer copsk_SEU_TOKEN_ATUAL" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "zabbix-producao",
    "expires_at": "2027-01-01T00:00:00Z",
    "scopes": ["destination.read", "route.read", "integration.read"]
  }'
```

Campos aceptados:

| Campo | Obligatorio | Qué hace |
|-------|-------------|-----------|
| `name` | sí | Identifica el token en el listado y en la revocación. Máximo de 100 caracteres, y **único por dueño**. |
| `expires_at` | no | Fecha y hora en que el token deja de funcionar. Debe estar en el futuro. |
| `is_eternal` | no | `true` crea un token sin vigencia. No puede venir junto con `expires_at`. |
| `scopes` | no | Restringe el token a un subconjunto de los permisos del dueño. Sin esto, el token hereda todo. |

:::caution[El campo `service_account_id` aparece en el esquema pero no funciona aquí]
`ApiTokenCreate` declara `service_account_id`, por lo que aparece en el OpenAPI y en cualquier cliente generado a partir de él. Enviar ese campo en `POST /api/v1/tokens` devuelve `400` con `api_token.service_account_id_not_allowed`.

Para emitir un token de cuenta de servicio, usa `POST /api/v1/service-accounts/{id}/tokens`, donde el id viene en la ruta. Allí, si envías el campo en el cuerpo, se ignora a favor de la ruta.

Y un token de cuenta de servicio no puede crear tokens por `POST /api/v1/tokens`: la respuesta es `400` indicando el endpoint correcto.
:::

:::danger[Omitir la expiración no crea un token de corta duración, crea un token eterno]
Si envías solo el `name`, sin `expires_at` y sin `is_eternal`, el token se crea **sin vigencia**. Este comportamiento existe para no romper clientes antiguos que no conocen el campo `is_eternal`, y es silencioso: la respuesta no avisa nada.

Envía siempre `expires_at`, o envía `is_eternal: true` a propósito, para que la elección quede registrada.
:::

Enviar `is_eternal: true` y `expires_at` en la misma solicitud es un error. Elige uno de los dos.

## La respuesta aparece una sola vez {#a-resposta-aparece-uma-vez-só}

```json
{
  "token": "copsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "api_token": {
    "id": 12,
    "name": "zabbix-producao",
    "token_prefix": "copsk_xxxxx",
    "expires_at": "2027-01-01T00:00:00",
    "is_eternal": false
  }
}
```

El campo `token` es el valor completo, y **no puede recuperarse después**. CentralOps guarda un hash Argon2id, no el token. Si lo perdiste, revoca y crea otro.

Lo que aparece en los listados es el `token_prefix`, los primeros 12 caracteres. Sirve para que identifiques qué token es cuál sin exponer el secreto.

## Listar, revocar y verificar {#listar-revogar-e-conferir}

```bash
# Listar os seus tokens (mostra o prefixo, nunca o valor)
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens

# Revogar. Efeito imediato, sem período de carência.
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/12

# Ver a lista de scopes que existem para restringir
curl -H "Authorization: Bearer $TOKEN" \
     https://centralops.example.com/api/v1/tokens/scopes
```

Revocar devuelve `204` sin cuerpo. A partir de ahí, cualquier llamada con ese token recibe `401`.

:::caution[El nombre sigue ocupado después de revocar]
Revocar no borra la fila, solo marca la fecha de revocación. La restricción de nombre único por dueño sigue valiendo sobre ella.

Esto rompe la rotación más natural, que es crear el nuevo con el mismo nombre y solo después revocar el antiguo: la creación falla con `400` porque el nombre ya existe. Dos salidas:

- Revoca primero el antiguo, aceptando la ventana sin token. Aun así el nombre sigue ocupado, por lo que todavía necesitas un nombre nuevo.
- Mejor: pon la fecha en el nombre, como `zabbix-2026-08`, y la rotación nunca choca con esto.
:::

## Cuentas de servicio {#contas-de-serviço}

Un token personal muere junto con la cuenta de quien lo creó. Si la persona deja la empresa y el usuario se desactiva, toda automatización que dependía de ese token deja de funcionar, y el motivo no es obvio para quien está de guardia.

Para automatización que necesita sobrevivir a cambios de equipo, usa una **cuenta de servicio**. No es una persona, no inicia sesión en la consola y existe solo para portar tokens.

```bash
# Criar a conta, sempre dizendo a que organização ela pertence
curl -X POST https://centralops.example.com/api/v1/service-accounts \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name": "monitoramento-zabbix", "role": "viewer", "organization_id": 7}'

# Emitir um token para ela
curl -X POST https://centralops.example.com/api/v1/service-accounts/3/tokens \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name": "zabbix-prod", "expires_at": "2027-01-01T00:00:00Z"}'
```

:::danger[Una cuenta de servicio sin `organization_id` no ve nada]
El campo `organization_id` es opcional en el esquema, y omitirlo crea una cuenta de **plataforma**, sin organización.

El resultado no es "ve todo", es lo opuesto. La autenticación materializa la cuenta con alcance global desactivado, y un rol no administrativo sin organización se resuelve a un conjunto vacío de organizaciones. El token autentica con `200`, y todo listado vuelve vacío. Vas a buscar el error en el permiso, y está aquí.

Indica siempre la organización, a menos que estés creando a propósito una cuenta administrativa de plataforma.
:::

Desactivar la cuenta de servicio invalida todos sus tokens de una sola vez. La respuesta pasa a ser `401` con `Invalid or expired API token`, el mismo mensaje de un token equivocado: por la respuesta no distingues una cuenta desactivada de un token inválido.

## Cookie y Bearer en la misma solicitud {#cookie-e-bearer-na-mesma-requisição}

La consola autentica por cookie de sesión. La API autentica por Bearer. Si llegan los dos juntos, **gana el Bearer**.

Esto importa cuando pruebas la API en el navegador con sesión iniciada: crees que estás probando el token, pero quizás estés probando tu cookie de admin. Prueba desde la terminal, o en una ventana de incógnito.

El flujo Bearer no devuelve `set-cookie`. Es sin estado, y cada solicitud lleva la credencial completa.

## Errores de autenticación {#erros-de-autenticação}

| Status | `detail` | Qué ocurrió |
|--------|----------|-----------------|
| `401` | `Invalid or expired API token` | Token equivocado, revocado o vencido. |
| `401` | `User is inactive` | El token es válido, pero el usuario dueño fue desactivado. |
| `401` | `Invalid or expired API token` | La cuenta de servicio dueña del token fue desactivada. El resolver descarta el token antes de llegar a un mensaje específico, así que la respuesta es la misma que la de un token inválido. |
| `403` | varía | El token autenticó, pero falta permiso o el recurso es de otra organización. Consulta [Permisos y alcance](permissions.md). |
| `429` | `Token rate limit exceeded` | Exceso de solicitudes. Consulta abajo. |

Los `401` del camino Bearer vuelven con el header `WWW-Authenticate: Bearer realm="centralops"`. Los `401` de sesión por cookie no traen ese header, así que su presencia es una señal útil de qué camino de autenticación respondió.

:::caution[Un token `copsk_` inválido no cae a la cookie]
Si el header trae un token que empieza con `copsk_` y no es válido, la respuesta es `401` de inmediato. El sistema no intenta la cookie como alternativa, a propósito: caer a la cookie haría que un token roto pareciera funcionar, y lo descubrirías en producción, cuando no hubiera ninguna cookie.
:::

## Límite de solicitudes {#limite-de-requisições}

**60 solicitudes por minuto, por token.** Una única ventana deslizante, contada por token y no por usuario: cada token tiene su propio presupuesto.

Ese número es fijo en el código. No hay una variable de entorno que lo ajuste.

Al excederlo, la respuesta es `429` con el header `Retry-After` en segundos. Respeta el `Retry-After` en lugar de repetir en un bucle apretado: insistir solo empuja la ventana hacia adelante.

Sesenta por minuto da margen para un monitor que consulta cada 5 o 10 segundos, y es ajustado para un barrido de recursos uno por uno. Si necesitas el estado de 40 destinos, usa el endpoint que los devuelve todos de una vez en lugar de 40 llamadas: además del límite, cada solicitud tiene un costo real de CPU en el servidor, explicado en [Convenciones](conventions.md#limite-de-requisições).

## Guardar el token {#guardando-o-token}

El token da el mismo acceso que la persona (o la cuenta de servicio) que lo emitió. Trátalo como una contraseña:

- Variable de entorno o bóveda de secretos, nunca en el código ni en el repositorio.
- Un token por consumidor. Compartir un token entre tres sistemas significa que revocar uno derriba los tres.
- Expiración corta y renovación programada en lugar de un token eterno.
- El menor conjunto de scopes que resuelva. La página [Permisos y alcance](permissions.md) muestra cómo.
