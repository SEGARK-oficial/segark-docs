---
sidebar_position: 4
title: Cookbook de mapeo
description: Recetas listas para los escenarios de mapeo más comunes — qué resuelve cada caso, cuándo usarlo y cómo armar la regla en el editor de mapeo.
---

# Cookbook de mapeo

Un mapeo transforma el evento crudo de un proveedor (Sophos, firewall, EDR, correo electrónico) al formato OCSF normalizado que CentralOps usa internamente. Esta página reúne recetas listas para los escenarios que más aparecen en el día a día: ajustar la severidad, armar listas de indicadores, extraer campos escondidos dentro de un texto JSON, y así sucesivamente.

Cada receta muestra **el evento que llega**, **la regla que creas** y **el resultado normalizado**, indicando siempre cuándo usar ese caso.

## Cuándo usar {#quando-usar}

- **Onboarding de un nuevo origen.** Acabas de conectar un proveedor y notas, en la pantalla de Salud del Pipeline, que varios campos no se están completando. Usa las recetas de abajo para escribir las reglas que completan severidad, título, indicadores y hora del evento.
- **Eventos cayendo en Cuarentena.** Los eventos de un origen específico aparecen en **Normaliza -> Cuarentena** con falla de mapeo. Las recetas de hora obligatoria (Receta 10) y de tácticas MITRE (Receta 8) cubren las causas más comunes.
- **Campos nuevos detectados.** La pantalla de Drift señaló campos nuevos que el proveedor empezó a enviar (por ejemplo, un nuevo bloque de datos de correo). Las recetas de extracción de JSON anidado (Receta 4) y de construcción de indicadores (Receta 5) ayudan a incorporarlos al mapeo.

## Dónde ocurre esto en la interfaz {#onde-isso-acontece-na-interface}

Todas las recetas se arman en el mismo lugar. Antes de seguir cualquiera de ellas, abre el editor de mapeo:

1. En el menú lateral, ve a **Normaliza -> Mapeos**.
2. Elige el mapeo del origen que quieres ajustar (o abre el mapeo que está generando eventos en Cuarentena).
3. En el editor de reglas, cada línea tiene un campo **target** (dónde termina el valor, en el estándar OCSF) y un campo **source** (de dónde viene el valor, en el evento del proveedor). Los demás ajustes de cada receta son opciones de esa misma regla.
4. Usa el panel de muestra al lado para pegar un evento de ejemplo (modo **Manual**) o traer un evento real ya recolectado (modo **Reservoir**). Con base en esa muestra, el **dry-run** muestra, en tiempo real, el resultado normalizado y las advertencias.
5. Cuando el resultado sea correcto, guarda con **Guardar nueva versión** y describe el cambio en el campo de mensaje. La nueva versión pasa a regir para los próximos eventos.

:::tip
El dry-run no modifica nada en producción: solo previsualiza cómo se normalizaría el evento de muestra. Úsalo libremente para probar una receta antes de guardar.
:::

---

## Receta 1: Severidad numérica del proveedor {#receita-1-severidade-numérica-do-fornecedor}

**Usa esta receta cuando** una detección llega con la severidad ya en número (por ejemplo, Sophos XDR envía una escala de 0 a 10) y quieres llevar ese número al campo de severidad normalizado.

### Evento que llega {#evento-que-chega}
```jsonc
{
  "id": "det_001",
  "time": "2026-04-27T12:30:00Z",
  "severity": 7,
  "detectionRule": "Malware.Generic"
}
```

### Regla que creas {#regra-que-você-cria}
- **target:** `normalized.severity_id`
- **source:** `severity`
- Marca la conversión a entero y marca la regla como **obligatoria**.

### Resultado normalizado {#resultado-normalizado}
```jsonc
{ "normalized": { "severity_id": 7 } }
```

