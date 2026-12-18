---
sidebar_position: 3
title: Jerarquía de tenants y MSP
description: "Entiende el árbol de organizaciones de CentralOps: admin global, de MSP/reseller y de tenant, cuotas de sub-tenants, auto-seed de admin y anti-escalamiento."
---

# Jerarquía de tenants y MSP

CentralOps admite una **estructura jerárquica de organizaciones** que permite a la plataforma escalar desde clientes directos hasta resellers, MSPs (Managed Service Providers) y sus subredes de clientes. La jerarquía establece límites de visibilidad y control: cada administrador — sea global, de reseller o de tenant — ve y gestiona solo su rama, con seguridad de datos absoluta entre ramas.

:::warning[Recurso Enterprise]
La **visibilidad de subárbol** — que un admin de MSP vea las organizaciones hijas —
es una funcionalidad **Enterprise**. En la edición **Community** el alcance es *flat*: un
administrador ve **solo su propia organización**, aunque existan organizaciones
hijas registradas. No hay mensaje de error: las pantallas de fuentes, rutas, destinos y
drift simplemente aparecen con los datos de la propia org.

Si estás en Community y necesitas que un administrador vea otras
organizaciones, la respuesta **no** es promoverlo a admin global — eso concede lectura
y escritura sobre **todos los clientes de la plataforma**, incluidos los de otros contratos.
Evalúa la edición Enterprise.
:::

## Cuándo usarla {#quando-usar}

- **Eres dueño/operador de la plataforma**: entiende cómo el modelo de árbol garantiza que los datos de un reseller nunca se filtren a otro, y cómo revisar las cuotas de sub-tenants.
- **Eres administrador de un reseller/MSP**: debes saber que dominas el subárbol completo de tus clientes, cómo delegarles el rol de admin (auto-seed), y que los clientes no pueden escalar más allá de su propio tenant.
- **Necesitas aprovisionar un nuevo cliente**: confirma si es subordinado a un reseller (el admin-de-MSP crea dentro del subárbol) o directo a la plataforma (el admin global crea en la raíz).

## El modelo de árbol: plataforma, reseller, cliente {#o-modelo-de-árvore-plataforma-reseller-cliente}

La jerarquía es un **árbol de organizaciones**. En la cima está la **raíz** — la plataforma o el owner global. Debajo, **resellers/MSPs** (nodos intermedios), cada uno con sus propios **clientes** (nodos hoja o sucursales). Un cliente también puede ser reseller si la plataforma le concede el programa de socios (partner program).

```
              Plataforma (admin global)
                     |
         ____________|____________
        |            |            |
     Reseller A   Reseller B   Cliente Direto
        |            |
     _____|___        |
    |   |   |        |
   C1  C2  C3       C4
```

Cada nodo de este árbol es una **organización**. Cada organización tiene:

- **parent_organization_id**: quién está un nivel por encima (None para la raíz).
- **kind**: `customer` (predeterminado — nodo hoja sin sub-orgs) o `reseller` (nodo intermedio que puede tener hijos).
- **root_id**: la organización raíz del subárbol (desnormalizado por rapidez).
- **depth**: cuántos niveles por debajo de la raíz (0 para la propia raíz).

Los datos (eventos, mapeos, integraciones) **nunca cruzan el límite organizacional** — un cliente del reseller A no ve datos del reseller B ni de ninguna otra rama.

## Los tres perfiles de administrador {#as-três-personas-de-administrador}

El acceso se define por la **tripleta: rol (role) × nodo de alcance × herencia**. Existen tres patrones ("perfiles"):

### Admin global (de la plataforma) {#admin-global-da-plataforma}

- **Rol**: Admin
- **Alcance**: raíz de la plataforma
- **Herencia**: subtree (ve todo el árbol)
- **Qué ve**: todas las organizaciones, todos los usuarios, toda y cualquier configuración de la plataforma.
- **Qué hace**: crear/eliminar organizaciones, revisar cuotas de resellers, habilitar el programa de socios, crear y eliminar cualquier usuario (con cualquier privilegio).

```
Admin global
├─ cria Reseller A (kind='reseller')
├─ cria Reseller B (kind='reseller')
├─ vê dados de todas as sub-orgs
└─ limita filhos de Reseller A a 10 (quota)
```

### Admin de MSP/reseller (admin-de-MSP) {#admin-de-mspreseller-admin-de-msp}

- **Rol**: Admin
- **Alcance**: nodo de la organización reseller
- **Herencia**: subtree (ve todo el subárbol de ese reseller)
- **Qué ve**: su reseller, todos sus clientes (hijos), usuarios dentro de esa rama.
- **Qué hace**: crear nuevos clientes (nuevos nodos hijos), editar o eliminar sus clientes, delegar admin a cada cliente (auto-seed de tenant-admin), gestionar usuarios dentro del subárbol (pero nunca elevar a alguien a admin global).

```
Admin-de-Reseller A
├─ cria novo Cliente C1 (filho de Reseller A)
├─ edita dados da sub-orgs (C1, C2, C3…)
├─ delega admin-de-tenant para C1
└─ NÃO consegue:
   ├─ elevar C1 a global (sem permissão)
   ├─ acessar dados de Reseller B
   └─ deletar o próprio nó pai (Reseller A)
```

### Admin de tenant (admin-de-org) {#admin-de-tenant-admin-de-org}

- **Rol**: Admin
- **Alcance**: nodo de la organización cliente
- **Herencia**: self (solo ese nodo)
- **Qué ve**: solo datos y configuraciones de su propio tenant.
- **Qué hace**: gestionar integraciones, mapeos, eventos, usuarios — todo dentro de su propio tenant. No puede crear sub-orgs ni escalar privilegios.

