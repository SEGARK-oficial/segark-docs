---
sidebar_position: 4
title: Dónde buscar eventos
description: Por qué la búsqueda de eventos ocurre en el destino y no en la consola, qué ofrecen Detecciones, Queries guardadas y Búsqueda federada, y cómo consultar.
---

# Dónde buscar eventos

:::warning[La consola no busca eventos]
En la edición Community **no existe una pantalla de búsqueda de eventos**. CentralOps es el pipeline: recolecta, estandariza y **entrega**. Quien guarda el evento y responde a las consultas es el **destino** al que lo enrutaste (tu SIEM, data lake o bucket). Es allí donde ocurre la búsqueda.

Lo que ofrece la consola:

- **Detecta → Detecciones**: lo que dispararon las reglas.
- **Detecta → Queries guardadas**: un **catálogo** de definiciones de consulta, para que el equipo cure y reutilice el texto de las búsquedas. No ejecuta consultas ni muestra eventos.
- **Detecta → Búsqueda federada** (solo **Enterprise**): consulta los destinos en el lugar donde está el dato, sin moverlo.

Las pantallas "Investigaciones" y "Respuesta", citadas en versiones antiguas de esta documentación, nunca existieron.
:::

Esta página explica **dónde** buscar cada cosa y cómo armar consultas que aprovechen la normalización: como todo llega al destino con el mismo esquema, una consulta escrita una vez sirve para eventos de cualquier proveedor.

:::info[Búsqueda en vivo federada (multi-vendor)]
La búsqueda de eventos cubre los **eventos ya entregados** a tus destinos. Si necesitas ejecutar una **búsqueda en vivo** directamente en tus integraciones (Sophos, Wazuh, CrowdStrike, Defender, etc.) de forma federada y asíncrona, consulta [Búsqueda federada](./federated-search.md).
:::

## Cuándo usarla {#quando-usar}

- **Investigar un indicador de compromiso (IOC)**: llegó un hash, IP o dominio sospechoso y necesitas ver todos los eventos relacionados con él en los últimos días.
- **Confirmar la entrega al SIEM**: se generó un alerta crítico y quieres confirmar si realmente llegó a Splunk, a Sentinel o al destino esperado — y no quedó retenido en la cola de reenvío.
- **Armar la línea de tiempo de un host**: durante una respuesta a incidentes, necesitas todos los eventos de un mismo equipo afectado dentro de la ventana del incidente, para exportarlos y adjuntarlos al caso.

## Permisos necesarios {#permissões-necessárias}

:::note[Ejecutar una query EN VIVO exige Operator o superior]
La búsqueda de eventos permite buscar eventos **ya entregados a tus destinos** con filtros y palabras clave. Si tu rol es Viewer, puedes ver los resultados ya recolectados sin restricción.

Sin embargo, **ejecutar una búsqueda EN VIVO en la fuente** (que dispara una recolección en el cliente y cuesta $) exige el rol **Operator** o superior. Si intentas buscar y recibes un error 403, es porque tu cuenta es Viewer. Pide al administrador que te promueva a Operator.
:::

:::note[Guardar una query exige Engineer o superior]
Guardar una búsqueda para reutilizarla después, o programar una búsqueda para que corra automáticamente, exige el rol **Engineer** o superior. Viewer y Operator pueden ejecutar búsquedas, pero no guardarlas.
:::

## Cómo armar una búsqueda {#como-montar-uma-busca}

La pantalla tiene tres áreas principales:

1. **Campo de búsqueda** (arriba) — donde escribes los términos. Ofrece sugerencias mientras escribes.
2. **Filtros rápidos** (lateral izquierdo) — casillas de selección para refinar sin escribir.
3. **Resultados** (área principal) — la lista de eventos encontrados, paginada.

### Filtros rápidos {#filtros-rápidos}

En lugar de escribir, puedes hacer clic en los filtros del lateral izquierdo. Cada filtro seleccionado restringe aún más el resultado (funciona como un "y también"):

- **Severidad**: Crítica, Alta, Media, Baja.
- **Plataforma de origen**: de dónde vino el evento (por ejemplo, Sophos o Wazuh).
- **Destino de entrega**: a dónde se envió el evento (Wazuh, Splunk, S3, Elastic, Sentinel, Kafka y otros configurados).
- **Ruta**: el nombre de la regla de enrutamiento que procesó el evento.
- **Estado de entrega**: si el evento fue aceptado, enviado con éxito, o quedó en la cola de reenvío.
- **Período**: últimas 24 horas, 7 días, 30 días o un intervalo personalizado.

