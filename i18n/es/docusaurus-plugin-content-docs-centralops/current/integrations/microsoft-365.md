---
sidebar_position: 6
title: Microsoft 365
description: Recolecta la auditoría unificada de Microsoft 365 (Entra, Exchange, SharePoint/OneDrive, Teams y DLP) mediante la Office 365 Management Activity API
---

# Microsoft 365

Conecta Microsoft 365 a CentralOps para recolectar la **auditoría unificada** del tenant (el mismo dato de la búsqueda de auditoría de Microsoft Purview) mediante la **Office 365 Management Activity API**. Una integración y una credencial cubren:

- **Entra ID**: logon exitoso y fallido, y la administración del directorio (crear usuario, restablecer contraseña, asignar rol de administrador);
- **Exchange Online**: reglas de bandeja de entrada, reenvío, permiso en buzón de terceros, eliminación definitiva y, con Audit Premium, el acceso a mensajes (`MailItemsAccessed`);
- **SharePoint y OneDrive**: descarga, sincronización, uso compartido (incluido el enlace anónimo) y eliminación de archivos;
- **Teams, Power Platform, Defender for Office y los demás workloads** (`Audit.General`);
- **DLP**: coincidencias de política de prevención de pérdida de datos en todos los workloads.

## Cuándo usar {#quando-usar}

- **Compromiso de cuenta de correo (BEC).** Regla de buzón creada para reenviar u ocultar mensajes (`New-InboxRule`, `Set-InboxRule`), reenvío externo en `Set-Mailbox`, `Add-MailboxPermission` en el buzón de un ejecutivo.
- **Exfiltración de datos.** Descarga masiva en OneDrive/SharePoint (`FileDownloaded`, `FileSyncDownloadedFull`), enlace anónimo creado (`AnonymousLinkCreated`), coincidencia de DLP.
- **Escalada de privilegios en el directorio.** `Add member to role.` (por ejemplo, *Global Administrator*), `Reset user password.`, credencial nueva en un service principal (`Add service principal credentials.`).
- **Ataque de contraseñas.** Secuencia de `UserLoginFailed` por usuario o por IP.

## Cómo funciona {#como-funciona}

```
Microsoft 365 ── auditoria unificada ──► blobs de conteúdo (por content type)
                                            │
                    CentralOps (polling a cada 5 min, token do Entra) ──► 5 streams
```

La API no entrega eventos uno por uno: Microsoft agrupa los eventos en **blobs de contenido**. CentralOps lista los blobs que quedaron disponibles en una ventana de tiempo, descarga cada uno y entrega los eventos. Cada *content type* es un stream, con su propia **suscripción** del lado de Microsoft:

| Stream | Content type | Qué llega | Clase OCSF |
|---|---|---|---|
| `audit_aad` | `Audit.AzureActiveDirectory` | Logon en Entra y operaciones de directorio | Logon → Authentication (3002); cuenta/rol → Account Change (3001); demás → API Activity (6003) |
| `audit_exchange` | `Audit.Exchange` | Admin de Exchange y auditoría de buzón | API Activity (6003) |
| `audit_sharepoint` | `Audit.SharePoint` | SharePoint y OneDrive | API Activity (6003) |
| `audit_general` | `Audit.General` | Teams, Power Platform, Defender for Office, Purview y demás | API Activity (6003) |
| `dlp` | `DLP.All` | Coincidencias de política de DLP de todos los workloads | Detection Finding (2004) |

- **Suscripción automática.** En el primer ciclo CentralOps inicia la suscripción de cada content type (`subscriptions/start`). Una suscripción que ya existe se aprovecha. Microsoft advierte que, en una suscripción nueva, el **primer contenido puede tardar hasta 12 horas** en aparecer: un stream sin eventos en las primeras horas es normal.
- **La ventana avanza sobre la disponibilidad del blob, no sobre la hora del evento.** Por eso un evento que Microsoft publica con retraso no se pierde: llega en un blob nuevo, y el blob nuevo cae en la siguiente ventana.

:::info[Diferencia con las integraciones Entra ID y Defender]

La [integración Microsoft Entra ID](./microsoft-entra-id.md) lee Graph: sign-ins con detalle de riesgo, Conditional Access y ubicación. El `audit_aad` de aquí trae logon y auditoría de directorio **en el formato de la auditoría unificada**, con menos detalle, pero sin exigir licencia Entra ID P1/P2. Si usas las dos, los logons aparecen en ambas. La [integración Microsoft Defender](./microsoft-defender.md) trae **alertas e incidentes** ya correlacionados por Defender; esta trae los **eventos de actividad** que tus propias reglas de detección van a analizar.

:::

## Seguridad de la integración {#segurança-da-integração}

