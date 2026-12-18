---
sidebar_position: 6
title: "Actualizar un mapeo al formato nuevo"
description: "Cuándo y cómo migrar un mapeo antiguo al formato actual, desde la pantalla de Mapeos — con fallback de campos, preprocesamiento y múltiples observables"
---

# Actualizar un mapeo al formato nuevo

CentralOps transforma cada evento de un proveedor (Sophos, Wazuh, Microsoft Defender, etc.) en un evento estandarizado, usando las reglas que defines en **Normaliza → Mapeos**. El formato actual de esas reglas ofrece recursos que el formato antiguo no tenía: probar más de un campo de origen, leer datos que vienen "envueltos" dentro de un texto, omitir una regla cuando el campo no existe y armar listas de observables (IPs, correos, hashes).

Los mapeos antiguos siguen funcionando: solo necesitas actualizar uno cuando quieras usar uno de estos recursos nuevos. Esta página muestra cuándo vale la pena y cómo hacerlo, siempre desde la interfaz.

:::tip[El formato actual ya es el predeterminado]
Los mapeos nuevos que creas desde la pantalla de **Mapeos** ya nacen en el formato actual. No hay ninguna acción obligatoria de tu parte: esta guía es solo para quien quiere **agregar un recurso nuevo a un mapeo antiguo**.
:::

---

## Cuándo usarla {#quando-usar}

Usa esta guía cuando, al ajustar un mapeo, necesites algo que el formato antiguo no admite:

- **El proveedor cambió el nombre de un campo.** Algunas detecciones traen la hora en `createdAt`, otras en `raisedAt`. Quieres que la regla pruebe el primero y, si llega vacío, caiga al segundo, sin perder el evento en la cuarentena.
- **El dato importante viene dentro de un texto.** Sophos, por ejemplo, entrega detalles de un correo (IP de origen, destinatarios) envueltos como texto dentro de un único campo. Para extraer la IP y los destinatarios, la regla primero debe "abrir" ese texto.
- **Un único evento genera varios observables.** Una alerta de correo puede tener varios destinatarios. Quieres un observable por destinatario (en el estándar de la plataforma), en vez de una lista suelta de direcciones.

Si ninguno de estos casos aplica, el mapeo antiguo sigue funcionando y no hay nada que hacer.

---

## Qué cambia en el formato nuevo {#o-que-muda-no-formato-novo}

| Recurso | Para qué sirve |
|---------|----------------|
| Preprocesamiento | Abrir datos que llegan envueltos como texto (ej.: el campo `processedData` de Sophos) antes de aplicar las reglas |
| Origen alternativo (fallback) | Probar más de un campo de origen en el orden que definas (ej.: `createdAt`, luego `raisedAt`) |
| Condición en la regla | Ejecutar la regla solo cuando el campo de origen existe, en vez de grabar un valor vacío |
| Lista de observables | Armar una lista de observables (una IP, varios correos, etc.) a partir de un campo |
| Marcar campo como placeholder intencional | Señalar que una regla graba un valor fijo a propósito, sin disparar una alerta de campo faltante |

Todo lo demás que ya usabas (origen de campo, valor fijo, valor predeterminado, conversión de tipo, mapa de valores, marcar campo como obligatorio) sigue funcionando igual en el formato nuevo.

---

## Dónde editas un mapeo {#onde-você-edita-um-mapeamento}

Todo lo de abajo ocurre en la interfaz, sin terminal y sin editar archivos:

1. Abre el menú **Normaliza → Mapeos**.
2. Selecciona el mapeo que quieres actualizar.
3. Haz los cambios en el editor de mapeo de la propia pantalla.
4. Usa la **prueba sin efecto (dry-run)** para verificar el resultado contra una muestra de eventos antes de que valga para el tráfico real.
5. Guarda. Cada vez que guardas, CentralOps conserva una nueva versión del mapeo (el historial queda disponible en la propia pantalla, en la lista de versiones).

