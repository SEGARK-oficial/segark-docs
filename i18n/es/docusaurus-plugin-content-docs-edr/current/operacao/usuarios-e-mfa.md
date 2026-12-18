---
title: Usuarios y MFA
sidebar_position: 8
description: Roles de la consola de SEGARK EDR, creación de usuarios con contraseña temporal, MFA obligatorio y cómo restablecer la contraseña o el autenticador de quien perdió el acceso.
---

# Usuarios, roles y MFA

## Roles {#papéis}

Del menor al mayor:

| Rol | Puede |
|---|---|
| **Lector** | Ver alertas, dispositivos e informes |
| **Analista** | Todo lo del lector, más triaje de alertas y Live Query |
| **Respondedor** | Todo lo del analista, más acciones de respuesta y Live Response |
| **Administrador** | Todo, más políticas, usuarios, licencia y configuraciones |

## Inicios de sesión {#logins}

Los inicios de sesión siguen el formato `<usuário>@<empresa>`, por ejemplo `ana@suaempresa`. Al crear un usuario, escribe solo la primera parte: la consola agrega `@<empresa>`.

El primer administrador se crea en la [instalación](instalacao/plataforma.md) mediante `bootstrap`, que imprime el inicio de sesión y una contraseña de un solo uso, mostrada una única vez. `bootstrap` solo se ejecuta en una plataforma sin usuarios, y no existe una cuenta predeterminada. Los demás usuarios se crean en la consola.

## Crear un usuario {#criar-um-usuário}

1. En **Administración › Usuarios**, haz clic en **Nuevo usuario**.
2. Completa el usuario y el rol. El nombre completo y el correo electrónico son opcionales.
3. Haz clic en **Crear usuario**. La consola muestra una **contraseña temporal** una sola vez.
4. Entrega la contraseña a la persona por un canal seguro. No hay invitación por correo electrónico.

En el primer acceso, la persona cambia la contraseña y registra el autenticador.

Mantén al menos **dos administradores**. Si el único administrador pierde la contraseña o el autenticador, no queda nadie para restablecerlos desde la consola.

## Restablecer la contraseña o el MFA {#redefinir-senha-ou-mfa}

En la lista de **Administración › Usuarios**, cada cuenta tiene dos botones:

- **Restablecer contraseña**: genera una nueva contraseña temporal, mostrada una vez, y cierra las sesiones de la persona. Ella cambia la contraseña en el siguiente acceso.
- **Restablecer MFA**: invalida el autenticador y los códigos de recuperación de la persona y cierra sus sesiones. En el siguiente inicio de sesión, entra con la contraseña y registra un autenticador nuevo. Úsalo cuando alguien pierda el celular sin tener los códigos de recuperación.

Quien restablece el MFA de una persona pasa a contar como emisor de su credencial. A partir de ese momento, esa persona no puede aprobar las acciones ni las versiones de política solicitadas por quien hizo el restablecimiento (regla de los cuatro ojos).

## MFA {#mfa}

El MFA mediante app autenticador es obligatorio para todos de forma predeterminada. La regla se encuentra en **Configuraciones › Seguridad de la organización**.

El inicio de sesión único (SSO) aún no está disponible.
