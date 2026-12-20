---
sidebar_position: 2
title: Primer inicio de sesión · CentralOps
sidebar_label: Primer inicio de sesión
description: Entra a CentralOps por primera vez, crea la cuenta de administrador inicial, conoce el menú y da acceso al equipo de SOC con el rol correcto para cada persona.
---

# Primer inicio de sesión

Esta página muestra cómo entrar a CentralOps por primera vez, crear la cuenta de administrador inicial y dar acceso al resto del equipo. Todo se hace desde la interfaz web: no necesitas terminal ni configuración técnica.

## Cuándo usar {#quando-usar}

- **Primer acceso a la plataforma**: la instalación acaba de entregarse y nadie ha iniciado sesión todavía.
- **Armando el equipo de SOC**: eres el administrador y necesitas crear cuentas para analistas, operadores e ingenieros.
- **Delegando acceso con el nivel correcto**: quieres darle a cada persona solo lo que necesita (por ejemplo, un guardia que puede pausar integraciones, pero no puede editar mapeos ni crear destinos).

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

CentralOps se accede 100% por el navegador. La instalación y la infraestructura son responsabilidad del equipo que opera el entorno: recibes la plataforma ya en línea y solo necesitas la dirección de acceso.

| Elemento | Dónde obtenerlo |
|------|-----------|
| Dirección (URL) de la plataforma | Con el administrador de infraestructura. |
| Tus credenciales | Definidas por ti en el primer acceso (admin inicial), o creadas por el administrador en **Administración → Usuarios**. |
| Un navegador actualizado | Chrome, Edge o Firefox recientes. |

:::info
CentralOps usa **HTTPS**. Accede siempre a la dirección que empieza con `https://`. La URL, el uso de HTTPS y el certificado los define el equipo de infraestructura al momento del deploy.
:::

## Crear la primera cuenta (administrador) {#criar-a-primeira-conta-administrador}

Cuando la plataforma todavía no tiene ningún usuario, la propia pantalla de login entra en modo de configuración inicial y pide crear la cuenta de **administrador**. No existe usuario ni contraseña de fábrica, y no hay una URL de setup separada: es la misma pantalla.

![Pantalla de login de CentralOps](/img/centralops/console/console-login.png)

1. Abre la dirección de la plataforma en el navegador.
2. La pantalla indica que no existe ningún usuario e invita a crear la cuenta de administrador.
3. Completa los datos:
   - **Nombre para mostrar**: cómo aparece tu nombre en la consola.
   - **Usuario**: el nombre de login. Es un **nombre de usuario**, no un correo electrónico. `admin` es una opción común.
   - **Contraseña**: mínimo **10 caracteres**. No se exige mayúscula, número ni símbolo, lo que hace que una frase larga sea la opción más segura y más fácil de recordar.
4. Confirma.

Entras a la plataforma **de inmediato**, sin necesidad de iniciar sesión otra vez: la creación de la cuenta ya abre la sesión.

:::warning
La creación del primer administrador está abierta a quien alcance el puerto de la aplicación. El único candado es que todavía no exista ningún usuario. Entre el momento en que levantas la plataforma y el momento en que creas esa cuenta, cualquier persona con acceso de red a la dirección puede reclamar el administrador global. Haz este paso justo después del deploy y no expongas el puerto a internet antes de hacerlo.
:::