### Por qué funciona {#por-que-funciona}
La regla toma el número directamente del evento. La escala del proveedor (0–10) se conserva tal cual, porque no pediste ningún reescalado. Si quieres convertirla a la escala OCSF de 1 a 6, agrega un **mapa de valores** con las equivalencias (por ejemplo, `7 → 4`).

### Variaciones {#variações}
- ¿El proveedor a veces omite la severidad? Define un **valor predeterminado** (por ejemplo, `0`).
- ¿La severidad llega como texto (`"7"` en lugar de `7`)? Agrega una conversión a entero antes de la regla.

---

## Receta 2: Severidad en texto a número {#receita-2-severidade-em-texto-para-número}

**Usa esta receta cuando** el proveedor envía la severidad escrita (`"critical"`, `"high"`) y OCSF espera el número equivalente. Es el caso típico de las alertas de firewall y EDR de Sophos.

### Evento que llega {#evento-que-chega-1}
```jsonc
{
  "id": "alert_001",
  "severity": "high",
  "description": "Intrusion attempt blocked"
}
```

### Regla que creas {#regra-que-você-cria-1}
- **target:** `normalized.severity_id`
- **source:** `severity`
- Agrega un **mapa de valores** con las equivalencias de texto a número:

| Texto del proveedor | Valor normalizado |
|---|---|
| `critical` | 5 |
| `high` | 4 |
| `medium` | 3 |
| `low` | 2 |
| `info` / `informational` | 1 |

- Define un **valor predeterminado** (por ejemplo, `0`) y marca la regla como **obligatoria**.

### Resultado normalizado {#resultado-normalizado-1}
```jsonc
{ "normalized": { "severity_id": 4 } }
```

### Por qué funciona {#por-que-funciona-1}
El mapa busca el texto que llegó (`"high"`) y devuelve el número correspondiente (`4`). Si la severidad llega en blanco, se usa el valor predeterminado.

### Variaciones {#variações-1}
- Si el proveedor mezcla mayúsculas y minúsculas, agrega una conversión a minúsculas antes del mapa de valores.
- ¿Apareció una severidad que no está en el mapa? El valor predeterminado entra en su lugar — sin error, a menos que lo hayas dejado vacío en una regla obligatoria.
- ¿Necesitas más niveles? Basta con agregar filas al mapa de valores.

---

## Receta 3: Título con varias fuentes posibles {#receita-3-título-com-várias-fontes-possíveis}

**Usa esta receta cuando** el mismo tipo de información aparece en campos distintos según la variante del evento. Por ejemplo, las detecciones de correo de Sophos traen la descripción en un campo, mientras que las detecciones de endpoint la traen en otro — y quieres un título único de cualquier forma.

### Evento que llega (variante de correo) {#evento-que-chega-variante-de-e-mail}
```jsonc
{
  "id": "det_002",
  "detectionRule": "Email.Phishing.Advanced",
  "attackType": "Phishing",
  "ruleDescription": "Advanced phishing with graphics spoofing"
}
```

### Regla que creas {#regra-que-você-cria-2}
- **target:** `normalized.finding_info.title`
- **source principal:** `detectionRule`
- **fuentes alternativas:** `attackType` (y cuantas más necesites, en orden de preferencia)
- **valor predeterminado:** `Unknown Detection`

### Resultado normalizado {#resultado-normalizado-2}
```jsonc
{ "normalized": { "finding_info": { "title": "Email.Phishing.Advanced" } } }
```

### Por qué funciona {#por-que-funciona-2}
El editor prueba primero la fuente principal. Si llega vacía, prueba la siguiente fuente alternativa, y así sucesivamente. Si todas llegan vacías, usa el valor predeterminado. Así siempre obtienes *algún* título, incluso cuando el proveedor es inconsistente.

### Variaciones {#variações-2}
- Las fuentes alternativas se prueban de izquierda a derecha; gana la primera que tenga valor.
- Para una lógica más elaborada, combina esta receta con una condición (Receta 6).