La lista de destinos que aparece como filtro refleja los destinos que el administrador configuró en la plataforma.

### Términos de búsqueda {#termos-de-busca}

En el campo de búsqueda combinas condiciones en el formato `campo:valor`. Usa los conectores para refinar:

| Conector | Para qué sirve | Ejemplo |
|----------|----------------|---------|
| `:` | Igual a | `severidade:critica` |
| `AND` | Cumple las dos condiciones | `severidade:critica AND destino:splunk` |
| `OR` | Cumple al menos una | `severidade:critica OR severidade:alta` |
| `NOT` | Excluye lo que coincida | `NOT severidade:baixa` |
| `[X TO Y]` | Intervalo (fechas o números) | `data:[2026-04-27 TO 2026-04-28]` |
| `*` | Comodín (cualquier continuación) | `titulo:"trojan*"` |
| `~` | Expresión regular (solo administradores) | `titulo:~"trojan.*"` |

El conector `~` (expresión regular) solo está disponible para administradores. Si tu perfil no tiene ese permiso, la función no es accesible en la búsqueda.

### Campos que puedes filtrar {#campos-que-você-pode-filtrar}

| Campo | Qué representa |
|-------|------------------|
| **Severidad** | Crítica, Alta, Media o Baja |
| **Plataforma de origen** | De dónde vino el evento (por ejemplo, Sophos, Wazuh) |
| **Destino** | A dónde se envió el evento (Wazuh, Splunk, S3, Elastic, Sentinel, Kafka...) |
| **Ruta** | Nombre de la regla de enrutamiento que procesó el evento |
| **Estado de entrega** | Aceptado, enviado o en la cola de reenvío |
| **Título** | Título o descripción del evento |
| **Fecha** | Fecha y hora en que se recibió el evento |
| **Host de origen** | Nombre del equipo afectado |
| **IP de origen** | Dirección IP afectada |

> Filtro por organización: visible solo para administradores que operan múltiples organizaciones.

Los campos adicionales que vengan de tus datos (creados durante la normalización) también pasan a aparecer en las sugerencias después de la primera recolección.

## Ejemplos prácticos {#exemplos-práticos}

### Eventos críticos de una plataforma entregados a un destino {#eventos-críticos-de-uma-plataforma-entregues-a-um-destino}

> "Todos los eventos críticos de Sophos entregados a Splunk."

```
severidade:critica AND plataforma:sophos AND destino:splunk
```

### Búsqueda por palabra en el título {#busca-por-palavra-no-título}

> "Eventos con 'ransomware' en el título."

```
titulo:"ransomware"
```

### Búsqueda por intervalo de tiempo {#busca-por-intervalo-de-tempo}

> "Eventos entre ayer y hoy."

Puedes usar el filtro **Período** en el lateral y elegir un intervalo personalizado, indicando la fecha inicial y la final. O escribir directamente en el campo de búsqueda:

```
data:[2026-04-26 TO 2026-04-27]
```

### Excluir resultados {#excluir-resultados}

> "Eventos críticos que no sean pruebas."

```
severidade:critica NOT titulo:"*test*"
```

### Confirmar entrega con éxito {#confirmar-entrega-com-sucesso}

> "Eventos críticos entregados a Wazuh con éxito."

```
severidade:critica AND destino:wazuh AND status:enviado
```

### Búsqueda con varias condiciones {#busca-com-várias-condições}

> "Eventos críticos o altos de Sophos de los últimos 7 días, entregados a Splunk o S3, excepto los que quedaron en la cola de reenvío."

```
(severidade:critica OR severidade:alta) AND plataforma:sophos AND (destino:splunk OR destino:s3) AND NOT status:reenvio
```

## Guardar una búsqueda {#salvar-uma-busca}

Cuando armas una búsqueda compleja que vas a repetir, ponle un nombre y guárdala para reutilizarla después.

1. Arma la búsqueda en el campo.
2. Usa la opción de guardar la búsqueda en la propia pantalla.
3. Ponle un nombre descriptivo, por ejemplo "Ransomware últimas 24h para el SOC".

