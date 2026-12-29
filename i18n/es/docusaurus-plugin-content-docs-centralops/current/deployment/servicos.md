---
sidebar_position: 3
title: Qué hace cada servicio
description: "Los servicios que se levantan con CentralOps, en lenguaje sencillo: el papel de cada uno en el camino del evento y lo que notas cuando uno de ellos se detiene."
---

# Qué hace cada servicio

Al instalar CentralOps, aparece una lista de servicios: contenedores en Docker Compose, Deployments en Kubernetes. Cada uno se encarga de una parte del trabajo. Esta página explica cada uno en palabras sencillas y te dice lo que notas cuando uno de ellos se detiene.

No necesitas configurar ninguno para usar el producto. Saber quién hace qué te ayuda a leer un aviso de [Salud del pipeline](../operations/pipeline-health.md), a decidir qué reiniciar y a pedir ayuda con más precisión.

## Cuándo usar {#quando-usar}

- **Un servicio aparece detenido o reiniciándose** y quieres saber el impacto antes de actuar.
- **Los eventos dejaron de llegar al destino** y quieres saber por dónde empezar a mirar.
- **Necesitas más capacidad** y quieres saber qué servicio aumentar.

## El camino de un evento {#o-caminho-de-um-evento}

Piensa en una línea de montaje con cuatro puestos:

1. **Llegada.** CentralOps busca los eventos en las APIs de los proveedores, o el proveedor envía los eventos por su cuenta (por HTTP o syslog).
2. **Cinta.** Todo evento que llega entra en una cinta transportadora, el `redpanda`. Allí queda guardado de forma segura: si un puesto más adelante se detiene, nada se pierde, solo se acumula.
3. **Procesamiento.** El `collector-raw-processor` saca los eventos de la cinta, descarta las copias repetidas, estandariza cada evento con el mapeo de la integración y decide adónde va.
4. **Entrega.** El `collector-kafka-dispatcher` envía los eventos listos a cada destino: Wazuh, Splunk, un data lake, etc.

Alrededor de la línea, otros servicios se encargan de la interfaz, de la programación, de los datos de la plataforma y de las tareas de rutina.

## Los servicios, uno por uno {#os-serviços-um-a-um}

