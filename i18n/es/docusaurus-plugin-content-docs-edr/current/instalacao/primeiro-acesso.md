---
title: Primer acceso
sidebar_position: 2
description: Entrar en la consola, activar el MFA, importar la licencia y revisar la configuración de seguridad.
---

# Primer acceso a la consola

## 1. Entrar y cambiar la contraseña

Abra `https://<servidor>:9443` (o el túnel SSH, vea [Puertos y firewall](rede/portas-e-firewall.md#acesso-ao-console)) y entre con `admin@suaempresa` y la contraseña de un solo uso. La consola pide una contraseña nueva antes de cualquier otra cosa.

![Pantalla de inicio de sesión de la consola](/img/edr/primeiro-acesso/login.png)

## 2. Registrar el autenticador (MFA)

Justo después del cambio de contraseña, la consola exige registrar el segundo factor antes de abrir cualquier otra pantalla. La verificación en dos pasos con app autenticadora (TOTP) es obligatoria para todos los usuarios. Escanee el código QR con su aplicación y confirme con un código.

Después, la consola muestra los **códigos de recuperación**, una sola vez. Cada código reemplaza una vez el código de la aplicación, si pierde el teléfono. Guárdelos en un gestor de contraseñas antes de hacer clic en **Concluir**.

![Registro del autenticador con el código QR](/img/edr/primeiro-acesso/mfa.png)

## 3. Importar la licencia

En **Administración › Licencia**, pegue la licencia generada en el portal de SEGARK o suba el archivo de licencia offline. La licencia se verifica localmente, sin acceso a internet.

![Pantalla de licencia con los agentes usados y disponibles](/img/edr/primeiro-acesso/licenca.png)

## 4. Revisar la seguridad de la organización

En **Configuración › Seguridad de la organización** los valores predeterminados ya son seguros:

| Configuración | Predeterminado |
|---|---|
| MFA | Obligatorio para todos |
| Sesión de la consola | Termina tras 30 minutos sin uso y 8 horas después del inicio de sesión |
| Tokens de registro de agentes | Valen como máximo 90 días |

Relajar cualquiera de ellas exige una justificación, que queda registrada en la auditoría.

## 5. Invitar al equipo

Cree los usuarios y dé a cada uno el rol mínimo que le permita hacer su trabajo. Vea [Usuarios y MFA](operacao/usuarios-e-mfa.md).

Siguiente paso: [instalar el agente](instalacao/agente-linux.md).
