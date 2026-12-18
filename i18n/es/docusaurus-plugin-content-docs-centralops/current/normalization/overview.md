---
sidebar_position: 1
title: Normalización (visión general)
description: La etapa que convierte alertas de cualquier proveedor en un formato único y estandarizado, listo para tus herramientas de SOC.
---

# Normalización (visión general)

La **normalización** transforma las alertas que llegan de diferentes proveedores de seguridad en un **formato único y estandarizado**. Cada proveedor (Sophos, Wazuh, Microsoft Defender, etc.) usa nombres de campo y estructuras propias; la normalización traduce todo eso a un modelo común, para que tus búsquedas, paneles y reglas de respuesta funcionen igual, sin importar de dónde vino la alerta.

En CentralOps, la normalización es la **primera etapa** por la que pasa cada alerta antes de ser enrutada y entregada a tus destinos.

```
Coleta  →  Normalização  →  Roteamento  →  Destinos
(alertas    (padroniza      (decide para    (SIEM, data
 de qualquer  o formato)     onde enviar)     lake, etc.)
 fornecedor)
```

## Cuándo usar {#quando-usar}

La normalización actúa automáticamente en toda alerta que entra a la plataforma. Necesitas mirarla — y ajustar un **mapeo** — en situaciones como estas:

- **Activaste un nuevo proveedor** (por ejemplo, empezaste a recolectar alertas de Sophos) y quieres que esas alertas aparezcan en tu SIEM ya en el formato estándar, sin tener que reescribir consultas manualmente para cada origen.
- **Un campo importante está vacío o incorrecto** en las alertas de un origen — por ejemplo, la hora o el título de la detección no llega como se espera — y necesitas corregir cómo se lee ese campo.
- **Aparecieron campos nuevos** en lo que envía el proveedor (una actualización de su producto agregó información) y quieres incorporarlos al formato estándar para no perder ese dato.

## Cómo funciona {#como-funciona}

Cada origen de alertas tiene un **mapeo**: un conjunto de reglas que dice "toma este dato de la alerta original y colócalo en este campo estándar". La plataforma aplica el mapeo a cada alerta que llega y produce la versión estandarizada.

El editor de mapeo muestra las tres cosas lado a lado: la muestra cruda que envió el proveedor, las reglas que la traducen y el envelope estandarizado que sale del otro lado.

![Editor de mapeo con muestra, reglas y envelope normalizado](/img/centralops/console/console-editor-mapping.png)

El panel de la izquierda trae muestras reales de eventos de ese origen, guardadas conforme pasa el tráfico. Elegir una dispara la simulación: el panel de la derecha muestra el resultado sin grabar nada, y el contador en la parte superior indica cuántas muestras pasaron y cuántas fallaron. Así verificas una regla antes de guardarla.

Los mapeos tienen tres características importantes:

| Característica | Qué significa para ti |
|---------------|---------------------------|
| **Visual** | Armas las reglas desde las pantallas de la plataforma, campo por campo, sin escribir código. |
| **Versionado** | Cada vez que guardas, queda registrada una nueva versión en el historial, con la descripción de lo que cambió. Puedes comparar versiones y volver a una anterior. |
| **Probable** | Antes de activar una versión, puedes probarla contra alertas reales de ejemplo y ver el resultado, sin afectar lo que está en producción. |

## Dónde está en la plataforma {#onde-fica-na-plataforma}

Todo lo relacionado con la normalización está en el grupo **Normaliza** del menú lateral:

| Pantalla | Para qué sirve |
|------|----------------|
| **Mapeos** | Lista de mapeos. Aquí creas, editas y pruebas las reglas de cada origen. |
| **Drift** | Muestra **campos nuevos detectados** en las alertas — información que el proveedor empezó a enviar y que todavía no está en tu mapeo. |
| **Cuarentena** | Alertas que no pudieron normalizarse (por ejemplo, faltó un campo obligatorio). Puedes investigarlas y reprocesarlas. |

La pantalla que resume el avance de la normalización (volumen procesado, cuánto fue a cuarentena, calidad de los mapeos) está fuera de ese grupo, en **Visión general → Salud del pipeline**.

## Crear o ajustar un mapeo {#criar-ou-ajustar-um-mapeamento}

Desde el menú **Normaliza → Mapeos**:

1. **Abre o crea el mapeo.** Haz clic en un mapeo existente para editarlo, o crea uno nuevo para el origen deseado.
2. **Arma las reglas.** Para cada dato que quieras en el formato estándar, agrega una regla que indique de qué campo de la alerta original proviene. La plataforma ofrece transformaciones listas para los casos comunes (convertir el formato de fecha, usar un campo alternativo cuando el principal está ausente, definir un valor por defecto, extraer listas de elementos como IPs o hashes).
3. **Prueba antes de activar.** Usa la prueba del editor para ejecutar el mapeo contra alertas reales de ejemplo. El resultado muestra cómo quedaría la alerta estandarizada y señala las reglas que fallarían. Ajusta hasta que quede limpio.
4. **Guarda la nueva versión.** Al guardar, describe lo que cambió. Esa versión pasa a regir para las próximas alertas y queda registrada en el historial.

:::tip
Cuando la pantalla de **Drift** señale un campo nuevo, puedes ir directamente desde ella al mapeo correspondiente, ya con el campo prellenado, y decidir si quieres incorporarlo.
:::

## Qué sucede después de la normalización {#o-que-acontece-depois-da-normalização}

Una vez que una alerta se estandariza, sigue automáticamente por el resto del pipeline:

1. **Enrutamiento** — la plataforma decide a qué destino(s) debe ir la alerta, según las condiciones que configures. (Esta etapa está en **Enruta → Rutas**, disponible para administradores.) Consulta [Salidas y enrutamiento](../outputs/overview.md).
2. **Enmascaramiento de datos sensibles** — cuando está configurado, la información sensible (PII) puede enmascararse o eliminarse antes de la entrega, por ruta. Consulta [Enmascaramiento de PII](../outputs/pii-redaction.md).
3. **Destinos** — la alerta se entrega a tus destinos: SIEMs, data lakes y otros. Consulta [Destinos disponibles](../outputs/destinations.md).

**Ninguna alerta se pierde.** Si una alerta no encaja en ninguna regla de enrutamiento, cae en una ruta de seguridad que siempre la envía a un destino por defecto. Ese destino por defecto lo define el equipo de infraestructura al momento del deploy. Si necesitas cambiarlo, habla con el administrador de la plataforma.

## Próximos pasos {#próximos-passos}

- **Ve ejemplos por proveedor:** [Casos de uso](use-cases.md)
- **Consulta recetas para problemas comunes:** [Cookbook](cookbook.md)
- **Resuelve problemas de normalización:** [Resolución de problemas](troubleshooting.md)
