---
sidebar_position: 3
title: Catálogo de fuentes
description: "Las nueve fuentes de enriquecimiento de CentralOps, como tablas del cliente, GeoIP, OpenCTI, VirusTotal y GreyNoise: qué devuelve cada una y qué exige."
---

# Catálogo de fuentes

Esta página describe las nueve fuentes de enriquecimiento disponibles hoy. La lista **no es fija en el código de la consola**: la pantalla en **Enriquece → Enriquecimiento → Catálogo** siempre refleja exactamente lo que tu instalación tiene registrado, así que usa `GET /api/collectors/enrichment/enrichers` (o la propia pantalla) como fuente de verdad si este texto queda desactualizado.

## Tabla del cliente (clave exacta), `table_exact` {#tabela-do-cliente-chave-exata-table_exact}

| | |
|---|---|
| Modo | por evento |
| Egreso | ninguno |
| Tipos de clave | `ip`, `domain`, `url`, `file_hash`, `cve`, `mac`, `user`, `container_id` |
| ¿Requiere configuración externa? | No |

Hace coincidir la clave del evento con **tu propia tabla**, por igualdad exacta. Es el enricher genérico: como defines libremente los campos de la tabla, sirve para cualquier contexto que ya tengas en una hoja de cálculo o en un export de otro sistema: usuario → departamento, hostname → dueño, hash → veredicto interno, CVE → prioridad de parche de tu empresa.

Los campos que devuelve son exactamente los que pusiste en cada fila de la tabla; no hay una lista fija.

## Tabla del cliente (CIDR, prefijo más específico), `table_cidr` {#tabela-do-cliente-cidr-prefixo-mais-específico-table_cidr}

| | |
|---|---|
| Modo | por evento |
| Egreso | ninguno |
| Tipos de clave | `ip` |
| ¿Requiere configuración externa? | No |

Hace coincidir una IP con tu tabla de rangos de red (CIDR), siempre por el prefijo **más específico**. Si la tabla tiene `10.0.0.0/16` y `10.0.5.0/24`, un evento con la IP `10.0.5.7` recibe el resultado del `/24`, no el del `/16`. Es la fuente adecuada para el plan de direccionamiento corporativo, el inventario de red exportado de una herramienta de gestión, o listas de bloqueo distribuidas en CIDR.

Consulta el paso a paso completo en [Cómo enriquecer un evento](./how-to-enrich.md).

## GeoIP / ASN (MaxMind), `geoip` {#geoip--asn-maxmind-geoip}

| | |
|---|---|
| Modo | por evento |
| Egreso | ninguno |
| Tipos de clave | `ip` |
| ¿Requiere configuración externa? | Sí, una base `.mmdb` montada en el worker |

País, ciudad, coordenadas y ASN a partir de una base MaxMind (`GeoLite2-City`, `GeoLite2-Country` o `GeoLite2-ASN`, gratuitas con cuenta; o las GeoIP2 comerciales). No usa red: el archivo se abre con `mmap` y la consulta cuesta microsegundos, por eso es la fuente adecuada para alimentar la **detección en vuelo** (`_centralops.enrichment.geo.country_iso ne "BR"` es una regla válida).

:::warning[La base no viene con el producto]
La licencia de MaxMind no permite redistribuir el archivo. Descárgalo con tu cuenta, colócalo en la carpeta `compose/geoip` de la instalación (o apunta `ENRICH_GEOIP_HOST_DIR` a otra) y, en la fuente, informa **solo el nombre del archivo** (`file: GeoLite2-City.mmdb`) y el `kind` (`city`, `country` o `asn`). Una ruta con directorio se rechaza. Para ciudad y ASN en el mismo evento, crea dos fuentes, una por base.
:::

| Campo | Descripción |
|---|---|
| `country_iso` / `country_name` / `continent_code` | País (city, country) |
| `city` / `subdivision` / `subdivision_iso` | Ciudad y estado (city) |
| `latitude` / `longitude` / `accuracy_radius_km` | Coordenadas aproximadas (city) |
| `timezone` | Huso horario IANA (city) |
| `asn` / `asn_org` | Autonomous System y su organización (asn) |

## TAXII 2.1, `taxii` {#taxii-21-taxii}

:::tip[Un conector, cualquier plataforma de threat intel]
TAXII 2.1 es un estándar OASIS, y MISP, OpenCTI, Anomali, ThreatConnect y EclecticIQ lo hablan todos. Si tu plataforma expone una colección TAXII, este enricher la consume sin necesidad de un conector específico. El soporte de STIX/TAXII 2.1 es un criterio de evaluación estándar de TIP en el mercado.
:::

