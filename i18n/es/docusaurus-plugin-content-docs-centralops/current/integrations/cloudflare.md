---
sidebar_position: 14
title: Cloudflare (WAF y seguridad)
description: Recolecta los eventos de seguridad de las zonas de Cloudflare (WAF, firewall, rate limiting, bots) por la GraphQL Analytics API, con la IP real del cliente, regla y geo.
---

# Cloudflare (WAF y seguridad)

Conecta las zonas de Cloudflare a CentralOps para recolectar los **eventos de seguridad**: cada solicitud que un producto de seguridad de Cloudflare bloqueó, desafió, registró o dejó pasar por una regla, con la acción aplicada, la regla que actuó, la **IP real del cliente**, el país y el ASN, y el recorte de la solicitud.

Cuando tu sitio está detrás de Cloudflare, el WAF, el proxy o el firewall que queda después solo ve IPs de Cloudflare. Es en Cloudflare donde aparece la IP verdadera del atacante, y es eso lo que esta integración trae al pipeline.

La fuente es la **GraphQL Analytics API** (dataset `firewallEventsAdaptive`, el mismo que alimenta la pantalla *Security Events* del panel). No exige infraestructura: solo un API token de lectura.

## Cuándo usarla {#quando-usar}

- **Ver quién ataca de verdad.** La IP del cliente detrás de Cloudflare, con país, ASN y *user agent*, para bloquear o investigar.
- **Correlacionar el borde con el resto.** La misma IP en inicios de sesión (Entra ID, Okta, Workspace), en el firewall interno o en el EDR.
- **Medir lo que hacen las reglas.** Qué reglas bloquean, cuáles solo registran (`log`) y qué desafíos resuelven los clientes.
- **Auditar excepciones.** Los eventos `skip`, `allow` y `bypass` muestran cuándo una regla liberó tráfico.

## Cómo funciona {#como-funciona}

```
Zonas Cloudflare ──► GraphQL Analytics API ──(Bearer token, polling 1 min)──► stream security_events
                     POST /client/v4/graphql      uma consulta por zona e página
```

- Cada minuto, para **cada zona**, CentralOps lee primero los límites que Cloudflare declara para esa zona (nodo `settings`: campos disponibles, tamaño de página, ancho máximo de la ventana y retención) y solo entonces consulta los eventos dentro de esos límites. Ningún límite está fijo en el código.
- La primera recolección lee la **última hora**. A partir de ahí la lectura continúa desde donde quedó, **zona por zona**: el cursor guarda el instante de cada una.
- La ventana termina 60 segundos antes de ahora (latencia de ingesta de Cloudflare).
- Página llena: CentralOps continúa desde el instante del último evento en el mismo ciclo, hasta 10 páginas por ciclo. Si queda backlog, el cursor queda guardado y la **Salud del Pipeline** marca el stream como en *backlog*.

## Qué recolectar: análisis de seguridad {#o-que-coletar-análise-de-segurança}

| Campo del evento | Para qué sirve |
|---|---|
| `action` | Lo que hizo Cloudflare: `block`, `managed_challenge`, `challenge`, `jschallenge`, `log`, `skip`, `allow`, `bypass`, resultados de desafío (`*_solved`, `*_failed`, `*_bypassed`, `*_skipped`), `connection_close`. |
| `source` / `ruleId` / `description` | Producto que actuó (`firewallcustom`, `firewallmanaged`, `ratelimit`, `bic`, `l7ddos`…), ID y nombre de la regla. |
| `rayName` | ID de la solicitud (Ray ID). Una solicitud puede generar **varios** eventos, uno por producto o regla. |
| `clientIP` / `clientIPClass` | IP real del cliente y la clasificación de reputación. |
| `clientAsn` / `clientASNDescription` / `clientCountryName` | ASN, nombre del operador y país del cliente. |
| `clientRequestHTTPHost`, `…MethodName`, `…Protocol`, `clientRequestScheme`, `clientRequestPath`, `clientRequestQuery` | La solicitud. |
| `userAgent` / `clientRefererHost` | *User agent* y host del *referer*. |
| `edgeResponseStatus` / `originResponseStatus` | Status devuelto al cliente y status del origen. |
| `kind`, `matchIndex`, `rulesetId`, `edgeColoName`, `sampleInterval`, `ref` | Contexto adicional (van a `unmapped`). |

CentralOps solo pide los campos que la zona expone (`availableFields`) y que caben en el límite de campos por consulta (`maxNumberOfFields`, típicamente 30). Cinco campos son obligatorios: `datetime`, `rayName`, `action`, `source` y `clientIP`. Si la zona no expone alguno de ellos, la prueba de conexión reprueba y la recolección omite la zona.

