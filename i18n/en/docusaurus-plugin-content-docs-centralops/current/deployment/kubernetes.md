---
sidebar_position: 2
title: Deploy with Kubernetes (Helm)
description: "Run CentralOps in multi-node production with the Helm chart: API, workers, HPA, PDB and NetworkPolicies, managed Kafka broker, PgBouncer and sizing."
---

# Deploy with Kubernetes (Helm)

For **production at scale** (multiple nodes, high availability, autoscaling), CentralOps
ships a **Helm chart** that provisions the API, the frontend, the collection workers
(Celery), and the scheduler, plus **HPA** (autoscaling), **PDB** (availability during
maintenance), and **NetworkPolicies**. It is the same Docker artifact as
[Docker Compose](./docker-compose.md) — only the orchestration changes.

:::tip[When to use]
Choose Kubernetes when you need **horizontal scaling, multi-node resilience, or
integration with an existing cluster**. For a single server, [Docker Compose](./docker-compose.md)
is simpler.
:::

## Prerequisites {#pré-requisitos}

- A **Kubernetes** 1.27+ cluster with `kubectl` access.
- **Helm** 3.9+.
- A **Postgres** and a **Redis** — managed (recommended) or inside the cluster.

## Step by step {#passo-a-passo}

### 1. Prepare the values {#1-prepare-os-valores}

Create a `values.override.yaml` with the minimum for your environment:

```yaml
image:
  repository: ghcr.io/segark-oficial/centralops
  tag: "v1.0.0"          # fixe uma tag imutável em produção

frontendImage:
  repository: ghcr.io/segark-oficial/centralops-frontend
  tag: "v1.0.0"

# Segredos essenciais (use um Secret existente em produção)
config:
  appEnv: production
  # APP_MASTER_KEY e a URL do banco devem vir de um Secret — ver "Segredos" abaixo.

postgres:
  # aponte para o seu Postgres gerido
  host: postgres.exemplo.internal
  database: centralops

autoscaling:
  enabled: true
  minReplicas: 2
  maxReplicas: 6
```

### 2. Install {#2-instale}

```bash
kubectl create namespace centralops
helm install centralops kubernetes/helm/centralops \
  --namespace centralops \
  -f values.override.yaml
```

### 3. Verify {#3-verifique}

```bash
kubectl -n centralops rollout status deploy/centralops-api
kubectl -n centralops get pods
kubectl -n centralops port-forward svc/centralops-api 8080:80 &
curl -fsS http://localhost:8080/readyz
```

## Essential secrets {#segredos-essenciais}

Never put secrets in `values.yaml`. Create a Secret and reference it:

```bash
kubectl -n centralops create secret generic centralops-secrets \
  --from-literal=APP_MASTER_KEY="<chave-de-32+-caracteres>" \
  --from-literal=DATABASE_URL="postgresql+psycopg2://user:senha@host:5432/centralops"
```

| Key | What it is for |
|---|---|
| `APP_MASTER_KEY` | Master encryption key for integration secrets (≥ 32 chars). |
| `DATABASE_URL` | Connection to the production Postgres. |
| `POSTGRES_PASSWORD` | If you use the chart's in-cluster Postgres. |

The full variable reference is in **[Configuration](./configuration.md)**.

## Data-plane: managed Kafka broker {#data-plane-broker-kafka-gerenciado}

In production, point the data-plane at a managed broker (MSK, Confluent Cloud, Redpanda Cloud) instead of the test-only `devBroker`:

```yaml
dataPlane:
  kafka:
    bootstrapServers: "b-1.seu-broker.internal:9096,b-2.seu-broker.internal:9096"
    securityProtocol: SASL_SSL
    sasl:
      mechanism: SCRAM-SHA-512
      username: centralops
      password: ""            # prefira secrets.existingSecret
    tls:
      caFile: ""              # caminho da CA privada montada no pod; vazio = CAs do sistema
      verify: true
    replicationFactor: 3      # com minInsyncReplicas derivado (2), um broker pode cair
    partitions: 8
```

The delivery topic is created on first startup with these partitions, replicas, and `min.insync.replicas`. Increasing partitions later requires a manual repartition on the broker.

## PgBouncer (recommended in production) {#pgbouncer-recomendado-em-produção}

Each application process opens up to 40 connections to Postgres (`DB_POOL_SIZE` + `DB_MAX_OVERFLOW`). With several workers, the total easily exceeds the default Postgres `max_connections` (100). Enable the chart's PgBouncer:

```yaml
pgbouncer:
  enabled: true
  serverTlsSslmode: require   # TLS do PgBouncer até o Postgres gerenciado
```