A partir de ahí, **las cuentas nuevas solo pueden ser creadas por un administrador** dentro de la plataforma (consulta [Crear la segunda cuenta](#criar-a-segunda-conta-por-exemplo-um-operador) más abajo).

## Si no logras entrar {#se-você-não-conseguir-entrar}

| Síntoma | Qué hacer |
|---------|-------------|
| **La página no abre o aparece "no se pudo conectar"** | Confirma que escribiste la dirección exacta que te dio el administrador, empezando con `https://`. Si aun así no abre, la plataforma puede estar fuera de línea. Avisa al administrador. |
| **Aviso de certificado o "la conexión no es privada"** | En entornos internos, el aviso puede ser normal. Confirma con el administrador que la dirección es correcta antes de continuar. No ignores el aviso en direcciones que no reconoces. |
| **"Usuario o contraseña inválidos"** | Verifica el nombre de usuario (no es tu correo) y la contraseña, sin espacios de más. Si olvidaste la contraseña, pide al administrador que la restablezca en **Administración → Usuarios**. |
| **Se rechazó la contraseña al crear la cuenta** | El mínimo son 10 caracteres. |
| **Varios intentos erróneos y ahora nada funciona** | Hay un límite de intentos: cinco fallos en cinco minutos bloquean nuevos intentos por algunos minutos. Espera e inténtalo de nuevo, con calma. |
| **"Cuenta inactiva" o acceso bloqueado** | Es posible que tu cuenta no haya sido activada o haya sido suspendida. Pide al administrador que revise tu usuario en **Administración → Usuarios**. |
| **Entraste, pero no ves pantallas como Organizaciones, Destinos o Rutas** | Esas pantallas son exclusivas de los administradores. Si las necesitas, pide al administrador que ajuste tu perfil de acceso. |

## Conocer el menú {#conhecer-o-menu}

El menú lateral sigue el **orden del pipeline**: un evento entra por Recolecta, se estandariza en Normaliza, se entrega en Enruta y se convierte en alerta en Detecta. Cada grupo tiene un color propio, y el color significa la etapa, nada más.

Hay una quinta etapa, **Reduce**, que hoy no tiene pantalla propia y por eso no aparece en el menú: los números de ahorro de volumen están en la tarjeta de costo dentro de **Enruta → Flujo de datos**.

![Menú lateral de la consola, organizado por etapa del pipeline](/img/centralops/console/console-navegacao.png)

Las tres primeras pantallas quedan fijas en la parte superior, sobre un separador y **sin encabezado de grupo**: son las que abres en cualquier momento, sin importar la etapa en la que estés trabajando. La documentación se refiere a ellas como **Visión general**.

| Grupo | Pantallas | Para qué sirve |
|-------|-------|----------------|
| **Visión general** (arriba, sin encabezado) | Dashboard, Salud del pipeline, Historial | Indicadores consolidados, estado del procesamiento de punta a punta y el historial de ejecuciones. |
| **Recolecta** | Integraciones, Recolectores | Las fuentes que envían eventos a la plataforma y el estado de cada recolección. |
| **Normaliza** | Mapeos, Drift, Cuarentena, Gobernanza OCSF | Cómo se estandarizan los campos de los eventos, campos nuevos detectados, eventos retenidos para triaje y la conformidad con OCSF. |
| **Enruta** | Rutas, Destinos, Flujo de datos | Las reglas que deciden adónde va cada evento, los destinos configurados y la topología en vivo. |
| **Detecta** | Detecciones, Queries guardadas, Programaciones | Detecciones disparadas, el catálogo de consultas curadas y las tareas programadas. |
| **Administración** | Organizaciones, Usuarios, Cuentas de servicio, Configuración | Gestión de tenants, personas, acceso programático y configuración de la plataforma. |

Tu cuenta (perfil, contraseña y sesiones) está en el **menú del avatar**, en la esquina superior derecha, no en el menú lateral.

:::info[Una consola inactiva es una consola sana]
Lo que está en reposo no recibe color. Una ruta habilitada no recibe sello, una integración sana no se pone verde. Recorres la pantalla buscando lo que **no** es neutro: el ámbar pide atención, el rojo ya falló. Por eso el ámbar se nota cuando aparece.
:::

### Edición Enterprise {#edição-enterprise}

Con la licencia Enterprise, el grupo **Detecta** gana dos pantallas más: **Búsqueda federada** y **Correlación**. No existen en la edición Community. Consulta [Community vs Enterprise](/centralops/editions/community-vs-enterprise).

## Entender el control de acceso (roles) {#entender-o-controle-de-acesso-papéis}

Tu primera cuenta es de **administrador** y tiene acceso a todo. Los demás usuarios pueden recibir roles con permisos menores. Asigna a cada persona el rol mínimo necesario para su función.

| Rol | Puede leer | Puede modificar |
|-------|----------|--------------|
| **Viewer** | Todo (solo lectura) | Nada. |
| **Operator** | Todo (solo lectura) | Descartar elementos de la cuarentena, pausar integraciones, marcar campos nuevos como ignorados, pausar y reactivar reglas de enrutamiento. |
| **Engineer** | Todo (solo lectura) | Editar mapeos, marcar campos nuevos como mapeados, ejecutar recolección histórica y revertir, simular reglas de enrutamiento. |
| **Admin** | Todo | Todo, incluyendo crear y editar destinos y rutas, crear usuarios, gestionar organizaciones y ajustar la configuración de la plataforma. |

Para los detalles de cada permiso, consulta la página de [control de acceso (RBAC)](../concepts/rbac.md).

## Crear la segunda cuenta (por ejemplo, un operador) {#criar-a-segunda-conta-por-exemplo-um-operador}

1. Abre **Administración → Usuarios**.
2. Haz clic para agregar un nuevo usuario.
3. Indica el nombre de usuario, el nombre para mostrar y **define la contraseña inicial**. Tú escribes la contraseña: la plataforma no genera una contraseña temporal ni envía un enlace de definición por correo.
4. Selecciona el rol (por ejemplo, **Operator**).
5. Confirma la creación.
6. Acuerda con la persona un canal seguro para transmitirle la contraseña, y pídele que la cambie en el primer acceso, en **Cuenta → Perfil y seguridad**.

:::tip
Cambiar la propia contraseña revoca automáticamente todas las demás sesiones de ese usuario. Es el comportamiento deseado cuando la contraseña inicial pasó por un canal que no controlas por completo.
:::

## Próximos pasos {#próximos-passos}

Con el equipo creado, el siguiente paso es conectar tu **primera fuente de eventos**.

- Sigue el [Quickstart](./quickstart.md) para conectar una integración y ver el evento salir por el otro lado.
- Después, consulta [Destinos](../outputs/destinations.md) y [Enrutamiento](../outputs/routing.md) para entender cómo enviar los eventos a tus SIEMs y data lakes.
