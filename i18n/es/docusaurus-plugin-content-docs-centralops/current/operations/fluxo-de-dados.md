---
sidebar_position: 11
title: Flujo de datos
description: El grafo Fuentes, Enrutamiento y Destinos con el caudal en eventos por minuto y la salud de cada destino, más la tarjeta de reducción de volumen y costo.
---

# Flujo de datos

La pantalla **Flujo de datos** es el mapa del camino que recorren los eventos: **Fuentes → Enrutamiento → Destinos**, dibujado como un grafo, con el caudal de cada tramo y la salud de cada nodo. Aquí respondes "¿por dónde está pasando el volumen?" y "¿cuánto de eso está logrando evitar la plataforma?".

> Esta es una pantalla **solo para administradores**. La encuentras en el menú **Enruta → Flujo de datos**.

Es diferente del [Dashboard](./dashboard.md): el Dashboard resume la entrada y la salida en números; aquí ves la **topología**: qué fuente alimenta qué ruta, qué ruta entrega a qué destino, y dónde se estrecha el flujo.

## Cuándo usarla {#quando-usar}

- **Antes de tocar el enrutamiento.** Ver a qué destinos llega hoy una fuente, para no descubrir después que una regla nueva cortó un camino que alguien usaba.
- **Después de activar una palanca de reducción.** Verificar si el volumen evitado subió como esperabas y por qué causa.
- **En una conversación sobre costos.** La tarjeta de reducción da el orden de magnitud de lo que se está recortando antes de llegar al SIEM.
- **Cuando un destino desaparece del radar.** El nodo queda marcado como degradado o no disponible en el propio dibujo.

## La franja de indicadores {#a-faixa-de-indicadores}

Cuatro números arriba, todos en la misma unidad (**eventos por minuto**) para que sean comparables entre sí:

| Indicador | Qué cuenta |
|---|---|
| **Ingesta** | Eventos que entran por todas las fuentes visibles para ti. |
| **Enrutados** | Eventos que **coincidieron** con una regla con acción **Reenviar**, sumados entre las reglas. Es un conteo de coincidencias, no de lo que salió por la red: un evento muestreado hacia afuera, bloqueado por residencia o anti-loop, o que coincidió con una regla sin destino configurado sigue contado aquí. |
| **Descartados** | Eventos eliminados por reglas con acción **Descartar**. Aparece en rojo siempre que sea mayor que cero: es un recordatorio, no un error. |
| **Entregados** | Eventos que efectivamente salieron hacia los destinos. |

Son promedios móviles de una ventana corta definida en la configuración de la plataforma, y la pantalla se actualiza sola cada 15 segundos.

:::note[Enrutados y Entregados no forman un embudo]
Cada uno cuenta algo distinto. **Enrutados** cuenta pares evento × regla coincidente; **Entregados** cuenta pares evento × entrega.

- Un evento que coincide con **una** regla con tres destinos: 1 en Enrutados, 3 en Entregados.
- Un evento que coincide con **tres** reglas no exclusivas (el patrón de tiering: SIEM y data lake): 3 en Enrutados.

Por eso es esperable que "Entregados" esté por encima de "Enrutados", y la diferencia entre ambos no mide pérdida.
:::

## Reducción de volumen y costo {#redução-de-volume--custo}

La tarjeta **Reducción de volumen y costo** muestra lo que la plataforma recortó antes de que el volumen llegara a los destinos, en la ventana indicada junto al título (las últimas 3 horas), sumando las organizaciones que ves.

| Número | Qué es | Cómo se mide |
|---|---|---|
| **Recolectado** | Lo que envió el proveedor. | El evento **crudo**, contado **una vez por evento**, antes de que la plataforma arme el envelope. |
| **Entregado** | Lo que salió por la puerta. | El **envelope completo** (etiquetas + evento normalizado + evento en bruto), contado **por entrega**: un evento que va a tres destinos se cuenta tres veces. |
| **Evitado** | Lo que las palancas de reducción impidieron que saliera. | **Bases mixtas**: la poda del mapeo se acredita sobre el evento crudo, el descarte y el muestreo sobre el envelope por destino, la supresión sobre el envelope una vez por evento. |
| **Reducción %** | La fracción del volumen que dejó de salir. | Evitado ÷ (Entregado + Evitado): el denominador es el volumen que **habría** salido si no se hubiera recortado nada. |

Cada número trae su base de medición escrita debajo, en la propia pantalla.

:::warning[Los cuatro números no cuadran como un balance]
No intentes verificar `Recolectado − Evitado = Entregado`: esa cuenta **no cuadra**, y no es un defecto.

**Recolectado** es el evento crudo contado una vez. **Entregado** y **Evitado** son el envelope contado **por entrega**, y el envelope es mayor que el evento crudo (lleva el crudo dentro de sí), mientras que el envío simultáneo a varios destinos multiplica cada entrega. Por eso **"Evitado" puede legítimamente quedar mayor que "Recolectado"** sin que ningún evento se haya contado dos veces.

Cuando la pantalla detecta esta situación, **lo avisa en la propia tarjeta**, en lugar de mostrar el número en silencio. Mientras las bases no se unifiquen, trata los cuatro valores como un orden de magnitud: buenos para comparar "antes y después de activar una palanca", malos para cerrar una factura.
:::

