---
sidebar_position: 13
title: Kaspersky (syslog)
description: Envía eventos de Kaspersky Security Center y de la consola en la nube de Kaspersky a CentralOps por syslog, con TLS y un certificado por cliente, paso a paso.
---

# Kaspersky (syslog)

Kaspersky exporta eventos por syslog directo al [receptor nativo](./syslog-receiver.md) de CentralOps. No hace falta agente ni edge-collector.

## Qué permite cada consola {#o-que-cada-console-permite}

| | Consola en la nube | Security Center local (15.1) |
|---|---|---|
| Transporte | Solo TLS sobre TCP | TCP, UDP o TLS sobre TCP |
| Formato | System log (syslog) | Syslog, CEF o LEEF |
| Certificado de cliente | Opcional | Opcional, con TLS |
| Corte del mensaje | Tamaño configurable | 2.048 bytes por defecto |
| Versión Windows o Linux | No se aplica | Las dos exportan a un SIEM |

En Security Center 15.1, la tabla de licencias de Kaspersky incluye la exportación por syslog en todas las licencias. Para la consola en la nube, la documentación no indica ningún requisito de licencia: confírmalo con Kaspersky.

Usa el formato **Syslog**. CEF y LEEF solo llevan los eventos generales, sin elegir cuáles.

## Antes de empezar {#antes-de-começar}

- Acceso de administrador en la consola de Kaspersky y en CentralOps.
- Un nombre público para el receptor, por ejemplo `syslog.example.com`, si los eventos llegan por internet.
- El [receptor syslog](./syslog-receiver.md) en marcha. Se levanta por defecto.

## Paso 1: Activar TLS en el receptor {#passo-1-ligar-o-tls-no-receptor}

Omite este paso si el Security Center local va a enviar por TCP o UDP dentro de tu red.

1. Genera el certificado del servidor. Uno autofirmado sirve, porque Kaspersky puede validarlo por su huella SHA-1. Guarda la huella que muestra el último comando.

```bash
cd certs
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=syslog.example.com" -addext "subjectAltName=DNS:syslog.example.com" \
  -keyout syslog.key -out syslog.crt
sudo chown 10001 syslog.key && sudo chmod 400 syslog.key
openssl x509 -in syslog.crt -noout -fingerprint -sha1
```

2. En el `.env` del compose, apunta a los archivos y deja abierto solo TLS:

```bash
SYSLOG_TLS_CERT=/certs/syslog.crt
SYSLOG_TLS_KEY=/certs/syslog.key
SYSLOG_UDP_PORT=0
SYSLOG_TCP_PORT=0
```

   No pongas UDP y TCP en cero si otros equipos ya envían por esos puertos.

3. Aplica y comprueba que el puerto TLS se abrió:

```bash
docker compose up -d syslog-receiver
docker compose logs syslog-receiver | grep TLS
```

