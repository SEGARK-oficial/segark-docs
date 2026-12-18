---
sidebar_position: 15
title: Redacción de datos personales por ruta (LGPD/GDPR)
description: "Enmascara datos personales por ruta, con el evento completo en otro destino: sustituir, seudonimizar, mostrar parcial o eliminar el campo, para LGPD/GDPR."
---

# Redacción de datos personales por ruta (LGPD/GDPR)

Cada ruta de envío puede **enmascarar datos personales (PII)** antes de entregar el evento a su destino. Así, el **mismo evento** puede llegar **completo** a un destino de retención (data lake) y **enmascarado** a tu SIEM, cumpliendo LGPD/GDPR sin perder la capacidad de investigación.

El punto central: la redacción se configura **por ruta**, no en el evento completo. Una ruta enmascara; otra preserva. El origen es el mismo, solo cambia lo que ve cada destino.

:::info[Quién usa esta pantalla]
La configuración de rutas y de redacción está en pantallas de administrador. Operadores y analistas pueden **auditar** el resultado (ver qué campos fueron enmascarados), pero la edición de las reglas la hace un administrador de la plataforma.
:::

---

## Cuándo usar {#quando-usar}

- **Tiering económico con cumplimiento**: quieres guardar el evento bruto y completo en el data lake (para investigación forense y retención legal), pero el mismo evento debe llegar al SIEM **sin correos, sin IP completa y sin contraseñas**, porque más personas tienen acceso al SIEM.
- **MSSP / múltiples clientes**: cada cliente tiene su propio destino. Antes de entregar los eventos de un cliente a su SIEM, eliminas campos sensibles (contraseñas, documentos) y seudonimizas nombres de usuario.
- **Derecho al olvido (GDPR)**: ciertos eventos no pueden viajar con el dato personal en claro hacia un destino específico — aplicas enmascaramiento en esa ruta y mantienes el resto del flujo intacto.

---

## Cómo funciona {#como-funciona}

La misma entrada genera salidas distintas según la ruta:

| Origen | Ruta "Data Lake" (sin redacción) | Ruta "SIEM" (con redacción) |
| --- | --- | --- |
| Correo del usuario | conservado | enmascarado |
| IP de origen | conservada | parcial (solo los primeros bloques) |
| Contraseña en el cuerpo | conservada | eliminada |
| Nombre del usuario | conservado | seudonimizado |

El evento original nunca se altera: la redacción se aplica a una copia, que sigue al destino de esa ruta. Cuando una ruta no tiene redacción, el destino recibe el evento exactamente como entró.

Cada evento entregado lleva una marca interna que indica **qué campos fueron enmascarados en esa entrega**. Eso es lo que permite la auditoría de cumplimiento descrita más abajo.

---

## Las cuatro formas de enmascarar un campo {#as-quatro-formas-de-mascarar-um-campo}

Para cada campo sensible, eliges **una** de las acciones siguientes.

| Acción | Qué hace | Cuándo usar |
| --- | --- | --- |
| **Sustituir** | Cambia el valor completo por un marcador (ej.: `[REDACTED]` o una secuencia de `*`). Puede usar tamaño fijo para no revelar la longitud original. | Correos, nombres, cualquier valor que el destino no necesita ver. |
| **Seudonimizar** | Reemplaza el valor por un código irreversible, siempre el mismo para el mismo valor. El destino puede **correlacionar** ("fue el mismo usuario") sin ver quién es. | Nombre o identificador de usuario que necesitas rastrear entre eventos, pero sin exponer la identidad. |
| **Mostrar parcial** | Mantiene solo parte del valor: los primeros bloques de una IP, o el inicio/fin de un texto. El medio se enmascara. | IPs (mantener la red, ocultar el host), documentos, nombres parciales. |
| **Eliminar el campo** | Borra la clave por completo — el destino ni siquiera sabe que el campo existía. | Contraseñas, tokens, campos que **nunca** deben salir. |

### Detalles que vale la pena saber {#detalhes-que-valem-saber}

- **Seudonimizar es estable**: el mismo valor siempre se convierte en el mismo código, lo que permite correlación. Evita usarla en campos de baja variación (ej.: un PIN de 4 dígitos), porque un valor con pocas combinaciones puede deducirse por prueba y error. Para esos casos prefiere **Sustituir** o **Eliminar el campo**.
- **Mostrar parcial es fail-safe**: si la configuración revela demasiado o el valor tiene un formato inesperado, la plataforma enmascara el campo completo en lugar de arriesgar una fuga.
- **Eliminar es distinto de poner en cero**: el campo se borra de verdad — no se convierte en un valor vacío que aún delataría que ahí había algo.
- **Las listas se tratan con seguridad**: si el campo señalado es una lista de ítems, la lista completa se enmascara, en lugar de que la plataforma intente adivinar ítem por ítem.

### Qué no se puede enmascarar {#o-que-não-pode-ser-mascarado}

