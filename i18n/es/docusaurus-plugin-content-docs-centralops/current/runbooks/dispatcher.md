---
sidebar_position: 1
title: Entrega a los destinos
description: Qué hacer cuando los eventos dejan de llegar a un destino (Wazuh, Splunk, S3, Kafka, etc.) o la cola de reenvío empieza a llenarse.
---

# Entrega a los destinos

Después de que un evento se recolecta y se normaliza, CentralOps lo envía a los destinos configurados: Wazuh, Splunk, Elastic, S3, Sentinel, Kafka, OTLP, syslog, JSONL. Cada destino tiene reglas de enrutamiento, una protección contra destino inestable y una cola de reenvío para lo que falla. Esta página te ayuda a diagnosticar y resolver problemas de entrega usando solo la interfaz web.

:::note
Las pantallas **Enruta → Destinos**, **Enruta → Rutas** y **Enruta → Flujo de datos** solo aparecen para los administradores de la plataforma. Las pantallas **Salud del pipeline** (en **Visión general**) y **Cuarentena** (en **Normaliza**) están disponibles para los operadores.
:::

## Cuándo usar {#quando-usar}

Usa esta página cuando percibas cualquiera de estos escenarios:

- **Los eventos dejaron de llegar a un destino** — por ejemplo, Splunk o Wazuh dejó de recibir alertas, pero la recolección continúa normal.
- **Un destino aparece en rojo en la Salud del Pipeline** — señal de que la entrega a ese destino está bloqueada.
- **La cola de reenvío se está llenando** — los eventos que fallaron al entregarse se están acumulando y pueden llegar a la Cuarentena.

## Paso a paso: ningún evento llega a ningún destino {#passo-a-passo-nenhum-evento-chega-a-nenhum-destino}

Cuando parece que no se está entregando nada, confirma en qué etapa está el problema.

### 1. ¿Se están recolectando los eventos? {#1-os-eventos-estão-sendo-coletados}

Abre el menú **Visión general → Dashboard** y observa los indicadores de eventos normalizados recientes.

- **Hay eventos recientes**: la recolección está funcionando. Pasa al paso 2.
- **Ningún evento reciente**: el problema es de recolección, no de entrega. Verifica la pantalla **Recolecta → Colectores**.

### 2. ¿Cómo están los destinos? {#2-como-estão-os-destinos}

Abre el menú **Visión general → Salud del pipeline** y observa el estado de cada destino:

| Color | Significado | Qué hacer |
|-----|-------------|-------------|
| Verde | Conectado y entregando normalmente. | Nada que hacer. |
| Amarillo | Conectado, pero con lentitud o cola llena. | Síguelo; puede normalizarse solo. Si persiste, consulta la sección del destino más abajo. |
| Rojo | Entrega bloqueada (protección contra destino inestable activada) o fallo crítico. | Ve a la sección del destino específico más abajo. |

### 3. ¿Todos los destinos están en rojo o inactivos? {#3-todos-os-destinos-estão-vermelhos-ou-inativos}

Cuando todos los destinos aparecen con problemas al mismo tiempo, normalmente es un fallo general de entrega, y no de un destino aislado.

- Confirma en el **Dashboard** si los eventos siguen recolectándose y normalizándose.
- Revisa en la **Salud del Pipeline** si la indisponibilidad afecta a todos los destinos o solo a algunos.
- El procesamiento en segundo plano que entrega los eventos lo mantiene el equipo de infraestructura. Si ningún destino está recibiendo eventos y la recolección está normal, habla con el administrador de la plataforma para que verifique el servicio de entrega.

## Un destino específico está fallando {#um-destino-específico-está-falhando}

Cuando solo un destino aparece en rojo en la **Salud del Pipeline** y los demás siguen en verde, el problema está en ese destino. Abre **Enruta → Destinos** (admin) para revisar la configuración y las credenciales del destino afectado.

### Wazuh {#wazuh}

**Síntoma**: el destino Wazuh aparece en rojo; los eventos llegan al pipeline, pero no a Wazuh.

Causas y acciones más comunes:

| Causa probable | Qué hacer |
|----------------|-------------|
| Conexión de red bloqueada entre CentralOps y Wazuh. | Esta conectividad la define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma. |
| Certificado de seguridad inválido o expirado. | Esta configuración la define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma. |
| Wazuh fuera de línea. | Verifica la disponibilidad del propio Wazuh; es un sistema externo a CentralOps. |
| Protección contra destino inestable activada tras varios fallos. | Espera unos segundos: CentralOps intenta reconectarse automáticamente en cuanto el destino vuelve. |

### Splunk {#splunk}

**Síntoma**: eventos cayendo en la cola de reenvío con mensajes como "token inválido" o error 4xx.

| Causa probable | Qué hacer |
|----------------|-------------|
| Token de acceso inválido o expirado (401/403). | Genera un nuevo token en Splunk y actualízalo en la pantalla **Enruta → Destinos** (admin), editando el destino Splunk. |
| Formato de evento rechazado (400). | Verifica el mapeo de ese flujo en **Normaliza → Mapeos**. |
| Splunk sobrecargado (429/503). | Suele normalizarse solo. Si persiste, ajusta el límite de envío del destino en **Enruta → Destinos** (admin). |
| Tiempo de respuesta agotado. | Ajusta el tiempo límite del destino en **Enruta → Destinos** (admin). |

### Elastic, S3, Kafka, Sentinel, OTLP y syslog {#elastic-s3-kafka-sentinel-otlp-e-syslog}

El diagnóstico es similar para los demás destinos:

