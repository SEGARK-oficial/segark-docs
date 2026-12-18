---
sidebar_position: 2
title: Organizaciones
description: "Crea organizaciones en CentralOps para aislar los datos de cada cliente o departamento: integraciones, destinos, usuarios, retención y eliminación LGPD/GDPR."
---

# Organizaciones

Una **organización** es un espacio aislado dentro de CentralOps. Cada organización tiene sus propios datos, y lo que pertenece a una nunca aparece para otra, aunque todo corra en la misma plataforma.

Esta pantalla está disponible solo para administradores de la plataforma.

## Cuándo usarla {#quando-usar}

- **MSSP que atiende a varios clientes.** Operas un SOC para 50 clientes distintos y necesitas que cada uno vea solo sus propias alertas, integraciones y destinos — sin montar 50 entornos separados.
- **Separar departamentos de la misma empresa.** Ventas, Finanzas y RR. HH. usan la misma plataforma, pero cada área administra sus propias integraciones sin ver los datos de las demás.
- **Cerrar un contrato con seguridad.** Un cliente canceló. Necesitas borrar todos sus datos de forma trazable, sin afectar a los demás.

## Qué agrupa una organización {#o-que-uma-organização-agrupa}

Cada organización tiene, de forma independiente:

| Ítem | Qué es |
|------|---------|
| Integraciones | Las credenciales y conexiones con los proveedores (vendors) de ese cliente. |
| Destinos | Las salidas configuradas adonde se envían los eventos (Wazuh, Splunk, S3, etc.). |
| Enrutamiento | Las reglas de normalización y de envío de los eventos. |
| Usuarios | El equipo de ese cliente o departamento. |
| Historial de acciones | El registro de quién hizo qué y cuándo. |
| Política de retención | Por cuánto tiempo se guarda cada tipo de dato. |

Los datos de la Organización A son **completamente invisibles** para la Organización B.

## Acceder a la pantalla {#acessar-a-tela}

En el menú lateral, ve a **Administración -> Organizaciones**.

La pantalla muestra una tabla con todas las organizaciones:

| Columna | Descripción |
|--------|-----------|
| Nombre | Nombre de la organización (p. ej.: "Acme Corp"). |
| Identificador | Apodo corto y único usado internamente (p. ej.: "acme-corp"). |
| Usuarios | Cuántas personas pertenecen a la organización. |
| Integraciones | Cuántas integraciones están activas. |
| Creada el | Fecha de creación. |
| Acciones | Editar o eliminar. |

## Crear una organización {#criar-uma-organização}

1. En la pantalla **Administración -> Organizaciones**, haz clic en el botón de crear nueva organización.
2. Completa el formulario:
   - **Nombre**: el nombre del cliente o departamento (p. ej.: "Acme Corporation").
   - **Identificador**: un apodo corto y único. Se sugiere automáticamente a partir del nombre, pero puedes ajustarlo. Usa solo letras minúsculas y guiones, sin espacios.
   - **Descripción** (opcional): una nota para ubicarte (p. ej.: "Cliente financiero, crítico para LGPD").
3. Confirma la creación.

La organización aparece de inmediato en la lista.

## Agregar usuarios a una organización {#adicionar-usuários-a-uma-organização}

Cada usuario pertenece a una organización y solo ve los datos de ella.

1. Crea el usuario normalmente en **Administración -> Usuarios** (consulta [Usuarios](./users-and-roles.md)).
2. En el registro, selecciona la organización a la que pertenece.
3. Guarda.

A partir de ahí, ese usuario ve solo los datos de esa organización.

### Mover un usuario a otra organización {#mover-um-usuário-para-outra-organização}

No existe un botón de "mover usuario" entre organizaciones. El camino recomendado es recrear la cuenta en el destino:

1. Desactiva la cuenta en la organización de origen.
2. Crea una nueva cuenta para la persona en la organización de destino.
3. Envíale el enlace de restablecimiento de contraseña.

## Definir la retención de datos por organización {#definir-a-retenção-de-dados-por-organização}

