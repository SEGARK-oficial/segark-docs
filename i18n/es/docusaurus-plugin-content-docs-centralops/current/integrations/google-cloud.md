---
sidebar_position: 5
title: Google Cloud (Pub/Sub)
description: Recolecta Cloud Audit Logs (IAM, login), el audit de GKE y la auditoría de Cloud SQL MySQL en CentralOps mediante Pub/Sub, con sinks, subscriptions y Workload Identity.
---

# Google Cloud (Pub/Sub)

Conecta Google Cloud a CentralOps para recolectar, con una sola integración, tres flujos de seguridad: los **Cloud Audit Logs** (IAM, cambios de configuración, login de Workspace), el **audit de Kubernetes de GKE** y la **auditoría de la base Cloud SQL for MySQL**. Cloud Logging exporta los logs a tópicos de Pub/Sub, y CentralOps lee desde allí.

## Cuándo usarla {#quando-usar}

- **Monitorear Cloud SQL (MySQL).** Login fallido en la base, `GRANT`, `CREATE USER`, `DROP TABLE` y cambios en la instancia (red autorizada `0.0.0.0/0`, auditoría desactivada).
- **Vigilar IAM.** Quién obtuvo `roles/owner`, quién creó una clave de service account, quién se hizo pasar por una service account (`GenerateAccessToken`).
- **Ver los eventos administrativos de Kubernetes (GKE).** `kubectl exec` en producción, `ClusterRoleBinding` a `cluster-admin`, lectura de secrets.
- **Unir el login de Google Workspace / Cloud Identity** a los demás logs de identidad del SOC.

## Cómo funciona {#como-funciona}

```
Cloud Logging ──sink (filtro)──► tópico Pub/Sub ──► subscription ──pull──► CentralOps
```

Cada flujo tiene su tópico y su subscription. El nombre de la subscription define el stream:

| Subscription | Stream en CentralOps | Qué llega | Clase OCSF |
|---|---|---|---|
| `centralops-audit` | `audit` | Cloud Audit Logs de todos los servicios, excepto GKE y base de datos | API Activity (6003); login de Workspace → Authentication (3002) |
| `centralops-gke-audit` | `gke_audit` | Audit de Kubernetes de GKE (`k8s.io`) | API Activity (6003) |
| `centralops-cloudsql-mysql` | `cloudsql_mysql` | Auditoría dentro de MySQL (`MysqlAuditEntry`) | Conexión → Authentication (3002); demás → Datastore Activity (6005) |

Crea solo las subscriptions que quieras: **subscription que no existe = stream desactivado**. El prefijo `centralops` se puede cambiar en el campo *Prefijo de las subscriptions*.

La entrega es *at-least-once*. CentralOps solo confirma el mensaje (ack) **después** de entregar el evento y guardar la posición de la recolección. Si el ciclo falla, el mensaje vuelve a la cola y se reentrega, y el dedupe absorbe la repetición.

:::info[Por qué Pub/Sub y no la API de Logging]

La `entries.list` de Cloud Logging acepta 60 solicitudes por minuto por proyecto, sin posibilidad de aumento, y no tiene confirmación de lectura. Sirve para investigar, no para recolectar. Sink → Pub/Sub es el patrón usado por Splunk, Elastic, Sentinel y otros.

:::

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **En Google Cloud:** crear los sinks de la organización exige `roles/logging.configWriter` en la organización. Crear tópicos y subscriptions exige `roles/pubsub.editor` en el proyecto elegido.

## Requisitos previos {#pré-requisitos}

