---
sidebar_position: 13
title: Agente de recolección
description: Instala el agente de CentralOps en un servidor Linux del cliente para recibir syslog, guardarlo en disco si se cae internet y entregarlo todo por HTTPS.
---

# Agente de recolección

El agente es un servicio pequeño que instalas en un servidor Linux en la red del cliente. Los equipos le envían syslog, y él lo entrega a CentralOps por HTTPS.

Úsalo cuando los equipos no llegan a CentralOps, o cuando no quieres perder logs si se cae internet.

- **No se abre nada a internet.** La conexión sale siempre del agente hacia CentralOps.
- **Una caída de internet no pierde logs.** El agente guarda en disco y envía cuando vuelve la conexión.
- **Un agente atiende varios equipos.** CentralOps separa cada uno por la IP.
- **Lo sigues desde la pantalla.** Muestra si el agente está en línea, cuánto recibe, qué hay en la cola y si se perdió algún evento.

El agente solo recibe syslog. Para Windows Event Log o archivos de log, usa [Vector](./push-ingestion.md).

## Qué camino usar {#qual-caminho-usar}

| | Directo | Agente | Vector |
|---|---|---|---|
| Cómo funciona | El equipo envía al [receptor syslog](./syslog-receiver.md) | El equipo envía al agente, que entrega por HTTPS | Vector lee la fuente y entrega por [HTTPS](./push-ingestion.md) |
| Qué instalar | Nada | Un paquete `.deb` o `.rpm` | Vector, con la configuración que tú escribes |
| Si se cae la conexión | En UDP, el evento se pierde | Guarda en disco | Guarda en disco, si lo configuras |
| Aparece en la pantalla Agentes | No | Sí | No |
| Elígelo cuando | El equipo llega a CentralOps por la red interna o una VPN | El camino pasa por internet o la conexión es inestable | La fuente no es syslog, o ya usas Vector |

## Antes de empezar {#antes-de-começar}

- CentralOps **2.32.0** o más nuevo, con dirección `https://`.
- Acceso de administrador en CentralOps.
- Un servidor Linux en la red del cliente, con 1 CPU, 1 GB de memoria y 2 GB de disco libre.
- Salida HTTPS (443) de ese servidor hacia CentralOps.
- Puerto 514 libre en el servidor y abierto para los equipos.
- En ese cliente, una integración que reciba syslog: **Fortinet FortiGate** o la [fuente genérica](./custom-json.md). Créala en **Recolecta -> Integraciones** si todavía no existe.

Cada versión se prueba en Debian 12, Ubuntu 22.04 y 24.04, Rocky Linux 9, AlmaLinux 8 y Amazon Linux 2023, en procesador Intel o AMD. También hay paquete para ARM.

## Paso 1: Registrar el agente {#passo-1-cadastrar-o-agente}

1. Abre **Recolecta -> Agentes** y haz clic en **Nuevo agente**.
2. Completa:

   | Campo | Qué indicar |
   |---|---|
   | Nombre | El lugar o el servidor, como "Casa central" |
   | Cliente | De quién son los equipos |
   | Integración predeterminada | Opcional. Recibe lo que llegue de un equipo que todavía no registraste |
   | Stream | Aparece con la integración predeterminada. Indica cómo se leerán esos eventos |

3. Haz clic en **Registrar y ver la instalación**.

La pantalla muestra los comandos listos, ya con la dirección y el código de registro. El código aparece una sola vez, vale 1 hora y sirve para un registro. Si vence, haz clic en **Generar otro código**.

## Paso 2: Instalar en el servidor {#passo-2-instalar-no-servidor}

