---
sidebar_position: 1
title: Cómo funciona CentralOps
description: Entiende las tres etapas de CentralOps (recolectar, normalizar y entregar), dónde seguir cada una en la interfaz y dónde mirar cuando algo se atrasa o falla.
---

# Cómo funciona CentralOps

CentralOps recibe eventos de seguridad de tus proveedores, estandariza esos eventos a un formato único y los entrega a los destinos que elijas. Toda la operación se hace desde la interfaz web — las partes de infraestructura se ejecutan automáticamente en segundo plano, mantenidas por el equipo de la plataforma.

## Cuándo usar {#quando-usar}

- **Entender de dónde viene un retraso.** Las alertas están llegando lento y quieres saber si el problema está en la recolección con el proveedor, en la estandarización o en la entrega al destino.
- **Explicar el flujo a un colega nuevo.** Necesitas mostrar, en lenguaje de producto, por dónde pasa un evento desde el origen hasta Wazuh, Splunk u otro destino.
- **Saber dónde mirar cuando algo falla.** Antes de abrir un ticket, quieres identificar en qué etapa se detuvo el evento (recolección, cola de reenvío, cuarentena o campos nuevos detectados).

## Las tres etapas {#os-três-estágios}

Todo evento recorre tres momentos. Cada etapa tiene una pantalla propia donde sigues lo que está ocurriendo.

| Etapa | Qué ocurre | Dónde seguirla en la interfaz |
|---------|----------------|------------------------------|
| **1. Recolectar** | CentralOps busca los eventos en las APIs de los proveedores (por ejemplo, Sophos Central) de forma continua, sin reprocesar lo que ya se vio. | Menú **Recolecta -> Integraciones** y **Recolecta -> Colectores** |
| **2. Normalizar** | Cada evento en bruto se convierte al formato estándar de la plataforma, aplicando las reglas de mapeo que definiste. | Menú **Normaliza -> Mapeos** |
| **3. Entregar** | El evento estandarizado se enruta y se envía a los destinos configurados. Un mismo evento puede ir a varios destinos al mismo tiempo, descartarse a propósito o caer en la ruta predeterminada. | Menú **Enruta -> Flujo de datos** y **Enruta -> Destinos** (solo administrador) |

Tú gestionas todo esto desde la interfaz. El procesamiento en segundo plano que mueve los eventos entre las etapas lo dimensiona y lo mantiene el equipo de infraestructura — no necesitas configurarlo. Si quieres saber qué servicio se encarga de cada etapa, consulta [Qué hace cada servicio](../deployment/servicos.md).

## Etapa 1 — Recolectar {#estágio-1--coletar}

CentralOps se conecta a las APIs de tus proveedores y busca eventos nuevos en ciclos cortos (cada pocos minutos), de forma automática. Cuando creas una integración nueva, la recolección se programa sola en segundos, sin ninguna acción adicional.

Puntos importantes:

- La recolección continúa desde donde quedó: CentralOps recuerda el último evento ya recibido de cada integración y no reprocesa lo que ya se recolectó.
- Los eventos en tiempo real (como las alertas) se priorizan sobre recolecciones más pesadas (como auditoría y recolección histórica), para que un trabajo grande no retrase las alertas urgentes.
- Los duplicados se eliminan automáticamente: si el mismo evento se obtiene más de una vez, entra una sola vez.

**Dónde seguirla:** el menú **Recolecta -> Integraciones** muestra cada integración con su estado (saludable, atención, error) y la fecha de la última recolección. El menú **Recolecta -> Colectores** detalla la actividad de recolección por proveedor.

## Etapa 2 — Normalizar {#estágio-2--normalizar}

Cada evento en bruto llega en un formato distinto, propio de cada proveedor. La normalización convierte todos a un formato estándar único, usando las reglas de mapeo (el editor de mapeo) que tú mantienes. Así, una alerta de Sophos y una de Microsoft Defender quedan comparables y se pueden buscar de la misma forma.

Cuando la normalización encuentra un problema, CentralOps nunca descarta el evento en silencio. Lo señala en una de dos pantallas:

- **Cuarentena** (menú **Normaliza -> Cuarentena**) — eventos que no pasaron la validación, por ejemplo por falta de un campo obligatorio. Revisas, corriges la regla y reprocesas.
- **Campos nuevos detectados** (menú **Normaliza -> Drift**) — campos que el proveedor empezó a enviar y que las reglas actuales aún no cubren. El evento sigue entregándose, pero con menos contexto hasta que ajustes el mapeo.

**Dónde seguirla:** menú **Normaliza -> Mapeos** para las reglas, y la pantalla **Salud del pipeline** (en el grupo **Visión general**) para la tasa de procesamiento.

## Etapa 3 — Entregar {#estágio-3--entregar}

Una vez estandarizado, el evento es evaluado por reglas de enrutamiento y enviado a los destinos configurados. Esta es la etapa con más flexibilidad:

