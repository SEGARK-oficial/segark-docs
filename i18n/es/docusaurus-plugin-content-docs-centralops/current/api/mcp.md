---
sidebar_position: 4
title: Servidor MCP
description: Conecta un asistente de IA (Claude, Cursor, etc.) a CentralOps mediante el protocolo MCP, con la clave de API del propio analista y sus permisos.
---

# Servidor MCP

CentralOps expone sus herramientas de operación mediante el [Model Context Protocol](https://modelcontextprotocol.io) en un único endpoint, dentro de la propia API:

```
POST https://centralops.example.com/api/mcp
Authorization: Bearer copsk_SUA_CHAVE
```

No hay un proceso separado, contenedor ni puerto extra: es el mismo servidor, el mismo certificado y la misma traza de auditoría de la API REST.

## Configurar el cliente {#configurar-o-cliente}

Crea una clave en **Cuenta › Tokens de API** (aparece una sola vez) y usa la forma remota de tu cliente:

```json
{
  "mcpServers": {
    "centralops": {
      "url": "https://centralops.example.com/api/mcp",
      "headers": { "Authorization": "Bearer copsk_SUA_CHAVE" }
    }
  }
}
```

En Claude Code:

```bash
claude mcp add --transport http centralops https://centralops.example.com/api/mcp --header "Authorization: Bearer copsk_SUA_CHAVE"
```

La página **Cuenta** de cada usuario muestra ese snippet ya con la URL de tu instancia e indica si el servidor está activado y si tu rol tiene el permiso necesario.

## Quién puede usarlo {#quem-pode-usar}

Tres cosas deben cumplirse, en este orden:

1. **El servidor está activado.** Viene desactivado. Un admin de plataforma lo activa en **Configuración › Asistentes (MCP)**. Desactivado, `/api/mcp` responde `404` a todos.
2. **La clave es de un analista con `mcp.use`.** Operator, Engineer y Admin lo tienen por defecto; Viewer no. Un token emitido con scopes restringidos debe incluir `mcp.use`.
3. **La clave se envía como `Authorization: Bearer`.** No se acepta la cookie de sesión de la consola. Es a propósito: un endpoint que aceptara cookie se volvería blanco de CSRF desde cualquier página que el navegador visitara.

Para quitarle el acceso a alguien, revoca su clave o desactiva al usuario. No existe un registro separado de "usuarios de MCP".

## Qué puede hacer el asistente {#o-que-o-assistente-pode-fazer}

Exactamente lo que el analista puede hacer por REST con la misma clave — ni más, ni menos.

Cada herramienta se implementa como una llamada a la API REST, ejecutada dentro del servidor en nombre del analista. El permiso de la ruta, el alcance de organización y los topes de página son los de REST. Un Operator con `mcp.use` que le pide al asistente publicar un mapping recibe el mismo `403` que recibiría con `curl`, y la herramienta devuelve ese error al modelo de forma estructurada (`error_kind: upstream_http_error`, `http_status: 403`).

Doce herramientas modifican estado y se anuncian al cliente como tales (`readOnlyHint: false`): `commit_mapping`, `commit_mapping_patch`, `request_backfill`, `cancel_backfill_job`, `reprocess_quarantine` y las siete de enriquecimiento (`create_enrichment_policy`, `commit_enrichment_policy`, `set_enrichment_policy_enabled`, `rollback_enrichment_policy`, `set_enrichment_policy_template`, `apply_enrichment_template` y `update_enrichment_source_sharing`). Las de commit exigen un `ack_token` emitido por un dry-run del mismo analista, válido por 5 minutos y de un solo uso. Todas las demás solo leen — incluso `dry_run_mapping`, `dry_run_enrichment` y `preflight_enrichment_template`, que son `POST` pero no persisten nada.

### Enriquecimiento {#enriquecimento}

El asistente ve el enriquecimiento de punta a punta: catálogo, fuentes (sin la credencial — la API solo dice si existe), tablas (sin las filas), políticas con las reglas vigentes y el historial, la preparación por organización, los contadores por regla y el registro de las llamadas a los proveedores con el error que devolvieron. Para una pregunta como "¿se detuvo el enriquecimiento en este cliente?", el orden es `get_enrichment_readiness`, luego `get_enrichment_metrics` y `list_enrichment_activity`.

En la escritura, crea, publica, activa, revierte y aplica el modelo de la matriz a las filiales. La credencial y el endpoint de la fuente **no** pasan por MCP: registrar y rotar la clave se hace en la interfaz, para que el secreto no circule por la conversación con el modelo. Por MCP solo se puede cambiar **quién** usa la fuente (`update_enrichment_source_sharing`). Todas las rutas de enriquecimiento exigen el rol admin.

## Auditoría {#auditoria}

Cada llamada a una herramienta genera una línea `mcp.tool_call` en el log de auditoría con el **usuario del analista**, la herramienta, el resultado y la duración — además de las líneas normales de las rutas REST que la herramienta llamó, con el mismo usuario y un `User-Agent` que identifica el tráfico como MCP (`centralops-mcp-embedded/...`). Los intentos rechazados (servidor desactivado, clave inválida, sin `mcp.use`) generan `mcp.denied`.

## Transporte {#transporte}

- **Streamable HTTP**, sin sesión: cada `POST` es autosuficiente y cualquier réplica de la API responde. `GET` y `DELETE` devuelven `405`.
- Respuesta en **`application/json`** por defecto. El admin puede cambiar a **SSE** (`text/event-stream`) en la misma pantalla; el cambio vale desde la siguiente solicitud.
- El rate limit de la clave (60 solicitudes por minuto) se cobra **una vez por llamada MCP**, incluso cuando la herramienta hace varias llamadas REST internas.
- Cuerpo máximo de 2 MiB por solicitud. `wait_for_backfill_job` espera como máximo 120 s por llamada — los proxies inversos suelen cortar por encima de eso; vuelve a llamar para seguir esperando.

## Consejos para el modelo {#dicas-para-o-modelo}

El servidor entrega, en el `initialize`, instrucciones que dicen qué herramienta responde cada pregunta, cómo interpretar una lista vacía con una clave de alcance global (`organization_id` es obligatorio para datos de tenant) y el flujo incremental para editar mappings grandes sin cargar el array completo en el contexto. El cliente se las muestra al modelo automáticamente; no hay nada que configurar.
