---
sidebar_position: 4
title: Quickstart — del evento al destino en 15 minutos
description: Conecta tu primera fuente de seguridad a CentralOps y confirma que los eventos llegan a tu SIEM, en pocos minutos desde la interfaz.
---

# Quickstart: del evento al destino en 15 minutos

CentralOps recolecta telemetría de varias fuentes de seguridad, normaliza todo a un formato canónico (OCSF) y lo entrega a uno o más destinos (SIEMs, data lakes y similares). Esta guía muestra el camino completo: conectar una fuente, crear el destino, escribir la ruta que une uno con otro y ver llegar el primer evento.

## Cuándo usar {#quando-usar}

Usa esta guía cuando vayas a:

- **Conectar tu primera fuente de seguridad** a CentralOps y quieras confirmar que los eventos realmente llegan a tu SIEM.
- **Validar una nueva integración** antes de confiar en ella en producción: probar credenciales, recolección y entrega de una sola vez.
- **Hacer una prueba de concepto** en un entorno de SOC: demostrar al equipo que la telemetría fluye desde la fuente hasta el destino sin necesidad de tocar la infraestructura.

Tiempo estimado: unos 15 minutos. Necesitas una cuenta **administradora** en CentralOps.

## Requisitos previos {#pré-requisitos}

- Tienes una cuenta **administradora** en CentralOps.
- Tienes acceso administrativo a **Sophos Central** de tu organización.
- Generaste un **Client ID** y un **Client Secret** en Sophos.

¿Todavía no tienes las credenciales de Sophos? Sigue la [Guía de integración Sophos](../integrations/sophos.md) y vuelve aquí.

:::info[El camino tiene cuatro piezas, no dos]
Recolectar no basta para entregar. Un evento solo llega a tu SIEM si existe **una integración** que lo traiga, **un destino** que lo reciba y **una ruta** que una a ambos. No existe un destino de fábrica ni una regla que envíe todo a algún lugar por defecto: sin una ruta que coincida, el evento va al destino de fallback o a la DLQ. Los pasos 2, 3 y 4 arman exactamente esas tres piezas.
:::

## Paso 1: obtener las credenciales en Sophos (5 min) {#passo-1-obter-as-credenciais-no-sophos-5-min}

En la consola de Sophos Central:

1. Abre la configuración de credenciales de API de tu organización.
2. Crea una nueva credencial (o agrégala, si ya existe una).
3. Ponle un nombre reconocible, como "CentralOps".
4. Concede al menos permiso de lectura de alertas (y de casos, si usas XDR).
5. Copia el **Client ID** y el **Client Secret** y guárdalos en un lugar seguro.

Anota también:

| Dato | Dónde encontrarlo |
|------|-------------------|
| **Region** | Aparece en la URL de tu Sophos (por ejemplo, `api-eu...` indica la región EU). |
| **Tenant ID** | En la configuración de la organización de Sophos, en el campo de identificación. |

## Paso 2: crear la integración de entrada (4 min) {#passo-2-criar-a-integração-de-entrada-4-min}

1. En el menú lateral, abre **Recolecta → Integraciones**.
2. Haz clic en el botón para agregar una nueva integración.
3. Selecciona **Sophos**.
4. Completa los campos:
   - **Nombre**: algo que identifique la fuente, como "EDR - Endpoints Corporativos".
   - **Client ID**, **Client Secret**, **Tenant ID** y **Region**: los datos del Paso 1.
   - **Organización**: selecciona la organización correcta, si operas en modo multiorganización.
5. Usa la opción de **probar la conexión**. La respuesta debe indicar éxito.
6. **Guarda** la integración.

![Lista de integraciones de CentralOps](/img/centralops/console/console-integracoes.png)

Al guardar, CentralOps almacena las credenciales de forma cifrada, las valida con Sophos y programa la primera recolección.

## Paso 3: crear el destino de salida (2 min) {#passo-3-criar-o-destino-de-saída-2-min}

