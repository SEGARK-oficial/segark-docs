---
sidebar_position: 10
title: Windows Event Log (WEC)
description: Recolecta inicios de sesión y fallas de autenticación de Windows (4624 y 4625) mediante WEF y WEC, con Fluent Bit enviando a CentralOps por token, normalizados en OCSF.
---

# Windows Event Log (WEC)

Windows Event Log es una **fuente PUSH** que recolecta eventos de seguridad de forma nativa mediante el mecanismo de Windows Event Forwarding (WEF) y Windows Event Collector (WEC). Los eventos se normalizan al formato OCSF Authentication y llegan a CentralOps a través de un endpoint dedicado.

## Cuándo usar {#quando-usar}

- **Monitorear inicios de sesión y fallas de autenticación.** Centraliza los eventos de seguridad de Windows (inicios de sesión exitosos y rechazados, IDs de evento 4624 y 4625) en un único panel.
- **Investigar el acceso a recursos.** Cruza eventos de inicio de sesión con la línea de tiempo de operaciones sospechosas detectadas en otras fuentes (CrowdStrike, Wazuh, Sophos).
- **Cumplir con compliance.** Mantén un registro inmutable de quién accedió a qué máquina y cuándo, para auditoría.

## Quién puede hacer qué {#quem-pode-fazer-o-quê}

- **Administrador de la plataforma:** crea la integración (menú **Recolecta -> Integraciones**) y emite tokens de ingesta.
- **Administrador de infraestructura Windows:** configura WEF/WEC en Active Directory e instala Fluent Bit en el servidor recolector.
- **Operador o superior:** visualiza los eventos (menú **Detecta -> Consultas guardadas**).

## Arquitectura: WEF → WEC → Fluent Bit → CentralOps {#arquitetura-wef--wec--fluent-bit--centralops}

Los endpoints reenvían sus Security logs a un servidor Windows Event Collector (WEC) central mediante Windows Event Forwarding (WEF), configurado por Group Policy. En el servidor WEC, **Fluent Bit** lee los eventos del canal `ForwardedEvents` y los envía por HTTP POST al endpoint de ingesta de CentralOps, autenticado con un token Bearer.

**Flujo:**
1. Endpoint → WEC (vía WEF/GPO)
2. WEC local → Fluent Bit (input winevtlog)
3. Fluent Bit → CentralOps (output http con Authorization Bearer)

También puedes usar **NXLog** como alternativa (input im_msvistalog → output om_http).

## Paso 1: Crear la integración en CentralOps {#passo-1-criar-a-integração-no-centralops}

1. En el menú lateral, ve a **Recolecta -> Integraciones**.
2. Haz clic para agregar una nueva integración.
3. Elige **Windows Event Log (WEC)** en la lista.
4. Completa el nombre (por ejemplo, "Windows Security - Datacenter 01") y guarda.

:::note[Sin credenciales]
La integración Windows Event Log no pide cliente/contraseña — es una ingesta PUSH, así que el servidor recolector es quien hace el envío. Solo emites un token en el siguiente paso.
:::

## Paso 2: Emitir el token de ingesta {#passo-2-emitir-o-token-de-ingestão}

Después de guardar la integración:

1. Abre la pestaña **Ingesta push** en la pantalla de la integración.
2. Haz clic en **Emitir nuevo token** o mira el token ya generado.
3. Copia el token y la URI de ingesta — los necesitarás para configurar Fluent Bit.

| Información | Dónde usar |
|---|---|
| **URI** | Variable `uri` en la config de Fluent Bit (ej.: `https://sua-url/api/ingest/security`) |
| **Token Bearer** | Variable `auth_token` en la config de Fluent Bit |

## Paso 3: Configurar Windows Event Forwarding (WEF) {#passo-3-configurar-windows-event-forwarding-wef}

Estas etapas se hacen en tu entorno Windows/Active Directory.

1. **En el dominio:** crea una Group Policy para reenviar Security logs de todos los endpoints a tu WEC.
   - Alcance: `Computer Configuration > Policies > Administrative Templates > Windows Components > Event Forwarding`.
   - Configura una suscripción que apunte al servidor WEC.

2. **En el servidor WEC:** confirma que el servicio **Windows Event Collector** esté en ejecución (generalmente ya viene habilitado).

3. **Crea una nueva suscripción** en la máquina WEC:
   - Ejecuta `wecutil.exe` (o usa el Visor de eventos gráficamente).
   - Nueva suscripción → Configura los equipos de origen.
   - Canales de interés: `Security` y `ForwardedEvents`.

