---
sidebar_position: 12
title: Vicarius vRx (vulnerabilidades y parches)
description: Trae de Vicarius vRx las CVE detectadas y mitigadas, el resultado de cada parche y el inventario de activos, ya en OCSF, usando solo una clave de API.
---

# Vicarius vRx (vulnerabilidades y parches)

Conecta **Vicarius vRx** a CentralOps para que el SOC vea, en el mismo lugar que las alertas, **qué vulnerabilidades existen en cada máquina**, **cuáles se corrigieron** y **qué parches fallaron**. La configuración toma pocos minutos: creas una clave de API en vRx y la pegas en CentralOps.

La integración es **de solo lectura**: CentralOps lee datos de vRx y nunca dispara tareas, parches ni scripts.

## Cuándo usar {#quando-usar}

- **Priorizar lo que importa.** Una CVE crítica en el mismo servidor donde el EDR acusó actividad sospechosa es más urgente que la misma CVE en un equipo apagado.
- **Demostrar que la corrección ocurrió.** La CVE "mitigada" llega como un hallazgo cerrado, con fecha. Sirve para auditoría y para el informe del mes.
- **Ver parches que fallan.** Un parche que falla en varios activos deja esas máquinas expuestas. El evento llega con el mensaje de error de vRx.
- **Tener el inventario a mano.** Nombre, sistema operativo, tipo y score de riesgo de cada activo, actualizados dos veces al día.

## Qué se recolecta {#o-que-é-coletado}

La integración tiene tres flujos, recolectados automáticamente:

| Flujo | Qué trae | Cómo llega a CentralOps (OCSF 1.8) | Frecuencia |
|---|---|---|---|
| **Eventos** (`events`) | CVE detectada y CVE mitigada, con el código de la CVE, la nota CVSS, la sensibilidad, el producto afectado y el activo | **Vulnerability Finding**: detectada = hallazgo nuevo; mitigada = hallazgo cerrado | cada 5 minutos |
| | Abuso de memoria de proceso (monitoreado o bloqueado) | **Detection Finding** | cada 5 minutos |
| | Activo nuevo, activo eliminado, app nueva, sistema nuevo | **Base Event** (informativo) | cada 5 minutos |
| **Actividad** (`activity`) | Resultado de cada tarea en cada activo: parche o script con **éxito**, **falla** o **aviso** (por ejemplo, esperando reinicio), con el mensaje de vRx | **Scheduled Job Activity** | cada 10 minutos |
| **Inventario** (`assets`) | Una instantánea de todos los activos: nombre, sistema operativo, tipo (servidor o estación), estado y score de riesgo | **Device Inventory Info** | una instantánea cada 12 horas |

La severidad de cada evento sigue lo que informa vRx:

| En vRx | Severidad en CentralOps |
|---|---|
| CVE con sensibilidad Critical / High / Medium / Low | Critical / High / Medium / Low |
| Abuso de memoria de proceso | High |
| Parche o tarea con falla | Medium |
| Tarea con aviso (Notice) | Low |
| Tarea con éxito, inventario y activo/app nuevo | Informational |

## Antes de empezar {#antes-de-começar}

Vas a necesitar:

- **Un usuario con perfil Owner en vRx.** Solo el Owner puede crear claves de API.
- **La dirección de tu dashboard de vRx**, con el formato `https://<nombre>.vicarius.cloud`. Es la dirección que aparece en el navegador cuando entras a vRx. Ejemplo: `https://acme.vicarius.cloud`.
- **Acceso de administrador en CentralOps**, para crear la integración.
- **Salida HTTPS (puerto 443)** de los servidores de CentralOps hacia `*.vicarius.cloud`.

## Paso 1: Crear la clave de API en vRx {#passo-1-criar-a-chave-de-api-no-vrx}

1. Entra a vRx con el usuario **Owner**.
2. Abre **Settings** (Configuración) y selecciona **Integrations**.
3. En la lista de integraciones disponibles, elige **API** y haz clic en **Create Integration**.
4. Ponle un nombre que deje claro para qué sirve la clave, por ejemplo `segark-pipeline`.
5. Copia la clave que se muestra y guárdala en un lugar seguro (un gestor de contraseñas, por ejemplo). Vas a pegar esa clave en el Paso 2.

