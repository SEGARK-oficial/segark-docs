---
sidebar_position: 13
title: Akamai App & API Protector (WAF)
description: "Recolecta los eventos de seguridad del WAF de Akamai por la SIEM Integration API: reglas disparadas, acción aplicada, IP y geo del atacante y la solicitud HTTP."
---

# Akamai App & API Protector (WAF)

Conecta el WAF de Akamai a CentralOps para recolectar los **eventos de seguridad** de tus configuraciones de seguridad: cada solicitud que disparó una regla en el borde de Akamai, con lo que se hizo con ella (bloqueada, solo alertada, monitoreada), qué reglas se dispararon, de dónde venía y qué pedía.

La fuente es la **SIEM Integration API** de Akamai, la misma que usan los conectores oficiales de Splunk y CEF. No exige infraestructura: solo activar la recolección para SIEM en las configuraciones de seguridad y crear un API client.

## Cuándo usarla {#quando-usar}

- **Ver los ataques contra tus sitios y APIs.** SQL injection, XSS, *command injection*, *path traversal*, *scanners*, con la regla exacta que se disparó y el fragmento de la solicitud que coincidió.
- **Distinguir lo que se bloqueó de lo que pasó.** Una regla en modo `alert` deja que la solicitud llegue al origen: esos eventos piden más atención que los `deny`.
- **Correlacionar el borde con el resto.** La IP de origen del ataque en el WAF con la misma IP en inicios de sesión (Entra ID, Okta, Workspace), en el firewall o en el EDR.
- **Seguir bots y abuso de cuentas.** Con Bot Manager o Account Protector licenciados, el evento trae la puntuación de bot y el riesgo del usuario.

## Cómo funciona {#como-funciona}

```
Configurações de segurança ──► SIEM Integration API ──(EdgeGrid, polling 1 min)──► stream siem
(Data collection for SIEM)     /siem/v1/configs/{id;id}
```

- CentralOps pide los eventos de **todas** las configuraciones informadas en una sola llamada (`/siem/v1/configs/111;222`).
- La primera recolección lee la **última hora** por tiempo. A partir de ahí la lectura es siempre por **offset**: Akamai devuelve, al final de cada respuesta, la posición exacta desde donde continuar. Es el modo que no pierde eventos: el modo por tiempo corta en silencio cuando el volumen supera el límite y puede saltarse los 5 segundos de latencia de Akamai.
- Mientras la respuesta venga llena (Akamai señala que llegó al límite), CentralOps sigue leyendo en el mismo ciclo, hasta 10 páginas de 5.000 eventos.

:::info[Por qué la credencial se firma en el propio CentralOps]
Akamai no usa un token *bearer*: cada solicitud se firma con HMAC-SHA256 (el protocolo **EdgeGrid**). CentralOps implementa la firma siguiendo el SDK oficial de Akamai, sin biblioteca adicional, y solo firma solicitudes hacia hosts bajo `akamaiapis.net`.
:::

## Qué recolectar: análisis de seguridad {#o-que-coletar-análise-de-segurança}

| Campo del evento | Para qué sirve |
|---|---|
| `attackData.appliedAction` | Lo que hizo Akamai: `deny` (y `deny_custom_*`), `alert`, `monitor`, `tarpit`, acciones de bot. |
| `attackData.rules` / `ruleMessages` / `ruleTags` | Las reglas que se dispararon (ID, mensaje, grupo de ataque como `WEB_ATTACK/XSS`). |
| `attackData.ruleData` / `ruleSelectors` | El fragmento de la solicitud que coincidió y dónde estaba (ej.: `ARGS:q`). |
| `attackData.clientIP` | IP del cliente. Desde el 30/abr/2026 es la que define la geo (el `X-Forwarded-For` dejó de usarse). |
| `geo` | Continente, país, ciudad, región y ASN del cliente. |
| `httpMessage` | Método, host, path, query, status, bytes, TLS y los headers de solicitud y respuesta. |
| `botData` | Puntuación de bot y segmento de respuesta (Bot Manager). |
| `userRiskData` | Riesgo y confianza del usuario en el inicio de sesión (Account Protector, solo en endpoint protegido). |
| `clientData` | Datos del SDK móvil (Bot Manager Premier). |

