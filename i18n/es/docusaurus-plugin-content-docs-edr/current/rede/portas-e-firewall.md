---
title: Puertos y firewall
sidebar_position: 3
description: Matriz de puertos de la plataforma y los agentes de SEGARK EDR, salida en la instalación, puerto 443 para agentes y ejemplos de reglas de ufw y firewalld.
---

# Puertos y reglas de firewall

La regla general: **los agentes siempre inician la conexión**. La plataforma no abre conexiones hacia los endpoints y la base de datos nunca queda expuesta.

## Matriz de puertos {#matriz-de-portas}

| Puerto | Protocolo | Origen → destino | Para qué | ¿Exponer? |
|---|---|---|---|---|
| `9080` | TCP · TLS | Agentes → plataforma | Registro, telemetría, políticas, acciones, actualizaciones del agente y el instalador de una línea | **Sí**, para la red de los endpoints |
| `9443` | TCP · TLS | Navegador del analista → plataforma | Consola web y API | Por defecto solo en `127.0.0.1`. Vea abajo |
| `443` | TCP · HTTPS | Plataforma → `dl.segark.com` | Paquetes del agente y contenido de detección | Salida |
| `443` | TCP · HTTPS | Servidor → GitHub, Docker Hub, PyPI, npm | Instalación y actualización de la plataforma. Vea abajo | Salida, solo durante la instalación y las actualizaciones |
| `123` | UDP · NTP | Plataforma y agentes → su servidor NTP | Hora sincronizada | Salida |
| `5432` | TCP | Interna | PostgreSQL | **Nunca**. Queda en una red interna de Docker |
| `8123` | TCP | Interna | ClickHouse | **Nunca** |
| `3000` | TCP | Local | Grafana (opcional, paquete de observabilidad) | Solo `127.0.0.1` |

`9080` y `9443` son los predeterminados y se pueden cambiar en el `.env` (`OPENEDR_AGENT_PORT` y `OPENEDR_CONSOLE_PORT`).

### Salida en la instalación y en las actualizaciones {#saida-instalacao}

Para instalar o actualizar la plataforma, el servidor descarga el código y construye las imágenes. Permita HTTPS (443) de salida hacia:

| Destino | Para qué |
|---|---|
| `github.com` | Descargar el código de la versión (`git clone`, `git fetch`) |
| `ghcr.io` | Imagen del firmador |
| Docker Hub | Imágenes base de PostgreSQL, ClickHouse, nginx, Python y Node.js |
| PyPI | Dependencias del backend, al construir la imagen |
| Registry de npm | Dependencias de la consola, al construir la imagen |

En el uso normal, la plataforma solo necesita salida hacia `dl.segark.com`. En una red aislada, desactive la descarga e importe los paquetes de versión a mano: vea [Pistas beta y red aislada](instalacao/plataforma.md#rede-isolada).

### Usar el puerto 443 para los agentes {#porta-443}

Si la red de los endpoints solo permite salida por el `443`, publique el gateway en ese puerto. Hágalo **antes** de generar los comandos de instalación en la consola y de instalar los agentes. En el `.env`:

```ini
OPENEDR_AGENT_PORT=443
OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br
```

La URL puede ir sin puerto o con `:443`. Después ejecute `docker compose up -d` y abra el `443` en el firewall en lugar del `9080`.

Cuidados:

- **Instalación que ya tiene agentes**: cada agente guarda en su propia configuración la URL con el puerto antiguo. Cambiar el puerto corta esos agentes hasta que los reinstale con un comando o instalador generado después del cambio. Para no perder ninguno, deje los dos puertos publicados durante la transición.
- **Balanceador o proxy delante**: los agentes fijan la clave pública del certificado del gateway (pinning). El balanceador debe pasar el TLS sin terminarlo (TCP/TLS passthrough). Si abre el TLS, los agentes rechazan la conexión.
- **Puerto libre**: el `443` del servidor no puede estar en uso por otro servicio, como un servidor web.

### Acceso a la consola {#acesso-ao-console}

La consola escucha solo en `127.0.0.1:9443`. Para acceder desde otra máquina, elija una opción:

- **Túnel SSH** (recomendado para empezar): `ssh -L 9443:127.0.0.1:9443 usuario@servidor-edr` y abra `https://localhost:9443`.
- **Red de administración**: defina `OPENEDR_CONSOLE_BIND=0.0.0.0` en el `.env` y restrinja el puerto `9443` en el firewall a la red de los analistas o a la VPN.

Nunca publique la consola en internet sin una capa de control de acceso delante.

### Red local con satélites (opcional) {#rede-local-com-satélites-opcional}

En sucursales con enlace limitado, un endpoint puede actuar como satélite y reenviar tráfico y actualizaciones a sus vecinos:

| Puerto | Servicio | Origen → destino |
|---|---|---|
| `8444` | Relay | Agentes de la sucursal → satélite |
| `8443` | Caché de actualizaciones | Agentes de la sucursal → satélite |

## Ejemplos de reglas en el servidor de la plataforma {#exemplos-de-regras-no-servidor-da-plataforma}

Cambie `10.0.0.0/8` por la red de sus endpoints y `10.20.0.0/24` por la red de los analistas.

### ufw (Ubuntu, Debian) {#ufw-ubuntu-debian}

```bash
sudo ufw allow from 10.0.0.0/8 to any port 9080 proto tcp comment 'SEGARK EDR agentes'
# solo si la consola está expuesta (OPENEDR_CONSOLE_BIND=0.0.0.0):
sudo ufw allow from 10.20.0.0/24 to any port 9443 proto tcp comment 'SEGARK EDR consola'
```

### firewalld (Rocky, RHEL, openSUSE) {#firewalld-rocky-rhel-opensuse}

```bash
sudo firewall-cmd --permanent --new-zone=edr-agentes
sudo firewall-cmd --permanent --zone=edr-agentes --add-source=10.0.0.0/8
sudo firewall-cmd --permanent --zone=edr-agentes --add-port=9080/tcp
sudo firewall-cmd --reload
```

:::caution[Docker y el firewall del host]
Docker escribe sus propias reglas de NAT y puede publicar puertos por fuera de ufw y firewalld. Compruébelo con `sudo nft list ruleset` (o `iptables -L DOCKER-USER`) y, si necesita restringir orígenes, use la cadena `DOCKER-USER`.
:::

## En los endpoints {#nos-endpoints}

El agente solo necesita **salida** TCP hacia la plataforma, en el puerto del agente. No se abre ningún puerto de entrada en el endpoint.

Cuando un host está **aislado**, el agente bloquea todo el tráfico, salvo el de la plataforma y el de las redes de gestión configuradas (`OPENEDR_ISOLATION_MANAGEMENT_CIDRS`). Incluya ahí la red desde donde administran los servidores, para no perder el SSH durante un aislamiento.

## Proxy e inspección TLS {#proxy-e-inspeção-tls}

El agente fija la clave pública del certificado del gateway (pinning). Un proxy que intercepta TLS entre el agente y la plataforma rompe la conexión: deje pasar el tráfico del puerto del agente sin inspección.
