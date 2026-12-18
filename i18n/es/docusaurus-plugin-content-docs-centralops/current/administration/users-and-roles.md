---
sidebar_position: 1
title: Usuarios y roles
description: Crea cuentas, asigna los roles Viewer, Operator, Engineer o Admin, restablece contraseñas y desactiva usuarios en CentralOps, revocando sesiones y tokens de API.
---

# Usuarios y roles

Crea cuentas, asigna roles, restablece contraseñas y desactiva usuarios, todo desde la interfaz de CentralOps, en la pantalla **Administración → Usuarios**.

**Público**: solo administradores de la plataforma.

## Cuándo usarla {#quando-usar}

- **Onboarding de un nuevo analista**: un analista entró al equipo de SOC y necesita acceso a CentralOps desde el primer día, con el rol adecuado para lo que va a hacer.
- **Offboarding inmediato**: un colaborador salió de la empresa y necesitas cortar el acceso al instante, revocando las sesiones abiertas y los tokens de API activos.
- **Ajuste de privilegio**: un operador demostró competencia en normalización y va a pasar a editar mapeos; necesitas promover su rol de Operator a Engineer.

## Acceder a la administración de usuarios {#acessar-a-administração-de-usuários}

Ve al menú **Administración → Usuarios**.

## La pantalla de usuarios {#a-tela-de-usuários}

La lista muestra una tabla con:

| Columna | Descripción |
|--------|-----------|
| Email | Dirección usada para iniciar sesión. |
| Rol | Viewer, Operator, Engineer o Admin. |
| Organización | La organización a la que pertenece el usuario. |
| Estado | Activo o desactivado. |
| Último login | Fecha y hora del último acceso, o "nunca". |
| Acciones | Editar, restablecer contraseña, desactivar. |

## Crear un nuevo usuario {#criar-um-novo-usuário}

### Paso 1: abrir el formulario de nuevo usuario {#passo-1-abrir-o-formulário-de-novo-usuário}

En la pantalla **Administración → Usuarios**, haz clic en el botón para agregar un nuevo usuario.

### Paso 2: completar los datos {#passo-2-preencher-os-dados}

Indica:

- **Email**: dirección de inicio de sesión del usuario (por ejemplo, `nome@empresa.com`).
- **Rol**: elige en el selector (Viewer, Operator, Engineer o Admin).
- **Organización**: deja la predeterminada o selecciona otra organización.

La plataforma genera automáticamente una contraseña inicial aleatoria. Se muestra una sola vez: anótala o cópiala si vas a compartirla directamente.

### Paso 3: crear y compartir el acceso {#passo-3-criar-e-compartilhar-o-acesso}

1. Confirma la creación del usuario.
2. La plataforma genera un **enlace de restablecimiento de contraseña**.
3. Copia ese enlace.
4. Compártelo con el nuevo usuario por el canal que prefieras (correo, mensaje, etc.).
5. Al abrir el enlace, el usuario define su propia contraseña.

#### Cuando el envío de correo está configurado {#quando-o-envio-de-e-mail-está-configurado}

Si la plataforma está configurada para enviar correos, envía el enlace de restablecimiento automáticamente al nuevo usuario: no necesitas compartirlo manualmente.

> La configuración del envío de correo la define el equipo de infraestructura en el momento del despliegue. Si necesitas habilitarla o cambiarla, habla con el administrador de la plataforma.

## Cambiar el rol de un usuario {#alterar-o-papel-de-um-usuário}

1. Localiza al usuario en la lista (usa el campo de búsqueda por email en la parte superior).
2. Abre las **acciones** de la fila del usuario y elige editar el rol.
3. Selecciona el nuevo rol: Viewer, Operator, Engineer o Admin.
4. Guarda.

**Cómo entra en vigor el cambio:**

- El nuevo rol pasa a valer en cuanto el usuario haga cualquier nueva acción en la plataforma.
- La sesión actual del usuario no se interrumpe: no se le cierra la sesión. Los nuevos permisos ya se aplican a la próxima acción que realice.

## Restablecer la contraseña de un usuario {#resetar-a-senha-de-um-usuário}

Úsalo cuando el usuario olvide la contraseña o necesite cambiarla.

1. Abre las **acciones** de la fila del usuario y elige restablecer la contraseña.
2. La plataforma genera un enlace de restablecimiento.
3. Copia el enlace y compártelo con el usuario.
4. Al abrir el enlace, el usuario define una nueva contraseña.