:::tip[Sobre la clave]
La clave **no expira**: vale hasta que alguien la revoque en **Settings → Installed Integrations → API**. vRx acepta hasta 100 claves activas por organización. Usa una clave exclusiva para CentralOps: así, si necesitas revocarla, no tumbas otros scripts.
:::

## Paso 2: Crear la integración en CentralOps {#passo-2-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones** y haz clic en **Crear integración**.
2. Elige **Vicarius vRx** (categoría *Vulnerabilidades / Parches*).
3. Completa los campos:

   | Campo | Qué indicar |
   |---|---|
   | URL del dashboard | La dirección de tu vRx, por ejemplo `https://acme.vicarius.cloud`. También puedes escribir **solo el nombre** (`acme`) y CentralOps lo completa. Si pegas la dirección con alguna ruta al final, se ignora. |
   | Clave de API | La clave copiada en el Paso 1. Se guarda cifrada y nunca se vuelve a mostrar. |
   | Verificar SSL | Déjalo **activado**. |

## Paso 3: Probar la conexión {#passo-3-testar-a-conexão}

Haz clic en **Probar conexión**. CentralOps hace una consulta pequeña en cada flujo (inventario, eventos y actividad) y muestra el resultado en una sola línea. Ejemplo de una prueba exitosa:

```
Conexão OK — autenticação pelo header vicarius-token; ativos: ok;
eventos: ok, mais recente em 2026-12-01T08:00:00Z; atividade: ok, vazio
```

Cómo leerlo:

- **autenticação pelo header…** muestra cómo vRx aceptó la clave. Los dos formatos (`vicarius-token` y `Authorization: Bearer`) funcionan; CentralOps descubre solo cuál usa tu vRx.
- **eventos: ok, mais recente em…** trae la fecha del evento más nuevo que existe en vRx. Sirve para confirmar que estás en el dashboard correcto.
- **vazio** quiere decir que el acceso funcionó, pero aún no hay registros de ese tipo. Eso es normal, por ejemplo, en una organización que todavía no ejecutó ninguna tarea de parches.

