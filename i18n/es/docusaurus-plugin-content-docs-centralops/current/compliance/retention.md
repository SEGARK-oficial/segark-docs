---
sidebar_position: 1
title: Retención de datos
description: Define por cuántos días cada tipo de dato (cuarentena, campos nuevos, historial, búsquedas) se guarda en CentralOps antes de la limpieza automática diaria.
---

# Retención de datos

La retención de datos define por cuánto tiempo cada tipo de dato se guarda en la plataforma antes de borrarse automáticamente. Configuras plazos distintos para cada tipo de dato (eventos en cuarentena, campos nuevos detectados, historial, resultados de búsqueda) y la plataforma hace la limpieza sola, todos los días.

Quien opera solo por la interfaz no necesita ejecutar ninguna rutina manual: basta definir los plazos y la plataforma se encarga del resto.

## Cuándo usar {#quando-usar}

- **Cumplir la política de descarte de tu organización (LGPD/GDPR)**: tu empresa exige que los datos operacionales se borren tras un plazo definido. Ajustas los días de cada tipo de dato para mantenerte dentro de la política.
- **Reducir el costo de almacenamiento**: los datos antiguos que nadie consulta siguen ocupando espacio. Acortar el plazo de cuarentena o de resultados de búsqueda libera espacio y reduce costos.
- **Limitar la ventana de exposición de datos sensibles**: cuanto menos tiempo permanece almacenado un evento sensible, menor el riesgo en caso de incidente. Reduces el plazo para disminuir esa ventana.

## Política predeterminada {#política-padrão}

Toda organización nueva comienza con estos plazos. Sirven para la mayoría de los casos y pueden ajustarse (excepto los logs de auditoría, que tienen un mínimo obligatorio).

| Tipo de dato | Retención predeterminada | Por qué |
|---|---|---|
| **Cuarentena** | 7 días | Eventos que fallaron en el procesamiento; un historial largo rara vez es útil. |
| **Campos nuevos detectados (drift)** | 90 días | Descubrimiento de nuevos campos; menos urgente, vale la pena mantenerlo por más tiempo. |
| **Historial** | 30 días | Registro de actividades de la plataforma. |
| **Resultados de búsqueda** | 7 días | Caché de búsquedas; puede recalcularse en cualquier momento. |
| **Logs de auditoría** | 365 días (mínimo fijo) | Exigencia de compliance (LGPD/GDPR): al menos 1 año, y no pueden borrarse antes de eso. |
| **Conteo diario por integración** | 120 días (mínimo 90) | Solo números, sin contenido de eventos. El plazo vale para toda la instalación, por variable de entorno, y no por organización. |

## Configurar la retención de una organización {#configurar-a-retenção-de-uma-organização}

Cada organización puede tener sus propios plazos, sobrescribiendo los predeterminados. Esta configuración es de administrador.

:::note[Aún no hay pantalla para esto]
La configuración de retención por organización existe en la plataforma, pero **no se expuso en la interfaz** — no hay un área de retención en **Administración → Organizaciones**. Mientras no llegue, el ajuste se hace por la API, por quien tenga permiso para administrar organizaciones.
:::

### Paso a paso {#passo-a-passo}

Pide al administrador de la plataforma que aplique los plazos con `PATCH /api/organizations/{id}/retention`, enviando solo los campos que cambian:

| Campo | Límites |
|---|---|
| `quarantine_retention_days` | entre 1 y 3650 |
| `drift_retention_days` (campos nuevos) | entre 1 y 3650 |
| `history_retention_days` | entre 1 y 3650 |
| `search_result_retention_days` | entre 1 y 3650 |
| `audit_log_retention_days` | fijo en al menos 365; no se puede reducir |

El cambio exige permiso para administrar organizaciones y queda registrado en el log de auditoría. Consultar los plazos vigentes es el `GET` de la misma ruta.

### Reglas de validación {#regras-de-validação}

- El mínimo es **1 día** y el máximo es **3650 días** (10 años).
- Los **logs de auditoría nunca pueden quedar por debajo de 365 días**, por exigencia de compliance.

Los nuevos plazos rigen desde la próxima limpieza automática (una vez al día). No es necesario hacer nada más.

## Cómo ocurre la limpieza {#como-a-limpeza-acontece}

La plataforma ejecuta una limpieza automática **una vez al día, en segundo plano**. En cada ejecución, borra los datos que ya superaron el plazo configurado para cada tipo. No necesitas iniciar nada manualmente.

La limpieza es rápida y no interrumpe el uso de la plataforma: sigues buscando, investigando y operando normalmente mientras ocurre.

## Retención en los destinos de entrega {#retenção-nos-destinos-de-entrega}

Además de los plazos internos, cada **destino** al que se entregan los datos puede tener su propia política de retención, independiente de la plataforma. Esto permite mantener copias con plazos distintos en lugares distintos.