## Seguridad de la integración {#segurança-da-integração}

- **Host bloqueado.** Solo `api.cloudflare.com`, en HTTPS. Nunca se sigue una redirección.
- **Token solo en el header.** El token va en `Authorization: Bearer`, nunca en la URL, y nunca aparece en un mensaje de error, log o resultado de la prueba de conexión. Está guardado en el campo secreto, cifrado como los demás secretos de CentralOps.
- **Solo lectura.** CentralOps usa el permiso de lectura de analytics. No se envía ninguna mutación.
- **Zone IDs validados.** Solo se aceptan los 32 caracteres hexadecimales y entran en la consulta como variable, nunca en el texto de ella.

## Requisitos previos {#pré-requisitos}

- Zonas en Cloudflare en cualquier plan (Free, Pro, Business o Enterprise): el dataset de eventos de seguridad está disponible en todos, con retención de al menos 31 días. En el plan Free el panel muestra solo muestras; confírmalo con la prueba de conexión.
- Permiso para crear API tokens (o un administrador que lo cree por ti).
- Salida HTTPS (443) de CentralOps hacia `api.cloudflare.com`.

## Paso 1: Crear el API token {#passo-1-criar-o-api-token}

1. En el panel de Cloudflare, abre **My Profile → API Tokens** (o **Manage account → Account API tokens**, para un token de cuenta) y selecciona **Create Token → Create Custom Token**.
2. Dale un nombre, por ejemplo `centralops-security-events`.
3. En **Permissions**, agrega:
   - **Zone → Analytics → Read**: obligatorio, es lo que permite consultar el dataset.
   - **Zone → Zone → Read**: solo si **no** vas a informar los Zone IDs y quieres que CentralOps descubra las zonas solo.
4. En **Zone Resources**, elige **Include → Specific zone** (una línea por zona) o **All zones**.
5. Opcional: restringe por IP de origen (la IP de salida de CentralOps) y define una fecha de vencimiento. Recuerda cambiar el token antes de que venza.
6. Selecciona **Continue to summary → Create Token** y copia el token. Solo se muestra una vez.

:::note[Permiso de analytics]
La guía oficial de token de GraphQL Analytics usa **Account → Account Analytics → Read** como ejemplo. Para consultar el dataset de una **zona**, el permiso de zona de arriba es el que CentralOps espera; si la prueba de conexión acusa `sem permissão`, verifica también que el token no haya quedado restringido a zonas distintas de las informadas.
:::

## Paso 2: Anotar los Zone IDs (opcional) {#passo-2-anotar-os-zone-ids-opcional}

El **Zone ID** está en la página *Overview* de la zona, en la columna derecha (**API → Zone ID**): son 32 caracteres hexadecimales. Puedes informar hasta **50** zonas, separadas por coma.

Si dejas el campo en blanco, CentralOps recolecta **todas las zonas activas que el token ve**, descubiertas en cada ciclo (exige **Zone → Zone → Read**). Las zonas nuevas pasan a recolectarse solas; sin los Zone IDs fijos, sin embargo, es más fácil exceder la cuota de consultas (mira los límites de abajo).

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Cloudflare (WAF y seguridad)**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | API token de Cloudflare | El token del Paso 1. |
   | Zone IDs (opcional) | Uno o más Zone IDs del Paso 2, separados por coma. Vacío = todas las zonas del token. |

