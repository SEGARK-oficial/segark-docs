---
sidebar_position: 19
title: "Destino: Google SecOps (Chronicle)"
description: Envía eventos normalizados a Google SecOps (Chronicle) en lotes por la API, con Project ID, Customer ID, región y log type UDM, y sigue la entrega.
---

# Destino: Google SecOps (Chronicle)

El destino **Google SecOps (Chronicle)** reenvía tus eventos normalizados a Chronicle, el SIEM en la nube de Google. Úsalo cuando tu infraestructura o tus clientes están centralizados en la plataforma Google Cloud y necesitas un SIEM moderno y nativo de la nube.

Esta pantalla solo aparece para administradores de la plataforma.

## Cuándo usar {#quando-usar}

- **SIEM nativo de GCP.** Ya usas Google Cloud Platform y quieres un SIEM que se integre naturalmente con VPC, Cloud Logging, Cloud Audit y otras soluciones de Google.
- **Obligatorio en entornos Google.** Tu cliente o la regulación exigen que los datos de seguridad permanezcan en Google Cloud (ej.: contrato con un proveedor de nube específico).
- **Correlación con Google Cloud Security Command Center (SCC).** Chronicle se integra con SCC para una visión unificada de seguridad en Google Cloud.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

- **GCP Project ID** — el ID del proyecto de Google Cloud que aloja la instancia de Chronicle.
- **Customer/Instance ID** — un GUID que identifica la instancia de Chronicle dentro del proyecto (generado cuando creas la instancia de Chronicle).
- **Region** (predeterminado: `us`) — dónde reside Chronicle:
  - `us` — Estados Unidos.
  - `europe` — Europa.
  - `asia-southeast1` — Asia/Pacífico.
  - Consulta la [documentación de Chronicle](https://cloud.google.com/chronicle/docs) para tu región.
- **Log type** (predeterminado: `UDM`) — el tipo de log de destino en Chronicle:
  - `UDM` — Unified Data Model (recomendado; soporta el schema OCSF).
  - `OKTA`, `WINEVTLOG`, u otros tipos personalizados configurados en tu Chronicle.
- **Service Account JSON** — credencial OAuth2 para autenticarse en Google Cloud. Necesita el alcance `cloud-platform`.

> La service account y la instancia de Chronicle las aprovisiona el equipo de GCP. En CentralOps solo informas los identificadores y subes el JSON.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **Google SecOps (Chronicle)**.
4. Completa los campos de abajo.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre claro (ej.: "Chronicle Prod", "Google SIEM"). |
| **GCP Project** | El project ID de Google Cloud (ej.: `my-project-12345`). |
| **Instance ID** | El GUID de la instancia de Chronicle (ej.: `550e8400-e29b-41d4-a716-446655440000`). |
| **Region** | La región de Chronicle (`us`, `europe`, `asia-southeast1`, etc.). |
| **Location** | Location del recurso, generalmente igual a la region. |
| **Log Type** | El tipo de log de destino (`UDM` es el predeterminado para OCSF). |
| **Forwarder** | Nombre del forwarder (opcional; déjalo en blanco si no lo usas). |
| **Service Account JSON** | Coloca el archivo JSON de la service account (cifrado). |

### Preparar la credencial {#preparar-a-credencial}

1. En la consola de Google Cloud, navega a **IAM & Admin → Service Accounts**.
2. Selecciona o crea una service account con el permiso `roles/chronicle.logsWriter` (o equivalente para tu instancia de Chronicle).
3. Genera una clave JSON y descarga el archivo.
4. En CentralOps, pega el contenido completo del JSON en la credencial.

### Probar y guardar {#testar-e-salvar}

Antes de guardar, usa el botón **Probar conexión**. CentralOps verifica:

- si logra cargar el JSON de la service account;
- si logra obtener un token OAuth2;
- si logra alcanzar Chronicle en la region/project especificados.

Si la prueba pasa, guarda. El destino queda **activo** (badge verde).

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

- **Envío en lotes.** Los eventos se agrupan por eficiencia (límite de la API: ~4 MB por solicitud).
- **Formato base64 OCSF.** El evento normalizado se codifica en base64 y se envía dentro de un payload `logs:import` de Chronicle. Chronicle lo decodifica y lo inyecta en su datamodel.
- **Reintento automático.** Las fallas transitorias (timeouts, 5xx, 429) disparan un reenvío automático.
- **Entrega al menos una vez.** En caso de caída, un evento puede llegar duplicado en Chronicle. Usa el ID único en `_centralops.event_id` para deduplicar.
- **Protección contra destino inestable.** Si Chronicle falla de forma persistente, CentralOps pausa el envío y lo reanuda automáticamente.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta → Destinos** y selecciona tu destino Chronicle.

El badge de salud muestra:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad. |
| Amarillo | Eventos llegando, pero hay ítems en la cola de reenvío. |
| Rojo | Envío pausado o Chronicle no disponible. |
| Gris | Destino desactivado. |

En la vista del destino sigues:

- **Eventos por segundo** — tasa de entrega en la última hora.
- **Latencia promedio** — tiempo de respuesta de Chronicle.
- **Ítems en la cola de reenvío (24h)** — eventos rechazados.

Para ver lo que no se entregó, abre la **cola de reenvío**. Cada ítem muestra el motivo (ej.: "service account expirada", "HTTP 403") y el contenido, útil para depurar.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"Service account JSON ausente"** | La credencial no se resolvió. Confirma que el JSON se guardó en la bóveda. Usa el botón probar la conexión. |
| **"Credencial inválida" / "401 Unauthorized"** | El JSON está corrupto, expiró o la service account no tiene el permiso `roles/chronicle.logsWriter`. Verifica en la consola de Google Cloud. |
| **"Project/Instance no encontrado"** | Confirma que el Project ID y el Instance ID son correctos. Consúltalos en la consola de Chronicle. |
| **"Region inválida"** | La region debe ser `us`, `europe`, `asia-southeast1` u otro valor válido para Chronicle. Consulta la [documentación](https://cloud.google.com/chronicle/docs). |
| **"La prueba pasa, pero los eventos no llegan"** | El log type puede estar incorrecto o desactivado en Chronicle. Confirma en **Enruta → Destinos** que el tipo es correcto. Si persiste, consulta el soporte de Chronicle. |
| **google-auth no instalado** | El entorno de backend necesita la biblioteca `google-auth`. Pide al administrador de la plataforma que instale `pip install -r requirements-sinks.txt`. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta → Destinos**, selecciona Chronicle y mira las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
