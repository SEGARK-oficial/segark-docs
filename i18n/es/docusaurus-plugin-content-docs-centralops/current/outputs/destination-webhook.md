---
sidebar_position: 17
title: "Destino: Webhook Genérico"
description: Envía eventos normalizados a cualquier endpoint HTTP, como un SOAR, con Bearer o Basic Auth, lotes en array o NDJSON, firma HMAC e Idempotency-Key.
---

# Destino: Webhook Genérico

El destino **Webhook Genérico** reenvía tus eventos normalizados a cualquier endpoint HTTP. Úsalo para alimentar plataformas de automatización de seguridad (SOAR), sistemas de reacción personalizados o cualquier servicio que exponga un endpoint POST/PUT HTTP, sin necesidad de un plugin dedicado para cada vendor.

Esta pantalla solo aparece para los administradores de la plataforma.

## Cuándo usar {#quando-usar}

- **Integrar con SOAR (orquestación).** Enviar eventos de CentralOps a herramientas como Tines, Rapid7 InsightConnect o Cortex XSOAR, que activan flujos de respuesta automática.
- **Webhook de notificación personalizado.** Alimentar un microservicio propio de notificación, escalamiento o enriquecimiento que no tiene connector nativo en CentralOps.
- **Integración temporal con nuevos proveedores.** Mientras esperas un adapter oficial, usa el webhook genérico para probar integraciones prototipadas.
- **Envío a un proxy o intermediario.** Si el destino real está detrás de un API gateway o firewall, el webhook puede apuntar al intermediario.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

- **URL del endpoint HTTP.** La URL completa, incluyendo `https://` y el puerto si no es 443 (por ejemplo, `https://soar.exemplo.com/api/events`).
- **Método HTTP** (por defecto: POST), POST para la mayoría de los casos; cambia a PUT si el endpoint lo exige.
- **Autenticación** (si es necesaria):
  - **Sin autenticación**: ninguna credencial (token, user:pass).
  - **Bearer token**: para OAuth2 o basada en token (ej.: `Authorization: Bearer <token>`).
  - **Basic Auth**: para user:password (HTTP Basic).