:::note
La opción de fuentes alternativas requiere la versión más reciente del formato de mapeo. Si no aparece en el editor para tu mapeo, habla con el administrador de la plataforma para confirmar qué versión está en uso.
:::

---

## Receta 4: Abrir un JSON escondido dentro de un texto {#receita-4-abrir-um-json-escondido-dentro-de-um-texto}

**Usa esta receta cuando** el proveedor empaqueta datos importantes como un texto JSON dentro de un único campo, y necesitas alcanzar los campos de su interior (IP de origen, remitente del correo, etc.). Es común en las detecciones de correo de Sophos.

### Evento que llega {#evento-que-chega-2}
```jsonc
{
  "id": "det_003",
  "time": "2026-04-27T12:30:00Z",
  "severity": 7,
  "processedData": "{\"parsedAlert\":{\"fields\":{\"clientIp\":\"192.0.2.1\",\"mailFrom\":\"attacker@evil.com\"}}}"
}
```

### Regla que creas {#regra-que-você-cria-3}
Esta receta tiene dos etapas en el editor:

1. **Etapa de preparación:** agrega un paso que lea el campo de texto (`processedData`) y lo abra como JSON, guardando el resultado en un área de trabajo interna (aquí llamada `_processed`). Marca ese paso como **tolerante**.
2. **Etapas de regla:** ahora apunta las reglas normales a los campos internos:
   - **target:** `normalized.src_endpoint.ip` — **source:** `_processed.parsedAlert.fields.clientIp`
   - **target:** `normalized.actor.user.email_addr` — **source:** `_processed.parsedAlert.fields.mailFrom`

### Resultado normalizado {#resultado-normalizado-3}
```jsonc
{
  "normalized": {
    "src_endpoint": { "ip": "192.0.2.1" },
    "actor": { "user": { "email_addr": "attacker@evil.com" } }
  }
}
```

### Por qué funciona {#por-que-funciona-3}
El paso de preparación convierte el texto JSON en un objeto navegable. Después de eso, las reglas alcanzan los campos internos usando la ruta con puntos, como si siempre hubieran estado ahí.

### Variaciones {#variações-3}
- Dejar el paso como **tolerante** es recomendable para proveedores con problemas ocasionales de codificación: si el texto llega roto, el campo queda vacío en lugar de enviar el evento a Cuarentena.
- Si olvidas el paso de preparación, el dry-run avisa que la regla apunta a un área que aún no fue completada. Agrega el paso y la advertencia desaparece.
- Los textos JSON muy grandes se rechazan por seguridad. El límite lo define el equipo de infraestructura en el momento del despliegue. Si necesitas ajustarlo, habla con el administrador de la plataforma.

---

## Receta 5: Armar una lista de indicadores de varias fuentes {#receita-5-montar-uma-lista-de-indicadores-de-várias-fontes}

**Usa esta receta cuando** necesitas producir la lista de indicadores (observables) de un evento combinando piezas que están dispersas: IP de origen, direcciones de correo, hashes y nombres de archivos adjuntos. Es el corazón de una detección de correo bien normalizada, porque esa lista es la que hace que el evento se pueda buscar por indicador en el destino al que fue entregado (tu SIEM, data lake o bucket). En la edición Enterprise, **Detecta -> Búsqueda federada** consulta esos destinos desde la propia consola.

### Evento que llega (ya con el JSON abierto, como en la Receta 4) {#evento-que-chega-já-com-o-json-aberto-como-na-receita-4}
```jsonc
{
  "_processed": {
    "parsedAlert": {
      "fields": {
        "clientIp": "192.0.2.1",
        "mailFrom": "attacker@evil.com",
        "envelopeRecipients": ["victim1@company.com", "victim2@company.com"],
        "attachments": [
          { "name": "invoice.exe", "checksum": "abc123def456" },
          { "name": "document.pdf", "checksum": "ghi789jkl012" }
        ]
      }
    }
  }
}
```

