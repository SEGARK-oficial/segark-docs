---
sidebar_position: 16
title: Observabilidad de los destinos
description: Dónde seguir la salud, la tasa de envío (EPS), la latencia, los rechazos y la cola de reenvío de cada destino en la interfaz de CentralOps.
---

# Observabilidad de los destinos

CentralOps muestra, en tiempo real, cómo está recibiendo cada destino tus eventos: cuántos eventos por segundo salen, cuánto tardan en llegar, cuántos fueron rechazados y cuántos esperan reenvío. Todo esto aparece directamente en la interfaz, sin necesidad de una herramienta externa.

## Cuándo usarla {#quando-usar}

- **Un destino dejó de recibir eventos.** Notas que el SIEM externo está "vacío" y quieres confirmar si el problema está en CentralOps (el envío cayó) o en el destino. Abre la salud del destino y mira la tasa de envío y el último envío exitoso.
- **Latencia en aumento / cola creciendo.** Durante un pico de alertas, quieres saber si los eventos se están retrasando o apilando en la cola de reenvío antes de que alguien se queje.
- **Validar un cambio de enrutamiento.** Después de modificar una regla de enrutamiento, verificas cuántos eventos están llegando realmente a cada destino y si aumentaron los rechazos.

## Dónde mirar en la interfaz {#onde-olhar-na-interface}

| Qué quieres ver | Dónde encontrarlo |
|---|---|
| Vista consolidada de todos los destinos y del embudo de eventos | menú **Visión general -> Dashboard** |
| Salud detallada de un destino específico (EPS, latencia, rechazos, cola) | menú **Enruta -> Destinos** (solo admin) |
| Cómo se distribuyen los eventos entre destinos | menú **Enruta -> Flujo de datos** (solo admin) |
| Salud del procesamiento que normaliza los eventos antes del envío | menú **Visión general -> Salud del pipeline** |

:::note
Las pantallas **Destinos**, **Rutas** y **Flujo de datos** solo aparecen para usuarios administradores. Los operadores de SOC siguen la salud general por el **Dashboard** y por la **Salud del pipeline**.
:::

---

## Qué significa cada número {#o-que-cada-número-significa}

Al abrir la salud de un destino, verás un conjunto de indicadores. Usa esta tabla como referencia rápida:

| Indicador | Qué mide | Cuándo preocuparse |
|---|---|---|
| **EPS (eventos por segundo)** | Ritmo actual de envío al destino (ventanas de 1, 5 y 60 min) | Cayó a cero sin motivo, o se desplomó respecto de lo normal |
| **Enviados en la última hora** | Total de eventos aceptados por el destino | Muy por debajo de lo esperado para el volumen de la operación |
| **Rechazados** | Eventos rechazados por el destino (autenticación, tamaño o formato) | Subiendo de forma continua |
| **Latencia promedio** | Tiempo entre que el evento sale de CentralOps y es aceptado por el destino | Por encima de lo normal durante períodos largos |
| **Cola de reenvío** | Eventos que fallaron y esperan un nuevo intento | Creciendo sin parar (indica un destino con problemas) |
| **Estado del destino** | Si el destino está saludable o bajo protección contra destino inestable | Señalado como inestable / bloqueado |
| **Último envío exitoso** | Cuándo recibió el destino el último evento con éxito | Hace mucho tiempo mientras llegan eventos |

### Términos que aparecen en la pantalla {#termos-que-aparecem-na-tela}

- **EPS** — eventos por segundo. Es la medida principal de "cuánto está fluyendo ahora".
- **Cola de reenvío** — cuando un destino rechaza o no está disponible, los eventos no se descartan: van a una cola y CentralOps intenta enviarlos de nuevo automáticamente.
- **Protección contra destino inestable** — si un destino empieza a fallar mucho, CentralOps deja de bombardearlo por un tiempo y lo intenta de nuevo más tarde, para no perder eventos ni sobrecargar el destino. Cuando esto ocurre, el destino aparece marcado con esa condición.
- **Rechazados** — distinto de "cola de reenvío". Rechazado es cuando el destino respondió rechazando el evento (por ejemplo, credencial inválida o evento demasiado grande). Estos casos normalmente exigen un ajuste de configuración del destino.

---

## Seguir los eventos recientes de un destino {#acompanhando-os-eventos-recentes-de-um-destino}

En la pantalla de un destino, además de los números agregados, puedes inspeccionar los **últimos eventos despachados** para verificar el contenido que está saliendo. Los datos sensibles (tokens, contraseñas) aparecen enmascarados: nunca ves una credencial en texto plano.

Úsalo para confirmar, por ejemplo, que los eventos correctos están yendo al destino correcto después de un cambio de enrutamiento.

---

## Cuándo actuar {#quando-agir}

| Síntoma en la pantalla | Causa probable | Próximo paso en la interfaz |
|---|---|---|
| EPS en cero, pero llegan eventos | Destino no disponible o credencial vencida | Abre **Enruta -> Destinos**, verifica el estado y el último error del destino |
| Rechazos en aumento | Formato/tamaño/credencial del destino | Revisa la configuración del destino en **Enruta -> Destinos** |
| Cola de reenvío creciendo | Destino inestable o fuera de línea | Espera la recuperación automática; si persiste, contacta al responsable del destino. Puedes reprocesar la cola de reenvío en la pantalla de **Destinos** cuando el destino vuelva |
| Latencia alta de forma continua | Destino lento o red congestionada | Confirma con el equipo responsable del destino |
| Los eventos no se normalizan (no llegan a salir) | Problema antes del envío | Verifica **Visión general -> Salud del pipeline** y **Normaliza -> Cuarentena** |

:::tip
Antes de concluir que CentralOps dejó de enviar, revisa el **Último envío exitoso** y la **cola de reenvío**. Cola creciendo + EPS cayendo casi siempre significa un problema en el **destino**, no en CentralOps.
:::

---

## Monitoreo avanzado de infraestructura {#monitoramento-avançado-de-infraestrutura}

Además de los paneles de producto que ves en la interfaz, CentralOps puede exportar métricas y registros técnicos a herramientas de monitoreo de infraestructura usadas por el equipo de TI/SRE (por ejemplo, paneles corporativos de observabilidad). Esto sirve para que el equipo de operaciones siga la plataforma a nivel de servidor, no para el uso diario del operador de SOC.

Esa exportación la define el equipo de infraestructura en el momento del despliegue. Si necesitas habilitarla o dirigirla a una herramienta específica, habla con el administrador de la plataforma. Para el trabajo del día a día, todo lo que necesitas ya está en las pantallas de **Dashboard**, **Destinos** y **Salud del pipeline**.

---

## Próximos pasos {#próximos-passos}

- **Verificar adónde están yendo los eventos:** menú **Enruta -> Flujo de datos** (solo admin).
- **Eventos que no se normalizaron:** mira [Cuarentena](../operations/quarantine.md).
- **Salud general de la plataforma:** menú **Visión general -> Dashboard**.