Después de la configuración, los eventos de seguridad de todos los endpoints empiezan a llegar al canal `ForwardedEvents` del WEC.

## Paso 4: Instalar y configurar Fluent Bit en el WEC {#passo-4-instalar-e-configurar-fluent-bit-no-wec}

1. **Descarga Fluent Bit** para Windows desde [fluentbit.io](https://fluentbit.io/download/).
2. **Reemplaza o usa la config proporcionada** en `compose/edge/fluent-bit-windows-wec.conf`:

```
[SERVICE]
    Flush        5
    Log_Level    info
    Parsers_File parsers.conf

[INPUT]
    Name              winevtlog
    Channels          ForwardedEvents,Security
    Read_From_Tail    On
    Tag               wec.*

[OUTPUT]
    Name              http
    Match             wec.*
    Host              sua-url
    Port              443
    URI               /api/ingest/security
    Header            Authorization Bearer seu-token-aqui
    Format            json_lines
    json_date_key     TimeCreated
    compress          gzip
```

3. **Sustituye:**
   - `sua-url` por la URL de CentralOps (ej.: `api.centralops.empresa.com`).
   - `seu-token-aqui` por el token emitido en el Paso 2.

4. **Inicia Fluent Bit:**
   ```powershell
   fluent-bit.exe -c fluent-bit-windows-wec.conf
   ```

5. **Verifica** que los eventos empiecen a aparecer en la pantalla **Detecta -> Consultas guardadas** de CentralOps en pocos minutos.

## Qué se recolecta {#o-que-é-coletado}

Cada evento del Security log llega a CentralOps con información como:

| Campo | Ejemplo |
|---|---|
| **TimeCreated** | 2026-06-26T10:15:30Z |
| **Computer** | workstation-01.empresa.local |
| **EventID** | 4624 (inicio de sesión exitoso) o 4625 (inicio de sesión fallido) |
| **Channel** | Security, ForwardedEvents |
| **Provider** | Microsoft-Windows-Security-Auditing |
| **TargetUserName** | EMPRESA\usuario |
| **IpAddress** | 192.168.1.100 |
| **LogonType** | 2 (Interactive), 3 (Network), 5 (Service), etc. |

Los eventos se normalizan a **OCSF Authentication** y quedan disponibles para búsqueda en el destino que los recibió.

:::info[Cuarentena]
Si un evento llega sin timestamp o con campos faltantes, se colocará en **Normaliza -> Cuarentena**. Revísalo y reprocésalo si es necesario.
:::

## Verificar que todo funciona {#verificar-que-tudo-está-funcionando}

- **En la pantalla de la integración:** abre **Recolecta -> Integraciones**, selecciona la integración Windows Event Log y mira el estado de la ingesta PUSH.
- **En tu destino:** filtra por eventos "Windows" o "Security" para confirmar la llegada.
- **Profundidad del buffer:** en la pestaña **Ingesta push**, el gráfico muestra cuántos eventos están en la cola esperando procesamiento. Debe bajar gradualmente hasta cero.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Error 401 (no autorizado) al enviar | Token incorrecto o expirado | Verifica en CentralOps que el token se haya copiado completo. Si es necesario, emite uno nuevo en la pestaña **Ingesta push**. |
| No aparece ningún evento | WEF no está activo o Fluent Bit no está en ejecución | Confirma que la suscripción WEF se creó en el WEC. Ejecuta `wecutil.exe enum-subscription` para listarlas. Confirma que Fluent Bit esté en ejecución (revisa `tasklist \| findstr fluent`). |
| Eventos en cuarentena | Falta el campo TimeCreated u otro obligatorio | Abre **Normaliza -> Cuarentena**, revisa el evento rechazado y verifica que Fluent Bit esté formateando correctamente el JSON. |
| Fluent Bit se cierra justo después de iniciar | Error en la config | Verifica la sintaxis de la config. Ejecuta `fluent-bit.exe -c sua-config.conf -v` para ver logs detallados. Revisa con especial atención la sección `[OUTPUT]`. |

## Próximos pasos {#próximos-passos}

- **¿Aparecen los eventos?** Consulta el [Dashboard](../operations/dashboard.md) o la [salud del pipeline](../operations/pipeline-health.md).
- **¿Hay algo en cuarentena?** Consulta la [Cuarentena](../operations/quarantine.md).
- **¿Quieres correlacionar con otras fuentes?** Consulta las [Reglas de correlación](../operations/correlation-rules.md).
- **¿Agregar otro proveedor?** Consulta la [visión general de Integraciones](./overview.md).
