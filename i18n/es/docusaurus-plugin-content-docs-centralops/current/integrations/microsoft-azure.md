---
sidebar_position: 5
title: Microsoft Azure
description: Recolecta Activity Log, sign-ins de Entra ID y resource logs de Key Vault, AKS, Azure SQL y Storage, leyendo desde un Log Analytics workspace o desde Event Hubs.
---

# Microsoft Azure

Conecta Azure a CentralOps para recolectar, con una sola integración y una sola credencial, tres flujos de seguridad:

- el **Activity Log** de todas las suscripciones que habilites (el plano de control: quién cambió qué, dónde);
- los **logs de Microsoft Entra ID**, incluidos los sign-ins **no interactivos**, de **service principal** y de **managed identity**;
- los **resource logs** de los recursos que guardan datos sensibles: Key Vault, AKS, Azure SQL, Storage y otros.

Azure entrega estos logs mediante *diagnostic settings*, y CentralOps lee de uno de dos destinos, a tu elección:

- un **Log Analytics workspace**: si tus diagnostic settings ya van a un workspace, los tres flujos salen de él, sin ninguna infraestructura nueva;
- un **Event Hub**: la cola que los SIEM suelen usar para sacar logs de Azure. En este modo el Activity Log se lee directamente de la API de Azure Monitor.

## Cuándo usarla {#quando-usar}

