---
sidebar_position: 1
title: Visión general de integraciones
description: Qué son las integraciones en CentralOps, qué plataformas de recolección y destinos se admiten, cómo seguir la salud y qué hacer cuando una se pone roja.
---

# Visión general de integraciones

Una **integración** conecta CentralOps a una plataforma de seguridad para recolectar eventos automáticamente, normalizarlos en un formato único y reenviarlos a uno o más destinos. Así reúnes datos de proveedores distintos en un solo lugar, sin quedar atado a un único SIEM.

## Cuándo usarla {#quando-usar}

- **Centralizar alertas de EDR/XDR.** Usas Sophos Central, Microsoft Defender o CrowdStrike para la protección de endpoints y quieres que las detecciones lleguen al mismo lugar donde investigas el resto del entorno.
- **Traer eventos de identidad y auditoría de nube.** Recolectas logs de sign-in (Entra ID, Okta) y eventos de API (AWS CloudTrail) para correlacionarlos con las alertas de seguridad.
- **Traer alertas de tu SIEM Wazuh para un análisis unificado.** Quieres extraer alertas de Wazuh por severidad u origen y cruzarlas con los demás eventos recolectados.
- **Enviar el mismo evento a varios lugares.** Necesitas que un evento normalizado llegue completo a tu data lake (para retención) y reducido al SIEM (para detección), sin duplicar el trabajo de recolección.

## Plataformas de recolección admitidas {#plataformas-de-coleta-suportadas}

Estas son las plataformas de las que CentralOps recolecta eventos hoy:

| Proveedor | Categoría | Qué recolecta |
| --- | --- | --- |
| Sophos (Central / MDR) | EDR / XDR | Alertas, casos y detecciones (incluye modo Partner/MSSP) |
| Microsoft Defender | EDR / XDR | Incidentes y alertas (Graph Security API) |
| CrowdStrike Falcon | EDR / XDR | Detecciones/alertas (Alerts API v2) |
| SEGARK EDR | EDR / XDR | Detecciones (proceso, archivo, MITRE ATT&CK, veredicto, ML) y telemetría de endpoint (procesos, archivos, conexiones, DNS) por la API de recolección para SIEM de la plataforma |
| NinjaOne | RMM | Actividades y alertas de endpoints |
| Microsoft Entra ID | Identity | Sign-in logs y directory audit (Microsoft Graph) |
| Okta | Identity | System Log (inicios de sesión, MFA, lifecycle de identidad) |
| AWS CloudTrail | Cloud-audit | Eventos de API/management (polling del bucket S3) |
| AWS CloudWatch Logs | Cloud-audit | Eventos de un log group (FilterLogEvents) |
| Google Cloud (Pub/Sub) | Cloud-audit | Cloud Audit Logs (IAM, login de Workspace), audit de GKE y auditoría de Cloud SQL MySQL |
| Microsoft Azure | Cloud-audit | Activity Log, sign-ins de Entra ID (incluidos los no interactivos) y resource logs (Key Vault, AKS, Azure SQL, Storage), leídos de un Log Analytics workspace o de Event Hubs |
| Akamai App & API Protector (WAF) | Red / Firewall | Eventos de seguridad del WAF por la SIEM API (reglas disparadas, deny/alert, IP/geo, solicitud HTTP) |
| Cloudflare (WAF y seguridad) | Red / Firewall | Eventos de seguridad de las zonas por la GraphQL Analytics API (WAF, reglas de firewall, rate limiting, bots; acción aplicada, regla, IP real del cliente, geo, solicitud HTTP) |
| Google Workspace | Identity | Reports API (login, 2SV, Admin console, OAuth, SAML, grupos, dispositivos, reglas/DLP) y alertas del Alert Center |
| Microsoft 365 | Cloud-audit | Auditoría unificada (Management Activity API): logons y admin de Entra, reglas/acceso de buzón de Exchange, archivos y uso compartido en SharePoint/OneDrive, Teams y DLP |
| Veeam Backup & Replication | Backup | Sesiones de job (backup, réplica, restore) |
| Vicarius vRx | Vulnerabilidades / Patch | CVEs detectadas y mitigadas (con CVSS y sensibilidad), abuso de memoria de proceso, resultado de las tareas de patch/script por activo e inventario de activos |
| Wazuh | SIEM | Detecciones del Indexer (`wazuh-alerts-*`) |
| Fortinet FortiGate | Red / Firewall | Logs de tráfico/UTM por syslog (fuente **push**) |
| Kaspersky | EDR / XDR | Eventos de Security Center y de la consola en la nube por syslog (fuente **push**, con la Fuente genérica) |
| Windows Event Log | Endpoint / OS | Eventos de seguridad por WEC/WEF (fuente **push**) |