| Tipo de destino | Quién controla la retención |
|---|---|
| **Almacenamiento de larga duración** (object-store / S3, usado como copia "fría" y completa) | La plataforma aplica la limpieza automática con base en los días configurados para ese destino. |
| **SIEMs y buses** (Sentinel, Kafka, Splunk, Elastic, syslog, etc.) | El propio sistema de destino gestiona la retención de su lado. La plataforma no borra datos allí. |

### Patrón común: copia corta en el SIEM, copia larga en el almacenamiento {#padrão-comum-cópia-curta-no-siem-cópia-longa-no-armazenamento}

Un arreglo típico usa el **Enrutamiento** para enviar el mismo dato a destinos con plazos distintos:

- Los eventos más críticos van a un **SIEM** con retención corta (por ejemplo, 30 días), para análisis inmediato.
- Los demás eventos van a un **almacenamiento de larga duración** con retención larga (por ejemplo, 2 años), como archivo histórico.

Para armar este arreglo, configura las reglas en la pantalla de **Rutas** y el plazo de cada destino en la pantalla de **Destinos**. La eliminación de datos sensibles (redacción de PII) también se configura por ruta — consulta [Enrutamiento](../outputs/routing.md).

> Para definir el plazo de retención de un destino de almacenamiento, abre **Enruta → Destinos**, selecciona el destino y ajusta el plazo de retención. Los destinos sin esta opción (SIEMs, buses) gestionan la retención por su propio lado.

## Comprobar que la política está activa y funcionando {#conferir-que-a-política-está-ativa-e-funcionando}

### Confirmar los plazos configurados {#confirmar-os-prazos-configurados}

Consulta `GET /api/organizations/{id}/retention`. Esos son los plazos que aplica la limpieza diaria. Una organización que nunca tuvo retención configurada responde con los valores predeterminados de la tabla de arriba.

### Ver quién cambió la retención y cuándo {#ver-quem-alterou-a-retenção-e-quando}

Todo cambio de plazo queda registrado. Para auditar:

1. Abre **Visión general → Historial**.
2. Localiza los registros de cambio de la configuración de retención. Cada registro muestra **quién** lo cambió, **qué organización** y los **nuevos valores**.

### Si los datos antiguos aún aparecen {#se-dados-antigos-ainda-aparecem}

Si esperabas que ciertos datos ya hubieran desaparecido y siguen apareciendo:

1. **Revisa el plazo configurado** (`GET /api/organizations/{id}/retention`). Un plazo mayor al esperado (por ejemplo, 365 en lugar de 30 días) hace que los datos permanezcan más tiempo.
2. **Recuerda que la limpieza corre una vez al día.** Los datos que acaban de vencer solo desaparecen en la próxima ejecución diaria.
3. **Para objetos antiguos en un destino de almacenamiento**, confirma en **Enruta → Destinos** que ese destino tiene un plazo de retención definido. Sin plazo definido, la plataforma no borra nada allí.
4. Si aun así los datos persisten más allá del plazo, habla con el administrador de la plataforma.

## Retención y compliance {#retenção-e-compliance}

### LGPD / GDPR {#lgpd--gdpr}

- **Derecho al olvido**: al atender una solicitud de eliminación, los datos se eliminan rápidamente, tanto en la plataforma como en los destinos de almacenamiento que la plataforma controla. Consulta [LGPD/GDPR](./lgpd-gdpr.md).
- **Pista de auditoría**: los logs de auditoría no pueden borrarse antes de 1 año y quedan protegidos contra alteración.
- **Varias copias, varios plazos**: cada destino tiene su propia ventana de retención. En los destinos de almacenamiento, el plazo es el que configuraste; en los SIEMs y buses, la retención es responsabilidad del propio sistema de destino.
- **Residencia de datos**: los destinos pueden marcarse con la región donde los datos pueden permanecer (por ejemplo, "UE" o "EE. UU."). Los eventos no se entregan a destinos con región incompatible. Esta marca la define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarla, habla con el administrador de la plataforma.

### PCI DSS {#pci-dss}

- **Datos de titulares de tarjeta**: en caso de existir (raro en este contexto), la retención mínima es de 1 año.
- **Retención de logs**: 1 año, según el estándar.

## Próximos pasos {#próximos-passos}

- **¿Configurar plazos de una organización?** Consulta [Organizaciones](../administration/organizations.md).
- **¿Atender una solicitud de eliminación (LGPD/GDPR)?** Consulta [LGPD/GDPR](./lgpd-gdpr.md).
- **¿Destinos y enrutamiento?** Consulta [Destinos](../outputs/destinations.md) y [Enrutamiento](../outputs/routing.md).
- **¿Auditar cambios?** Consulta [Historial](../operations/history-audit.md).
