---
sidebar_position: 4
title: "Destino: Splunk HEC"
description: Envía eventos normalizados a Splunk mediante HTTP Event Collector, con dirección, token e índice, en lotes con reintento, desde la pantalla de Destinos.
---

# Destino: Splunk HEC

El destino **Splunk HEC** entrega los eventos ya normalizados por CentralOps directamente a tu Splunk, usando el canal de ingesta de alto rendimiento de Splunk (HTTP Event Collector). Creas y gestionas todo desde la interfaz, en la pantalla de Destinos.

Esta pantalla solo aparece para administradores de la plataforma.

## Cuándo usarlo {#quando-usar}

- **Centralizar varios recolectores en un SIEM único.** Recolectas de Sophos Central, Wazuh y otras fuentes en distintas regiones y quieres que todos los eventos lleguen normalizados al mismo Splunk para investigar y armar paneles en un solo lugar.
- **Alimentar correlación y enriquecimiento en Splunk.** Los eventos salen de CentralOps ya normalizados y enriquecidos, listos para que Splunk los correlacione con tus alertas y reglas existentes.
- **Mantener un índice dedicado para cumplimiento.** Necesitas retener un gran volumen de logs (por ejemplo, para PCI-DSS o LGPD) y quieres dirigir los eventos a un índice de retención larga en Splunk.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

Para crear el destino, ten a mano:

- **Dirección del HEC en Splunk**: la URL y el puerto de tu instancia (por ejemplo, `https://splunk.exemplo.com:8088`). Quien administra Splunk te proporciona esa dirección.
- **Token HEC**: una credencial generada en Splunk. CentralOps guarda ese token cifrado; nunca aparece en pantalla después de guardarlo.
- **Índice de destino** (opcional), el índice de Splunk donde deben caer los eventos. Si lo dejas en blanco, CentralOps usa el índice predeterminado del propio token.

> El token y la dirección del HEC los genera en Splunk el equipo que administra ese entorno. En CentralOps solo informas esos valores al crear el destino.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Recolecta -> Integraciones** para confirmar que tus fuentes ya están recolectando, luego ve a **Enruta -> Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **Splunk HEC**.
4. Completa los campos siguientes.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificar este destino (ej.: "Splunk Producción"). |
| **URL** | La dirección completa del HEC, con `https://` y el puerto (ej.: `https://splunk.exemplo.com:8088`). |
| **Token HEC** | El token copiado de Splunk. Queda cifrado después de guardar. |
| **Índice** | El índice de destino en Splunk. Déjalo vacío para usar el índice predeterminado del token. |
| **Sourcetype** | El tipo de origen con el que se marcarán los eventos en Splunk (opcional). |
| **Source** | Identifica el origen de los datos en Splunk (opcional). |
| **Host** | Identifica qué recolector envió los datos (opcional). |
| **Verificar TLS** | Mantenlo activado para garantizar una conexión segura. |

### Sobre la verificación TLS y los certificados propios {#sobre-a-verificação-tls-e-certificados-próprios}

Mantén **Verificar TLS** activado siempre que sea posible, garantiza que CentralOps realmente está hablando con tu Splunk.

Si tu Splunk usa un certificado propio (autofirmado o de una autoridad interna), la confianza en ese certificado la define el equipo de infraestructura en el momento del despliegue. Si la conexión segura falla por el certificado, habla con el administrador de la plataforma para que registre el certificado correcto. No necesitas manejar archivos de certificado desde la interfaz.

### Guardar el destino {#salvar-o-destino}

Haz clic en **Guardar** para crear el destino. Queda **activo** de inmediato (badge verde) y empieza a recibir los eventos enrutados hacia él.

### Probar la conexión {#testar-a-conexão}

Después de crear el destino, abre la página de detalles y usa el botón **Probar** (ícono de play) en el encabezado. CentralOps verifica:

- conectividad con la instancia de Splunk HEC;
- si Splunk acepta el token;
- si se acepta el formato de los eventos.

Si la prueba pasa, la conexión está bien. Si falla, el reporte detallado ayuda a identificar el problema.

> La prueba de conexión valida la configuración sin enviar datos reales, úsala antes de activar el enrutamiento hacia ese destino en producción.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada del funcionamiento interno, ya viene ajustado para una entrega eficiente a Splunk. Conviene entender el comportamiento:

- **Envío en lotes.** Los eventos se agrupan y se envían en bloques, lo que es más eficiente que enviarlos uno por uno.
- **Reintento automático.** Si Splunk rechaza o queda no disponible por un instante, CentralOps intenta reenviar por sí solo, esperando un poco más entre cada intento.
- **Protección contra destino inestable.** Si Splunk empieza a fallar de forma persistente, CentralOps pausa el envío por un corto período y vuelve a intentar automáticamente, evitando inundar un destino con problemas.
- **Entrega al menos una vez.** Ante una caída en el momento equivocado, un evento puede llegar duplicado a Splunk. Cada evento lleva un identificador único, así que puedes eliminar duplicados en el propio Splunk con una búsqueda por ese identificador.

Los parámetros finos de este comportamiento (tamaño de lote, número de intentos, límites de la protección contra destino inestable) los define el equipo de infraestructura en el momento del despliegue. Si necesitas ajustarlos, habla con el administrador de la plataforma.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta -> Destinos** y selecciona el destino Splunk HEC.

El badge de salud muestra la situación actual:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad, sin elementos en la cola de reenvío. |
| Amarillo | Eventos llegando, pero hay elementos detenidos en la cola de reenvío. |
| Rojo | Envío pausado por la protección contra destino inestable o Splunk no disponible. |
| Gris | Destino desactivado. |

En la vista del destino sigues las métricas en tiempo real:

- **Eventos por segundo**: ritmo de entrega en la última hora.
- **Volumen**: cuántos datos están saliendo en la última hora.
- **Latencia media**: cuánto tarda Splunk en responder.
- **Elementos en la cola de reenvío (24h)**: cuántos eventos se rechazaron en el último día.

Para ver los eventos que no pudieron entregarse, abre la **cola de reenvío** en la vista del destino. Cada elemento muestra el identificador del evento, el motivo del rechazo informado por Splunk, la hora y el contenido exacto que fue rechazado, útil para entender y corregir la causa.

Para una visión más amplia de cómo los datos recorren la plataforma hasta los destinos, usa **Enruta -> Flujo de datos** y **Visión general -> Salud del pipeline**.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **No conecta con Splunk** | ¿La URL está completa, con `https://` y el puerto correcto? ¿Splunk está en línea? Si hay un firewall entre las redes, el equipo de infraestructura debe liberar el acceso al puerto del HEC. |
| **Token rechazado (error de autenticación)** | ¿El token se pegó completo? Puede haber sido revocado o haber expirado en Splunk. Pide al equipo de Splunk que lo confirme o genere uno nuevo, y actualiza el destino. |
| **Eventos rechazados por formato inválido** | Abre la cola de reenvío y revisa el contenido rechazado. En general es el índice que no existe o está deshabilitado en Splunk, o un evento mayor que el límite aceptado. Ajusta en Splunk y los próximos envíos vuelven a pasar. |
| **Envío pausado / "demasiadas solicitudes"** | Splunk puede estar sobrecargado o haber alcanzado la cuota de ingesta del token. La protección contra destino inestable vuelve a intentar sola tras un breve intervalo; si persiste, recurre al equipo de Splunk para revisar capacidad o cuota. |
| **Falla de certificado seguro (TLS)** | Ocurre cuando Splunk usa un certificado propio que la plataforma aún no reconoce. Esa confianza se configura en el despliegue, habla con el administrador de la plataforma. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta -> Destinos**, selecciona Splunk HEC y revisa las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
