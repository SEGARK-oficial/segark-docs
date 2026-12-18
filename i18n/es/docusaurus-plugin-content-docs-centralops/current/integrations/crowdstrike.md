---
sidebar_position: 4
title: CrowdStrike Falcon
description: "Conecta CrowdStrike Falcon a CentralOps para recolectar detecciones de endpoint y ejecutar consultas FQL en vivo: clave de API, región y primera recolección."
---

# CrowdStrike Falcon

Conecta CrowdStrike Falcon a CentralOps para recolectar automáticamente las detecciones de endpoints de tu organización. Además de la recolección continua, puedes ejecutar consultas **FQL en vivo** directamente en tus integraciones de Falcon, sin salir de CentralOps.

## Cuándo usar {#quando-usar}

- **Centralizar las detecciones de Falcon en el SOC.** Trae las alertas de malware y comportamiento sospechoso de CrowdStrike a CentralOps y analízalas junto con las demás fuentes, sin necesidad de abrir la consola Falcon para cada detección.
- **Ejecutar búsquedas FQL en vivo en Falcon.** Cuando necesitas investigar un indicador (hash, IP, dominio), lanza una consulta FQL directamente desde CentralOps, alcanzando las alertas más recientes de Falcon sin esperar la siguiente recolección automática.
- **Correlacionar amenazas entre proveedores.** Cruza las detecciones de CrowdStrike con eventos de Sophos, Wazuh y otras integraciones para investigar un incidente de punta a punta.
- **Encaminar a SIEM y respuesta.** Una vez recolectados, los eventos de Falcon siguen por las reglas de enrutamiento hacia tus destinos (SIEM, data lake, automatización de respuesta).

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **Operador o superior:** ejecutan consultas FQL en vivo (menú **Detecta -> Búsqueda federada**).
- **Demás perfiles:** visualizan las alertas ya recolectadas (pantalla **Detecta -> Queries guardadas**).

## Requisitos previos {#pré-requisitos}

Antes de empezar, asegúrate de tener:

- Acceso de **administrador en CrowdStrike Falcon** de tu organización, para generar las credenciales de API.
- Acceso de **administrador en CentralOps**, para crear la integración.
- La **región correcta** de tu tenant Falcon (US-1, US-2, EU-1 o Government).

## Paso 1: Crear una clave de API en Falcon {#passo-1-criar-uma-chave-de-api-no-falcon}

Estos pasos se hacen en la consola de Falcon, no en CentralOps.

1. Accede a **CrowdStrike Falcon** (`https://falcon.crowdstrike.com` o la URL de tu región).
2. En el menú, ve a **Support & resources → API Clients & Keys** (o similar, según la versión).
3. Haz clic en **Add API Client** para crear una nueva clave.
4. Completa los datos:
   - **Client name:** un nombre descriptivo, por ejemplo `CentralOps`.
   - **Description:** opcional, para recordar el propósito.

5. Concede **solo los permisos necesarios** (principio de mínimo privilegio):

   | Permiso en Falcon | Para qué sirve |
   |---|---|
   | `alerts:read` | Obligatorio — permite recolectar detecciones. |

6. Haz clic en **Add** para confirmar.
7. Falcon muestra el **Client ID** y el **Client Secret**.

   :::warning[Copia el Client Secret al instante]

   El **Client Secret** se muestra una única vez. Cópialo y guárdalo en un lugar seguro (un gestor de contraseñas, por ejemplo). Si lo pierdes, será necesario generar una nueva clave.

   :::

## Paso 2: Identificar tu región {#passo-2-identificar-sua-região}

Necesitarás la **base URL según la región** al crear la integración. Identifícala por la URL que usas para acceder a Falcon:

| Tu URL o región | Base URL para CentralOps |
|---|---|
| **https://falcon.crowdstrike.com** (US predeterminado) | `https://api.crowdstrike.com` |
| **https://falcon.us-2.crowdstrike.com** (US-2) | `https://api.us-2.crowdstrike.com` |
| **https://falcon.eu-1.crowdstrike.com** (EU-1) | `https://api.eu-1.crowdstrike.com` |
| **https://falcon.laggar.gcw.crowdstrike.com** (Government) | `https://api.laggar.gcw.crowdstrike.com` |

Anota la URL correcta para usarla en el siguiente paso: usar la URL equivocada resultará en un error de autenticación.

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic para agregar una nueva integración.
3. Elige **CrowdStrike Falcon** en la lista de plataformas y avanza.
4. Completa los campos del formulario:

   | Campo | Qué informar |
   |---|---|
   | Nombre | Un nombre para identificar esta conexión, por ejemplo "CrowdStrike - Acme Corp". |
   | Client ID | El Client ID generado en el Paso 1. |
   | Client Secret | El Client Secret generado en el Paso 1. |
   | Base URL (región) | La URL según la región del Paso 2. |

5. Usa la opción de **probar la conexión**. CentralOps valida las credenciales y confirma el acceso a la API. Si aparece un error, revisa:
   - Client ID o Client Secret escritos incorrectamente (cópialos de nuevo).
   - Base URL equivocada para tu región.
   - Falta del permiso `alerts:read` en Falcon.

6. Guarda la integración. Las credenciales se almacenan cifradas y la integración pasa al estado de espera de la primera recolección.

## Paso 4: Seguir la primera recolección {#passo-4-acompanhar-a-primeira-coleta}

La primera recolección ocurre automáticamente, pocos minutos después de guardar. Sigue el estado en la propia pantalla de la integración, en **Recolecta -> Integraciones**.

