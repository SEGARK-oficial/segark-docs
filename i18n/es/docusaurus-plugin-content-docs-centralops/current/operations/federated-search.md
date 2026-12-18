---
sidebar_position: 5
title: Búsqueda federada
description: Consulta varias integraciones en vivo con un comando nativo, en dialectos como OpenSearch DSL, FQL o KQL, y da seguimiento a los resultados por fuente
---

# Búsqueda federada

La pantalla **Búsqueda federada** permite enviar un comando de búsqueda nativo (SQL, DSL, FQL, KQL o filtros estructurados) a varias integraciones al mismo tiempo, sin reingerir datos. El job se ejecuta de forma **asíncrona**: lo envías, das seguimiento al progreso por fuente y recibes el resultado parcial o completo cuando esté listo.

Para acceder, usa el menú **Detecta → Búsqueda federada**.

**Cuándo usarla:** cuando necesitas hacer una búsqueda sofisticada que exige la sintaxis nativa de cada plataforma (por ejemplo, una agregación OpenSearch DSL en Wazuh y una consulta FQL en CrowdStrike al mismo tiempo), o cuando la ventana de datos de la [búsqueda de eventos](./search.md) no es suficiente y necesitas buscar en vivo.

**Quién puede verla:** perfiles con el permiso `query.run` (Operator o superior), con alcance por organización (cada uno ve solo la suya).

## Antes de empezar {#antes-de-começar}

- **¿Qué integración quieres buscar?** Verifica que esté activa en **Recolecta → Integraciones**.
- **¿Qué dialecto usa?** Cada plataforma tiene el suyo:
  - **Wazuh** — OpenSearch DSL
  - **Sophos** — XDR Data Lake (asíncrono, hasta 30 días)
  - **CrowdStrike** — FQL (Falcon Query Language)
  - **Microsoft Defender** — KQL (Kusto Query Language)
  - **S3/Lake** — Filtros JSON estructurados (no SQL)
- **¿Cuál es la ventana de tiempo?** Define `Desde` y `Hasta` en ISO 8601 (ej.: `2026-06-22T00:00:00Z`).

## La pantalla {#a-tela}

Tres áreas principales:

1. **Selector de integraciones** — marca las que quieres consultar. Todas deben estar en la misma organización.
2. **Cuadro de diálogo** — elige el dialecto (el sistema detecta las capacidades de cada integración), define la ventana de tiempo, escribe el statement.
3. **Monitor de jobs** — lista el estado general (submitted/running/finished/partial/failed) y el progreso por integración.

## Paso a paso {#passo-a-passo}

### Enviar una búsqueda {#submeter-uma-busca}

1. Abre **Detecta → Búsqueda federada**.
2. Marca las integraciones que quieres consultar (ej.: Wazuh + CrowdStrike).
3. En el selector **Dialecto**, elige (el sistema sugiere según las integraciones seleccionadas).
4. Define la ventana:
   - **Desde** — fecha/hora inicial (ISO 8601)
   - **Hasta** — fecha/hora final
5. En el cuadro de edición, escribe el statement en el dialecto elegido.
6. Opcionalmente, marca **Permitir resultados parciales** si no quieres esperar a que todos respondan.
7. Haz clic en **Ejecutar**.
8. La pantalla muestra el `job_id` y cambia al modo de seguimiento.

### Dar seguimiento al progreso {#acompanhar-o-progresso}

Mientras el job se ejecuta:

- **Estado general** (arriba): `submitted` (en cola) → `running` (en curso) → `finished` o `partial`.
- **Por integración**: cada fila muestra:
  - Nombre de la integración
  - Estado (`submitted`, `running`, `finished`, `partial`, `error`)
  - Cantidad de resultados encontrados
  - Error (si lo hay)

Si seleccionaste **Permitir resultados parciales**, el sistema responde en cuanto haya datos, aunque algunas fuentes aún estén procesando.

### Revisar los resultados {#revisar-resultados}

Cuando esté listo, haz clic en el resultado para expandirlo y ver:

- **Total de resultados** — suma de todas las integraciones.
- **Detalle por fuente** — cuántos devolvió cada integración, con el conteo y los errores específicos.
- **Datos en bruto** — los eventos/registros encontrados (el formato depende del dialecto).