| | |
|---|---|
| Modo | por evento |
| Egreso | interno (traemos la lista; nada de tu entorno sale) |
| Tipos de clave | `ip`, `domain`, `url`, `file_hash`, `mac` |
| ¿Requiere configuración externa? | Sí, URL del servidor, id de la colección y credencial |

Descarga periódicamente una colección TAXII y la materializa como una tabla local. Al ejecutarse **por evento**, alimenta las reglas de detección en pipeline.

Cuándo usar este en lugar del conector de OpenCTI: siempre que la plataforma no sea OpenCTI, o cuando quieras evitar el acoplamiento a su API interna. El conector de OpenCTI habla GraphQL, que es su API y cambió de esquema entre 5.x y 6.x. A cambio, trae campos propios (score de OpenCTI, marcaciones TLP resueltas) que TAXII entrega de forma menos completa, porque las dependencias dentro del bundle no siempre vienen resueltas.

**Campos que devuelve:**

| Campo | Descripción |
|---|---|
| `kind` | Tipo de clave normalizado |
| `stix_id` | Id del Indicator STIX |
| `indicator_name` | Nombre del indicador |
| `confidence` | Confianza de 0 a 100 |
| `valid_from` / `valid_until` | Ventana de validez |
| `kill_chain_phases` | Fases, ej.: `command-and-control` |
| `labels` | Etiquetas STIX, ej.: `malicious-activity` |
| `has_markings` | Hay una marcación (TLP) que respetar |
| `created` / `modified` | Fechas del objeto STIX |
| `source` | Siempre `"taxii"` |

**Configuración:**

| Campo | Obligatorio | Qué es |
|---|---|---|
| `url` | Sí | Solo la dirección base, ej.: `https://tip.exemplo` |
| `api_root` | No (por defecto `/taxii2/`) | Ruta de la api-root. Varía según la plataforma (`/taxii2/`, `/api/v21/`) |
| `collection` | Sí | Id de la colección a consumir |
| `auth_mode` | No (por defecto `bearer`) | `bearer`, `basic` o `none`. El estándar OASIS sugiere `basic`; las plataformas comerciales suelen usar `bearer` |
| `username` | Solo para `basic` | El usuario. La contraseña es la credencial de la fuente |
| `min_confidence` | No (por defecto 0) | Piso de confianza del indicador |
| `page_size` / `max_pages` | No | Paginación y tope por carga |

:::note[Por qué `url` y `api_root` son campos separados]
El guard de egreso del proyecto rechaza una URL con ruta, a propósito, y es él quien aplica la allowlist de host y CIDR. Como la api-root de TAXII siempre tiene ruta, juntar ambos exigiría aflojar el guard justamente en el campo que viaja con la credencial en el header `Authorization`. Por separado, la base pasa por la allowlist y la ruta se valida aparte.
:::

**Qué se descarta en la carga**, y por qué:

- Indicador **revocado** o **fuera de la vigencia**. La intel vencida es la mayor fuente de falsos positivos en un feed, y filtrar aquí evita depender de que alguien recuerde escribir la condición en cada regla nueva. Cada descarte se **cuenta por motivo** (`expired`, `revoked`, `low_confidence`, `unsupported_pattern`) en el registro de carga de la pestaña Ejecución y en la métrica `collector_enrich_indicators_skipped_total`; y un indicador que vence *después* de la carga deja de coincidir de inmediato (`reason="expired_at_lookup"`), sin esperar la siguiente carga.
- Indicador **por debajo de `min_confidence`**.
- Patrón STIX **compuesto** (`AND`/`OR`). Hacer coincidir un evento con él exigiría evaluar la expresión completa; evaluar solo el primer término daría un hit equivocado en silencio.
- Objetos que no son `indicator`. El filtro `match[type]=indicator` se ejecuta **en el servidor**, así que malware, campañas y relaciones ni siquiera viajan.

## OpenCTI, `opencti` {#opencti-opencti}

:::tip[Configura en Enriquecimiento → Fuentes antes de usar en una regla]
Este enricher necesita conocer la dirección de tu instancia y tener una credencial. Eso es una **fuente configurada**: crea una en **Enriquecimiento → Fuentes**, y después la regla de la política solo cita su nombre. La credencial se envía una única vez, el servidor la cifra, y ni la API ni la pantalla la devuelven: lo que ves después es solo "credencial registrada".
:::

