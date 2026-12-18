---
title: USB y periféricos
description: Cómo ver las memorias USB, celulares y otros periféricos usados en los hosts de SEGARK EDR y permitir, dejar en solo lectura o bloquear un dispositivo a partir de lo que se vio.
---

# USB y periféricos

El control de dispositivos decide qué ocurre cuando alguien conecta al host una memoria USB, un disco USB, un celular, una impresora, un adaptador Bluetooth o de red: **permitir**, **solo lectura** o **bloquear**.

Hay dos lugares en la consola:

| Dónde | Para qué |
|---|---|
| **Protección › USB y periféricos** | Ver lo que vieron los hosts y decidir el acceso de un dispositivo. Por aquí se empieza. |
| **Políticas › Estaciones de trabajo** o **Servidores**, pestaña **USB y periféricos** | Las reglas: el acceso predeterminado por categoría, el modo (desactivado, auditoría o imposición) y la lista de excepciones. |

La página **USB y periféricos** exige el rol **Analista**; cambiar el acceso de un dispositivo exige **Administrador**.

## Ver lo que se conectó {#ver-o-que-foi-conectado}

La pestaña **Dispositivos vistos** lista cada dispositivo de los últimos 7 o 30 días: el nombre, la categoría, el VID y el PID (y el número de serie, cuando el aparato lo tiene), en cuántos hosts apareció, el último resultado, el último host y el usuario con sesión iniciada en Windows.

Los totales de la parte superior filtran la lista. Cada número abre exactamente los dispositivos que cuenta:

| Total | Significa |
|---|---|
| **Bloqueados** | El agente bloqueó al menos una vez en el período. |
| **Pidieron liberación** | Alguien hizo clic en **Solicitar liberación** en el aviso de bloqueo de Windows. |
| **No impuestos** | La política mandaba bloquear (o solo lectura) y el agente **no pudo**. El motivo aparece en el evento (por ejemplo, "es el disco del sistema" o "la imposición falló"). El dispositivo siguió siendo utilizable: conviene revisarlo. |
| **Solo lectura** | El agente montó el dispositivo sin escritura. |
| **Serían bloqueados** | Política en **auditoría**: se bloquearía si estuviera en imposición. |
| **Permitidos** | Conectado y permitido (por el valor predeterminado de la categoría o por una excepción). |

La pestaña **Eventos** muestra cada evento, del más reciente al más antiguo. **Eventos**, en la fila de un dispositivo, abre solo los de ese dispositivo. Un evento **Conectado** en Windows es solo la llegada del aparato; la decisión viene en el evento siguiente.

En un host, lo mismo aparece en el dispositivo, pestaña **Protección › Controles del host**, sección **USB y periféricos**.

:::info[Captura de pantalla]
`static/img/edr/usb/dispositivos-vistos.png`: la página USB y periféricos con los totales y la lista de dispositivos vistos.
:::

## Permitir, dejar en solo lectura o bloquear un dispositivo {#liberar-deixar-em-somente-leitura-ou-bloquear-um-dispositivo}

1. En **Protección › USB y periféricos**, en la fila del dispositivo, haz clic en **Definir acceso**.
2. Elige el **acceso**. **Solo lectura** solo existe para lo que guarda archivos (memoria USB, disco, tarjeta, medios ópticos, celular).
3. Elige el alcance:
   - **Solo esta unidad**: por número de serie, solo ese aparato;
   - **Todo el modelo**: cualquier unidad de ese fabricante y modelo (VID y PID).
4. Si quieres, define un **plazo** (1, 7 o 30 días) y el **nombre** que aparecerá en la política.
5. Revisa la **política**. La que rige en el host donde apareció el dispositivo ya viene elegida, y la pantalla muestra en cuántos dispositivos se aplica.
6. Haz clic en **Publicar en la política**.

La consola guarda la excepción como una **nueva versión** de la política y la publica, con registro en la auditoría. Si la empresa exige un segundo administrador, la versión espera su aprobación. Si ya existe una excepción para el mismo aparato, la consola la actualiza en lugar de crear otra.

:::note[Borrador pendiente]
Si la política tiene una versión en borrador o a la espera de aprobación, la consola no publica la excepción: iría junto con ella. Publica o descarta esa versión en el **Historial de versiones** de la política e inténtalo de nuevo.
:::

:::info[Captura de pantalla]
`static/img/edr/usb/definir-acesso.png`: el diálogo Definir acceso con el acceso, el alcance (unidad o modelo), el plazo y la política.
:::

## Excepciones en la política {#exceções-na-política}

En la política, pestaña **Configuraciones**, sección **Control de dispositivos**, la lista **Excepciones por dispositivo** muestra cada excepción con el nombre, la identificación (VID, PID y serie, dirección Bluetooth o ID de instancia), el acceso, las categorías y el plazo. **Editar** y **Agregar excepción** abren un formulario para quien necesita algo que no vino de un dispositivo visto, como un patrón de número de serie (`4C53*`). Vale la excepción más específica; en caso de empate, la más permisiva.

## Versiones del agente {#versões-do-agente}

| Agente | Qué aplica |
|---|---|
| Windows 3.3.0-dev.819 o más nuevo | Todo: categorías nuevas (impresoras, escáneres y cámaras web, Bluetooth de archivos, otros USB), excepciones por patrón de serie, clase USB, dirección Bluetooth y plazo, y el aviso al usuario por idioma. |
| Windows anterior y Linux | El control por categoría de almacenamiento, medios ópticos, celulares, Bluetooth y red inalámbrica, y las excepciones por VID, PID, serie e ID de instancia. |

Cuando la política usa un elemento que parte de los hosts no aplica, el editor avisa, y la revisión antes de publicar muestra cuántos hosts quedan sin él. En esos hosts el dispositivo cae en el valor predeterminado de la categoría, que puede ser **más restrictivo**.