Cuando haya detecciones recientes en Falcon:

- El estado de la integración cambia a activo y el indicador de salud se pone en verde.
- Los eventos quedan disponibles para búsqueda en el destino al que tus rutas los envían.

Si no aparece nada después de algunos minutos, consulta la sección [Solución de problemas](#solução-de-problemas) más abajo.

## Paso 5 (opcional): Ejecutar consultas FQL en vivo {#passo-5-opcional-rodar-consultas-fql-ao-vivo}

Si necesitas investigar un indicador específico o buscar eventos más recientes sin esperar la siguiente recolección automática:

1. En el menú, ve a **Detecta -> Búsqueda federada** (disponible para Operador o superior).
2. Selecciona **CrowdStrike Falcon** como la integración.
3. Elige el intervalo de tiempo (hasta 7 días).
4. Escribe tu consulta en **FQL** (Falcon Query Language). Ejemplos:
   - `event_type:ProcessRollup2` — todos los eventos de proceso.
   - `event_type:ProcessRollup2 AND process_name:cmd.exe` — eventos cmd.exe.
   - `event_type:NetworkListenIP4 AND local_port:4444` — conexiones en el puerto 4444.

5. Haz clic en **Buscar** y sigue el progreso. Los resultados llegan en tiempo real.

:::info[Ayuda con FQL]
Para aprender la sintaxis completa de FQL, consulta la [documentación oficial de CrowdStrike](https://developer.crowdstrike.com/falcon/documentation/#tag/query-events-get-events).
:::

## Qué se recolecta {#o-que-é-coletado}

Cada alerta de CrowdStrike llega a CentralOps con información como:

| Información | Ejemplo |
|---|---|
| Identificador de la alerta | `crowdstrike-alert-123` |
| Nivel de severidad | Alto, Medio, Bajo |
| Tipo de detección | Prevención de malware, Exploit, Comportamiento sospechoso |
| Proceso/servicio involucrado | `svchost.exe`, `powershell.exe` |
| Host de origen | `workstation-01` |
| Dirección IP de origen | `192.168.1.100` |
| Timestamp | `2026-04-27T10:00:00Z` |

CentralOps convierte esos datos al formato estandarizado de la plataforma, de modo que las alertas de Falcon pueden buscarse y correlacionarse con las demás fuentes. Si algún campo no puede convertirse, el evento va a la **Cuarentena** (menú **Normaliza -> Cuarentena**), donde puedes revisarlo y reprocesarlo.

## Capacidades de consulta {#capacidades-de-consulta}

La integración con CrowdStrike soporta:

| Capacidad | Soporte |
|---|---|
| **Dialecto FQL** | Sí — consultas en vivo directo en la API de Falcon. |
| **Ventana máxima** | 7 días — Falcon no devuelve alertas más antiguas que eso. |
| **Modo de ejecución** | Síncrono — la respuesta llega en pocos segundos. |

Para ejecutar una consulta, accede a **Detecta -> Búsqueda federada** y selecciona CrowdStrike como integración.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Error de credenciales inválidas al probar la conexión | Client ID o Client Secret incorrectos, o expirados | Genera una nueva clave en Falcon, borra la antigua y actualiza los valores en la integración de CentralOps (**Recolecta -> Integraciones**). Prueba la conexión de nuevo. |
| Error de autenticación al probar (HTTP 401 o 403) | Base URL equivocada para tu región | Verifica con qué URL accedes a Falcon (falcon.crowdstrike.com, falcon.us-2, falcon.eu-1, etc.) y coloca la base URL correspondiente del Paso 2. |
| No aparece ningún evento | Falcon no tiene detecciones recientes, o el evento fue a la cuarentena | Confirma en la consola Falcon si hay detecciones recientes. Si las hay, espera algunos minutos. Si aun así no aparece nada en **Detecta -> Queries guardadas**, revisa la pantalla **Normaliza -> Cuarentena**. |
| Volumen de eventos muy bajo | Falcon está limitando las solicitudes de API (rate limit) | Abre **Visión general -> Salud del pipeline** y mira la integración de CrowdStrike para confirmar el límite de tasa. El intervalo de recolección lo define el equipo de infraestructura al momento del deploy. Si necesitas ajustarlo, habla con el administrador de la plataforma. |
| La consulta FQL devuelve el error "Invalid filter" | Sintaxis FQL inválida | Revisa la [documentación oficial de FQL](https://developer.crowdstrike.com/falcon/documentation/#tag/query-events-get-events) o reduce la complejidad (prueba `event_type:ProcessRollup2` antes de filtros más complejos). |

## Streams disponibles {#streams-disponíveis}

La integración de CrowdStrike recolecta un tipo de dato:

| Tipo de dato | Descripción | ¿Necesario? |
|---|---|---|
| Detecciones | Alertas de malware, exploits, comportamiento sospechoso y otras amenazas. | Obligatorio |

La frecuencia de recolección la define el equipo de infraestructura al momento del deploy. Si necesitas cambiarla, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿Aparecen eventos?** Consulta el [Dashboard](../operations/dashboard.md).
- **¿Hay algo en la cuarentena?** Consulta la [Cuarentena](../operations/quarantine.md).
- **¿Quieres ejecutar consultas FQL en vivo?** Consulta [Búsqueda Federada](../operations/federated-search.md).
- **¿Agregar otro proveedor?** Consulta la [visión general de Integraciones](./overview.md).