- **Envío simultáneo a varios destinos.** Un mismo evento puede entregarse, por ejemplo, a Wazuh y a Splunk al mismo tiempo.
- **Descarte intencional.** Los eventos de ruido pueden descartarse a propósito para controlar el costo y el volumen, según las reglas que definas.
- **Destino predeterminado.** Todo evento que no encaja en ninguna regla va al destino marcado como predeterminado. Sin destino predeterminado, va a la cola de reenvío como "sin ruta". Ningún evento se pierde por falta de una regla.

Si un destino queda no disponible, los eventos no se pierden. Las fallas cortas se reintentan automáticamente. Si el destino sigue caído, sus lotes se **estacionan** en el data-plane y salen solos, en orden, cuando vuelve (hasta 7 días, de forma predeterminada); la pestaña **Salud** del destino muestra cuántos están esperando. Un destino caído no retrasa a los demás. Los eventos que el destino **rechaza definitivamente** (credencial, formato, tamaño) van a su **cola de reenvío**, que reprocesas con el botón **Reprocesar** en **Enruta -> Destinos** después de corregir la causa. También hay una protección contra destino inestable, que reduce la presión sobre un destino con fallas repetidas.

**Dónde seguirla:**

- Menú **Enruta -> Flujo de datos** (solo administrador) — vista completa del camino de los eventos, desde los proveedores hasta cada destino, con volumen en vivo.
- Menú **Enruta -> Rutas** (solo administrador) — las reglas que deciden a dónde va cada evento.
- Menú **Enruta -> Destinos** (solo administrador) — los destinos configurados y el estado de cada uno, incluida la cola de reenvío.

### Destinos soportados {#destinos-suportados}

CentralOps entrega a varios tipos de destino. La configuración de cada uno se hace en la pantalla **Enruta -> Destinos** (solo administrador):

- Wazuh Manager y otros receptores Syslog (este es el destino predeterminado)
- Splunk
- Elasticsearch
- Microsoft Sentinel
- Amazon S3 (data lake)
- Apache Kafka
- Archivo / flujo JSONL
- OpenTelemetry (observabilidad)

Para los detalles del enrutamiento y de cada destino, consulta [Enrutamiento](../outputs/routing.md) y [Destinos](../outputs/destinations.md).

## Más allá de la recolección: análisis en tiempo real y correlación {#além-da-coleta-análise-em-tempo-real-e-correlação}

Además de recolectar, normalizar y entregar eventos, CentralOps ofrece herramientas para buscar y correlacionar datos sin necesidad de reingerir:

### Búsqueda federada (Query) {#busca-federada-query}

Puedes buscar eventos en vivo en múltiples fuentes de seguridad al mismo tiempo, sin recolectar de nuevo. La plataforma habla directamente con las APIs de las integraciones (Sophos, CrowdStrike, Microsoft Defender, Wazuh) y con tu data lake S3 (si está configurado), reuniendo los resultados de cada una en un diálogo estructurado.

Cuándo usarla:

- Investigar un incidente urgente sin esperar la recolección programada.
- Correlacionar eventos de múltiples fuentes durante el mismo período.
- Consultar datos históricos guardados en el data lake sin reimportar.

Dónde usarla: menú **Detecta -> Búsqueda federada**.

**Detecciones:** los resultados interesantes de la búsqueda federada (o los disparadores automáticos de reglas de correlación) se convierten en detecciones — elementos que clasificaste como relevantes (abierto, confirmado, cerrado). Cada detección registra de qué fuente vino, la severidad, cuántas veces apareció el patrón y por cuánto tiempo debe suprimirse.

Dónde verlas: menú **Detecta -> Detecciones**.

### Correlación cross-source (Reglas de correlación) {#correlação-cross-source-regras-de-correlação}

Puedes definir reglas que buscan patrones en múltiples fuentes — por ejemplo, "alertar si la misma máquina aparece en más de 5 eventos de Sophos en 5 minutos". La correlación se ejecuta automáticamente, en segundo plano, sobre los eventos recolectados. Cuando una regla coincide, se genera una detección.

Hoy hay soporte para correlación de **umbral** (threshold): "X eventos con campo Y en ventana de tiempo Z". Correlaciones más complejas (secuencia, agregación) están en el roadmap.

Dónde usarla: menú **Detecta -> Correlación**.

## Dónde mirar cuando algo está lento o fallando {#onde-olhar-quando-algo-está-lento-ou-falhando}

La pantalla **Visión general -> Salud del pipeline** es el primer lugar para diagnosticar problemas de flujo. Muestra, en un solo panel:

- El estado de cada integración (saludable, atención, error), la última recolección y la tasa de eventos por minuto.
- El estado del procesamiento en segundo plano (en línea o con retraso).
- La acumulación de eventos en espera — cuando algo crece continuamente, es señal de cuello de botella.