### Regla que creas {#regra-que-você-cria-4}
Usa una regla del tipo **constructor de lista** apuntando a `normalized.observables`. Dentro de ella, agrega un ítem para cada tipo de indicador:

| Ítem | Tipo | Source |
|---|---|---|
| IP de origen | IP Address | `_processed.parsedAlert.fields.clientIp` |
| Remitente | Email Address | `_processed.parsedAlert.fields.mailFrom` |
| Destinatarios | Email Address | `_processed.parsedAlert.fields.envelopeRecipients` |
| Hash del adjunto | Hash | `_processed.parsedAlert.fields.attachments[*].checksum` |
| Nombre del adjunto | File Name | `_processed.parsedAlert.fields.attachments[*].name` |

Para los ítems que vienen de listas (destinatarios, hashes, nombres), marca la opción **expandir**, para generar un indicador por elemento. Marca también la opción de **eliminar duplicados** por valor.

### Resultado normalizado {#resultado-normalizado-4}
```jsonc
{
  "normalized": {
    "observables": [
      { "name": "src_ip",    "type": "IP Address",    "value": "192.0.2.1" },
      { "name": "email_from", "type": "Email Address", "value": "attacker@evil.com" },
      { "name": "email_to",   "type": "Email Address", "value": "victim1@company.com" },
      { "name": "email_to",   "type": "Email Address", "value": "victim2@company.com" },
      { "name": "file_hash",  "type": "Hash",          "value": "abc123def456" },
      { "name": "file_hash",  "type": "Hash",          "value": "ghi789jkl012" },
      { "name": "file_name",  "type": "File Name",     "value": "invoice.exe" },
      { "name": "file_name",  "type": "File Name",     "value": "document.pdf" }
    ]
  }
}
```

### Por qué funciona {#por-que-funciona-4}
- **Expandir:** cuando la fuente es una lista, genera un indicador por elemento. La lista de dos destinatarios se convierte en dos indicadores de correo.
- **Eliminar duplicados:** después de juntar todo, descarta los indicadores repetidos por el mismo valor, conservando la primera ocurrencia. Evita que la misma IP o el mismo correo aparezcan dos veces.
- La notación `attachments[*].checksum` significa "para cada adjunto, toma el checksum". Combinada con **expandir**, crea un indicador por adjunto.

### Variaciones {#variações-4}
- **Lista ausente:** si un campo de lista llega vacío, no se crea ningún indicador para ese ítem — sin error.
- **Adjuntos vacíos:** si no hay adjuntos, no se genera ningún indicador de hash ni de nombre.
- **Criterio de duplicidad:** puedes eliminar duplicados por valor (predeterminado) o por tipo y valor juntos, para un control más fino.

---

## Receta 6: Completar un campo solo cuando haya dato {#receita-6-preencher-um-campo-só-quando-houver-dado}

**Usa esta receta cuando** solo quieres escribir un campo si el proveedor realmente envió ese dato — de lo contrario, prefieres dejarlo ausente en lugar de grabar un valor vacío. Útil para campos como el correo del usuario, que solo aparece en algunas variantes del evento.

### Evento que llega {#evento-que-chega-3}
```jsonc
{
  "id": "alert_001",
  "description": "Intrusion blocked",
  "person": { "name": "John Doe", "email": "john@company.com" }
}
```

### Regla que creas {#regra-que-você-cria-5}
- **target:** `normalized.actor.user.email_addr`
- **source:** `person.email`
- Agrega una **condición**: ejecuta la regla solo si `person.email` existe.

### Resultado normalizado (con correo) {#resultado-normalizado-com-e-mail}
```jsonc
{ "normalized": { "actor": { "user": { "email_addr": "john@company.com" } } } }
```

### Resultado normalizado (sin correo) {#resultado-normalizado-sem-e-mail}
```jsonc
{ "normalized": {} }
```

### Por qué funciona {#por-que-funciona-5}
La condición "existe" solo deja correr la regla si el campo de origen tiene algún valor. Si `person.email` está vacío, la regla se omite por completo y el campo de destino no se escribe.

