---
title: Primer acceso · SEGARK EDR
sidebar_label: Primer acceso
sidebar_position: 2
description: "Primer acceso a la consola de SEGARK EDR: cambia la contraseña, registra el MFA, importa la licencia, revisa la seguridad y crea los usuarios del equipo."
---

# Primer acceso a la consola

La consola está en portugués. Los nombres de pantalla aparecen tal como en la consola, con la traducción.

## 1. Entrar y cambiar la contraseña {#1-entrar-e-trocar-a-senha}

Abra `https://<servidor>:9443` (o el túnel SSH, vea [Puertos y firewall](rede/portas-e-firewall.md#acesso-ao-console)) y entre con el inicio de sesión y la contraseña de un solo uso que imprimió `bootstrap`. El inicio de sesión tiene el formato `<usuario>@<empresa>`, por ejemplo `admin@suaempresa`. La consola pide una contraseña nueva antes de cualquier otra cosa.

La contraseña de un solo uso no se vuelve a mostrar, y `bootstrap` se niega a ejecutarse cuando ya existe un usuario. No existe cuenta predeterminada. Después de entrar, cree un segundo administrador (paso 5).

![Pantalla de inicio de sesión de la consola](/img/edr/primeiro-acesso/login.png)

### Aviso de certificado en el navegador {#aviso-de-certificado-no-navegador}

La consola usa un certificado emitido por la CA propia de la instalación, creada en el paso 3 de la [instalación](instalacao/plataforma.md). El navegador no conoce esa CA y, en el primer acceso, avisa que la conexión no es de confianza. Elija una opción:

- **Importar la CA**: copie `deploy/pki/out/ca.crt` del servidor a su equipo e impórtelo como autoridad de confianza en el sistema o en el navegador. El aviso desaparece cuando abre la consola por el nombre del certificado (`https://edr.suaempresa.com.br:9443`).
- **Aceptar el aviso**: continúe al sitio. Es el camino habitual por el túnel SSH, porque `localhost` no es el nombre del certificado y el aviso aparece aunque la CA esté importada.

Nunca copie `ca.key`: solo `ca.crt` es público.

## 2. Registrar el autenticador (MFA) {#2-cadastrar-o-autenticador-mfa}

Justo después del cambio de contraseña, la consola exige registrar el segundo factor antes de abrir cualquier otra pantalla. La verificación en dos pasos con app autenticadora (TOTP) es obligatoria para todos los usuarios. Escanee el código QR con su aplicación y confirme con un código.

Después, la consola muestra los **códigos de recuperación**, una sola vez. Cada código reemplaza una vez el código de la aplicación, si pierde el teléfono. Guárdelos en un gestor de contraseñas antes de hacer clic en **Concluir**.

![Registro del autenticador con el código QR](/img/edr/primeiro-acesso/mfa.png)

## 3. Importar la licencia {#licenca}

En **Administração › Licença** (Administración › Licencia), pegue la licencia generada en el portal de SEGARK. Sin acceso a internet, use la pestaña **Operações offline** (operaciones offline) para pedir e importar el paquete de licencia. La licencia se verifica localmente.

Las nuevas activaciones habilitan la sincronización por defecto. El servidor registra la instalación en la cuenta de la licencia, verifica el paquete recibido y envía recuentos firmados de endpoints al activar y cada 6 horas. Consulta la confirmación en **Licencia** y la medición en **Portal → EDR → Uso**. Puedes enviar archivos en entornos aislados.

Para bloquear la sincronización de licencias, define `OPENEDR_LICENSE_SYNC_ENABLED=false` antes de iniciar el servidor o desmarca la opción antes de activar. Configura por separado la distribución de versiones del agente y los demás servicios externos.

![Pantalla de licencia con los agentes usados y disponibles](/img/edr/primeiro-acesso/licenca.png)

Hágalo antes de instalar cualquier agente. Sin licencia, el registro de agentes se rechaza (`409 license_required`) y la plataforma no descarga ninguna versión del agente. Con la licencia importada:

1. En **Implantação** (Implantación), abra **Versões, links e opções avançadas de implantação** (versiones, enlaces y opciones avanzadas) y haga clic en **Sincronizar agora** (Sincronizar ahora), en la tarjeta **Importação automática de versões**. Si no lo hace, la plataforma descarga las versiones sola en hasta 1 hora.
2. En el mismo lugar, revise la tarjeta **Versões do agente** (versiones del agente): debe aparecer al menos una versión.

No hay dirección de descarga que configurar: las versiones vienen del servidor de distribución de SEGARK con su licencia ([detalles](instalacao/plataforma.md#versoes-do-agente)).

## 4. Revisar la seguridad de la organización {#4-revisar-a-segurança-da-organização}

En **Configurações › Segurança da organização** (Configuración › Seguridad de la organización) los valores predeterminados ya son seguros:

| Configuración | Predeterminado |
|---|---|
| MFA | Obligatorio para todos |
| Sesión de la consola | Termina tras 30 minutos sin uso y 8 horas después del inicio de sesión |
| Tokens de registro de agentes | Valen como máximo 90 días |

Relajar cualquiera de ellas exige una justificación, que queda registrada en la auditoría.

## 5. Crear los usuarios del equipo {#5-criar-os-usuários-da-equipe}

En **Administração › Usuários** (Administración › Usuarios), haga clic en **Novo usuário** (Nuevo usuario). La consola muestra una contraseña temporal una sola vez: entréguela a la persona por un canal seguro. No hay invitación por correo electrónico. En el primer acceso, la persona cambia la contraseña y registra el autenticador.

Cree al menos un **segundo administrador**. Si el único administrador pierde el acceso, nadie puede restablecer su contraseña ni su MFA.

Dé a cada persona el rol mínimo que le permita hacer su trabajo. Vea [Usuarios y MFA](operacao/usuarios-e-mfa.md).

Siguiente paso: [instalar el agente](instalacao/agente-linux.md).