Los campos de regla llegan de Akamai **codificados** (URL-encoded y base64, un ítem por regla separado por `;`). CentralOps los decodifica en la recolección y agrega `attackData.decoded_rules`: una lista con `id`, `version`, `message`, `tag`, `data`, `selector` y `action` de cada regla. Los campos originales siguen en el `raw`.

## Seguridad de la integración {#segurança-da-integração}

- **Host bloqueado.** El host de la credencial solo se acepta bajo `akamaiapis.net`, en HTTPS, sin puerto ni ruta. Nunca se sigue una redirección: la firma de la solicitud vale para la credencial del cliente.
- **Credencial en un solo campo secreto.** Las cuatro partes de EdgeGrid quedan juntas en el campo secreto, cifrado como los demás secretos de CentralOps, y pueden cambiarse editando la integración.
- **Error sin eco.** Cuando Akamai rechaza una solicitud, CentralOps registra solo el `title` del error (`application/problem+json`), nunca el cuerpo completo ni el header de autorización.
- **Solo lectura de hecho.** Akamai exige el servicio **SIEM API** en nivel **READ-WRITE** para leer eventos, pero la API no tiene operación de escritura: CentralOps solo hace `GET`.

## Requisitos previos {#pré-requisitos}

- Un producto de seguridad de Akamai con integración SIEM: **App & API Protector**, **Kona Site Defender** (o los demás productos listados en la documentación de la SIEM Integration).
- Acceso al **Akamai Control Center** con permiso para editar la configuración de seguridad y crear API clients.
- Salida HTTPS (443) de CentralOps hacia `*.akamaiapis.net`. Si hay proxy, no puede alterar los headers `Host` y `Authorization`.

## Paso 1: Activar la recolección para SIEM en la configuración de seguridad {#passo-1-ligar-a-coleta-para-siem-na-configuração-de-segurança}

Para **cada** configuración de seguridad que quieras recolectar:

1. En el Control Center, abre **Security Configurations** y la configuración.
2. En **Advanced Settings**, activa **Data collection for SIEM Integrations**. Elige las políticas (o todas) y, si quieres, incluye los eventos de Bot Manager y Account Protector.
3. **Activa la versión en producción.** Mientras la versión con la recolección activada no esté activa en producción, la API no devuelve eventos.
4. Anota el **ID de la configuración** (número que aparece en el Control Center).

## Paso 2: Crear el API client {#passo-2-criar-o-api-client}

1. En **Identity & Access Management → API clients**, crea un API client. Akamai recomienda una **service account** cuyo único rol sea **Manage SIEM**.
2. Dale al client el servicio **SIEM API** con acceso **READ-WRITE** (es el nivel que Akamai exige para leer los eventos).
3. Genera la credencial y descarga el archivo **.edgerc**. Tiene cuatro líneas: `host`, `client_token`, `client_secret` y `access_token`.

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Akamai App & API Protector (WAF)**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | IDs de las configuraciones de seguridad | Uno o más IDs del Paso 1, separados por coma (ej.: `14227, 14228`). |
   | Credencial EdgeGrid (.edgerc) | El contenido de la sección del `.edgerc` del Paso 2 (el encabezado `[default]` es opcional). También acepta un JSON con las claves `host`, `client_token`, `client_secret` y `access_token`. |

3. Haz clic en **probar la conexión**. La prueba hace una lectura mínima (último minuto, 1 evento) en **cada** configuración y muestra el estado de cada una:
   - `config 14227: ok`: credencial válida y recolección para SIEM accesible.
   - `sem permissão (...)`: falta el servicio SIEM API en READ-WRITE en el API client, o la configuración no tiene *Data collection for SIEM Integrations* activado y publicado.
   - `configuração não encontrada`: ID incorrecto, o la configuración no es visible para ese API client.
   - `credencial recusada`: `client_token`, `access_token` o `client_secret` incorrectos, o el reloj de la máquina está desfasado (la firma acepta 30 s de diferencia).
   - `host da credencial inválido`: el `host` del `.edgerc` no es un host de Akamai.

   La prueba solo pasa si **todas** las configuraciones responden: la recolección las pide todas en una sola llamada, y una configuración sin acceso tumba la llamada completa.

