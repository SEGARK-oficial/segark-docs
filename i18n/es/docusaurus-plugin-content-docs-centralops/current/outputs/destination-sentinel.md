---
sidebar_position: 7
title: "Destino: Microsoft Sentinel"
description: "Envía eventos normalizados a Microsoft Sentinel: qué preparar en Azure, cómo crear el destino y la regla de envío, y cómo verificar que los eventos llegan."
---

# Destino: Microsoft Sentinel

El destino **Microsoft Sentinel** envía automáticamente los eventos normalizados por CentralOps a tu workspace de Microsoft Sentinel (Azure Monitor). Una vez configurado, CentralOps se encarga del envío en segundo plano: solo necesitas dar seguimiento a la salud de la entrega en la interfaz.

> Crear y editar destinos es una tarea de **administrador**. Los analistas e ingenieros pueden dar seguimiento a la entrega en las pantallas de monitoreo.

## Cuándo usarlo {#quando-usar}

- **Centralizar todo en un único SIEM**: tu equipo ya investiga y crea reglas en Microsoft Sentinel y quiere que los eventos de Sophos, Wazuh y demás integraciones lleguen allí normalizados, en un solo workspace.
- **Reenviar solo lo que importa**: quieres mandar a Sentinel únicamente alertas de severidad alta, manteniendo el resto solo en CentralOps, para reducir el costo de ingesta en Azure.
- **Redundancia entre tenants**: necesitas una copia de los eventos críticos en un segundo workspace (de otro tenant) para retención o continuidad, sin depender de un único entorno.

## Qué debes preparar en Azure {#o-que-você-precisa-preparar-no-azure}

Antes de configurar el destino en CentralOps, pide al equipo responsable de Azure que prepare el lado de Microsoft. Son cuatro elementos, todos creados en el **Azure Portal**:

| Elemento | Dónde crearlo en Azure |
|------|---------------------|
| **Data Collection Endpoint (DCE)** | Azure Portal → Monitor → Data Collection Endpoints |
| **Data Collection Rule (DCR)** | Azure Portal → Monitor → Data Collection Rules |
| **Registro de aplicación (App Registration)** | Azure Portal → Microsoft Entra ID → App registrations |
| **Permiso de la aplicación en el DCR** | En el DCR creado → Access control (IAM) → asignar el rol **Monitoring Metrics Publisher** a la aplicación |

Al final de esta preparación en Azure, tendrás a mano los valores que informarás en CentralOps:

| Valor | Dónde encontrarlo en Azure |
|-------|--------------------------|
| **URI del Data Collection Endpoint** | DCE → propiedad de URI de ingesta |
| **Immutable ID del DCR** | DCR → Properties |
| **Stream Name** | DCR → Data sources → tu Custom Text Logs (ej.: `Custom-CentralOps_CL`) |
| **Tenant ID** | Microsoft Entra ID → Overview |
| **Client ID** | App registration → Overview |
| **Client secret** | App registration → Certificates & secrets (copia el valor al momento de la creación: no vuelve a aparecer) |

> El paso a paso detallado dentro de Azure (crear DCE, DCR, app y asignar el rol) forma parte de la administración de tu entorno Microsoft. Si no tienes acceso a ese portal, pide esos valores al equipo responsable de la nube Azure.

## Paso 1: Guardar la credencial en CentralOps {#passo-1-guardar-a-credencial-no-centralops}

El **client secret** de la aplicación es una credencial sensible. CentralOps guarda este secreto en una bóveda de credenciales y usa solo una referencia a él en la configuración del destino, de modo que la contraseña nunca queda expuesta en la pantalla de configuración.

1. Abre el menú **Administración**.
2. Accede al área de almacenamiento de credenciales de la plataforma.
3. Agrega una nueva credencial indicando un **nombre** (ej.: `sentinel-client-secret`) y el **valor** (el client secret copiado de Azure).
4. Guarda y anota el nombre de la credencial: lo seleccionarás en la configuración del destino.

> La bóveda de credenciales la define el equipo de infraestructura al momento del deploy. Si no encuentras esta área en tu instalación o no tienes permiso para usarla, habla con el administrador de la plataforma.

## Paso 2: Crear el destino en CentralOps {#passo-2-criar-o-destino-no-centralops}

1. En el menú **Enruta → Destinos**, haz clic para crear un **nuevo destino**.
2. En el tipo de destino, selecciona **Microsoft Sentinel**.
3. Completa los campos de la configuración:

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre reconocible, ej.: `Sentinel - Producción` |
| **Data Collection Endpoint** | El URI del DCE copiado de Azure |
| **DCR Immutable ID** | El Immutable ID del DCR |
| **Stream Name** | El nombre del stream (ej.: `Custom-CentralOps_CL`) |
| **Tenant ID** | El Tenant ID de Entra ID |
| **Client ID** | El Client ID del registro de aplicación |
| **Credencial (client secret)** | Selecciona la credencial creada en el Paso 1 |
| **Verificar TLS** | Déjalo marcado (recomendado) |

