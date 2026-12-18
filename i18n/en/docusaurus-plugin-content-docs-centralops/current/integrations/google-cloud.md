---
sidebar_position: 5
title: Google Cloud (Pub/Sub)
description: Collect Cloud Audit Logs (IAM, login), GKE audit, and Cloud SQL MySQL auditing in CentralOps via Pub/Sub, with sinks, subscriptions, and Workload Identity.
---

# Google Cloud (Pub/Sub)

Connect Google Cloud to CentralOps to collect, with a single integration, three security flows: the **Cloud Audit Logs** (IAM, configuration changes, Workspace login), the **GKE Kubernetes audit**, and the **Cloud SQL for MySQL database audit**. Cloud Logging exports the logs to Pub/Sub topics, and CentralOps reads from there.

## When to use it {#quando-usar}

- **Monitor Cloud SQL (MySQL).** Failed database login, `GRANT`, `CREATE USER`, `DROP TABLE`, and instance changes (authorized network `0.0.0.0/0`, auditing turned off).
- **Watch IAM.** Who gained `roles/owner`, who created a service account key, who impersonated a service account (`GenerateAccessToken`).
- **See Kubernetes (GKE) administrative events.** `kubectl exec` in production, `ClusterRoleBinding` to `cluster-admin`, secret reads.
- **Bring Google Workspace / Cloud Identity login together** with the SOC's other identity logs.

## How it works {#como-funciona}

```
Cloud Logging ──sink (filtro)──► tópico Pub/Sub ──► subscription ──pull──► CentralOps
```

Each flow has its own topic and subscription. The subscription name defines the stream:

| Subscription | Stream in CentralOps | What arrives | OCSF class |
|---|---|---|---|
| `centralops-audit` | `audit` | Cloud Audit Logs from all services, except GKE and database | API Activity (6003); Workspace login → Authentication (3002) |
| `centralops-gke-audit` | `gke_audit` | GKE Kubernetes audit (`k8s.io`) | API Activity (6003) |
| `centralops-cloudsql-mysql` | `cloudsql_mysql` | Auditing inside MySQL (`MysqlAuditEntry`) | Connection → Authentication (3002); others → Datastore Activity (6005) |

Create only the subscriptions you want: **a subscription that does not exist = stream turned off**. The `centralops` prefix can be changed in the *Subscription prefix* field.

Delivery is *at-least-once*. CentralOps only acknowledges the message (ack) **after** delivering the event and saving the collection position. If the cycle fails, the message goes back to the queue and is redelivered, and dedupe absorbs the repetition.

:::info[Why Pub/Sub and not the Logging API]

Cloud Logging's `entries.list` accepts 60 requests per minute per project, with no possibility of an increase, and has no read acknowledgment. It is good for investigating, not for collecting. Sink → Pub/Sub is the standard used by Splunk, Elastic, Sentinel, and others.

:::

## Who can do what {#quem-pode-fazer-o-quê}

- **Platform administrator:** creates and edits the integration (**Collect -> Integrations** menu).
- **In Google Cloud:** creating the organization's sinks requires `roles/logging.configWriter` on the organization. Creating topics and subscriptions requires `roles/pubsub.editor` on the chosen project.

## Prerequisites {#pré-requisitos}