Usa el cuadro de abajo para identificar dónde está el problema:

| Síntoma | Etapa probable | Dónde investigar |
|---------|------------------|-----------------|
| Los eventos tardan en aparecer; acumulación creciente en la recolección | Recolección | **Visión general -> Salud del pipeline** y **Recolecta -> Integraciones** |
| Eventos cayendo en cuarentena | Normalización | **Normaliza -> Cuarentena** |
| Muchos campos nuevos señalados | Normalización | **Normaliza -> Drift** |
| Un destino no recibe; aviso de lotes estacionados o cola de reenvío creciendo | Entrega | **Enruta -> Destinos** y **Enruta -> Rutas** |

> Si la acumulación sigue creciendo aunque no haya ningún error en las pantallas anteriores, puede ser falta de capacidad en el procesamiento en segundo plano. Ese dimensionamiento lo gestiona el equipo de infraestructura — registra lo que viste en la pantalla de **Salud del pipeline** y habla con el administrador de la plataforma.

## Seguimiento y observabilidad {#acompanhamento-e-observabilidade}

CentralOps muestra lo que está ocurriendo de dos formas:

- **Dentro del producto.** La pantalla **Visión general -> Salud del pipeline** reúne el caudal por destino, los intentos de entrega (éxito y falla) y el estado general del pipeline. Es lo que usas en el día a día.
- **Integración con tu plataforma de observabilidad.** CentralOps también puede enviar métricas y trazas de eventos (del inicio al fin del flujo) a una herramienta externa, como Datadog, Grafana u Honeycomb. Esa conexión la define el equipo de infraestructura en el momento del deploy. Si necesitas habilitarla o cambiarla, habla con el administrador de la plataforma.

## Garantías del pipeline {#garantias-do-pipeline}

- **Recolectar de nuevo no duplica dentro de la ventana de dedupe.** Cada evento recibe un identificador, y el procesador descarta lo que ya vio en la última hora (hasta 200 mil eventos por partición del tópico `raw`). Fuera de esa ventana, o justo después de que un procesador se reinicia, el evento puede entregarse de nuevo.
- **Entrega al menos una vez.** Un lote solo se da por entregado cuando el destino confirma o cuando se graba en la cola de reenvío. Tras una falla de red o un reinicio, el mismo evento puede llegar dos veces. Elasticsearch, S3/Security Lake y webhook con clave de idempotencia eliminan esos duplicados; Syslog/Wazuh, Splunk HEC, Sentinel, ClickHouse y LogScale pueden recibirlos.
- **Orden solo cuando se pide.** De forma predeterminada la entrega es paralela: los lotes de un mismo destino salen al mismo tiempo, y los que esperaron a un destino caído llegan después de los nuevos. Usa la hora del propio evento, no el orden de llegada. La elección de la ruta no cambia por esto: la prioridad, la ruta final y el catch-all se deciden evento por evento antes de la entrega. Para un destino que correlaciona por orden de llegada (reglas de secuencia y de frecuencia de Wazuh), activa **Entrega en orden** en su política de entrega.
- **La falla queda visible.** Un evento que no llega al destino aparece en la **Cuarentena** (falla de validación), en la **cola de reenvío** del destino (destino caído o rechazo) o queda retenido, con error en la salud de la integración, hasta que se corrija la causa (por ejemplo, una ruta inválida). Excepción conocida: cuando un mismo ciclo genera más eventos de cuarentena que el tope por motivo, el excedente se cuenta en la métrica, pero no se guarda.

## Próximos pasos {#próximos-passos}

- **Seguir la salud del flujo** -> [Salud del pipeline](../operations/pipeline-health.md)
- **Definir a dónde van los eventos** -> [Enrutamiento](../outputs/routing.md)
- **Configurar destinos** -> [Destinos](../outputs/destinations.md)
- **Buscar eventos en vivo en múltiples fuentes** -> [Búsqueda federada](../operations/federated-search.md)
- **Consultar datos históricos del data lake** -> [Búsqueda en el lake (search-in-place)](../operations/federated-search.md)
- **Definir reglas de correlación** -> [Reglas de correlación](../operations/correlation-rules.md)
- **Recolección histórica de eventos** -> [Recolección histórica](../pipelines/backfill.md)
- **Tratar campos nuevos detectados** -> [Drift](../pipelines/drift.md)

---

## Nota: versión 1.7 (legado) {#nota-versão-17-legado}

En versiones anteriores a la 2.0, CentralOps enviaba eventos solo a Wazuh Manager. El camino `Sophos -> Normalizar -> Wazuh` funcionaba así. A partir de la 2.0, ese pasó a ser solo uno de los flujos posibles: la ruta predeterminada sigue enviando todo a Wazuh, pero puedes agregar otros destinos y reglas de enrutamiento.