El enlace de restablecimiento tiene validez limitada (por defecto, **1 hora**). Si vence, basta generar uno nuevo con la misma acción.

> El tiempo de validez del enlace lo define el equipo de infraestructura en el momento del despliegue. Si necesitas cambiarlo, habla con el administrador de la plataforma.

## Desactivar un usuario {#desativar-um-usuário}

Úsalo cuando alguien salga de la empresa o pierda el derecho de acceso.

1. Abre las **acciones** de la fila del usuario y elige desactivar.
2. Confirma en el mensaje de aviso ("el usuario ya no podrá iniciar sesión").

**Qué ocurre al desactivar:**

- Las sesiones activas del usuario se cierran de inmediato.
- El usuario ya no puede iniciar sesión.
- El historial de auditoría de sus acciones se conserva.
- Los **Tokens de API** del usuario también se revocan al instante: no siguen siendo válidos después de la desactivación.

### Reactivar un usuario {#reativar-um-usuário}

Si la persona vuelve:

1. Abre las **acciones** de la fila del usuario y elige activar.
2. El usuario vuelve a poder iniciar sesión.

## Roles y permisos {#papéis-e-permissões}

Para la matriz completa de permisos, consulta [Roles y permisos (RBAC)](../concepts/rbac.md).

Resumen:

| Rol | Qué puede hacer |
|-------|------------------|
| **Viewer** | Lee eventos ya entregados, pero no ejecuta búsqueda EN VIVO en la fuente. Consulta alertas e investigaciones en modo lectura. |
| **Operator** | Ejecuta query/hunt EN VIVO; descarta/reprocesa cuarentena; pausa integraciones. |
| **Engineer** | Todo lo del Operator, más: guarda queries, crea programaciones y edita mapeos. |
| **Admin** | Todo, más: bloquea IP/hash, crea destinos/enrutamiento, gestiona usuarios y organizaciones. |

## Buenas prácticas {#boas-práticas}

### Mínimo privilegio posible {#menor-privilégio-possível}

- Comienza a un nuevo colaborador como **Viewer** u **Operator**.
- Promuévelo a **Engineer** después de que demuestre dominio de las tareas de normalización.
- Reserva **Admin** solo para quien es responsable de infraestructura y compliance.

### Entrada y salida de personas {#entrada-e-saída-de-pessoas}

- **Entrada**: crea la cuenta el primer día y comparte el enlace de restablecimiento de contraseña.
- **Salida**: desactiva la cuenta en cuanto se confirme la salida: esto cierra las sesiones y revoca los Tokens de API de inmediato.
- **Revisión periódica**: cada 90 días, por ejemplo, verifica si hay cuentas inactivas que se puedan eliminar.

### Contraseñas {#senhas}

- Un restablecimiento ocasional desde la interfaz es suficiente para el día a día.
- Las contraseñas las almacena de forma segura la plataforma.

## Cuentas vía SSO (Microsoft Entra) {#contas-via-sso-microsoft-entra}

Si la plataforma está integrada con el [SSO con Microsoft Entra](./sso-entra.md), los usuarios federados entran sin necesidad de una contraseña local.

**Características:**

- **Sin contraseña local**: la cuenta puede crearse automáticamente en el primer inicio de sesión del usuario, cuando esa creación automática esté habilitada.
- **Rol sincronizado en cada login**: el rol del usuario viene de Entra, que es la fuente de la verdad: se reconcilia en cada acceso.
- **Acceso global a varias organizaciones**: los administradores pueden configurar cuentas SSO para tener acceso a múltiples organizaciones (útil para un SOC interno que monitorea a varios clientes). Consulta la página de [SSO con Microsoft Entra](./sso-entra.md) para los detalles.
- **Salida vía Entra**: desactivar al usuario en Entra bloquea el inicio de sesión en CentralOps; desactivar la cuenta en CentralOps revoca los Tokens de API y las sesiones.

## Limitaciones {#limitações}

- **Sin delegación**: un Admin no puede delegar la gestión de usuarios a otro Admin.

## Próximos pasos {#próximos-passos}

- **¿Configurar el inicio de sesión con Entra?** Mira [SSO con Microsoft Entra](./sso-entra.md).
- **¿Crear una organización separada para un cliente?** Mira [Organizaciones](./organizations.md).
- **¿Gestionar las credenciales de integraciones?** Mira [Integraciones](./platform-config.md).
- **¿Auditar quién accedió a qué?** Mira [Historial y auditoría](../operations/history-audit.md).