3. Haz clic en **probar la conexión**. La prueba verifica el token, resuelve las zonas (informadas o descubiertas) y lee los límites del dataset en **cada** zona. Pasa solo si **todas** son utilizables. Mira los mensajes en la sección [Solución de problemas](#solução-de-problemas).
4. Guarda. El stream `security_events` corre cada minuto.

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8 como **HTTP Activity** (clase 4002), con la línea original de Cloudflare (más el `zoneTag` de la zona) preservada en el `raw`.

| OCSF | Origen |
|---|---|
| `activity_id` | Método HTTP: GET → Get, POST → Post, PUT → Put, DELETE → Delete, HEAD, OPTIONS, TRACE, PATCH, CONNECT; otros → Other. |
| `disposition_id` / `action_id` / `severity_id` / `is_alert` | Según la acción, mira la tabla de abajo. |
| `src_endpoint` | `ip` = `clientIP` (la IP real); `location.country` = país; `autonomous_system` = número (`clientAsn`) y nombre. |
| `dst_endpoint.hostname` | Host solicitado. |
| `http_request` | `http_method`, `version` (protocolo), `user_agent`, `referrer` (host del *referer*), `uid` (= Ray ID) y `url` (`hostname`, `path`, `query_string`, `scheme`). |
| `http_response.code` | `edgeResponseStatus`: el status devuelto al cliente. |
| `firewall_rule` | `uid` = `ruleId`, `name` = `description`, `type` = `source`. |
| `time` | `datetime` (ISO-8601 UTC, en segundos). |
| `metadata.uid` | Ray ID. `event_code` = acción original. |
| `unmapped.cloudflare_*` | `zone_id`, `kind`, `match_index`, `ruleset_id`, `client_ip_class`, `edge_colo`, `origin_response_status`, `sample_interval`, `ref`, solo cuando existen. |

Cómo cada acción se convierte en OCSF:

| Acción de Cloudflare | `disposition` | `action` | Severidad | Alerta |
|---|---|---|---|---|
| `block`, `connection_close`, `force_connection_close`, `*_failed` | Blocked | Denied | Low | sí |
| `challenge`, `jschallenge`, `managed_challenge` (desafío emitido) | Challenge | Other | Low | sí |
| `*_solved`, `*_bypassed`, `*_skipped` (el cliente pasó o fue dispensado del desafío) | Allowed | Allowed | Informational | no |
| `log` | Logged | Allowed | Medium | sí |
| `allow`, `skip`, `bypass` | Allowed | Allowed | Informational | no |
| cualquier otra | Other | Other | Informational | no |

- **Desafío emitido** todavía no es ni permitido ni denegado: por eso `action` queda en *Other*, la misma convención usada para AWS WAF.
- **`log`** deja que la solicitud llegue al origen: severidad Medium, como el `alert`/`monitor` de Akamai.

La deduplicación usa zona + Ray ID + `datetime` + `source` + `ruleId` + acción + `matchIndex`: la misma solicitud que dispara dos reglas genera dos eventos distintos.

## Operación y salud {#operação-e-saúde}

- **Retención.** El dataset guarda al menos 31 días, pero el valor real viene del `notOlderThan` de cada zona. Si CentralOps queda detenido más allá de eso, el log del worker dice **cuánto tiempo de eventos se perdió**; la lectura retoma desde el límite permitido (con 5 minutos de holgura).
- **Ventana.** Cada consulta cubre como máximo el `maxDuration` de la zona. Un backlog mayor se lee en ventanas consecutivas, con el límite de 10 páginas por ciclo.
- **Muestreo.** `firewallEventsAdaptive` usa muestreo adaptativo: en picos de ataque Cloudflare devuelve una muestra e informa la tasa en `sampleInterval` (1 = sin muestreo). Quien necesite el registro completo y sea Enterprise debe usar Logpush.
- **Más de una página en el mismo segundo.** La API solo ordena por `datetime` (en segundos) y limita la página (`maxPageSize`, típicamente 10.000). Si caen más eventos que una página en el **mismo segundo**, el excedente no es alcanzable: el log registra **pérdida parcial** y la lectura avanza 1 segundo. No se convierte en un bucle infinito.
- **Zona con el dataset desactivado.** Una zona cuyo plan no expone el dataset se **omite** con un WARNING, sin tumbar a las demás. Si **ninguna** zona es utilizable el ciclo falla, para que la salud de la integración no quede verde sin recolectar nada.
- **Indicador de atraso.** El atraso mostrado es el de la zona más atrasada.
- **Backfill.** Funciona dentro de la retención, en tramos de `maxDuration`; el tramo que llena la página se divide a la mitad, hasta 1 segundo. El backfill no toca la posición de la recolección normal.

## Límites de la API de Cloudflare {#limites-da-api-da-cloudflare}

| Límite | Valor | Fuente |
|---|---|---|
| Consultas GraphQL | 300 por usuario cada 5 minutos (en régimen, 1 por segundo) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Zonas por consulta | Hasta 10 (CentralOps consulta una por vez) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Retención del dataset | Al menos 31 días en todos los planes (`notOlderThan` informa el valor de la zona) | [Limits](https://developers.cloudflare.com/analytics/graphql-api/limits/) |
| Ventana por consulta | `maxDuration` de la zona (hasta 30 días en los planes Free, Pro y Business y 31 en Enterprise) | [Security Events](https://developers.cloudflare.com/waf/analytics/security-events/#limits) |
| Campos y filas por consulta | `maxNumberOfFields` (típicamente 30) y `maxPageSize` (típicamente 10.000) | [Settings node](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/) |
| API general (REST) | 1.200 llamadas cada 5 minutos por token | [API limits](https://developers.cloudflare.com/fundamentals/api/reference/limits/) |

**Cuota de 300 consultas.** Cada zona gasta una consulta de `settings` y al menos una de eventos por ciclo (2 por minuto, o sea 10 cada 5 minutos). Con eso caben cerca de **30 zonas** por token antes de que la cuota se ajuste. Por encima de eso Cloudflare responde `rate limiter budget depleted`; CentralOps respeta el `Retry-After` y reintenta, pero la recolección se atrasa. Usa más de un token (uno por grupo de zonas) o la [cuota por cuenta](https://developers.cloudflare.com/analytics/graphql-api/account-based-rate-limiting/).

## Costo y licenciamiento {#custo-e-licenciamento}

- Cloudflare no cobra aparte por el uso de la GraphQL Analytics API; el dataset de eventos de seguridad está disponible en todos los planes. Los **productos** que generan los eventos (WAF administrado, rate limiting, Bot Management) siguen tu plan: confirma con Cloudflare qué incluye tu contrato.
- Del lado de CentralOps, el volumen es el de eventos de seguridad, no el de tráfico: solo las solicitudes activadas por una regla se convierten en evento.

## Solución de problemas {#solução-de-problemas}

Mensajes de la prueba de conexión, por zona:

**`token ... — gere um token ativo`**: el token fue desactivado, venció o fue revocado. Crea otro en el Paso 1.

**`token não verificável em /user/tokens/verify (token de conta?)`**: aviso, no error. Los tokens de cuenta no pasan por esa verificación; la prueba de cada zona, a continuación, es la prueba real.

**`token inválido, expirado ou revogado`**: Cloudflare respondió 401. Verifica que el valor se pegó completo, sin espacios.

**`sem permissão — o token precisa da permissão Zone > Analytics > Read ...`**: el token no tiene el permiso de lectura de analytics en esa zona, o la zona no está en los *Zone Resources* del token. Edita el token en Cloudflare.

**`Falha ao descobrir as zonas: sem permissão — a descoberta automática de zonas exige Zone > Zone > Read`**: el campo de Zone IDs está vacío y el token no tiene **Zone → Zone → Read**. Agrega el permiso o informa los Zone IDs.

**`o token não enxerga nenhuma zona ativa`**: el token no tiene ninguna zona en *Zone Resources*, o las zonas todavía están pendientes.

**`o token não tem acesso a esta zona (ou o ID não existe)`**: Zone ID incorrecto o fuera de los recursos del token.

**`dataset firewallEventsAdaptive desativado para esta zona (o plano não o expõe)`**: Cloudflare no expone el dataset para esta zona. La recolección omite la zona con un WARNING.

**`campos obrigatórios indisponíveis na zona: ...`**: la zona no expone alguno de `datetime`, `rayName`, `action`, `source`, `clientIP`. Sin ellos no hay un evento utilizable.

**`ID de zona inválido (use os 32 caracteres hexadecimais do Zone ID)`**: el valor pegado no es un Zone ID (no uses el nombre de la zona ni el Account ID).

**`limite de consultas da Cloudflare atingido`**: se agotó la cuota de 300 consultas por 5 minutos. Espera el tiempo informado.

Mensajes en el log del worker:

**`zona ... pulada — ...`**: la razón está en el mensaje (dataset desactivado, campos, acceso). Las demás zonas siguen.

**`o cursor (...) passou da retenção da API ... de eventos não podem mais ser lidos`**: CentralOps estuvo detenido por más tiempo que la retención de la zona. Lo que pasó de ella ya no existe en la API.

**`mais de N eventos em <segundo> ... perda parcial`**: más eventos que una página en el mismo segundo (ataque volumétrico). Los eventos por encima del límite de ese segundo no son alcanzables por la API.

**`nenhuma zona utilizável`**: todas las zonas fueron omitidas; la integración queda con error hasta que una de ellas vuelva a funcionar.

## Limitaciones conocidas {#limitações-conhecidas}

- Solo los **eventos de seguridad** (`firewallEventsAdaptive`). Los logs de solicitudes completas (HTTP Requests vía Logpush) y los analytics de tráfico agregado no se recolectan.
- Los datos pueden estar **muestreados** en picos de volumen (mira `sampleInterval`).
- La latencia de ingesta de Cloudflare hace que CentralOps lea con ~1 minuto de atraso.
- `firewall_rule` trae una regla por evento: una solicitud que dispara varias reglas genera **varios eventos** (uno por regla), enlazados por el mismo `metadata.uid` (Ray ID).
- Hasta **50 zonas** por integración.