Observa la diferencia con un valor predeterminado: un predeterminado `null` aún grabaría el campo con valor vacío. La condición "existe" omite el campo por completo.

### Variaciones {#variações-5}
- **existe vs. igual a vs. está en:** "existe" verifica si hay valor; "igual a" verifica un valor específico; "está en" verifica si el valor pertenece a una lista.
- **Invertir:** usa la condición de negación (Receta 7) para ejecutar la regla justamente cuando el campo esté ausente.
- **Varias condiciones al mismo tiempo** (Y/O) aún no están soportadas; por ahora, usa reglas separadas.

---

## Receta 7: Ignorar valores de relleno ("unknown") {#receita-7-ignorar-valores-de-preenchimento-unknown}

**Usa esta receta cuando** el proveedor envía un campo pero a veces lo completa con un marcador genérico, como `"unknown"`, y no quieres llevar ese marcador al evento normalizado.

### Evento que llega {#evento-que-chega-4}
```jsonc
{ "id": "flow_001", "direction": "outbound" }
```

### Regla que creas {#regra-que-você-cria-6}
- **target:** `normalized.traffic.direction`
- **source:** `direction`
- Agrega una **condición de negación**: ejecuta la regla solo cuando `direction` **no** sea `"unknown"`.

### Resultado normalizado (dirección válida) {#resultado-normalizado-direção-válida}
```jsonc
{ "normalized": { "traffic": { "direction": "outbound" } } }
```

### Resultado normalizado (dirección igual a "unknown") {#resultado-normalizado-direção-igual-a-unknown}
```jsonc
{ "normalized": {} }
```

### Por qué funciona {#por-que-funciona-6}
La condición de negación invierte la lógica: la regla solo corre cuando la dirección **no** es el valor de relleno. Así, el `"unknown"` nunca llega al evento normalizado.

### Variaciones {#variações-6}
- La negación puede envolver cualquier otra condición — por ejemplo, "el valor **no** está en esta lista".
- No hay motivo para anidar dos negaciones; usa directamente la condición base.

---

## Receta 8: Convertir tácticas MITRE al formato OCSF {#receita-8-converter-táticas-mitre-para-o-formato-ocsf}

**Usa esta receta cuando** el proveedor envía las tácticas MITRE en un formato propio y OCSF espera el formato estándar. Sophos XDR, por ejemplo, envía cada táctica en un bloque distinto del esperado. Si no las conviertes, esos eventos pueden caer en Cuarentena.

### Evento que llega {#evento-que-chega-5}
```jsonc
{
  "id": "det_004",
  "mitreAttacks": [
    { "tactic": { "id": "TA0001", "name": "Initial Access" } },
    { "tactic": { "id": "TA0002", "name": "Execution" } }
  ]
}
```

### Regla que creas {#regra-que-você-cria-7}
- **target:** `normalized.attacks`
- **source:** `mitreAttacks`
- Aplica la conversión de **tácticas MITRE a OCSF**.

### Resultado normalizado {#resultado-normalizado-5}
```jsonc
{
  "normalized": {
    "attacks": [
      { "tactics": [{ "uid": "TA0001", "name": "Initial Access" }] },
      { "tactics": [{ "uid": "TA0002", "name": "Execution" }] }
    ]
  }
}
```

### Por qué funciona {#por-que-funciona-7}
La conversión reorganiza cada táctica en el formato OCSF, ajusta los nombres de los campos, agrupa las tácticas como lo exige el estándar y estampa la versión OCSF en uso. Las tácticas vacías que el proveedor a veces envía en alertas de baja confianza se descartan en silencio.

### Variaciones {#variações-7}
- **Sin tácticas:** si el campo llega vacío, el resultado también queda vacío.
- **Táctica incompleta:** si un ítem no tiene identificador o nombre, el evento va a **Normaliza -> Cuarentena** con falla de mapeo — corrige el origen o trata el campo antes de la conversión.

