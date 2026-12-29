---
sidebar_position: 6
title: Microsoft Defender
description: Conecta Microsoft Defender a CentralOps para recolectar incidentes y alertas, con una app en Azure AD y permisos de API, y ejecutar advanced hunting con KQL.
---

# Microsoft Defender

Conecta CentralOps a tu **Microsoft Defender** para recolectar incidentes y alertas automáticamente, normalizarlos y dejarlos disponibles para búsqueda, investigación y correlación con las demás fuentes de seguridad. Además, ejecuta búsquedas en vivo (advanced hunting con KQL) directamente desde la plataforma de forma federada.

## Cuándo usarla {#quando-usar}

- **Centralizar incidentes y alertas del EDR/XDR de Microsoft.** Usas Microsoft Defender para protección de endpoints y quieres traer las detecciones a CentralOps y analizarlas junto a los otros orígenes de seguridad.
- **Correlacionar amenazas entre proveedores.** Cruza los incidentes de Defender con eventos de Sophos, CrowdStrike, Wazuh y otras integraciones para investigar un incidente de punta a punta.
- **Hacer hunts en vivo con KQL (Kusto Query Language).** Usa el menú **Detecta → Búsqueda federada** para escribir queries KQL, ejecutar advanced hunting y recolectar resultados sin salir de CentralOps.
- **Enviar a SIEM y data lake.** Una vez recolectados, los eventos de Defender siguen por las reglas de enrutamiento hacia tus destinos (Sentinel, Splunk, S3), lo que permite alertar y responder de forma centralizada.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **Operador o superior:** ejecuta búsquedas en vivo y triaje de detecciones (menú **Detecta -> Búsqueda federada** y **Detecta -> Detecciones**).
- **Demás perfiles:** visualizan los incidentes y alertas ya recolectados (pantalla **Detecta -> Queries guardadas**).

## Requisitos previos {#pré-requisitos}

Antes de empezar, asegúrate de tener:

- Acceso de **administrador en Azure AD** (Entra ID) de tu organización, para registrar una aplicación y generar credenciales.
- Acceso de **administrador en CentralOps**, para crear la integración.
- **Permisos de API en Microsoft Graph** para la aplicación registrada:
  - `SecurityAlert.Read.All` y `SecurityIncident.Read.All`, para recolectar alertas e incidentes.
  - `ThreatHunting.Read.All`, para las búsquedas en vivo con KQL. Los dos primeros no alcanzan para ejecutar KQL.