4. Guarda. El stream `siem` corre cada minuto (el intervalo recomendado por Akamai).

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8 como **HTTP Activity** (clase 4002), con el evento original de Akamai preservado en el `raw`.

| OCSF | Origen |
|---|---|
| `activity_id` | Método HTTP: GET → Get, POST → Post, PUT → Put, DELETE → Delete, HEAD, OPTIONS, TRACE, PATCH, CONNECT; otros → Other. |
| `disposition_id` / `action_id` | `deny`, `deny_custom_*`, `tarpit`, `abort` → **Blocked** / Denied; `alert` → **Alert** / Allowed; `monitor` → **Logged** / Allowed; demás acciones (ej.: de bot) → Other. |
| `severity_id` | Bloqueado → Low (el ataque se detuvo en el borde); `alert`/`monitor` → **Medium** (la solicitud llegó al origen). |
| `is_alert` | Siempre `true`: todo evento de la SIEM API es una regla disparada. |
| `firewall_rule` | Primera regla disparada: `uid` (ID), `name` (mensaje), `version`, `category` (tag), `match_location` (selector). `match_details` = IDs de **todas** las reglas. |
| `src_endpoint` | `ip` = `clientIP`; `location` = país, ciudad, continente y región; `autonomous_system.number` = ASN. |
| `http_request` | `http_method`, `version` (protocolo), `user_agent` (del header de la solicitud), `uid` (= `requestId`) y `url` (`hostname`, `path`, `query_string`, `port`). |
| `http_response.code` | Status devuelto al cliente. |
| `policy.uid` | Política de seguridad que evaluó la solicitud. |
| `time` | `httpMessage.start`. |
| `metadata.uid` | `requestId`. `unmapped.akamai_config_id` = configuración de seguridad. |
| `ja4_fingerprint_list` | `identity.ja4` (fingerprint TLS del cliente) — el pivote para encontrar al mismo bot detrás de IPs distintas. |
| `actor.user` / `risk_score` | Account Protector: `name` = `userRiskData.username`, `uid` = `originUserId`; `risk_score` = `userRiskData.score`. |
| `unmapped.akamai_rules` | **Todas** las reglas disparadas, decodificadas (`id`, `message`, `tag`, `action`) — la de anomalía que decide el `deny` suele ser la última. |
| `unmapped.akamai_bot_score` / `akamai_client_reputation` | `botData.botScore` (Bot Manager) y `attackData.clientReputation`. |

Los campos de un producto no licenciado (Account Protector, Bot Manager) no aparecen en el evento normalizado: no se convierten en objeto vacío.

La deduplicación usa configuración + política + `requestId` + inicio + el conjunto de reglas: la misma solicitud evaluada por dos configuraciones genera dos eventos distintos.

## Operación y salud {#operação-e-saúde}

- **Retención de 12 horas en Akamai.** Akamai guarda los eventos por 12 horas. Si CentralOps queda detenido por más tiempo que eso, lo que pasó ya no se puede leer.
- **Offset vencido.** Si Akamai rechaza el offset guardado (HTTP 416), CentralOps vuelve a leer por tiempo a partir del último evento ya recolectado, dentro de las 12 horas, y el log del worker dice desde dónde retomó. Si el último evento es más antiguo que la retención, el log registra **cuánto tiempo de eventos se perdió**. El cambio ocurre una vez por ciclo; no se convierte en bucle.
- **Respuesta cortada.** El borde de Akamai termina la respuesta después de 2 minutos. Sin la línea final de contexto, CentralOps descarta la página completa y repite la misma lectura con la mitad del límite (hasta tres veces), como orienta Akamai. Nada de la página cortada se entrega a medias.
- **Tope por ciclo.** Hasta 10 páginas de 5.000 eventos por ciclo. Al llegar al tope el offset de la próxima página queda guardado, el siguiente ciclo continúa desde ahí y **Salud del Pipeline** marca el stream como en *backlog*.
- **Indicador de atraso.** El atraso mostrado es el del evento más nuevo ya leído (el offset de Akamai es opaco). En un sitio sin ataques, crece sin que haya atraso real.
- **Backfill.** Funciona dentro de las 12 horas de retención, por tramos de 15 minutos; el tramo que llega al límite se divide a la mitad hasta 1 minuto. El backfill no toca la posición de la recolección normal.