| | |
|---|---|
| Modo | por evento |
| Egreso | interno (la instancia es tuya) |
| Tipos de clave | `ip`, `domain`, `url`, `file_hash`, `mac` |
| ¿Requiere configuración externa? | Sí. URL de tu instancia + token de API |

Sincroniza periódicamente los indicadores (observables) de tu instancia propia de OpenCTI a una tabla local, y hace coincidir la clave del evento con ella. Al ejecutarse **por evento**, el resultado alimenta las reglas de detección en pipeline, a diferencia de una consulta remota, que llegaría demasiado tarde para eso. Como la instancia es tuya, ningún dato de tu entorno sale hacia afuera.

**Campos que devuelve:**

| Campo | Descripción |
|---|---|
| `score` | Score de OpenCTI (0 a 100) |
| `entity_type` | Tipo del observable (`IPv4-Addr`, `Domain-Name`, `StixFile`, ...) |
| `kind` | Tipo de clave normalizado (`ip`, `domain`, `url`, `file_hash`, `mac`) |
| `opencti_id` | Id interno del observable en OpenCTI |
| `created_at` / `updated_at` | Fechas de creación y última actualización |
| `markings` | Marcaciones TLP/PAP |
| `labels` | Etiquetas asignadas en OpenCTI |
| `created_by` | Quién reportó el indicador (el feed o el analista) |
| `source` | Siempre `"opencti"`, indica de dónde vino el dato |

**Configuración:**

| Campo | Obligatorio | Qué es |
|---|---|---|
| `url` | Sí | Dirección base de tu instancia, ej.: `https://opencti.interno` |
| `preset` | No (por defecto `ip`) | Qué buscar. Consulta la tabla de abajo |
| `page_size` | No (por defecto 500) | Ítems por página al sincronizar |
| `max_pages` | No (por defecto 40) | Tope de páginas por actualización. Protege contra una instancia muy grande que drene el ciclo completo |
| `min_score` | No (por defecto 0) | Solo trae indicadores con score igual o superior a este valor |

La credencial no aparece aquí: es un campo propio de la fuente configurada, no de la configuración.

### Elige el preset según el tipo de indicador {#escolha-o-preset-pelo-tipo-de-indicador}

El preset filtra **en el servidor de OpenCTI**. Una tabla de IP no descarga hashes y URLs para descartarlos después, lo que cambia bastante el tiempo de sincronización en una base grande.

| Preset | Trae |
|---|---|
| `ip` | `IPv4-Addr` y `IPv6-Addr` |
| `domain` | `Domain-Name` y `Hostname` |
| `url` | `Url` |
| `file_hash` | `StixFile` y `Artifact` (SHA-256, MD5, ...) |
| `mac` | `Mac-Addr` |
| `all_observables` | Todos los tipos anteriores en una sola tabla |
| `indicators` | Indicadores STIX en lugar de observables. Consulta abajo |

### El preset `indicators` es el que cambia el juego {#o-preset-indicators-é-o-que-muda-o-jogo}

Un observable responde "esta IP está en la base". Un indicador responde "esta IP es un C2 conocido, activo, con confianza 80". La diferencia aparece en cuatro campos extra:

| Campo | Por qué importa |
|---|---|
| `valid_until` y `revoked` | Un indicador expirado o revocado se **descarta en la carga**, y el descarte se cuenta por motivo en el registro de carga. Un indicador que vence después de la carga deja de coincidir de inmediato (`expired_at_lookup`). La intel vencida es la mayor fuente de falsos positivos en un feed de threat intel: sin ese corte, la alerta se dispara por una IP que fue C2 hace dos años y hoy pertenece a una CDN |
| `confidence` | Separa lo que un analista marcó como confiable de lo que entró por importación automática |
| `detection` | El indicador fue marcado como accionable para detección |
| `kill_chain_phases` | La fase (`command-and-control`, `delivery`, `exfiltration`). Es lo que convierte un hit en contexto accionable en el SIEM |

Los indicadores con patrón STIX compuesto (`AND`/`OR`) se omiten a propósito: hacer coincidir un evento con ellos exigiría evaluar la expresión completa, y una evaluación parcial daría un hit equivocado en silencio.

:::caution[Revisa la query contra tu versión de OpenCTI antes de usar en producción]
El esquema GraphQL de OpenCTI cambió entre las versiones 5.x y 6.x. Si la sincronización no trae nada, ese es el primer lugar donde revisar. El campo `query` en la configuración acepta una query propia, que es la salida para instancias divergentes.
:::

