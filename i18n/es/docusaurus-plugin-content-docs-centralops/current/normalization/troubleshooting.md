---
sidebar_position: 6
title: Resolver problemas de mapeo
description: Guía por síntoma para diagnosticar y corregir eventos que fallan al normalizarse, directamente desde la interfaz de CentralOps.
---

# Resolver problemas de mapeo

Cuando un evento de un proveedor no logra normalizarse, CentralOps lo envía a **Cuarentena** y registra el motivo. Esta página es una guía por síntoma: partes del mensaje de error que aparece en pantalla y sigues hasta la corrección, siempre desde la interfaz de la plataforma.

Nunca necesitas terminal ni un editor de texto externo. Todo cambio de mapeo se hace desde el **editor de mapeo** de la plataforma, en **Normaliza -> Mapeos**, que ofrece previsualización y prueba de expresiones directamente en pantalla antes de guardar.

## Cuándo usar {#quando-usar}

- **Eventos que desaparecen del Dashboard.** Notas que un proveedor dejó de aparecer en los paneles y sospechas que los eventos están siendo bloqueados en la normalización — empieza por **Cuarentena**.
- **Después de publicar una versión nueva de mapeo.** Ajustaste las reglas de un proveedor y, enseguida, el conteo de cuarentena se disparó. Usa la guía de reversión de abajo.
- **Revisión periódica de cobertura.** Durante el triage semanal, abres la pantalla de **Drift** para ver qué campos del proveedor aún no se están aprovechando en las investigaciones.

## Dónde aparecen los errores {#onde-os-erros-aparecem}

| Pantalla (menú) | Qué muestra |
|-------------|------------------|
| **Normaliza -> Cuarentena** | Eventos que fallaron al mapear. La columna de motivo trae el mensaje de error que da nombre a cada síntoma de abajo. |
| **Normaliza -> Drift** | Campos enviados por el proveedor que tu mapeo aún no usa. |
| **Visión general -> Salud del pipeline** | Visión general de cuánto de cada fuente se está normalizando con éxito. |
| **Normaliza -> Mapeos** | El editor donde corriges las reglas, previsualizas el resultado y publicas una nueva versión. |

:::tip[Antes de editar]
En el editor de mapeo (**Normaliza -> Mapeos**), usa la previsualización de expresiones para validar la ruta de un campo contra un evento de muestra **antes** de guardar. Así confirmas si el campo existe y cómo llega, sin salir de la interfaz.
:::

---

## Eventos en cuarentena por falla de mapeo {#eventos-em-quarentena-por-falha-de-mapeamento}

Cuando un evento aparece en **Normaliza -> Cuarentena** con un motivo relacionado con el mapeo, abre el evento para ver el mensaje completo. Los síntomas más comunes están abajo.

### "Campo obligatorio resolvió a vacío" {#campo-obrigatório-resolveu-para-vazio}

Mensaje en la columna de motivo: el evento exigía un campo obligatorio (por ejemplo, la hora del evento) y ese campo llegó vacío.

**Qué suele causarlo:**

- El proveedor no envió el campo, o lo envió en blanco.
- La regla apunta a un nombre de campo que no existe en ese tipo de evento.
- La conversión de tipo rechazó un valor inválido (por ejemplo, intentar convertir `"abc"` en número).

**Cómo diagnosticar:**

1. Abre una muestra del evento en la propia pantalla de Cuarentena y verifica si el campo realmente existe en lo que envió el proveedor.
2. En el editor de mapeo, usa la previsualización de expresiones para probar la ruta del campo contra esa muestra.

**Cómo corregir, en el editor de mapeo:**

| Situación | Ajuste en la regla |
|----------|-----------------|
| El campo a veces llega ausente | Define un **valor predeterminado** para la regla. |
| El proveedor usa nombres distintos para el mismo dato | Configura uno o más **campos alternativos** (la regla prueba el siguiente cuando el primero llega vacío). |
| El valor llega en un tipo incompatible | Agrega una **conversión de tipo** o un **mapa de valores** antes de la regla obligatoria. |
| El campo realmente es opcional | **Quita la marca de obligatorio** de la regla. |

### "Hora inválida" {#horário-inválido}

Mensaje en la columna de motivo: la regla de hora recibió un valor de fecha/hora pero no pudo interpretarlo — generalmente porque el proveedor usa un formato o zona horaria fuera del estándar.

**Cómo diagnosticar:**

1. Mira cómo llega la hora en la muestra del evento (formato, zona horaria, decimales).
2. Confirma si es un formato de fecha/hora reconocible.

**Cómo corregir, en el editor de mapeo:**

- **Zona horaria o espacios fuera del estándar:** ajusta la regla para limpiar el valor antes de convertirlo en hora.
- **El proveedor envía la hora en milisegundos:** confirma la unidad en la muestra. El tratamiento de horas en milisegundos puede requerir un ajuste específico — si no encuentras la opción en el editor, registra el caso y habla con el administrador de la plataforma para evaluar un ajuste de mapeo.
- **Formato totalmente fuera del estándar:** documenta el caso y habla con el administrador de la plataforma; puede ser necesario un tratamiento específico para ese proveedor.

