---
sidebar_position: 2
title: Sophos Central
description: "Conecta Sophos Central a CentralOps para recolectar alertas y cases de amenazas XDR/MDR: credenciales de API, región, Tenant ID y la primera recolección."
---

# Sophos Central

Conecta Sophos Central a CentralOps para recolectar automáticamente los alertas y los cases de amenazas de tu organización y analizarlos junto con las demás fuentes de seguridad.

## Cuándo usarla {#quando-usar}

- **Centralizar la detección de Sophos en el SOC.** Trae las detecciones de malware y comportamiento de Sophos Central a CentralOps y analízalas junto a las otras fuentes, sin necesidad de abrir la consola de Sophos para cada alerta.
- **Correlacionar amenazas entre proveedores.** Con todo normalizado en el mismo esquema, los alertas de Sophos se cruzan con los de otras integraciones en tu destino, sin necesidad de traducir campos.
- **Enviar a SIEM y respuesta.** Una vez recolectados, los eventos de Sophos siguen por las reglas de enrutamiento hacia tus destinos (SIEM, data lake, automatización de respuesta), lo que permite alertar y responder de forma centralizada.
- **Dar seguimiento a cases de XDR/MDR.** Si usas Managed Threat Response, trae también los cases de XDR para seguir las investigaciones gestionadas dentro de CentralOps.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea y edita la integración (menú **Recolecta -> Integraciones**).
- **Demás perfiles:** visualizan los alertas y cases ya recolectados (pantalla **Detecta -> Queries guardadas**).

## Requisitos previos {#pré-requisitos}

Antes de empezar, asegúrate de tener:

- Acceso de **administrador en Sophos Central** de tu organización, para generar las credenciales de API.
- Acceso de **administrador en CentralOps**, para crear la integración.

## Paso 1: Generar las credenciales en Sophos Central {#passo-1-gerar-as-credenciais-no-sophos-central}

Estos pasos se hacen en la consola de Sophos, no en CentralOps.

1. Accede a **Sophos Central** (`https://central.sophos.com` o la URL de tu región).
2. Abre el área de **API Credentials**, en **Settings**.
3. Crea una nueva credencial de API. Ponle un nombre descriptivo, por ejemplo **CentralOps**, para reconocerla después.
4. Concede **solo los permisos necesarios** (principio de mínimo privilegio):

   | Permiso en Sophos | Para qué sirve |
   |---|---|
   | `alerts:read` | Obligatorio — permite recolectar los alertas. |
   | `cases:read` | Opcional — necesario solo si vas a recolectar cases de XDR/Managed Threat Response. |

5. Al terminar, Sophos muestra el **Client ID** y el **Client Secret**.

   :::warning[Copia el Client Secret de inmediato]

   El **Client Secret** se muestra una sola vez. Cópialo y guárdalo en un lugar seguro (un gestor de contraseñas, por ejemplo). Si lo pierdes, tendrás que generar una nueva credencial.

   :::

## Paso 2: Identificar tu región y el Tenant ID {#passo-2-identificar-sua-região-e-o-tenant-id}

Necesitarás estos dos datos al crear la integración:

- **Región:** identifícala por la URL de la API de tu Sophos (por ejemplo, **US**, **EU**, **APAC** o **AU**).
- **Tenant ID:** en Sophos, en **Settings -> Organization**, copia el identificador de la organización (el campo **Organization ID**, un código largo).

Anota ambos para usarlos en el siguiente paso.

## Paso 3: Crear la integración en CentralOps {#passo-3-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic para agregar una nueva integración.
3. Elige **Sophos Central** en la lista de plataformas y avanza.
4. Completa los campos del formulario:

   | Campo | Qué informar |
   |---|---|
   | Nombre | Un nombre para identificar esta conexión, por ejemplo "Sophos - Acme Corp". |
   | Client ID | El Client ID generado en el Paso 1. |
   | Client Secret | El Client Secret generado en el Paso 1. |
   | Tenant ID | El identificador de la organización (Paso 2). |
   | Región | La región de tu Sophos (Paso 2). |

5. Usa la opción de **probar la conexión**. CentralOps valida las credenciales, confirma el Tenant ID y verifica que el permiso de lectura de alertas esté concedido. Si aparece un error, revisa:
   - Client ID o Client Secret escritos incorrectamente (cópialos de nuevo).
   - Tenant ID o región incorrectos.
   - Falta del permiso `alerts:read` en Sophos.