1. Descarga el paquete en la [página de descargas](https://github.com/SEGARK-oficial/centralops-agent/releases/latest). Si tienes dudas sobre el procesador, ejecuta `uname -m`: `x86_64` es `amd64` y `aarch64` es `arm64`.

2. En la carpeta del archivo, instálalo.

   Debian y Ubuntu:

   ```bash
   sudo apt install ./centralops-agent_*_linux_amd64.deb
   ```

   Red Hat, Rocky, Alma, Oracle y Amazon Linux:

   ```bash
   sudo dnf install ./centralops-agent_*_linux_amd64.rpm
   ```

3. Registra el servidor. Copia el comando de la pantalla, que ya trae el código:

   ```bash
   sudo centralops-agent enroll --url https://centralops.example.com --code coe_...
   ```

4. Inicia el servicio:

   ```bash
   sudo systemctl enable --now centralops-agent
   ```

En menos de un minuto el agente aparece **En línea**.

## Paso 3: Apuntar los equipos {#passo-3-apontar-os-equipamentos}

1. Abre el puerto 514 en el firewall del servidor, solo para la red de los equipos.

   Con `firewalld` (Red Hat y derivados):

   ```bash
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=udp accept'
   sudo firewall-cmd --permanent --add-rich-rule='rule family=ipv4 source address=10.0.0.0/24 port port=514 protocol=tcp accept'
   sudo firewall-cmd --reload
   ```

   Con `ufw` (Ubuntu):

   ```bash
   sudo ufw allow from 10.0.0.0/24 to any port 514
   ```

2. En el syslog de cada equipo, indica la IP del servidor y el puerto 514.

Si el equipo te deja elegir, usa **TCP**. En UDP, nadie avisa cuando un paquete se pierde en el camino.

## Paso 4: Registrar cada equipo {#passo-4-cadastrar-cada-equipamento}

CentralOps necesita saber qué integración trata cada equipo. Ese vínculo es la **fuente**.

1. En **Recolecta -> Agentes**, abre el agente.
2. En **Orígenes sin registrar**, busca la IP del equipo y haz clic en **Registrar fuente**.
3. Elige la integración, revisa los campos y guarda. Vale para los próximos eventos.

:::warning[Sin fuente, el evento se descarta]
Lo que llega de un equipo sin fuente solo se guarda si el agente tiene una **Integración predeterminada**. Los eventos contados en **Orígenes sin registrar** no se guardaron y no vuelven.
:::

Si el agente tiene integración predeterminada, esa lista queda vacía, porque no se descarta nada. En ese caso, registra desde la integración, en [Fuentes syslog](./syslog-receiver.md#cadastrar-uma-fonte): en el campo **Por dónde llega**, elige el agente. El mismo campo lleva al agente una fuente que hoy llega directo.

Si el equipo usa la hora local, completa la **Zona horaria del equipo**. Consulta [Hora y zona horaria](./syslog-receiver.md#horário-e-fuso).

Dos clientes pueden tener la misma red, como `192.168.0.0/24`. Con un agente en cada uno, los eventos no se mezclan.

## Seguimiento {#acompanhar}

![Pantalla de un agente, con funcionamiento, servidor y orígenes sin registrar](/img/centralops/console/console-agente-es.png)

| Estado | Qué quiere decir |
|---|---|
| **Pendiente de instalación** | Creado, pero todavía no registrado en el servidor |
| **En línea** | Dio señal en los últimos 3 minutos |
| **Sin señal** | Pasó de 3 minutos sin dar señal. Mira si el servidor está encendido y con red |
| **Perdió eventos** | Hubo pérdida en las últimas 24 horas: llegó más de lo que el servidor pudo leer, o la cola se llenó |
| **Revocado** | Ya no entrega. Solo vuelve con un código nuevo |

**Cola** muestra cuánto hay guardado en el servidor, esperando envío. Con la conexión normal, queda vacía o casi.

Para recibir avisos fuera de la pantalla, activa las [alertas listas](../operations/observability.md#alertas-prontos): hay una para agente sin señal y otra para pérdida de eventos.

## En el día a día {#no-dia-a-dia}

| Para | En el servidor, ejecuta |
|---|---|
| Ver si está en línea | `systemctl status centralops-agent` |
| Ver el log | `journalctl -u centralops-agent -f` |
| Ver los números | `curl -s http://127.0.0.1:18514/metrics` |

**Actualizar.** Descarga el paquete nuevo y repite el `apt install` o el `dnf install`. La configuración, la credencial y la cola se mantienen, y el servicio se reinicia solo.

**Cambiar la credencial.** Haz clic en **Generar código nuevo** y ejecuta el `enroll` en el servidor. No hace falta reiniciar.

**Cambiar de servidor.** Instala el paquete en el servidor nuevo y mira si la cola del antiguo está vacía. Haz clic en **Generar código nuevo**, ejecuta el `enroll` en el nuevo y apunta los equipos a su IP. El antiguo deja de entregar en cuanto el nuevo se registra.

**Revocar.** El agente deja de entregar de inmediato. Sigue guardando en disco hasta que la cola se llena. Para volver, genera un código nuevo.

**Eliminar.** Solo es posible sin fuentes vinculadas al agente. Los eventos ya recibidos se conservan.

**Desinstalar:**

```bash
# Debian y Ubuntu: borra también la credencial y la cola
sudo apt purge centralops-agent

# Red Hat y derivados: la segunda línea borra la credencial y la cola
sudo dnf remove centralops-agent
sudo rm -rf /etc/centralops-agent /var/lib/centralops-agent
```

Después, revoca o elimina el agente en la pantalla.

## Ajustes {#ajustar}

Los valores por defecto sirven para la mayoría de los casos. Los ajustes están en `/etc/centralops-agent/config.yaml` y valen después de `sudo systemctl restart centralops-agent`.

| Ajuste | Cómo hacerlo |
|---|---|
| Tamaño de la cola | `max_bytes`. Por defecto es 1 GiB comprimido, cerca de 5 a 10 GiB de logs |
| Puerto | `endpoint`, en `udp` y en `tcp` |
| Syslog con TLS | Quita el `#` del bloque `tls`, en el puerto 6514, e indica el certificado y la clave. El propio archivo muestra cómo dar al servicio acceso a la clave |

**Detrás de un proxy.** Antes del `enroll`, completa `HTTPS_PROXY` en `/etc/centralops-agent/agent.env`.

**CentralOps con certificado de una CA interna.** Copia el certificado de la CA al servidor y agrega al `enroll`:

```bash
--ca-file /etc/centralops-agent/ca.pem
```

**¿Tienes un proxy propio delante de CentralOps?** Tiene que aceptar 16 MiB en `/api/ingest/`. Consulta [Tamaño del lote](./push-ingestion.md#tamanho-do-lote).

## Qué se puede perder {#o-que-pode-se-perder}

| Situación | Pérdida |
|---|---|
| CentralOps caído o sin internet | Ninguna, hasta que se llene la cola |
| Cola llena | En TCP, ninguna: el equipo espera. En UDP, lo que pase del límite |
| Servidor apagado de golpe | Cerca de 1 segundo de eventos |
| Agente reiniciando | En UDP, lo que llegue en ese intervalo |

Después de una caída, el mismo lote puede enviarse de nuevo. CentralOps reconoce la repetición y la descarta.

En nuestro banco de pruebas, con 1 CPU, el agente recibió 10 mil eventos por segundo en UDP y perdió 0,01%. Usó 10% de la CPU y 60 MB de memoria.

## Solución de problemas {#solução-de-problemas}

Los mensajes del propio agente están en portugués.

| Síntoma | Qué hacer |
|---|---|
| El servicio no arranca y menciona `Assertion failed` | Falta el registro. Ejecuta el `enroll`. |
| `address already in use` | Otro programa usa el puerto 514, casi siempre `rsyslog`. Mira cuál con `sudo ss -lunp 'sport = :514'`. Desactiva su recepción o cambia el puerto del agente. |
| `código inválido, vencido ou já usado` (código inválido, vencido o ya usado) | Genera otro código en la pantalla y repite el `enroll`. |
| El certificado no es de una CA conocida | Usa `--ca-file`. Consulta [Ajustes](#ajustar). |
| `este servidor já foi o agente ...` (este servidor ya fue otro agente) | El servidor todavía guarda la cola de otro agente. El mensaje trae los comandos para borrarla. Lo que no se envió se pierde. |
| El agente está **En línea**, pero el log no aparece | Mira **Orígenes sin registrar**. Si la IP está ahí, [registra la fuente](#passo-4-cadastrar-cada-equipamento). Si no está, el log no llega al servidor: revisa el firewall y la IP en el equipo. |
| `o CentralOps recusou este agente` (CentralOps rechazó este agente) | Fue revocado, o el código se usó en otro servidor. Genera otro y ejecuta el `enroll`. Los eventos siguen guardados. |
| El log avisa que el buffer UDP es menor que el pedido | Revisa `sysctl net.core.rmem_max`. El paquete lo ajusta a 8 MiB. En un contenedor, ajústalo en el servidor que lo aloja. |

## Verificar el paquete {#conferir-o-pacote}

Cada versión trae un `SHA256SUMS` firmado. Con [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) instalado, descarga también `SHA256SUMS` y `SHA256SUMS.sigstore.json` y ejecuta:

```bash
cosign verify-blob SHA256SUMS --bundle SHA256SUMS.sigstore.json \
  --certificate-identity-regexp '^https://github.com/SEGARK-oficial/centralops-agent/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
sha256sum --check --ignore-missing SHA256SUMS
```

El código es abierto: [SEGARK-oficial/centralops-agent](https://github.com/SEGARK-oficial/centralops-agent).

## Por la API {#pela-api}

Solo administradores. Consulta [Autenticación](../api/authentication.md).

| Ruta | Qué hace |
|---|---|
| `GET /api/agents` | Lista los agentes |
| `POST /api/agents` | Registra uno y devuelve el código de registro |
| `GET`, `PATCH`, `DELETE /api/agents/{id}` | Consulta, cambia y elimina |
| `POST /api/agents/{id}/enroll-code` | Genera un código nuevo |
| `POST /api/agents/{id}/revoke` | Revoca |

## Próximos pasos {#próximos-passos}

- [Receptor syslog](./syslog-receiver.md): clasificación por contenido, zona horaria y prueba de una línea.
- [Fortinet FortiGate](./fortinet-fortigate.md): el paso a paso del equipo.
- [Rutas](../outputs/routing.md): elige adónde van los eventos.