4. En el firewall, abre el puerto 6514 solo a las IP de origen. Consulta [Exponerlo a internet](./syslog-receiver.md#expor-à-internet).

## Paso 2: Generar un certificado para cada cliente {#passo-2-gerar-um-certificado-para-cada-cliente}

Hazlo siempre que uses la consola en la nube. Sus IP de salida no están documentadas y pueden ser las mismas para varios clientes: el certificado es lo que los distingue.

```bash
openssl req -x509 -newkey rsa:3072 -nodes -days 825 \
  -subj "/CN=cliente-a" -addext "extendedKeyUsage=clientAuth" \
  -keyout cliente-a.key -out cliente-a.crt
```

Repite con otro nombre para cada cliente. El `.crt` va a CentralOps; el `.crt` y el `.key` van a Kaspersky.

:::note
Kaspersky también puede generar el certificado (**Generate key**), pero la documentación no explica cómo descargar la parte pública, que CentralOps necesita. Por eso esta guía usa un certificado tuyo.
:::

## Paso 3: Preparar CentralOps {#passo-3-preparar-o-centralops}

Repite para cada cliente, en su organización.

1. En **Recolecta -> Integraciones**, crea una integración **Fuente genérica (JSON)**.
2. En **Streams de esta fuente**, crea el stream `kaspersky`. Usa la clase **Detection Finding (2004)** si vas a recibir solo detecciones, o **Base Event (0)** si vas a recibir de todo. El stream y el mapping son compartidos por todas las organizaciones: créalo una sola vez.
3. En **Fuentes syslog**, registra la fuente:

   | Campo | Qué indicar |
   |---|---|
   | CIDR de origen | IP pública de salida del Security Center, o la red desde la que envía la consola en la nube |
   | Transporte | **TLS** (o el que elegiste en la consola local) |
   | Stream predeterminado | `kaspersky` |
   | Certificado de cliente | Contenido de `cliente-a.crt` |

:::tip[¿No sabes la IP de la consola en la nube?]
Abre el 6514 en el firewall unos minutos, usa **Check connection** en Kaspersky y lee el log del receptor: muestra la IP rechazada como fuente desconocida. La consola puede usar más de una IP; vuelve al log si los eventos se detienen.
:::

## Paso 4: Configurar Kaspersky {#passo-4-configurar-o-kaspersky}

### Consola en la nube {#console-em-nuvem}

1. Abre las propiedades del Administration Server, desde su nombre en el menú principal.
2. En la pestaña **General**, sección **SIEM**, haz clic en **Configure connection**.
3. Completa:

   | Campo | Qué indicar |
   |---|---|
   | SIEM system server address | `syslog.example.com` |
   | SIEM system port | `6514` |
   | Server authentication | **SHA fingerprints**, con la huella del paso 1 (o **Trusted certificates**, si usaste una CA) |
   | Client authentication | **Insert certificate**, con `cliente-a.crt` y `cliente-a.key` |
   | Data format | **System log** |
   | Maximum message size | `65536`, o el mayor valor aceptado: por encima del límite, Kaspersky corta el mensaje |

4. Usa **Check connection**, activa **Export events to SIEM** y guarda.

### Security Center local {#security-center-local}

1. En Web Console, abre las propiedades del Administration Server con el icono de configuración junto a su nombre.
2. En la pestaña **General**, sección **Export to SIEM**, haz clic en **Settings**.
3. Indica dirección, puerto y protocolo. El puerto es `514` para TCP y UDP, o `6514` para TLS; los certificados son los mismos de la tabla anterior.
4. Elige **System log** como formato y aumenta el tamaño máximo del mensaje.
5. Usa **Check connection** (no prueba UDP), activa la exportación automática y guarda.

## Paso 5: Marcar los eventos {#passo-5-marcar-os-eventos}

Sin este paso la conexión funciona y **no llega nada**: Kaspersky solo exporta por syslog los eventos marcados.

1. En **Assets (Devices) -> Policies & profiles**, abre la política.
2. En la pestaña **Event configuration**, selecciona los eventos.
3. Haz clic en **Mark for export to SIEM system by using Syslog** y guarda.

Este es el camino de Security Center 15.1. En la consola en la nube el marcado también existe, pero el camino puede variar.

Empieza por detecciones, bloqueos y fallos de protección. Marcar todo aumenta mucho el volumen.

## Paso 6: Comprobar y ajustar el mapping {#passo-6-conferir-e-ajustar-o-mapping}

1. Provoca un evento marcado, como la detección del archivo de prueba EICAR en una máquina de prueba.
2. Mira cómo llega el evento en la página de la integración.
3. Copia el campo `raw` y pégalo en **Probar una línea**, en el panel **Fuentes syslog**, para ver los campos extraídos.
4. En **Normalización -> Mappings**, apunta los campos del stream `kaspersky` y publica la versión.

La documentación de Kaspersky no describe los campos del mensaje syslog, así que **arma el mapping con un evento real de tu entorno**. Los campos estructurados quedan en `sd`, dentro del identificador que traiga el mensaje. Como el identificador tiene `@`, va entre comillas:

```text
sd."event@23668".hip
```

Eventos distintos en el mismo stream pueden pedir mappings distintos. En ese caso, crea otro stream y una [regla de clasificación](./syslog-receiver.md#cadastrar-uma-fonte) en la fuente.

## Solución de problemas {#solução-de-problemas}

| Síntoma | Causa probable |
|---|---|
| **Check connection** falla | Puerto cerrado en el firewall, o IP aún no registrada: el receptor cierra la conexión de una IP desconocida. Mira el log. |
| `tls_failed` en el log del receptor | El certificado de cliente no es el de la fuente, venció, o no se envió. |
| Conexión correcta, ningún evento | Eventos sin marcar (paso 5) o exportación automática desactivada. |
| `409` al registrar la fuente | Otra fuente ya usa ese origen. Cada una necesita su propio certificado, con transporte TLS. |
| `422 syslog.unusable_client_cert` | Certificado vencido, o que no permite autenticación de cliente. Genera otro como en el paso 2. |
| El mensaje termina a la mitad | Tamaño máximo bajo en Kaspersky. El valor por defecto de la consola local es 2.048 bytes. |

## Referencias de Kaspersky {#referências-da-kaspersky}

- [Consola en la nube: configurar la exportación](https://support.kaspersky.com/ksc_cloudconsole/216090)
- [Security Center 15.1: configurar la exportación](https://support.kaspersky.com/ksc/15.1/216090)
- Marcar eventos: [generales](https://support.kaspersky.com/ksc/15.1/215566) y [de una aplicación](https://support.kaspersky.com/ksc/15.1/218295)
- [Security Center 15.1: licencias y funciones](https://support.kaspersky.com/ksc/15.1/209155)
