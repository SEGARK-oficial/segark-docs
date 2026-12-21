---
sidebar_position: 2
title: Actualización a Enterprise
description: Paso a paso para activar la edición Enterprise — desde la suscripción hasta el producto en ejecución con las funcionalidades MSSP, sin reinstalar.
---

# Actualización a Enterprise

Activar la edición Enterprise **no reinstala** CentralOps. Cambias las imágenes
Community por las imágenes Enterprise (el mismo producto, con los módulos de pago
compilados) y proporcionas tu **licencia**. Sin una licencia válida, las funciones
Enterprise quedan bloqueadas (la imagen sigue ejecutándose como Community) — así que el
upgrade y el downgrade son reversibles.

:::note[Cambiar de edición ≠ cambiar de versión]

Esta página trata de **cambiar de edición** (Community → Enterprise). Para actualizar de
una **versión** a la más reciente (p. ej. `1.1.0` → `1.2.0`), consulta
**[Actualizar de versión](../deployment/upgrading.md)**.

:::

## Lo que vas a necesitar {#o-que-você-vai-precisar}

La licencia viene en **dos archivos**, y ambos son obligatorios:

| Archivo | Qué es | Adónde va |
|---|---|---|
| `segark-pipeline-license-<kid>.jwt` | El **token** firmado (EdDSA) de tu licencia. | `CENTRALOPS_LICENSE_TOKEN` (o la pantalla **Configuración → Licencia**). |
| `key.prod.pem` | La clave **pública** que el producto usa para **verificar** el token offline. | Un directorio apuntado por `CENTRALOPS_LICENSE_KEYS_DIR`. |

:::warning[Sin la clave pública, la licencia no se activa]

El token solo **no basta**: sin el `key.prod.pem` en el keyring, el producto no puede
verificar la firma y responde `unknown key id: 'key.prod'` — quedándose en Community por
diseño. Descarga siempre **los dos** archivos.

:::

## Visión general {#visão-geral}

```text
  Portal segark.com          Registry                    Ejecutar
 ┌───────────────────┐      ┌────────────────┐      ┌──────────────────────────┐
 │ página License:   │ ───▶ │ docker login → │ ───▶ │ subir imágenes EE con    │
 │ token + key.pem   │      │ pull imágenes  │      │ token + keyring montado  │
 └───────────────────┘      └────────────────┘      └───────────┬──────────────┘
                                                                ▼
                                                    edition=enterprise ✅
```

## Sincronización de licencia y uso

**Sincronizar la licencia con el portal SEGARK** viene marcada en las nuevas activaciones. El servidor vincula la instalación con la cuenta de la licencia y envía la licencia, un identificador, la clave pública y los totales de organizaciones y cuentas activas y de cuentas con acceso en los últimos 30 días. Consulta la primera confirmación en **Licencias** y la medición en **Portal → Pipeline → Licencia**. La validación se repite cada 6 horas.

En una red aislada define `CENTRALOPS_LICENSE_SYNC_ENABLED=false` en la API y los workers antes de iniciar o desmarca la opción antes de activar. Usa el token firmado y la clave pública locales. Sin conexión, el portal no recibe mediciones. Las instalaciones existentes mantienen el modo local al actualizarse.

## 1. Descarga la licencia en el portal {#1-baixe-a-licença-no-portal}

1. Suscríbete a un plan en el portal (**segark.com**). La licencia se emite para tu cuenta.
2. Inicia sesión en el portal y abre la página **License**.
3. Descarga los dos archivos:
   - **Download token (.jwt)** — el token firmado de la licencia.
   - **Download key (key.prod.pem)** — la clave pública del keyring.

La propia página muestra el resumen de activación ("How to activate") con estos pasos.

## 2. Autentícate en el registry {#2-autentique-no-registry}

Las imágenes Enterprise están en el registro de SEGARK: `registry.segark.com/centralops-ee` (API/workers) y
`registry.segark.com/centralops-ee-frontend` (frontend). El acceso depende de la **licencia** de tu organización:

1. En el portal, abre **Pipeline → Instalar → Registro de imágenes** y haz clic en **Generar credencial**. Crea una
   por servidor; puedes revocar cualquiera en cualquier momento.