El destino es adonde van los eventos normalizados. **Una instalación nueva no trae ningún destino listo**: creas el primero aquí.

1. En el menú lateral, abre **Enruta → Destinos** (visible solo para administradores).
2. Usa el botón para agregar un destino.
3. Elige el tipo compatible con tu SIEM. Para Wazuh, usa Syslog RFC 5424 o JSONL; también hay Splunk HEC, S3, Elastic, Kafka y otros.
4. Ponle un nombre al destino, como "SIEM Primario".
5. Completa los datos de conexión (dirección, puerto y seguridad de la conexión).
6. **Prueba la conexión** y **guarda**.

![Destinos configurados](/img/centralops/console/console-destinos.png)

:::tip[¿Quién configura los datos de conexión del destino?]
La dirección, el puerto y los certificados de tu SIEM suelen ser definidos por el equipo de infraestructura al momento del deploy. Si no conoces esos valores, habla con el administrador de la plataforma antes de crear el destino.
:::

## Paso 4: crear la ruta que une fuente y destino (2 min) {#passo-4-criar-a-rota-que-liga-fonte-e-destino-2-min}

La ruta es la pieza que decide **adónde va cada evento**. Sin ella, lo que recolectaste en el Paso 2 no llega al destino del Paso 3.

1. En el menú lateral, abre **Enruta → Rutas**.
2. Haz clic para crear una nueva ruta.
3. Ponle un nombre que describa la intención, como "Sophos al SIEM primario".
4. En la condición, filtra por el proveedor de la integración que creaste.
5. Selecciona el destino del Paso 3.
6. Marca la ruta como **final** si debe terminar la evaluación, y guarda.

![Rutas de entrega](/img/centralops/console/console-rotas.png)

Las rutas se evalúan en orden de prioridad, y **vale la primera regla que coincide**. Una ruta no final continúa la evaluación, lo que permite entregar el mismo evento en más de un lugar.

:::tip
Usa el botón **Simular** antes de confiar en la regla en producción. Ejecuta la condición contra eventos de ejemplo y muestra en qué destinos caería cada uno, sin entregar nada.
:::

## Paso 5: esperar la primera recolección (2 min) {#passo-5-aguardar-a-primeira-coleta-2-min}

Justo después de guardar, la integración queda **esperando la primera recolección**. Espera de 2 a 3 minutos. Cuando Sophos devuelva alertas, los eventos se normalizan y se reenvían según las rutas.

Haz el seguimiento en **Visión general → Salud del pipeline**: cada fuente muestra el volumen por minuto, cuándo fue la última recolección y cuántos eventos cayeron en drift o cuarentena en las últimas 24 horas.

![Salud del pipeline por fuente](/img/centralops/console/console-saude-pipeline.png)

## Paso 6: verificar la entrega (2 min) {#passo-6-verificar-a-entrega-2-min}

Puedes confirmar el éxito de tres formas, de la más definitiva a la de diagnóstico.

### Opción A — en tu destino final (criterio de éxito de punta a punta) {#opção-a--no-seu-destino-final-critério-de-sucesso-de-ponta-a-ponta}

Accede a la interfaz de tu SIEM y busca los eventos recién llegados, filtrando por el proveedor "Sophos" o por una marca de fecha y hora reciente. Si el evento aparece normalizado allí, el pipeline funciona de punta a punta.

### Opción B — por el Flujo de datos (si el destino no está disponible ahora) {#opção-b--pelo-fluxo-de-dados-se-o-destino-estiver-indisponível-agora}

Abre **Enruta → Flujo de datos**. La pantalla muestra la topología en vivo: fuentes a la izquierda, rutas en el medio, destinos a la derecha, con el volumen que pasa por cada arista. Es la forma más rápida de ver dónde se detuvo el flujo.

![Topología del flujo de datos](/img/centralops/console/console-fluxo.png)

