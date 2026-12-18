---
sidebar_position: 2
title: Despliegue con Kubernetes (Helm)
description: "Ejecuta CentralOps en producción multinodo con el Helm chart: API, workers, HPA, PDB y NetworkPolicies, broker Kafka gestionado, PgBouncer y dimensionamiento."
---

# Despliegue con Kubernetes (Helm)

Para **producción a escala** (múltiples nodos, alta disponibilidad, autoescalado),
CentralOps incluye un **Helm chart** que aprovisiona la API, el frontend, los workers de recolección
(Celery), el planificador, además de **HPA** (autoescalado), **PDB** (disponibilidad durante
el mantenimiento) y **NetworkPolicies**. Es el mismo artefacto Docker de
[Docker Compose](./docker-compose.md); solo cambia la orquestación.

:::tip[Cuándo usarlo]
Elige Kubernetes cuando necesites **escala horizontal, resiliencia multinodo o
integración con un clúster existente**. Para 1 servidor, [Docker Compose](./docker-compose.md)
es más simple.
:::

## Requisitos previos {#pré-requisitos}

- Un clúster **Kubernetes** 1.27+ con acceso a `kubectl`.
- **Helm** 3.9+.
- Un **Postgres** y un **Redis**: gestionados (recomendado) o dentro del clúster.

## Paso a paso {#passo-a-passo}

### 1. Prepara los valores {#1-prepare-os-valores}

Crea un `values.override.yaml` con lo mínimo para tu entorno:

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

### 2. Instala {#2-instale}

```bash
kubectl create namespace centralops
helm install centralops kubernetes/helm/centralops \
  --namespace centralops \
  -f values.override.yaml
```

### 3. Verifica {#3-verifique}

```bash
kubectl -n centralops rollout status deploy/centralops-api
kubectl -n centralops get pods
kubectl -n centralops port-forward svc/centralops-api 8080:80 &
curl -fsS http://localhost:8080/readyz
```

## Secretos esenciales {#segredos-essenciais}

Nunca pongas secretos en el `values.yaml`. Crea un Secret y referencialo:

```bash
kubectl -n centralops create secret generic centralops-secrets \
  --from-literal=APP_MASTER_KEY="<chave-de-32+-caracteres>" \
  --from-literal=DATABASE_URL="postgresql+psycopg2://user:senha@host:5432/centralops"
```

| Clave | Para qué sirve |
|---|---|
| `APP_MASTER_KEY` | Clave maestra de cifrado de los secretos de integración (≥ 32 caracteres). |
| `DATABASE_URL` | Conexión con el Postgres de producción. |
| `POSTGRES_PASSWORD` | Si usas el Postgres in-cluster del chart. |

La referencia completa de variables está en **[Configuración](./configuration.md)**.

## Data-plane: broker Kafka gestionado {#data-plane-broker-kafka-gerenciado}

En producción, apunta el data-plane a un broker gestionado (MSK, Confluent Cloud, Redpanda Cloud) en lugar del `devBroker` de pruebas:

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

El tópico de entrega se crea en el primer arranque con esas particiones, réplicas y `min.insync.replicas`. Aumentar las particiones después exige una repartición manual en el broker.

## PgBouncer (recomendado en producción) {#pgbouncer-recomendado-em-produção}

Cada proceso de la aplicación abre hasta 40 conexiones con Postgres (`DB_POOL_SIZE` + `DB_MAX_OVERFLOW`). Con varios workers, la suma supera fácilmente el `max_connections` predeterminado de Postgres (100). Activa el PgBouncer del chart:

```yaml
pgbouncer:
  enabled: true
  serverTlsSslmode: require   # TLS do PgBouncer até o Postgres gerenciado
```

- Con el Secret del chart, `secrets.databaseUrl` sigue siendo la URL **directa** de Postgres. El chart apunta la aplicación a PgBouncer y guarda la URL directa en `DATABASE_MIGRATION_URL`.
- Con `secrets.existingSecret`, el Secret necesita las dos claves: `DATABASE_URL` (host `<release>-centralops-pgbouncer`, puerto 5432, sin `sslmode`) y `DATABASE_MIGRATION_URL` (Postgres directo).
- La migración de arranque siempre va directo a Postgres: usa un lock de sesión que el pooling por transacción no admite.
- La contraseña de la base de datos no puede depender de URL-encoding, porque PgBouncer la lee tal como está escrita en la URL.

## Alertas con Prometheus Operator {#alertas-com-prometheus-operator}

Si el clúster usa Prometheus Operator, el chart crea un `PrometheusRule` con las reglas del data-plane (DLQ que no escribe, lag, breaker abierto, DLQ creciendo, recolección atrasada, evicción de Redis):

