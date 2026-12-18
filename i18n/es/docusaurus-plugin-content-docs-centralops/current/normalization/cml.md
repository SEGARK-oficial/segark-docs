---
sidebar_position: 2
title: CML — El lenguaje de mapeo
description: Qué es CML, cuándo crear o editar un mapeo, cómo transforma eventos brutos en OCSF y cómo CentralOps versiona, prueba y revierte cada cambio
---

# CML — CentralOps Mapping Language

**CML es el lenguaje de CentralOps para transformar los eventos brutos de cada proveedor de seguridad al formato estandarizado OCSF.** Cada integración tiene un mapeo (mapping) escrito en CML que dice, campo por campo, cómo el evento original del proveedor se convierte en un evento normalizado que el resto de la plataforma entiende.

Trabajas con mapeos en la pantalla **Normaliza → Mapeos**. Para la referencia detallada de cada campo del lenguaje, mira la [Especificación DSL](./dsl-spec.md).

## Cuándo usarlo {#quando-usar}

Creas o editas un mapeo cuando necesitas decidir cómo los eventos brutos de una fuente se convierten en eventos OCSF. Escenarios reales:

- **Nueva integración conectada.** Acabas de conectar una integración Sophos en **Integraciones** y necesitas definir cómo las alertas brutas se convierten en eventos OCSF (severidad, host, usuario, observables) antes de que fluyan a los destinos.
- **El proveedor cambió el schema.** El fabricante actualizó el producto y empezaron a aparecer campos nuevos en **Normaliza → Drift**. Necesitas decidir qué mapear, qué ignorar y actualizar el mapeo.
- **Eventos cayendo en la cuarentena.** La pantalla **Visión general → Salud del pipeline** o **Normaliza → Cuarentena** muestra eventos que fallaron en la normalización (por ejemplo, un campo obligatorio llegó vacío). Ajustas el mapeo para corregir la regla y reprocesas.

## Qué es CML {#o-que-é-cml}

Un mapeo CML es una lista de **reglas**, y cada regla describe una transformación simple:

| Tú defines | Significa |
|---|---|
| De dónde viene el valor | Qué campo del evento bruto del proveedor (o un valor fijo, o una lista de campos a probar en orden) |
| Adónde va | Qué campo del evento normalizado OCSF recibe ese valor |
| Cómo se transforma | Tablas de traducción de valores y conversiones de tipo (texto → fecha, texto → número, etc.) |
| Cuándo se ejecuta la regla | Condiciones para que la regla solo se ejecute en ciertos eventos |
| Qué hacer si falta | Un valor predeterminado, o marcar el campo como obligatorio (si llega vacío, el evento va a la cuarentena) |

CML es **declarativo**: describes el resultado deseado, no escribes un programa con bucles y condicionales. Esto es intencional. A cambio de menos libertad, ganas:

- **Previsibilidad** — el mismo mapeo siempre produce el mismo resultado.
- **Auditoría** — puedes comparar dos versiones y ver exactamente qué cambió de comportamiento.
- **Capacidad de prueba** — puedes probar el mapeo contra eventos reales antes de publicar.

## Cómo se transforma un evento {#como-um-evento-é-transformado}

Cada evento bruto pasa por una secuencia fija, sin ramificaciones:

1. **Preparación** — extracciones reutilizables se ejecutan una vez (por ejemplo, abrir un JSON que vino embebido como texto dentro del evento).
2. **Reglas, una a una, en orden.** Para cada regla:
   - Si la condición de la regla no se cumple, la regla se omite y el campo no se escribe.
   - El valor se toma del origen (campo del proveedor, valor fijo, o el primer origen que exista en la lista de alternativas).
   - Si llega vacío, se aplica el valor predeterminado.
   - Se aplican las conversiones y tablas de traducción, siempre en el mismo orden.
   - Si la regla es obligatoria y aun así el valor quedó vacío, el evento va a la **cuarentena** (nunca se descarta en silencio).
   - El valor final se escribe en el campo de destino OCSF.