## VirusTotal, `virustotal` {#virustotal-virustotal}

:::tip[Configura en Enriquecimiento → Fuentes antes de usar en una regla]
Como OpenCTI, este enricher exige una credencial. Crea una **fuente configurada** en **Enriquecimiento → Fuentes** con tu clave de API; la regla después cita solo su nombre. La clave se envía una única vez y el servidor la cifra; la API nunca la devuelve.
:::

| | |
|---|---|
| Modo | **por lote** |
| Egreso | **envía a un tercero** |
| Tipos de clave | `ip`, `domain`, `file_hash` |
| ¿Requiere configuración externa? | Sí, clave de API |

Consulta la reputación de un indicador en la API v3 de VirusTotal. Al ejecutarse por lote, el resultado llega al evento antes de que se enrute, pero **no** alimenta las reglas de detección en pipeline, que ya se ejecutaron por evento antes de que este enriquecimiento ocurriera.

**Campos que devuelve:**

| Campo | Descripción |
|---|---|
| `malicious` / `suspicious` / `harmless` / `undetected` | Cuántos engines clasificaron el indicador en cada categoría |
| `total_engines` | Total de engines que respondieron |
| `malicious_ratio` | `malicious / total_engines`, de 0.0 a 1.0 |
| `reputation` | Score de reputación de la comunidad VirusTotal |
| `last_analysis_date` | Fecha (epoch) del último análisis |
| `tags` | Tags asignados por VirusTotal |
| `source` | Siempre `"virustotal"` |

**Configuración:**

| Campo | Obligatorio | Qué es |
|---|---|---|
| `key_kind` | No (por defecto `ip`) | `ip`, `domain` o `file_hash`. Una instancia del enricher resuelve un tipo a la vez |
| `max_keys_per_batch` | No (por defecto 25) | Tope de indicadores consultados por lote |

La clave de API no aparece en la tabla porque no es configuración: es el campo **Credencial** de la fuente, que se envía una vez y el servidor cifra.

:::danger[La clave pública libera solo 4 consultas por minuto]
Sin un `when` restrictivo en la regla, un lote de 200 eventos con indicadores distintos consume la cuota diaria de una clave gratuita en segundos. Restringe la regla para consultar solo lo que necesita, por ejemplo solo indicadores que una regla anterior ya marcó como desconocidos.

El gate `when` se evalúa **antes** de la llamada, así que lo que bloquea no sale de tu infraestructura ni gasta cuota.

Toda consulta a VirusTotal envía un indicador de tu entorno (una IP, un hash) hacia afuera. Confirma que eso es aceptable para el tipo de dato antes de habilitar.
:::

## AbuseIPDB, `abuseipdb` {#abuseipdb-abuseipdb}

:::tip[Configura en Enriquecimiento → Fuentes antes de usar en una regla]
Exige una clave de API. Crea la **fuente configurada** con la clave; la regla cita solo su nombre.
:::

| | |
|---|---|
| Modo | **por lote** |
| Egreso | **envía a un tercero** |
| Tipos de clave | `ip` |
| ¿Requiere configuración externa? | Sí, clave de API (plan gratuito: 1.000 consultas/día) |

Reputación de IP según reportes de la comunidad: `abuse_confidence_score` (0–100), cuántos reportes y de cuántos usuarios, la última fecha, y el contexto de red (ISP, tipo de uso, país, Tor). **Las IP privadas, loopback y link-local nunca salen** hacia el proveedor.

**MISS tiene semántica:** la API responde para cualquier IP pública, incluso una sin ningún reporte. Una IP sin reportes, o con score por debajo de `min_confidence_score`, se trata como **no encontrada** — así el negative caching funciona y la regla solo coincide con lo que interesa. Para "cualquier reporte", deja `min_confidence_score` en 0; para "probable abuso", usa 75.

| Campo | Descripción |
|---|---|
| `abuse_confidence_score` | Confianza de abuso, 0 a 100 |
| `total_reports` / `num_distinct_users` | Reportes en la ventana y usuarios distintos |
| `last_reported_at` | Último reporte (ISO) |
| `country_code` / `usage_type` / `isp` / `domain` / `hostnames` | Contexto de red |
| `is_tor` / `is_whitelisted` | Nodo Tor; allowlist del proveedor |
| `source` | Siempre `"abuseipdb"` |

**Configuración:** `max_age_days` (por defecto 90), `min_confidence_score` (por defecto 0), `max_keys_per_batch` (por defecto 25), `requests_per_minute` (60) y `requests_per_day` (1.000, el plan gratuito). Con N workers usando la misma clave, divide las cuotas entre N.