Si aparece **Nem todo fluxo está acessível**, el mensaje dice qué flujo falló. Consulta [Solución de problemas](#solução-de-problemas).

## Paso 4: Guardar {#passo-4-salvar}

Haz clic en **Guardar**. Listo: los tres flujos (**events**, **activity** y **assets**) empiezan a recolectarse solos en el siguiente ciclo, en hasta 5 minutos.

En la **primera recolección**, CentralOps trae los eventos y la actividad de las **últimas 24 horas**, y ya toma la primera instantánea del inventario. De ahí en adelante, trae solo lo nuevo.

## Paso 5: Verificar que los datos llegaron {#passo-5-conferir-se-os-dados-chegaram}

- **Recolecta -> Integraciones**: el indicador de la integración se pone verde después del primer ciclo.
- **Visión general -> Salud del pipeline**: muestra el volumen y el retraso de cada flujo.
- [Captura en vivo](../operations/live-capture.md): graba una muestra y muestra cada evento de vRx tal como llegó y en qué se convirtió.
- **Normaliza → Drift**: si vRx envía algún campo que CentralOps aún no mapea, aparece aquí.

## Cómo funciona (para quien quiere saber más) {#como-funciona-para-quem-quer-saber-mais}

- **Nada se pierde ni se repite.** CentralOps lee los eventos en orden, a partir del último que ya leyó, y guarda esa posición. Si la recolección se detiene por un tiempo, continúa desde donde quedó.
- **Retraso intencional de unos 5 minutos.** Los eventos de los últimos 5 minutos quedan para el ciclo siguiente. Así, un evento que vRx aún está grabando no se salta.
- **Volumen alto.** Cada ciclo lee hasta 10.000 registros por flujo. Si hay más, el resto llega en el ciclo siguiente, y la **Salud del pipeline** muestra el flujo en *backlog* hasta que se vacíe.
- **Historial.** Para traer un período anterior a las últimas 24 horas, usa el [backfill](../pipelines/backfill.md). En el inventario, el backfill toma una instantánea completa al momento.
- **Inventario.** El inventario completo se relee cada 12 horas. Cada activo llega una vez por instantánea, y así el destino siempre tiene la foto más reciente.

## Límites de vRx {#limites-do-vrx}

| Límite | Valor |
|---|---|
| Consultas a la API | 60 por minuto **por organización**, sumando todo lo que usa la API de vRx (otras integraciones y scripts). CentralOps usa como máximo 50 por minuto, divididas entre los tres flujos. |
| Cuando se excede el límite | vRx pide esperar algunos segundos. CentralOps espera y continúa; si la espera es larga, retoma en el ciclo siguiente sin perder nada. |
| IP de los activos | La consulta de inventario de vRx **no trae la IP** de los activos (limitación de la propia API de Vicarius). Los activos llegan con nombre, sistema y score. |

## Solución de problemas {#solução-de-problemas}

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| `chave de API recusada (HTTP 401)` | La clave está equivocada, fue revocada o se copió a medias. | Crea una clave nueva (Paso 1) y pégala de nuevo, completa. |
| `acesso negado (HTTP 403)` | La clave existe, pero vRx no liberó la consulta. | Verifica que la clave haya sido creada por un usuario **Owner** y que sea de la misma organización del dashboard indicado. |
| `rota da API não encontrada` | El nombre del dashboard está equivocado. | Copia la dirección exacta de la barra del navegador cuando estés conectado a vRx. |
| `use https://` | La dirección se indicó con `http://`. | Usa `https://`. La clave no puede viajar sin cifrado. |
| `chave de API em formato inesperado` | El campo tiene espacios o solo parte de la clave. | Pega la clave completa, sin espacios. |
| `Limite de consultas do vRx atingido` | Otras integraciones o scripts están usando la cuota de 60 consultas por minuto. | Prueba de nuevo en un minuto. Si ocurre siempre, reduce el uso de la API en otros scripts. |
| `o vRx respondeu FAILED` | vRx recibió la consulta, pero devolvió un error. | Prueba de nuevo. Si persiste, abre un ticket en el soporte de SEGARK con el mensaje completo. |
| `Falha de TLS ao falar com o vRx` | El certificado de la dirección no fue aceptado. | Verifica que la dirección sea la del dashboard (`*.vicarius.cloud`). Desactiva **Verificar SSL** solo si tu vRx usa un certificado propio. |
| `redirecionamento recusado` | La dirección indicada redirige a otro lugar. | Indica la dirección final del dashboard, la misma que aparece en el navegador. |

## Seguridad {#segurança}

- La clave se **guarda cifrada**, como las demás credenciales de CentralOps, y **nunca aparece** en pantalla, log ni resultado de la prueba de conexión.
- La clave va solo en el encabezado de la solicitud, nunca en la dirección.
- CentralOps habla solo con la dirección de tu dashboard, por HTTPS, y no sigue redirecciones.
- La integración **solo lee**: ninguna tarea, parche o configuración se modifica en vRx.

## Limitaciones conocidas {#limitações-conhecidas}

- **Tipos de evento.** Vicarius documenta públicamente solo el tipo *CVE detectada*. CentralOps reconoce los demás (mitigada, abuso de memoria, activo/app nuevo) por el contenido del evento. Si algún evento llega como Base Event cuando esperabas un hallazgo, habla con el soporte de SEGARK.
- **Sin IP en el inventario**, como se explica en [Límites de vRx](#limites-do-vrx).
- **Una organización de vRx por integración.** Para varios dashboards, crea una integración para cada uno.

## Referencias {#referências}

- Documentación oficial de la API de vRx: [customer-portal.vicarius.io/api-integration](https://customer-portal.vicarius.io/api-integration)
- [Visión general de integraciones](./overview.md)