Las definiciones de consulta curadas por el equipo quedan reunidas en **Detecta → Queries guardadas**. Es un catálogo: mantienes allí el texto de la consulta y su documentación, para reaplicarlo en el destino sin reescribirlo desde cero.

## Programar una búsqueda {#agendar-uma-busca}

> Disponible para perfiles Engineer o superior, y para administradores.

Puedes pedir que una búsqueda corra automáticamente a intervalos definidos (por ejemplo, diariamente a las 08:00) y recibir el resultado por correo cuando haya coincidencia.

Las programaciones se gestionan en el menú **Detecta → Programaciones** (visible solo para administradores). Allí defines el nombre, la búsqueda y la frecuencia.

## Exportar resultados {#exportar-resultados}

Usa la opción de descarga en la pantalla para bajar el resultado de la búsqueda en uno de estos formatos:

- **CSV** — se abre en hoja de cálculo (Excel, Google Sheets).
- **JSON** — eventos en formato estructurado.
- **PDF** — reporte con formato.

Es útil para compartir con el liderazgo del SOC, adjuntar a un caso de investigación o guardar para auditoría y cumplimiento.

## Qué esperar de los resultados {#o-que-esperar-dos-resultados}

| Comportamiento | Detalle |
|---------------|---------|
| **Ventana de búsqueda** | La búsqueda cubre los eventos recientes (cerca de 7 días). Para datos más antiguos, consulta más abajo. |
| **Límite por búsqueda** | Hay un límite de eventos devueltos por búsqueda. Si la búsqueda es muy amplia y supera el límite, la pantalla muestra un aviso — refina los filtros (período, severidad, destino) para llegar a lo que buscas. |
| **Agregaciones avanzadas** | La búsqueda de eventos no hace sumatorias, gráficos ni estadísticas. Para ese tipo de análisis, usa el panel nativo del destino al que se enviaron los eventos — por ejemplo, Kibana cuando el destino es Elastic, o la interfaz de Splunk cuando el destino es Splunk. La lista de destinos configurados está en **Enruta → Destinos** (visible solo para administradores). |

### Datos anteriores a la ventana de búsqueda {#dados-anteriores-à-janela-de-busca}

La búsqueda de eventos alcanza solo los eventos más recientes. Para consultar eventos más antiguos, accede a ellos directamente en el destino de larga duración que el administrador configuró (por ejemplo, un bucket S3 o un clúster Elastic). La retención a largo plazo (meses o años) depende de que haya un destino de almacenamiento configurado — la configuración de destinos está en **Enruta → Destinos** (visible solo para administradores).

> El tiempo exacto de la ventana de búsqueda y la retención a largo plazo los define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarlos, habla con el administrador de la plataforma.

## Casos de uso comunes {#casos-de-uso-comuns}

| Caso | Cómo armar la búsqueda |
|------|---------------------|
| **Investigación de IOC** | `titulo:"*hash-suspeito*" OR ip_origem:"1.2.3.4"` combinado con el destino esperado |
| **Buscar pruebas/falsos positivos** | `plataforma:sophos AND severidade:critica AND titulo:"*test*"` |
| **Línea de tiempo de un host** | `host_origem:nome-do-host AND data:[now-7d TO now]` |
| **Reporte de cumplimiento** | `severidade:critica AND data:[2026-04-01 TO 2026-04-30]` y luego exportar |
| **Entrega que falló** | filtra por estado "en la cola de reenvío" y por el destino — muestra eventos que aún no llegaron a ese destino |

## Próximos pasos {#próximos-passos}

- **¿Quieres hacer triaje de las detecciones generadas por reglas y búsquedas?** Ve a **Detecta → Detecciones** ([Detecciones](./detections.md)).
- **¿Necesitas guardar y reutilizar el texto de una consulta?** Ve a **Detecta → Queries guardadas**.
- **¿Quieres programar una búsqueda recurrente?** Ve a **Detecta → Programaciones** (solo administradores).
- **¿Necesitas revisar a dónde van los eventos?** Los administradores encuentran la configuración en **Enruta → Destinos** y **Enruta → Rutas**.
- **¿Los datos que buscas están en un destino externo?** Consulta el panel nativo de ese destino (por ejemplo, Kibana para Elastic, Splunk para Splunk).
