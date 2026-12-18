---
sidebar_position: 7
title: Historial y auditoría
description: Traza de auditoría inmutable de quién hizo qué y cuándo en integraciones, mapeos y destinos, con filtros, exportación en PDF y retención de 365 días.
---

# Historial y auditoría

La pantalla **Visión general -> Historial** registra, de forma inmutable, todas las acciones y cambios hechos en la plataforma: quién lo hizo, qué y cuándo. Es tu traza de auditoría para investigar cambios, cumplir con compliance y apoyar análisis posteriores a un incidente.

Los registros están disponibles por **365 días** (para cumplir con LGPD/GDPR). Los operadores y analistas ven las acciones de su organización; los administradores también ven los eventos de sistema y de gestión de usuarios.

## Cuándo usar {#quando-usar}

- **Investigar un cambio sospechoso.** Un mapeo dejó de funcionar de la nada — abres el Historial, filtras por mapeo editado y descubres quién lo tocó, cuándo y qué cambió.
- **Forensics posterior a un incidente.** Después de una alerta, reconstruyes la línea de tiempo: qué integración se creó, qué destino se modificó, quién accedió a los datos del cliente afectado.
- **Auditoría de compliance.** El auditor pide evidencia de todas las operaciones críticas del año anterior — filtras, exportas en PDF y se lo entregas al equipo de GRC.

## Qué se registra {#o-que-é-registrado}

La traza cubre las acciones realizadas en cada área de la plataforma.

### Integraciones {#integrações}

- Creación de integración.
- Edición de credenciales.
- Pausa y reanudación.
- Prueba de conexión.
- Eliminación.

### Mappings {#mappings}

- Creación de mapeo.
- Edición en el editor de mapeo.
- Restauración de una versión anterior.
- Publicación (marcar la versión como actual).

### Cuarentena {#quarentena}

- Descarte de un evento.
- Reprocesamiento de un evento.
- Descarte masivo.
- Reprocesamiento masivo.

### Drift {#drift}

- Marcar un campo nuevo detectado como ignorado.
- Marcar un campo nuevo detectado como mapeado.
- Eliminación de una entrada de campo detectado.

### Destinos (solo admin) {#destinos-só-admin}

- **Creación** de destino (por ejemplo syslog, Splunk, Elastic, S3, Sentinel, Kafka, OTLP o archivo).
- **Edición** de la configuración o de las credenciales.
- **Prueba de conexión** (verificación rápida de la salud del destino).
- **Modo de validación** (replica los eventos al destino sin entrega real, para validar antes de pasar a producción).
- **Eliminación** de destino.

Cada registro de auditoría muestra la configuración del destino, pero **nunca expone las credenciales** — solo indica si el destino tiene o no una credencial configurada. Consulta [Destinos](../outputs/destinations.md) para la lista completa de tipos.

### Enrutamiento (solo admin) {#roteamento-só-admin}

- **Creación** de una ruta (con su condición y sus destinos de entrega).
- **Edición** de la prioridad, la condición o los destinos de la ruta.
- **Reordenamiento** de rutas (al arrastrar para reordenar en la pantalla).
- **Restauración** de una versión anterior de la ruta (mediante la opción de auditoría dentro de la ruta).
- **Cambio de la regla de redacción de PII** de una ruta (enmascara o seudonimiza campos antes de enviar al destino — ver [Enrutamiento y redacción de PII](../outputs/routing.md)).
- **Eliminación** de ruta (la ruta predeterminada que captura todo está protegida y no puede eliminarse).

### Cola de reenvío (solo admin) {#fila-de-reenvio-só-admin}

Cuando un destino inestable rechaza un evento, este va a la cola de reenvío. El Historial registra:

- El **reprocesamiento** de esos eventos, hecho con el botón de reprocesar en la pantalla de **Enruta -> Destinos**.
- Quién reprocesó, cuándo, cuántos eventos se reenviaron y a qué destino.

### Usuarios (solo admin) {#usuários-só-admin}

- Creación de usuario.
- Cambio de rol.
- Desactivación.
- Restablecimiento de contraseña.

### Organizaciones (solo admin) {#organizações-só-admin}

- Creación de organización.
- Cambio de configuración.
- Cambio de política de retención.
- Solicitud de eliminación de datos.

### Sistema (solo admin) {#sistema-só-admin}

- **Rotación de la clave de cifrado de la plataforma.**
- **Rotación de la clave de cifrado mediante un proveedor externo** (cuando la plataforma usa una bóveda de claves externa).
- Backup y restauración.
- Cambios de configuración (por ejemplo, servidor de correo).

:::note
La rotación de claves y la configuración de la bóveda de claves las define el equipo de infraestructura al momento del deploy. El Historial registra **cuándo** ocurren esas operaciones, con fines de auditoría; cambiar cómo funcionan es responsabilidad del administrador de la plataforma.
:::

## Cómo usar la pantalla {#como-usar-a-tela}

### Filtros {#filtros}

| Filtro | Opciones |
|--------|--------|
| **Tipo** | Integración, mapeo, cuarentena, destino, ruta, cola de reenvío, usuario, etc. |
| **Acción** | Crear, editar, eliminar, pausar, probar, reprocesar, restaurar, etc. |
| **Usuario** | Lista de todos los usuarios activos. |
| **Fecha** | Últimas 24h, 7 días, 30 días o un intervalo personalizado. |

### Columnas {#colunas}