## Límites de la API de Akamai {#limites-da-api-da-akamai}

| Límite | Valor | Fuente |
|---|---|---|
| Retención | 12 horas | [SIEM para Splunk y CEF](https://techdocs.akamai.com/siem-integration/docs/akamai-siem-integration-for-splunk-and-cef-syslog) |
| Latencia | 5 segundos (`to` no puede superar ahora − 5 s) | [Combinaciones de parámetros](https://techdocs.akamai.com/siem-integration/reference/query-parameter-combinations) |
| Tasa | Sin límite impuesto hoy; Akamai pide como máximo 1 llamada por segundo y recomienda 60 s entre recolecciones | [Rate limits](https://techdocs.akamai.com/siem-integration/reference/rate-limits) |
| Tamaño de página | `limit` predeterminado 10.000, máximo 600.000 (aproximado) | [Get security events](https://techdocs.akamai.com/siem-integration/reference/get-config) |
| Tiempo de respuesta | El borde corta la respuesta después de 2 minutos | [Get started](https://techdocs.akamai.com/siem-integration/reference/api-get-started) |
| Offset vencido | HTTP 416 | [Get security events](https://techdocs.akamai.com/siem-integration/reference/get-config) |

## Costo y licenciamiento {#custo-e-licenciamento}

- Akamai **no publica precio** de la SIEM Integration API y su documentación no menciona un cobro aparte por el uso de la API. La integración SIEM es una funcionalidad de los productos de seguridad (App & API Protector, Kona Site Defender y afines); confírmalo en tu contrato con el equipo de cuentas de Akamai.
- `botData`, `clientData` y `userRiskData` solo aparecen con **Bot Manager** (Premier, para `clientData`) y **Account Protector** licenciados.
- Del lado de CentralOps, el volumen es el de eventos de seguridad, no el de tráfico: solo las solicitudes que dispararon una regla se convierten en evento.

## Solución de problemas {#solução-de-problemas}

**La prueba pasa, pero no llega nada.** Verifica que la versión de la configuración con *Data collection for SIEM Integrations* esté **activa en producción** (Paso 1). Sin ataque ni regla disparada en el período, la API devuelve cero eventos: es normal en un sitio con poco tráfico.

**`sem permissão` en una configuración.** El API client no tiene el servicio SIEM API en READ-WRITE, o la configuración pertenece a otro contrato/grupo que el client no ve.

**`credencial recusada` después de haber funcionado.** La credencial del API client fue rotada o venció en el Control Center. Genera una nueva y pega el `.edgerc` nuevo en el campo **Credencial EdgeGrid**. Si el error cita la hora, ajusta el NTP de la máquina de CentralOps.

**Log del worker: `offset expirado ... não podem mais ser lidos`.** CentralOps estuvo detenido por más de 12 horas. Los eventos anteriores a la retención de Akamai ya no existen en la API.

**Log del worker: `resposta incompleta — repetindo com limit=...`.** La respuesta fue cortada por el borde (volumen alto o red lenta). Si ocurre siempre, hay muchos eventos por minuto: verifica el volumen en **Salud del Pipeline**.

## Limitaciones conocidas {#limitações-conhecidas}

- Solo la SIEM Integration API (eventos de seguridad). Los logs de tráfico completos (DataStream 2) no se recolectan.
- El WAF solo registra solicitudes que dispararon una regla: el tráfico legítimo no aparece.
- `firewall_rule` trae la **primera** regla disparada (OCSF tiene un solo objeto); la lista completa, con mensaje y acción de cada una, va en `unmapped.akamai_rules`.
- La prueba de conexión y la recolección exigen que **todas** las configuraciones informadas estén accesibles.
