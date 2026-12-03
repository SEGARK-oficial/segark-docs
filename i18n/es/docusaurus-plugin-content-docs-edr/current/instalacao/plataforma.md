---
title: Instalar la plataforma
sidebar_position: 1
description: Instalación paso a paso de la plataforma de SEGARK EDR con Docker Compose.
---

# Instalar la plataforma

:::tip[¿Socio del acceso anticipado?]
En el programa de acceso anticipado, SEGARK opera una instancia dedicada para usted. Pase directamente al [primer acceso](instalacao/primeiro-acesso.md).
:::

El código fuente de la plataforma está publicado en el repositorio [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), bajo la Elastic License 2.0. Cada versión tiene una etiqueta y una página en [Releases](https://github.com/SEGARK-oficial/segark-edr/releases), y lo que cambió en cada una está en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md).

:::caution[Solo x86_64 por ahora]
Las imágenes del firmador existen hoy solo para `linux/amd64`. En un servidor ARM (o en un Mac con Apple Silicon), `docker pull` falla con `no matching manifest for linux/arm64`. Vea los [requisitos del servidor](requisitos/servidor.md).
:::

## 1. Descargar la versión

```bash
git clone --branch v1.0.0 https://github.com/SEGARK-oficial/segark-edr.git
cd segark-edr/deploy
```

Todos los comandos siguientes se ejecutan en esa carpeta `deploy/`.

## 2. Generar la configuración y los secretos

```bash
cp .env.example .env && chmod 600 .env
docker build -t openedr/backend:dev ../backend

SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.0
docker pull "$SIGNER_IMAGE" && echo "SIGNER_IMAGE=$SIGNER_IMAGE" >> .env

# secretos de la base de datos, de las sesiones y del MFA
docker run --rm --network none openedr/backend:dev python -m openedr.cli gen-secrets >> .env

# claves de firma de políticas, acciones y actualizaciones
docker run --rm --network none "$SIGNER_IMAGE" gen-keys | grep -E '^OPENEDR_SIGNER_' >> .env
```

:::danger[Guarde las claves de reserva fuera del servidor]
`gen-keys` también imprime semillas marcadas `# KEEP OFFLINE`. Son las claves de reserva que los agentes ya aceptan. Guárdelas en un gestor de contraseñas, **nunca** en el `.env` ni en el servidor. Haga lo mismo con una copia del `.env`: perder `OPENEDR_MFA_KEY` obliga a todos los usuarios a registrar de nuevo el autenticador.
:::

## 3. Emitir el certificado del gateway

```bash
./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br [IP-del-servidor]
```

El script imprime dos **pins** (la clave principal y la de reserva). Póngalos en el `.env`, junto con la dirección pública del gateway:

```ini
OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br:9080
OPENEDR_SPKI_PINS=["<pin principal>","<pin de reserva>"]
```

El puerto `9080` es el predeterminado. Si quiere que los agentes usen el `443`, decídalo ahora, antes de instalar cualquier agente: vea [Usar el puerto 443](rede/portas-e-firewall.md#porta-443).

## 4. Apuntar las actualizaciones a SEGARK

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=https://dl.segark.com/v1/agent-stable/index.json
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=https://dl.segark.com/v1/content-stable/index.json
```

No hace falta token: la plataforma usa su propia licencia para descargar.

## 5. Levantar la pila y crear el administrador

```bash
docker compose up -d
docker compose run --rm migrate python -m openedr.cli bootstrap \
    --tenant-slug suaempresa --tenant-name "Sua Empresa" --admin-username admin
```

`bootstrap` imprime una **contraseña de un solo uso** para `admin@suaempresa`. No existe cuenta predeterminada.

## 6. Comprobar

```bash
docker compose ps                                   # todos "healthy" o "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API lista
```

![Salida de docker compose ps con todos los servicios sanos](/img/edr/instalacao/compose-ps.png)

Siga al [primer acceso](instalacao/primeiro-acesso.md).