Cada organización puede guardar los datos por plazos distintos.

1. En la lista, haz clic en la organización para abrir los detalles.
2. Abre la edición de la política de retención.
3. Ajusta el plazo (en días) para cada tipo de dato:

| Tipo de dato | Predeterminado sugerido |
|--------------|-----------------|
| Cuarentena | 7 días |
| Campos nuevos detectados (Drift) | 90 días |
| Historial | 30 días |
| Resultados de búsquedas | 7 días |
| Historial de acciones | 365 días (mínimo legal) |

Reglas de validación:

- Mínimo de 1 día y máximo de 3650 días (10 años) por tipo.
- El historial de acciones **nunca puede quedar por debajo de 365 días**, por exigencia de cumplimiento.

Cómo funciona el descarte:

- Los eventos más antiguos que el plazo definido se eliminan automáticamente.
- La limpieza se ejecuta una vez al día, de madrugada.
- Ejemplo: si la cuarentena está en 14 días, los eventos con más de 14 días se borran.

## Borrar los datos de una organización (LGPD/GDPR) {#apagar-os-dados-de-uma-organização-lgpdgdpr}

Cuando un cliente cancela el contrato y pide la eliminación de los datos, el administrador puede disparar una eliminación completa.

1. En la lista, haz clic en la organización y elige la acción de solicitar la eliminación de los datos.
2. El sistema pide una confirmación de seguridad.
3. Escribe el texto de confirmación exactamente como se solicita (incluido el identificador de la organización).
4. Informa el motivo (p. ej.: "Cliente cancelado el 2026-04-25").
5. Confirma.

La eliminación se ejecuta en segundo plano y pasa por los estados **pendiente**, **en curso** y **concluida**. Puedes seguir el avance en **Visión general -> Historial**, filtrando por las acciones de eliminación de datos.

### Qué se borra {#o-que-é-apagado}

- Las integraciones y credenciales de la organización.
- Los mapeos.
- Los eventos (brutos, normalizados y en cuarentena).
- Los usuarios.
- La propia organización.

### Qué NO se borra {#o-que-não-é-apagado}

- **Rastro legal de la eliminación**: el registro de que la eliminación ocurrió se preserva con fines de cumplimiento (LGPD, art. 15), incluso después de que los datos se eliminan.
- **Eventos ya entregados a destinos externos**: lo que ya se envió a Wazuh, Splunk u otro destino permanece allí. Para borrarlos, hay que hacerlo directamente en el destino.

## Identidad del cliente en destinos externos {#identidade-do-cliente-em-destinos-externos}

Cuando los eventos de una organización se envían a destinos externos (como Wazuh o DFIR-IRIS), la plataforma asocia cada organización con la identidad correspondiente en ese destino. Esa asociación garantiza que los eventos lleguen al cliente correcto en el sistema de destino.

En la mayoría de los casos no necesitas armar ese vínculo manualmente: al configurar un destino para una organización, la asociación se crea y se mantiene automáticamente. La entrega de los eventos no depende de esa configuración externa — si aún no existe, los eventos siguen recolectándose, normalizándose y enrutándose normalmente a los destinos configurados.

### DFIR-IRIS (opcional) {#dfir-iris-opcional}

La integración con DFIR-IRIS es **opcional**. Sirve para asociar cada organización con el cliente correspondiente en IRIS, pero **no bloquea la entrega de eventos**: si no está configurada, todo sigue funcionando para los demás destinos.

La conexión con IRIS (dirección y clave de acceso) la define el equipo de infraestructura en el momento del despliegue. Si necesitas habilitar o cambiar esa conexión, habla con el administrador de la plataforma.

Con la conexión habilitada, puedes accionar, en la pantalla de detalles de la organización, la sincronización con IRIS. La plataforma localiza el cliente con el mismo nombre en IRIS y pasa a usar esa asociación al enviar eventos.

## Organizaciones gestionadas automáticamente {#organizações-gerenciadas-automaticamente}

