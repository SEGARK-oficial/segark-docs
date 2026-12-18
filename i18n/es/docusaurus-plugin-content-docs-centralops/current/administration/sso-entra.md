---
sidebar_position: 5
title: SSO con Microsoft Entra ID
description: "Configura el inicio de sesión con la cuenta corporativa de Microsoft Entra ID en CentralOps: registro de la app, App Roles mapeados a roles y sincronización de usuarios."
---

# SSO con Microsoft Entra ID

CentralOps permite que tu equipo entre a la plataforma con la **cuenta corporativa de Microsoft** (Microsoft Entra ID), haciendo clic en **"Entrar con Microsoft"** en la pantalla de login. El rol de cada persona (Admin, Engineer, Operator o Viewer) puede definirse automáticamente a partir de Entra, y la cuenta en CentralOps puede crearse en el primer acceso.

Todo lo configura un administrador en dos etapas: primero un registro del lado de Microsoft (en Entra), luego el llenado de una pantalla de configuración dentro de CentralOps.

## Cuándo usar {#quando-usar}

- **Centralizar el acceso del SOC en la identidad corporativa.** En lugar de crear y gestionar usuario/contraseña manualmente para cada analista, el equipo entra con la misma cuenta de Microsoft que ya usa a diario, con MFA y las políticas de Entra aplicadas.
- **Conceder el rol correcto automáticamente.** Al asignar analistas a roles en Entra, el rol correspondiente en CentralOps se aplica en cada login — sin ajuste manual de permisos en la plataforma.
- **Desactivar el acceso junto con el offboarding.** Cuando alguien sale de la empresa y pierde el acceso en Entra, se puede activar la sincronización para que la cuenta también se desactive en CentralOps, cerrando sesiones y tokens.

## Visión general de lo que vas a hacer {#visão-geral-do-que-você-vai-fazer}

1. **En el portal de Entra (lado Microsoft):** registrar CentralOps como aplicación y definir los roles (App Roles).
2. **En CentralOps (por la interfaz):** completar las credenciales y las reglas de roles en **Administración → Configuraciones**, pestaña **Identidad y SSO**.

---

## Paso 1 — Registrar CentralOps en Entra {#passo-1--registrar-o-centralops-no-entra}

Necesitas acceso de administrador en Entra para esta etapa.

1. En el **Entra admin center**, ve a **App registrations → New registration**.
2. Dale un nombre (ej.: `CentralOps`) y elige **Accounts in this organizational directory only** (single-tenant).
3. En **Redirect URI**, elige la plataforma **Web** e indica la dirección de retorno de CentralOps. Termina en `/api/auth/sso/callback` y debe ser **HTTPS** — por ejemplo `https://centralops.suaempresa.com/api/auth/sso/callback`. Esa dirección debe ser exactamente la misma que vas a completar en CentralOps (campo **Redirect URI** del Paso 2).
4. Haz clic en **Register** y anota el **Application (client) ID** y el **Directory (tenant) ID** — los pegarás en CentralOps.
5. Ve a **Certificates & secrets → New client secret**, genera el secreto y **copia el valor de inmediato** (solo aparece una vez).

## Paso 2 — Definir los roles en Entra (App Roles) {#passo-2--definir-os-papéis-no-entra-app-roles}

Los roles controlan lo que cada persona puede hacer en CentralOps. Lo recomendado es crear **App Roles** en Entra (en lugar de grupos), porque llegan de forma limpia y legible en el login.

1. En el registro de la aplicación, ve a **App roles → Create app role** y crea un rol para cada nivel de acceso. Valores sugeridos:

   | Nombre para mostrar | Value (usado en el mapeo) |
   |---|---|
   | CentralOps Admin | `CentralOpsAdmin` |
   | CentralOps Engineer | `CentralOpsEngineer` |
   | CentralOps Operator | `CentralOpsOperator` |
   | CentralOps Viewer | `CentralOpsViewer` |

