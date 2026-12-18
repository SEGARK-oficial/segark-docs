---
sidebar_position: 8
title: "Destino: Apache Kafka"
description: Publica eventos normalizados en un tópico de Apache Kafka o compatible (Redpanda, AWS MSK, Confluent Cloud, Event Hubs), con entrega idempotente.
---

# Destino: Apache Kafka

El destino **Apache Kafka** publica los eventos ya normalizados de CentralOps en un tópico de Kafka, donde otras herramientas pueden consumirlos en tiempo real. Funciona con Apache Kafka y plataformas compatibles: Redpanda, AWS MSK, Confluent Cloud y Azure Event Hubs (en el endpoint Kafka).

Cada evento se convierte en un mensaje del tópico. Los mensajes se entregan de forma idempotente, es decir, CentralOps evita duplicar el mismo evento en el tópico incluso cuando necesita reenviar un lote.

:::info[Quién configura]
Crear y configurar destinos es una tarea de **administrador** de la plataforma. Las pantallas mencionadas aquí (**Destinos**, **Rutas**, **Flujo de datos**) solo aparecen para los administradores.
:::

## Cuándo usarlo {#quando-usar}

| Escenario de SOC | Por qué usar Kafka como destino |
|----------------|---------------------------------|
| **Alimentar un data lake** | Quieres guardar todos los eventos normalizados en un data lake (por ejemplo S3/Iceberg) para investigaciones de largo plazo. Kafka sirve de buffer de streaming entre CentralOps y la herramienta que escribe en el lake. |
| **Centralizar varias regiones/SIEM** | Tienes colectores en más de una región y quieres consolidar todo en un único flujo. Varias integraciones envían al mismo tópico Kafka, y un dashboard único ve los datos de todas. |
| **Disparar automatización en tiempo real (SOAR)** | Quieres reaccionar a alertas críticas en el momento en que llegan. Una herramienta de orquestación consume el tópico y dispara acciones (abrir un ticket, notificar a la guardia, ejecutar un playbook). |

## Qué tendrás que informar {#o-que-você-vai-precisar-informar}

Al registrar el destino, CentralOps pide los datos de conexión con el clúster Kafka. El administrador del clúster proporciona esos valores.

| Campo | Qué es |
|-------|---------|
| **Servidores (bootstrap)** | Direcciones de los brokers Kafka, separadas por coma (p. ej.: `b1.kafka.local:9092,b2.kafka.local:9092`). |
| **Tópico** | Nombre del tópico que recibirá los eventos (p. ej.: `security-events`). El tópico debe existir en el clúster. |
| **Protocolo de seguridad** | Cómo se protege la conexión: con cifrado (TLS) y/o autenticación (SASL). Lo recomendado en producción es con cifrado **y** autenticación. |
| **Mecanismo de autenticación** | Cuando hay autenticación, qué método usa el clúster (por ejemplo SCRAM-SHA-256). Lo recomendado es SCRAM en lugar de contraseña en texto plano. |
| **Usuario** | Nombre de usuario proporcionado por el administrador del clúster Kafka (cuando hay autenticación). |
| **Contraseña** | Contraseña del usuario. Se guarda cifrada en la bóveda de la plataforma. |
| **Verificar certificado (TLS)** | Mantenlo **activado** en producción para validar el certificado del broker. |
| **Confirmaciones (acks)** | Nivel de confirmación de escritura. Lo recomendado es **todas** (`all`), que garantiza mayor durabilidad. |

:::tip[¿No tienes estos datos?]
Las direcciones de los brokers, el tópico, el protocolo, el usuario y la contraseña los proporciona quien administra el clúster Kafka. Si aún no los tienes, pídelos al administrador del clúster Kafka antes de registrar el destino. La creación del tópico y de los usuarios de autenticación la hace el equipo que opera Kafka — no se hace desde la interfaz de CentralOps.
:::

## Cómo registrar el destino {#como-cadastrar-o-destino}

### 1. Abrir la pantalla de destinos {#1-abrir-a-tela-de-destinos}

En el menú lateral, ve a **Enruta → Destinos** y haz clic para agregar un nuevo destino.

### 2. Elegir el tipo {#2-escolher-o-tipo}

Selecciona **Apache Kafka** en la lista de tipos de destino y avanza.

### 3. Completar la configuración {#3-preencher-a-configuração}

Completa los campos descritos en la tabla anterior:

- Dale un **nombre** al destino (p. ej.: `Kafka Producción`).
- Informa los **servidores (bootstrap)** y el **tópico**.
- Elige el **protocolo de seguridad** y, si hay autenticación, el **mecanismo** y el **usuario**.
- Mantén **Verificar certificado (TLS)** activado y **Confirmaciones** en **todas**.

### 4. Registrar la contraseña {#4-cadastrar-a-senha}

Si el clúster exige autenticación, informa la **contraseña** del usuario en el campo indicado. Se guarda cifrada en la bóveda de la plataforma y no queda visible después de guardarla.

### 5. Probar la conexión {#5-testar-a-conexão}

Usa el botón de **probar conexión**. CentralOps intenta conectarse al broker y confirmar que el tópico existe. Si todo está bien, muestra una confirmación con el tópico y el número de particiones encontradas.

