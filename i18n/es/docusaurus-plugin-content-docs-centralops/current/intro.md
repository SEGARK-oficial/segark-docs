---
sidebar_position: 0
slug: /
title: CentralOps, el motor de SEGARK Pipeline
sidebar_label: CentralOps
description: CentralOps, el motor open source de SEGARK Pipeline, recolecta la telemetría de tus proveedores de seguridad, la estandariza en un formato único y la entrega a varios destinos, con cada cliente aislado.
---

# CentralOps, el motor de SEGARK Pipeline

**Plataforma de datos de seguridad para SOCs y MSSPs que operan varios vendors al mismo tiempo.**

CentralOps reúne los eventos de seguridad de tus vendors (como Sophos Central/XDR y Wazuh), los estandariza todos en un formato único y consistente, decide por regla a dónde va cada evento y entrega simultáneamente a varios destinos (Wazuh, Splunk, Elastic, S3, Microsoft Sentinel, Kafka, syslog y otros). Todo se hace desde la interfaz web: no necesitas terminal, código ni archivos de configuración.

La plataforma fue pensada para el día a día de quien opera muchos clientes con productos diferentes: cada cliente queda aislado, las alertas llegan ya estandarizadas, y hay herramientas para investigar, responder y auditar, tanto para analistas como para administradores.

## Cuándo usarlo {#quando-usar}

- **Recibir alertas de vendors diferentes en un solo lugar** — operas Sophos y Wazuh (y otros), pero no quieres abrir varias consolas. CentralOps recolecta y estandariza todo en un formato único, entrega a tus destinos, y las detecciones que genera quedan en **Detecta -> Detecciones**.
- **Enviar el mismo evento a más de un destino** — el equipo de detección necesita los eventos en el SIEM, pero el equipo de compliance quiere una copia archivada en un data lake. El administrador configura las dos entregas y cada destino recibe su versión (por ejemplo, la del SIEM con datos personales enmascarados).
- **Investigar un incidente con contexto** — durante un caso, el analista abre **Detecta -> Detecciones** para ver qué se disparó, y busca los eventos en el destino al que fueron entregados, ya en el mismo esquema, sin necesidad de traducir campos entre fabricantes. Con la edición Enterprise, **Detecta -> Búsqueda federada** consulta los destinos sin mover el dato.
- **Operar varios clientes con aislamiento** — en un MSSP, cada organización ve solo sus propios datos, y el administrador gestiona clientes, integraciones y políticas desde la misma interfaz.

## Para quién es {#para-quem-é}

| Perfil | Qué hace en CentralOps |
| --- | --- |
| **MSSPs y MDRs** | Operan decenas a cientos de clientes con vendors variados, cada uno aislado. |
| **Analistas de SOC** | Priorizan alertas críticas, investigan con contexto y trabajan con un formato de evento consistente. |
| **Ingenieros de seguridad** | Ajustan cómo se estandarizan los campos de cada vendor, con versionado y pruebas antes de publicar. |
| **Administradores** | Configuran destinos, reglas de enrutamiento, retención y el enmascaramiento de datos personales por organización. |

## Primeros pasos {#primeiros-passos}

CentralOps es un servicio al que se accede desde el navegador: no hay nada que instalar en tu máquina. Pide la dirección de acceso y el inicio de sesión al administrador de la plataforma.

1. **Inicia sesión** en la dirección de tu plataforma.
2. **Conoce el panel** en **Visión general -> Dashboard**: es tu vista general de lo que está entrando y de cómo se comporta el pipeline.
3. **Revisa las integraciones** en **Recolecta -> Integraciones**: aquí aparecen los vendors conectados y la salud de cada recolección.
4. **Investiga** en **Detecta -> Detecciones**, donde están las detecciones generadas por reglas. Los eventos en sí se buscan en el destino que los recibió.

## Qué hace la plataforma {#o-que-a-plataforma-faz}