El editor trabaja con dos bloques: **preprocesamiento** (opcional, donde "abres" datos envueltos) y **reglas** (donde mapeas cada campo). Los mapeos antiguos tienen solo la lista de reglas; al actualizar, pasas a tener estos dos bloques.

---

## Cómo actualizar, paso a paso {#como-atualizar-passo-a-passo}

### 1. Identifica lo que falta {#1-identifique-o-que-está-faltando}

Comienza por el problema concreto. Ejemplos: "la severidad a veces viene en otro campo", "necesito la IP que está escondida dentro de un texto", "quiero un observable por destinatario". Cada uno de estos casos corresponde a un recurso de la tabla de arriba.

### 2. Agrega el preprocesamiento, si lo necesitas {#2-acrescente-o-pré-processamento-se-precisar}

Si el proveedor entrega datos envueltos como texto (como el `processedData` de Sophos), agrega una etapa de preprocesamiento en el editor para "abrir" ese texto. A partir de ahí, tus reglas pueden leer los campos de adentro (por ejemplo, la IP de origen y la lista de destinatarios).

### 3. Ajusta las reglas para usar los recursos nuevos {#3-ajuste-as-regras-para-usar-os-recursos-novos}

En el editor de reglas, ahora puedes:

- **Definir un origen alternativo:** la regla prueba el campo principal y, si llega vacío, usa el siguiente de la lista que indiques.
- **Agregar una condición:** la regla solo se ejecuta cuando el campo de origen existe, evitando grabar valores vacíos.
- **Armar una lista de observables:** transforma un campo (por ejemplo, la lista de destinatarios) en varios observables en el estándar de la plataforma, uno por cada ítem.

### 4. Prueba antes de activar {#4-teste-antes-de-ativar}

Antes de que cualquier cambio valga para el tráfico real, ejecuta la **prueba sin efecto (dry-run)** contra una muestra representativa (10 a 20 eventos). Verifica:

- **Cuarentena:** ¿algún evento de la muestra cayó en la cuarentena? Si es así, suele ser una regla por corregir: mira la [Resolución de problemas](troubleshooting.md).
- **Campos nuevos detectados (drift):** la prueba señala campos que no están mapeados. Confirma si dejarlos fuera fue intencional.

### 5. Activa y haz seguimiento {#5-ative-e-acompanhe}

Cuando la prueba esté limpia, guarda para crear la nueva versión y actívala en la lista de versiones de la pantalla. A partir de ahí, los eventos nuevos pasan a usar las reglas actualizadas. Haz seguimiento por cerca de una hora, atento a cualquier aumento de cuarentena. Los eventos ya procesados antes no cambian.

---

## Ejemplo real: detección de Sophos {#exemplo-real-detecção-do-sophos}

**Situación:** el mapeo actual ya completa los campos básicos (clase de la detección, hora, identificador, severidad), pero no logra extraer los datos de correo, que llegan envueltos como texto dentro del campo `processedData`.

**Cómo resolverlo, desde la pantalla de Mapeos:**

1. **Agrega el preprocesamiento** para "abrir" el campo `processedData`. Después de eso, los campos internos (como la IP de origen y la lista de destinatarios) quedan accesibles para las reglas.
2. **Agrega una regla de lista de observables** que produce:
   - un observable de IP a partir de la IP de origen encontrada dentro del texto;
   - un observable de correo para cada destinatario de la lista.
3. **Ejecuta la prueba sin efecto** y confirma que todo sigue mapeándose, ahora con los observables de correo e IP presentes.

El resultado es el mismo mapeo de antes, ahora también extrayendo los datos de correo que estaban "escondidos".

---

## Patrones comunes {#padrões-comuns}

### El nombre del campo del proveedor varía {#o-nome-do-campo-do-vendor-varia}

El proveedor a veces envía la hora en `createdAt`, a veces en `raisedAt`. Configura la regla con **origen alternativo**: prueba `createdAt` primero y, si llega vacío, sigue con `raisedAt` (y los demás que listes). Así el evento no va a la cuarentena por falta de hora.

