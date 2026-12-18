---
sidebar_position: 100
title: Vendors soportados y cómo solicitar uno nuevo
description: Consulta qué vendors de entrada y destinos de salida ya soporta CentralOps, cómo verificarlo en la interfaz y cómo solicitar la incorporación de uno nuevo.
---

# Vendors soportados y cómo solicitar uno nuevo

En CentralOps, un **vendor** es el origen de tus datos (la plataforma de donde se recolectan los eventos, como un EDR, firewall o servicio de nube) y un **destino** es a donde se entregan los eventos normalizados (un SIEM, data lake o herramienta de análisis). Esta página muestra lo que ya está disponible en la plataforma y cómo pedir la incorporación de algo nuevo.

Los vendors y destinos los agrega el **equipo de la plataforma**. No necesitas programar ni tocar servidores: todo lo que está disponible aparece automáticamente en las pantallas de creación, listo para que lo conectes desde la interfaz.

## Cuándo usar {#quando-usar}

- **Onboarding de un nuevo cliente o entorno**: necesitas saber si el EDR/firewall del cliente ya está soportado antes de prometer la recolección; consulta la lista de vendors disponibles en esta página o directamente en la pantalla de creación de integración.
- **Encaminar eventos a una nueva herramienta**: el SOC decidió enviar las alertas normalizadas a un data lake o a un SIEM adicional; verifica si el destino ya existe y, si no existe, solicita la incorporación.
- **Evaluar la plataforma**: durante una POC, quieres confirmar de antemano qué orígenes y destinos están cubiertos para dimensionar el trabajo de integración.

## Cómo verificar lo que ya está disponible {#como-verificar-o-que-já-está-disponível}

La lista viva y siempre actualizada está en la propia interfaz: refleja exactamente lo que soporta tu instancia:

| Qué quieres ver | Dónde mirar en la interfaz |
| --- | --- |
| Vendors de **entrada** (orígenes de recolección) | Menú **Recolecta -> Integraciones**, al crear una nueva integración: la lista de plataformas disponibles aparece para elegir. |
| **Destinos** de salida (a dónde van los eventos) | Menú **Enruta -> Destinos** (solo administradores), al crear un nuevo destino: los tipos disponibles aparecen para elegir. |

Si un vendor o destino aparece en esas pantallas, está listo para usar: basta configurarlo siguiendo la guía de la integración correspondiente.

## Vendors de entrada ya soportados {#vendors-de-entrada-já-suportados}

Plataformas de origen que el equipo ya integró. La lista puede crecer; consulta siempre la pantalla **Recolecta -> Integraciones** para ver lo que está disponible en tu instancia.

| Vendor | Categoría | Qué recolecta |
| --- | --- | --- |
| Sophos (Central / MDR) | EDR / XDR | Alertas, casos y detecciones (incluye modo Partner/MSSP) |
| Microsoft Defender | EDR / XDR | Incidentes y alertas (Graph Security API) |
| CrowdStrike Falcon | EDR / XDR | Detecciones/alertas (Alerts API v2) |
| SEGARK EDR | EDR / XDR | Detecciones (proceso, archivo, MITRE ATT&CK, veredicto, ML) y telemetría de endpoint (procesos, archivos, conexiones, DNS) por la API de recolección para SIEM de la plataforma |
| NinjaOne | RMM | Actividades y alertas de endpoints |
| Microsoft Entra ID | Identity | Sign-in logs y directory audit (Microsoft Graph) |
| Okta | Identity | System Log (inicios de sesión, MFA, lifecycle de identidad) |
| AWS CloudTrail | Cloud-audit | Eventos de API/management (polling del bucket S3) |
| Google Cloud (Pub/Sub) | Cloud-audit | Cloud Audit Logs (IAM, login de Workspace), audit de GKE y auditoría de Cloud SQL MySQL |
| Microsoft Azure | Cloud-audit | Activity Log, sign-ins de Entra ID (incluidos los no interactivos) y resource logs (Key Vault, AKS, Azure SQL, Storage), leídos de un Log Analytics workspace o de Event Hubs |
| Akamai App & API Protector (WAF) | Red / Firewall | Eventos de seguridad del WAF por la SIEM API (reglas disparadas, deny/alert, IP/geo, solicitud HTTP) |
| Cloudflare (WAF y seguridad) | Red / Firewall | Eventos de seguridad de las zonas por la GraphQL Analytics API (WAF, reglas de firewall, rate limiting, bots; acción aplicada, regla, IP real del cliente, geo, solicitud HTTP) |
| Google Workspace | Identity | Reports API (login, 2SV, Admin console, OAuth, SAML, grupos, dispositivos, reglas/DLP) y alertas del Alert Center |
| Microsoft 365 | Cloud-audit | Auditoría unificada (Management Activity API): logons y admin de Entra, reglas/acceso de buzón de Exchange, archivos y uso compartido en SharePoint/OneDrive, Teams y DLP |
| Wazuh | SIEM | Detecciones del Indexer (`wazuh-alerts-*`) |

