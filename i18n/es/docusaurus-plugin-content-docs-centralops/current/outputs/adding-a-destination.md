---
sidebar_position: 11
title: Destinos — catálogo y tipos disponibles
description: "El catálogo de destinos de CentralOps: qué tipos existen, cómo el administrador agrega un destino desde la interfaz y cómo funcionan la entrega y el reenvío."
---

# Destinos: catálogo y tipos disponibles

Un **destino** es a donde CentralOps envía los eventos ya normalizados después de recolectarlos: un SIEM, un servidor Syslog, un data lake, etc. Cada destino aparece en el **catálogo** de la plataforma con un nombre legible y los campos que necesitas completar para conectarlo.

Esta página explica, para el administrador, qué ofrece el catálogo de destinos, qué tipos existen hoy y cómo configurar un destino desde la interfaz web. La pantalla **Enruta -> Destinos** solo aparece para administradores.

## Cuándo usar {#quando-usar}

- **Reenviar alertas al SIEM del cliente** — quieres que los eventos normalizados lleguen a Elasticsearch/OpenSearch usado por el equipo de SOC para búsqueda y dashboards.
- **Atender un sistema legado de logs** — la operación aún depende de un servidor Syslog antiguo, y necesitas entregar los eventos en ese formato.
- **Mantener una copia de largo plazo para auditoría** — quieres guardar los eventos en un repositorio de objetos (data lake) para retención e investigaciones futuras.

## Cómo funciona el catálogo {#como-funciona-o-catálogo}

El catálogo es la lista de **tipos de destino** que la plataforma sabe "hablar". Cada tipo ya viene con:

- Un **nombre legible** (por ejemplo, "Elasticsearch / OpenSearch") que aparece cuando agregas un destino.
- El **formulario de configuración** propio de ese tipo — los campos cambian según el destino (una URL de clúster y un índice para Elasticsearch; una dirección y un puerto para Syslog).
- Las **capacidades** que el tipo soporta, como envío en lote, conexión segura (TLS) y eliminación de eventos por identificador para atender solicitudes de privacidad.

No necesitas escribir nada: eliges el tipo en el catálogo, completas los campos y guardas. La plataforma se encarga de formatear y enviar los eventos en el formato que cada servicio espera.

## Tipos de destino disponibles {#tipos-de-destino-disponíveis}

| Tipo | Para qué sirve | Campos típicos |
|------|----------------|----------------|
| **Elasticsearch / OpenSearch** | Enviar los eventos al SIEM del cliente para búsqueda y dashboards. | URL del clúster, índice de destino, forma de autenticación, conexión segura (TLS). |
| **Syslog (RFC 3164)** | Reenviar eventos a un servidor Syslog, incluidos sistemas legados. | Dirección del servidor, puerto, conexión segura (TLS). |
| **Repositorio de objetos / data lake** | Guardar una copia de los eventos para retención y auditoría de largo plazo. | Ubicación del repositorio y credencial de acceso. |

> La lista exacta que se muestra en el catálogo depende de la versión instalada y de lo que el equipo de la plataforma habilitó en tu entorno. Si un tipo que necesitas no aparece, habla con el administrador de la plataforma.

## Cómo agregar un destino (administrador) {#como-adicionar-um-destino-administrador}

1. Abre el menú **Enruta -> Destinos**.
2. Inicia la creación de un nuevo destino.
3. **Elige el tipo** en el catálogo (por ejemplo, Elasticsearch / OpenSearch o Syslog).
4. **Completa los campos** del formulario de ese tipo. Las credenciales sensibles (clave de API, usuario y contraseña) las guarda la plataforma de forma segura; no ves el valor después de guardado.
5. Marca si la conexión debe usar **TLS** (recomendado para cualquier destino expuesto en la red).
6. **Guarda** el destino. A partir de ahí queda disponible para recibir eventos según las reglas definidas en **Enruta -> Rutas**.
7. Abre el destino recién creado y usa **Probar conexión** para validar dirección, puerto y credencial. La prueba no envía ningún evento.

Después de guardado, el destino aparece en la propia pantalla de **Destinos** con su estado. Para empezar a enviarle eventos, configura una regla que lo apunte en **Enruta -> Rutas**.

:::caution[Prueba después de guardar, no antes]
El botón **Probar conexión** está en la página del destino, no en el formulario de creación. Guardar un destino no hace daño: mientras ninguna ruta apunte a él, nada se entrega. Así que guarda, prueba, y solo después crea la ruta.
:::

