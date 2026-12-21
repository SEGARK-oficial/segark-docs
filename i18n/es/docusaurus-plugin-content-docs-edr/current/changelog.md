---
title: Historial de cambios · SEGARK EDR
sidebar_label: Historial de cambios
sidebar_position: 99
description: Novedades, correcciones y cambios incompatibles de cada versión de la plataforma de SEGARK EDR, con la imagen del firmador y el enlace a las notas completas.
---

# Historial de cambios

Aquí está el resumen de cada versión de la plataforma. La lista completa de cambios está en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) del repositorio y en cada [release](https://github.com/SEGARK-oficial/segark-edr/releases).

Cuando corresponda, cada entrada incluye:

- **Novedades**
- **Correcciones**
- **Cambios incompatibles**, con lo que hay que hacer antes de actualizar

La hoja de ruta está en la página [Versiones](https://www.segark.com/es/releases#edr) del sitio. Para instalar una versión nueva, sigue [Actualizar la plataforma](operacao/atualizar-plataforma.md).

## 1.6.0 (2026-12-19) {#160-2026-12-19}

Versión en la que la actualización del agente deja de llenar la cola de alertas. Trae una migración de la base de datos, que se aplica sola al arrancar, y cambia lo que recibe una integración SIEM (vea abajo).

- **Avisos del agente en la actividad del dispositivo:** la ventana de instalación abierta y cerrada y la detención autorizada que la plataforma confirmó (por una actualización publicada del agente o por una ventana de mantenimiento firmada en la consola) salen de la cola de alertas y van a la tarjeta "Atividade do agente", en la pestaña Línea de tiempo del dispositivo. Una actualización del agente deja de generar 7 alertas por host Linux. Siguen alertando como antes: detención no autorizada (crítica), detención autorizada solo por el host (media), detención al apagar el host (baja), sensor caído, sensor silenciado, manipulación y cualquier aviso con firma inválida del dispositivo. Los avisos antiguos todavía nuevos se resuelven con el motivo; nada se borra.
- **Integración SIEM:** el formato de `/api/integrations/v1/alerts` no cambia, pero estos avisos dejan de llegar allí; los que estaban nuevos salen una última vez como resueltos. Para seguir recibiéndolos, el colector lee `/api/integrations/v1/device-activity`, con la misma cuenta y el alcance `alerts:read`.
- **Cifrado de disco:** la consola dice por qué el volumen del sistema de un Windows quedó sin cifrar por el bloqueo de la configuración de arranque, y el host queda en atención en la salud del dispositivo.
- **Agente recomendado `3.3.0-dev.995`:**
  - la alerta de binario de SSH alterado vigila los binarios de OpenSSH por su ruta en cada distribución soportada (incluye `sshd-session` y `sshd-auth`) y detecta el cambio con `mv`; un socket con el mismo nombre, como el de SSSD, ya no alerta;
  - la regla de fecha manipulada (timestomp) mira solo ejecutables y bibliotecas del sistema: un log comprimido por logrotate ya no alerta;
  - la lectura de la configuración de arranque de Windows funciona en todo host.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.6.0`. Probada con el agente `3.3.0-dev.995`; los agentes anteriores siguen funcionando.
- Notas completas: [release v1.6.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.6.0).

## 1.5.2 (2026-12-19) {#152-2026-12-19}

Versión con menos alertas repetidas y menos falsos positivos, sin perder visibilidad de un ataque real. Trae dos migraciones de la base de datos, que se aplican solas al arrancar.

- **Restaurar y permitir** en la cuarentena: devuelve un falso positivo a su lugar y permite su SHA-256 en el dispositivo, en un grupo de dispositivos o (solo administradores) en toda la organización, con vencimiento opcional, motivo y auditoría. El permiso va en la política firmada y aparece en la página Reputación; el archivo no vuelve a la cuarentena. Vale para agentes Linux; en Windows sigue solo la restauración simple.
- **Alertas repetidas agrupadas:** la misma regla en el mismo dispositivo, desde el mismo proceso padre en hasta 10 minutos, se vuelve una sola alerta, con el conteo, la primera y la última ocurrencia y los objetivos. Una ocurrencia más grave se vuelve su propia alerta; las alertas de sensor, malware, ransomware y respuesta nunca se agrupan, y los eventos en bruto siguen en el data lake.
- **Actualización del agente sin alertas falsas:** las alertas de servicio detenido o reiniciado (`OEDR-LNX-0108` y `OEDR-LNX-0114`) generadas por el propio instalador del agente, durante una actualización que la plataforma registró, llegan informativas y resueltas, con el motivo. Cualquier otro origen sigue alertando.
- **Excepciones con condición:** una excepción de detección puede limitarse por la ruta del padre, la de un ancestro y un patrón de la línea de comandos (con `*`). Vea [Alertas](operacao/alertas.md).
- **Seguridad:** dependencias de compilación de la consola actualizadas (Vite y `semver`), la verificación del SQL de las consultas programadas ya no se vuelve lenta con entradas maliciosas, y un mensaje fijo al rechazar un paquete de release del agente.
- **Agente recomendado `3.3.0-dev.990`:**
  - las reglas de familias de webshell exigen la capacidad de un webshell (entrada del atacante y ejecución), nunca solo el nombre; una lista de contraseñas o un diccionario con el nombre de una familia ya no va a la cuarentena;
  - detener o deshabilitar servicios de logs y de seguridad (`rsyslog`, `journald`, `auditd`, `falco`, `osqueryd`, AppArmor y otros) se detecta por el verbo del comando; dentro de una actualización de paquetes, solo deshabilitar o enmascarar alerta;
  - regla nueva: servicio de logs o de monitoreo detenido y no reiniciado en 10 minutos (alta).
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.5.2`. Probada con el agente `3.3.0-dev.990`; los agentes anteriores siguen funcionando.
- Notas completas: [release v1.5.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.2).

## 1.5.1 (2026-12-18) {#151-2026-12-18}

Versión de correcciones, sin migración y sin cambio de agente: cifrado de disco en Windows Server y textos de la consola.

- **Windows Server sin la característica BitLocker** (y Windows Home): la ausencia de BitLocker deja de ser un error y ya no pone el host en atención. La tarjeta del dispositivo explica qué hacer: en el Server, instalar la característica `BitLocker` y reiniciar. Consulta [Cifrado de disco](operacao/criptografia.md).
- **Alerta nueva: BitLocker bloqueado por la configuración de arranque.** Cuando el agente Windows no activa BitLocker en el volumen del sistema porque la configuración de arranque (BCD) encuentra Windows por `locate`, o porque no pudo leerla, la plataforma genera una alerta media de cifrado de disco con la corrección (`bcdboot C:\Windows`; el agente lo activa en el ciclo siguiente). Aparece con los agentes Windows que envían ese evento.
- **Componentes y recolección de Windows** en modo degradado ahora indica cómo encontrar el componente afectado: ejecutar `sensor-health.exe` como administrador en el host (en `%ProgramFiles%\sensor-spl`).
- La ayuda de **Actualizar ahora** es más corta y no tiene nombres internos.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.5.1`. Probada con el agente `3.3.0-dev.959`; no exige actualizar el agente.
- Notas completas: [release v1.5.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.1).

## 1.5.0 (2026-12-17) {#150-2026-12-17}

Versión con MITRE ATT&CK Enterprise v20.1 en toda la plataforma y el paquete de reglas del motor de comportamiento entregado por los anillos de contenido. **Actualiza la plataforma antes que los agentes.**

- **ATT&CK v20.1:** las técnicas de las detecciones se normalizan en la entrada, así que una flota con agentes en versiones distintas cuenta una técnica por ataque (por ejemplo, `T1562.001` y `T1685` son la misma "Disable or Modify Tools" en el filtro, el panel y la exportación al SIEM). Las alertas ya guardadas pasan a la v20.1 en la actualización; el id recibido se conserva. La consola muestra los nombres de la v20.1, y un id antiguo muestra su sucesor, con el recibido en la ayuda emergente.
- **Búsqueda en el data lake** por cualquier id de una técnica encuentra las dos generaciones.
- **Reglas del motor de comportamiento** llegan a los agentes Linux por los anillos de contenido, solo para anillos cuyos hosts ya leen el paquete con pesos medidos; la tarjeta **Actualización** del dispositivo indica qué paquete ofrece el anillo y por qué se retuvo uno más nuevo. Consulta [Detección de comportamiento](operacao/deteccao-comportamental.md).
- **Apagar el host ya no es manipulación:** cada apagado anunciado genera una alerta baja, y el silencio posterior aparece como "Host apagado". Un apagado anunciado que no ocurrió (el host vuelve sin haberse reiniciado) genera una alerta alta ("Parada con apagado falsificado").
- **Las cadenas de comportamiento** con un paso de `fork` de proceso ya no se pierden (la detección quedaba sin su cadena).
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.5.0`. Probada con el agente `3.3.0-dev.959`, que trae la matriz v20.1 y corrige el bloqueo al apagar con la protección en tiempo real (fanotify) activada.
- Notas completas: [release v1.5.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.5.0).

## 1.4.0 (2026-12-13) {#140-2026-12-13}

Versión con el bloqueo de red por indicador (IOC) en Linux y en Windows.

- **Política "Bloqueo de red":** direcciones y dominios a bloquear, redes que nunca se bloquean y límites para los bloqueos que piden las detecciones. Desactivada por defecto. Lista opcional para bloquear resolvedores públicos de DNS sobre HTTPS. Consulta [Políticas](operacao/politicas.md).
- **Acción "Bloquear IP" / "Desbloquear IP"** en el dispositivo (rol de respuesta, como el aislamiento), ofrecida cuando el agente del host la admite y la política está activada. Consulta [Respuesta](operacao/resposta.md).
- **Respuestas de red de las reglas de detección** (bloquear la IP remota, aislar el host, aislar la red de un proceso en Linux), desactivadas por defecto y con modo de auditoría antes de la prevención.
- **Página del dispositivo:** estado del bloqueo de red, bloqueos recientes y aviso de salud cuando la política se rechaza o queda desactualizada; alerta de la plataforma cuando el bloqueo entra en error.
- **Corrección:** las fechas de los controles del host (USB, firewall, cifrado) aparecían con un año cercano a 58000.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.4.0`. Probada con el agente `3.3.0-dev.933`, el primero con bloqueo de red.
- Notas completas: [release v1.4.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.4.0).

## 1.3.1 (2026-12-11) {#131-2026-12-11}

Versión de correcciones surgidas del laboratorio: recolección de inicios de sesión por distribución, avisos de salud que no desaparecen y un falso positivo de SSH. La mayor parte está en el agente; actualiza los agentes Linux al `3.3.0-dev.901`.

- **Inicios de sesión en la familia RHEL** (Oracle Linux, RHEL, Rocky, Alma, Fedora): el agente pasa a leer los inicios de sesión desde el journal, porque `/var/log/secure` solo lo lee root. Antes esos hosts no recolectaban ningún inicio de sesión SSH y mostraban **Fuentes de log con falla**. Debian y Ubuntu con rsyslog siguen por `auth.log`; los hosts solo con journald, por el journal. Requiere el agente `3.3.0-dev.901`.
- **Fuentes de log con falla** dejó de contar el historial wtmpdb en hosts que no lo tienen (todo Ubuntu 24.04 y la familia RHEL). En Debian 13 y en Ubuntu 25.04 o más nuevo, la instalación pasa a permitir la lectura de ese historial.
- **Líneas de log descartadas** ahora muestra solo lo que se descartó desde el estado anterior. Un pico en el arranque dejaba el aviso encendido hasta que el agente se reiniciaba.
- **Error en la política** desaparece solo cuando el agente vuelve a comunicarse con la plataforma. Antes, un host que se conectaba antes que la plataforma se quedaba con el aviso hasta el siguiente cambio de política.
- **Ruta completa en las detecciones de archivo** en cualquier partición (`/run/sshd`, no `/sshd`): las reglas sobre `/run`, `/boot`, `/home` separado o `/tmp` en memoria pasan a ver la ruta real.
- **Falso positivo de SSH:** la regla "Binario del cliente o servidor SSH alterado" se disparaba con el directorio `/run/sshd`, que systemd crea en cada conexión SSH en Ubuntu. Ahora ignora los directorios (agente `3.3.0-dev.901`).
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.3.1`. Probada con el agente `3.3.0-dev.901`.
- Notas completas: [release v1.3.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.1).

## 1.3.0 (2026-12-10) {#130-2026-12-10}

Versión con la consola reorganizada en torno a las tareas del día a día: políticas por flota, USB y cifrado con un área propia y la página del dispositivo más compacta.

- **Políticas de estaciones y de servidores separadas en el menú** (**Políticas › Estaciones de trabajo** y **Servidores**). Dentro de la política, Windows y Linux en pestañas, ayuda en el **?** y solo los distintivos que requieren atención. Las direcciones antiguas siguen siendo válidas. Consulta [Políticas](operacao/politicas.md).
- **USB y periféricos:** los dispositivos que los hosts vieron, los eventos y **Definir acceso** (permitir, solo lectura o bloquear, por unidad o modelo, con plazo) directamente desde el dispositivo visto. Consulta [USB y periféricos](operacao/usb-e-perifericos.md).
- **Cifrado:** el estado de BitLocker y de LUKS en la flota y la búsqueda de la contraseña de recuperación por el ID de la clave en todos los dispositivos. Consulta [Cifrado de disco](operacao/criptografia.md).
- **Página del dispositivo** con pestañas por tarea: **Visión general**, **Detecciones**, **Actividad**, **Usuarios**, **Protección**, **Respuesta**, **Diagnóstico** y **Administración**. La visión general muestra la protección del host (cifrado, USB y firewall).
- **Correcciones en el inventario de USB:** en Windows, la llegada de un dispositivo ya no cuenta como liberación; un bloqueo que el agente no pudo aplicar aparece como **No impuesto**, con el motivo; el reenvío de eventos por el agente Windows ya no se duplica.
- Los avisos de versión del agente en la política indican la versión exigida, sin nombres internos.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.3.0`. Probada con el agente `3.3.0-dev.870`; no exige actualizar el agente.
- Notas completas: [release v1.3.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.3.0).

## 1.2.0 (2026-12-09) {#120-2026-12-09}

Versión con las correcciones de una prueba de ransomware real (Gunra para Linux) en el laboratorio de SEGARK.

- **Contención honesta en la alerta de ransomware:** "contenido" ahora solo aparece cuando el sensor confirma que terminó el proceso del ataque. Antes bastaba con que el agente solicitara la contención. La alerta muestra el estado (detectado, contención fallida, contención parcial, contenido, revertido, revertido parcialmente o daño irreversible) y el motivo; la contención fallida y el daño irreversible quedan como críticos. Consulta [Anti-ransomware](operacao/anti-ransomware.md#estados-do-alerta).
- **Respuesta activa que no terminó nada** aparece como "Respuesta activa fallida", con cuántos procesos ya habían salido.
- **Sensor caído durante un incidente:** si el sensor se cae o se reinicia con un ransomware o una manipulación del agente en curso, se emite de inmediato una alerta crítica, dentro del caso del incidente.
- **Machine learning de ELF activado por defecto** en la política de protección contra amenazas: en bloqueo cuando la política tiene la aceptación de prevención, en alerta sin ella. Las políticas base que estaban en el valor anterior reciben una versión nueva, auditada; las políticas personalizadas no cambian. En esta fase el modelo aún no tiene un umbral de bloqueo medido y, en la práctica, solo alerta. Consulta [Machine learning](operacao/machine-learning.md).
- **El ejecutable nuevo espera el veredicto** (agente Linux a partir del `3.3.0-dev.870`): un ELF recién creado, fuera de un paquete del sistema, solo se ejecuta después del análisis local y de la consulta de reputación, con hasta 1,5 s de espera en la primera ejecución. El modo estricto, que niega todo ELF nuevo desconocido, es una elección explícita para servidores reforzados.
- **Inteligencia de SEGARK en la prevención:** con la opción activada, los hashes de malware del feed de SEGARK entran en la lista de bloqueo de los dispositivos, después de las entradas del propio tenant; los permisos del tenant siguen valiendo como excepción.
- **Cambio en el agente que afecta la operación:** a partir del agente `3.3.0-dev.870`, con la autoprotección en bloqueo, los archivos en `/etc/sensor-spl` y `/var/lib/sensor-spl` ya no se pueden editar a mano. Usa el instalador del agente o pon la autoprotección en auditoría antes.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.2.0`. Probada con el agente `3.3.0-dev.870`.
- Notas completas: [release v1.2.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.2.0).

## 1.1.0 (2026-12-08) {#110-2026-12-08}

- **Imagen modelo (Linux):** el agente sella la imagen con `prepare-image`, la imagen nunca se registra y cada copia se registra en el primer arranque como un dispositivo nuevo. Consulta [Imagen modelo](instalacao/imagem-modelo.md).
- **Políticas de control:** control de dispositivos (almacenamiento extraíble, Bluetooth, impresoras y otras categorías, con excepciones), firewall del sistema y cifrado de disco (BitLocker en Windows, postura de LUKS en Linux). Cada host informa el estado de cada control, y los bloqueos y manipulaciones se convierten en alertas.
- **Contraseñas de recuperación de BitLocker** guardadas en la plataforma, cifradas por tenant. Requiere el nuevo secreto `OPENEDR_RECOVERY_KEK` (generado por `openedr gen-secrets`); sin él, la plataforma se niega a guardar las contraseñas.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.1.0`. Probada con el agente `3.3.0-dev.823`.
- Notas completas: [release v1.1.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.1.0).

## 1.0.3 (2026-12-05) {#103-2026-12-05}

- **Casos:** las detecciones de un caso se abren junto a él (desde la pestaña **Detecciones** y desde la línea de tiempo), con anterior/siguiente y Esc, sin salir del caso.
- **Menos alertas repetidas:** la misma regla en los procesos de una cadena (`bash` → `sudo` → `sh`) se convierte en una sola alerta, con las ocurrencias. Una detección de otra sesión de inicio de sesión ya no entra en un caso solo por cercanía en el tiempo.
- **Correcciones:**
  - una VM que vuelve a un snapshot, o cuyo disco se restaura desde un backup, recupera el agente sola en hasta ~10 min, con una alerta baja "Dispositivo volvió a un estado anterior";
  - una pestaña de la consola abierta durante la actualización de la plataforma ya no rompe la terminal de Live Response;
  - cuatro búsquedas predefinidas del data lake volvieron a abrirse.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.0.3`. Probada con el agente `3.3.0-dev.747`.
- Notas completas: [release v1.0.3](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.3).

## 1.0.2 (2026-12-05) {#102-2026-12-05}

- **Casos automáticos:** una detección alta o crítica abre un caso, y las detecciones siguientes del mismo ataque entran en él cuando comparten proceso, sesión de inicio de sesión, ejecutable, hash o dirección pública. Cada vínculo registra el motivo en la línea de tiempo. Para desactivarlo: `OPENEDR_AUTO_CASES_ENABLED=false`.
- **Causa raíz** en cada detección y caso: cómo entró el atacante (inicio de sesión SSH y la fuerza bruta previa), quién escribió el ejecutable y la cadena hasta la detección.
- **Protección de `/etc/ld.so.preload`** en la política de protección contra amenazas (desactivada, auditoría o bloqueo; recomendado: bloqueo).
- Alertas de manipulación del agente más claras: la operación, la línea de comandos y el ejecutable padre aparecen en la alerta.
- Corrección: un ataque de ransomware que continúa después de que se descarta la alerta abre una alerta nueva.
- Firmador `ghcr.io/segark-oficial/segark-edr-signer:1.0.2`.
- Notas completas: [release v1.0.2](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.2).

## 1.0.1 (2026-12-03) {#101-2026-12-03}

- Imágenes de la plataforma y del firmador para `x86_64` y `arm64`. Firmador: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- El servidor de distribución (`dl.segark.com`, pistas estables) y las claves de release de SEGARK vienen integrados en la plataforma: ya no hay dirección de índice ni clave que configurar. Las únicas opciones son las pistas beta, u `off` en una red aislada.
- La [instalación](instalacao/plataforma.md) guarda las semillas de las claves de reserva del firmador en el archivo `signer-keys.offline`, para llevarlo a la bóveda. También edita las líneas del `.env` en lugar de duplicarlas y define `OPENEDR_NGINX_USER`, para que nginx pueda leer la clave del certificado en Linux.
- Procedimiento de [actualización de la plataforma](operacao/atualizar-plataforma.md), con lo que hay que hacer al venir de la 1.0.0.
- Notas completas: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03) {#100-2026-12-03}

- Primera versión pública del código fuente de la plataforma, en el repositorio [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), bajo la Elastic License 2.0.
- Firmador: imagen `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Notas completas: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
