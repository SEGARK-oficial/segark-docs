---
title: Instalar la plataforma
sidebar_position: 1
description: "Instala paso a paso la plataforma de SEGARK EDR con Docker Compose: secretos, claves, certificado del gateway, .env, administrador y versiones del agente."
---

# Instalar la plataforma

:::tip[¿Socio del acceso anticipado?]
En el programa de acceso anticipado, SEGARK opera una instancia dedicada para usted. Pase directamente al [primer acceso](instalacao/primeiro-acesso.md).
:::

El código fuente de la plataforma está publicado en el repositorio [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), bajo la Elastic License 2.0. Cada versión tiene una etiqueta y una página en [Releases](https://github.com/SEGARK-oficial/segark-edr/releases), y lo que cambió en cada una está en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md).

Antes de empezar, tenga a mano:

- un servidor Linux `x86_64` o `arm64` con Docker Engine y el plugin Compose ([requisitos](requisitos/servidor.md));
- el nombre DNS del gateway, por ejemplo `edr.suaempresa.com.br`;
- la licencia SEGARK, generada en el portal (la gratuita cubre hasta 50 endpoints);
- salida a internet durante la instalación ([qué abrir](rede/portas-e-firewall.md#saida-instalacao)).

La consola está en portugués. Los nombres de pantalla aparecen abajo tal como en la consola, con la traducción.

## 1. Descargar la versión {#1-baixar-a-versão}

```bash
git clone --branch v1.0.1 https://github.com/SEGARK-oficial/segark-edr.git
cd segark-edr/deploy
```

Todos los comandos siguientes se ejecutan en esa carpeta `deploy/`.

## 2. Generar la configuración, los secretos y las claves {#2-gerar-a-configuração-os-segredos-e-as-chaves}

```bash
docker build -t openedr/backend:dev ../backend
cp .env.example .env && chmod 600 .env

# imagen del firmador
SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer:1.0.1
docker pull "$SIGNER_IMAGE" && echo "SIGNER_IMAGE=$SIGNER_IMAGE" >> .env

# secretos de la base de datos, de las sesiones y del MFA
docker run --rm --network none openedr/backend:dev python -m openedr.cli gen-secrets >> .env

# claves de firma de políticas, acciones y actualizaciones
(umask 077; docker run --rm --network none "$SIGNER_IMAGE" gen-keys > signer-keys.offline)
grep -E '^OPENEDR_SIGNER_' signer-keys.offline >> .env
```

`gen-keys` escribe todo en el archivo `signer-keys.offline`, que solo su usuario puede leer. Al `.env` van solo las líneas `OPENEDR_SIGNER_`.

:::danger[Lleve signer-keys.offline a la bóveda y bórrelo del servidor]
Además de las claves que ya fueron al `.env`, `signer-keys.offline` contiene las semillas de las **claves de reserva**, marcadas `# KEEP OFFLINE`. Los agentes ya confían en ellas, y se usan cuando hay que reemplazar una clave de firma. Ese archivo es la única copia de las semillas:

1. Copie `signer-keys.offline` a un gestor de contraseñas u otro almacenamiento fuera del servidor.
2. Compruebe que la copia se abre.
3. Borre el archivo del servidor: `rm signer-keys.offline`.

Guarde también una copia del `.env` en la bóveda. Perder `OPENEDR_MFA_KEY` obliga a todos los usuarios a registrar de nuevo el autenticador.
:::

En producción, fije la imagen del firmador por digest (`SIGNER_IMAGE=ghcr.io/segark-oficial/segark-edr-signer@sha256:…`), que aparece en las notas de cada release.

## 3. Emitir el certificado del gateway y ajustar el `.env` {#certificado}

El script crea una CA propia de la instalación, el certificado del gateway y una clave de reserva, e imprime los dos **pins** (el de la clave principal y el de la reserva). Los comandos siguientes guardan los pins en un archivo y editan las líneas que ya existen en el `.env`:

```bash
./pki/gen-server-cert.sh pki/out edr.suaempresa.com.br > pins.txt
PRIMARY=$(sed -n 's/^spki_pin_primary=//p' pins.txt); RESERVE=$(sed -n 's/^spki_pin_reserve=//p' pins.txt)
sed -i "s|^OPENEDR_PUBLIC_GATEWAY_URL=.*|OPENEDR_PUBLIC_GATEWAY_URL=https://edr.suaempresa.com.br:9080|" .env
sed -i "s|^OPENEDR_SPKI_PINS=.*|OPENEDR_SPKI_PINS=[\"$PRIMARY\",\"$RESERVE\"]|" .env
sed -i "s|^OPENEDR_NGINX_USER=.*|OPENEDR_NGINX_USER=$(id -u):$(id -g)|" .env
```

- Cambie `edr.suaempresa.com.br` por el nombre de su gateway en las dos líneas. Si los agentes también van a llegar por IP, pase la IP como tercer argumento de `gen-server-cert.sh`.
- `OPENEDR_NGINX_USER` hace que nginx se ejecute con su usuario. La clave `pki/out/server.key` tiene permiso `0600`: sin esa línea, en Linux nginx no puede leer la clave y se queda reiniciando.
- El puerto `9080` es el predeterminado. Si quiere que los agentes usen el `443`, decídalo ahora, antes de instalar cualquier agente: vea [Usar el puerto 443](rede/portas-e-firewall.md#porta-443).

:::danger[Guarde la carpeta pki/out]
Los agentes fijan la clave `server.key`. Si se pierde, ningún agente vuelve a conectarse. Copie la carpeta `pki/out` entera a la bóveda, junto con el `.env`. Después, saque del servidor `ca.key` y `reserve.key`: la plataforma solo usa `ca.crt`, `server.crt` y `server.key`. Esos dos vuelven al servidor solo para [renovar el certificado](operacao/certificado.md), que vale 397 días.
:::

## 4. Revisar el `.env` {#4-revisar-o-env}

La mayor parte del `.env` ya está lista. Lo que usted edita:

| Variable | Qué poner |
|---|---|
| `OPENEDR_PUBLIC_GATEWAY_URL` | Dirección que usan los agentes, con el puerto. Completada en el paso 3. |
| `OPENEDR_SPKI_PINS` | Los dos pins del certificado. Completada en el paso 3. |
| `OPENEDR_NGINX_USER` | `uid:gid` del dueño de la carpeta `pki/out`. Completada en el paso 3. |
| `SIGNER_IMAGE` | Imagen del firmador de la versión instalada. Al actualizar, reemplace esta línea, no agregue otra. |
| `OPENEDR_ISOLATION_MANAGEMENT_CIDRS` | Recomendada. Redes desde donde administran los servidores, que siguen accesibles en un host aislado. Ejemplo: `["10.20.0.0/24"]`. |
| `OPENEDR_AGENT_PORT`, `OPENEDR_AGENT_BIND`, `OPENEDR_CONSOLE_PORT`, `OPENEDR_CONSOLE_BIND` | Solo si necesita cambiar los puertos o exponer la consola. Vea [Puertos y firewall](rede/portas-e-firewall.md). |
| `OPENEDR_EDGE_SUBNET` | Solo si el rango predeterminado `172.31.250.0/24` ya se usa en su red. |
| `OPENEDR_AGENT_RELEASE_INDEX_URL`, `OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL` | Déjelas vacías. Solo cambian para las pistas beta o en una red aislada (paso 7). |

No edite a mano las líneas que generaron `gen-secrets` y `gen-keys`: las contraseñas de PostgreSQL y ClickHouse, `OPENEDR_CONSOLE_JWT_SECRET`, `OPENEDR_MFA_KEY`, `OPENEDR_TERMINAL_JWT_*`, `OPENEDR_REVOCATION_AUTHZ_KEY`, `OPENEDR_INTEL_*` y todas las `OPENEDR_SIGNER_*`. El resto del archivo: déjelo como está.

## 5. Levantar la pila y crear el administrador {#5-subir-a-pilha-e-criar-o-administrador}

```bash
docker compose up -d
docker compose run --rm migrate python -m openedr.cli bootstrap \
    --tenant-slug suaempresa --tenant-name "Sua Empresa" --admin-username admin
```

Use el identificador y el nombre de su empresa. `bootstrap` imprime el inicio de sesión del primer administrador, con el formato `<usuario>@<empresa>` (aquí, `admin@suaempresa`), y una **contraseña de un solo uso**. La contraseña se muestra solo esta vez: anótela antes de cerrar la terminal.

No existe cuenta predeterminada. `bootstrap` solo se ejecuta en una plataforma vacía: si ya hay usuarios, se niega.

## 6. Comprobar {#6-conferir}

```bash
docker compose ps                                   # todos "healthy" o "running"
curl -sk https://127.0.0.1:9443/api/health/ready    # API lista
```

![Salida de docker compose ps con todos los servicios sanos](/img/edr/instalacao/compose-ps.png)

Si `nginx` aparece reiniciándose, revise `OPENEDR_NGINX_USER` (paso 3).

## 7. Versiones del agente y contenido de detección {#versoes-do-agente}

No hay nada que configurar. La plataforma descarga los paquetes del agente y el contenido de detección del servidor de distribución de SEGARK (`dl.segark.com`) con la licencia importada en la consola, y verifica cada paquete con las claves de release de SEGARK, que ya vienen en la plataforma.

Sin licencia importada, ningún agente puede registrarse (el registro se rechaza con `409 license_required`) y no se descarga ninguna versión del agente. El orden es:

1. Importar la licencia en el [primer acceso](instalacao/primeiro-acesso.md#licenca).
2. En **Implantação** (Implantación), abrir **Versões, links e opções avançadas de implantação** (versiones, enlaces y opciones avanzadas) y hacer clic en **Sincronizar agora** (Sincronizar ahora), en la tarjeta **Importação automática de versões**. Si no lo hace, la plataforma descarga sola en hasta 1 hora.
3. [Instalar el agente](instalacao/agente-linux.md).

### Pistas beta y red aislada {#rede-isolada}

Solo hay dos alternativas al valor predeterminado. Para recibir las versiones beta, ponga en el `.env`:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=https://dl.segark.com/v1/agent-beta/index.json
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=https://dl.segark.com/v1/content-beta/index.json
```

En un servidor sin acceso a internet, desactive la descarga:

```ini
OPENEDR_AGENT_RELEASE_INDEX_URL=off
OPENEDR_AGENT_RELEASE_CONTENT_INDEX_URL=off
```

Después, en una máquina con internet, descargue los paquetes de versión (`https://dl.segark.com/v1/bundle/<pista>/<release>.tar`) e impórtelos en la consola, en **Administração › Licença** (Administración › Licencia), pestaña **Operações offline** (operaciones offline), tarjeta **Importar pacote de versões (sem internet)**, o por línea de comandos:

```bash
docker compose run --rm -v "$PWD/<archivo>.tar:/tmp/bundle.tar:ro" release-sync \
    python -m openedr.cli release-bundle /tmp/bundle.tar
```

Cada paquete se verifica con las mismas claves de release de SEGARK que se usan en línea. La licencia también se importa offline, en la misma pestaña.

Después de cambiar el `.env`, ejecute `docker compose up -d`.

Siga al [primer acceso](instalacao/primeiro-acesso.md).