```yaml
monitoring:
  prometheusRule:
    enabled: true
    labels:
      release: kube-prometheus-stack   # o rótulo que o seu Prometheus seleciona
```

## Identidad AWS del servidor {#identidade-aws-do-servidor}

Solo es necesaria si vas a usar integraciones AWS. El servidor necesita una identidad AWS que solo pueda asumir los roles de los clientes; [AWS: dar acceso a CentralOps](../integrations/aws-acesso.md#instalação-própria-a-identidade-do-servidor) muestra cómo crearla. La API y todos los workers leen el Secret completo y usan la misma identidad.

- **En EKS, con IRSA o EKS Pod Identity (recomendado):** crea una ServiceAccount vinculada al rol del servidor y apunta el chart hacia ella. Ninguna clave queda en el clúster.

  ```yaml
  serviceAccount:
    create: false
    name: centralops-aws   # a ServiceAccount com a anotação eks.amazonaws.com/role-arn (IRSA)
  ```

- **Fuera de AWS, con access key:** el Secret generado por el chart no tiene campo para claves AWS. Usa `secrets.existingSecret` y agrega a tu Secret las claves `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY` (y, si quieres, `AWS_TRUST_PRINCIPAL_ARN`). Después reinicia los pods, porque las variables solo se leen al arrancar:

  ```bash
  kubectl -n centralops patch secret <seu-secret> --type merge \
    -p '{"stringData":{"AWS_ACCESS_KEY_ID":"AKIA...","AWS_SECRET_ACCESS_KEY":"..."}}'
  kubectl -n centralops rollout restart deployment
  ```

Para comprobarlo, abre una integración AWS nueva: el panel **Acceso por rol AWS** debe mostrar el ARN de la identidad del servidor como principal.

## Recursos que entrega el chart {#recursos-que-o-chart-entrega}

- **API + frontend + workers Celery + beat** como Deployments separados (release
  desacoplado de la UI). Hay un worker por rol: recolección prioritaria, recolección en lote,
  mantenimiento, búsqueda federada y scheduled queries (`query`) y reenvío de la cola de
  reenvío (`dispatcher`). Cuando el pod se
  termina, cada worker tiene hasta 15 minutos y medio para finalizar la tarea en
  curso (2 minutos en la recolección prioritaria).
- **HPA** para escalar la API/workers por CPU.
- **PodDisruptionBudget** (activado por defecto en los workers y en el consumidor del
  data-plane) para no tumbar todas las réplicas durante el mantenimiento, y réplicas del
  mismo rol repartidas entre nodos cuando sea posible.
- **NetworkPolicies** que restringen el tráfico entre componentes.
- **License keyring** (ConfigMap con claves **públicas**) para verificar la licencia
  Enterprise **offline** — ver **[Ediciones y Upgrade](../editions/community-vs-enterprise.md)**.

- **Data-plane**: `raw-processor` (procesa) y `kafka-dispatcher` (entrega), que
  escalan por réplicas hasta el número de particiones de los tópicos `raw` y `deliver`. El
  evento solo pasa por ellos: Celery y Redis quedan en el control (agenda, tokens,
  disyuntor). El papel de cada Deployment está en
  **[Qué hace cada servicio](./servicos.md)**.

## Dimensionamiento {#dimensionamento}

La tabla presenta la capacidad de referencia de cada componente, obtenida en
una prueba de carga con todos los servicios en un único nodo. Valida los números
en tu entorno antes de dimensionar la producción. Para la instalación en un
único host, consulta [Dimensionamiento y requisitos previos](deployment/dimensionamento.md).

| Componente | Capacidad de referencia por réplica | Escala con |
| --- | --- | --- |
| API (ingesta por push) | 30 mil eventos/s | Réplicas de la API |
| `raw-processor` | 1 mil eventos/s por vCPU | Réplicas, hasta el número de particiones del tópico `raw` (16) |
| `kafka-dispatcher` | 12 mil eventos/s por destino | Réplicas, hasta el número de particiones del tópico de entrega |
| Destino con **Entrega en orden** | 6 mil eventos/s | No escala: una partición, un lote a la vez |

Mientras un destino no está disponible, los lotes esperan en el tópico de espera
y se entregan cuando vuelve, sin escritura en Postgres.

## Próximos pasos {#próximos-passos}

- **[Configuración](./configuration.md)** — todas las variables de entorno.
- **[Primer inicio de sesión](../getting-started/first-login.md)** — crear el admin.
- **[Upgrade a Enterprise](../editions/upgrade.md)** — habilitar los recursos MSSP.
