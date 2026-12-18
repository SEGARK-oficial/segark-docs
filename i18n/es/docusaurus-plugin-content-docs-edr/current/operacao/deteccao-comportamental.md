---
title: Detección de comportamiento
sidebar_position: 3
description: Activar el motor de comportamiento en sombra, promover reglas a alerta, desactivar una regla y configurar la respuesta automática con seguridad.
---

# Detección de comportamiento

El motor de comportamiento reconoce **secuencias** de acciones sospechosas en un host, y no un evento aislado. Ejemplo: un archivo descargado, vuelto ejecutable y ejecutado a continuación. Cada regla tiene un identificador (`OEDR-BHV-0152`, por ejemplo), una versión, una gravedad y una confianza. Las reglas vienen en un paquete firmado, junto con el agente.

El motor se ejecuta en el propio host, en el sensor del agente Linux. El agente Windows también incluye el motor, pero está en pre-release (consulta [Agente Windows](instalacao/agente-windows.md)).

:::info[Nada se activa solo]
El motor viene **desactivado** en toda política. Cada etapa a continuación es una decisión tuya, tomada por política, y comienza por un grupo piloto.
:::

## Las etapas {#as-etapas}

| Etapa | En el host | En la consola |
|---|---|---|
| **Desactivado** (predeterminado) | No se evalúa nada. | Nada. |
| **Sombra** | El motor evalúa todas las reglas e informa cada secuencia que se completa. No alerta y no hace nada en el host. | Observaciones en el dispositivo, para medir el ruido de cada regla. |
| **Alerta** | Solo las reglas que promoviste, cada una en una versión. Las demás siguen en sombra. | Detecciones en **Detecciones**, con la cadena de eventos ([Alertas](operacao/alertas.md#alerta-comportamental)). |
| **Respuesta automática** | Terminar el proceso, solo para reglas en alerta con permiso. **En esta versión no se ejecuta ninguna acción** (consulta [más abajo](#4-resposta-automática)). | Contadores de propuestas y rechazos por dispositivo. |

## 1. Activar la sombra en un grupo piloto {#1-ligar-a-sombra-num-grupo-piloto}

1. Crea un grupo piloto con algunos servidores y una política **Protección contra amenazas** solo para él.
2. En la pestaña **Configuración** de la política, sección **Motor de comportamiento (modo sombra)**, cambia **Modo** a **Sombra**.
3. Crea la versión y publícala. El agente la recibe en la siguiente política aplicada y activa el motor sin reiniciar.

Activar la sombra no es un cambio riesgoso: solo observa, por lo que no espera a un segundo administrador.

Para dar seguimiento, abre el dispositivo, pestaña **Actividad › Línea de tiempo**, tarjeta **Motor de comportamiento (modo sombra)**. Muestra:

- el aviso "Modo sombra: solo observación";
- la salud del motor: modo efectivo y de la política, reglas cargadas y desactivadas, eventos descartados, fallas;
- el conteo de observaciones por regla en el período (haz clic en la regla para filtrar);
- cada observación con regla, gravedad, confianza, ATT&CK y la cadena paso a paso.

![Tarjeta del motor de comportamiento en el dispositivo, con el conteo por regla y una observación abierta](/img/edr/comportamental/dispositivo.png)

Cada host envía como máximo 60 observaciones por minuto, y 10 por regla. Lo que exceda eso se cuenta como descartado, sin silenciar las demás reglas.

:::tip[Cuánto tiempo medir]
Deja la sombra ejecutándose al menos una semana en el piloto, con la carga normal de los servidores, antes de promover cualquier regla.
:::

## 2. Desactivar una regla ruidosa {#2-desligar-uma-regra-ruidosa}

Para silenciar una regla sin esperar un paquete nuevo, usa el campo **Reglas desactivadas (kill-switch)** de la misma sección de la política. Indica los identificadores, uno por elemento:

```text
OEDR-BHV-0103
```

La regla deja de evaluar y de emitir en la siguiente política aplicada; en las demás reglas nada cambia. La desactivación prevalece sobre todo: una regla en el kill-switch no alerta ni responde, aunque esté promovida. Como la sombra, este cambio no espera a un segundo administrador.

Un identificador que el paquete del agente no tiene se acepta y aparece contado en la tarjeta del dispositivo.

## 3. Promover una regla a alerta {#3-promover-uma-regra-a-alerta}

La promoción se hace por regla **y por versión**, a partir de la medición de la sombra. Solo los administradores promueven.

1. Abre la política **Protección contra amenazas**, pestaña **Promoción a alerta**.
2. Importa el informe de medición de la sombra (`sombra.json`), o pega su contenido, y haz clic en **Validar propuesta**. El informe trae la evidencia por regla y la propuesta.
3. Revisa la tabla **Evidencia por regla**: versión medida, observaciones, hosts distintos, observaciones por host por día (el falso positivo), resultado en laboratorio y revisión humana.
4. La plataforma contrasta la propuesta con tu flota. Una regla queda **bloqueada** cuando los dispositivos informan otra versión de ella, cuando está en el kill-switch de esta política o ya está en alerta en la misma versión. Con el motor desactivado en la política, todas quedan bloqueadas. Avisos que no bloquean: regla sin observación reciente, paquete medido que ningún dispositivo de la política usa, medición con más de 14 días.
5. Marca las reglas que aceptas. Por cada regla propuesta que dejes fuera, escribe el motivo: va a la auditoría.
6. Haz clic en **Ver la diferencia de la nueva versión**, revisa el antes y el después, escribe la nota y crea la versión (queda en borrador).
7. Publica la versión en el paso siguiente. Los dispositivos de la política pasan a alertar por esas reglas en la siguiente política aplicada.

![Pantalla de promoción a alerta, con la evidencia por regla y la diferencia de la nueva versión](/img/edr/comportamental/promocao.png)

La promoción cambia solo las reglas aceptadas: el modo del motor y el kill-switch de la política siguen como estaban. Cada promoción queda en la auditoría con quién, cuándo, la versión creada y la de partida, el SHA-256 del archivo importado y las reglas aceptadas, rechazadas y bloqueadas.

### Cuando una regla cambia de versión {#quando-uma-regra-muda-de-versão}

La alerta vale para la regla **en la versión promovida**. Cuando un paquete nuevo trae otra versión de ella, el agente la devuelve a la sombra por sí solo, hasta que promuevas la versión nueva con una medición nueva. La regla también pierde el permiso de respuesta.

La tarjeta del dispositivo lo muestra en **Reglas en alerta / con modo en otra versión**: un número mayor que cero en la segunda parte indica una regla promovida que volvió a la sombra.

## 4. Respuesta automática {#4-resposta-automática}

En la pestaña **Respuesta automática** de la misma política configuras la respuesta del motor de comportamiento. Solo vale para reglas **ya en alerta** en la versión vigente de la política.

| Control | Predeterminado | Qué hace |
|---|---|---|
| **Interruptor global** | Desactivado | Sin él, ninguna regla responde. |
| **Dry-run** | Activado | El agente solo registra lo que haría. |
| **Tope de acciones por minuto** | 5 | De 1 a 60 por dispositivo. Por encima del tope el agente rechaza, y la respuesta del host queda detenida hasta que llegue una versión nueva de la política (o el agente se reinicie). |
| **Permiso por regla y versión** | Ninguno | La acción permitida para esa regla en esa versión: **Terminar el proceso**. |

:::danger[Lee esto antes de activar]
Con el interruptor activado y fuera de dry-run, el agente puede **terminar un proceso automáticamente**, incluso un proceso **legítimo** cuando la regla dé un falso positivo. Actívalo primero en dry-run y da seguimiento a las propuestas y los rechazos durante algunos días.
:::

Activar el interruptor, salir de dry-run y agregar un permiso son **cambios riesgosos**:

- la consola te pide que escribas `ACEITO O RISCO` para crear y para publicar la versión;
- la publicación queda en la auditoría con la diferencia;
- si la empresa activa **Exigir aprobación de un segundo administrador**, la versión espera la aprobación de otro administrador.

Desactivar cualquiera de estos controles no es riesgoso y no espera aprobación.

:::note[En esta versión no se ejecuta ninguna acción]
El agente actual no tiene ejecutor de la respuesta de comportamiento. En dry-run registra lo que haría; fuera de dry-run rechaza la acción con el motivo **sin executor** y no se termina nada. La respuesta automática del motor vale solo para el agente Linux.
:::

Incluso con todo activado, el agente rechaza la acción cuando:

- el proceso ya no es el de la detección (el PID fue reutilizado o el proceso ya terminó);
- el objetivo es un proceso crítico del sistema o del propio agente, en una lista fija que la política no cambia;
- el ejecutable es del sistema y la regla no tiene confianza alta;
- el agente no puede leer el ejecutable para verificar el hash, como en `/tmp`, que el agente no ve. Aparece como **hash ilegível**, incluso en dry-run.

La tarjeta **Estado de la respuesta por dispositivo**, debajo del formulario, muestra para cada host la versión de la política que recibe, el interruptor, el dry-run, las acciones propuestas, rechazadas, en dry-run y ejecutadas, y los rechazos por motivo.

![Pantalla de respuesta automática, con el aviso de riesgo, el interruptor, el dry-run y el estado por dispositivo](/img/edr/comportamental/resposta.png)

## Límites de esta versión {#limites-desta-versão}

- En kernels antiguos parte de las reglas no se dispara, porque el sensor no recibe los eventos de los que dependen. Consulta las restricciones de cada sistema en [Requisitos de los endpoints](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos).
- En Windows (pre-release), el motor sigue la misma política de sombra y alerta, pero aún no fue validado en un host de cliente, y la respuesta automática no aplica.
- Para diagnosticar el motor en un host, consulta [Solución de problemas del agente Linux](solucao-de-problemas/agente-linux.md#motor-comportamental).