3. **Evento normalizado listo.** El resultado tiene tres partes: el evento OCSF normalizado, los metadatos internos del evento (origen, versión del mapeo, hora de recolección) y el payload del proveedor.
4. **Reducción del bruto.** Solo después de que todas las reglas se ejecutaron sobre el payload COMPLETO —la fidelidad de la normalización se preserva—, el mapeo puede podar la copia que sigue hacia la entrega.

Después de eso, el evento normalizado sigue al motor de enrutamiento, que decide qué destinos reciben el evento. Mira [Enrutamiento](../outputs/routing.md). Antes de la entrega, cada destino puede aplicar redacción de PII — mira [Redacción de PII](../outputs/pii-redaction.md).

Puntos importantes:

- **Orden garantizado.** Las transformaciones de cada regla se ejecutan siempre en el mismo orden. El resultado es determinístico.
- **La falla se convierte en cuarentena, nunca en pérdida.** Un campo obligatorio vacío envía el evento a la cuarentena, donde puedes inspeccionarlo y reprocesarlo.
- **Los campos nuevos se convierten en drift.** Cualquier campo presente en el evento bruto que ninguna regla consuma se detecta automáticamente y aparece en la pantalla de Drift para que decidas qué hacer.
- **Evento bruto que se puede podar.** El payload del proveedor acompaña al evento normalizado, pero no siempre completo: el mapeo puede eliminar o acortar partes de él (bloque `raw_reduction`) y una regla de enrutamiento puede descartarlo por completo (**Descartar el evento bruto**). Los mapeos predeterminados ya eliminan campos nulos; el de Sophos Detection elimina además los subárboles de `rawData` que ya se extrajeron al evento normalizado.

:::warning[El bruto entregado puede no ser el bruto recibido]
Si dependes del payload original para peritaje, revisa el bloque `raw_reduction` del mapeo y la opción **Descartar el evento bruto** de la ruta que alimenta ese destino. El evento normalizado (OCSF) nunca se ve afectado por estas podas.
:::

## Cómo es un mapeo (ejemplo) {#como-é-um-mapeamento-exemplo}

Abajo, un mapeo mínimo. No necesitas memorizar la sintaxis: el editor de mapeo en la pantalla **Normaliza → Mapeos** ayuda a armar y validar cada regla. El ejemplo sirve para que reconozcas la estructura:

```jsonc
{
  "preprocess": [],
  "rules": [
    // metadados OCSF fixos
    { "target": "normalized.class_uid",   "const": 2004 },
    { "target": "normalized.class_name",  "const": "Detection Finding" },

    // campo simples com conversão de tipo (data ISO → epoch)
    {
      "target": "normalized.time",
      "source": "eventTime",
      "type_cast": "iso_to_epoch",
      "required": true
    },

    // severidade traduzida por uma tabela de valores
    {
      "target": "normalized.severity_id",
      "source": "severity",
      "value_map": { "critical": 5, "high": 4, "medium": 3, "low": 2 },
      "default": 0
    },

    // título, tentando campos alternativos em ordem
    {
      "target": "normalized.finding_info.title",
      "source": "ruleTitle",
      "fallback_source": ["attackType", "description"],
      "default": "Unknown Detection"
    },

    // regra que só roda quando o campo existe no evento
    {
      "target": "normalized.actor.user.email_addr",
      "source": "mailFrom",
      "when": { "exists": "mailFrom" }
    }
  ]
}
```

Para la referencia completa de cada campo, condición, conversión y manejo de errores, mira:

- **[Especificación DSL](./dsl-spec.md)** — referencia formal de cada campo
- **[Cookbook](./cookbook.md)** — recetas para problemas comunes
- **[Referencia de operadores](./operators-reference.md)** — todas las conversiones, condiciones y operaciones de preparación
- **[Casos de uso](./use-cases.md)** — paso a paso por proveedor (Sophos, Defender, Wazuh)

## Gobernanza: probar, versionar y revertir {#governança-testar-versionar-e-reverter}