Las fuentes marcadas como **push** no tienen API de recolección: *empujan* los datos hacia CentralOps por syslog o por HTTPS. La configuración es distinta de las demás: mira [Receptor syslog](./syslog-receiver.md), [Agente de recolección](./collection-agent.md) e [Ingesta push](./push-ingestion.md).

Para configurar cualquiera de ellas, abre el menú **Recolecta -> Integraciones**, haz clic en "Crear integración" y elige el proveedor deseado. Encontrarás las guías de cada uno en la sección [Proveedores admitidos](./adding-new-vendor.md). Varias tienen páginas propias de configuración:

- [Integración Sophos](./sophos.md)
- [Integración Wazuh](./wazuh.md)
- [Integración CrowdStrike](./crowdstrike.md)
- [Integración Microsoft Defender](./microsoft-defender.md)
- [Integración SEGARK EDR](./segark-edr.md)
- [Integración Google Cloud (Pub/Sub)](./google-cloud.md)
- [Integración Microsoft Azure](./microsoft-azure.md)
- [Integración Akamai (WAF)](./akamai.md)
- [Integración Cloudflare (WAF y seguridad)](./cloudflare.md)
- [Integración Google Workspace](./google-workspace.md)
- [Integración Microsoft 365](./microsoft-365.md)
- [AWS: dar acceso a CentralOps (rol de servicio y permisos mínimos)](./aws-acesso)
- [Integración AWS CloudTrail](./aws-cloudtrail)
- [Integración AWS CloudWatch Logs](./aws-cloudwatch)
- [Integración AWS WAF](./aws-waf)
- [AWS Security Hub y GuardDuty](./aws-findings)
- [AWS vía Firehose (push)](./aws-firehose)
- [Integración Microsoft Entra ID](./microsoft-entra-id.md)
- [Integración Okta](./okta.md)
- [Integración NinjaOne](./ninjaone.md)
- [Integración Veeam Backup & Replication](./veeam.md)
- [Integración Vicarius vRx](./vicarius-vrx.md)
- [Kaspersky (syslog)](./kaspersky.md)
- [Agente de recolección (syslog de otra red)](./collection-agent.md)
- [Ingesta push (FortiGate, Windows Event Log)](./push-ingestion.md)

## Adónde van los eventos (destinos) {#para-onde-os-eventos-vão-destinos}

Después de recolectados y normalizados, los eventos se reenvían a uno o más **destinos**. CentralOps ya viene con soporte para:

| Destino | Para qué sirve |
| --- | --- |
| Syslog (RFC 3164 y 5424) | Reenviar eventos a SIEMs y recolectores que reciben syslog. |
| JSONL (archivo) | Generar archivos de eventos línea a línea, para archivado o ingesta posterior. |
| Splunk HEC | Enviar eventos a Splunk. |
| Elasticsearch / OpenSearch | Indexar eventos en Elasticsearch u OpenSearch (API `_bulk`). |
| ClickHouse | Insertar eventos en una base analítica columnar de alto volumen. |
| CrowdStrike Falcon Next-Gen SIEM | Reenviar eventos a Falcon NG-SIEM (conector HEC). |
| CrowdStrike Falcon LogScale | Reenviar eventos a Falcon LogScale (ex-Humio). |
| Amazon S3 | Almacenar eventos en un bucket de objetos (data lake). |
| Microsoft Sentinel | Reenviar eventos al SIEM de Microsoft. |
| Kafka | Publicar eventos en un tópico Kafka. |
| OTLP | Exportar eventos en el estándar OpenTelemetry. |
| Webhook genérico | Enviar eventos vía HTTP POST a cualquier endpoint (SOAR, automatización, integraciones ad-hoc). |
| Datadog (Logs) | Reenviar eventos a Datadog Logs (observabilidad). |
| Google SecOps (Chronicle) | Enviar eventos al SIEM de Google (Chronicle/SecOps). |
| Amazon Security Lake | Grabar eventos en Parquet OCSF en el data lake de seguridad de AWS. |