- **La credencial secreta** (token o user:pass), si corresponde.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **Webhook Genérico**.
4. Completa los campos de abajo.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre claro (ej.: "SOAR Tines", "Webhook de notificación"). |
| **URL** | El endpoint completo del webhook (ej.: `https://soar.exemplo.com/api/events`). |
| **Método** | POST (por defecto) o PUT. |
| **Modo de autenticación** | `none` (sin auth), `bearer` (token) o `basic` (user:pass). |
| **Credencial** | Si elegiste bearer o basic, guarda aquí el token o user:pass (cifrado). |
| **Formato del lote** | `array` (por defecto): `[{evento1}, {evento2}]` o `ndjson`: una línea por evento. |
| **Cuerpo enviado** | `envelope` (por defecto): evento completo con metadatos, o `normalized`: solo el OCSF normalizado. |
| **Headers extras** | Cabeceras HTTP adicionales en formato JSON (ej.: `{"X-Api-Key": "valor"}`). |
| **Verificar TLS** | Mantenlo activado para garantizar una conexión segura. |
| **Firma** | `none` (por defecto) o `hmac_sha256`: firma cada cuerpo con la credencial del destino como secreto compartido. Consulta [Firma e idempotencia](#assinatura-e-idempotência). |
| **Idempotency-Key** | Activado por defecto: cada lote lleva una clave determinística para que el receptor no duplique tras un reenvío. |

### Autenticación {#autenticação}

**Sin autenticación:** deja el modo como `none` y omite el campo de credencial.

**Bearer token:** elige `bearer`, copia el token en la credencial y CentralOps lo enviará como `Authorization: Bearer <token>`.

**Basic Auth:** elige `basic`, indica en formato `usuario:contraseña` en la credencial. CentralOps hace la codificación automáticamente.

### Firma e idempotencia {#assinatura-e-idempotência}

Un SOAR necesita dos garantías antes de abrir un caso a partir de un webhook: que el cuerpo vino de quien dice (firma) y que el reenvío de un lote tras un 503 no abra dos casos (idempotencia). El destino cubre ambas con cabeceras por solicitud.

**`X-CentralOps-Signature`** (con **Firma** = `hmac_sha256`): `t=<epoch en segundos>,v1=<hex>`, donde `v1` es `HMAC-SHA256(secreto, "<t>.<cuerpo exacto>")`. El secreto es la **credencial del destino**. El arreglo recomendado para SOAR es **Modo de autenticación = `none`** y la credencial = el secreto compartido que generó el SOAR. Con `bearer` o `basic` el mismo valor sirve para ambas cosas; el receptor ya lo conoce, por lo que no hay un secreto nuevo, pero pasa a ser también la clave de firma.

Verificación en el receptor, en Python:

```python
import hmac, hashlib, time

def verify(secret: str, body: bytes, header: str, tolerance=300) -> bool:
    parts = dict(p.split("=", 1) for p in header.split(","))
    t = int(parts["t"])
    if abs(time.time() - t) > tolerance:
        return False  # replay
    expected = hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, parts["v1"])
```

Tines, Shuffle y XSOAR aceptan esa verificación en una acción de script a la entrada del flujo. El botón **Probar** envía un cuerpo vacío firmado, de modo que la prueba demuestra la verificación del receptor, no solo la ruta.

**`Idempotency-Key`**: SHA-256 de los `_centralops.event_id` del lote, en orden. El reenvío del mismo lote repite la clave; guárdala por algunas horas y descarta la repetición.

### Ciclo de vida de la Detección {#ciclo-de-vida-da-detecção}

Cuando un analista cambia el estado de una Detección (abierta → reconocida → cerrada), CentralOps puede emitir un Detection Finding (2004) de **Update** o **Close** por el enrutamiento normal, con el mismo `finding_info.uid` del hallazgo original. Es lo que permite al SOAR cerrar el caso que abrió. Actívalo con `DETECTION_LIFECYCLE_EVENTS=true`; los eventos salen en el stream `detection_lifecycle`, tipo `centralops.detection.status`, y una ruta por `event_type` los lleva al webhook.

### Guardar el destino {#salvar-o-destino}

Haz clic en **Guardar** para crear el destino. Queda **activo** de inmediato (badge verde).

### Probar la conexión {#testar-a-conexão}

Después de crear el destino, abre la página de detalles y usa el botón **Probar** (ícono de play) en el encabezado. CentralOps verifica:

- si logra alcanzar el endpoint;
- si se acepta la autenticación;
- si el formato es válido.

Si la prueba pasa, la conexión está OK. Si falla, el informe detallado ayuda a identificar el problema.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

- **Envío en lotes.** Los eventos se agrupan por eficiencia.
- **Reintento automático.** Las fallas transitorias (timeouts, 5xx, 429) disparan un reenvío automático.
- **Entrega al menos una vez.** En caso de caída, un evento puede llegar duplicado. Usa el ID único en `_centralops.event_id` para deduplicar.
- **Protección contra destino inestable.** Si el endpoint falla de forma persistente, CentralOps pausa el envío y reanuda automáticamente.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta → Destinos** y selecciona tu webhook.

El badge de salud muestra:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad. |
| Amarillo | Eventos llegando, pero hay elementos en la cola de reenvío. |
| Rojo | Envío en pausa o destino no disponible. |
| Gris | Destino desactivado. |

En la vista del destino puedes seguir:

- **Eventos por segundo**: tasa de entrega en la última hora.
- **Latencia promedio**: tiempo de respuesta del endpoint.
- **Elementos en la cola de reenvío (24h)**: eventos rechazados.

Para ver lo que no se entregó, abre la **cola de reenvío**. Cada elemento muestra el motivo (ej.: "HTTP 401", "error de conexión") y el contenido exacto, útil para depurar.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"No conecta con el endpoint"** | ¿La URL es correcta y completa? ¿El endpoint está en línea? Si hay un firewall, pide al equipo de infraestructura que habilite el acceso. CentralOps intenta reenviar automáticamente los problemas transitorios. |
| **"401 Unauthorized" / "403 Forbidden"** | Confirma el modo de autenticación (none, bearer, basic) y el valor de la credencial. ¿Bearer o basic son correctos? Prueba el endpoint fuera de CentralOps con la misma credencial para confirmar. |
| **"400 Bad Request" / "413 Payload Too Large"** | El endpoint rechazó el formato. Cambia entre `array` y `ndjson` o entre `envelope` y `normalized` e inténtalo de nuevo. Abre la cola de reenvío para ver el payload rechazado. |
| **Eventos rechazados por error de formato** | Consulta la cola de reenvío para ver el contenido exacto y el motivo. Puede ser un campo que el endpoint no espera; cambia el cuerpo a `normalized` (solo OCSF) en lugar de `envelope` (completo). |
| **Muchos eventos en la cola de reenvío** | El destino puede estar lento o sobrecargado. CentralOps se detiene temporalmente y reanuda solo. Si persiste, verifica la latencia promedio y la capacidad del endpoint. |

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta → Destinos**, selecciona el webhook y mira las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