- Un **proyecto GCP para los tópicos y subscriptions**. Puede ser un proyecto central de logging, distinto de los proyectos monitoreados.
- Acceso de **administrador en CentralOps**.
- Para el login de Workspace: el [uso compartido de datos de Workspace con Google Cloud](https://docs.cloud.google.com/logging/docs/audit/gsuite-audit-logging) activado, y un sink **de la organización**.

En los comandos siguientes, cambia `PROJETO` por el proyecto de los tópicos y `ORG_ID` por el ID de la organización.

## Paso 1: Activar los logs que no vienen activados {#passo-1-ligar-os-logs-que-não-vêm-ligados}

**Admin Activity** ya viene activado y no tiene costo. Cubre `SetIamPolicy`, `CreateServiceAccountKey`, cambios de instancia de Cloud SQL y `create`/`update`/`delete`/`exec` en Kubernetes. El resto es **Data Access**, que viene desactivado y se cobra por volumen:

| Qué quieres ver | Dónde activar Data Access |
|---|---|
| Impersonation de service account (`GenerateAccessToken`, `SignJwt`) | **Identity and Access Management (IAM) API** (`iam.googleapis.com`): `ADMIN_READ` y `DATA_READ`. La API de credenciales no es configurable por sí sola. |
| Auditoría dentro de MySQL y `cloudsql.users.*` | **Cloud SQL Admin API** (`cloudsql.googleapis.com`): `DATA_READ` y `DATA_WRITE` |
| Lectura de secret y otros `get`/`list` en Kubernetes | **Kubernetes Engine API**: `ADMIN_READ` y `DATA_READ`. Alto volumen: actívalo solo si lo vas a usar. |

Actívalo desde la consola en **IAM y administración → Registros de auditoría**, marcando los tipos anteriores en cada servicio.

### Auditoría de MySQL en Cloud SQL {#auditoria-do-mysql-no-cloud-sql}

1. Activa el plugin de auditoría:

   ```bash
   gcloud sql instances patch INSTANCIA --database-flags=cloudsql_mysql_audit=ON
   ```

   :::warning[Este comando reemplaza TODAS las flags y reinicia la instancia]

   `--database-flags` sobrescribe la lista completa: incluye en el mismo comando las flags que la instancia ya tiene (`gcloud sql instances describe INSTANCIA --format='value(settings.databaseFlags)'`), de lo contrario vuelven al valor predeterminado. El cambio reinicia el servidor; programa una ventana.

   :::

2. Crea las reglas de auditoría conectado como un usuario con `EXECUTE` en los procedimientos de auditoría. Empieza estrecho: logins fallidos, cambios de permisos y de esquema.

   ```sql
   -- conexões com falha (login errado, usuário inexistente)
   CALL mysql.cloudsql_create_audit_rule('*','*','*','connect','U',1,@outval,@outmsg);
   -- GRANT/REVOKE e DDL (CREATE/ALTER/DROP, inclusive de usuários), com e sem sucesso
   CALL mysql.cloudsql_create_audit_rule('*','*','*','dcl,ddl','B',1,@outval,@outmsg);
   SELECT @outval, @outmsg;  -- 0 = regra criada

   -- conferir as regras ativas
   CALL mysql.cloudsql_list_audit_rule('*',@outval,@outmsg);
   SELECT @outval, @outmsg;
   ```

   :::warning[Auditar todo puede llenar el disco de la instancia]

   El log de auditoría se escribe en el disco local antes de ir a Cloud Logging. Una regla `'*','*','*','*','B'` en una base con mucha actividad genera un volumen alto. Prefiere reglas por operación y por usuario privilegiado, y vigila el uso de disco después de activarla.

   :::

## Paso 2: Crear tópicos, subscriptions y sinks {#passo-2-criar-tópicos-subscriptions-e-sinks}

Ejecútalo en Cloud Shell. El bloque crea los tres flujos; elimina lo que no vayas a usar.

```bash
PROJETO=meu-projeto-de-logs
ORG_ID=123456789012
gcloud services enable pubsub.googleapis.com logging.googleapis.com --project="$PROJETO"

for S in audit gke-audit cloudsql-mysql; do
  gcloud pubsub topics create "centralops-$S" --project="$PROJETO"
  gcloud pubsub subscriptions create "centralops-$S" --topic="centralops-$S" \
    --ack-deadline=600 --message-retention-duration=7d --project="$PROJETO"
done

# Sinks da ORGANIZAÇÃO (cobrem todos os projetos, inclusive os futuros).
gcloud logging sinks create centralops-audit \
  "pubsub.googleapis.com/projects/$PROJETO/topics/centralops-audit" \
  --organization="$ORG_ID" --include-children \
  --log-filter='logName:"cloudaudit.googleapis.com" AND NOT protoPayload.serviceName="k8s.io" AND NOT protoPayload.request.@type="type.googleapis.com/google.cloud.sql.audit.v1.MysqlAuditEntry"'

gcloud logging sinks create centralops-gke-audit \
  "pubsub.googleapis.com/projects/$PROJETO/topics/centralops-gke-audit" \
  --organization="$ORG_ID" --include-children \
  --log-filter='logName:"cloudaudit.googleapis.com" AND protoPayload.serviceName="k8s.io"'

gcloud logging sinks create centralops-cloudsql-mysql \
  "pubsub.googleapis.com/projects/$PROJETO/topics/centralops-cloudsql-mysql" \
  --organization="$ORG_ID" --include-children \
  --log-filter='resource.type="cloudsql_database" AND protoPayload.request.@type="type.googleapis.com/google.cloud.sql.audit.v1.MysqlAuditEntry"'

# Cada sink publica com uma identidade própria: ela precisa poder publicar no tópico.
for S in audit gke-audit cloudsql-mysql; do
  WRITER=$(gcloud logging sinks describe "centralops-$S" --organization="$ORG_ID" --format='value(writerIdentity)')
  gcloud pubsub topics add-iam-policy-binding "centralops-$S" \
    --member="$WRITER" --role=roles/pubsub.publisher --project="$PROJETO"
done
```

Los filtros mantienen los tres flujos separados: un evento no llega a dos tópicos.

Sin acceso a la organización, crea los sinks por proyecto: cambia `--organization="$ORG_ID" --include-children` por `--project=PROJETO_MONITORADO`, un sink por proyecto. El login de Workspace solo existe a nivel de organización.

## Paso 3: Credencial para que CentralOps lea las subscriptions {#passo-3-credencial-para-o-centralops-ler-as-subscriptions}

El permiso mínimo es **Pub/Sub Subscriber** (`roles/pubsub.subscriber`) **en cada subscription**, y no en todo el proyecto.

### Opción A: clave de service account {#opção-a-chave-de-service-account}

```bash
gcloud iam service-accounts create centralops-coletor --project="$PROJETO"
SA="centralops-coletor@$PROJETO.iam.gserviceaccount.com"
for S in audit gke-audit cloudsql-mysql; do
  gcloud pubsub subscriptions add-iam-policy-binding "centralops-$S" \
    --member="serviceAccount:$SA" --role=roles/pubsub.subscriber --project="$PROJETO"
done
gcloud iam service-accounts keys create centralops-coletor.json --iam-account="$SA"
```

:::note[Las organizaciones nuevas bloquean las claves de service account]

Las organizaciones creadas a partir de mayo de 2024 vienen con la política `iam.managed.disableServiceAccountKeyCreation`. Si el último comando falla por eso, usa la opción B o pide una excepción de la política para el proyecto de logs.

:::

### Opción B: Workload Identity Federation (sin clave) {#opção-b-workload-identity-federation-sem-chave}

Úsala cuando CentralOps corre en AWS o en Azure con una identidad de máquina. Crea el pool y el provider de WIF para esa nube, dale a la identidad federada el rol `roles/iam.workloadIdentityUser` en la service account anterior y genera el archivo de configuración:

```bash
gcloud iam workload-identity-pools create-cred-config \
  projects/NUMERO_DO_PROJETO/locations/global/workloadIdentityPools/POOL/providers/PROVIDER \
  --service-account="$SA" --aws --output-file=centralops-wif.json   # ou --azure
```

El archivo generado (`type: external_account`) no contiene secretos. CentralOps acepta solo configuraciones que hablan con los endpoints de token de Google y con el endpoint de metadata de la nube. Las configuraciones con `credential_source` de **archivo** o de **ejecutable** se rechazan, porque harían que el servidor de CentralOps leyera un archivo o ejecutara un comando local.

## Paso 4: Crear la integración en CentralOps {#passo-4-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y agrega una integración **Google Cloud (Pub/Sub)**.
2. Completa:

   | Campo | Qué informar |
   |---|---|
   | Project ID | El `PROJETO` donde están las subscriptions. |
   | Prefijo de las subscriptions | Déjalo vacío para usar `centralops`. |
   | Credencial (JSON) | El contenido completo del archivo de la opción A o B. |

3. Haz clic en **probar la conexión**. La prueba muestra el estado de cada stream sin consumir mensajes:
   - `ok`: la credencial puede consumir la subscription.
   - `no existe (stream desactivado)`: la subscription no fue creada. Normal si no quieres ese flujo.
   - `sin permiso` o `sin pubsub.subscriptions.consume`: falta el rol del Paso 3 en esa subscription.

   La prueba reprueba si ninguna subscription está utilizable.

4. Guarda. La recolección corre cada 2 minutos por stream.

## Qué se recolecta {#o-que-é-coletado}

Cada evento llega normalizado en OCSF 1.8, con el `LogEntry` original preservado en `raw`.

- **Audit:** `api.operation` = `methodName` (ej.: `SetIamPolicy`); `activity_id` según el verbo del método (Create, Read, Update, Delete); `status_id` = falla cuando el `status.code` de Google es distinto de 0 (incluido Policy Denied); `actor.user` = principal; `actor.session.credential_uid` = clave de service account usada; `src_endpoint.ip` = `callerIp` (vacío cuando Google informa `private`). El diff de IAM (`serviceData.policyDelta`) queda en `raw` para las reglas de detección.
- **GKE:** igual que el audit, con `resources` = `core/v1/namespaces/<ns>/<recurso>/<nombre>`. El nombre del clúster queda en `raw` (`resource.labels.cluster_name`).
- **Cloud SQL MySQL:** `connect`/`disconnect` se convierten en Logon/Logoff con `status_id` 2 cuando `status = unsuccessful` y `status_code` = código de MySQL (ej.: `1045`). Los demás comandos se convierten en Datastore Activity con `database`, `table` y `query_info.query_string`.

## Solución de problemas {#solução-de-problemas}

**La prueba pasa, pero no llega nada.**

- Revisa si el sink tiene permiso de publicar: `gcloud pubsub topics get-iam-policy centralops-audit --project=PROJETO` debe listar la `writerIdentity` del sink con `roles/pubsub.publisher`.
- Data Access desactivado: el stream `cloudsql_mysql` y la lectura de secret en GKE dependen del Paso 1.
- Verifica si hay mensajes detenidos: `gcloud pubsub subscriptions pull centralops-audit --limit=1 --project=PROJETO` (sin `--auto-ack`, el mensaje permanece en la cola).

**Un stream aparece en Recolectores con 0 eventos, siempre.** Su subscription no existe, lo que es normal cuando el flujo no se usa. El log del worker registra `subscription ... no existe — stream desactivado`.

**Error de autenticación después de semanas funcionando.** La clave de service account fue revocada o la política de la organización pasó a bloquear claves. Genera una nueva (opción A) o migra a la opción B, y actualiza el campo *Credencial (JSON)*.

**El backfill no trae nada.** Una cola no tiene ventana de tiempo, por lo que el backfill por período no se aplica a esta integración y se ignora. Para reprocesar, usa [seek](https://docs.cloud.google.com/pubsub/docs/replay-overview) en la subscription; esto exige retención de mensajes confirmados.

## Limitaciones conocidas {#limitações-conhecidas}

- El orden de entrega no está garantizado (Pub/Sub). Cada evento lleva su propio `time`.
- Si CentralOps queda detenido por más tiempo que la retención de la subscription (7 días en el comando anterior), **pierde** los mensajes más antiguos. El retraso aparece en **Salud del Pipeline**.
- El valor de `cmd` para conexiones (`connect`/`disconnect`) sigue el vocabulario de operaciones del plugin. Compruébalo con un log real al activar la regla `connect`.