Para conectar cualquiera de ellos, sigue la guía [Visión general de integraciones](./overview.md), que explica el paso a paso en la interfaz.

## Destinos de salida ya soportados {#destinos-de-saída-já-suportados}

A dónde CentralOps entrega los eventos normalizados. Un mismo evento puede ir a varios destinos al mismo tiempo (envío simultáneo a varios destinos), según las reglas definidas en **Enruta -> Rutas**.

| Destino | Para qué sirve |
| --- | --- |
| Syslog (RFC 3164 y 5424) | Encaminar eventos a SIEMs y colectores que reciben syslog. |
| JSONL (archivo) | Generar archivos de eventos línea a línea, para archivo o ingesta posterior. |
| Splunk HEC | Enviar eventos a Splunk. |
| Elastic (Bulk) | Indexar eventos en Elasticsearch. |
| Amazon S3 | Almacenar eventos en un bucket de objetos (data lake). |
| Microsoft Sentinel | Encaminar eventos al SIEM de Microsoft. |
| Kafka | Publicar eventos en un tópico Kafka. |
| OTLP | Exportar eventos en el estándar OpenTelemetry. |
| Webhook genérico | Enviar eventos por HTTP POST a cualquier endpoint (SOAR, automatización, integraciones ad-hoc). |
| Datadog (Logs) | Encaminar eventos a Datadog Logs (observabilidad). |
| Google SecOps (Chronicle) | Enviar eventos al SIEM de Google (Chronicle/SecOps). |
| Amazon Security Lake | Escribir eventos en Parquet OCSF en el data lake de seguridad de AWS. |

La configuración de cada destino se hace desde la interfaz, en **Enruta -> Destinos** (solo administradores). Después de crear el destino, lo utilizas en las reglas de **Enruta -> Rutas**. Consulta la guía de [Enrutamiento](../outputs/routing.md) para definir quién recibe qué eventos.

## Cómo solicitar un nuevo vendor o destino {#como-solicitar-um-novo-vendor-ou-destino}

Si el origen o el destino que necesitas **no aparece** en las pantallas anteriores, la incorporación la hace el equipo de la plataforma. No puedes (ni necesitas) agregarlo por tu cuenta.

Para acelerar la atención, al abrir la solicitud informa:

1. **Nombre del producto/servicio** y fabricante (por ejemplo, "EDR del fabricante X", "SIEM Y").
2. **Tipo**: ¿es un **origen** (de donde queremos recolectar eventos) o un **destino** (a donde queremos enviar eventos)?
3. **Tipos de evento** que importan (alertas, detecciones, logs de autenticación, etc.).
4. **Cómo la plataforma pone a disposición los datos**: API, syslog, exportación a un bucket, etc., si lo sabes.
5. **Cómo obtienes credenciales/acceso** en esa plataforma (clave de API, token, cuenta de servicio).
6. **Volumen y urgencia** estimados, para ayudar a priorizar.

Envía esa información por el canal de soporte acordado con tu organización (ticket de soporte o contacto directo con el administrador de la plataforma). El equipo evalúa la viabilidad, implementa la integración y, cuando esté lista, pasa a aparecer automáticamente en las pantallas de creación, sin ninguna acción adicional de tu parte.

## Preguntas frecuentes {#perguntas-frequentes}

**¿Necesito instalar algo o ejecutar comandos para que aparezca un nuevo vendor?**
No. Toda la habilitación la hace el equipo de la plataforma al momento del despliegue. Cuando un vendor o destino queda disponible, aparece solo en las pantallas **Recolecta -> Integraciones** y **Enruta -> Destinos**.

**¿Puedo definir cómo se conecta el destino (puerto, TLS, tamaño de lote)?**
Los parámetros que puedes ajustar aparecen en el formulario de creación del destino, en **Enruta -> Destinos**. Los ajustes de infraestructura más profundos los define el equipo de infraestructura al momento del deploy. Si necesitas cambiarlos, habla con el administrador de la plataforma.

**¿Un destino inestable tumbará la entrega a los demás?**
No. La plataforma tiene protección contra destino inestable: si un destino queda no disponible, los eventos se guardan en una cola de reenvío y los demás destinos siguen recibiendo normalmente. Sigues el estado de la entrega en **Visión general -> Salud del pipeline**.

## Dónde continuar {#onde-continuar}

- [Visión general de integraciones](./overview.md) — cómo conectar un vendor ya soportado.
- [Enrutamiento](../outputs/routing.md) — definir qué destinos reciben qué eventos.
- Pantallas de operación: **Recolecta -> Integraciones**, **Enruta -> Destinos** y **Enruta -> Rutas** (las dos últimas solo para administradores).