### "Texto no numérico en campo numérico" {#texto-não-numérico-em-campo-numérico}

Mensaje en la columna de motivo: una regla esperaba un número, pero el proveedor envió un texto como `"N/A"` o `"unknown"`.

**Cómo diagnosticar:**

1. Mira con qué frecuencia ocurre — la pantalla de **Drift** ayuda a entender la distribución de valores de ese campo.
2. Decide si el evento debe usar un valor predeterminado o ignorarse en esos casos.

**Cómo corregir, en el editor de mapeo:**

| Situación | Ajuste en la regla |
|----------|-----------------|
| El texto inválido aparece raramente | Define un **valor predeterminado** numérico. |
| El proveedor usa etiquetas fijas (`"critical"`, `"N/A"`) | Usa un **mapa de valores** que traduzca cada etiqueta al número correspondiente antes de la conversión. |
| El campo solo tiene sentido cuando es válido | Usa una **condición** en la regla para completar el campo solo cuando el valor esté en el rango esperado. |

### "Valor fuera del rango esperado" {#valor-fora-da-faixa-esperada}

Mensaje en la columna de motivo: el proveedor usa una escala distinta de la esperada (por ejemplo, severidad de 0 a 150) y la conversión esperaba de 0 a 100.

**Cómo diagnosticar:**

1. Descubre cuál es la escala real de severidad del proveedor (0 a 10, 0 a 100, 0 a 1000, personalizada).
2. Define a qué escala quieres normalizar.

**Cómo corregir, en el editor de mapeo:**

- Usa un **mapa de valores** para traducir la escala del proveedor a la escala objetivo antes de la conversión.
- O, si la escala del proveedor ya sirve, cambia la conversión por una que solo convierta el valor en número, sin reescalar.

### "Lista de evidencias vacía" {#lista-de-evidências-vazia}

Mensaje en la columna de motivo: una regla que arma una lista de evidencias (por ejemplo, un conjunto de indicadores como IPs e identificadores de dispositivo) resultó en una lista vacía, porque todos los ítems llegaron nulos.

**Cómo diagnosticar:**

1. Verifica si la regla de lista fue marcada como obligatoria por error — este tipo de regla no puede ser obligatoria.
2. Comprueba si todos los ítems de la lista realmente están ausentes en la muestra del evento.

**Cómo corregir, en el editor de mapeo:**

- **Quita la marca de obligatorio** de la regla de lista (no está soportada para este tipo de regla).
- Si necesitas garantizar al menos un ítem, agrega una **condición** para que la regla solo se aplique cuando exista el dato de origen.

---

## Advertencia de "siempre usa el valor predeterminado" {#aviso-de-sempre-usa-o-valor-padrão}

Al previsualizar un mapeo contra eventos de muestra, el editor puede avisar que una regla **siempre** cae en el valor predeterminado — es decir, el origen nunca trae un valor.

**Probablemente no es un problema, si:**

- El proveedor no ofrece ese campo (brecha conocida).
- La regla es un marcador de posición para uso futuro.
- Los campos alternativos son todos opcionales.

**Probablemente es un problema, si:**

- El nombre del campo está escrito mal.
- Faltó alguna etapa de preparación que debería generar el dato de origen.

**Cómo resolver, en el editor de mapeo:**

1. **Confirma que es intencional.** Marca la regla como "predeterminado esperado" para silenciar la advertencia (busca esa opción en la configuración de la regla).
2. **Elimina la regla**, si el campo no es importante.
3. **Investiga el origen.** Usa la previsualización de expresiones para probar la ruta del campo contra una muestra real. Si la previsualización devuelve vacío, la expresión es correcta pero el proveedor no envía ese dato — en ese caso, marca como predeterminado esperado.

---

## Muchos campos sin mapear en Drift {#muitos-campos-não-mapeados-no-drift}

La pantalla **Normaliza -> Drift** lista los campos nuevos detectados en los eventos del proveedor que tu mapeo aún no aprovecha.

**Campos que normalmente se pueden ignorar:**

- Identificadores internos, metadatos y marcadores de versión sin significado para la investigación.
- Identificadores opacos sin valor semántico.
- Campos que duplican información ya capturada en otro lugar.

**Brechas reales que vale la pena mapear:**

- Direcciones IP, hostnames, nombres de usuario.
- Rutas de archivo, hashes, dominios.
- Severidad, tipo de detección, categoría.
- Horas y zonas horarias.
- Detalles de proceso, archivo y red.

**Flujo de trabajo:**

1. Revisa los campos sin mapear en la pantalla de **Drift**.
2. Pregúntate: "¿Esto es accionable en una investigación de seguridad?"
3. Decide:
   - **Sí** → abre **Normaliza -> Mapeos** y agrega una regla para el campo.
   - **No** → regístralo como ignorado, dejando una anotación en el mapeo que explique el motivo, para que la próxima persona no lo reevalúe sin necesidad.