En CentralOps, todo el ciclo de vida de un mapeo ocurre dentro del producto, en la pantalla **Normaliza → Mapeos**. No necesitas herramientas externas para versionar o aprobar cambios.

### Prueba antes de publicar (dry-run) {#teste-antes-de-publicar-dry-run}

Antes de publicar una versión nueva, pruebas el mapeo contra eventos reales ya recolectados, sin afectar la producción:

1. Abre el mapeo en **Normaliza → Mapeos**.
2. Edita las reglas en el editor de mapeo.
3. Ejecuta la prueba del mapeo (dry-run) contra la muestra de eventos recolectados en los últimos días.
4. CentralOps muestra un resumen: porcentaje de reglas que se aplicaron, porcentaje de eventos que irían a la cuarentena, campos que quedaron siempre vacíos y campos nuevos (drift) que introduciría el cambio.
5. Si el resultado es bueno, publica la nueva versión. CentralOps solo permite publicar después de que hiciste la prueba.

Resultado: todo mapeo en producción pasó por una prueba contra eventos reales antes de entrar en producción.

### Historial de versiones {#histórico-de-versões}

Cada cambio publicado crea una nueva versión del mapeo, y las versiones anteriores **nunca se borran**. En la pantalla del mapeo ves el historial completo, con:

- Quién hizo el cambio y cuándo.
- El mensaje de descripción del cambio.
- La diferencia respecto de la versión anterior (reglas agregadas, eliminadas o modificadas).
- El resumen de la prueba que validó esa versión.

Este historial sirve como pista de auditoría para cumplimiento.

### Revertir a una versión anterior {#reverter-para-uma-versão-anterior}

Si una versión nueva causó un problema, reviertes a una versión anterior desde el historial del mapeo. El cambio es inmediato y ningún evento en curso se pierde: los próximos eventos pasan a usar la versión elegida en pocos segundos.

### Campos nuevos del proveedor (drift) {#campos-novos-do-vendor-drift}

En cada recolección, CentralOps compara los campos que consumen tus reglas con los campos realmente presentes en el evento bruto. Los campos que aparecieron pero nadie mapeó se listan en **Normaliza → Drift**, donde puedes:

- Filtrar por proveedor y tipo de evento.
- Marcar campos como **ignorar** (dejan de alertar).
- Marcar campos como **mapear** (entran en tu lista de pendientes para actualizar el mapeo).
- Ignorar varios a la vez cuando el proveedor agrega telemetría interna irrelevante.

En muchas plataformas la evolución del schema del proveedor pasa desapercibida. En CentralOps se muestra activamente para que decidas qué hacer.

## Casos de uso paso a paso {#casos-de-uso-passo-a-passo}

Para ver mapeos reales construidos para proveedores específicos (Sophos, Microsoft Defender, Wazuh), mira [Casos de uso](./use-cases.md).

## En el roadmap (aún no disponible) {#no-roadmap-ainda-não-disponível}

Los ítems de abajo están planificados y **aún no están disponibles** en la plataforma. No cuentes con ellos hoy:

- **Sugerencia de mapeo asistida por IA** — generación automática de reglas a partir de una muestra de evento bruto y del schema OCSF objetivo.
- **Verificación de calidad en la prueba** — avisos automáticos durante el dry-run (por ejemplo, campos OCSF obligatorios faltantes, tablas de traducción demasiado grandes).

## Próximos pasos {#próximos-passos}

- **[Especificación DSL](./dsl-spec.md)** — referencia formal y detallada de cada campo
- **[Cookbook](./cookbook.md)** — recetas de problemas reales
- **[Casos de uso](./use-cases.md)** — Sophos, Defender, Wazuh paso a paso
- **[Operadores](./operators-reference.md)** — todas las conversiones y condiciones
- **[Troubleshooting](./troubleshooting.md)** — cómo diagnosticar mapeos en producción
- **[Enrutamiento](../outputs/routing.md)** — cómo se envía el evento normalizado a los destinos
- **[Destinos](../outputs/destinations.md)** — catálogo de destinos de salida
