---
sidebar_position: 3
title: Wazuh
description: Conecta el Manager y el Indexer de Wazuh para recolectar y normalizar alertas y, si quieres, usa Wazuh también como destino, con protección anti-loop.
---

# Wazuh

CentralOps se conecta a tu **Wazuh** para recolectar alertas automáticamente, normalizarlas y dejarlas disponibles para búsqueda, investigación y enrutamiento. **Wazuh es una FUENTE** de detecciones (CentralOps tira del Indexer) y **opcionalmente también un DESTINO**, que recibe de vuelta eventos ya normalizados.

## Cuándo usarla {#quando-usar}

- **Centralizar varios entornos Wazuh** — tu organización tiene más de un Wazuh (por región, cliente o unidad) y quieres ver todas las alertas en un solo lugar, con un panel único.
- **Normalizar antes de investigar** — las alertas de Wazuh llegan en formatos variados; CentralOps estandariza los campos (fecha/hora, severidad, título, etc.) para que el analista busque y correlacione sin preocuparse por el formato de origen.
- **Reaprovechar Wazuh como destino** — después de normalizar los eventos, quieres reenviarlos a Wazuh (o a otros destinos como Splunk y S3 al mismo tiempo) para mantener una copia consistente.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Necesitarás los datos de acceso a Wazuh, que normalmente proporciona tu equipo de infraestructura. Solicítalos antes de empezar:

| Ítem | Para qué sirve |
| --- | --- |
| **URL del Manager** + usuario y contraseña | Permite a CentralOps consultar agentes e índices. |
| **URL del Indexer** + usuario y contraseña | Es de donde se leen las alertas. |
| **Certificado TLS** (opcional) | Necesario solo si Wazuh usa un certificado propio (no público). |

:::info
Los certificados, las direcciones de red y las credenciales de servicio los define el equipo de infraestructura en el momento del despliegue. Si alguno de estos datos necesita ajustarse, habla con el administrador de la plataforma.
:::

## Paso 1: Crear la integración de recolección {#passo-1-criar-a-integração-de-coleta}

1. Accede al menú **Recolecta → Integraciones**.
2. Haz clic en **Agregar integración**.
3. En el selector de plataforma, elige **Wazuh** y avanza.
4. Completa los datos del **Manager**:
   - **Nombre** de la integración (p. ej.: `Wazuh - Producción`).
   - **URL del Manager** y las credenciales de acceso.
   - Deja la verificación de SSL **marcada** (recomendado).
5. Completa los datos del **Indexer**:
   - **URL del Indexer** y las credenciales de acceso.
   - El campo de certificado puede quedar vacío cuando Wazuh usa un certificado público. Si tu entorno usa un certificado propio, pide orientación al administrador de la plataforma, ya que ese certificado se aprovisiona en el momento del despliegue.
6. Haz clic en **Probar conexión**. CentralOps verifica:
   - Si puede alcanzar el Manager y el Indexer.
   - Si las credenciales son correctas.
   - Si el certificado es válido.
7. Con la prueba exitosa, haz clic en **Guardar**.

## Paso 2: Confirmar que la recolección funciona {#passo-2-confirmar-que-a-coleta-está-funcionando}

1. Accede a **Visión general → Salud del pipeline** y ubica la integración Wazuh. El estado debe aparecer como **Activo**.
2. Busca en el destino que recibió los eventos, filtrando por `platform:wazuh`.
3. Verás las alertas recolectadas de Wazuh ya normalizadas en el formato canónico de CentralOps.

**Qué recolecta CentralOps:** cada pocos minutos, lee las alertas más recientes del Wazuh Indexer y las normaliza automáticamente — convirtiendo campos como fecha/hora, severidad y título al formato estandarizado de la plataforma. No necesitas configurar nada para esto: la recolección empieza en cuanto la integración se guarda y se valida.

:::tip[Wazuh de alto volumen: recolecta solo lo que importa]
De forma predeterminada, se recolectan **todos** los niveles de regla — incluso los informativos, que suelen ser la mayor parte del volumen. Si ya descartas la severidad baja en el enrutamiento, ese corte puede trasladarse a la consulta al Indexer con el **[filtro de recolección](../pipelines/collection-filters.md)** (nivel mínimo de regla).

Marca la diferencia cuando el volumen es alto: en un entorno real, el 97,6 % de lo que se recolectaba se descartaba justo después por el enrutamiento, y el colector terminó 15 horas atrasado respecto del presente. Lee la página antes de activarlo — lo que se filtra en el origen nunca entra a la plataforma.
:::

:::warning[Anti-loop: Wazuh como fuente y destino]
Un evento **recolectado de un Wazuh nunca se reenvía al mismo Wazuh**. Internamente, CentralOps suprime los eventos de fuente Wazuh cuando se entregarían al destino predeterminado de seguridad (wazuh-default) o a cualquier destino syslog que apunte de vuelta al manager del que se recolectó el evento. Sin esa supresión, el evento se reindexaría en Wazuh → se recolectaría de nuevo como nuevo → se entregaría otra vez, causando un loop infinito.

Si lo enrutas a un syslog cuyo host coincide con el host del manager de Wazuh, será suprimido (contabilizado como `loop_blocked` en el log). Esto es **intencional y no es una pérdida** — es un diseño para romper el acoplamiento bidireccional. Si quieres redirigir eventos recolectados de un Wazuh A hacia otro Wazuh B, usa direcciones diferentes.
:::