- **Vigilar privilegios en Azure.** Quién recibió `Owner` o `User Access Administrator`, quién creó o eliminó un recurso, quién ejecutó `listKeys` en una storage account, quién tocó un NSG, una política o un bloqueo de recurso.
- **Cerrar el punto ciego de Entra ID.** Graph v1.0 (integración [Microsoft Entra ID](./microsoft-entra-id.md)) solo entrega el sign-in **interactivo**. Token robado, *password spray* contra protocolo legado y abuso de service principal aparecen en los sign-ins **no interactivos** y de **service principal**, que solo salen por diagnostic setting.
- **Saber quién ejecutó un comando dentro de una VM mediante Azure.** Run Command (portal, `az vm run-command`), Custom Script Extension y `az aks command invoke` ejecutan código como `SYSTEM`/`root` sin RDP ni SSH. Consulta [Run Command: qué llega y qué no llega](#run-command-o-que-vem-e-o-que-não-vem).
- **Saber quién leyó el secreto.** Lectura y listado de secretos, claves y certificados en Key Vault, con quién leyó y desde dónde.
- **Ver los eventos administrativos de Kubernetes (AKS).** `kubectl exec` en producción, `ClusterRoleBinding` a `cluster-admin`, lectura de secrets.
- **Monitorear Azure SQL.** Logins fallidos en secuencia, `GRANT`, `CREATE USER`, DDL.

## Cómo funciona {#como-funciona}

El campo **Fuente** de la integración decide de dónde leen los streams:

```
Modo workspace (Fonte = Workspace ID do Log Analytics)

Assinaturas ─diagnostic setting─┐
Entra ID    ─diagnostic setting─┼─► Log Analytics workspace ──API de consulta (KQL)──► activity, entra, resource
Recursos    ─diagnostic setting─┘

Modo Event Hubs (Fonte = namespace do Event Hubs)

Assinaturas ──────── API do Azure Monitor (polling, papel de leitura) ─────────────► stream activity
Entra ID   ─diagnostic setting─► Event Hub centralops-entra    ──Kafka (OAuth)──► stream entra
Recursos   ─diagnostic setting─► Event Hub centralops-resource ──Kafka (OAuth)──► stream resource
```

| Stream | Fuente en modo workspace | Fuente en modo Event Hubs | Qué llega | Clase OCSF |
|---|---|---|---|---|
| `activity` | Tabla `AzureActivity` | API REST de Azure Monitor (`eventtypes/management/values`), en **toda suscripción que la app ve** | Activity Log: categorías Administrative, Security (alertas de Defender for Cloud), Policy, ServiceHealth, Recommendation, Autoscale, ResourceHealth | API Activity (6003) |
| `entra` | `SigninLogs`, `AADNonInteractiveUserSignInLogs`, `AADServicePrincipalSignInLogs`, `AADManagedIdentitySignInLogs`, `AuditLogs`, `AADProvisioningLogs`, `ADFSSignInLogs` y las tablas de riesgo de Identity Protection | Event Hub `centralops-entra` | Sign-ins (interactivos, no interactivos, de service principal y de managed identity), `AuditLogs` y las demás categorías de Entra | Sign-in → Authentication (3002); cambio de cuenta → Account Change (3001); resto de AuditLogs → API Activity (6003) |
| `resource` | `AzureDiagnostics`, `AZKVAuditLogs`, `AKSAudit`, `AKSAuditAdmin`, `StorageBlobLogs`, `StorageFileLogs`, `StorageQueueLogs`, `StorageTableLogs`, `SQLSecurityAuditEvents` | Event Hub `centralops-resource` | Resource logs: `AuditEvent` (Key Vault), `kube-audit`/`kube-audit-admin` (AKS), `SQLSecurityAuditEvents` (Azure SQL), `StorageRead`/`StorageWrite`/`StorageDelete` y cualquier otra categoría | Consulta [Qué se recolecta](#o-que-é-coletado) |

- **El mapeo es el mismo en las dos fuentes.** Cada fila del workspace se convierte a la forma del registro que el diagnostic setting publicaría en el Event Hub (o que devolvería la API del Activity Log). El mismo evento da el mismo OCSF, venga de donde venga.
- **Un stream sin fuente aparece con error, no como saludable.** Sin nada en el campo **Fuente**, `entra` y `resource` fallan con la instrucción de qué configurar. En modo workspace, un stream cuyas tablas no recibieron nada en los últimos 7 días también falla, indicando qué diagnostic setting falta. En cuanto los logs empiecen a llegar, vuelve a la normalidad solo.
- **En modo Event Hubs, un hub que no existe = stream desactivado.** Crea solo los hubs de los flujos que quieras.
- **En modo Event Hubs, el alcance de `activity` es el RBAC**: CentralOps lee las suscripciones en las que la app tiene el rol del [Paso 1](#passo-1-modo-event-hubs-criar-o-app-e-dar-o-papel-de-leitura), **en el alcance de la suscripción**. Asigna el rol en un *management group* para cubrir también las suscripciones creadas después.

### Qué fuente elegir {#qual-fonte-escolher}

| | Log Analytics workspace | Event Hubs |
|---|---|---|
| Úsalo cuando | Los diagnostic settings ya van a un workspace (el caso común de quien usa Microsoft Sentinel o Azure Monitor) | No quieres pagar ingesta en Log Analytics, o ya exportas a un SIEM por Event Hub |
| Infraestructura nueva | Ninguna | Namespace Standard y dos hubs |
| Rol de la app | **Log Analytics Reader** en el workspace | **Monitoring Reader** en la suscripción y **Azure Event Hubs Data Receiver** en el namespace |
| Retraso típico | El de ingesta de Log Analytics: de segundos a algunos minutos, a veces más | Segundos después de que Azure publica |
| Historial | Primera recolección: últimas 24 h. Backfill: lo que retiene el workspace | Primera recolección: lo que retiene el hub (hasta 7 días) |
| Costo en Azure | Ingesta y retención del workspace (que ya pagas). Consultar tablas del plan Analytics no se cobra | Namespace de Event Hubs |

:::info[Destinos de diagnostic setting]

Los diagnostic settings exportan a tres destinos: Log Analytics, Storage Account y Event Hub. CentralOps lee dos de ellos. Del workspace, lee mediante la API de consulta, autenticando con el token de la app. Del Event Hub, lee mediante el **endpoint Kafka** (puerto 9093), también con token de Entra ID y sin connection string. **Storage Account no se lee.** Si tu storage account de logs recibe diagnostic settings, apunta esos diagnostic settings también al workspace o al Event Hub.

:::

## Qué recolectar: análisis de seguridad {#o-que-coletar-análise-de-segurança}

Activar todo es caro y entierra la señal. La tabla siguiente ordena las fuentes por lo que revelan de un ataque real, con el volumen esperado. Empieza por las de prioridad **1**.

| Prioridad | Fuente | Stream | Qué detecta | Volumen |
|---|---|---|---|---|
| 1 | **Activity Log** | `activity` | Escalada de privilegios (`roleAssignments/write`), `listKeys`/`regenerateKey` de storage y Cosmos DB, ejecución de comandos en VM (Run Command, Custom Script Extension), creación de VM para minería, desactivación de diagnostic setting (el atacante borrando el rastro), eliminación de recursos, alertas de Defender for Cloud | Bajo |
| 1 | **Entra `SignInLogs` + `NonInteractiveUserSignInLogs`** | `entra` | *Password spray*, MFA *fatigue*, *token replay* (sesión robada usada desde otro país), protocolo legado | Alto: el no interactivo suele ser de 5 a 10 veces el interactivo |
| 1 | **Entra `AuditLogs`** | `entra` | Admin nuevo (`Add member to role`), credencial nueva en app o service principal (persistencia clásica), consentimiento de app, cambio de Conditional Access, reset de contraseña | Bajo |
| 1 | **Entra `ServicePrincipalSignInLogs` + `ManagedIdentitySignInLogs`** | `entra` | Secreto de app filtrado usado desde fuera; managed identity usada fuera del patrón | Medio |
| 1 | **Key Vault `AuditEvent`** | `resource` | Lectura masiva de secretos (`SecretGet`/`SecretList`), acceso denegado repetido, `SecretPurge`, `KeyDecrypt` por identidad nueva | Medio |
| 2 | **AKS `kube-audit-admin`** | `resource` | `kubectl exec`/`attach`, RBAC del clúster, `create`/`delete` de workloads. No incluye `get`/`list` | Medio |
| 2 | **Azure SQL `SQLSecurityAuditEvents`** | `resource` | Fuerza bruta en la base, `GRANT`, `CREATE USER`, DDL | Depende del grupo de acciones auditado |
| 2 | **Entra `RiskyUsers`, `UserRiskEvents`, `RiskyServicePrincipals`** | `entra` | Detecciones de Identity Protection (exige Entra ID P2) | Bajo |
| 3 | **AKS `kube-audit`** (completo) | `resource` | Todo lo de `kube-audit-admin` más lectura de secrets (`get secrets`) | **Muy alto**: actívalo solo en clústeres críticos |
| 3 | **Storage `StorageDelete`/`StorageWrite`** | `resource` | Exfiltración y destrucción de datos en cuentas sensibles (backup, datos de clientes) | Alto: actívalo por cuenta, no para todas |
| 3 | **Azure Firewall** (`AZFWNetworkRule`, `AZFWApplicationRule`) | `resource` | Salida a destinos inusuales, C2 | Alto |

No envíes:

- **El Activity Log de la suscripción a un hub** (modo Event Hubs). El stream `activity` ya lo lee por la API. Enviarlo también a un hub genera cada evento dos veces, en formatos distintos, y el dedupe no logra unir los dos. En modo workspace es lo contrario: el Activity Log **necesita** ir al workspace (Paso 4).
- **Métricas** (`AllMetrics`). Son números de rendimiento, no eventos de seguridad.

## Seguridad de la integración {#segurança-da-integração}

Esta integración le entrega a CentralOps el derecho de **leer** logs de seguridad de tu Azure. Fue diseñada para que ese derecho sea el menor posible y para que nada de lo que CentralOps guarda permita cambiar tu entorno.

**Solo lectura, y solo lo que es log.**

- En el workspace, el rol es **Log Analytics Reader**: consultar las tablas. La única llamada es el `POST` de consulta de la API de Log Analytics, que no cambia nada. **No** des *Log Analytics Contributor*: es un rol de escritura e incluye instalar extensiones en VM, que ejecutan código en ella.
- El rol del Activity Log, en modo Event Hubs, es de lectura (Monitoring Reader, o el rol personalizado mínimo del Paso 1, que solo lee eventos). Ningún camino de código del recolector hace `PUT`, `POST` ni `DELETE` en ARM.
- En el Event Hub, el rol es **Azure Event Hubs Data Receiver**: leer mensajes. No permite publicar, borrar ni cambiar el hub.
- **La storage account key no se usa.** CentralOps no lee Storage Account y no necesita su clave.

**Ninguna clave compartida.** CentralOps **no** recibe connection string de Event Hubs (`SharedAccessKey`). El mismo app registration se autentica en ARM y, por OAuth, en el endpoint Kafka de Event Hubs. Revocar el acceso es quitar un rol en RBAC o eliminar el secreto de la app, sin rotar claves de namespace usadas por otros sistemas.

**Lo que CentralOps guarda:** Tenant ID, Client ID y la fuente (Workspace ID o nombre del namespace) en texto; el **Client Secret cifrado** en la bóveda de credenciales de la integración (la misma usada por los demás vendors). El secreto nunca vuelve a la pantalla, ni siquiera en la prueba de conexión: cuando Entra rechaza la credencial, CentralOps muestra solo el código del error (ej.: `invalid_client (AADSTS7000215)`).

**Superficie de red cerrada.** El token de Entra vale como la identidad de la app. Por eso el recolector:

- solo acepta un namespace terminado en `.servicebus.windows.net` (un namespace mal escrito o malicioso no recibe el token);
- solo acepta como Workspace ID un GUID, que se convierte en la ruta de `https://api.loganalytics.io/v1/workspaces/<id>`; lo que viene del cursor solo entra en la consulta KQL en el formato exacto de fecha y de hash que devuelve la propia API;
- solo sigue el `nextLink` de paginación si apunta a `https://management.azure.com`;
- no sigue redirecciones en ninguna llamada;
- valida Tenant ID y Client ID antes de armarlos en la URL de login.

**Salida de red necesaria** desde los workers de CentralOps:

| Destino | Puerto | Para qué |
|---|---|---|
| `login.microsoftonline.com` | 443 | Token de Entra |
| `management.azure.com` | 443 | Activity Log, lista de suscripciones y verificación del rol (modo Event Hubs) |
| `api.loganalytics.io` | 443 | Consulta al workspace (modo workspace) |
| `<namespace>.servicebus.windows.net` | **9093** | Event Hubs mediante Kafka (modo Event Hubs) |

Si el namespace de Event Hubs tiene firewall (reglas de IP o *private endpoint*), habilita la IP de salida de CentralOps.

**Rotación del secreto.** El secreto de un app registration expira (el valor predeterminado de `az ad sp create-for-rbac` es 1 año). Antes de que expire, crea un secreto nuevo, actualiza el campo *Client Secret* de la integración y solo entonces borra el antiguo. Un secreto expirado aparece como error de autenticación en la integración y en **Salud del Pipeline**.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En Azure:**
  - crear el app registration exige *Application Administrator* (o *Cloud Application Administrator*) en Entra ID;
  - asignar un rol exige *Owner* o *User Access Administrator* en el alcance (suscripción o management group);
  - configurar el diagnostic setting de Entra ID exige *Security Administrator*;
  - configurar el diagnostic setting de un recurso exige *Monitoring Contributor* en el recurso.

## Requisitos previos {#pré-requisitos}

- Acceso de **administrador en CentralOps**.
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) con sesión iniciada (`az login`) con los permisos anteriores, o el Cloud Shell del portal.
- Una fuente para los logs:
  - **modo workspace:** un **Log Analytics workspace** que recibe (o va a recibir) los diagnostic settings;
  - **modo Event Hubs:** un **namespace de Event Hubs en el tier Standard o superior**. El tier Basic no tiene endpoint Kafka.
- Para exportar los sign-ins de Entra ID, a cualquier destino: licencia **Microsoft Entra ID P1 o P2** en el tenant. El portal rechaza la exportación de sign-ins sin ella. Sin la licencia, `AuditLogs` aún puede exportarse.

En los comandos siguientes, cambia `MG_ID` por el ID del management group (o usa una suscripción), `RG` por el resource group de Event Hubs, `NS` por el nombre del namespace y `WS_RG`/`WS_NOME` por el resource group y el nombre del workspace.

## Paso 1 (modo workspace): Crear la app y dar lectura en el workspace {#passo-1-modo-workspace-criar-o-app-e-dar-leitura-no-workspace}

```bash
az ad sp create-for-rbac --name centralops-coletor --skip-assignment

WS_RESOURCE_ID=$(az monitor log-analytics workspace show -g "$WS_RG" -n "$WS_NOME" --query id -o tsv)
az role assignment create --assignee APP_ID --role "Log Analytics Reader" --scope "$WS_RESOURCE_ID"

# O Workspace ID que vai no campo Fonte (um GUID, não o nome do workspace):
az monitor log-analytics workspace show -g "$WS_RG" -n "$WS_NOME" --query customerId -o tsv
```

La salida del primer comando trae el Tenant ID (`tenant`), el Client ID (`appId`) y el Client Secret (`password`). Guarda el `password`: no vuelve a aparecer. El Workspace ID también está en el portal, en la página **Overview** del workspace.

En modo workspace la app **no** necesita un rol en la suscripción: el Activity Log se lee de la tabla `AzureActivity`. Sigue con el [Paso 3](#passo-3-exportar-os-logs-do-entra-id) y el [Paso 4](#passo-4-exportar-o-activity-log-e-os-resource-logs) solo si esos logs aún no van al workspace.

## Paso 1 (modo Event Hubs): Crear la app y dar el rol de lectura {#passo-1-modo-event-hubs-criar-o-app-e-dar-o-papel-de-leitura}

```bash
MG_ID=meu-management-group

az ad sp create-for-rbac --name centralops-coletor \
  --role "Monitoring Reader" \
  --scopes "/providers/Microsoft.Management/managementGroups/$MG_ID"
```

La salida trae los tres valores de la integración:

| Salida | Campo en CentralOps |
|---|---|
| `tenant` | Tenant ID |
| `appId` | Client ID |
| `password` | Client Secret |

Guarda el `password` ahora: no vuelve a aparecer.

:::tip[Rol mínimo: solo leer eventos]

*Monitoring Reader* lee cualquier configuración (`*/read`), no solo logs. Para que la app vea **únicamente** el Activity Log, crea un rol personalizado y úsalo en su lugar:

```bash
cat > centralops-activity-reader.json <<EOF
{
  "Name": "CentralOps Activity Log Reader",
  "Description": "Le o Activity Log e lista as assinaturas. Nada mais.",
  "Actions": [
    "Microsoft.Insights/eventtypes/values/read",
    "Microsoft.Resources/subscriptions/read"
  ],
  "AssignableScopes": ["/providers/Microsoft.Management/managementGroups/$MG_ID"]
}
EOF
az role definition create --role-definition centralops-activity-reader.json
az role assignment create --assignee APP_ID \
  --role "CentralOps Activity Log Reader" \
  --scope "/providers/Microsoft.Management/managementGroups/$MG_ID"
```

:::

Sin management group, cambia el alcance por `/subscriptions/ID_DA_ASSINATURA` y repite para cada suscripción.

## Paso 2 (modo Event Hubs): Namespace y hubs de Event Hubs {#passo-2-modo-event-hubs-namespace-e-hubs-do-event-hubs}

Omite este paso en modo workspace, o si por ahora solo quieres el Activity Log.

```bash
RG=rg-seguranca
NS=ns-seguranca-centralops   # 6 a 50 caracteres; letras, números e hífen
LOCAL=brazilsouth

az eventhubs namespace create -g "$RG" -n "$NS" -l "$LOCAL" --sku Standard

for HUB in centralops-entra centralops-resource; do
  az eventhubs eventhub create -g "$RG" --namespace-name "$NS" -n "$HUB" \
    --partition-count 4 --cleanup-policy Delete --retention-time-in-hours 168
done

# O CentralOps só LÊ: papel Data Receiver no namespace.
NS_ID=$(az eventhubs namespace show -g "$RG" -n "$NS" --query id -o tsv)
az role assignment create --assignee APP_ID \
  --role "Azure Event Hubs Data Receiver" --scope "$NS_ID"
```

- **Retención:** 168 horas (7 días) es el máximo de Standard. Es el tiempo que CentralOps puede quedar detenido sin perder logs.
- **Particiones:** 4 atiende a la mayoría de los tenants. En Standard el número solo se define en la creación; para un tenant con mucho volumen de sign-ins no interactivos, usa de 8 a 16.
- **Usa un namespace dedicado** a CentralOps. Así el rol de la app no alcanza hubs de aplicaciones.

:::note[La clave del namespace se queda en Azure]

El diagnostic setting publica en el hub usando una regla de acceso compartido del namespace (`RootManageSharedAccessKey` o una regla con Manage, Send y Listen). Esa clave la usa **Azure Monitor, dentro de Azure**, y nunca se informa a CentralOps.

:::

## Paso 3: Exportar los logs de Entra ID {#passo-3-exportar-os-logs-do-entra-id}

1. En el [Microsoft Entra admin center](https://entra.microsoft.com), ve a **Identidad → Supervisión y estado → Configuración de diagnóstico** y haz clic en **Agregar configuración de diagnóstico**.
2. Marca las categorías. Recomendado para empezar: `AuditLogs`, `SignInLogs`, `NonInteractiveUserSignInLogs`, `ServicePrincipalSignInLogs`, `ManagedIdentitySignInLogs`. Con Entra ID P2, suma `RiskyUsers` y `UserRiskEvents`.
3. En **Detalles del destino**:
   - **modo workspace:** marca **Enviar al área de trabajo de Log Analytics** y elige el workspace de la integración;
   - **modo Event Hubs:** marca **Transmitir a un centro de eventos**, elige la suscripción, el namespace `NS`, el hub **`centralops-entra`** y la regla de acceso del namespace.
4. Guarda. Los primeros registros llegan en algunos minutos.

Si ya usas la integración [Microsoft Entra ID](./microsoft-entra-id.md) (Graph), pasa a ser redundante para sign-ins y auditoría: el stream `entra` entrega el mismo contenido y más. Desactiva una de las dos para no contar el mismo login dos veces.

## Paso 4: Exportar el Activity Log y los resource logs {#passo-4-exportar-o-activity-log-e-os-resource-logs}

**Modo workspace.** El Activity Log de la suscripción y los resource logs van al workspace. Para el Activity Log (repite por suscripción):

```bash
az monitor diagnostic-settings subscription create --name centralops \
  --subscription ID_DA_ASSINATURA --location brazilsouth \
  --workspace "$WS_RESOURCE_ID" \
  --logs '[{"category":"Administrative","enabled":true},{"category":"Security","enabled":true},{"category":"Policy","enabled":true},{"category":"Alert","enabled":true},{"category":"ServiceHealth","enabled":true},{"category":"ResourceHealth","enabled":true},{"category":"Recommendation","enabled":true},{"category":"Autoscale","enabled":true}]'
```

Para los resource logs, usa los mismos comandos del modo Event Hubs de abajo cambiando `--event-hub centralops-resource --event-hub-rule "$RULE_ID"` por `--workspace "$WS_RESOURCE_ID" --export-to-resource-specific true`. Las tablas por recurso (`AZKVAuditLogs`, `AKSAudit`, `StorageBlobLogs`) son las recomendadas; la tabla legada `AzureDiagnostics` también se lee. En Azure SQL, cambia los parámetros de Event Hub por `--log-analytics-target-state Enabled --log-analytics-workspace-resource-id "$WS_RESOURCE_ID"`.

**Modo Event Hubs.** Todos los resource logs van al hub **`centralops-resource`**. El Activity Log no va a ningún hub: el stream `activity` lo lee por la API. La regla de acceso es la del namespace:

```bash
RULE_ID=$(az eventhubs namespace authorization-rule show -g "$RG" --namespace-name "$NS" \
  -n RootManageSharedAccessKey --query id -o tsv)
```

**Key Vault** (todo vault con secretos de producción):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az keyvault show -n MEU_COFRE --query id -o tsv)" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"AuditEvent","enabled":true}]'
```

**AKS** (`kube-audit-admin` deja fuera `get`/`list`; cámbialo por `kube-audit` solo en clústeres críticos):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az aks show -g RG_DO_AKS -n MEU_AKS --query id -o tsv)" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"kube-audit-admin","enabled":true},{"category":"guard","enabled":true}]'
```

**Azure SQL** (auditoría a nivel de servidor, que vale para todas sus bases):

```bash
az sql server audit-policy update -g RG_DO_SQL -n MEU_SERVIDOR \
  --state Enabled --event-hub-target-state Enabled \
  --event-hub-authorization-rule-id "$RULE_ID" --event-hub centralops-resource
```

El grupo de acciones predeterminado de la auditoría de Azure SQL incluye login exitoso, login fallido y todos los *batches*. En una base con mucha actividad, *batch* es volumen alto: considera restringir los grupos de acción (`--actions`) a `FAILED_DATABASE_AUTHENTICATION_GROUP`, `SUCCESSFUL_DATABASE_AUTHENTICATION_GROUP`, `DATABASE_PERMISSION_CHANGE_GROUP`, `DATABASE_PRINCIPAL_CHANGE_GROUP` y `SCHEMA_OBJECT_CHANGE_GROUP`.

**Storage** (solo cuentas sensibles; el recurso es el servicio de blob, no la cuenta):

```bash
az monitor diagnostic-settings create --name centralops \
  --resource "$(az storage account show -n MINHA_CONTA --query id -o tsv)/blobServices/default" \
  --event-hub centralops-resource --event-hub-rule "$RULE_ID" \
  --logs '[{"category":"StorageWrite","enabled":true},{"category":"StorageDelete","enabled":true}]'
```

:::tip[A escala: Azure Policy]

Para no depender de que alguien recuerde activar el log en cada vault o clúster nuevo, usa las políticas integradas de Azure Policy del tipo *Deploy Diagnostic Settings for … to Event Hub* o *… to Log Analytics workspace* (hay versiones para Key Vault, AKS, SQL y otros), asignadas en el management group con efecto `DeployIfNotExists`.

:::

## Paso 5: Crear la integración en CentralOps {#passo-5-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Microsoft Azure**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Tenant ID | El `tenant` del Paso 1 (GUID del directorio). |
   | Client ID | El `appId` del Paso 1. |
   | Client Secret | El `password` del Paso 1. |
   | Fuente | **Modo workspace:** el **Workspace ID** (GUID) del Paso 1. No es el nombre del workspace ni el de una storage account. **Modo Event Hubs:** el `NS` del Paso 2 (acepta `ns`, `ns.servicebus.windows.net` o `sb://ns.servicebus.windows.net/`). |

3. Haz clic en **probar la conexión**. La prueba no lee ningún evento y muestra el estado de cada stream:
   - `activity: ok (630 linha(s) em 7 dias: AzureActivity)` (modo workspace): cuántas filas de cada stream recibió el workspace en la última semana.
   - `entra: sem dados no workspace em 7 dias. …` (modo workspace): el diagnostic setting de ese flujo aún no apunta al workspace. El mensaje dice cuál crear.
   - `sem leitura no workspace` / `workspace … não encontrado`: falta el rol *Log Analytics Reader*, o el campo Fuente no tiene el Workspace ID correcto.
   - `activity: ok (N assinatura(s))` (modo Event Hubs): la app ve N suscripciones y lee el Activity Log en su alcance.
   - `activity: o app enxerga N assinatura(s), mas só tem papel em recursos dentro delas` (modo Event Hubs): el rol se dio en un recurso (por ejemplo, en el workspace), no en la suscripción. El listado muestra la suscripción, pero la API del Activity Log solo devolvería los eventos de esos recursos. Asigna el rol del Paso 1 en la suscripción, o usa el modo workspace.
   - `activity: nenhuma assinatura visível`: falta el rol del Paso 1 (o aún se está propagando, lo que toma algunos minutos).
   - `entra/resource: sem fonte`: el campo Fuente está vacío.
   - `entra: ok` / `resource: ok` (modo Event Hubs): el hub existe y la app logra conectarse.
   - `não existe (stream desligado)`: el hub no fue creado. Normal si no quieres ese flujo.
   - `Event Hubs (...): inacessível`: tier Basic, puerto 9093 bloqueado en la salida, firewall del namespace o falta el rol *Data Receiver*.
   - `O Entra recusou a credencial: …`: Tenant ID, Client ID o secreto incorrectos, o secreto expirado. El código `AADSTS` indica cuál (ej.: `AADSTS7000215` = secreto inválido; `AADSTS700016` = app no encontrada en el tenant).

   La prueba reprueba si ningún stream está utilizable.

4. Guarda. `activity` corre cada 5 minutos; `entra` y `resource`, cada 2 minutos.

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8, con el registro original de Azure preservado en `raw`. `cloud.provider` = `Azure`.

En modo workspace, `raw` es la fila convertida a la forma del registro del Event Hub (o de la API del Activity Log), con el nombre de la tabla de origen en `logAnalyticsTable`. La conversión corrige lo que el workspace altera: el `OperationNameValue` viene en MAYÚSCULAS en `AzureActivity` y vuelve a la caja original (las reglas que comparan `api.operation` siguen valiendo); `Start`/`Success`/`Accept` vuelven a `Started`/`Succeeded`/`Accepted`; el `TenantId` de las tablas, que es el ID del **workspace**, se cambia por el tenant de Entra.

**Activity Log (`activity`)**

- `activity_id` por el sufijo de `operationName`: `/write` → Update, `/delete` → Delete, `/read` → Read, `/action` (ej.: `listKeys`, `regenerateKey`) → Other. *Write* en ARM crea **o** reemplaza el recurso; OCSF no tiene "upsert", así que sale como Update.
- `status_id`: `Succeeded` → Success; `Failed`/`Canceled` → Failure; `Started`/`Accepted` → Other. Una operación genera dos eventos (inicio y fin) con `eventDataId` diferentes.
- `severity_id` por el `level`: Informational → 1, Warning → 2, Error → 3, Critical → 4.
- `actor.user.name` = `caller` (UPN o appId del service principal); `actor.user.email_addr` = UPN; `actor.app_uid` = appId del cliente usado (portal, CLI, Terraform...); `src_endpoint.ip` = IP de quien llamó.
- `api.operation` = `operationName` (ej.: `Microsoft.Authorization/roleAssignments/write`); `resources[0].uid` = ID del recurso; `cloud.account.uid` = suscripción; `cloud.org.uid` = tenant.
- El rol asignado y el principal que lo recibió quedan en `properties.requestbody` en `raw`.

**Entra ID (`entra`)**

- Sign-ins (interactivo, no interactivo, service principal, managed identity, AD FS) → **Authentication / Logon**. `status_id` = Failure cuando `resultType` ≠ `0`, con `status_code` = código AADSTS (ej.: `50126` contraseña incorrecta, `50074` MFA exigido). `user` = quien inició sesión (el service principal, en el caso de SP). `is_mfa` = el login exigió MFA. `severity_id` = riesgo de Identity Protection en el momento del login (`low` → 2, `medium` → 3, `high` → 4). `src_endpoint.location` = ciudad y país; `service.name` = app accedida; `device.os.name` = sistema del dispositivo.
- `AuditLogs` de cuenta → **Account Change**, con `user` = **cuenta modificada** y `actor` = **quien modificó**: reset de contraseña (Password Reset), cambio de contraseña, habilitar/deshabilitar, crear/eliminar usuario, entrar a un rol (Attach Policy), salir de un rol (Detach Policy).
- Demás `AuditLogs` (aplicación, service principal, grupo, Conditional Access) → **API Activity**, por el `operationType` (Add → Create, Update → Update, Delete → Delete, demás → Other). `api.operation` = `activityDisplayName` (ej.: `Add service principal credentials`).

**Resource logs (`resource`)**

- **Key Vault** (`AuditEvent`) → API Activity por el verbo de la operación: `SecretGet`/`SecretList`/`VaultGet` → Read; `SecretSet`/`KeyUpdate` → Update; `KeyCreate`/`KeyImport` → Create; `SecretDelete`/`SecretPurge` → Delete; `KeyDecrypt`/`KeySign`/`KeyWrapKey` → Other. `status_id` = Failure cuando el HTTP es 4xx/5xx (ej.: 403 de acceso denegado). `actor` = UPN o appId del token.
- **AKS** (`kube-audit*`) → API Activity por el `verb` de Kubernetes. El campo `log` viene de Azure como texto JSON; CentralOps lo decodifica para que el mapping vea `verb`, `user`, `objectRef`. `api.operation` = verbo + recurso + subrecurso (ej.: `create pods exec`); `http_request.url.url_string` = `requestURI`; `actor` = usuario de Kubernetes.
- **Azure SQL** (`SQLSecurityAuditEvents`) → `DATABASE AUTHENTICATION SUCCEEDED/FAILED` se convierte en **Authentication** (con `user` = principal de la base); las demás acciones se convierten en **Datastore Activity / Query**, con `database.name` y `query_info.query_string` = comando ejecutado.
- **Storage** (`Storage*`) → API Activity por el verbo de la operación (`GetBlob` → Read, `PutBlob` → Update, `DeleteBlob` → Delete). La IP de quien llamó viene como `ip:puerto` y queda solo en `raw`.
- **Cualquier otra categoría** (firewall, NSG, App Service, Front Door...) → **Base Event** (clase 0), el *fallback* oficial de OCSF, con `src_endpoint`/`dst_endpoint` cuando el registro lo trae (Azure Firewall). Clasificar tráfico de red como API Activity sería incorrecto; el contenido completo queda en `raw` para las reglas de detección.

## Run Command: qué llega y qué no llega {#run-command-o-que-vem-e-o-que-não-vem}

Run Command es la forma más corta de que un atacante con un rol en Azure (o con el secreto de un service principal) ejecute código dentro de una VM: el script corre como `SYSTEM` en Windows y `root` en Linux, sin RDP, sin SSH y sin la contraseña de la máquina. Por eso necesita dos mitades de evidencia, que vienen de lugares diferentes.

**Lo que entrega esta integración (stream `activity`).** Toda ejecución pasa por ARM y queda en el Activity Log:

| Operación (`api.operation`) | Qué es | Clase / actividad |
|---|---|---|
| `Microsoft.Compute/virtualMachines/runCommand/action` | Run Command clásico: portal (**Ejecutar comando**), `az vm run-command invoke`, `Invoke-AzVMRunCommand` | API Activity / Other (99) |
| `Microsoft.Compute/virtualMachineScaleSets/virtualMachines/runCommand/action` | Lo mismo, en una instancia de VM Scale Set | API Activity / Other (99) |
| `Microsoft.Compute/virtualMachines/runCommands/write` | Run Command **gestionado** (`az vm run-command create`): el comando se convierte en un recurso de la VM | API Activity / Update (3) |
| `Microsoft.HybridCompute/machines/runCommands/write` | Run Command en un servidor **Azure Arc** (fuera de Azure) | API Activity / Update (3) |
| `Microsoft.Compute/virtualMachines/extensions/write` | Custom Script Extension (o cualquier extensión) instalada o modificada | API Activity / Update (3) |
| `Microsoft.ContainerService/managedClusters/runCommand/action` | `az aks command invoke`: comando en el clúster AKS sin acceso de red a él | API Activity / Other (99) |

De cada una: **quién** lo ejecutó (`actor.user`, `actor.app_uid` = portal, CLI, automatización), **desde dónde** (`src_endpoint.ip`), **en qué máquina** (`resources[0].uid`), **cuándo** (`time`) y **si funcionó** (`status_id`; el Activity Log registra el inicio y el fin de la operación). Con Defender for Cloud (plan *Servers* o *Resource Manager*) activado, sus alertas sobre uso sospechoso de Run Command llegan al mismo stream, en la categoría `Security`.

**Lo que esta integración NO entrega.**

- **El texto del script en el Run Command clásico.** Microsoft no documenta que el Activity Log guarde el contenido del script de un `runCommand/action`, y no cuentes con eso.
- **El texto del script en el Run Command gestionado.** A veces el cuerpo de la solicitud (con `properties.source.script`) aparece en `properties.requestbody`, en `raw`. No está garantizado: Azure trunca u omite el cuerpo en parte de las operaciones. Úsalo si está, pero no dependas de él.
- **La salida del comando.** El resultado vuelve solo a quien llamó (o va a un blob, en el gestionado). Nunca pasa por el Activity Log.

**Dónde encontrar el script: dentro de la máquina.** El agente de Azure descarga el script al disco antes de ejecutarlo. El contenido y lo que hizo están en el host, y llegan a CentralOps por otras integraciones:

| Fuente en el host | Qué da | Cómo traerlo |
|---|---|---|
| **Windows:** carpetas del plugin en `C:\Packages\Plugins\Microsoft.CPlat.Core.RunCommandWindows\<versão>\` (subcarpetas `Downloads`, con los `script*.ps1`, y `Status`) y logs en `C:\WindowsAzure\Logs\Plugins\` | Copia del script ejecutado y estado de la ejecución | Monitoreo de integridad de archivos (FIM) del [agente Wazuh](./wazuh.md) en esas carpetas |
| **Windows:** PowerShell *Script Block Logging* (evento **4104** en `Microsoft-Windows-PowerShell/Operational`) | **El texto del script**, tal como PowerShell lo ejecutó, incluso ofuscado en capas | Actívalo por GPO (*Turn on PowerShell Script Block Logging*) y recolecta el canal con el agente Wazuh o con el [Windows Event Log](./windows-event-log.md) |
| **Linux:** `/var/lib/waagent/` (carpeta `run-command/download/` del Run Command clásico; `Microsoft.CPlat.Core.RunCommandHandlerLinux-<versão>/` del gestionado) y logs en `/var/log/azure/` | Copia del script y log del *handler* | FIM y recolección de logs del agente Wazuh |
| **Linux:** `auditd` con regla de `execve` | Cada comando que el script disparó, con argumentos | Recolección del `audit.log` por el agente Wazuh |
| **Microsoft Defender for Endpoint** | Árbol de procesos (el agente de Azure como padre de `powershell.exe`/`bash`) y el contenido mediante AMSI | Integración [Microsoft Defender](./microsoft-defender.md) |

El nombre de las carpetas cambia con la versión del agente de Azure y con el tipo de Run Command: compruébalo en una VM de prueba antes de fijar la ruta en el FIM.

**Uniendo las dos mitades.** El Activity Log responde *quién lo disparó, desde dónde y en qué VM*; el host responde *qué se ejecutó*. Correlaciona por el nombre de la VM (`resources[0].uid` termina con el nombre de la máquina) y por la ventana de tiempo: el script aparece en el host segundos después del `runCommand/action`.

## Detecciones sugeridas {#detecções-sugeridas}

Puntos de partida para reglas sobre estos eventos:

| Señal | Dónde | Filtro |
|---|---|---|
| Rol privilegiado concedido | `activity` | `api.operation` = `Microsoft.Authorization/roleAssignments/write` y `status_id` = 1; el rol está en `properties.requestbody` |
| Clave de storage leída | `activity` | `api.operation` termina en `/listKeys/action` (Storage, Cosmos DB, Event Hubs) |
| Run Command en VM | `activity` | `api.operation` termina en `/runCommand/action` o en `/runCommands/write` (VM, VMSS, Arc). Alerta en todo caso cuyo `actor` no esté en la lista de automatizaciones conocidas; en VM de producción, alerta siempre |
| Run Command por identidad nueva | `activity` | el mismo filtro, con un `actor.user.name` que nunca ejecutó Run Command en esa suscripción, o `src_endpoint.ip` fuera de la red corporativa |
| Run Command en varias VMs | `activity` | el mismo `actor` en 3 o más `resources[0].uid` diferentes en pocos minutos (movimiento lateral, despliegue de ransomware) |
| Custom Script Extension instalada | `activity` | `api.operation` = `Microsoft.Compute/virtualMachines/extensions/write`; el tipo de la extensión está en `properties.requestbody` cuando Azure lo registra |
| Comando en AKS sin acceso de red | `activity` | `api.operation` = `Microsoft.ContainerService/managedClusters/runCommand/action` |
| Run Command seguido de acción en el host | `activity` + host | `runCommand/action` en una VM y, dentro de 10 min, cuenta local creada, servicio instalado o evento 4104 con descarga (`Invoke-WebRequest`, `curl`) en la misma máquina |
| Log de diagnóstico desactivado | `activity` | `api.operation` = `Microsoft.Insights/diagnosticSettings/delete` (compara sin distinguir mayúsculas: Azure varía) |
| *Password spray* | `entra` | muchos `status_code` = `50126` desde un `src_endpoint.ip` hacia usuarios diferentes |
| Token reutilizado desde otro país | `entra` | sign-in **no interactivo** exitoso desde un país diferente al del interactivo reciente del mismo `user` |
| Credencial nueva en service principal | `entra` | `api.operation` = `Add service principal credentials` o `Update application – Certificates and secrets management` |
| Admin nuevo | `entra` | `class_uid` = 3001, `activity_id` = 7 (Attach Policy) |
| Lectura masiva de secretos | `resource` | muchos `SecretGet` del mismo `actor` en pocos minutos |
| `kubectl exec` en producción | `resource` | `api.operation` = `create pods exec` |
| Fuerza bruta en la base | `resource` | `class_uid` = 3002 y `status_id` = 2 repetidos para el mismo `user` |

## Operación y salud {#operação-e-saúde}

- **Retraso del Activity Log.** Azure publica cada evento algunos minutos después de que ocurre. Por eso la ventana de lectura de `activity` recomienza **20 minutos antes** del fin de la anterior; lo que vuelve repetido se omite (memoria de la ventana) o se descarta por el dedupe (`eventDataId`). El indicador de retraso en **Salud del Pipeline** queda, por construcción, en torno a los 20 minutos. Si el log del worker muestra `evento publicado ... depois do eventTimestamp`, ese tenant se retrasa más que el solapamiento y los eventos con ese retraso pueden no leerse.
- **Tope por ciclo.** `activity` lee hasta 50 páginas por ciclo (sumando las suscripciones) y `entra`/`resource` hasta 5.000 mensajes o 5 minutos. En el tope, el ciclo guarda la posición exacta y el siguiente continúa desde ahí; **Salud del Pipeline** marca el stream como en *backlog*.
- **Entrega at-least-once.** La posición de Event Hubs (offset de cada partición) se escribe en CentralOps **después** de que el lote se entrega a los destinos. Si el ciclo falla, la lectura recomienza desde el mismo offset y el dedupe absorbe la repetición. CentralOps no usa *consumer group* de Kafka ni escribe offsets en Azure.
- **Primera recolección.** En modo workspace, los tres streams empiezan por lo que entró al workspace en las últimas 24 horas. En modo Event Hubs, `activity` empieza por la última hora y `entra`/`resource` leen todo lo que el hub aún retiene (hasta 7 días en Standard). Para traer más, usa el **backfill** de la integración: en modo workspace funciona en los tres streams, dentro de la retención del workspace; en modo Event Hubs, solo en `activity` (hasta 90 días).
- **Modo workspace: el cursor es la ingesta.** Cada stream lee por el `ingestion_time()` de las filas, no por `TimeGenerated`: un evento que Azure entrega con horas de retraso igual se lee, porque entró al workspace después del último ciclo. Las filas ingeridas en el mismo instante (un lote completo tiene el mismo `ingestion_time()`) se desempatan con un hash de la fila, de modo que ninguna se omite ni se repite entre páginas. El ciclo lee hasta 5 minutos antes de ahora y hasta 10 páginas de 5.000 filas; en el tope, el siguiente ciclo continúa desde la última fila leída. El indicador de retraso en **Salud del Pipeline** muestra el instante de ingesta de la última fila.

## Solución de problemas {#solução-de-problemas}

**`activity` trae pocos eventos, sin ningún error.** Casi siempre es el rol en el alcance equivocado, en modo Event Hubs. Con el rol dado en un **recurso** (por ejemplo, *Log Analytics Reader* en el workspace), la suscripción aparece en el listado, pero la API del Activity Log devuelve solo los eventos de los recursos que la app puede leer. En un caso real, eran 2 eventos en lugar de unos 90 por día. La prueba de conexión lo acusa (`só tem papel em recursos dentro delas`). Asigna el rol del Paso 1 en la suscripción o en el management group, o, si el Activity Log ya va a un workspace, usa el modo workspace.

**`entra`/`resource` con error `nenhuma fonte configurada`.** El campo **Fuente** está vacío. Informa el Workspace ID o el namespace de Event Hubs. Antes de esta versión, el stream salía como saludable con cero eventos.

**`o workspace … não recebeu nada em … nos últimos 7 dias`.** El workspace no tiene los logs de ese stream: falta el diagnostic setting (Paso 3 para Entra, Paso 4 para recursos y Activity Log). Para comprobarlo en el workspace: `union isfuzzy=true SigninLogs, AuditLogs | summarize count() by Type`. El error desaparece solo en el primer ciclo después de que los logs empiecen a llegar.

**`sem leitura no workspace` (HTTP 403).** La app no tiene *Log Analytics Reader* en el workspace, o el rol aún se está propagando (hasta 10 minutos).

**`workspace … não encontrado` o `Event Hubs (...): inacessível` con el nombre del workspace.** El campo **Fuente** recibió el **nombre** del workspace (o de una storage account) en lugar del **Workspace ID**. El nombre de un workspace también es un nombre válido de namespace, así que CentralOps intenta conectarse a un Event Hub que no existe. Usa el GUID de la página **Overview** del workspace.

**`Log Analytics recusou a consulta (SEM…)`.** La API no aceptó la consulta. El código entre paréntesis es el de KQL. Abre un ticket con él.

**`activity: nenhuma assinatura visível`.** El rol del Paso 1 no está en el alcance de las suscripciones, o aún se está propagando (hasta 10 minutos). Verifica: `az role assignment list --assignee APP_ID --all -o table`.

**Una suscripción desaparece de la recolección.** El log del worker registra `HTTP 403 ao ler /subscriptions/... — assinatura pulada`: el rol fue removido de esa suscripción. Las demás siguen recolectándose.

**La prueba pasa, pero `entra`/`resource` no traen nada.**

- Verifica que el diagnostic setting apunte al hub correcto (`centralops-entra` o `centralops-resource`, exactamente).
- En el portal, abre el hub → **Métricas** → *Incoming Messages*. Si está en cero, el problema es la exportación, no CentralOps.
- Exportar sign-ins exige Entra ID P1/P2 (Paso 3).

**`Event Hubs (...): inacessível (KafkaConnectionError)` o `TimeoutError`.** El puerto 9093 está bloqueado en la salida de la red de CentralOps, o el namespace tiene firewall sin la IP de CentralOps, o el tier es Basic.

**Error de autenticación después de meses funcionando.** El Client Secret expiró (`AADSTS7000222`). Crea uno nuevo en el app registration y actualiza el campo *Client Secret*.

**Log del worker: `perdeu N mensagem(ns) por retenção`.** CentralOps estuvo detenido por más tiempo que la retención del hub (7 días en Standard) y los mensajes más antiguos ya habían sido borrados por Azure. No hay forma de recuperarlos del hub; para el Activity Log, ejecuta un backfill de la ventana.

**El backfill no trae nada en `entra`/`resource` (modo Event Hubs).** Una cola no tiene ventana de tiempo, por lo que el backfill por período no se aplica a esos dos streams y se ignora. El backfill de `activity` funciona con normalidad. En modo workspace el backfill vale para los tres.

## Limitaciones conocidas {#limitações-conhecidas}

- **Solo nube pública de Azure.** Azure Government y Azure China usan otros hosts de login, ARM y Event Hubs y no se aceptan.
- **Solo Client Secret.** La autenticación de la app por certificado o por *workload identity federation* aún no es compatible.
- Los nombres de los hubs son fijos (`centralops-entra` y `centralops-resource`).
- Una fuente por integración: o workspace, o Event Hubs. Para leer de dos workspaces, crea dos integraciones.
- Solo se validaron tablas en el plan **Analytics** de Log Analytics. Las tablas en los planes *Basic* o *Auxiliary* tienen consultas cobradas y KQL restringido, y no se probaron.
- **Storage Account no se lee** como destino de diagnostic setting.
- El texto y la salida de un Run Command no vienen por el Activity Log: solo el hecho de que se ejecutó. El contenido está en el host (consulta [Run Command: qué llega y qué no llega](#run-command-o-que-vem-e-o-que-não-vem)).
- Un evento del Activity Log publicado más de 20 minutos después de ocurrir puede no leerse (consulta [Operación y salud](#operação-e-saúde)).
- Los resource logs de categorías no listadas arriba salen como Base Event; el detalle queda en `raw`.
- La integración no lee NSG flow logs, que Azure escribe en Storage Account. Por el workspace, solo si usas *Traffic Analytics* (tablas que esta integración aún no lee).