4. Usa el botón de **probar destino**. CentralOps verifica si logra conectarse a Azure, autenticar la aplicación y si esta tiene el permiso necesario. Una prueba exitosa confirma que la credencial y los identificadores son correctos.
5. **Guarda** el destino.

## Paso 3: Crear la regla que envía los eventos {#passo-3-criar-a-regra-que-envia-os-eventos}

Crear el destino no envía nada por sí solo: necesitas una regla de enrutamiento que indique **qué** eventos van hacia él.

1. En el menú **Enruta → Rutas**, crea una **nueva regla**.
2. Configura:

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Ej.: `Sentinel - Todos los eventos` |
| **Condición** | Déjala en blanco para enviar todo, o define un filtro (ej.: solo severidad alta) |
| **Destino** | Selecciona el destino Sentinel creado en el Paso 2 |
| **Prioridad** | Deja el valor predeterminado si no tienes motivo para cambiarlo |
| **Activa** | Déjala marcada |

3. Guarda la regla. A partir de ahí, los eventos que cumplan la condición se envían a Sentinel automáticamente.

## Paso 4: Verificar que los eventos están llegando {#passo-4-conferir-se-os-eventos-estão-chegando}

### Desde la interfaz de CentralOps {#pela-interface-do-centralops}

1. Ve a **Visión general → Salud del pipeline**.
2. Localiza el destino **Sentinel - Producción**.
3. El estado debe aparecer como **activo** (verde). Si aparece **inactivo/detenido**, generalmente la credencial no se resolvió correctamente; consulta la sección [Problemas comunes](#problemas-comuns).

### En el propio Microsoft Sentinel {#no-próprio-microsoft-sentinel}

Abre tu **Log Analytics Workspace** en Azure y consulta la tabla personalizada creada por el DCR (ej.: `Custom_CentralOps_CL`). Los eventos enviados por CentralOps deben aparecer allí en pocos segundos.

## Cómo funciona la entrega {#como-funciona-a-entrega}

- **Entrega garantizada (con posible duplicación)**: CentralOps garantiza que todo evento se entregue al menos una vez. Ante un error temporal en Azure, **reenvía automáticamente**: no necesitas hacer nada. Por eso, en situaciones raras, un mismo evento puede grabarse más de una vez en Sentinel.
- **Eliminación de duplicados**: si necesitas tratar duplicados, cada evento lleva un identificador único en sus metadatos internos, que puede usarse en las consultas del propio Sentinel para agrupar registros repetidos.
- **Formato de los datos**: los eventos se envían ya normalizados por CentralOps. El mapeo de columnas y tipos del lado de Azure es responsabilidad del DCR (configurado en el Azure Portal).
- **Protección contra inestabilidad**: si el destino se vuelve inestable (lentitud o errores repetidos), CentralOps reduce y reorganiza el envío por sí solo y vuelve a la normalidad cuando Azure se recupera. No se requiere ninguna acción manual.

## Problemas comunes {#problemas-comuns}

En todos los casos a continuación, comienza por la pantalla **Visión general → Salud del pipeline** para ver el estado y el mensaje más reciente del destino.

| Síntoma | Qué verificar |
|---------|-----------------|
| **El destino aparece inactivo/detenido** | ¿Se seleccionó la credencial (client secret) en la configuración del destino? ¿Todavía existe en la bóveda de credenciales con el mismo nombre? Reabre el destino en **Enruta → Destinos** y confirma la credencial. |
| **Eventos rechazados por falla de autenticación** | ¿Tenant ID y Client ID son correctos (cópialos directamente de Azure)? ¿El client secret expiró en Azure? ¿La aplicación tiene el rol **Monitoring Metrics Publisher** en el DCR? Si el secret expiró, genera uno nuevo en Azure y actualiza la credencial en la bóveda. |
| **Eventos rechazados por formato/esquema** | ¿El **Stream Name** y el **DCR Immutable ID** informados en el destino corresponden exactamente a los de Azure? Corrige el valor en el destino. Si el estado en Salud del pipeline sigue con error, contacta al soporte. |
| **Falla de conexión / tiempo agotado** | Puede ser una inestabilidad temporal de red: CentralOps intenta reenviar por sí solo. Si persiste, confirma con el equipo de infraestructura si el endpoint de Azure aún existe y es accesible desde el entorno. |
| **Límite de tasa (muchos eventos)** | Azure puede estar limitando el volumen. CentralOps ajusta el ritmo de envío automáticamente. Si el aviso persiste, considera restringir la regla de enrutamiento para enviar menos eventos, o revisa los límites de cuota de tu workspace en Azure. |

> Si la credencial es incorrecta y no hay opción de editarla directamente en el destino, la forma segura de corregirlo es actualizar la credencial en la bóveda (o recrear el destino con la credencial correcta). En caso de duda, contacta al administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿Los datos están llegando?** Da seguimiento al volumen en el menú **Visión general → Dashboard**.
- **¿Eventos que se detienen antes de salir?** Revisa el menú **Normaliza → Cuarentena**.
- **¿Quieres agregar otros destinos?** Consulta la [visión general de destinos](./overview.md).