| Columna | Contenido |
|--------|----------|
| **Fecha/hora** | Cuándo ocurrió la acción. |
| **Usuario** | Quién la hizo (o "Sistema", para acciones automáticas). |
| **Tipo** | A qué área se refiere (integración, mapeo, destino, ruta, etc.). |
| **Acción** | Qué se hizo (crear, editar, eliminar, probar, reprocesar, restaurar). |
| **Recurso** | Nombre de lo que se modificó. |
| **Detalles** | Los cambios específicos (haz clic para expandir). |

## Flujos comunes {#fluxos-comuns}

### Investigar un cambio reciente {#investigar-uma-mudança-recente}

Pregunta: "¿Alguien modificó el mapeo de Sophos?"

1. Abre **Visión general -> Historial**.
2. Filtra por **Tipo = mapeo** y **Acción = editar**.
3. Ubica la edición en la lista — por ejemplo, "Sophos alerts v3 -> v4", a las 10:30, por el usuario "alice".
4. Haz clic para expandir y ver exactamente qué cambió.

### Auditar un destino {#auditar-um-destino}

Pregunta: "¿Cuándo se creó el destino Splunk? ¿Quién lo editó?"

1. En **Visión general -> Historial**, filtra por **Tipo = destino** y busca "Splunk".
2. Ves los eventos de creación, edición y prueba.
3. Expande cada versión para ver la configuración registrada — siempre **sin las credenciales**.

### Restaurar una versión de ruta {#restaurar-uma-versão-de-rota}

Pregunta: "Se modificó la ruta de PII. ¿Cómo vuelvo atrás?"

1. Abre **Enruta -> Rutas**.
2. Haz clic en la ruta y abre la opción de auditoría dentro de ella.
3. Revisa el historial de condición, destinos y regla de redacción de PII.
4. Restaura la versión anterior. La restauración también queda registrada en el Historial (quién, cuándo, de qué versión a cuál).

### Auditar la actividad de un usuario {#auditar-a-atividade-de-um-usuário}

Pregunta: "¿Qué acciones hizo alice esta semana?"

1. En **Visión general -> Historial**, filtra por **Usuario = alice** y **Fecha = últimos 7 días**.
2. Revisa todas las acciones — por ejemplo, 3 ediciones de mapeo, 2 reprocesamientos de la cola de reenvío y 1 edición de ruta.

### Investigar un posible incidente {#investigar-um-possível-incidente}

Pregunta: "¿Cuándo se creó la integración 'Backdoor Defender'?"

1. En **Visión general -> Historial**, filtra por **Tipo = integración** y busca por el nombre.
2. Ve la creación — por ejemplo, el 25/04/2026 a las 14:32, por el usuario "bob".
3. Compara la fecha/hora con las alertas de tu SIEM. Una integración creada durante un ataque puede indicar acceso indebido.

### Auditar el acceso por cliente (compliance) {#auditar-acesso-por-cliente-compliance}

Pregunta: "¿Quién accedió a los datos del cliente X?"

1. En **Visión general -> Historial**, filtra por la organización "cliente-x".
2. Ve todas las acciones relacionadas con ese cliente.
3. Exporta el informe para el equipo de GRC.

## Exportar registros {#exportar-registros}

Usa el botón **Download** para exportar el resultado filtrado en:

- **CSV** — para abrir en una hoja de cálculo (Excel, Google Sheets).
- **JSON** — para integrar con otras herramientas.
- **PDF** — informe formateado, ideal para impresión o compliance.

El archivo incluye: fecha/hora, usuario, tipo, acción, recurso y detalles. Útil para entregar a un auditor externo, armar el informe mensual de compliance o adjuntar como evidencia en una investigación.

## Retención {#retenção}

- Los registros están disponibles por **365 días**.
- Pasado ese período, se eliminan **automáticamente** — no necesitas hacer nada.
- **Excepción:** los eventos de sistema (generados automáticamente, sin un usuario responsable) se conservan por 7 años, por exigencia legal.

La política de retención es automática y fija; no hay configuración ni limpieza manual que el usuario deba hacer.

## Quién ve qué {#quem-vê-o-quê}

| Rol | Puede ver |
|-------|----------|
| **Viewer** | Todo (solo lectura), excepto los logs de administración (creación de usuario, cambios de organización). |
| **Operator** | Todo lo del Viewer, más sus propios descartes y reprocesamientos. |
| **Engineer** | Todo lo del Operator, más las ediciones de mapeo. |
| **Admin** | Todo, incluyendo gestión de usuarios, eventos de sistema y auditoría de destinos, rutas y cola de reenvío. |

Cada usuario ve solo los registros de su propia organización. El administrador ve los registros de todas.

## Limitaciones {#limitações}

- **Pequeño retraso:** una acción suele aparecer en el Historial en menos de 1 minuto.
- **Una acción, un registro:** las operaciones masivas generan un registro por cada elemento afectado.
- **Datos personales:** los registros pueden contener nombre de usuario y correo electrónico. Aun ante una solicitud de eliminación de datos (GDPR), la traza de auditoría **no se borra**, por exigencia de compliance.
- **Credenciales:** los registros de destinos y credenciales **nunca** incluyen tokens ni contraseñas — solo indican si existe una credencial.

## Próximos pasos {#próximos-passos}

- **¿Necesitas investigar un cambio?** Usa los filtros en **Visión general -> Historial**.
- **¿Necesitas un informe de compliance?** Filtra el período y haz clic en **Download -> PDF**.
- **¿Trabajando con destinos o rutas?** Consulta [Destinos](../outputs/destinations.md) y [Enrutamiento y redacción de PII](../outputs/routing.md).