La creación y el mantenimiento de los destinos están disponibles para el administrador en el menú **Enruta -> Destinos**. Para detalles de cada destino, mira [Destinos](../outputs/destinations.md).

## Capacidades de consulta (Query) {#capacidades-de-consulta-query}

Algunas plataformas de recolección y de datos te permiten ejecutar búsquedas en tiempo real o históricas sin necesidad de recolectar todo de antemano. Cada proveedor tiene un dialecto propio:

| Proveedor | Dialecto | Qué permite |
| --- | --- | --- |
| CrowdStrike Falcon | FQL | Buscar alertas en vivo usando la sintaxis de query de CrowdStrike (Falcon Query Language) |
| Microsoft Defender | KQL | Advanced hunting: consultar eventos de seguridad con Kusto Query Language (KQL) |
| Sophos (XDR) | XDR Data Lake | Consultar el data lake histórico (últimos 30 días) con filtros estructurados |
| Wazuh | Opensearch DSL | Buscar alertas en el índice de Wazuh usando Opensearch Query DSL |
| Lake (S3) | Lake Filter | Consultar eventos ya almacenados en el data lake de seguridad (S3 o AWS Security Lake) con filtros estructurados |

**Lake no es una plataforma de recolección**: es un destino consultable. Si configuraste CentralOps para almacenar eventos en S3 o AWS Security Lake (vía destino), después puedes buscarlos en el lugar donde están, sin reingerir.

Para ejecutar una búsqueda federada, abre **Detecta -> Búsqueda federada**. Cada integración con capacidad de query muestra los dialectos admitidos. Para ver el catálogo completo de dialectos y ventanas de tiempo, usa **Integración -> Capacidades de consulta** o navega a la página de la integración específica:

- [Integración CrowdStrike](./crowdstrike.md)
- [Integración Microsoft Defender](./microsoft-defender.md)

## Cómo se distribuyen los eventos {#como-os-eventos-são-distribuídos}

El administrador define **rutas** que deciden a qué destinos va cada evento:

- **Condiciones y prioridad**: cada ruta tiene una condición y una prioridad. El evento sigue la primera ruta cuya condición coincide.
- **Envío simultáneo a varios destinos**: una misma ruta puede entregar el evento a más de un destino al mismo tiempo.
- **Eliminación de datos personales (PII) por ruta**: el mismo evento puede llegar completo a un destino y con los datos personales eliminados en otro.
- **Migración gradual entre destinos**: puedes liberar una ruta poco a poco para hacer un corte controlado de un SIEM a otro.

La configuración de rutas está en el menú **Enruta -> Rutas** (solo administrador). Para detalles, mira [Enrutamiento](../outputs/routing.md) y [Eliminación de PII](../outputs/pii-redaction.md).

## Qué ocurre después de crear una integración {#o-que-acontece-depois-de-criar-uma-integração}

No necesitas seguir nada manualmente: CentralOps se ocupa de la recolección en segundo plano. El flujo, desde el punto de vista de quien opera, es este:

1. **Creas la integración e informas las credenciales.** CentralOps prueba la conexión al instante. Si las credenciales son correctas, la integración queda **activa**; si hay un error, queda en estado de error y muestra el mensaje de lo que falló.
2. **La recolección empieza automáticamente.** A partir de ahí, CentralOps extrae nuevos eventos a intervalos regulares (típicamente cada pocos minutos), sin que tengas que activar nada. Los eventos repetidos se descartan, así que la misma alerta no aparece dos veces.
3. **Los eventos se normalizan.** Cada evento recolectado se convierte al formato estándar de CentralOps. Si algún evento no se puede convertir (por ejemplo, un formato inesperado), va a la **Cuarentena**, donde puede revisarse y reprocesarse.
4. **Los eventos se entregan a los destinos.** Según las rutas definidas, cada evento se envía a uno o más destinos, con o sin eliminación de datos personales.
5. **Sigues el resultado en la interfaz.** La salud de la recolección es visible en la propia pantalla de Integraciones, y el volumen por fuente en **Visión general -> Salud del pipeline**. Los eventos en sí aparecen en el destino al que fueron enrutados.

Para seguir la etapa de normalización y la entrega, usa también **Visión general -> Salud del pipeline** y **Normaliza -> Cuarentena**.

## Seguir la salud de una integración {#acompanhar-a-saúde-de-uma-integração}

Cada integración de recolección muestra un indicador de salud:

| Indicador | Significado |
|-----------|-------------|
| Verde | Recolección activa, última ejecución reciente, sin errores. |
| Amarillo | Recolección más lenta o errores esporádicos (generalmente límite de solicitudes del proveedor). |
| Rojo | Recolección detenida hace varios minutos o error crítico (por ejemplo, credencial inválida). |

Para ver el indicador y el último error, abre el menú **Recolecta -> Integraciones** y haz clic en la integración.

## Qué puede hacer cada perfil {#o-que-cada-perfil-pode-fazer}

| Acción | Quién puede |
|------|-----------|
| Ver la lista de integraciones, la salud y la última recolección | Todos los perfiles |
| Pausar y reanudar la recolección, probar la conexión | Operador o superior |
| Editar mapeos y reprocesar eventos | Ingeniero o superior |
| Crear y editar destinos y rutas | Administrador |
| Crear integración, editar credenciales, eliminar integración y ajustar el intervalo de recolección | Administrador |

## Sobre las credenciales {#sobre-as-credenciais}

Las credenciales que informas se guardan de forma segura:

- Se **cifran** al almacenarse.
- **Nunca se muestran de vuelta** en la interfaz.
- Cuando la plataforma usa tokens que vencen, CentralOps los renueva solo.

Para cambiar una credencial (por ejemplo, un nuevo secreto de Sophos) sin interrumpir la recolección:

1. Abre el menú **Recolecta -> Integraciones** y haz clic en la integración.
2. Usa la opción de editar credenciales.
3. Informa el nuevo secreto y guarda.
4. CentralOps valida y reemplaza la credencial si es correcta.

## Cuando una integración se pone roja {#quando-uma-integração-fica-vermelha}

1. Haz clic en la integración y mira el mensaje del último error.
2. Usa el botón de probar la conexión para confirmar si el problema persiste.
3. Si la causa es una credencial vencida, actualízala con la opción de editar credenciales.
4. Si es un límite de solicitudes del proveedor, aumenta el intervalo de recolección.
5. Si el proveedor no está disponible, espera el restablecimiento o contacta al soporte del proveedor.

## Próximos pasos {#próximos-passos}

- **¿Conectar un proveedor?** Abre **Recolecta -> Integraciones** y haz clic en "Crear integración". Todos los proveedores admitidos aparecen allí.
- **¿Ver la guía de configuración de Sophos?** Mira [Integración Sophos](./sophos.md).
- **¿Ver la guía de configuración de Wazuh?** Mira [Integración Wazuh](./wazuh.md).
- **¿Entender los destinos?** Mira [Destinos](../outputs/destinations.md).
- **¿Configurar el enrutamiento de eventos?** Mira [Enrutamiento](../outputs/routing.md).
- **¿Solicitar un nuevo proveedor o destino?** Mira [Proveedores admitidos y cómo solicitar uno nuevo](./adding-new-vendor.md).