## Ejemplos por dialecto {#exemplos-por-dialeto}

### OpenSearch DSL (Wazuh) {#opensearch-dsl-wazuh}

Busca eventos con el campo `action: login` y severidad alta, últimas 24 horas:

```json
{
  "query": {
    "bool": {
      "must": [
        { "term": { "action": "login" } },
        { "range": { "timestamp": { "gte": "now-24h" } } }
      ]
    }
  }
}
```

### FQL (CrowdStrike) {#fql-crowdstrike}

Busca detecciones con nombre de archivo que contenga "ransomware":

```
event_type:detection AND filename:*ransomware*
```

### KQL (Microsoft Defender) {#kql-microsoft-defender}

Busca inicios de sesión fallidos desde una IP específica:

```
DeviceLogonEvents | where ActionType == "LogonFailed" | where RemoteIP == "1.2.3.4"
```

### XDR Data Lake (Sophos) {#xdr-data-lake-sophos}

Busca eventos de proceso en un host específico (asíncrono, hasta 30 días):

```json
{
  "dataSource": "process",
  "host": "hostname-here",
  "limit": 100
}
```

### Filtros JSON (Lake/S3) {#filtros-json-lakes3}

Búsqueda estructurada sin SQL — útil para S3 o un data lake consolidado:

```json
{
  "filters": [
    { "field": "severity", "op": "gte", "value": 4 },
    { "field": "event_type", "op": "eq", "value": "detection" }
  ],
  "limit": 1000
}
```

## Resultados parciales {#resultados-parciais}

Si una integración demora o hay un error en alguna de ellas:

- **Permitir resultados parciales = ON**: el job termina en cuanto haya datos, ves cuántos llegaron de cada una y cuál falló.
- **Permitir resultados parciales = OFF**: el job espera a todas. Si una falla, el resultado sale como `failed` con un mensaje de error específico.

Elige la opción según tu urgencia — un triaje rápido prefiere parcial; una investigación completa prefiere esperar todo.

## Límites y cuotas {#limites-e-quotas}

- **Por minuto:** hay un límite de consultas por organización (se verifica al enviar; el exceso devuelve 429).
- **Duración:** los jobs se cancelan si superan el tiempo límite (generalmente 5 min para Wazuh/CrowdStrike, 30 min para Sophos XDR).
- **Resultados:** cada integración tiene su propio límite (ej.: Wazuh devuelve hasta 10 mil registros por consulta).

Si recibes un error de cuota o timeout, revisa el statement (hazlo más específico) o divídelo en dos búsquedas.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

| Acción | Permiso | Perfil |
|------|-----------|--------|
| Enviar consulta en vivo | `query.run` | Operator+ |
| Guardar consulta como regla de correlación | `query.save` | Engineer+ |
| Ver resultados | — | Cualquiera en la organización |

## Casos prácticos {#casos-de-prático}

| Escenario | Cómo hacerlo |
|---------|-----------|
| **IOC en múltiples plataformas** | Selecciona Wazuh + CrowdStrike, usa el dialecto de cada una y busca por hash/IP/dominio |
| **Investigar lateral movement** | Busca eventos de autenticación y de proceso en Defender, eventos de red en Wazuh, datos de endpoint en CrowdStrike |
| **Auditar el acceso a un recurso crítico** | Busca por nombre de archivo (S3) + eventos de acceso (Wazuh) + actividad de cuenta (Defender) |
| **Confirmar una campaña** | Busca el mismo indicador en Sophos (XDR) + CrowdStrike (FQL) — si aparece en ambas, es un atacante real, no un falso positivo |

## Próximos pasos {#próximos-passos}

- **¿Quieres guardar esta búsqueda para reutilizarla?** Guárdala como una **Regla de Correlación** en **Detecta → Correlación** (requiere `query.save`).
- **¿Necesitas revisar alertas de detección?** Ve a **Detecta → Detecciones**.
- **¿Quieres buscar datos ya entregados (no en vivo)?** Busca directamente en el destino que los recibió. Consulta [dónde buscar eventos](./search.md).
- **¿Datos más antiguos?** Consulta directamente el destino (ej.: Kibana para Elastic, Splunk para Splunk).