### Precio por GB (opcional) {#preço-por-gb-opcional}

El formulario tiene un bloque **Costo (FinOps)** con dos campos que **no interfieren en la entrega** — ningún evento cambia de camino, de formato ni de velocidad por causa de ellos:

| Campo | Qué informar |
|-------|----------------|
| **Precio por GB** | Cuánto cobra este destino por GB ingerido (el valor del contrato con el SIEM, el lake, etc.). |
| **Moneda** | El código de tres letras de la moneda de ese precio (por ejemplo, `USD` o `BRL`). |

El precio sirve solo para convertir volumen en dinero en la tarjeta **Reducción de volumen y costo**: sin él, la plataforma sigue mostrando cuántos bytes se evitaron, pero no tiene cómo decir cuánto vale eso. La conversión a valor monetario es una función **Enterprise**.

Dejar el campo en blanco no rompe nada, y la tarjeta no miente por eso: en lugar de mostrar "cero" — que se leería como "no ahorramos nada" — avisa que el **precio por GB no está configurado** en el destino. Si quieres el número en dinero, completa el precio en cada destino que cobre por volumen.

Consulta [Reducción de volumen y costo](./reducao-de-volume.md) para entender qué entra en esa cuenta.

## Entrega, reenvío y protección contra fallas {#entrega-reenvio-e-proteção-contra-falhas}

No necesitas gestionar nada de esto manualmente, pero es útil saber qué hace la plataforma entre bastidores:

- **Envío en lote** — los eventos se envían en grupos, no uno a uno, para mayor rendimiento.
- **Cola de reenvío** — si un evento es rechazado por el destino (por ejemplo, credencial inválida o evento demasiado grande), va a una cola de reenvío en lugar de perderse. Puedes seguir y reprocesar esa cola desde la pantalla de **Destinos**.
- **Protección contra destino inestable** — si un destino empieza a fallar repetidamente, la plataforma pausa los envíos hacia él por un tiempo y reintenta después, evitando acumulación de errores.
- **Eliminación por identificador** — para atender solicitudes de privacidad (LGPD), algunos tipos de destino permiten borrar eventos específicos ya entregados.

## Resolución de problemas {#resolução-de-problemas}

| Síntoma en la interfaz | Causa probable | Qué hacer |
|----------------------|----------------|-------------|
| "Probar conexión" falla con error de autenticación | Clave de API, usuario o contraseña incorrectos. | Revisa las credenciales y guarda de nuevo. |
| "Probar conexión" falla con error de conexión / tiempo agotado | Dirección o puerto errados, o el destino es inaccesible por la red. | Verifica dirección y puerto; confirma con el responsable del destino si es accesible. |
| Error relacionado con el certificado al usar TLS | El certificado del destino no es confiable en el entorno. | Confirma con el administrador de la plataforma; el ajuste de certificados se hace en el entorno. |
| Eventos detenidos en la cola de reenvío | El destino rechazó los eventos o quedó no disponible. | Corrige la causa (credencial, formato, disponibilidad) y reprocesa la cola de reenvío en la pantalla de **Destinos**. |
| La cola de reenvío no se vacía justo después de hacer clic en reprocesar | Normal con una cola grande. El reproceso trabaja en tandas de 500 eventos y reprograma el resto solo, para no exceder el tiempo de la tarea. Sigue el número: debe bajar en cada tanda. |
| La cola de reenvío **crece** durante un reproceso | El destino aún está rechazando o no disponible. El reproceso cede el paso al tráfico nuevo cuando encuentra el destino en protección, así que la cola solo vuelve a bajar después de que se resuelva la causa raíz. Corrige primero el destino, usa **Probar conexión** para confirmar, y solo entonces reprocesa. |

## Agregar un nuevo tipo de destino al catálogo {#adicionar-um-novo-tipo-de-destino-ao-catálogo}

Agregar un **tipo** de destino nuevo al catálogo (por ejemplo, un servicio que aún no está en la lista de arriba) no se hace desde la interfaz. Es un trabajo del equipo de la plataforma, que implementa el conector y lo pone a disposición en una nueva versión.

Si necesitas entregar eventos a un servicio que no aparece en el catálogo, habla con el administrador de la plataforma para evaluar su inclusión. En cambio, configurar un destino de un tipo **existente** lo haces tú mismo, en la pantalla **Enruta -> Destinos**, como se describió arriba.
