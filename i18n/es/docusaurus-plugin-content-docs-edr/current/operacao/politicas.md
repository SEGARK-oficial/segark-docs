---
title: Políticas
sidebar_position: 2
description: Dónde están las políticas de estaciones y de servidores de SEGARK EDR, cómo leer y cambiar una política en Windows y Linux, los valores seguros por defecto y cómo cambiar con un grupo piloto.
---

# Políticas de protección

La política define qué detecta el agente, qué bloquea y qué recolecta. La plataforma la firma antes de que llegue al host: el agente no acepta una política adulterada.

## Dónde están {#onde-ficam}

Las estaciones de trabajo y los servidores tienen políticas separadas, cada una en su lugar del menú:

| Menú | Para |
|---|---|
| **Políticas › Estaciones de trabajo** | Equipos de escritorio y portátiles |
| **Políticas › Servidores** | Hosts que se declaran servidores |

En cada una, las pestañas separan los tipos de política: **Protección contra amenazas**, **Recolección de datos**, **Exclusiones**, **Aislamiento**, **Integridad (FIM)** (solo servidores), **USB y periféricos**, **Firewall** y **Cifrado**. La parte superior de la página muestra cuántos hosts hay en esa flota, por sistema.

Cada host sigue la **primera política activa de la lista** que lo tiene como objetivo (por grupo, etiqueta o directamente). La **política base**, siempre la última, vale para los demás. Para cambiar el orden, usa **Editar orden**.

Los grupos usados como objetivo están en **Endpoints › Grupos**. La aprobación por un segundo administrador está en el botón **Configuraciones** de la página de políticas.

Lo que producen en los hosts la política de [USB y periféricos](operacao/usb-e-perifericos.md) y la de [cifrado](operacao/criptografia.md) tiene un área propia en el menú **Protección**.

## Dentro de una política {#dentro-de-uma-política}

- **Windows y Linux en pestañas.** La misma política vale para los dos sistemas. El editor se abre en la pestaña del sistema con más hosts en esa política. Un ajuste común aparece en las dos pestañas (cambiarlo en una lo cambia en la otra); los exclusivos llevan la marca **solo Windows** o **solo Linux**.
- **Ayuda en el "?".** Junto a cada ajuste, el **?** explica qué hace, de qué componente del agente depende y por qué el cambio es sensible.
- **Sellos solo de lo que pide atención.** **Fuera de lo recomendado** marca un valor distinto del valor seguro por defecto, con **Restaurar recomendado** al lado. **Requiere aprobación** aparece cuando la empresa exige el segundo administrador.
- **Versión del agente.** Cuando una opción depende de un agente más nuevo, la sección lo avisa en una línea e indica qué versión se necesita.

## Valores seguros por defecto {#padrões-seguros}

Toda política nueva parte de estos valores:

| Protección | Valor por defecto |
|---|---|
| Prevención activa (aceptación del cliente) | Activada: sin ella, el bloqueo en el acceso y el cierre de procesos pasan a ser solo alerta (modo detección) |
| Análisis en tiempo real | Activado |
| Bloquear archivo malicioso en el acceso | Activado |
| Terminar el proceso según las reglas de detección del sensor Linux (por ejemplo, shell reverso) | Activado |
| [Motor de comportamiento](operacao/deteccao-comportamental.md) | **Desactivado**, incluida su respuesta automática (mira más abajo) |
| Anti-ransomware | Bloqueo, con restauración de los archivos ([detalles](operacao/anti-ransomware.md)) |
| Autoprotección del agente | Bloquea cambios en los archivos y procesos del agente (reducida en kernels antiguos: mira los [requisitos](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos)) |
| Desinstalación | Exige token de mantenimiento |
| Reputación en la nube | Activada (solo el SHA-256 del archivo sale del host) |
| Aislamiento automático en detección | **Desactivado**: aislar un servidor por un falso positivo lo saca de la red |
| Análisis programado | **Desactivado**: en servidores, el análisis en tiempo real ya cubre los archivos en uso |
| Machine learning | **Desactivado** ([detalles](operacao/machine-learning.md)) |

El formulario marca con **Fuera de lo recomendado** lo que se aparta de estos valores y avisa cuando un cambio debilita la protección.

:::note[Dos respuestas automáticas distintas]
La línea **Terminar el proceso según las reglas de detección del sensor** se refiere a las reglas de detección del sensor Linux, en la sección **Respuesta automática del sensor** de la política. La respuesta del motor de comportamiento es otra cosa: está en la pestaña **Respuesta automática** de la política y viene con el seguro desactivado y en dry-run. En esta versión no ejecuta ninguna acción.
:::

## Motor de comportamiento en la política {#motor-comportamental-na-política}

La política **Protección contra amenazas** controla el motor de comportamiento en tres lugares:

| Dónde | Qué controla | Valor por defecto |
|---|---|---|
| Pestaña **Configuraciones**, sección **Motor de comportamiento (modo sombra)** | Modo del motor (desactivado o sombra) y las reglas desactivadas (kill-switch) | Desactivado, ninguna regla desactivada |
| Pestaña **Promoción a alerta** | Qué reglas, en qué versión, se convierten en alerta | Ninguna |
| Pestaña **Respuesta automática** | Seguro, dry-run, tope por minuto y permiso por regla | Seguro desactivado, dry-run activado, tope de 5 por minuto, ningún permiso |

El paso a paso de cada una está en [Detección de comportamiento](operacao/deteccao-comportamental.md).

## Cambiar con seguridad {#mudar-com-segurança}

1. **Crea un grupo piloto** (en **Endpoints › Grupos**) con unos pocos hosts y una política solo para él.
2. Para validar reglas nuevas, usa el modo **auditoría** (solo alerta) en esa política.
3. Sigue las alertas por algunos días y crea **exclusiones** para lo que sea legítimo.
4. Vuelve al modo de bloqueo y solo entonces extiéndelo a los otros grupos.

:::note[Cuatro ojos]
Con **Exigir aprobación de un segundo administrador** activado (botón **Configuraciones** de la página de políticas), los cambios riesgosos, como desactivar el anti-ransomware, incluir exclusiones o activar la respuesta automática del motor de comportamiento, solo se publican después de que **otro administrador** los apruebe. La opción viene desactivada: actívala si tu empresa exige cuatro ojos. Esté activada o no, todo cambio queda en la auditoría con quién, cuándo y qué cambió.
:::

![Formulario de la política con el sello Fuera de lo recomendado](/img/edr/politicas/formulario.png)