- **Solo lectura.** El permiso `ActivityFeed.Read` lee la auditoría y no modifica nada en el tenant.
- **El token no sale de Microsoft.** Los enlaces que devuelve la API (`NextPageUri` y la dirección de cada blob) solo se siguen en `https://manage.office.com`; CentralOps no sigue redirecciones. Un enlace que apunte a otro host se rechaza y se registra en el log.
- **Los valores sensibles de DLP no salen del recolector.** Con el permiso de DLP, la API devuelve el **fragmento** que coincidió con la política (número de tarjeta, CPF). CentralOps elimina esos valores (`DetectedValues`) antes de cualquier procesamiento y guarda solo el conteo (`DetectedValuesRedacted`). El tipo de información sensible, la confianza y la cantidad permanecen en el evento.
- **Mensajes de error sin secretos.** La prueba de conexión y el log muestran solo el código del error (`AADSTS…` de Entra, `AF…` de la API), nunca el cuerpo de la respuesta.

## Requisitos previos {#pré-requisitos}

- **Auditoría unificada activada** en Microsoft Purview (*Auditoría* → *Iniciar grabación de la actividad del usuario y del administrador*). Viene activada por defecto en los tenants actuales, pero verifícalo: con ella desactivada no hay contenido.
- **Licencia con auditoría.** Audit (Standard) está en los planes Microsoft 365/Office 365 E3, E5, Business Basic/Standard/Premium y equivalentes de gobierno y educación, e incluye el acceso mediante la Management Activity API. Consulta la sección [Licencia y costo](#licença-e-custo).
- **Un app registration en Microsoft Entra ID**, con permiso de aplicación y consentimiento de un administrador (Paso 1).

## Paso 1: Crear la app y dar el permiso de lectura {#passo-1-criar-o-app-e-dar-a-permissão-de-leitura}

1. En el [portal de Entra](https://entra.microsoft.com), ve a **Aplicaciones → Registros de aplicaciones → Nuevo registro**. Ponle un nombre (por ejemplo, `centralops-m365`) y créala.
2. Anota el **Application (client) ID** y el **Directory (tenant) ID** de la página de visión general.
3. En **Permisos de API → Agregar un permiso → Office 365 Management APIs → Permisos de aplicación**, marca:
   - `ActivityFeed.Read`: obligatorio, cubre los cuatro streams de auditoría;
   - `ActivityFeed.ReadDlp`: opcional, solo para el stream `dlp`.
4. Haz clic en **Conceder consentimiento de administrador**.
5. En **Certificados y secretos → Nuevo secreto de cliente**, crea un secreto y copia el **Valor** (solo aparece una vez).

:::tip[Sin el permiso de DLP]

Sin `ActivityFeed.ReadDlp`, el stream `dlp` queda desactivado: el worker registra `stream desligado` en cada ciclo y los otros cuatro streams continúan con normalidad. Concede el permiso después, si quieres DLP; no hace falta recrear la integración.

:::

## Paso 2: Crear la integración en CentralOps {#passo-2-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Microsoft 365**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Tenant ID | El *Directory (tenant) ID* del Paso 1. Debe ser el GUID; el dominio (`contoso.onmicrosoft.com`) no se acepta. |
   | Client ID | El *Application (client) ID* del Paso 1. |
   | Client Secret | El valor del secreto del Paso 1. |

3. Haz clic en **probar la conexión**. La prueba obtiene un token y lista las suscripciones del tenant, sin descargar ningún evento. Para cada stream muestra:
   - `assinatura ativa`: ya existe una suscripción (de una herramienta anterior o de un ciclo de CentralOps);
   - `sem assinatura (iniciada no 1º ciclo)`: normal en una integración nueva;
   - `assinatura disabled (será reiniciada no 1º ciclo)`: alguien detuvo la suscripción; CentralOps la reinicia.

   Mensajes de falla:
   - `O Entra recusou a credencial: …`: Tenant ID, Client ID o secreto incorrectos, o secreto expirado. El código `AADSTS` indica cuál (ej.: `AADSTS7000215` = secreto inválido).
   - `A Management API recusou o app (HTTP 401/403 …)`: falta `ActivityFeed.Read` o el consentimiento del administrador.
   - `Falha ao listar as assinaturas … auditoria unificada`: verifica que la auditoría esté activada.

4. Guarda. Los cinco streams se ejecutan cada 5 minutos.

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8, con el registro original preservado en `raw`. `cloud.provider` = `Microsoft`; `cloud.org.uid` = tenant; `metadata.product.feature.name` = workload (`Exchange`, `SharePoint`, `OneDrive`, `MicrosoftTeams`…); `metadata.uid` = `Id` del evento, que también es la clave del dedupe.

**Auditoría (`audit_*`)**

- `UserLoggedIn` → **Authentication / Logon**, éxito. `UserLoginFailed` → **Authentication / Logon**, **falla**, incluso cuando el `ResultStatus` dice *Success* (el servicio de tokens lo marca así; la falla es la propia operación). `status_detail` = `LogonError` (ej.: `InvalidUserNameOrPassword`). `user` = quien intentó iniciar sesión.
- Operaciones de cuenta y rol del directorio → **Account Change**, con `user` = **cuenta modificada** (`ObjectId`) y `actor` = **quien modificó**: `Add user.` (Create), `Delete user.` (Delete), `Reset user password.` (Password Reset), `Change user password.` (Password Change), `Disable account.`/`Enable account.`, `Add member to role.` (Attach Policy), `Remove member from role.` (Detach Policy), `Update user.` (Other).
- Todo lo demás → **API Activity**, según el verbo de la operación: `FileDownloaded`, `FileAccessed`, `MailItemsAccessed` → Read; `New-InboxRule`, `Add-MailboxPermission`, `AnonymousLinkCreated` → Create; `Set-Mailbox`, `Set-InboxRule`, `FileModified` → Update; `HardDelete`, `FileDeleted`, `Remove-*` → Delete; demás (ej.: `Send`, `UserLoggedOut`) → Other. `api.operation` = `Operation`; `api.service.name` = workload; `resources[0]` = `ObjectId` (el archivo, el buzón, el objeto).
- `status_id` según el `ResultStatus`: `Succeeded`/`Success`/`True` → Success; `Failed`/`False` → Failure; `PartiallySucceeded` → Other.
- `actor.user.name`/`email_addr` = `UserId`; `actor.user.uid` = `UserKey`; `actor.user.type` según el `UserType` (Regular → User, Admin/DcAdmin → Admin, System → System, Application/ServicePrincipal → Other, Guest → User); `actor.app_uid` = app usada.
- `src_endpoint.ip` = `ClientIP`. La API envía la IP a veces con puerto (`203.0.113.5:51234`, `[2001:db8::1]:443`); el recolector agrega `ClientIPNormalized` con la IP limpia, y ese es el campo que usa el mapping.
- `api.request.data` = `Parameters` del cmdlet de Exchange (QUÉ se configuró en `New-InboxRule`, `Set-Mailbox`, `Add-MailboxPermission`…); `unmapped.m365_forward_to` = destino de reenvío (`ForwardTo`, `ForwardAsAttachmentTo`, `RedirectTo`, `ForwardingSmtpAddress`, `ForwardingAddress`), también como observable de correo — la señal clásica de cuenta comprometida (BEC).
- `user` (cuenta objetivo) solo existe en logon y en operación de cuenta/rol; en las demás clases no se escribe.
- `severity_id` = Low para logon fallido y para restablecimiento de contraseña, rol, eliminación y deshabilitación de cuenta; Informational para el resto.

**DLP (`dlp`)**

- `DlpRuleMatch` → **Detection Finding / Create**; `DlpRuleUndo` (la regla dejó de aplicar: la política cambió, override o falso positivo reportado) → **Close**; `DlpInfo` → Other.
- `finding_info.title` = nombre de la política; `finding_info.desc` y `analytic.name` = regla que coincidió; `severity_id` = la mayor severidad entre las reglas (`Low` → 2, `Medium` → 3, `High` → 4).
- `resources[0]` = el archivo (`FilePathUrl`, SharePoint/OneDrive) o el mensaje (`MessageID`, Exchange). `metadata.correlation_uid` = `IncidentId`.
- Los valores detectados nunca llegan aquí (consulta [Seguridad de la integración](#segurança-da-integração)).

## Límites de la API {#limites-da-api}

Fuentes: [referencia de la Management Activity API](https://learn.microsoft.com/office/office-365-management-api/office-365-management-activity-api-reference), [búsqueda de auditoría](https://learn.microsoft.com/purview/audit-search), [soluciones de auditoría](https://learn.microsoft.com/purview/audit-solutions-overview).

| Límite | Valor | Qué hace CentralOps |
|---|---|---|
| Ventana del listado | hasta 24 h por llamada | Divide el atraso en ventanas de 24 h y lee varias en el mismo ciclo |
| Disponibilidad del contenido en la API | **7 días** | Un cursor más antiguo que eso se lleva al límite, con aviso en el log de cuánto se perdió |
| Primer contenido de una suscripción nueva | hasta 12 h | Nada; solo hay que esperar |
| Latencia entre el evento y el blob | típica de 60 a 90 min en los servicios principales, sin garantía (SLA) | Nada que hacer de este lado; la Salud del Pipeline mide la posición de lectura, no esa latencia |
| Orden | los blobs y eventos no vienen en orden | Dedupe por `Id` |
| Throttling | ~2.000 solicitudes/min por tenant (base), proporcional al número de licencias; Audit Premium tiene cerca del doble | Toda llamada lleva `PublisherIdentifier` = tenant (cuota dedicada); `429`/`AF429` respetan el `Retry-After` |
| Regla de reinicio | `subscriptions/start` solo cada 15 min | CentralOps guarda que la suscripción existe y no llama a `start` en cada ciclo |

## Licencia y costo {#licença-e-custo}

- **La API no tiene cobro propio.** La documentación de Microsoft no cita precio; el costo es la licencia que da derecho a la auditoría.
- **Audit (Standard)**: incluido en Microsoft 365/Office 365 E3, E5, Business Basic/Standard/Premium, F1/F3 y equivalentes. Retención de **180 días** en Purview y acceso mediante la Management Activity API.
- **Audit (Premium)**: E5/A5/G5 o complemento de conformidad. Retención de **1 año** para Entra, Exchange, SharePoint y OneDrive (hasta 10 años con complemento), eventos de alto valor como `MailItemsAccessed` y `Send`, y cerca del **doble de ancho de banda** en la API.
- **Retención en Purview ≠ alcance de la API.** El registro permanece 180 días (o 1 año) en Purview, pero la API solo entrega contenido de los **últimos 7 días**. Un CentralOps detenido por más de una semana pierde el intervalo en la recolección continua.

:::note[Para lo que pasó de 7 días: la API de búsqueda de Graph]

Microsoft publicó en v1.0 la búsqueda de auditoría mediante Graph (`POST /security/auditLog/queries`, permiso `AuditLogsQuery.Read.All`). Alcanza toda la retención de Purview, pero es asíncrona (crea la búsqueda, espera, lee el resultado), tiene un límite diario de búsquedas por tenant y solo existe en la nube global. Sirve para recuperar un intervalo, no para la recolección continua; esta integración todavía no la usa.

:::

## Operación y salud {#operação-e-saúde}

- **Primera recolección.** Empieza por la última hora. Para traer hasta 7 días, usa el **backfill** de la integración; lee la ventana pedida y no toca la posición de la recolección continua.
- **Solapamiento.** Cada ventana reinicia 10 minutos antes del final de la anterior. Los blobs ya leídos en esa franja no se descargan de nuevo, y lo que escape de eso lo descarta el dedupe (`Id`). El indicador de atraso en **Salud del Pipeline** queda, por construcción, en torno a 10 minutos.
- **Tope por ciclo.** Hasta 300 solicitudes por ciclo (páginas del listado + blobs). Al llegar al tope, el ciclo guarda la ventana, la página y los blobs de ella ya leídos, y el siguiente continúa desde ahí; **Salud del Pipeline** marca el stream como en *backlog*.
- **Blob expirado.** Un blob que venció antes de ser leído (`AF20051`) se omite con aviso en el log; los demás continúan.

## Solución de problemas {#solução-de-problemas}

**Stream sin eventos en las primeras horas.** Una suscripción nueva tarda hasta 12 h en producir contenido. Verifica que la auditoría unificada esté activada.

**`dlp`: `stream desligado` en el log del worker.** Falta `ActivityFeed.ReadDlp` o el consentimiento del administrador para ella.

**Error de autenticación después de meses funcionando.** El secreto expiró (`AADSTS7000222`). Crea uno nuevo y actualiza el campo *Client Secret*.

**Log: `cursor ... além dos 7 dias da API — ... perdido`.** CentralOps estuvo detenido por más de 7 días; el contenido más antiguo ya no existe en la API. Para recuperarlo, usa la búsqueda de auditoría de Purview (portal o Graph).

**Muchos `AF429`.** El tenant está en el límite de solicitudes. Otra herramienta que use la misma API sin `PublisherIdentifier` comparte la cuota base; CentralOps ya usa la cuota dedicada.

## Limitaciones conocidas {#limitações-conhecidas}

- **Solo nube comercial.** GCC, GCC High y DoD usan otros hosts (`manage-gcc.office.com`, `manage.office365.us`, `manage.protection.apps.mil`) y todavía no se aceptan.
- **Solo Client Secret.** La documentación de Microsoft muestra el flujo de token v1 con certificado; CentralOps usa el client credentials v2 con secreto y scope `https://manage.office.com/.default`, el camino usado por los conectores de SIEM del mercado. El certificado todavía no es compatible.
- La latencia de Microsoft (el evento solo se convierte en blob decenas de minutos después) no aparece en el indicador de atraso de la Salud del Pipeline.
- Los intervalos con más de 7 días de antigüedad no son recuperables con esta integración (consulta [Licencia y costo](#licença-e-custo)).
- Los workloads de `Audit.General` sin regla específica salen como API Activity con verbo `Other`; el detalle queda en `raw`.