En algunos entornos, parte de las organizaciones se crea y se mantiene **automáticamente** por la plataforma, a partir de una sincronización con un sistema socio (por ejemplo, en entornos integrados con Sophos Partner).

Lo que cambia en la práctica para el administrador:

| Tipo de organización | Origen | Qué puedes hacer |
|---------------------|--------|------------------------|
| Gestionada automáticamente | Creada y actualizada por sincronización con el sistema socio. | Visualizar. No la edites ni la elimines desde la interfaz — los cambios se sobrescribirían en la próxima sincronización. |
| Creada manualmente | Creada por ti en esta pantalla. | Editar, configurar y eliminar normalmente desde la interfaz. |

En la lista de organizaciones, las gestionadas automáticamente aparecen identificadas como tales. Cuando este modo no está activo en tu instancia, todas las organizaciones son manuales y quedan bajo tu control total.

### Sacar una organización del socio (y devolverla) {#tirar-uma-organização-do-parceiro-e-devolver}

Una organización gestionada por Sophos Partner recolecta con la credencial del socio. Para que pase a recolectar con la **credencial del propio cliente**, usa **Desvincular del socio** (en la fila de la organización o en la pantalla del socio, en Partner Tenants). La plataforma pide el `client_id` y el `client_secret` creados en el Sophos Central del cliente, verifica con Sophos que la credencial es de ese mismo tenant y, solo entonces, en una única operación:

- la integración pasa a usar la credencial del cliente;
- la organización deja de ser gestionada por el socio, sale de la jerarquía del reseller y queda activa;
- el tenant aparece como **Desvinculado** en la pantalla del socio, y la sincronización ya no lo reactiva ni lo desactiva.

El nombre, el identificador y la asociación con IRIS de la organización no cambian. Para volver, usa **Vincular al socio**: la integración vuelve a usar la credencial del socio, la credencial del cliente se descarta y el tenant queda **Aprobado**. Las dos acciones exigen un administrador global y quedan en el rastro de auditoría.

Por línea de comandos, en el entorno Enterprise:

```bash
CENTRALOPS_CLIENT_SECRET='<secret do cliente>' centralops-ee-admin org-detach --org-id <id da organização> --client-id '<client id do cliente>' --apply
```

Sin `--apply` el comando solo valida (incluida la credencial) y no graba nada. Si la credencial del cliente ya se grabó en la integración, `--use-stored-credential` la reaprovecha en lugar de `--client-id` (se verifica del mismo modo).

:::caution
No grabes una credencial propia editando la integración de una organización gestionada por el socio: la plataforma lo rechaza, porque esa credencial nunca se usaría. Desvincula la organización.
:::

## Jerarquía y resellers (MSP) {#hierarquia-e-resellers-msp}

La plataforma permite que una organización se convierta en un **reseller** y administre otras organizaciones hijas en una jerarquía. Este modelo es ideal para MSP (Managed Service Providers) que revenden la plataforma a varios clientes finales.

### Qué es un reseller {#o-que-é-um-reseller}

Un reseller es una organización que:

- Administra una o más organizaciones hijas (tenants).
- Cada hija hereda las credenciales del reseller para recolectar datos de fuentes socias (como Sophos Partner).
- Los administradores del reseller pueden tener visibilidad sobre las organizaciones hijas, según los permisos definidos.
- La jerarquía es trazable: siempre sabes quién es el padre de cada organización.

### Cómo activar el reseller de una organización {#como-ativar-o-reseller-de-uma-organização}

Convertir una organización en reseller es una **acción de administrador de la plataforma** — no es self-service. El dueño de la plataforma debe activarlo manualmente.

Cuando se habilita, el reseller:

1. Gana la capacidad de administrar organizaciones hijas mediante la sincronización con el sistema socio.
2. Recibe una **cuota máxima de tenants hijos** — un límite que impide el crecimiento descontrolado. Por ejemplo: "este reseller puede crear hasta 50 organizaciones hijas".
3. Si se alcanza la cuota, las nuevas creaciones se rechazan hasta que la cuota se aumente.