---

## Un cambio de mapeo rompió producción (revertir) {#uma-mudança-de-mapeamento-quebrou-a-produção-reverter}

Publicaste una versión nueva del mapeo y los eventos empezaron a caer en cuarentena. El camino más rápido es volver a la versión anterior e investigar con calma.

**Pasos para revertir, en Normaliza -> Mapeos:**

1. Abre el mapeo afectado y mira el **historial de versiones**.
2. Identifica la última versión que funcionaba (la anterior al cambio problemático).
3. **Activa** esa versión anterior.
4. El efecto es inmediato: los eventos nuevos pasan a usar el mapeo antiguo.
5. Los eventos que ya cayeron en cuarentena durante la versión problemática siguen ahí. Después de corregir el mapeo, reprocesa esos eventos desde la pantalla **Normaliza -> Cuarentena** (selecciona los eventos afectados y reprocesa).

**Cómo evitar la próxima regresión:**

- Usa siempre la **previsualización** del editor antes de publicar.
- Prueba contra una muestra representativa de eventos del proveedor, no solo uno.
- En cambios grandes, publica por etapas: primero las reglas de campos opcionales y, después, los cambios en campos obligatorios (que tienen mayor riesgo).

---

## La regla no encuentra el dato aunque el campo esté presente {#a-regra-não-encontra-o-dado-mesmo-com-o-campo-presente}

Apuntaste la regla a una ruta de campo, pero el valor llega vacío aunque el evento del proveedor tiene el dato. Usa la previsualización de expresiones en el editor para probar cada hipótesis contra una muestra real.

**Causas comunes:**

| Causa | Cómo confirmar y corregir |
|-------|---------------------------|
| Diferencia de mayúsculas/minúsculas | El proveedor usa, por ejemplo, `Device.name` (con inicial mayúscula). Ajusta la ruta en la regla para que coincida exactamente. |
| Falta el índice de una lista | El proveedor envía una lista de valores. Apunta a la posición deseada de la lista en lugar del campo completo. |
| Error de digitación en la ruta anidada | La ruta real tiene un nivel más o uno menos. Corrige la ruta en la regla. |
| El proveedor usa estructuras distintas según el tipo de evento | Configura **campos alternativos** para cubrir ambas formas (la regla prueba el siguiente cuando el primero llega vacío). |

---

## El mapa de valores no está traduciendo {#o-mapa-de-valores-não-está-traduzindo}

Definiste un mapa de valores (por ejemplo, traduciendo `"high"` a un número), pero los eventos pasan directo sin traducción.

**Causas comunes:**

| Causa | Cómo corregir, en el editor de mapeo |
|-------|----------------------------------------|
| Tipos distintos entre el origen y las claves del mapa | El origen llega como número, pero las claves del mapa son texto (o viceversa). Normaliza el tipo antes del mapa de valores. |
| Valor fuera del mapa | Por defecto, los valores no listados pasan sin traducción. Si quieres un destino fijo para lo desconocido, incluye una entrada de "todos los demás" en el mapa. |

---

## Cómo leer los mensajes de error {#como-ler-as-mensagens-de-erro}

La tabla de abajo traduce los mensajes más comunes que aparecen en la columna de motivo de **Cuarentena** e indica dónde actuar.

| Mensaje | Causa probable | Dónde corregir |
|----------|----------------|---------------|
| Campo obligatorio resolvió a vacío | Campo obligatorio ausente, o la conversión de tipo falló | Revisa el origen y el valor predeterminado de la regla |
| Hora inválida | Formato o zona horaria de fecha/hora no soportado | Ajusta la regla de hora; limpia el valor antes de convertir |
| Texto no numérico en campo numérico | El proveedor envió texto en un campo numérico | Agrega mapa de valores o valor predeterminado |
| Conversión de tipo desconocida | Nombre de conversión escrito mal | Verifica el nombre en la referencia de operadores |
| Ruta de expresión inválida | Error de digitación en la ruta del campo | Valida con la previsualización de expresiones |
| Lista de evidencias vacía | Todos los ítems de la lista llegaron nulos | Usa una condición para completar solo cuando haya dato |

---

## Dónde buscar ayuda {#onde-buscar-ajuda}

1. **Revisa la pantalla de Drift** (**Normaliza -> Drift**) para ver campos del proveedor aún sin mapear.
2. **Usa la previsualización del editor** (**Normaliza -> Mapeos**) para encontrar reglas que siempre caen en el valor predeterminado.
3. **Valida la ruta de cada campo** con la previsualización de expresiones, contra una muestra real, antes de guardar.
4. **Consulta la referencia de operadores** para detalles de las conversiones y condiciones disponibles.
5. **Compara con mapeos de proveedores parecidos** (por ejemplo, alertas y detecciones del mismo proveedor) para reutilizar patrones.

Si un problema persiste incluso después de estos ajustes, o si la corrección parece depender de algo fuera del editor de mapeo, habla con el administrador de la plataforma.
