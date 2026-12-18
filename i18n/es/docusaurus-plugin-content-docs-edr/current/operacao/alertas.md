---
title: Alertas
sidebar_position: 1
description: "Triaje de alertas en la consola de SEGARK EDR: estado, árbol de procesos, cadena del alerta de comportamiento, confianza, gravedad y la Historia del incidente."
---

# Alertas

Cada detección se convierte en un alerta en **Detecciones**, ordenado por severidad.

## Ciclo de un alerta {#ciclo-de-um-alerta}

| Estado | Cuándo usarlo |
|---|---|
| **Nuevo** | Nadie lo ha revisado aún. |
| **En investigación** | Alguien lo asumió. Asígnatelo para que el equipo lo sepa. |
| **Resuelto** | La amenaza fue tratada. |
| **Falso positivo** | No era una amenaza. Considera una exclusión en la política para que no se repita. |

Puedes cambiar el estado y el responsable de varios alertas a la vez, y dejar notas en cada uno.

## Qué revisar en un alerta {#o-que-olhar-em-um-alerta}

- **Árbol de procesos**: quién inició qué, hasta el proceso detectado.
- **Línea de tiempo del dispositivo**: qué ocurrió en el host antes y después.
- **Eventos relacionados**: archivos, conexiones y DNS vinculados a la detección.
- **Origen de la detección**: regla de comportamiento, antivirus, reputación, anti-ransomware o machine learning. Filtra por origen para separar, por ejemplo, lo que marcó el modelo de ML.
- **Historia del incidente**: el árbol del proceso con lo que hizo cada uno (consulta [más abajo](#história-do-incidente)).

![Detalle de un alerta con el árbol de procesos y las acciones de respuesta](/img/edr/alertas/detalhe.png)

Para actuar sobre el host desde el alerta, consulta [Respuesta](operacao/resposta.md).

## Alerta de comportamiento {#alerta-comportamental}

Una regla del [motor de comportamiento](operacao/deteccao-comportamental.md) promovida a alerta abre una detección como las demás. Su detalle incluye la tarjeta **Cadena de comportamiento**:

- la regla, con el identificador y la versión (`OEDR-BHV-0152 v1`, por ejemplo), y el título;
- la gravedad y la confianza;
- el primer y el último evento de la secuencia;
- el paquete de reglas del agente;
- la cadena paso a paso: cada paso con el tipo de evento, la hora, el PID y la evidencia (proceso, línea de comandos, archivo, destino de red…).

![Detalle de un alerta de comportamiento con la tarjeta Cadena de comportamiento](/img/edr/alertas/cadeia-comportamental.png)

Si la tarjeta dice **Sin cadena**, el agente no envió la cadena o la plataforma la rechazó por ser inválida. El alerta se conserva de todos modos.

Las observaciones del motor en sombra **no** se convierten en alerta: quedan en el dispositivo, pestaña **Actividad › Línea de tiempo**.

### Confianza y gravedad {#confiança-e-gravidade}

Son dos medidas distintas, y la consola siempre las muestra por separado:

| | Qué dice |
|---|---|
| **Gravedad** | El impacto, si la detección es correcta. |
| **Confianza** | Qué tan segura está la regla: baja, media o alta. |

Solo las reglas de comportamiento informan confianza. En las demás detecciones la consola muestra **confianza no informada**. En el triaje, un alerta de gravedad alta y confianza baja pide confirmación antes de una acción drástica.

## Historia del incidente {#história-do-incidente}

La Historia del incidente reúne, en una sola pantalla, el proceso de la detección, sus ancestros y descendientes, y lo que hizo cada uno.

Para abrirla:

- en el detalle de la detección, botón **Historia del incidente**;
- en el árbol de procesos de un dispositivo, en el enlace **Historia del incidente** de un proceso.

Se necesita el rol de analista o superior. Cada apertura queda en el registro de auditoría.

![Historia del incidente con el árbol de procesos, los elementos de cada proceso y la prevalencia](/img/edr/investigacao/historia-do-incidente.png)

### Qué muestra la pantalla {#o-que-a-tela-mostra}

- **Cadena de comportamiento del alerta**, en la parte superior, cuando la detección proviene de una regla de comportamiento.
- **Procesos y lo que hizo cada uno**: el árbol, con el proceso investigado marcado. Para cada proceso: archivos, conexiones, consultas DNS, detecciones y observaciones del motor en sombra.
- **Prevalencia en la organización**: en cuántos hosts y cuántas veces aparecieron el mismo hash, la misma imagen y la misma línea de comandos en los últimos 30 días. Algo visto en un solo host merece más atención que algo presente en toda la flota.

Los ancestros más antiguos que la telemetría guardada (un `sshd` de semanas, por ejemplo) aparecen a partir del linaje que el agente registró en el momento de la detección.

### Vínculo fuerte y vínculo débil {#ligação-forte-e-ligação-fraca}

Cada elemento indica cómo se vinculó al proceso. No interpretes un vínculo débil como prueba de causa.

| Marca | Fuerza | Cuándo |
|---|---|---|
| **guid** | Fuerte | El evento trae la identidad del proceso. Vale para procesos, detecciones y observaciones. |
| **PID + ventana** | Débil | El evento trae solo el PID: se vincula al proceso cuando el PID es el mismo y la hora cae dentro de la vida del proceso en el host. Vale para archivos, conexiones y DNS. |

La marca **ejecutable diferente** en un elemento indica que el ejecutable del evento no es el del proceso: probablemente el PID fue reutilizado por otro proceso que la telemetría no vio.

### Límites y recorte {#limites-e-recorte}

La historia está limitada para seguir siendo rápida. Ajustas los límites en la propia pantalla:

| Límite | Predeterminado | Opciones |
|---|---|---|
| Niveles de descendientes | 4 | 1, 2, 4 u 8 |
| Procesos en total | 150 | 50, 150 o 500 |
| Ventana (antes y después del inicio del proceso) | 6 h | 1, 6, 24 o 72 h |
| Elementos por proceso y tipo | 20 | 5, 20 o 100 |

Cuando algún límite recorta la historia, la pantalla avisa **Historia recortada por los límites** e indica qué: ancestros más allá del límite, descendientes debajo del último nivel, procesos cortados por el tope o listas con más elementos. Aumenta el límite indicado para ver el resto.

La historia no cruza hosts: el movimiento lateral entre servidores no aparece en ella. Las detecciones de agentes antiguos, sin la identidad del proceso, no tienen historia; en esos casos la consola ofrece el árbol de procesos por PID.