Las cuatro tarjetas de la parte superior separan lo que fue **recolectado**, **enrutado**, **descartado** y **entregado**. Si recolectado es mayor que cero y entregado es cero, el problema está entre la ruta y el destino, no en la recolección.

### Opción C — por la Cuarentena (solo si algo salió mal) {#opção-c--pela-quarentena-somente-se-algo-deu-errado}

Si los eventos no aparecen en ningún lugar:

1. Abre **Normaliza → Cuarentena**.
2. Busca eventos que fallaron (error de mapeo o de validación).
3. Abre un evento para ver los detalles del error y entender la causa.

En condiciones normales, una Cuarentena vacía es señal de que el pipeline está sano.

## Estado esperado al final {#status-esperado-ao-final}

| Elemento | Estado esperado |
|------|-----------------|
| **Integración** | Activa, sin error |
| **Destino** | Creado y probado con éxito |
| **Ruta** | Habilitada, uniendo la fuente con el destino |
| **Recolecta** | Eventos llegando en cada ciclo |
| **Normalización** | Eventos convertidos a OCSF |
| **Entrega** | Eventos llegando al destino |
| **Cuarentena** | Vacía (o solo con errores de configuración, no de entrega) |

El volumen de eventos por ciclo depende por completo de lo que esté generando tu fuente: no hay un número fijo esperado.

## Próximos pasos {#próximos-passos}

**Explorar múltiples destinos y enrutamiento:**

- [Destinos](../outputs/destinations.md) para configurar S3, Splunk, Elastic, Kafka y otros.
- [Enrutamiento](../outputs/routing.md) para crear reglas más finas, como eventos críticos en el SIEM principal y logs verbosos en un destino más barato.

**Profundizar en recolección y normalización:**

- [Dashboard](../operations/dashboard.md) para indicadores, volumen y salud.
- [Cuarentena](../operations/quarantine.md) para análisis y reprocesamiento de eventos con error.
- [Mapeos](../normalization/overview.md) para ajustar las reglas de normalización.
- [Más integraciones](../integrations/overview.md) para agregar otras fuentes.

## Solución de problemas {#solução-de-problemas}

### La integración no recolecta {#a-integração-não-coleta}

1. Abre **Recolecta → Integraciones** y haz clic en la integración.
2. Verifica el estado y el indicador de salud.
3. Abre los detalles del error para entender por qué falló la recolección (por ejemplo, credenciales rechazadas o límite de solicitudes alcanzado).

### Error de autenticación (credenciales rechazadas) {#erro-de-autenticação-credenciais-rejeitadas}

Sophos rechazó las credenciales. Verifica que el **Client ID**, el **Client Secret**, el **Tenant ID** y la **Region** sean correctos, y que las credenciales sigan activas en Sophos Central. Para corregirlo, edita la integración en **Recolecta → Integraciones** y guarda de nuevo.

### Los eventos se recolectan, pero no llegan al destino {#os-eventos-são-coletados-mas-não-chegam-ao-destino}

Esta es la falla más común de quien está empezando, y casi siempre es la ruta.

1. Abre **Enruta → Rutas** y confirma que existe una ruta habilitada cuya condición coincida con los eventos de esa fuente. Usa **Simular** para verificar.
2. Si la ruta es correcta, abre **Enruta → Destinos**, haz clic en el destino y revisa las métricas de entrega. ¿Hay error de conexión?
3. Usa **probar la conexión** para validar dirección y credenciales.
4. Confirma con el administrador que la red entre CentralOps y el destino esté habilitada.

### La Cuarentena está llena de eventos {#a-quarentena-está-cheia-de-eventos}

Esto indica una falla en la normalización o en la validación. Consulta la [solución de problemas de normalización](../normalization/troubleshooting.md).

### Ningún evento en ningún lugar {#nenhum-evento-em-lugar-nenhum}

La primera recolección puede tardar algunos minutos. Si sigue vacío después de 5 a 10 minutos, revisa las credenciales (Paso 2) y confirma en **Visión general → Salud del pipeline** si la fuente registra alguna recolección.