2. Copia el usuario (`segark_reg_…`) y la contraseña. La contraseña se muestra **una sola vez**.
3. Inicia sesión. La contraseña va por stdin para que no quede en el historial del shell:

```bash
docker login registry.segark.com -u "segark_reg_…" --password-stdin
# pega la contraseña y pulsa Ctrl-D
```

El pull funciona mientras la licencia de Pipeline esté activa. Las capas de las imágenes se descargan directamente
del Object Storage de Oracle (`*.compat.objectstorage.sa-vinhedo-1.oraclecloud.com`). Si la salida del servidor
pasa por un firewall, permite ese destino además de `registry.segark.com`.

:::note[Credencial antigua de GHCR]

Si recibiste una credencial para `ghcr.io/segark-oficial/…`, sigue funcionando durante la migración. Cambia a
`registry.segark.com` con los pasos de arriba; la credencial antigua se desactivará.

:::

:::info[Seguridad]

La credencial de pull solo controla la **descarga** de la imagen. La activación real de
las funcionalidades es la **licencia**, verificada offline dentro del producto.

:::

## 3. Arranca con las imágenes Enterprise {#3-suba-com-as-imagens-enterprise}

En `registry.segark.com` solo existe la tag inmutable `vX.Y.Z-ee.<sha>` (p. ej. `v1.0.1-ee.2e8917d`), y solo
de las 3 versiones más recientes: usa la que recomienda el portal.

### Docker Compose {#docker-compose}

Coloca la clave pública junto a los archivos compose y configura el `compose/.env`:

```bash
mkdir -p compose/license-keys
cp ~/Downloads/key.prod.pem compose/license-keys/
```

En `compose/.env`, agrega:

```dotenv
CENTRALOPS_LICENSE_TOKEN=<contenido del archivo .jwt>
LICENSE_KEYS_DIR=./license-keys
CENTRALOPS_EE_IMAGE=registry.segark.com/centralops-ee:v1.0.1-ee.2e8917d
CENTRALOPS_WEB_EE_IMAGE=registry.segark.com/centralops-ee-frontend:v1.0.1-ee.2e8917d
```

Y levanta el CE + la overlay Enterprise (desde la raíz del proyecto):

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml pull
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml up -d
```

:::warning[La overlay Enterprise no es permanente ("sticky")]

Compose solo aplica el `docker-compose.ee.yml` cuando se pasa con `-f` — y eso vale
para **todo comando futuro**. Un `docker compose up -d` (o `pull`, o cualquier
recreación) solo con el archivo base **degrada la stack a Community silenciosamente**:
la imagen vuelve a ser la CE, el mount del keyring desaparece y la siguiente activación
falla con `unknown key id`. Para hacer la overlay permanente, define en `compose/.env`:

```dotenv
COMPOSE_FILE=docker-compose.yml:docker-compose.ee.yml
```

Con eso, un simple `docker compose up -d` (ejecutado desde dentro de `compose/`, sin
`-f`) ya aplica la overlay, y los comandos de día 2 no degradan la stack.

:::

:::tip[¿Prefieres activar por la interfaz?]

Con el `key.prod.pem` montado (el `LICENSE_KEYS_DIR` de arriba), puedes dejar fuera el
`CENTRALOPS_LICENSE_TOKEN` y pegar el token en la pantalla
**Configuración → Licencia** del producto, como administrador. La licencia queda
guardada (cifrada) en la base de datos y sobrevive a los reinicios.

La pantalla de Licencia también existe — y acepta el paste — en una stack Community
levantada **sin** la overlay; en ese caso el keyring del contenedor está vacío y la
activación falla exactamente con `unknown key id: 'key.prod'`. Antes de pegar, confirma
que la clave está visible dentro del contenedor:

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml \
  exec centralops ls /licensing
# key.prod.pem
```

:::

### Kubernetes (Helm) {#kubernetes-helm}

Crea el secret de pull de las imágenes (el chart usa `ghcr-secret` por defecto) y haz el
upgrade apuntando imágenes, token y keyring:

```bash
kubectl -n centralops create secret docker-registry ghcr-secret \
  --docker-server=registry.segark.com \
  --docker-username="segark_reg_…" \
  --docker-password="<password de la credencial>"

helm upgrade centralops kubernetes/helm/centralops -n centralops \
  --set image.repository=registry.segark.com/centralops-ee \
  --set image.tag=v1.0.1-ee.2e8917d \
  --set frontendImage.repository=registry.segark.com/centralops-ee-frontend \
  --set frontendImage.tag=v1.0.1-ee.2e8917d \
  --set secrets.licenseToken="<contenido del archivo .jwt>" \
  --set-file "secrets.licenseKeyring.key\.prod\.pem=./key.prod.pem" \
  -f values.override.yaml
```

El chart monta el keyring en todos los pods y define `CENTRALOPS_LICENSE_KEYS_DIR`
automáticamente. Para GitOps/ExternalSecrets, usa `secrets.existingSecret` y
`secrets.existingLicenseKeyring` en lugar de los valores inline.

## 4. Verifica {#4-verifique}

En el arranque, la API registra la edición resuelta:

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml \
  logs centralops | grep edition=
# edition=enterprise plan=mssp features=3
```

También puedes comprobarlo en la interfaz, en **Configuración → Licencia** (muestra la
edición, el plan y las funcionalidades activas).

Si aparece **`edition=community`**, la licencia no se encontró o no pudo verificarse:

- **`unknown key id: 'key.prod'`** — el keyring que **ve el contenedor** está vacío o
  no contiene el `key.prod.pem`. Sigue el paso a paso de abajo.
- **Token ausente/expirado** — comprueba el `CENTRALOPS_LICENSE_TOKEN` (o reactívalo por
  la pantalla de Licencia) y la validez en el portal.

Una instalación Enterprise cuya licencia **no cubre una funcionalidad** (un plan que no
la incluye, una licencia ausente o expirada más allá del período de tolerancia) rechaza
la acción correspondiente con el estado **`license_required`** — por ejemplo, al
sincronizar los tenants de un partner. En ese caso la solución no es el keyring:
comprueba el plan y la validez en **Configuración → Licencia** o en el portal.

### Corrigiendo `unknown key id` {#corrigindo-unknown-key-id}

La causa dominante es el **keyring vacío dentro del contenedor** — en general porque la
stack se levantó (o se recreó) **sin la overlay Enterprise**. El `key.prod.pem` puede
estar perfecto en el host y aun así nunca llegar al contenedor. Diagnostica de dentro
hacia fuera:

**1. Imagen y mount** — ¿el contenedor de la API usa la imagen EE y tiene el mount
`/licensing`?

```bash
docker inspect --format '{{.Config.Image}} {{json .Mounts}}' \
  $(docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml ps -q centralops)
```

**2. Lo que ve el proceso** — la variable y el directorio dentro del contenedor:

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml \
  exec centralops sh -c 'echo $CENTRALOPS_LICENSE_KEYS_DIR; ls -la /licensing'
```

**3. Permisos** — la API corre como uid `10001`: el `.pem` debe ser legible por ella
(archivo `0644`, directorio `0755`). Un `key.prod.pem` con `0600 root:root` se ignora
en silencio.

**4. Logs del keyring** — el arranque registra lo que se cargó (o no):

```bash
docker compose -f compose/docker-compose.yml -f compose/docker-compose.ee.yml \
  logs centralops | grep -iE 'skipping|license keyring'
```

Si falta el mount o la variable, **recrea** los contenedores con los dos `-f`
(`up -d`) — `docker compose restart` **no** aplica mounts ni variables de entorno
nuevas. Con el keyring corregido, pega el token de nuevo en la pantalla de Licencia
**sin reiniciar nada**: el keyring se relee en cada activación (y en cada refresh
periódico). En Helm, comprueba el `secrets.licenseKeyring` y el mount `/licensing` en
los pods.

## Downgrade {#downgrade}

Vuelve a las imágenes Community (o quita el `CENTRALOPS_LICENSE_TOKEN`) y levanta de
nuevo — la plataforma cae a Community por diseño, sin perder datos.

## ¿Necesitas ayuda? {#precisa-de-ajuda}

Habla con **support@segark.com**.