### El dato importante viene envuelto como texto {#dado-importante-vem-embrulhado-como-texto}

Un campo llega como texto que contiene otros campos adentro (por ejemplo, `jsonData` con una IP). Agrega una etapa de **preprocesamiento** para "abrir" ese texto y, después, mapea normalmente el campo de adentro (la IP) en tu regla.

### Varios destinatarios en un único evento {#vários-destinatários-em-um-único-evento}

En vez de grabar una lista suelta de direcciones, usa una regla de **lista de observables** con la opción de generar un ítem por destinatario. La salida queda en el estándar de observables de la plataforma: un observable de correo por destinatario.

### No grabar un valor cuando el campo está ausente {#não-gravar-valor-quando-o-campo-está-ausente}

Algunas reglas graban un valor vacío incluso cuando el campo de origen no existe (por ejemplo, el correo del remitente). Agrega una **condición** a la regla para que solo se ejecute cuando el campo exista; así el campo queda fuera del evento en vez de ir vacío.

---

## Historial de versiones y cómo revertir {#histórico-de-versões-e-como-reverter}

Cada vez que guardas un mapeo, CentralOps conserva una nueva versión. En la pantalla de **Mapeos**, al seleccionar un mapeo, ves la lista de versiones y cuál está activa (la versión activa queda marcada).

- **Solo una versión queda activa a la vez** para cada combinación de collector y tipo de evento.
- Al activar una versión, los eventos **nuevos** pasan a usarla de inmediato; los eventos ya procesados no cambian.
- **Para revertir:** abre el mapeo, ve a la lista de versiones y activa la versión anterior. Los eventos nuevos vuelven a usar la regla antigua al instante. Después corriges con calma la versión nueva y guardas de nuevo, generando una versión más.

---

## Resolución de problemas {#resolução-de-problemas}

| Síntoma | Qué verificar |
|---------|-----------------|
| Al guardar, la pantalla acusa un error de formato del mapeo | Confirma que el mapeo tiene los dos bloques del formato actual (**preprocesamiento** y **reglas**), y no solo una lista suelta de reglas. Los mapeos antiguos tienen solo la lista; al actualizar, hay que pasar a usar los dos bloques. |
| La pantalla reclama por un nombre de campo de destino reservado (empieza con `_`) | Los nombres que empiezan con `_` están reservados para los campos generados en el preprocesamiento. Usa el preprocesamiento para generar ese campo, o elige un nombre de destino normal para la regla. |
| Una condición en la regla parece ignorarse | Las condiciones solo funcionan en el formato actual. Confirma que el mapeo ya fue actualizado (tiene los bloques de preprocesamiento y reglas) y no está más en el formato antiguo. |

Si una prueba sin efecto o el tráfico real está enviando eventos a la cuarentena, mira la [Resolución de problemas](troubleshooting.md) para un diagnóstico por síntoma.

---

## Preguntas frecuentes {#perguntas-frequentes}

**¿Puedo tener una versión antigua y una nueva activas al mismo tiempo?**
No. Solo una versión queda activa por combinación de collector y tipo de evento. Cambia activando la versión deseada en la lista de versiones. Los eventos ya procesados con la versión anterior permanecen como están.

**¿Actualizar el mapeo rompe los datos ya existentes?**
No. Los eventos anteriores ya fueron normalizados y no cambian. Solo los eventos **nuevos** usan el mapeo actualizado.

**¿Cómo sé cuál versión está activa?**
En **Normaliza → Mapeos**, selecciona el mapeo y mira la lista de versiones: la versión activa queda marcada.

**¿Puedo volver a la versión anterior después de actualizar?**
Sí. Basta activar la versión anterior en la lista de versiones. Pierdes los recursos nuevos, pero las reglas antiguas vuelven a funcionar de inmediato.

**¿Existe un formato aún más nuevo?**
No. El formato descrito aquí es el actual. Si surgen recursos nuevos en el futuro, se documentarán en guías propias.