6. Guarda la integración. Las credenciales se almacenan cifradas y la integración pasa al estado de espera de la primera recolección.

## Paso 4: Seguir la primera recolección {#passo-4-acompanhar-a-primeira-coleta}

La primera recolección ocurre automáticamente, pocos minutos después de guardar. Sigue el estado en la propia pantalla de la integración, en **Recolecta -> Integraciones**.

Cuando haya alertas recientes en Sophos:

- El estado de la integración cambia a activo y el indicador de salud se pone en verde.
- Los eventos quedan disponibles para búsqueda en el destino al que tus rutas los envían.

Si no aparece nada después de unos minutos, consulta la sección [Solución de problemas](#solução-de-problemas) más abajo.

## Paso 5 (opcional): Recolectar también los cases de XDR {#passo-5-opcional-coletar-também-os-cases-de-xdr}

Si usas **Managed Threat Response / XDR** y quieres traer los cases a CentralOps:

1. En Sophos, edita la credencial de API creada en el Paso 1 y agrega el permiso `cases:read`.
2. Guarda en Sophos.
3. Vuelve a la integración en CentralOps (**Recolecta -> Integraciones**) y prueba la conexión de nuevo para validar el nuevo permiso.

A partir de ahí, los cases se recolectan automáticamente, junto con los alertas.

## Qué se recolecta {#o-que-é-coletado}

Cada alerta de Sophos llega a CentralOps con información como:

| Información | Ejemplo |
|---|---|
| Identificador del alerta | `sophos-alert-123` |
| Nivel de severidad | Crítico, alto, medio, bajo |
| Tipo de amenaza | Malware, comportamiento sospechoso, etc. |
| Nombre de la amenaza | `Trojan.X` |
| Host de origen | `workstation-01` |
| Dirección IP de origen | `192.168.1.100` |
| Fecha y hora | `2026-04-27T10:00:00Z` |

CentralOps convierte estos datos al formato estandarizado de la plataforma, de modo que los alertas de Sophos pueden buscarse y correlacionarse con las demás fuentes. Si algún campo no puede convertirse, el evento va a **Cuarentena** (menú **Normaliza -> Cuarentena**), donde puedes revisarlo y reprocesarlo.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Error de credenciales inválidas al probar la conexión | Client ID o Client Secret incorrectos o vencidos | Genera una nueva credencial en Sophos, elimina la antigua y actualiza los valores en la integración de CentralOps (**Recolecta -> Integraciones**). Prueba la conexión de nuevo. |
| No aparece ningún evento | Sophos no tiene alertas recientes, o el evento fue a cuarentena | Confirma en la consola de Sophos si hay alertas recientes. Si las hay, espera unos minutos. Si aun así no aparece nada en **Detecta -> Queries guardadas**, revisa la pantalla **Normaliza -> Cuarentena**. |
| Volumen de eventos muy bajo | Sophos está limitando las solicitudes de API (rate limit) | Abre **Visión general -> Salud del pipeline** y revisa la integración de Sophos para confirmar el límite de tasa. El intervalo de recolección lo define el equipo de infraestructura en el momento del despliegue. Si necesitas ajustarlo, habla con el administrador de la plataforma. Para un límite muy agresivo, considera contactar al soporte de Sophos. |
| Integración detenida por error de token | Falló la renovación automática del acceso | CentralOps intenta renovar el acceso por sí solo. Si sigue fallando, genera una nueva credencial en Sophos y actualiza la integración, probando la conexión a continuación. |

## Streams disponibles {#streams-disponíveis}

La integración de Sophos recolecta dos tipos de datos:

| Tipo de dato | Descripción | ¿Necesario? |
|---|---|---|
| Alertas | Detecciones de malware, comportamiento sospechoso y otras amenazas. | Obligatorio |
| Cases | Cases de XDR / Managed Threat Response. | Opcional |

La frecuencia de recolección la define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarla, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **¿Aparecen eventos?** Consulta el [Dashboard](../operations/dashboard.md).
- **¿Hay algo en cuarentena?** Consulta la [Cuarentena](../operations/quarantine.md).
- **¿Agregar otro proveedor?** Consulta la [visión general de Integraciones](./overview.md).