### De dónde vino el ahorro {#de-onde-veio-a-economia}

Justo debajo de los cuatro números, la tarjeta descompone lo **Evitado** por causa. Solo aparecen las causas que realmente ahorraron algo en la ventana; una causa en cero se omite.

| Etiqueta en la tarjeta | Quién la generó | ¿Disponible por defecto? |
|---|---|---|
| **poda** | El bloque de poda del payload en bruto declarado en el **mapeo**: vale para todos los destinos. | Sí |
| **descarte por ruta** | Reglas de enrutamiento con acción **Descartar**. | Sí: es configuración de ruta, no tiene una variable de entorno que la desactive |
| **muestreo** | El campo **Muestreo %** de la ruta, cuando es menor que 100. | Sí |
| **supresión** | El rate-limit por firma de la ruta (**Permitidos por ventana** mayor que 0). | Sí |
| **descarte del bruto** | La opción **Descartar el evento en bruto** de la ruta. Suele ser el mayor ahorro individual. | Sí: también es configuración de ruta |
| **agregación** | El rollup por destino, que colapsa eventos repetidos en uno solo. | **No: es la única palanca desactivada por defecto.** |
| **redacción** | Reservado para la redacción de PII. Ninguna parte de la plataforma acredita volumen en esta causa hoy, por lo que no aparece en la tarjeta. | — |

"Disponible" significa que la palanca **puede** actuar, no que esté recortando algo. Lo que realmente activa cada recorte es la configuración **de la ruta**, que nace conservadora: el muestreo empieza en 100 % (entrega todo) y la supresión empieza en cero (desactivada). Mientras nadie toque esos campos, no se ahorra ningún evento. Consulta [Reducción de volumen](../outputs/reducao-de-volume.md) para saber qué recorta cada palanca y dónde se configura.

### Ahorro estimado, en dinero {#economia-estimada-em-dinheiro}

El bloque final traduce el volumen evitado en valor por día. Depende de dos cosas:

1. **Precio por GB configurado en el destino.** En el registro de cada destino, en la sección **Costo (FinOps)**, están los campos **Precio por GB** y **Moneda**. Ese precio sirve **solo** para esta conversión: no cambia nada en la entrega. Configurarlo es una función de la edición Community.
2. **Edición Enterprise.** Convertir bytes en moneda es una función Enterprise. En Community la tarjeta muestra volumen y porcentaje, y lo dice abiertamente en lugar de mostrar un valor inventado.

Si el precio no está completado, la tarjeta informa que **el precio por GB no está configurado**, y no muestra "US$ 0,00", que sería indistinguible de "no ahorró nada".

El valor mostrado es **por día**: la plataforma proyecta a 24 horas lo que midió en la ventana de 3 horas.

:::note[La tarjeta no apareció]
La tarjeta se oculta sola en dos casos: la medición de costo está desactivada en la plataforma, o no hubo ningún tráfico en la ventana. En ambos casos desaparece por completo en lugar de mostrar una fila de ceros.
:::

## Topología del flujo {#topologia-do-fluxo}

El dibujo debajo de la tarjeta es interactivo:

- **El ancho y la velocidad de las franjas** son proporcionales al caudal de ese tramo: un camino delgado es un camino con poco tráfico.
- **Desplaza la rueda para hacer zoom, arrastra para moverte.**
- **Cada nodo tiene un indicador de salud**: verde (saludable), amarillo (degradado), rojo (no disponible). Para las fuentes, el criterio es el mismo de la [Salud del pipeline](./pipeline-health.md); para los destinos, el mismo de [Operar destinos](../outputs/destination-operations.md).
- **Haz clic en un nodo** para abrir el panel lateral con el caudal y el estado de ese punto. En los destinos, el panel también trae el volumen en bytes por minuto y una muestra de los últimos eventos entregados.

### Feed en vivo {#feed-ao-vivo}

El botón **Feed en vivo**, arriba, abre un panel que sigue los destinos de mayor caudal y lista los eventos más recientes que llegaron a ellos, actualizándose solo. Sirve para confirmar en segundos que algo sigue saliendo; no reemplaza la [Captura en vivo](./live-capture.md), que es la herramienta para seguir el destino final de **cada** evento, incluso de los que no fueron entregados.

## Limitaciones {#limitações}

- La pantalla muestra **tasa**, no historial: responde "cómo está ahora", no "qué pasó ayer a las 3 h".
- Un evento que murió antes del enrutamiento (en cuarentena, o suprimido) no aparece como una franja en el dibujo. Para seguirlo, usa la [Captura en vivo](./live-capture.md).
- Los números de reducción son **aproximaciones** con bases de medición distintas; consulta el aviso anterior.

## Próximos pasos {#próximos-passos}

- **¿Quieres recortar volumen?** [Reducción de volumen](../outputs/reducao-de-volume.md): las palancas, en orden, y qué recorta cada una.
- **¿Quieres cambiar a dónde van los eventos?** [Enrutamiento por regla](../outputs/routing.md).
- **¿Un destino aparece degradado?** [Operar destinos](../outputs/destination-operations.md).
- **¿Un evento específico no llegó?** [Captura en vivo](./live-capture.md).