Los nombres de abajo son los de Docker Compose. En Kubernetes cambian un poco: consulta la [correspondencia de nombres](#nomes-no-kubernetes).

### Acceso {#acesso}

| Servicio | Qué hace | Si se detiene |
|---|---|---|
| `frontend` | La puerta de entrada (puertos 3000 y 3443). Muestra las pantallas y pasa cada solicitud a la API, incluidos los eventos que los proveedores envían por HTTP. | La interfaz no abre y los envíos por HTTP no llegan. La recolección y la entrega continúan. |
| `centralops` | La API. Por ella pasan el inicio de sesión, los permisos, cada pantalla y cada configuración. También recibe los eventos enviados por HTTP y los pone en la cinta. | La interfaz abre, pero no carga datos ni permite iniciar sesión. Los eventos enviados por HTTP se rechazan. La recolección y la entrega continúan. |

### Llegada de los eventos {#chegada-dos-eventos}

| Servicio | Qué hace | Si se detiene |
|---|---|---|
| `collector-worker-priority` | Busca en los proveedores los eventos en tiempo real, como alertas, en ciclos de pocos minutos. | Las alertas nuevas dejan de buscarse. Cuando vuelve, continúa desde donde se quedó. |
| `collector-worker-bulk` | Hace las búsquedas pesadas: auditoría, grandes volúmenes y la recolección histórica de hasta 90 días. Está separado para que un trabajo grande no retrase las alertas. | Las recolecciones pesadas y las históricas quedan en espera. Las alertas no se ven afectadas. |
| `syslog-receiver` | Recibe los eventos que firewalls y otros equipos envían por syslog (puertos 514 y 6514). Se levanta por defecto y solo acepta fuentes registradas; `SYSLOG_RECEIVER_REPLICAS=0` lo desactiva. Consulta [Receptor syslog nativo](../integrations/syslog-receiver.md). | Los equipos que envían syslog se quedan sin quien los reciba. |

### Procesamiento y entrega {#processamento-e-entrega}

| Servicio | Qué hace | Si se detiene |
|---|---|---|
| `redpanda` | La cinta. Guarda cada evento recibido hasta que se procesa, y cada evento procesado hasta que se entrega. | Nada avanza: recolección, procesamiento y entrega se detienen juntos. Lo que ya estaba en la cinta sigue guardado. |
| `collector-raw-processor` | El corazón del pipeline. Para cada evento que saca de la cinta: descarta la copia si el evento ya pasó por ahí; aplica el mapeo y estandariza el evento; aparta en [Cuarentena](../operations/quarantine.md) lo que no logró estandarizar; añade el enriquecimiento configurado; aplica las rutas. Al final, devuelve el evento a la cinta, listo para la entrega. | La recolección continúa, pero los eventos se acumulan en la cinta y nada nuevo llega a los destinos. En Salud del pipeline, el retraso crece. Nada se pierde: cuando vuelve, procesa lo acumulado. |
| `collector-kafka-dispatcher` | El repartidor. Envía los eventos listos a cada destino. Cuando un destino está caído o lento, retiene los eventos de ese destino y lo intenta de nuevo más tarde, sin retrasar a los demás. | Los eventos procesados esperan en la cinta y ningún destino recibe nada. Cuando vuelve, entrega lo acumulado. |
| `collector-dispatcher` | A pesar del nombre, no hace la entrega del día a día. Solo reenvía lo que está en la [Cola de reenvío](../outputs/destination-operations.md#fila-de-reenvio-eventos-recusados) cuando lo pides desde la interfaz. | Las solicitudes de reenvío quedan en espera. La entrega normal no se ve afectada. |

### Programación y rutina {#agendamento-e-rotina}

| Servicio | Qué hace | Si se detiene |
|---|---|---|
| `collector-beat` | El reloj. Dispara cada tarea a su hora: cada ciclo de recolección, cada limpieza, cada búsqueda programada. Hay solo uno, a propósito. | Ninguna recolección nueva empieza y las tareas de rutina se detienen. Lo que ya estaba en marcha termina. |
| `collector-worker-maintenance` | Las tareas de rutina: borrar los datos que superaron el plazo de retención, expirar tokens de acceso vencidos y mantener la sincronización con algunos proveedores, entre otras. | Nada cambia de inmediato. Las limpiezas se atrasan hasta que vuelve. |
| `collector-worker-query` | Ejecuta las búsquedas hechas directamente en los proveedores: la [Búsqueda federada](../operations/federated-search.md) y las programaciones de **Detecta → Programaciones**. | Las búsquedas federadas y programadas quedan en espera. La recolección y la entrega no se ven afectadas. |

### Datos de la plataforma {#dados-da-plataforma}

| Servicio | Qué hace | Si se detiene |
|---|---|---|
| `postgres` | La base de datos de la plataforma. Guarda usuarios, organizaciones, integraciones, mapeos, rutas, destinos, la Cuarentena, la Cola de reenvío y el historial de acciones. | Casi todo se detiene: la interfaz, la recolección y el procesamiento dependen de ella. |
| `redis` | La memoria rápida. Recuerda durante un tiempo qué eventos ya pasaron, para que el mismo evento no se entregue dos veces, y guarda los contadores de las pantallas de salud. | La recolección y el procesamiento fallan hasta que vuelve. |
| `redis-control` | La agenda. Guarda las tareas que el reloj (`collector-beat`) mandó hacer hasta que un servicio toma cada una. Está separado del `redis` para que la agenda nunca se borre por falta de espacio. | Las tareas dejan de dispararse y de ejecutarse: ninguna recolección nueva, ninguna limpieza. |
| `pgbouncer` | **Opcional.** Organiza las conexiones con la base de datos cuando hay muchos procesos. Solo se levanta con el perfil `pgbouncer` activado. Consulta [PgBouncer](./docker-compose.md#pgbouncer-opcional). | Como está delante de la base de datos, es como si la base estuviera caída. |
| `redis-enrich` | **Opcional.** Guarda las respuestas de las consultas de enriquecimiento externo (VirusTotal, AbuseIPDB, OTX, GreyNoise), para que la misma IP o el mismo archivo no se consulte varias veces. Sin él, esas fuentes no se ejecutan. Solo se levanta con el perfil `enrich` activado. Consulta [Qué es el enriquecimiento](../enrichment/overview.md). | Esas fuentes de enriquecimiento dejan de ejecutarse. El resto del pipeline sigue con normalidad. |

## Cuando falta capacidad {#quando-falta-capacidade}

- **Los eventos llegan más rápido de lo que se procesan** (el retraso crece en Salud del pipeline y los destinos están al día): aumenta el `collector-raw-processor`.
- **El procesamiento está al día, pero los destinos reciben con retraso:** aumenta el `collector-kafka-dispatcher`.
- **La recolección se atrasa en los proveedores:** aumenta los servicios de recolección (`collector-worker-priority` y `collector-worker-bulk`).

Cómo ajustar cada servicio en un host único está en [Dimensionamiento y requisitos previos](./dimensionamento.md#ajuste-dos-containers). En Kubernetes, los números de referencia están en [Dimensionamiento](./kubernetes.md#dimensionamento).

## Nombres en Kubernetes {#nomes-no-kubernetes}

En Kubernetes, cada servicio se convierte en un Deployment con el nombre de la instalación delante (por ejemplo, `centralops-raw-processor`).

| Docker Compose | Kubernetes (Helm) |
|---|---|
| `centralops` | `<instalación>-api` |
| `frontend` | `<instalación>-frontend` |
| `collector-worker-priority` | `<instalación>-worker-priority` |
| `collector-worker-bulk` | `<instalación>-worker-bulk` |
| `collector-worker-maintenance` | `<instalación>-worker-maintenance` |
| `collector-worker-query` | `<instalación>-worker-query` |
| `collector-dispatcher` | `<instalación>-worker-dispatcher` |
| `collector-beat` | `<instalación>-worker-beat` |
| `collector-raw-processor` | `<instalación>-raw-processor` |
| `collector-kafka-dispatcher` | `<instalación>-kafka-dispatcher` |
| `syslog-receiver` | `<instalación>-syslog-receiver` |

En producción con Kubernetes, la base de datos, Redis y la cinta suelen ser servicios gestionados, fuera del chart. Consulta [Despliegue con Kubernetes](./kubernetes.md).

## Próximos pasos {#próximos-passos}

- **[Salud del pipeline](../operations/pipeline-health.md)**: dónde ver si alguna etapa se está atrasando.
- **[Despliegue con Docker Compose](./docker-compose.md)**: levantar y operar el stack.
- **[Configuración](./configuration.md)**: las variables de cada servicio.