---

## Receta 9: Normalizar un score de 0 a 1 a 0 a 100 {#receita-9-normalizar-um-score-de-0-a-1-para-0-a-100}

**Usa esta receta cuando** el proveedor envía confianza o probabilidad como un número decimal entre 0 y 1, y OCSF espera un porcentaje entero de 0 a 100.

### Evento que llega {#evento-que-chega-6}
```jsonc
{ "id": "alert_001", "alertScore": 0.85 }
```

### Regla que creas {#regra-que-você-cria-8}
- **target:** `normalized.confidence`
- **source:** `alertScore`
- Aplica la conversión de **score a porcentaje**.

### Resultado normalizado {#resultado-normalizado-6}
```jsonc
{ "normalized": { "confidence": 85 } }
```

### Por qué funciona {#por-que-funciona-8}
La conversión multiplica el decimal por 100 y redondea (`0,85 → 85`). Si el valor ya llega entre 0 y 100, pasa directo. Si llega vacío, el resultado queda vacío.

### Variaciones {#variações-8}
- Si el proveedor envía un valor fuera del rango esperado (por ejemplo, `1.1`), la conversión falla y el evento va a Cuarentena. Trata el valor antes — con un mapa de valores o un ajuste previo.

---

## Receta 10: Hora obligatoria con alternativas {#receita-10-horário-obrigatório-com-alternativas}

**Usa esta receta cuando** la hora del evento es obligatoria en OCSF, pero algunos eventos llegan sin ella. Defines una hora principal, algunas alternativas y qué hacer en caso de que no exista ninguna. Es la causa número uno de eventos detenidos en **Normaliza -> Cuarentena**.

### Evento que llega {#evento-que-chega-7}
```jsonc
{ "id": "alert_001", "createdAt": "2026-04-27T12:30:00Z" }
```

### Regla que creas {#regra-que-você-cria-9}
- **target:** `normalized.time`
- **source principal:** `createdAt`
- **fuentes alternativas:** `raisedAt`, `processedAt`
- Aplica la conversión de **fecha ISO a hora Unix** y marca la regla como **obligatoria**.
- Decide el **valor predeterminado** con cuidado (consulta las variaciones).

### Resultado normalizado (camino feliz) {#resultado-normalizado-caminho-feliz}
```jsonc
{ "normalized": { "time": 1745764200 } }
```

### Por qué funciona {#por-que-funciona-9}
El editor prueba `createdAt` primero; si llega vacío, prueba `raisedAt`, luego `processedAt`. A continuación, convierte lo que encontró a hora Unix. Como la regla es obligatoria, si no se encuentra nada y **no** definiste un predeterminado, el evento va a Cuarentena — el comportamiento deseado para no normalizar un evento sin hora.

### Variaciones {#variações-9}
- **Cuidado con el predeterminado `0`:** la hora Unix `0` corresponde al 1 de enero de 1970, lo que confunde las búsquedas. En general, es mejor **no** definir predeterminado y dejar que la regla obligatoria envíe a Cuarentena los eventos sin hora, para que los trates por separado.
- Si prefieres un predeterminado, elige un valor que tenga sentido para tu operación y **describe el motivo** en el mensaje al guardar la versión, para que el equipo entienda la decisión después.

---

## Receta 11: Eliminar destinatarios duplicados de una lista {#receita-11-remover-destinatários-duplicados-de-uma-lista}

**Usa esta receta cuando** una lista llega con ítems repetidos — por ejemplo, destinatarios de correo duplicados por reglas de reenvío — y quieres solo los valores únicos.

### Evento que llega {#evento-que-chega-8}
```jsonc
{
  "id": "det_005",
  "envelopeRecipients": ["user@domain.com", "user@domain.com", "admin@domain.com"]
}
```