Solo los campos de datos del evento (el contenido bruto y el contenido normalizado) pueden redactarse. Los **metadatos internos del evento** (información que la plataforma usa para enrutamiento, rastreo y auditoría) nunca se tocan — enmascararlos rompería la auditoría. La pantalla de configuración no permite seleccionarlos.

---

## Cómo configurar (administrador) {#como-configurar-administrador}

La redacción es parte de la configuración de una ruta de envío.

1. Abre el menú **Enruta → Rutas**.
2. Crea una nueva ruta (o edita una existente) que apunte al destino que debe recibir los datos enmascarados.
3. Para cada campo sensible, agrega una regla de redacción eligiendo el campo y una de las cuatro acciones anteriores.
4. Guarda. La plataforma valida la configuración: las reglas inválidas (campo inexistente o acción desconocida) se rechazan al guardar, con un mensaje que indica el problema.

:::note[Edición avanzada de reglas]
Dependiendo de la versión de tu entorno, las reglas de redacción pueden editarse en un formulario guiado por campo o en un editor de reglas más técnico dentro de la pantalla de **Rutas**. Si no encuentras la opción de redacción al editar la ruta, habla con el administrador de la plataforma — la función puede no estar habilitada en este entorno.
:::

### Ruta de control (sin redacción) {#rota-de-controle-sem-redação}

Para que un destino reciba el evento **completo**, basta crear la ruta apuntando a ese destino y **no agregar ninguna regla de redacción**. Ese es el camino típico del data lake.

---

## Verificar que la redacción se está aplicando {#verificar-que-a-redação-está-sendo-aplicada}

Después de que los eventos empiecen a fluir:

1. Abre **Visión general → Salud del pipeline**.
2. Selecciona el destino que debería estar recibiendo los datos enmascarados.
3. Consulta la auditoría de entregas de ese destino. Los eventos que pasaron por la redacción traen la marca de qué campos fueron enmascarados.

Si los eventos llegan enmascarados al SIEM y completos al data lake, la configuración es correcta.

---

## Si la redacción no se está aplicando {#se-a-redação-não-estiver-sendo-aplicada}

Si un destino que debería recibir datos enmascarados está recibiendo el evento completo, verifica en este orden:

1. **¿La ruta tiene reglas de redacción?** En **Enruta → Rutas**, confirma que la ruta de ese destino tiene al menos una regla.
2. **¿El evento está cayendo en esta ruta?** Revisa la condición de la ruta — el evento debe cumplir el filtro para ser procesado por ella.
3. **¿El destino realmente está recibiendo los eventos?** En **Visión general → Salud del pipeline**, confirma que el destino está activo y recibiendo entregas.
4. **¿La función está habilitada en el entorno?** La redacción de PII viene **activada de fábrica** — lo que decide si actúa es la propia ruta: sin una regla de enmascaramiento configurada, nada se redacta y la entrega sigue idéntica. Un administrador puede desactivarla globalmente en la configuración de la plataforma, pero eso es poco común. **Importante**: por seguridad, si la redacción está desactivada en el entorno y una ruta exige enmascaramiento, los eventos **no se entregan en claro** — se desvían a la entrega predeterminada interna, sin filtrar datos.

---

## Límites importantes {#limites-importantes}

- **La entrega predeterminada (catch-all) nunca enmascara.** Los eventos que no coinciden con ninguna ruta siguen al destino predeterminado **completos**, por diseño — ese camino es la red de seguridad que garantiza que ningún evento se pierda. Si un conjunto de eventos necesita enmascararse, asegúrate de que tenga una ruta propia con reglas de redacción.
- **Un campo, una regla.** Cada regla apunta a un campo específico. No hay comodines ni expresiones; para enmascarar varios campos, agrega varias reglas.
- **El reprocesamiento mantiene la redacción.** Si un evento se reentrega (por ejemplo, tras una falla temporal del destino), la misma ruta aplica exactamente la misma redacción — sin enmascarar dos veces.

---

## Checklist de cumplimiento {#checklist-de-conformidade}

- [ ] **Identificar PII**: lista qué campos son personales (correo, IP, documento, nombre, contraseña).
- [ ] **Mapear destinos**: define qué destino necesita datos enmascarados (SIEM) y cuál recibe todo (data lake).
- [ ] **Crear rutas**: una ruta por nivel de exposición (interno completo vs. externo enmascarado).
- [ ] **Elegir la acción por campo**: sustituir, seudonimizar, mostrar parcial o eliminar.
- [ ] **Validar la entrega**: confirma en **Salud del pipeline** que los eventos llegan enmascarados al destino correcto.
- [ ] **Auditar**: usa la marca de campos redactados para comprobar la ejecución en auditorías.

---

## Próximos pasos {#próximos-passos}

- **¿Entender el enrutamiento?** Consulta [Salidas y Enrutamiento](./overview.md).
- **¿Configurar destinos?** Consulta [Visión general de destinos](./overview.md#tipos-de-destino-disponíveis).
- **¿Auditar el cumplimiento?** Consulta [LGPD/GDPR](../compliance/lgpd-gdpr.md).