- With the chart's Secret, `secrets.databaseUrl` remains the **direct** Postgres URL. The chart points the application at PgBouncer and stores the direct URL in `DATABASE_MIGRATION_URL`.
- With `secrets.existingSecret`, the Secret needs both keys: `DATABASE_URL` (host `<release>-centralops-pgbouncer`, port 5432, no `sslmode`) and `DATABASE_MIGRATION_URL` (direct Postgres).
- The boot migration always goes straight to Postgres: it uses a session lock that transaction pooling does not support.
- The database password must not depend on URL-encoding, because PgBouncer reads it exactly as written in the URL.

## Alerts with Prometheus Operator {#alertas-com-prometheus-operator}

If the cluster uses the Prometheus Operator, the chart creates a `PrometheusRule` with the data-plane rules (DLQ not writing, lag, open breaker, growing DLQ, delayed collection, Redis eviction):

```yaml
monitoring:
  prometheusRule:
    enabled: true
    labels:
      release: kube-prometheus-stack   # o rótulo que o seu Prometheus seleciona
```

## Server AWS identity {#identidade-aws-do-servidor}

You only need this if you will use AWS integrations. The server needs an AWS identity that can only assume the customers' roles; [AWS: give access to CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor) shows how to create it. The API and all workers read the entire Secret and use the same identity.

- **On EKS, with IRSA or EKS Pod Identity (recommended):** create a ServiceAccount bound to the server's role and point the chart at it. No keys stay in the cluster.

  ```yaml
  serviceAccount:
    create: false
    name: centralops-aws   # a ServiceAccount com a anotação eks.amazonaws.com/role-arn (IRSA)
  ```

- **Outside AWS, with an access key:** the Secret generated by the chart has no field for AWS keys. Use `secrets.existingSecret` and add the `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` keys to your Secret (and, optionally, `AWS_TRUST_PRINCIPAL_ARN`). Then restart the pods, because the variables are only read at startup:

  ```bash
  kubectl -n centralops patch secret <seu-secret> --type merge \
    -p '{"stringData":{"AWS_ACCESS_KEY_ID":"AKIA...","AWS_SECRET_ACCESS_KEY":"..."}}'
  kubectl -n centralops rollout restart deployment
  ```

To check, open a new AWS integration: the **AWS role access** panel should show the server identity's ARN as the principal.

## What the chart delivers {#recursos-que-o-chart-entrega}

- **API + frontend + Celery workers + beat** as separate Deployments (release
  decoupled from the UI). There is one worker per role: priority collection, batch
  collection, maintenance, federated search and scheduled queries (`query`), and
  resend of the resend queue (`dispatcher`). When the pod is
  terminated, each worker has up to 15 and a half minutes to finish the task in
  progress (2 minutes for priority collection).
- **HPA** to scale the API/workers by CPU.
- **PodDisruptionBudget** (on by default for the workers and the data-plane
  consumer) so that not all replicas go down during maintenance, and replicas of the
  same role spread across nodes when possible.
- **NetworkPolicies** restricting traffic between components.
- **License keyring** (ConfigMap with **public** keys) to verify the Enterprise
  license **offline** — see **[Editions & Upgrade](../editions/community-vs-enterprise.md)**.

- **Data-plane**: `raw-processor` (processes) and `kafka-dispatcher` (delivers), which
  scale by replicas up to the number of partitions of the `raw` and `deliver` topics. The
  event only passes through them: Celery and Redis stay in control (schedule, tokens,
  circuit breaker). The role of each Deployment is in
  **[What each service does](./servicos.md)**.

## Sizing {#dimensionamento}

Numbers measured in the repository's load gate (`scripts/loadtest/dataplane_gate.py`),
with everything on a single node. Use them as a starting point and measure on your hardware.

| Role | Measured | Scales with |
| --- | --- | --- |
| API (push ingestion) | 30–34 thousand events/s per process | API replicas |
| `raw-processor` | 6–6.6 thousand events/s per process on a recent laptop; 1.1–1.5 thousand per core on a 2016 Xeon | replicas, up to the `raw` partitions (16) |
| `kafka-dispatcher` | 12 thousand events/s to one destination (4 sub-partitions) | replicas, up to the `deliver` partitions |
| Destination with **In-order delivery** | ~6 thousand events/s | does not scale: one partition, one batch at a time |

A destination down for 30–40 s produced no rows in Postgres: the batches
waited in the parking topic and were delivered when it came back. The target
of 10 thousand events/s sustained on 3 nodes has not yet been measured on a cluster.

## Next steps {#próximos-passos}

- **[Configuration](./configuration.md)** — all environment variables.
- **[First Login](../getting-started/first-login.md)** — create the admin.
- **[Upgrade to Enterprise](../editions/upgrade.md)** — enable the MSSP features.