- A **GCP project for the topics and subscriptions**. It can be a central logging project, different from the monitored projects.
- **Administrator** access in CentralOps.
- For Workspace login: [Workspace data sharing with Google Cloud](https://docs.cloud.google.com/logging/docs/audit/gsuite-audit-logging) enabled, and an **organization** sink.

In the commands below, replace `PROJETO` with the topics project and `ORG_ID` with the organization ID.

## Step 1: Turn on the logs that are not on by default {#passo-1-ligar-os-logs-que-não-vêm-ligados}

**Admin Activity** is already on and has no cost. It covers `SetIamPolicy`, `CreateServiceAccountKey`, Cloud SQL instance changes, and `create`/`update`/`delete`/`exec` in Kubernetes. The rest is **Data Access**, which is off by default and billed by volume:

| What you want to see | Where to turn on Data Access |
|---|---|
| Service account impersonation (`GenerateAccessToken`, `SignJwt`) | **Identity and Access Management (IAM) API** (`iam.googleapis.com`): `ADMIN_READ` and `DATA_READ`. The credentials API cannot be configured on its own. |
| Auditing inside MySQL and `cloudsql.users.*` | **Cloud SQL Admin API** (`cloudsql.googleapis.com`): `DATA_READ` and `DATA_WRITE` |
| Secret reads and other `get`/`list` in Kubernetes | **Kubernetes Engine API**: `ADMIN_READ` and `DATA_READ`. High volume: turn it on only if you will use it. |

Turn them on in the console under **IAM & Admin → Audit Logs**, selecting the types above for each service.

### MySQL auditing in Cloud SQL {#auditoria-do-mysql-no-cloud-sql}

1. Turn on the audit plugin:

   ```bash
   gcloud sql instances patch INSTANCIA --database-flags=cloudsql_mysql_audit=ON
   ```

   :::warning[This command replaces ALL flags and restarts the instance]

   `--database-flags` overwrites the entire list: include in the same command the flags the instance already has (`gcloud sql instances describe INSTANCIA --format='value(settings.databaseFlags)'`), otherwise they revert to the default. The change restarts the server; schedule a window.

   :::

2. Create the audit rules while connected as a user with `EXECUTE` on the audit procedures. Start narrow: failed logins, permission changes, and schema changes.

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

   :::warning[Auditing everything can fill the instance's disk]

   The audit log is written to local disk before going to Cloud Logging. A `'*','*','*','*','B'` rule on a busy database generates high volume. Prefer rules by operation and by privileged user, and monitor disk usage after turning it on.

   :::

## Step 2: Create topics, subscriptions, and sinks {#passo-2-criar-tópicos-subscriptions-e-sinks}

Run it in Cloud Shell. The block creates all three flows; delete what you will not use.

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

The filters keep the three flows separate: an event does not land on two topics.

Without access to the organization, create the sinks per project: replace `--organization="$ORG_ID" --include-children` with `--project=PROJETO_MONITORADO`, one sink per project. Workspace login only exists at the organization level.

## Step 3: Credential for CentralOps to read the subscriptions {#passo-3-credencial-para-o-centralops-ler-as-subscriptions}

The minimum permission is **Pub/Sub Subscriber** (`roles/pubsub.subscriber`) **on each subscription**, and not on the whole project.

### Option A: service account key {#opção-a-chave-de-service-account}

```bash
gcloud iam service-accounts create centralops-coletor --project="$PROJETO"
SA="centralops-coletor@$PROJETO.iam.gserviceaccount.com"
for S in audit gke-audit cloudsql-mysql; do
  gcloud pubsub subscriptions add-iam-policy-binding "centralops-$S" \
    --member="serviceAccount:$SA" --role=roles/pubsub.subscriber --project="$PROJETO"
done
gcloud iam service-accounts keys create centralops-coletor.json --iam-account="$SA"
```

:::note[New organizations block service account keys]

Organizations created from May 2024 onward come with the `iam.managed.disableServiceAccountKeyCreation` policy. If the last command fails because of this, use option B or ask for a policy exception for the logging project.

:::

### Option B: Workload Identity Federation (keyless) {#opção-b-workload-identity-federation-sem-chave}

Use it when CentralOps runs on AWS or Azure with a machine identity. Create the WIF pool and provider for that cloud, give the federated identity the `roles/iam.workloadIdentityUser` role on the service account above, and generate the configuration file:

```bash
gcloud iam workload-identity-pools create-cred-config \
  projects/NUMERO_DO_PROJETO/locations/global/workloadIdentityPools/POOL/providers/PROVIDER \
  --service-account="$SA" --aws --output-file=centralops-wif.json   # ou --azure
```

The generated file (`type: external_account`) contains no secret. CentralOps accepts only configurations that talk to Google's token endpoints and the cloud's metadata endpoint. Configurations with a **file** or **executable** `credential_source` are rejected, because they would make the CentralOps server read a file or run a local command.

## Step 4: Create the integration in CentralOps {#passo-4-criar-a-integração-no-centralops}

1. In the side menu, go to **Collect -> Integrations** and add a **Google Cloud (Pub/Sub)** integration.
2. Fill in:

   | Field | What to enter |
   |---|---|
   | Project ID | The `PROJETO` where the subscriptions live. |
   | Subscription prefix | Leave empty to use `centralops`. |
   | Credential (JSON) | The entire contents of the file from option A or B. |

3. Click **test the connection**. The test shows the state of each stream without consuming messages:
   - `ok`: the credential can consume the subscription.
   - `does not exist (stream turned off)`: the subscription was not created. Normal if you do not want that flow.
   - `no permission` or `no pubsub.subscriptions.consume`: the Step 3 role is missing on that subscription.

   The test fails if no subscription is usable.

4. Save. Collection runs every 2 minutes per stream.

## What is collected {#o-que-é-coletado}

Each event arrives normalized to OCSF 1.8, with the original `LogEntry` preserved in `raw`.

- **Audit:** `api.operation` = `methodName` (e.g., `SetIamPolicy`); `activity_id` by the method verb (Create, Read, Update, Delete); `status_id` = failure when Google's `status.code` is different from 0 (including Policy Denied); `actor.user` = principal; `actor.session.credential_uid` = service account key used; `src_endpoint.ip` = `callerIp` (empty when Google reports `private`). The IAM diff (`serviceData.policyDelta`) stays in `raw` for the detection rules.
- **GKE:** same as audit, with `resources` = `core/v1/namespaces/<ns>/<recurso>/<nome>`. The cluster name stays in `raw` (`resource.labels.cluster_name`).
- **Cloud SQL MySQL:** `connect`/`disconnect` become Logon/Logoff with `status_id` 2 when `status = unsuccessful` and `status_code` = the MySQL code (e.g., `1045`). Other commands become Datastore Activity with `database`, `table`, and `query_info.query_string`.

## Troubleshooting {#solução-de-problemas}

**The test passes, but nothing arrives.**

- Check that the sink has permission to publish: `gcloud pubsub topics get-iam-policy centralops-audit --project=PROJETO` should list the sink's `writerIdentity` with `roles/pubsub.publisher`.
- Data Access off: the `cloudsql_mysql` stream and secret reads in GKE depend on Step 1.
- Check whether there are stuck messages: `gcloud pubsub subscriptions pull centralops-audit --limit=1 --project=PROJETO` (without `--auto-ack`, the message stays in the queue).

**A stream shows up in Collectors with 0 events, always.** Its subscription does not exist, which is normal when the flow is not used. The worker log records `subscription ... não existe — stream desligado`.

**Authentication error after weeks of working.** The service account key was revoked or the organization policy started blocking keys. Generate a new one (option A) or migrate to option B, and update the *Credential (JSON)* field.

**Backfill brings nothing.** A queue has no time window, so period-based backfill does not apply to this integration and is ignored. To reprocess, use [seek](https://docs.cloud.google.com/pubsub/docs/replay-overview) on the subscription; this requires retention of acknowledged messages.

## Known limitations {#limitações-conhecidas}

- Delivery order is not guaranteed (Pub/Sub). Each event carries its own `time`.
- If CentralOps stays down for longer than the subscription retention (7 days in the command above), it **loses** the oldest messages. The lag shows up in **Pipeline Health**.
- The `cmd` value for connections (`connect`/`disconnect`) follows the plugin's operation vocabulary. Check against a real log when you turn on the `connect` rule.