## Paso 3 (opcional): Usar Wazuh como destino {#passo-3-opcional-usar-o-wazuh-como-destino}

Desde la versión 2.0, CentralOps enruta eventos normalizados a **varios destinos en paralelo** (Wazuh, Splunk, S3, Sentinel y otros). Wazuh es solo uno de los destinos posibles — no el destino único.

:::note[Disponible solo para administradores]
Las pantallas **Destinos**, **Rutas** y **Flujo de datos** solo aparecen para los administradores de la plataforma. Si no las ves en el menú, habla con un administrador.
:::

### 3.1 Crear el destino Wazuh {#31-criar-o-destino-wazuh}

1. Accede a **Enruta → Destinos**.
2. Haz clic en **Agregar destino**.
3. Elige el tipo de envío: **Syslog RFC 5424** (recomendado para Wazuh) o **JSONL** como alternativa.
4. Completa:
   - **Nombre** del destino (p. ej.: `Wazuh Producción`).
   - **Host** y **Puerto** de Wazuh.
   - **Protocolo**: TLS, con la verificación de TLS marcada (recomendado).
5. Haz clic en **Probar conexión** y luego en **Guardar**.

### 3.2 Crear la regla de enrutamiento {#32-criar-a-regra-de-roteamento}

La regla de enrutamiento define **qué eventos** van al destino Wazuh.

1. Accede a **Enruta → Rutas**.
2. Haz clic en **Agregar ruta**.
3. Configura la regla:
   - **Nombre** (p. ej.: `Enviar a Wazuh`).
   - **Condición**: déjala vacía para enviar todos los eventos, o define un filtro (p. ej.: solo eventos de severidad alta).
   - **Destino**: selecciona el destino Wazuh creado en el paso anterior.
   - Marca la opción de **ruta final** si quieres que el procesamiento se detenga después de esta ruta.
4. Haz clic en **Guardar**.

A partir de ahí, todos los eventos que cumplan la condición se enviarán a Wazuh.

### 3.3 Verificar la entrega {#33-verificar-a-entrega}

En Wazuh, busca las alertas más recientes. Los eventos enviados por CentralOps incluyen un bloque de **metadatos internos del evento**, con información de origen como la integración de recolección, la plataforma de origen y la hora de la recolección. Esos metadatos ayudan a identificar que el evento pasó por CentralOps.

## Enviar a varios destinos al mismo tiempo {#enviar-para-vários-destinos-ao-mesmo-tempo}

CentralOps permite el **envío simultáneo a varios destinos** — el mismo evento puede ir a Wazuh y a otros destinos. Basta con crear más de una ruta.

**Ejemplo 1 — Wazuh y Splunk juntos**

1. Crea el destino Wazuh (según el Paso 3).
2. Crea el destino Splunk (consulta la [documentación de Splunk](../outputs/destination-splunk-hec.md)).
3. Crea **dos rutas** sin condición (todos los eventos): una para Wazuh (no final) y otra para Splunk (final).
4. Resultado: todos los eventos van a los dos destinos.

**Ejemplo 2 — Wazuh solo para alertas críticas; S3 para todo**

1. Crea el destino Wazuh.
2. Crea el destino S3.
3. Crea **dos rutas**: la primera con la condición de severidad alta enviando a Wazuh (final); la segunda sin condición enviando a S3 (captura todo).
4. Resultado: las alertas de severidad alta van a Wazuh; todo lo demás va a S3.

Para más detalles sobre condiciones y enrutamiento, consulta [Enrutamiento](../outputs/routing.md) y [Destinos](../outputs/destinations.md).

## Solución de problemas {#solução-de-problemas}

| Síntoma | Qué hacer |
| --- | --- |
| **Falla al conectar** ("connection refused") | Confirma que la **URL** es correcta (incluido `https://`). Si el error persiste, puede haber un bloqueo de red entre CentralOps y Wazuh — habla con el administrador de la plataforma. |
| **Credenciales inválidas** (no autorizado) | Verifica que el usuario y la contraseña sean correctos y que el usuario tenga permiso de lectura en Wazuh. Si la contraseña se cambió recientemente, actualízala en la integración. |
| **Error de certificado SSL** | Si Wazuh usa un certificado propio, el certificado correcto debe estar aprovisionado por el equipo de infraestructura — habla con el administrador de la plataforma. No desactives la verificación de SSL en producción. |
| **Indexer sobrecargado** (muchas solicitudes o clúster inestable) | Es un límite del lado de Wazuh, generalmente por falta de espacio o capacidad. Contacta al administrador de Wazuh para liberar espacio o aumentar la capacidad del Indexer. |
| **Eventos recolectados, pero no llegan a Wazuh como destino** | En **Enruta → Rutas**, confirma que existe una ruta apuntando al destino Wazuh y que la condición incluye tus eventos. En **Enruta → Destinos**, confirma que el destino Wazuh está saludable. Para más señales, consulta **Visión general → Salud del pipeline**. |

## Próximos pasos {#próximos-passos}

- **¿Confirmar que los datos están llegando?** Consulta el [Dashboard](../operations/dashboard.md) (menú **Visión general → Dashboard**).
- **¿Configurar enrutamiento condicional?** Consulta [Enrutamiento](../outputs/routing.md).
- **¿Explorar otros destinos?** Consulta [Destinos](../outputs/destinations.md).
- **¿Alertas en cuarentena?** Consulta [Solución de problemas de normalización](../normalization/troubleshooting.md).
- **¿Agregar más integraciones?** Consulta la [Visión general de Integraciones](./overview.md).