2. En **Enterprise applications → CentralOps → Users and groups**, asigna cada analista (o un grupo) al rol adecuado. Quien no reciba ningún App Role entra con el **rol predeterminado** que definas en CentralOps.

Guarda los valores de la columna **Value** — los usarás en el mapa de roles del Paso 3.

## Paso 3 — Configurar CentralOps desde la interfaz {#passo-3--configurar-o-centralops-pela-interface}

Como administrador, accede al menú **Administración → Configuraciones** y abre la pestaña **Identidad y SSO**. Completa los campos de abajo y haz clic en **Guardar configuración**. Los cambios rigen desde el próximo login — no es necesario reiniciar nada.

### Campos de la pantalla {#campos-da-tela}

| Campo en la pantalla | Qué informar |
|---|---|
| **Habilitar login vía Microsoft Entra** | Márcalo para mostrar el botón "Entrar con Microsoft" en la pantalla de login. |
| **Tenant ID (Directory)** | El Directory (tenant) ID anotado en el Paso 1. |
| **Client ID (Application)** | El Application (client) ID anotado en el Paso 1. |
| **Client secret** | El valor del secreto generado en el Paso 1. Se guarda cifrado y nunca se muestra de vuelta — déjalo en blanco después para mantener el actual. |
| **Redirect URI** | La misma dirección de retorno registrada en el Paso 1 (HTTPS). |
| **Rol predeterminado** | Rol aplicado cuando la persona no tiene ningún App Role correspondiente (ej.: Viewer). |
| **Dominios de correo permitidos** | Lista de dominios separados por coma que pueden entrar. Déjalo en blanco para aceptar cualquier dominio del tenant. |
| **Mapa de App Roles → rol local** | Vincula cada **Value** de Entra (Paso 2) a un rol de CentralOps. Consulta el ejemplo de abajo. |
| **Alcance global por defecto** | Márcalo para que las cuentas creadas vía SSO vean **todas las organizaciones** — caso típico de un SOC interno que monitorea a todos los clientes. |
| **Aprovisionamiento JIT** | Márcalo para **crear la cuenta en el primer login**. Si lo desmarcas, la cuenta debe existir antes (consulta "Sincronización de usuarios"). |
| **Etiqueta del botón** | Texto mostrado en el botón de la pantalla de login (predeterminado: "Entrar con Microsoft"). |
| **Redirect post-login** | A dónde se lleva a la persona después de entrar (predeterminado: la página de inicio). |

Los campos **Authority** y **Scopes** ya vienen completados con valores predeterminados. Cambia el **Authority** solo en nubes soberanas de Microsoft (US Gov / China); de lo contrario, déjalo como está.

### Ejemplo de mapa de roles {#exemplo-de-mapa-de-papéis}

En el campo **Mapa de App Roles → rol local**, informa un objeto que vincule cada valor de Entra a un rol de CentralOps:

```
{
  "CentralOpsAdmin": "admin",
  "CentralOpsEngineer": "engineer",
  "CentralOpsOperator": "operator",
  "CentralOpsViewer": "viewer"
}
```

### Validar y activar {#validar-e-ativar}

1. Haz clic en **Probar conexión** para verificar que las credenciales sean correctas.
2. Haz clic en **Guardar configuración**.
3. A partir de ahí, la pantalla de login pasa a mostrar el botón **"Entrar con Microsoft"**.

## Cómo se aplican los roles en cada login {#como-os-papéis-são-aplicados-a-cada-login}

- Cuando el **Aprovisionamiento JIT** está activado, la cuenta se crea automáticamente en el primer acceso, sin contraseña — la persona siempre entra por Microsoft.
- En cada login, correo, nombre y rol se **actualizan desde Entra** — Entra es la fuente de la verdad. Si reorganizas roles allí, el cambio se refleja en el próximo acceso.
- Si una persona tiene más de un App Role, vale el de **mayor privilegio**.
- El **alcance global** da visión de todas las organizaciones. Siempre se concede a las cuentas Admin y, si marcas **Alcance global por defecto**, también a las demás cuentas SSO. Para entender los roles en detalle, consulta [Usuarios y roles](./users-and-roles.md).

