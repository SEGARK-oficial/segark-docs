---
sidebar_position: 10
title: Operar destinos (salud, cola de reenvío, métricas)
description: Sigue la salud de cada destino, prueba la conexión, investiga la cola de reenvío, reenvía eventos retenidos y rota credenciales desde la interfaz.
---

# Operar destinos

Esta pantalla muestra la salud de cada destino al que CentralOps envía eventos (conectividad, protección contra destino inestable y cola de reenvío) y permite gestionar las credenciales de cada uno.

Los destinos los gestiona el administrador de la plataforma en el menú **Enruta → Destinos**. Los analistas e ingenieros pueden seguir la salud y la cola de reenvío; las acciones que tocan credenciales (rotar, revocar) están restringidas al administrador.

## Cuándo usar {#quando-usar}

- **Un destino dejó de recibir eventos.** Sentinel, Splunk o el data lake del cliente apareció con un aviso rojo en el panel y necesitas descubrir si es una credencial vencida, la red o una indisponibilidad del lado del destino.
- **La cola de reenvío está creciendo.** Los eventos se acumulan sin llegar al destino. Quieres ver el motivo predominante de los fallos, corregir la causa y reenviar lo que quedó retenido.
- **Rotación de credencial programada o tras un incidente.** El token de un destino va a vencer (o se filtró) y necesitas cambiarlo sin tumbar el flujo ni perder eventos en tránsito.

## Salud general de los destinos {#saúde-geral-dos-destinos}

Ve al menú **Enruta → Destinos**. La columna de estado muestra un indicador de color para cada destino:

| Indicador | Significado | Qué hacer |
|-----------|-------------|-------------|
| 🟢 **Saludable** | Conexión OK, ningún fallo en las últimas 24 h | Seguir. |
| 🟡 **Degradado** | Conexión OK, pero hay eventos en la cola de reenvío en las últimas 24 h | Abrir la cola de reenvío e investigar los errores. |
| 🔴 **No disponible** | Protección contra destino inestable **activada**: el destino no está recibiendo | Probar la conexión, revisar la credencial, contactar al responsable del destino. |
| ⚪ **Desconocido** | La plataforma no pudo verificar el estado en este momento | Esperar y actualizar la pantalla; si persiste, hablar con el administrador. |
| ⚫ **Deshabilitado** | Destino apagado | Reactivarlo mediante el administrador, si es necesario. |

La pantalla lista todos los destinos visibles para tu organización con estado, eventos por segundo (en la última hora) y volumen de datos, útil como vista de panel.

## Probar la conexión de un destino {#testar-a-conexão-de-um-destino}

Antes de poner un destino en producción, valida la conexión:

1. Ve al menú **Enruta → Destinos** y selecciona el destino.
2. Usa el botón **Probar** conexión.
3. La plataforma abre una conexión temporal solo para la prueba y verifica:
   - si la red responde (el nombre del host se resuelve, el puerto está abierto);
   - si la credencial es válida (se usa solo en esta prueba, nunca se registra en el log);
   - si el envío de una muestra funciona en el formato esperado por el destino;
   - la latencia de la respuesta.

Si pasa, ves una confirmación con el tiempo de respuesta. Si falla, la pantalla muestra el mensaje de error que indica el motivo (credencial, red o formato).

## Salud detallada de un destino {#saúde-detalhada-de-um-destino}

Al abrir un destino, la plataforma muestra sus indicadores de salud:

- **Estado de la protección contra destino inestable**: normal (recibiendo), activada (dejó de enviar y está acumulando en la cola de reenvío) o en recuperación (probando si el destino volvió).
- **Eventos en la cola de reenvío en las últimas 24 h**: cuántos eventos fueron rechazados recientemente.
- **Eventos por segundo**: ritmo de eventos entregados con éxito en la última hora.
- **Cuándo ocurrió el último fallo**.

### Cómo funciona la protección contra destino inestable {#como-funciona-a-proteção-contra-destino-instável}

Para evitar martillar un destino que se está cayendo, la plataforma protege el flujo automáticamente:

1. **Fallos seguidos**: la protección se activa; los eventos nuevos van directo a la cola de reenvío, sin nuevos intentos inmediatos.
2. **Tras un corto período de espera**: la plataforma envía un evento de prueba para ver si el destino volvió.
3. **Prueba OK**: la protección se desactiva y el tráfico normal vuelve.
4. **La prueba falla**: la protección sigue activa y la plataforma espera un poco más antes de intentarlo de nuevo.

Mientras la protección está activada, los eventos retenidos aparecen en la cola de reenvío con el motivo correspondiente.

## Cola de reenvío (eventos rechazados) {#fila-de-reenvio-eventos-recusados}

Cuando un destino rechaza un evento (formato inválido, credencial vencida, tiempo agotado, etc.), el evento no se descarta: va a la **cola de reenvío**, guardado completo para su análisis.

### Ver la cola de reenvío {#ver-a-fila-de-reenvio}