- Para las búsquedas con KQL, una **licencia de Defender con advanced hunting**, como Defender for Endpoint Plan 2. [Defender for Business no la incluye](https://learn.microsoft.com/en-us/defender-business/mdb-overview): con esa licencia, CentralOps recolecta alertas e incidentes, pero no ejecuta KQL.

## Paso 1: Registrar una aplicación en Azure AD {#passo-1-registrar-uma-aplicação-no-azure-ad}

Estos pasos se hacen en Azure, no en CentralOps.

1. Accede al **Azure Portal** (`https://portal.azure.com`).
2. Navega hasta **Azure Active Directory** → **App registrations** (Registros de aplicaciones).
3. Haz clic en **+ New registration** (+ Nuevo registro).
4. Completa los datos:
   - **Name:** un nombre descriptivo, por ejemplo **CentralOps Defender Integration**.
   - **Supported account types:** elige **Accounts in this organizational directory only** (tu organización).
5. Haz clic en **Register** (Registrar).
6. Anota el **Application (client) ID** y el **Directory (tenant) ID**. Los necesitarás en el Paso 3.

## Paso 2: Generar el secreto de la aplicación {#passo-2-gerar-o-segredo-da-aplicação}

1. En el App Registration creado, abre la sección **Certificates & secrets** (Certificados y secretos).
2. En la pestaña **Client secrets**, haz clic en **+ New client secret** (+ Nuevo secreto de cliente).
3. Escribe una descripción, por ejemplo **CentralOps**.
4. Elige la fecha de vencimiento (se recomienda 1 o 2 años).
5. Haz clic en **Add** (Agregar).

:::warning[Copia el secreto de inmediato]
El **Client Secret** (Value) se muestra una sola vez. Cópialo y guárdalo en un lugar seguro (gestor de contraseñas o bóveda de secretos). Si lo pierdes, tendrás que generar uno nuevo.
:::

6. Anota el valor del secreto.

## Paso 3: Conceder permisos de API {#passo-3-conceder-permissões-de-api}

Todavía en el App Registration:

1. Abre la sección **API permissions** (Permisos de API).
2. Haz clic en **+ Add a permission** (+ Agregar un permiso).
3. Elige **Microsoft Graph**.
4. Selecciona **Application permissions** (Permisos de la aplicación) — **no delegados**.
5. En el cuadro de búsqueda, busca y selecciona los permisos necesarios:
   - `SecurityAlert.Read.All` — para leer alertas.
   - `SecurityIncident.Read.All` — para leer incidentes.
   - `ThreatHunting.Read.All` — para ejecutar búsquedas KQL (Paso 6). Es solo de lectura, pero da acceso a la telemetría de Defender: actividad de equipos y cuentas y registros de correo. Si solo vas a recolectar alertas e incidentes, no lo concedas.
6. Haz clic en **Add permissions** (Agregar permisos).
7. De vuelta en **API permissions**, haz clic en **Grant admin consent for [tu organización]** (Conceder consentimiento de administrador) y confirma.

El estado de los permisos debe cambiar a verde, lo que indica que el consentimiento fue concedido.

## Paso 4: Crear la integración en CentralOps {#passo-4-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic en **Agregar integración**.
3. Elige **Microsoft Defender** en la lista de plataformas y avanza.
4. Completa los campos del formulario:

   | Campo | Qué informar |
   |---|---|
   | Nombre | Un nombre para identificar esta conexión, por ejemplo "Microsoft Defender - Producción". |
   | Tenant ID | El Directory (tenant) ID copiado en el Paso 1. |
   | Client ID | El Application (client) ID copiado en el Paso 1. |
   | Client Secret | El valor del secreto generado en el Paso 2. |

5. Usa la opción de **probar la conexión**. CentralOps valida las credenciales y verifica si puede alcanzar Microsoft Defender. Si aparece un error, revisa:
   - Tenant ID, Client ID o Client Secret escritos incorrectamente.
   - Permisos de API no concedidos o sin consentimiento en Azure AD.
   - La aplicación registrada está en el Azure AD correcto.
6. Guarda la integración. Las credenciales se almacenan cifradas y la integración pasa al estado de espera de la primera recolección.

## Paso 5: Seguir la primera recolección {#passo-5-acompanhar-a-primeira-coleta}

La primera recolección ocurre automáticamente, pocos minutos después de guardar. Sigue el estado en la propia pantalla de la integración, en **Recolecta -> Integraciones**.

Cuando haya incidentes o alertas recientes en Defender:

- El estado de la integración cambia a activo y el indicador de salud se pone en verde.
- Los eventos quedan disponibles para búsqueda en el destino al que tus rutas los envían.

Si no aparece nada después de unos minutos, consulta la sección [Solución de problemas](#solução-de-problemas) más abajo.

## Paso 6 (opcional): Ejecutar búsquedas en vivo con KQL {#passo-6-opcional-executar-buscas-ao-vivo-com-kql}

A partir de la integración creada, puedes ejecutar **advanced hunting** (búsquedas en vivo con KQL) directamente en CentralOps, sin necesidad de abrir el portal de Azure.

:::warning[Permiso para KQL]
La búsqueda exige el permiso `ThreatHunting.Read.All` de Microsoft Graph, [según Microsoft](https://learn.microsoft.com/en-us/graph/api/security-security-runhuntingquery). Si la integración ya existe sin él, agrega el permiso en la misma aplicación y haz clic de nuevo en **Grant admin consent** (Paso 3). El secreto sigue siendo el mismo.
:::

1. Ve a **Detecta -> Búsqueda federada**.
2. Selecciona **Microsoft Defender** como plataforma.
3. Elige el dialecto **KQL**.
4. Escribe tu query KQL (por ejemplo, `DeviceProcessEvents | where FileName == "cmd.exe" | limit 100`).
5. Define la ventana de tiempo (hasta 30 días).
6. Haz clic en **Ejecutar**. CentralOps hace la búsqueda en Defender y muestra los resultados.

:::note[Sintaxis KQL]
La sintaxis sigue exactamente el Kusto Query Language de Microsoft Defender. Para detalles y ejemplos, consulta la [documentación oficial de KQL](https://learn.microsoft.com/en-us/azure/data-explorer/kusto/query/).
:::

## Qué se recolecta {#o-que-é-coletado}

Cada incidente y alerta de Defender llega a CentralOps con información como:

| Información | Ejemplo |
|---|---|
| Identificador del incidente | `incident-123` |
| Estado | Activo, resuelto |
| Nivel de severidad | Crítico, alto, medio, bajo, informativo |
| Título | `Suspected Windows Defender Tampering` |
| Dispositivos afectados | `workstation-01`, `server-02` |
| Usuarios involucrados | `user@domain.com` |
| Fecha y hora | `2026-05-15T14:30:00Z` |

CentralOps convierte estos datos al formato estandarizado de la plataforma, de modo que los incidentes de Defender pueden buscarse y correlacionarse con las demás fuentes. Si algún campo no puede convertirse, el evento va a **Cuarentena** (menú **Normaliza -> Cuarentena**), donde puedes revisarlo y reprocesarlo.

## Capacidades de consulta {#capacidades-de-consulta}

La integración de Microsoft Defender admite:

| Capacidad | Detalles |
|---|---|
| **Advanced hunting (KQL)** | Dialecto: KQL (Kusto Query Language) |
| **Modo de ejecución** | En vivo (síncrono) |
| **Ventana máxima de tiempo** | 30 días |
| **Tasa límite** | ~45 solicitudes por minuto (límite de Graph) |
| **Especificación** | Passthrough (KQL directo) o Sigma (reglas de detección en YAML) |

Estas capacidades son visibles en **Detecta -> Búsqueda federada**, en el selector de integraciones.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Error "Falla en la autenticación" al probar la conexión | Client ID o Client Secret incorrectos, o permisos no concedidos | Verifica en Azure AD: el Client ID es correcto, el secreto no expiró y se concedió el consentimiento del administrador para los permisos. Genera un nuevo secreto si es necesario. |
| Error "Permiso denegado" (access denied) | Permisos de API no concedidos o insuficientes | En Azure AD, en **API permissions**, confirma que `SecurityAlert.Read.All` y `SecurityIncident.Read.All` estén presentes y con consentimiento concedido (ícono verde). Para ejecutar KQL, confirma también `ThreatHunting.Read.All`. |
| La recolección funciona, pero la búsqueda KQL falla con HTTP 403 | Falta el permiso `ThreatHunting.Read.All`, o su consentimiento | Agrega el permiso y concede el consentimiento del administrador (Paso 3). Si todo está en orden, revisa si la licencia de Defender incluye advanced hunting. |
| No aparece ningún evento | No hay incidentes o alertas recientes en Defender, o el evento fue a cuarentena | Confirma en la consola de Defender si hay incidentes/alertas recientes. Si los hay, espera unos minutos. Si aun así no aparece nada en **Detecta -> Queries guardadas**, revisa la pantalla **Normaliza -> Cuarentena**. |
| Error de conexión "connection refused" | Host o puerto incorrectos (improbable — Graph está en línea) | Confirma que tu red permite conexiones salientes a `graph.microsoft.com` en el puerto 443 (HTTPS). Si el bloqueo es por firewall, solicita una excepción. |
| La búsqueda KQL devuelve el error "Query syntax error" | Sintaxis KQL inválida | Verifica la sintaxis en [Microsoft Defender Advanced Hunting](https://security.microsoft.com/advanced-hunting) antes de copiarla a CentralOps. Errores comunes: falta de `\|` entre operadores, nombres de tabla incorrectos. |
| La búsqueda KQL queda "Pendiente" por mucho tiempo | Se alcanzó la tasa límite de Graph (45/min) | Espera unos minutos e inténtalo de nuevo. Si necesitas ejecutar muchas queries, escálalas. Para un aumento permanente, habla con el soporte de Microsoft. |
| Integración detenida por error de token | Falló la renovación automática del acceso | CentralOps intenta renovar el token por sí solo. Si sigue fallando, verifica la vigencia del secreto en Azure AD (puede haber expirado). Genera un nuevo secreto y actualiza la integración, probando la conexión a continuación. |

## Próximos pasos {#próximos-passos}

- **¿Aparecen eventos?** Consulta el [Dashboard](../operations/dashboard.md).
- **¿Hay algo en cuarentena?** Consulta la [Cuarentena](../operations/quarantine.md).
- **¿Ejecutar búsquedas en vivo?** La búsqueda federada consulta los destinos sin mover el dato y es una funcionalidad de la edición Enterprise. Consulta [Community vs Enterprise](/centralops/editions/community-vs-enterprise).
- **¿Agregar otro proveedor?** Consulta la [visión general de Integraciones](./overview.md).