Si la prueba falla, consulta la sección [Si algo sale mal](#se-algo-der-errado).

### 6. Guardar {#6-salvar}

Guarda el destino. Queda disponible de inmediato para usarse en el enrutamiento.

## Cómo enviar eventos al destino {#como-enviar-eventos-para-o-destino}

Registrar el destino no envía eventos por sí solo. Debes crear una regla de enrutamiento que dirija los eventos deseados a ese destino.

1. En el menú lateral, ve a **Enruta → Rutas** y crea una nueva regla.
2. Selecciona el **origen** (el colector o la integración de donde vienen los eventos).
3. Elige el **destino** Kafka que registraste.
4. Define un **filtro** si quieres enviar solo una parte de los eventos (por ejemplo, solo los de mayor severidad).
5. Activa la regla.

A partir de ahí, los eventos que coinciden con el filtro se publican en el tópico.

### Seguir el flujo {#acompanhar-o-fluxo}

Para visualizar los eventos saliendo de CentralOps hacia Kafka, usa la pantalla **Enruta → Flujo de datos**, que muestra el camino de los eventos desde el origen hasta cada destino.

La verificación de los mensajes dentro del propio tópico Kafka la hace quien opera el clúster, con las herramientas de consumo de Kafka — eso queda fuera de la interfaz de CentralOps.

## Garantías de entrega {#garantias-de-entrega}

| Garantía | Qué significa en la práctica |
|----------|----------------------------|
| **Sin duplicar en el reenvío** | Si CentralOps necesita reenviar un lote (por ejemplo tras una inestabilidad), el mismo evento no se duplica en el tópico dentro de una sesión de envío. |
| **Orden preservado por evento** | Los eventos relacionados con una misma clave caen siempre en la misma partición, preservando el orden entre ellos. |
| **Mayor durabilidad** | Con **Confirmaciones = todas**, el broker solo confirma la escritura después de que las réplicas registran el mensaje, reduciendo el riesgo de pérdida cuando el clúster tiene varias réplicas. |

:::note[Sobre "no duplicar"]
La protección contra duplicados ocurre en el envío de CentralOps a Kafka. **No** garantiza automáticamente que tu herramienta consumidora procese cada evento una sola vez. Quien consume el tópico debe tratar la posibilidad de reprocesamiento del lado del consumidor (por ejemplo, ignorando un evento ya visto). Configúralo con el equipo que opera el consumidor.
:::

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Para ver si el destino está saludable, ve a **Visión general → Salud del pipeline** y ubica el destino Kafka. Ahí sigues indicadores como:

- **Eventos aceptados** — cuántos eventos se publicaron con éxito.
- **Eventos rechazados** — cuántos fallaron (por ejemplo, por autenticación o broker no disponible).
- **Tasa de rechazo** — porcentaje de eventos rechazados respecto del total.
- **Latencia** — cuánto tarda, en promedio, en publicarse un evento.

Un número creciente de eventos rechazados suele indicar un problema de conexión o de credencial — consulta abajo.

## Si algo sale mal {#se-algo-der-errado}

La tabla siguiente separa lo que **resuelves desde la interfaz** de lo que necesita al **administrador del clúster Kafka**.

| Síntoma | Qué hacer |
|---------|-------------|
| **Falla al conectar / broker inalcanzable** en la prueba de conexión | Confirma que las direcciones de los servidores (bootstrap) y el puerto sean correctos. Si lo son y aun así no conecta, el broker puede estar caído o bloqueado por firewall/red — **contacta al administrador del clúster Kafka**. |
| **El tópico no existe** | Confirma el nombre del tópico en el campo de configuración. Si el nombre es correcto, el tópico aún no se creó en el clúster — **pide al administrador del clúster Kafka** que lo cree y luego prueba la conexión de nuevo. |
| **Credencial inválida / falla de autenticación** | Verifica que el usuario y el mecanismo de autenticación sean correctos para ese clúster. Registra de nuevo la contraseña y haz clic en probar conexión. Si persiste, confirma las credenciales con el administrador del clúster Kafka. |
| **Destino inactivo hasta registrar la contraseña** | El destino queda inactivo mientras no haya una credencial válida. Registra la contraseña en el campo indicado y prueba la conexión para reactivarlo. |
| **Los eventos no están llegando al destino** | Verifica que exista una regla de enrutamiento activa apuntando a ese destino (**Enruta → Rutas**) y que el filtro no esté excluyendo los eventos. Sigue el camino en **Enruta → Flujo de datos**. |

:::caution[Cuándo necesitas al equipo de infraestructura]
La creación del tópico, de los usuarios y la disponibilidad del clúster Kafka son responsabilidad de quien opera Kafka. Esos puntos se definen fuera de la plataforma. Si los necesitas, habla con el administrador de la plataforma o con el administrador del clúster Kafka.
:::

## Próximos pasos {#próximos-passos}

- **¿Eventos que se detienen antes de llegar al destino?** Consulta [Cuarentena](../operations/quarantine.md).
- **¿Quieres ajustar qué eventos van a Kafka?** Consulta [Enrutamiento](./routing.md).
- **¿Quieres ver el camino de los eventos hasta el destino?** Usa la pantalla **Enruta → Flujo de datos**.