## AlienVault OTX, `otx` {#alienvault-otx-otx}

:::tip[Configura en Enriquecimiento → Fuentes antes de usar en una regla]
Exige una clave de API (gratuita). Una instancia resuelve un tipo de clave a la vez: crea una fuente por tipo si necesitas IP y dominio.
:::

| | |
|---|---|
| Modo | **por lote** |
| Egreso | **envía a un tercero** |
| Tipos de clave | `ip`, `domain`, `file_hash`, `url` |
| ¿Requiere configuración externa? | Sí, clave de API |

Pulses de la comunidad OTX que citan el indicador: cuántos, los nombres más recientes, adversario, familias de malware, tags y sectores; más `reputation` y si OTX considera el indicador **benigno** (`whitelisted`, con las fuentes en `validation`). **MISS = ningún pulse**; un indicador que aparece solo en la allowlist de OTX también es MISS, para que una regla "coincidió pulse" nunca se dispare por él.

| Campo | Descripción |
|---|---|
| `pulse_count` / `pulses` | Cuántos pulses y los nombres (hasta `max_pulses`) |
| `tags` / `adversaries` / `malware_families` / `industries` | Unión de lo que declaran los pulses |
| `first_seen` / `last_seen` | Pulse más antiguo y modificación más reciente |
| `reputation` | Reputación OTX |
| `whitelisted` / `validation` | OTX lo considera benigno; fuentes de la allowlist |
| `source` | Siempre `"otx"` |

**Configuración:** `key_kind` (por defecto `ip`), `max_pulses` (5), `max_keys_per_batch` (25), `requests_per_minute` (60). Las URL se escapan en la ruta; IPv6 se detecta por el valor.

## GreyNoise, `greynoise` {#greynoise-greynoise}

| | |
|---|---|
| Modo | **por lote** |
| Egreso | **envía a un tercero** |
| Tipos de clave | `ip` |
| ¿Requiere configuración externa? | Opcional en el plan community (sin clave, ~50/día; con clave gratuita, ~100/día); obligatoria en enterprise |

El enricher de **reducción de ruido**: `noise` = la IP está escaneando todo internet (no es tráfico dirigido a ti); `riot` = es un servicio legítimo conocido (CDN, DNS público, actualización de SO). Los dos son motivo para no despertar al analista, y por eso GreyNoise suele ser la **primera** regla de la política, marcando el evento con un tag que las reglas siguientes usan en el `when` para omitir la consulta cara.

`tier: community` usa `/v3/community/<ip>`; `tier: enterprise` usa `/v2/noise/context/<ip>` y devuelve también actor, tags de comportamiento, CVE explotadas, VPN/bot/spoofable, ASN, país y organización. **MISS = GreyNoise nunca vio la IP**, lo que es información: tráfico dirigido, no ruido. Por eso el negative TTL es corto (1 h).

| Campo | Descripción |
|---|---|
| `noise` / `riot` / `classification` | Ruido de internet; servicio conocido; `benign`/`malicious`/`unknown` |
| `name` / `link` | Servicio (riot) o actor (enterprise); página en GreyNoise |
| `first_seen` / `last_seen` | Observaciones |
| `tags` / `cve` / `vpn` / `bot` / `spoofable` | Comportamiento (enterprise) |
| `country_code` / `asn` / `organization` | Red (enterprise) |
| `tier` / `source` | De dónde vino; siempre `"greynoise"` |

**Configuración:** `tier` (por defecto `community`), `max_keys_per_batch` (25), `requests_per_minute` (10), `requests_per_day` (100). En enterprise, sube las cuotas a las de tu plan.

:::warning[Común a los cuatro proveedores remotos]
La cuota se respeta **antes** de la solicitud: lo que supera el límite queda sin enriquecer en este ciclo y se vuelve a preguntar en el siguiente, nunca se guarda como "limpio". Un 429 detiene el lote según el `Retry-After` del proveedor y abre el breaker de la fuente; una credencial rechazada aparece como error de autenticación en el registro de actividad, no como "nada coincidió". Las IP privadas nunca salen de tu infraestructura.
:::

## Próximos pasos {#próximos-passos}

- **¿Aún no configuraste nada?** Empieza por [Cómo enriquecer un evento](./how-to-enrich.md).
- **¿Quieres entender primero los conceptos?** Consulta [Qué es el enriquecimiento](./overview.md).
