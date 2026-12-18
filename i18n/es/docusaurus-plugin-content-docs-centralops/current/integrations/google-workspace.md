---
sidebar_position: 9
title: Google Workspace
description: Recolecta los logs de auditoría de Google Workspace (login, 2SV, Admin console, OAuth, SAML) mediante la Reports API y las alertas del Alert Center, usando una service account.
---

# Google Workspace

Conecta Google Workspace a CentralOps para recolectar los **logs de auditoría** de la Reports API (login, verificación en dos pasos, cambios en la Admin console, consentimiento OAuth, SSO SAML, grupos, dispositivos móviles y reglas de DLP) y las **alertas del Alert Center** (contraseña filtrada, login sospechoso, phishing reportado, dispositivo comprometido).

## Cuándo usar {#quando-usar}

- Detectar ataques a cuentas: fuerza bruta, login sospechoso, desafío de login fallido, alerta de ataque gubernamental.
- Detectar persistencia y escalada: rol de admin concedido, 2SV desactivada, usuario creado o reactivado, contraseña cambiada por el admin.
- Detectar **phishing de consentimiento OAuth**: un usuario que autoriza una app de terceros con alcance de correo o Drive (log `token`).
- Llevar al SIEM las alertas que el propio Google ya genera, con el enlace a la herramienta de investigación.

## Cómo funciona {#como-funciona}

La integración tiene dos streams, leídos por polling cada 5 minutos:

| Stream | API | Qué trae |
|---|---|---|
| `activity` | [Admin SDK Reports API](https://developers.google.com/workspace/admin/reports/reference/rest/v1/activities/list) (`activities.list`) | Un registro por evento de auditoría, de cada aplicación configurada. |
| `alerts` | [Alert Center API](https://developers.google.com/workspace/admin/alertcenter/reference/rest/v1beta1/alerts/list) (`alerts.list`) | Un registro por alerta nueva (ventana por `createTime`). |

Ambas APIs exigen actuar en nombre de un usuario del dominio. Por eso la credencial es una **service account con delegación en todo el dominio**: firma un token en nombre del admin que indiques, con dos alcances de solo lectura.

### Aplicaciones leídas {#aplicações-lidas}

Por defecto el stream `activity` lee las aplicaciones de seguridad con bajo volumen:

`login`, `saml`, `admin`, `user_accounts`, `token`, `groups`, `mobile`, `rules`

Para leer otras, completa el campo **Aplicaciones** con la lista completa (separada por comas). Las más solicitadas:

- `drive`: volumen alto. La mayoría de los eventos de Drive solo se registra para archivos de usuarios en ediciones Enterprise o Frontline ([Drive log events](https://knowledge.workspace.google.com/admin/reports/drive-log-events)).
- `gmail`: volumen alto.
- `chrome`, `context_aware_access`, `access_transparency`: dependen de la edición o la licencia.

Una aplicación que la edición no ofrece, o que el admin no puede leer, se omite sin tumbar las demás. El log del worker registra `HTTP 403 em <aplicação> — aplicação pulada`.

### Retraso de publicación {#atraso-de-publicação}

Google no publica todos los logs a la misma velocidad. Cada aplicación tiene su propio cursor, y la ventana siguiente reinicia antes del fin de la anterior para aún encontrar el evento publicado con retraso. La repetición la descarta CentralOps.

| Aplicación | Retraso oficial | Superposición usada |
|---|---|---|
| `login`, `saml`, `admin`, `rules`, `mobile`, `drive`, `gmail`, `chrome` | casi tiempo real (minutos) | 20 min |
| `user_accounts` | decenas de minutos | 1 h |
| `groups`, `calendar` | decenas de minutos a algunas horas | 3 h |
| `token` (OAuth), `cloud_search` | hasta algunas horas | 4 h |

Fuente: [Data retention and lag times](https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times). El propio Google avisa que ocasionalmente ocurren retrasos mayores; un evento publicado después de la superposición no se lee.

## Requisitos previos {#pré-requisitos}

- Un proyecto de Google Cloud (puede ser un proyecto solo para esto).
- Un **super admin** de Workspace para autorizar la delegación en la Admin console.
- Un usuario del dominio, activo, para que CentralOps lo suplante (consulta el Paso 3).

## Paso 1: Activar las APIs en el proyecto {#passo-1-ligar-as-apis-no-projeto}

En la [consola de Google Cloud](https://console.cloud.google.com/), en el proyecto elegido, activa:

- **Admin SDK API**
- **Google Workspace Alert Center API**

O mediante la línea de comandos:

```bash
gcloud services enable admin.googleapis.com alertcenter.googleapis.com --project=PROJETO
```

## Paso 2: Crear la service account y la clave {#passo-2-criar-a-service-account-e-a-chave}

1. En **IAM y administración -> Cuentas de servicio**, crea una service account (ej.: `centralops-workspace`). No necesita ningún rol en el proyecto.
2. En la pestaña **Claves**, crea una clave de tipo **JSON** y guarda el archivo.
3. Anota el **ID único** (Client ID numérico) de la service account, en la pestaña **Detalles**.

:::note[Las organizaciones nuevas bloquean claves de service account]

La política `iam.disableServiceAccountKeyCreation` viene activa en organizaciones creadas a partir de 2024. Pide al administrador una excepción para este proyecto. Workload Identity Federation no sirve aquí: la delegación en todo el dominio exige que la service account firme el token en nombre del admin, y solo la clave hace eso.

:::

## Paso 3: Autorizar la delegación en todo el dominio {#passo-3-autorizar-a-delegação-em-todo-o-domínio}

1. En la [Admin console](https://admin.google.com/), como super admin, ve a **Seguridad -> Controles de acceso y datos -> Controles de API -> Delegación en todo el dominio**.
2. Haz clic en **Añadir nuevo** e indica:
   - **ID de cliente:** el Client ID numérico del Paso 2.
   - **Alcances OAuth** (separados por comas):

     ```text
     https://www.googleapis.com/auth/admin.reports.audit.readonly,https://www.googleapis.com/auth/apps.alerts
     ```

3. Autoriza. La propagación suele tardar minutos, pero Google documenta que puede tardar hasta 24 horas ([guía de delegación](https://developers.google.com/workspace/admin/reports/v1/guides/delegation)).

### Qué usuario suplantar {#qual-usuário-impersonar}

El token vale solo para lo que ese usuario ve. Usa un usuario dedicado con un rol de admin personalizado que tenga los privilegios **Informes** y **Centro de alertas (visualización)**, o un super admin. La referencia de la API no documenta el rol mínimo; si la prueba de conexión muestra `sem permissão` en un stream, falta el privilegio correspondiente.

## Paso 4: Crear la integración en CentralOps {#passo-4-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Google Workspace**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Clave de la service account (JSON) | El contenido completo del archivo del Paso 2. |
   | Correo del admin a suplantar | El usuario del Paso 3 (ej.: `auditoria@empresa.com`). |
   | Customer ID | Opcional. Vacío usa el cliente del admin. En entornos con reventa, cópialo de **Cuenta -> Configuración de la cuenta** (ej.: `C01abc23d`). |
   | Aplicaciones | Opcional. Vacío usa la lista predeterminada de arriba. |

3. Haz clic en **probar la conexión**. La prueba emite el token y hace una lectura de un registro en cada API:
   - `activity (login): ok` y `alerts: ok`: todo en orden.
   - `sem permissão`: el usuario suplantado no tiene el privilegio de ese stream, o el alcance no fue autorizado en la delegación.
   - *Delegación en todo el dominio no autorizada*: el Client ID o los alcances del Paso 3 no coinciden, o la autorización aún no se propagó.
   - *Google rechazó la suplantación*: el correo no es de un usuario activo del dominio, o la clave fue revocada.

   La prueba falla si ningún stream es utilizable. El mensaje de error de Google no se reenvía a la pantalla.

4. Guarda. En la primera ejecución, cada stream lee la última hora.

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8, con el registro original preservado en `raw`. En el stream `activity`, una actividad de Google puede agrupar varios eventos (ej.: `login_success` y `login_verification` en el mismo instante); CentralOps emite **un registro por evento**, con la actividad (`id`, `actor`, `ipAddress`), el evento en `event` y los parámetros aplanados en `event.params` (ej.: `event.params.login_type`).

| Evento de Google | Clase OCSF | Detalle |
|---|---|---|
| `login_success`, `login_failure` (login y SAML) | Authentication (3002), Logon | `status_id` Success/Failure; `status_detail` = `login_failure_type`. |
| `login_challenge`, `login_verification` | Authentication, Logon | El resultado viene de `login_challenge_status`. |
| `suspicious_login*`, `gov_attack_warning` | Authentication, Logon | Severidad High. |
| `login_success` con `is_suspicious=true` | Authentication, Logon | Sigue siendo Success, pero con severidad High e `is_alert=true`: Google dejó entrar y marcó el login. |
| `logout` | Authentication, Logoff | |
| `CREATE_USER`, `DELETE_USER`, `SUSPEND_USER`, `UNSUSPEND_USER`, `account_disabled_*` | Account Change (3001) | Create, Delete, Disable, Enable. |
| `ASSIGN_ROLE`, `GRANT_ADMIN_PRIVILEGE` / `UNASSIGN_ROLE`, `REVOKE_ADMIN_PRIVILEGE` | Account Change | Attach Policy / Detach Policy. |
| `2sv_enroll`, `2sv_disable`, `titanium_*`, `passkey_*` | Account Change | MFA Factor Enable / Disable. |
| `password_edit` / `CHANGE_PASSWORD` (admin) | Account Change | Password Change / Password Reset. |
| Demás (Drive, token, grupos, configuraciones) | API Activity (6003) | Verbo según el nombre del evento: Create, Read, Update, Delete u Other. |
| Alerta del Alert Center | Detection Finding (2004) | `finding_info.title` = tipo de alerta; severidad de `metadata.severity`. |

Campos principales: `actor.user.email_addr` = quién lo hizo; `user.email_addr` = cuenta afectada (`USER_EMAIL` de los eventos de admin, `affected_email_address` de los de login); `src_endpoint.ip` = IP de origen; `actor.app_name`/`actor.app_uid` = app que recibió el consentimiento OAuth; `resources` = documento de Drive; `is_mfa` = `is_second_factor` o un método de desafío además de contraseña/reCAPTCHA (lista completa en `unmapped.login_challenge_method`); `unmapped.oauth_scopes` = alcances concedidos a la app OAuth (lo que separa el consentimiento legítimo del phishing de consentimiento, ej.: `https://mail.google.com/`).

## Límites y costos {#limites-e-custos}

- **Retención:** 6 meses de logs de auditoría en la Reports API. El backfill por período funciona dentro de ese límite.
- **Cuota de la Reports API:** 2.400 consultas por minuto por usuario por proyecto. CentralOps usa solo la ventana de tiempo, sin filtro: las consultas con filtro (`eventName`, `filters`, `actorIpAddress`…) tienen cuota propia de 250 por minuto ([límites](https://developers.google.com/workspace/admin/reports/v1/limits)). Una cuota agotada regresa como HTTP 503 y el ciclo se rehace después.
- **Cuota del Alert Center:** 1.000 consultas por segundo por proyecto y 150 por usuario ([límites](https://developers.google.com/workspace/admin/alertcenter/limits)).
- **Precio:** las páginas de la Reports API y del Alert Center no mencionan cobro. Lo que varía con la edición es el contenido: eventos de Drive (Enterprise/Frontline), logs de dispositivos (dependen de la suscripción) y la exportación a BigQuery, que solo existe en ediciones Enterprise, Education Standard/Plus, Frontline y Enterprise Essentials Plus ([BigQuery](https://knowledge.workspace.google.com/admin/reports/about-reporting-logs-and-bigquery)). El Alert Center está disponible para todos los clientes de Workspace, según la [guía de la API](https://developers.google.com/workspace/admin/alertcenter/guides).

## Relación con la integración Google Cloud (Pub/Sub) {#relação-com-a-integração-google-cloud-pubsub}

La integración [Google Cloud (Pub/Sub)](./google-cloud.md) también puede traer el login de Workspace (`login.googleapis.com`), cuando la organización comparte los logs de Workspace con Google Cloud y existe un sink de organización. Si ambas están activadas, el mismo login llega dos veces, por caminos distintos. Elige una: esta integración cubre además Admin console, OAuth, SAML y el Alert Center sin necesidad de sink.

## Solución de problemas {#solução-de-problemas}

**La prueba pasa, pero una aplicación nunca trae nada.** Busca en el log del worker `aplicação pulada`. Un HTTP 403 en una sola aplicación suele ser una edición sin ese log; su cursor queda detenido y no entra en el cálculo de retraso.

**Los eventos de `token` llegan horas después.** Es el retraso de publicación de Google para ese log, no de la recolección.

**Error de autenticación después de semanas funcionando.** La clave fue revocada, el usuario suplantado fue suspendido o perdió el rol, o la delegación fue eliminada. Actualiza el campo que cambió; la clave se puede rotar desde el formulario.

## Limitaciones conocidas {#limitações-conhecidas}

- Las alertas se leen una vez, en la creación. Un cambio posterior de estado en el Alert Center no genera un nuevo evento.
- Un evento que Google publica después de la superposición de la aplicación (tabla de arriba) no se lee. Google también avisa que, raramente, los eventos pueden no registrarse.
- Solo la nube pública de Google. La credencial por Workload Identity Federation no está soportada (consulta el Paso 2).
