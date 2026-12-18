---
title: Certificado del gateway
sidebar_position: 10
description: Dónde guardar las claves del certificado del gateway de SEGARK EDR, cómo ver la vigencia y cómo renovar con la misma clave sin desconectar a los agentes.
---

# Certificado del gateway

El gateway y la consola usan el certificado que `gen-server-cert.sh` creó en la [instalación](instalacao/plataforma.md), en la carpeta `deploy/pki/out`. Los agentes fijan la clave pública de ese certificado (pins en `OPENEDR_SPKI_PINS`). Por eso, la clave no puede cambiar sin planificación.

## Qué hay en `pki/out` {#o-que-há-em-pkiout}

| Archivo | Para qué sirve | Dónde queda |
|---|---|---|
| `ca.crt` | Certificado de la CA propia de la instalación. Va a los agentes en el paquete de instalación. | Servidor y bóveda |
| `server.crt` | Certificado del gateway y de la consola. Vale 397 días. | Servidor y bóveda |
| `server.key` | Clave del gateway. Es la clave que fijan los agentes. | Servidor y bóveda |
| `reserve.key` | Clave de reserva. Los agentes ya aceptan su pin. | Solo en la bóveda |
| `ca.key` | Clave de la CA. Necesaria solo para renovar el certificado. | Solo en la bóveda |

Guarda la carpeta completa en la bóveda, junto con el `.env`. En el servidor, deja solo `ca.crt`, `server.crt` y `server.key`.

:::danger[Nunca borres ni vuelvas a generar el server.key]
Los agentes solo aceptan esa clave y la de reserva. Si el `server.key` se pierde o se reemplaza, ningún agente vuelve a conectarse.
:::

## Ver la vigencia {#ver-a-validade}

```bash
openssl x509 -in pki/out/server.crt -noout -enddate
```

Programa la renovación con margen, por ejemplo un mes antes de la fecha impresa.

## Renovar {#renovar}

La renovación genera un `server.crt` nuevo con la **misma** clave. Los pins no cambian y los agentes no notan nada.

1. Trae `ca.key` y `reserve.key` de la bóveda de vuelta a `deploy/pki/out`. Sin ellas, el script crea una CA nueva y una reserva nueva, y el certificado renovado deja de coincidir con lo que los agentes conocen.
2. Ejecuta el mismo comando de la instalación, con el mismo nombre DNS (y la misma IP, si pasaste una), en la misma carpeta `pki/out`:

   ```bash
   ./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br
   ```

3. Comprueba que los dos pins impresos sean los mismos de `OPENEDR_SPKI_PINS` en el `.env`.
4. Recarga el certificado:

   ```bash
   docker compose restart nginx
   ```

5. Actualiza la copia de `pki/out` en la bóveda y vuelve a sacar `ca.key` y `reserve.key` del servidor.

## Cambiar la clave del gateway {#trocar-a-chave-do-gateway}

Cambiar la clave (pasar a usar la reserva) es un procedimiento distinto de la renovación: la nueva reserva debe llegar a todos los agentes antes del cambio. Sigue la sección "TLS and SPKI pins" de [`docs/OPERATIONS.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/docs/OPERATIONS.md#tls-and-spki-pins) y habla con soporte antes de empezar.
