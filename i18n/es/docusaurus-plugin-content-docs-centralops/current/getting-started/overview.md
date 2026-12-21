---
sidebar_position: 1
title: Visión general · CentralOps
sidebar_label: Visión general
description: "Qué es CentralOps: recolecta alertas de Sophos, Defender, NinjaOne y Wazuh, normaliza los campos y los entrega a destinos como Splunk, Elastic y Sentinel."
---

# Visión general

**CentralOps reúne las alertas de varias herramientas de seguridad en un solo lugar, estandariza los campos y entrega cada evento a los destinos que elijas.**

Si operas varios clientes o tienes Sophos, Defender, NinjaOne y Wazuh en consolas separadas, cada uno llega en un formato diferente, con su propia nomenclatura. CentralOps recolecta todo, normaliza los campos a un formato común y reenvía los eventos a los destinos correctos (por ejemplo Wazuh, Splunk, Elastic, S3, Microsoft Sentinel o Kafka), sin que tengas que tratar cada fuente a mano.

La operación se realiza 100 % desde la interfaz web. El onboarding de nuevos clientes pasa por aprobación humana, los datos de cada organización quedan aislados, las reglas de normalización quedan versionadas (con comparación, prueba y vuelta a una versión anterior) y cada evento puede enviarse a varios destinos al mismo tiempo.

## Cuándo usarlo {#quando-usar}

- **Consolidar alertas de proveedores diferentes** — recibes alertas de Sophos, Defender y Wazuh en formatos distintos y quieres todas en el mismo panel, con campos comparables, para un triaje unificado.
- **Atender a varios clientes (MSSP)** — cada cliente queda en una organización separada, con sus propias alertas, integraciones y usuarios, sin mezclar los datos de un cliente con los de otro.
- **Entregar los eventos a más de un destino** — necesitas que la misma alerta llegue al SIEM del cliente y, al mismo tiempo, a un data lake para retención prolongada, sin montar pipelines paralelos.

## Cómo fluyen los datos {#como-os-dados-fluem}

1. **Recolecta** — los Collectors obtienen los eventos de las herramientas conectadas en intervalos cortos, respetando los límites de cada proveedor y descartando automáticamente los eventos duplicados.
2. **Normalización** — el sistema convierte los campos de cada proveedor a un formato común. Por ejemplo, un nivel de severidad numérico de un proveedor pasa a aparecer como `high` en el formato estandarizado.
3. **Cuarentena** — los eventos que no pasan la validación quedan retenidos en la cola de Cuarentena. Revisas el motivo, ajustas la regla de normalización y reprocesas el evento desde la pantalla de Cuarentena.
4. **Campos nuevos detectados** — cuando un proveedor empieza a enviar un campo que aún no estaba previsto, la plataforma lo señala para que no pierdas información sin darte cuenta.
5. **Enrutamiento y entrega** — cada evento se evalúa contra tus reglas y se envía, al mismo tiempo, a los destinos definidos. El ocultamiento de datos sensibles (PII) puede aplicarse por ruta.
6. **Auditoría** — todo cambio queda registrado: quién modificó qué regla, qué ruta o qué destino, y cuándo.

## Para quién es {#para-quem-é}

| Rol | Qué hace |
|------|-----------|
| **Analista de SOC** | Da seguimiento a las alertas en el Dashboard, investiga eventos en Cuarentena y hace búsquedas por activos y criticidad. Sin permiso de edición. |
| **Operador** | Hace triaje: descarta eventos falsos, reprocesa la Cuarentena, pausa integraciones y ajusta los destinos activos. Sin permiso para editar reglas de normalización. |
| **Ingeniero** | Edita las reglas de normalización (Mappings), marca campos como tratados, ejecuta recolecciones históricas, vuelve a versiones anteriores y arma las rutas de entrega. |
| **Administrador** | Crea usuarios, gestiona organizaciones, configura destinos y el enrutamiento. Las demás opciones de la plataforma están en Administración. |

Consulta la página de [RBAC](../concepts/rbac.md) para la matriz completa de permisos por rol.

> Algunas pantallas solo aparecen para los administradores: **Organizaciones**, **Destinos**, **Enrutamiento** y **Flujo de datos**.

## Conceptos clave {#conceitos-chave}

**Integración** — una herramienta conectada (por ejemplo, Sophos Central de una empresa), con sus credenciales y el estado de la recolección. Se encuentra en la pantalla **Recolecta -> Integraciones**.

**Mapping** — la regla que convierte los eventos en bruto al formato estandarizado. Las versiones quedan guardadas, y puedes volver a una versión anterior con un clic. Se encuentra en la pantalla **Normaliza -> Mapeos**.

**Cuarentena** — eventos que fallaron en la validación (por ejemplo, un campo obligatorio ausente). Los revisas, descartas o reprocesas después de corregir el Mapping. Se encuentra en la pantalla **Normaliza -> Cuarentena**.

**Campos nuevos detectados (drift)** — campos que un proveedor empezó a enviar y que aún no estaban previstos. Puedes ignorarlos o marcarlos como ya tratados para que dejen de aparecer. Se encuentra en la pantalla **Normaliza -> Drift**.

**Organización** — la separación de datos entre clientes. Cada organización tiene sus propias integraciones, reglas y usuarios, sin cruzar datos con otras. Ideal para quien atiende a varios clientes. Se encuentra en la pantalla **Administración -> Organizaciones** (solo admin).

**Destino** — a dónde se envían los eventos (por ejemplo Wazuh, Splunk o S3), con sus propias credenciales, formato y estado de salud. Es independiente de la recolección. Se encuentra en la pantalla **Enruta -> Destinos** (solo admin).

**Ruta** — la regla que decide qué eventos van a qué destinos. Evalúa condiciones, envía a varios destinos al mismo tiempo y permite ocultar datos sensibles por ruta. Se encuentra en la pantalla **Enruta -> Rutas** (solo admin).

## Próximos pasos {#próximos-passos}

- **[Primer inicio de sesión](./first-login.md)** — accede al panel y familiarízate con las pantallas.
- **[Quickstart](./quickstart.md)** — conecta una integración Sophos y configura tu primer destino.