- **Varios vendors en una sola plataforma** — los eventos de cada fabricante llegan al mismo lugar. Para conectar un nuevo vendor, el administrador usa el catálogo de integraciones en la propia interfaz; no hace falta programar nada.
- **Eventos estandarizados** — cada vendor describe los mismos datos de una forma diferente; CentralOps convierte todo a un formato único, para que un campo (por ejemplo, "dirección de origen") signifique siempre lo mismo, venga de donde venga. Ese mapeo se configura con el editor de mapeo en la pantalla **Normaliza -> Mapeos**, con versiones, comparación entre versiones, prueba previa y posibilidad de volver atrás.
- **Aislamiento por cliente** — en entornos multi-tenant, cada organización ve solo sus propios eventos. Los clientes nuevos pueden detectarse automáticamente y solo entran tras la aprobación de una persona.
- **Cuarentena de eventos con problemas** — los eventos que llegan fuera de lo esperado no se descartan en silencio: quedan en la pantalla **Normaliza -> Cuarentena**, con el motivo del problema, y pueden reprocesarse después de corregir el mapeo.
- **Campos nuevos detectados (drift)** — cuando un vendor empieza a enviar campos que aún no están mapeados, aparecen en **Normaliza -> Drift** para que los revises e incorpores, sin perder información.
- **Entrega a varios destinos** — el administrador define, en **Enruta -> Rutas**, reglas que deciden a dónde va cada evento, y en **Enruta -> Destinos** cuáles son esos destinos (Wazuh, Splunk, Elastic, S3, Microsoft Sentinel, Kafka, syslog y otros). Un mismo evento puede enviarse a varios destinos al mismo tiempo. Un evento sin ruta que coincida va al destino de fallback, si hay uno configurado, o a la DLQ: queda retenido y reproducible, nunca descartado en silencio.
- **Enmascaramiento de datos personales por destino** — los datos sensibles (como e-mail, IP y teléfono) pueden enmascararse antes de la entrega, y cada destino puede recibir una versión diferente (por ejemplo, el SIEM recibe la versión enmascarada y el data lake la versión completa).
- **Seguimiento de la salud del pipeline** — en **Visión general -> Salud del pipeline** ves si la recolección, la estandarización y la entrega están fluyendo bien. Cuando un destino se vuelve inestable, la plataforma se protege y retiene los envíos hacia él hasta que se recupere; los eventos pendientes entran en una cola de reenvío y se entregan automáticamente después.
- **Investigación** — consulta detecciones en **Detecta -> Detecciones**, mantén el catálogo de consultas curadas en **Detecta -> Queries guardadas** y revisa lo que ya pasó en **Visión general -> Historial**. La búsqueda del evento en sí ocurre en el destino.
- **Auditoría completa** — quién hizo qué y cuándo, con una traza exportable para fines de conformidad.

## Cómo fluyen los datos {#como-os-dados-fluem}

A alto nivel, todo evento recorre cuatro etapas dentro de CentralOps:

**Recolecta** → **Estandarización** → **Enrutamiento** → **Entrega**

1. **Recolecta** — la plataforma busca los eventos en las integraciones de tus vendors.
2. **Estandarización** — cada evento se convierte al formato único; lo que no encaja va a la cuarentena.
3. **Enrutamiento** — las reglas deciden a qué destinos debe ir el evento.
4. **Entrega** — el evento se envía simultáneamente a los destinos elegidos, con el enmascaramiento de datos personales aplicado según cada ruta.

> Las reglas de enrutamiento, los destinos y el flujo de datos en tiempo real solo aparecen para administradores, en los respectivos ítems del grupo **Enruta**.

## Más información {#saiba-mais}

- **[Estandarización de eventos](./normalization/overview.md)** — cómo configurar y versionar los mapeos.
- **[Enrutamiento y Destinos](./outputs/routing.md)** — cómo definir a dónde van los eventos y el enmascaramiento de datos personales.
- **[Historial de actualizaciones](changelog.md)** — qué cambió en cada versión.

Algunas configuraciones de infraestructura las define el equipo de infraestructura al momento del deploy. Si necesitas cambiarlas, habla con el administrador de la plataforma.