## Sincronización de usuarios con Entra (opcional) {#sincronização-de-usuários-com-o-entra-opcional}

En la misma pantalla **Identidad y SSO**, la sección **Sincronización de Usuarios (Graph)** permite mantener la lista de usuarios de CentralOps alineada con quienes están asignados a la aplicación en Entra, sin depender solo del login.

| Opción | Qué hace |
|---|---|
| **Sincronización activa** | Activa la sincronización periódica de usuarios asignados a la aplicación en Entra. |
| **Desaprovisionamiento automático** | Cuando alguien deja de estar asignado a la aplicación en Entra, la cuenta se **desactiva** en CentralOps y sus sesiones y tokens se revocan — útil para el offboarding automático. |

Usa esta sección cuando quieras que las entradas y salidas de personas en Entra se reflejen en la plataforma automáticamente, en lugar de depender del próximo login de cada una.

## Seguridad y acceso de emergencia {#segurança-e-acesso-de-emergência}

- **El login local sigue funcionando.** Incluso con el SSO activo, aún es posible entrar con usuario y contraseña. **Mantén al menos un administrador local** para no quedar bloqueado si Entra deja de estar disponible (acceso "break-glass").
- **Offboarding inmediato.** Desactivar una cuenta en la pantalla **Administración → Usuarios** revoca al instante las sesiones y los tokens de API de esa persona — no sobreviven a la desactivación.
- **Conflicto de correo.** Si el correo que viene de Entra ya pertenece a otra cuenta, el login se rechaza en lugar de vincular silenciosamente las cuentas. En ese caso, resuelve la cuenta duplicada manualmente en **Administración → Usuarios**.

## Solución de problemas {#solução-de-problemas}

Cuando algo sale mal, el error aparece de vuelta en la pantalla de login. Usa la tabla de abajo para identificar la causa y dónde corregir — casi todo se resuelve en **Administración → Configuraciones → Identidad y SSO**.

| Qué ocurrió | Causa probable | Qué hacer |
|---|---|---|
| El botón "Entrar con Microsoft" no aparece, o el login no inicia | SSO desactivado o incompleto | Verifica que **Habilitar login vía Microsoft Entra** esté marcado y que Tenant ID, Client ID, Client secret y Redirect URI estén completados. |
| El login falla al contactar a Microsoft | La plataforma no logra alcanzar Entra | Problema de conectividad saliente de la plataforma. Habla con el administrador de la plataforma. |
| Microsoft rechaza el acceso de la persona | La persona no está asignada a la aplicación en Entra | En Entra, confirma que el usuario (o grupo) está asignado a la aplicación y a un App Role. |
| El login expiró a mitad de camino | El flujo tardó demasiado o el navegador perdió la sesión | Pide que lo intente de nuevo. |
| El login se rechaza por validación | Tenant, Client ID o Redirect URI no coinciden | Revisa **Tenant ID**, **Client ID** y **Redirect URI** en la pantalla de configuración — el Redirect URI debe ser idéntico al de Entra. |
| "Dominio no permitido" | El correo está fuera de la lista de dominios | Ajusta **Dominios de correo permitidos** (o déjalo en blanco para aceptar cualquier dominio del tenant). |
| "Correo ya en uso" | El correo ya pertenece a otra cuenta | Resuelve la cuenta duplicada en **Administración → Usuarios**. |
| "Cuenta no aprovisionada" | El JIT está desactivado y la cuenta no existe | Activa **Aprovisionamiento JIT** o crea la cuenta antes en **Administración → Usuarios**. |
| "Cuenta desactivada" | La cuenta fue desactivada en CentralOps | Reactiva a la persona en **Administración → Usuarios**. |

## Próximos pasos {#próximos-passos}

- Entender los niveles de acceso y el alcance global en detalle: [Usuarios y roles](./users-and-roles.md).
- Gestionar personas y cuentas: menú **Administración → Usuarios**.