La cuota es configurable (incluso ilimitada) y la define el administrador de la plataforma en el momento de la activación.

### Jerarquía y permisos {#hierarquia-e-permissões}

Cuando la jerarquía está activada:

- Un **administrador global** de la plataforma ve todas las organizaciones en cualquier nivel.
- Un **administrador de reseller** ve solo el reseller propio y sus organizaciones hijas.
- Un **administrador de tenant** ve solo la propia organización.

Esta segmentación garantiza que cada nivel acceda solo a lo que le pertenece.

## Aprovisionamiento automático (Sophos Partner) {#provisionamento-automático-sophos-partner}

Cuando la integración con Sophos Partner está activa, la plataforma puede **crear automáticamente un administrador de tenant** en el momento en que una nueva organización hija se materializa y se aprueba.

### Qué ocurre {#o-que-acontece}

1. Un tenant nuevo se sincroniza desde Sophos Partner y espera aprobación.
2. Apruebas el tenant mediante la interfaz.
3. La plataforma crea automáticamente (si está habilitado):
   - Una cuenta de usuario con la función **administrador del tenant**.
   - La cuenta queda en estado **pendiente** — no tiene contraseña definida.
   - El administrador del tenant activa la cuenta mediante una invitación por correo electrónico o vía SSO/SCIM.

### Cómo activar {#como-ativar}

La activación es **opt-in** y la controla el administrador de la plataforma. Por defecto, el aprovisionamiento automático está deshabilitado (fail-safe).

Cuando se activa, la operación es:

- **Idempotente**: si activas de nuevo la misma organización, la cuenta no se duplica — el sistema reutiliza la existente.
- **Best-effort**: si algo falla durante la creación de la cuenta, la sincronización del tenant continúa — la cuenta puede crearse manualmente después.
- **Segura**: la cuenta creada es siempre un administrador local del tenant (no global), sin permiso para escalar ni tocar otras organizaciones.

### Activación del usuario {#ativação-do-usuário}

El usuario activa la cuenta mediante:

- **Correo de invitación**: recibe un enlace para definir la contraseña.
- **SSO/SCIM**: al iniciar sesión por primera vez con sus credenciales corporativas, la cuenta se activa automáticamente.

## Creación y eliminación de organizaciones {#criação-e-exclusão-de-organizações}

Crear o eliminar una organización es una **acción de plataforma**, restringida a los **administradores globales de la plataforma**. Un administrador de reseller o de tenant no puede crear ni eliminar organizaciones — solo visualizar, editar configuraciones y administrar usuarios dentro de la jerarquía que ya existe.

## Limitaciones actuales {#limitações-atuais}

Los ítems siguientes aún no existen y están en el roadmap. No cuentes con ellos hoy:

- **Residencia de datos por región**: la plataforma no ofrece pinning de datos a regiones específicas ni sharding por geografía.
- **Cuotas de usuarios o de eventos**: no hay un límite máximo de usuarios ni de volumen de eventos por organización.
- **Observabilidad regionalizada**: las métricas y los logs no se segregan por reseller o región.

## Seguridad y aislamiento {#segurança-e-isolamento}

- **Aislamiento de datos**: cada consulta ve solo los datos de la organización del usuario. No hay fuga entre organizaciones.
- **Permisos respetados**: un usuario de una organización no puede asignar permisos en otra.
- **Trazabilidad**: todo cambio en una organización queda registrado, con autor y hora, en el historial de acciones.
- **Anti-escalamiento**: los administradores de reseller o tenant no pueden elevarse a privilegios de plataforma, ni acceder a datos fuera de su jerarquía.

## Próximos pasos {#próximos-passos}

- **¿Administrar usuarios de la organización?** Consulta [Usuarios](./users-and-roles.md).
- **¿Integraciones de la organización?** Ve a **Recolecta -> Integraciones**.
- **¿Destinos y enrutamiento?** Ve a **Enruta -> Destinos** o consulta [Enrutamiento](../outputs/routing.md).
- **¿Retención de datos?** Consulta [Compliance > Retención](../compliance/retention.md).