| Causa probable | Qué hacer |
|----------------|-------------|
| Credenciales inválidas. | Actualiza la credencial del destino en **Enruta → Destinos** (admin). |
| Endpoint no disponible o inaccesible. | Verifica que el servicio de destino esté en línea. La conectividad de red es responsabilidad del equipo de infraestructura. |
| Límite de tasa alcanzado (429/503). | Suele normalizarse solo. Si persiste, ajusta el límite de envío del destino en **Enruta → Destinos** (admin). |
| El recurso de destino no existe (bucket, tópico, índice). | Crea el recurso en el servicio de destino (por ejemplo, el bucket en S3 o el tópico en Kafka) e inténtalo de nuevo. |

## La cola de reenvío se está llenando {#a-fila-de-reenvio-está-enchendo}

Cuando la entrega falla repetidamente, los eventos van a la cola de reenvío y, a continuación, pueden aparecer en **Normaliza → Cuarentena**. Una cola que crece es señal de que algún destino no está aceptando los eventos.

### Diagnóstico {#diagnóstico}

1. Abre **Visión general → Salud del pipeline** e identifica qué destino está en rojo o amarillo.
2. Decide si el fallo es temporal (una inestabilidad de red que se resuelve sola) o permanente (credencial equivocada, recurso inexistente).
3. Abre **Normaliza → Cuarentena** para ver los eventos retenidos y el motivo del fallo de cada uno.

### Acciones {#ações}

- **Fallos concentrados en un destino**: resuelve la causa de ese destino siguiendo la sección [Un destino específico está fallando](#um-destino-específico-está-falhando).
- **Pausar la entrega a un destino problemático** (admin): en **Enruta → Rutas**, desactiva la regla que envía al destino con problemas mientras investigas. Así evitas que la cola siga creciendo.
- **Reprocesar eventos retenidos**: después de corregir la causa, reprocesa los eventos en **Normaliza → Cuarentena**. El reprocesamiento es una acción manual y deliberada: la cola de reenvío existe para investigación, no para repetición automática.

:::caution
La capacidad del procesamiento en segundo plano y los límites de memoria de la cola los define el equipo de infraestructura al momento del deploy. Si la cola crece porque el volumen de eventos es simplemente mayor de lo que la plataforma soporta, habla con el administrador de la plataforma.
:::

## Un evento en la cola de reenvío con error {#um-evento-na-fila-de-reenvio-com-erro}

Abre **Normaliza → Cuarentena** para ver el motivo del fallo de cada evento retenido. Los motivos más comunes y qué hacer:

| Mensaje | Causa | Qué hacer |
|----------|-------|-------------|
| Conexión rechazada | Destino fuera de línea | Verifica la disponibilidad del servicio de destino. |
| 401 / 403 | Credencial inválida | Genera una nueva credencial y actualiza el destino en **Enruta → Destinos** (admin). |
| 400 (solicitud inválida) | Formato del evento rechazado | Revisa el mapeo en **Normaliza → Mapeos**. |
| 429 / 503 | Destino sobrecargado | Espera; suele normalizarse. Si persiste, ajusta el límite de envío del destino. |
| Recurso no encontrado (bucket / tópico) | El recurso no existe en el destino | Crea el recurso en el servicio de destino. |
| Tiempo agotado | Destino lento | Ajusta el tiempo límite del destino en **Enruta → Destinos** (admin). |
| Protección contra destino inestable activada | Varios fallos seguidos | Espera la reconexión automática o corrige la causa raíz en el destino. |

Después de resolver la causa, reprocesa los eventos directamente en la pantalla **Normaliza → Cuarentena**.

## Cómo funciona la entrega {#como-funciona-a-entrega}

Entender el camino del evento ayuda a saber dónde mirar cuando algo falla.

1. **Recolecta** — CentralOps extrae los datos de las fuentes configuradas (Sophos Central, Wazuh, etc.).
2. **Normalización** — el evento se convierte al formato estándar (OCSF).
3. **Enrutamiento** — CentralOps evalúa las reglas de enrutamiento, en orden, y usa la primera que coincide.
4. **Envío simultáneo a varios destinos** — el mismo evento se envía a todos los destinos de la regla.
5. **Entrega** — el procesamiento en segundo plano entrega el evento a cada destino, con reintentos y protección contra destino inestable.
6. **Cola de reenvío** — si la entrega falla incluso después de los intentos, el evento queda retenido para revisión manual en **Normaliza → Cuarentena**.

### Protección contra destino inestable {#proteção-contra-destino-instável}

Si un destino falla varias veces seguidas, CentralOps interrumpe temporalmente los envíos hacia él, para no acumular fallos. Tras un corto intervalo, la plataforma intenta reconectarse automáticamente. El estado de cada destino es visible en **Visión general → Salud del pipeline**.

## Antes de agregar un nuevo destino {#antes-de-adicionar-um-novo-destino}

Antes de poner un destino nuevo en producción, confirma desde la interfaz:

- [ ] **Visión general → Salud del pipeline** muestra los destinos existentes en verde o amarillo.
- [ ] **Normaliza → Cuarentena** no está acumulando eventos nuevos.
- [ ] Un evento de prueba llegó al menos a un destino.

## Próximos pasos {#próximos-passos}

- **¿Evento en cuarentena?** Consulta [Cuarentena](../operations/quarantine.md).
- **¿La recolección se detuvo?** Consulta [Colectores](../pipelines/collectors.md).
- **¿Configurar un destino?** Consulta [Destinos](../outputs/destinations.md).
- **¿Configurar una regla de enrutamiento?** Consulta [Enrutamiento](../outputs/routing.md).