En el destino, abre la cola de reenvío. La plataforma muestra:

- el total de eventos retenidos;
- un resumen por motivo de fallo;
- la lista de eventos, cada uno con el motivo, el detalle del error, el contenido del evento y la fecha.

Los datos sensibles del evento (campos cuyo nombre contiene "token", "senha" o "segredo") aparecen enmascarados.

### Motivos de fallo más comunes {#motivos-de-falha-mais-comuns}

| Motivo | Causa | Qué hacer |
|--------|-------|-------------|
| **Fallo de autenticación** | Credencial inválida, vencida o revocada | Rotar la credencial |
| **Protección activada** | Destino no disponible por fallos seguidos | Esperar la recuperación automática y probar la conexión; contactar al responsable del destino |
| **Tiempo agotado** | El destino no respondió a tiempo | Verificar la red; si persiste, hablar con el administrador |
| **Evento demasiado grande** | El evento supera el tamaño que acepta el destino, casi siempre por el payload bruto del proveedor | Pedir al administrador que recorte el payload bruto en el mapeo o active **Descartar el evento bruto** en la ruta (consulta la nota de abajo) |
| **Error de formato** | El destino no pudo formatear el evento | Revisar el editor de mapeo del destino |
| **Error de red** | Red inaccesible (DNS, conexión rechazada) | Probar la conexión y verificar el firewall |

:::warning[Evento demasiado grande: las dos palancas correctas]

Quien resuelve el tamaño es el **recorte del payload bruto**, no la redacción de PII. La redacción existe para conformidad y es *fail-closed*: activarla para "encoger" el evento puede simplemente detener la entrega al destino real. Pide al administrador una de estas dos:

- **En el mapeo**, el bloque `raw_reduction`: `max_bytes` para blobs largos, `drop` / `keep_only` para subárboles ya extraídos al evento normalizado, `drop_nulls` para claves vacías. Vale para **todos** los destinos.
- **En la regla de enrutamiento**, la opción **Descartar el evento bruto**: vale para la entrega **de esta regla** (todos los destinos que alimenta) y preserva el evento normalizado (OCSF). Las otras reglas siguen recibiendo el bruto íntegro. No tiene efecto mientras **Proteger detección** esté activada en la regla (es el valor predeterminado).

El caso más agudo es **Wazuh**, que **trunca silenciosamente** los eventos por encima de ~64 KiB: el evento llega cortado, sin error visible.

Panorama en [Reducción de volumen y costo](./reducao-de-volume.md) y en la [Guía de Enrutamiento](./routing.md).

:::

## Reenviar eventos de la cola {#reenviar-eventos-da-fila}

Después de corregir la causa (por ejemplo, renovar la credencial), reenvía los eventos retenidos al destino. En la pantalla del destino, en la cola de reenvío, puedes:

- **Reenviar todo**: la plataforma reprocesa todos los eventos retenidos de ese destino en segundo plano, sin afectar el flujo en vivo.
- **Reenviar eventos seleccionados**: elige eventos específicos de la lista para reenviar solo esos.

Después de reenviar, actualiza la cola:

- si el envío funcionó, el evento sale de la cola de reenvío;
- si falla por el mismo motivo, el evento vuelve a la cola con el detalle del error actualizado: señal de que la causa raíz aún no se resolvió.

## Métricas del destino {#métricas-do-destino}

En la pantalla del destino, la plataforma muestra la evolución reciente en formato de serie temporal:

- **Entregados**: eventos entregados con éxito por minuto.
- **Rechazados**: eventos rechazados por minuto.
- **Latencia promedio**: tiempo promedio de entrega por minuto.
- **Eventos en la cola local**: eventos esperando envío (acumulación momentánea).
- **Estado de caudal**: normal o bajo sobrecarga. Bajo sobrecarga, la plataforma puede reducir el volumen automáticamente para proteger el destino.

Sigue estas métricas junto con la cola de reenvío para distinguir un pico pasajero de un problema persistente.

### Ver los últimos eventos enviados {#ver-os-últimos-eventos-enviados}

En la pantalla del destino puedes visualizar los eventos más recientes que pasaron por él (con los datos sensibles enmascarados). Es la forma más rápida de confirmar, al instante, que el destino está recibiendo el contenido en el formato esperado, sin necesidad de consultar el destino final.

## Credenciales del destino {#credenciais-do-destino}

Cada destino tiene una credencial (token o contraseña) usada para autenticarse en el sistema de destino. En la pantalla del destino, la plataforma indica:

- si hay una credencial registrada;
- cuándo se rotó por última vez;
- cuándo vence (si hay fecha de vigencia).

Un destino **sin credencial** queda deshabilitado automáticamente, pues no tiene cómo autenticarse.

### Rotar una credencial {#rotacionar-uma-credencial}

Usa la rotación para cambiar el token o la contraseña **sin borrar** el destino:

1. Ve al menú **Enruta → Destinos** y abre el destino.
2. Accede al área de credencial del destino.
3. Elige **rotar** la credencial.
4. Pega el nuevo token o contraseña.
5. Define una fecha de vigencia (opcional).
6. Confirma.

El cambio no causa interrupción: la credencial anterior sigue siendo válida por un corto período, así que los eventos que ya estaban en tránsito no fallan. Si el destino estaba deshabilitado por una revocación anterior, la rotación lo reactiva.

### Revocar una credencial {#revogar-uma-credencial}

Usa la revocación en un incidente de seguridad, cuando necesitas cortar el acceso de inmediato:

1. Abre el destino y accede al área de credencial.
2. Elige **revocar** la credencial.

La plataforma borra la credencial y deshabilita el destino. No se envía ningún evento hasta que registres una nueva credencial mediante la rotación.

### Historial de credenciales {#histórico-de-credenciais}

Cada destino mantiene un historial de quién accedió, rotó o revocó la credencial, con el usuario responsable, la acción y la fecha. Úsalo para auditar cambios de credencial, por ejemplo después de un incidente. Las acciones registradas incluyen:

- **prueba**: la credencial se usó en una prueba de conexión;
- **rotación**: la credencial se renovó;
- **revocación**: la credencial se revocó.

### Historial de cambios del destino {#histórico-de-alterações-do-destino}

Aparte del historial de credenciales, también hay un registro de los cambios de configuración del destino (creación, edición, eliminación), con el usuario y la fecha de cada cambio. Este registro nunca expone el valor de la credencial: solo indica si hay una credencial registrada.

## Rastrear un evento hasta el destino {#rastrear-um-evento-até-o-destino}

Puedes verificar si un evento específico llegó a un destino consultando el rastreo de entregas en la pantalla del destino. Muestra los eventos entregados con éxito y cuándo ocurrió, dentro de la ventana de retención reciente.

Si un evento no aparece en el rastreo de entregas, búscalo en la cola de reenvío del destino: es probable que haya sido rechazado.

> El rastreo de entregas es una herramienta operativa de corto plazo, no un archivo de conformidad. Para retención de largo plazo, usa un destino de almacenamiento (por ejemplo, un data lake) configurado para ese fin.

## Comportamiento de entrega {#comportamento-de-entrega}

El comportamiento de entrega de cada destino (agrupación de eventos en lotes, intentos automáticos, protección contra destino inestable, tiempo límite de respuesta, prioridad y retención) lo define el administrador de la plataforma en la configuración del destino. Si necesitas ajustar cualquiera de esos parámetros, habla con el administrador.

## Solución de problemas {#solução-de-problemas}

### El destino aparece como no disponible {#destino-aparece-como-indisponível}

1. Usa el botón **Probar** conexión para validar red y credencial.
2. Si falla:
   - **¿Credencial vencida?** Rota la credencial.
   - **¿El host no responde?** Verifica red, DNS, firewall y certificado.
   - **¿Destino fuera de línea?** Contacta al responsable del sistema de destino.
3. Si pasa, la protección contra destino inestable se recupera sola en poco tiempo.

### La cola de reenvío crece {#fila-de-reenvio-crescendo}

1. Abre la cola de reenvío y mira el motivo de fallo predominante.
2. Si es **fallo de autenticación**: la credencial venció; rótala.
3. Si es **tiempo agotado**: verifica la red; si es necesario ajustar el tiempo límite, habla con el administrador.
4. Si es **protección activada**: espera la recuperación automática y prueba la conexión.
5. Después de resolver la causa, reenvía los eventos retenidos.

### Credencial revocada, destino deshabilitado {#credencial-revogada-destino-desabilitado}

Rota la credencial (pega el nuevo token y confirma). El destino vuelve a operar de inmediato.

### Eventos por segundo en cero: no se entrega nada {#eventos-por-segundo-em-zero--nada-sendo-entregue}

1. Confirma que el destino está **habilitado** y **saludable**.
2. Confirma que existe una regla de enrutamiento activa enviando eventos a ese destino. El enrutamiento lo gestiona el administrador en el menú **Enruta → Rutas**.
3. Verifica que los eventos no estén siendo reducidos por sobrecarga (estado de caudal en las métricas del destino).

### Error al usar la credencial ("no se pudo descifrar") {#erro-ao-usar-a-credencial-não-foi-possível-descriptografar}

La clave de cifrado de la plataforma la define el equipo de infraestructura al momento del deploy. Si una prueba falla con un error de descifrado de la credencial, eso indica un problema de configuración de la plataforma. Habla con el administrador de la plataforma: no hay ninguna acción en el panel para resolverlo.

## Próximos pasos {#próximos-passos}

- **Configurar un nuevo destino**: consulta [Visión general de destinos](./destinations.md).
- **¿Eventos en la cola de reenvío, pero el destino parece OK?** Investiga la normalización en [Visión general de normalización](../normalization/overview.md).
- **¿Auditar todas las acciones?** Usa los historiales de credenciales y de cambios en la propia pantalla del destino.