### Opción A — para la lista de indicadores {#opção-a--para-a-lista-de-indicadores}
Usa una regla del tipo **constructor de lista** (como en la Receta 5), con el ítem de destinatarios marcado para **expandir** y la opción de **eliminar duplicados** por valor activada.

### Opción B — para una lista simple {#opção-b--para-uma-lista-simples}
Si solo quieres una lista plana de direcciones, usa una regla directa:
- **target:** `normalized.email_recipients`
- **source:** `envelopeRecipients`
- Aplica la conversión de **eliminar duplicados**.

### Resultado normalizado (opción B) {#resultado-normalizado-opção-b}
```jsonc
{ "normalized": { "email_recipients": ["user@domain.com", "admin@domain.com"] } }
```

### Por qué funciona {#por-que-funciona-10}
En ambos casos, los ítems repetidos se descartan y se conserva la primera ocurrencia. Elige la opción A si necesitas indicadores (para alimentar las búsquedas por indicador en los destinos) y la opción B si basta con una lista simple de valores.

### Variaciones {#variações-10}
- Puedes eliminar duplicados por valor (predeterminado) o por más de un campo al mismo tiempo, para un criterio más fino.

---

## Receta 12: Marcar un campo que siempre queda en blanco a propósito {#receita-12-marcar-um-campo-que-sempre-fica-em-branco-de-propósito}

**Usa esta receta cuando** un proveedor no envía un campo que OCSF recomienda (por ejemplo, IP de origen), pero quieres mantener la regla en el mapeo — y evitar que el dry-run la señale como posible error cada vez.

### Evento que llega {#evento-que-chega-9}
```jsonc
{ "id": "alert_001", "description": "Policy violation", "severity": "medium" }
```

### Regla que creas {#regra-que-você-cria-10}
- **target:** `normalized.src_endpoint.ip`
- **source:** `sourceIp`
- **valor predeterminado:** vacío (`null`)
- Marca la opción que indica **"este campo queda siempre en el predeterminado a propósito"**.

### Resultado normalizado {#resultado-normalizado-7}
```jsonc
{ "normalized": { "src_endpoint": { "ip": null } } }
```

### Por qué funciona {#por-que-funciona-11}
Siempre que el dry-run percibe que una regla cae en el valor predeterminado en el 100% de los eventos de muestra, muestra una advertencia en la barra de estado, sugiriendo un posible error de mapeo. Al marcar esa regla como intencional, silencias esa advertencia específica. La marca no cambia lo que hace la regla — es solo una señal para los diagnósticos.

### Variaciones {#variações-11}
- **¿Por qué no borrar la regla?** Consérvala si crees que el proveedor puede empezar a enviar el campo en el futuro. La marca documenta la intención sin contaminar el dry-run.
- **Úsala con moderación.** Si muchas reglas necesitan esta marca, el mapeo probablemente está incompleto — resérvala para brechas conocidas.
- Aprovecha el mensaje al guardar la versión para registrar por qué ese campo queda siempre en blanco.

---

## Tabla de resumen {#tabela-de-resumo}

| Receta | Escenario | Recurso clave |
|---|---|---|
| 1 | Severidad numérica del proveedor | conversión a entero |
| 2 | Severidad en texto a número | mapa de valores |
| 3 | Título con varias fuentes posibles | fuentes alternativas |
| 4 | Abrir JSON escondido en texto | paso de preparación (abrir JSON) |
| 5 | Armar lista de indicadores | constructor de lista + expandir |
| 6 | Completar campo solo cuando haya dato | condición "existe" |
| 7 | Ignorar valores de relleno | condición de negación |
| 8 | Tácticas MITRE a OCSF | conversión MITRE a OCSF |
| 9 | Score de 0–1 a 0–100 | conversión score a porcentaje |
| 10 | Hora obligatoria con alternativas | obligatorio + fuentes alternativas |
| 11 | Eliminar duplicados de lista | eliminar duplicados |
| 12 | Campo siempre en blanco a propósito | marca de campo intencional |