```
Admin-de-Cliente C1
├─ gerencia integrações de C1
├─ edita mapeamentos de C1
├─ convida usuários para C1
└─ NÃO consegue:
   ├─ criar sub-tenant
   ├─ acessar dados de outro cliente
   └─ fazer-se admin de Reseller A (escalonamento bloqueado)
```

### Bono: analista SOC global {#bônus-analista-soc-global}

Los internos de la plataforma pueden tener el rol Operator/Engineer con herencia subtree en la raíz — obtienen **visibilidad de solo lectura sobre toda la plataforma** sin privilegios de escritura.

## Cuota de sub-tenants de un reseller {#quota-de-sub-tenants-de-um-reseller}

Un reseller puede tener un **límite de cuántas sub-organizaciones (hijos) puede crear**. Ese límite se define en el **partner program** asociado a él:

```python
PartnerProgram(
    reseller_org_id = Reseller A,
    max_child_orgs = 50,   # limite de 50 clientes
    enabled = True
)
```

Cuando el admin-de-MSP (o el admin global en su nombre) intenta **crear un nuevo cliente** bajo Reseller A, el sistema verifica:

- Cuenta cuántos hijos directos tiene ya (mediante closure table).
- Si el conteo alcanzó `max_child_orgs`, **rechaza la creación**.

Si `max_child_orgs = None`, el límite es **ilimitado** (el reseller puede tener tantos clientes como quiera).

**Flujo de sincronización** (p. ej., sync de Sophos): cuando un nuevo tenant de Sophos entra y debe vincularse a un reseller, el sistema verifica la cuota **antes** de materializar el nodo. Si se superó, el evento se registra en el log pero **no bloquea** toda la sync — se anota en "errores de la sync" para que el reseller lo revise manualmente.

## Auto-provisioning de admin para el tenant (opt-in) {#auto-provisioning-de-admin-para-o-tenant-opt-in}

Cuando se **crea una nueva sub-organización** (por un reseller o por el admin global), la plataforma puede **sembrar automáticamente (seed) un usuario admin para ese tenant** — creando una cuenta pendiente (aún no activada) con un correo o username determinístico.

### Cómo funciona {#como-funciona}

1. **El admin-de-MSP crea el Cliente C1** (hijo de Reseller A).
2. Si la configuración `PARTNER_AUTO_SEED_TENANT_ADMIN = True`, el sistema crea automáticamente:
   - Un usuario `AppUser` con rol **Admin**, alcance **solo C1** (inherit=self), estado **pendiente** (is_active=False, sin contraseña).
   - Una entrada `OrgRoleBinding` que vincula a ese usuario con el tenant-admin de la org.

3. El cliente recibe una **invitación/enlace de activación** para definir la contraseña o conectarse vía SSO/SCIM — **activa la cuenta a su criterio**.

### Restricciones de seguridad {#restrições-de-segurança}

- El admin **auto-seeded siempre es tenant-local** (organization_id=C1, is_global=False) — nunca global.
- Una cuenta pendiente **no puede hacer nada** hasta que se active.
- El auto-seed **solo corre para tenants aprobados** en el flujo de onboarding (no para drafts).
- Es **best-effort** — si falla, no bloquea el onboarding (el error se registra en el log).

### Opt-in operativo {#opt-in-operacional}

La flag `PARTNER_AUTO_SEED_TENANT_ADMIN` es la única clave de comportamiento restante tras la implementación — valor predeterminado **False** (fail-safe: nunca seed silencioso).

```python
# Plataforma desativa auto-seed por padrão
PARTNER_AUTO_SEED_TENANT_ADMIN = False

# Reseller opta por auto-seed (tenant recebe convite)
PARTNER_AUTO_SEED_TENANT_ADMIN = True
```

Cuando está activada, la experiencia típica es:

1. El reseller crea un nuevo cliente.
2. El cliente recibe un correo: "se te creó en CentralOps, haz clic aquí para activar tu cuenta".
3. El cliente define su contraseña y entra como admin del tenant.
4. El reseller ve al nuevo cliente en su lista, con el admin ya invitado.

Si está desactivada, el reseller (o el admin global) debe **crear manualmente** el admin del tenant después de crear la org.

## Seguridad: anti-escalamiento {#segurança-anti-escalonamento}

El sistema bloquea la **amplificación de privilegios**:

- El admin-de-MSP (Reseller A) **no puede** hacerse admin global ni crear un admin global — cualquier nueva delegación queda limitada al subárbol de A.
- El admin-de-org (Cliente C1) **no puede** elevarse a admin-de-MSP.
- Cuando un admin delega a otro, el sistema valida que el **objetivo esté dentro del subárbol** (anti-escape).
- El admin-de-org **no crea sub-organizaciones** — solo el admin-de-MSP y el admin-global pueden.

Estas restricciones corren en el backend en **toda write-path** — no hay bypass, brecha de UI ni race condition. La seguridad está garantizada por el modelo de datos (closure table) + la validación en el código.

## Resumen {#resumo}

| Perfil | Rol | Alcance | Herencia | Ve | Crea/Edita |
|--------|-------|--------|---------|----|----|
| **Admin global** | Admin | Raíz | Subtree | Todo | Org, reseller, cualquier usuario |
| **Admin-de-MSP** | Admin | Nodo reseller | Subtree | Subárbol del reseller | Clientes (hijos), usuarios de la rama |
| **Admin-de-org** | Admin | Nodo cliente | Self | Solo su tenant | Integraciones, mapeos, usuarios locales |

---

Para aprender cómo **gestionar usuarios y roles** en cada nivel, consulta [RBAC (Control de acceso)](../concepts/rbac.md). Para **crear o modificar organizaciones**, consulta [Organizaciones](./organizations.md).
