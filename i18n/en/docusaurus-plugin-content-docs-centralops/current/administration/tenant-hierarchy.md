---
sidebar_position: 3
title: Tenant and MSP hierarchy
description: "Understand the CentralOps organization tree: global, MSP/reseller, and tenant admins, sub-tenant quotas, admin auto-seed, and anti-escalation."
---

# Tenant and MSP hierarchy

CentralOps supports a **hierarchical organization structure** that lets the platform scale from direct customers to resellers, MSPs (Managed Service Providers), and their customer sub-networks. The hierarchy sets limits on visibility and control: each administrator — whether global, reseller, or tenant — sees and manages only their own branch, with absolute data security between branches.

:::warning[Enterprise feature]
**Subtree visibility** — an MSP admin seeing the child organizations —
is an **Enterprise** feature. In the **Community** edition the scope is *flat*: an
administrator sees **only their own organization**, even if child organizations
are registered. There is no error message: the sources, routes, destinations, and
drift screens simply show the data of their own org.

If you are on Community and need an administrator to see other
organizations, the answer is **not** to promote them to global admin — that grants read
and write access over **all customers on the platform**, including those of other contracts.
Consider the Enterprise edition.
:::

## When to use it {#quando-usar}

- **You own/operate the platform**: understand how the tree model ensures that one reseller's data never leaks to another, and how to check sub-tenant quotas.
- **You are a reseller/MSP administrator**: know that you control the entire subtree of your customers, how to delegate admin to them (auto-seed), and that customers cannot escalate beyond their own tenant.
- **You need to provision a new customer**: confirm whether it is subordinate to a reseller (MSP admin creates it inside the subtree) or directly under the platform (global admin creates it at the root).

## The tree model: platform, reseller, customer {#o-modelo-de-árvore-plataforma-reseller-cliente}

The hierarchy is a **tree of organizations**. At the top is the **root** — the platform or the global owner. Below it, **resellers/MSPs** (intermediate nodes), each with their own **customers** (leaf nodes or branches). A customer can also be a reseller if the platform grants them the partner program.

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

Each node in this tree is an **organization**. Each organization has:

- **parent_organization_id**: who is one level above (None for the root).
- **kind**: `customer` (default — leaf node with no sub-orgs) or `reseller` (intermediate node that can have children).
- **root_id**: the root organization of the subtree (denormalized for speed).
- **depth**: how many levels below the root (0 for the root itself).

Data (events, mappings, integrations) **never crosses the organizational boundary** — a customer of reseller A does not see data from reseller B or from any other branch.

## The three administrator personas {#as-três-personas-de-administrador}

Access is defined by the **triple: role × scope node × inheritance**. There are three standard patterns ("personas"):

### Global admin (platform) {#admin-global-da-plataforma}

- **Role**: Admin
- **Scope**: platform root
- **Inheritance**: subtree (sees the whole tree)
- **What they see**: all organizations, all users, any and every platform configuration.
- **What they do**: create/delete organizations, check reseller quotas, enable the partner program, create and delete any user (with any privilege).

```
Admin global
├─ cria Reseller A (kind='reseller')
├─ cria Reseller B (kind='reseller')
├─ vê dados de todas as sub-orgs
└─ limita filhos de Reseller A a 10 (quota)
```

### MSP/reseller admin (MSP admin) {#admin-de-mspreseller-admin-de-msp}

- **Role**: Admin
- **Scope**: reseller organization node
- **Inheritance**: subtree (sees the entire subtree of that reseller)
- **What they see**: their reseller, all of its customers (children), users within that branch.
- **What they do**: create new customers (new child nodes), edit or delete their customers, delegate admin to each customer (tenant-admin auto-seed), manage users within the subtree (but never elevate anyone to global admin).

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

### Tenant admin (org admin) {#admin-de-tenant-admin-de-org}

- **Role**: Admin
- **Scope**: customer organization node
- **Inheritance**: self (only that node)
- **What they see**: only the data and settings of their own tenant.
- **What they do**: manage integrations, mappings, events, users — everything inside their own tenant. They cannot create sub-orgs or escalate privileges.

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

### Bonus: global SOC analyst {#bônus-analista-soc-global}

Platform insiders can hold the Operator/Engineer role with subtree inheritance at the root — they gain **read-only visibility across the whole platform** without write privileges.

## Sub-tenant quota for a reseller {#quota-de-sub-tenants-de-um-reseller}

A reseller can have a **limit on how many sub-organizations (children) they can create**. This limit is defined in the **partner program** associated with them:

```python
PartnerProgram(
    reseller_org_id = Reseller A,
    max_child_orgs = 50,   # limite de 50 clientes
    enabled = True
)
```

When the MSP admin (or the global admin on their behalf) tries to **create a new customer** under Reseller A, the system checks:

- How many direct children it already has (via closure table).
- If the count has reached `max_child_orgs`, it **rejects the creation**.

If `max_child_orgs = None`, the limit is **unlimited** (the reseller can have as many customers as they want).

**Sync flow** (e.g., Sophos sync): when a new Sophos tenant comes in and needs to be linked to a reseller, the system checks the quota **before** materializing the node. If it is exceeded, the event is logged but **does not block** the entire sync — it is recorded in "sync errors" for the reseller to review manually.

## Admin auto-provisioning for the tenant (opt-in) {#auto-provisioning-de-admin-para-o-tenant-opt-in}

When a new **sub-organization is created** (by a reseller or by the global admin), the platform can automatically **seed an admin user for that tenant** — creating a pending account (not yet activated) with a deterministic email or username.

### How it works {#como-funciona}

1. **MSP admin creates Customer C1** (child of Reseller A).
2. If the setting `PARTNER_AUTO_SEED_TENANT_ADMIN = True`, the system automatically creates:
   - An `AppUser` user with the **Admin** role, scope **C1 only** (inherit=self), status **pending** (is_active=False, no password).
   - An `OrgRoleBinding` entry linking that user to the org's tenant-admin.

3. The customer receives an **invitation/activation link** to set a password or connect via SSO/SCIM — **they activate the account at their discretion**.

### Security restrictions {#restrições-de-segurança}

- The **auto-seeded admin is always tenant-local** (organization_id=C1, is_global=False) — never global.
- A pending account **cannot do anything** until it is activated.
- Auto-seed **only runs for approved tenants** in the onboarding flow (not for drafts).
- It is **best-effort** — if it fails, it does not block onboarding (the error is logged).

### Operational opt-in {#opt-in-operacional}

The `PARTNER_AUTO_SEED_TENANT_ADMIN` flag is the only remaining behavior switch after implementation — default **False** (fail-safe: never a silent seed).

```python
# Plataforma desativa auto-seed por padrão
PARTNER_AUTO_SEED_TENANT_ADMIN = False

# Reseller opta por auto-seed (tenant recebe convite)
PARTNER_AUTO_SEED_TENANT_ADMIN = True
```

When enabled, the typical experience is:

1. The reseller creates a new customer.
2. The customer receives an email: "you have been created in CentralOps, click here to activate your account".
3. The customer sets a password and signs in as the tenant admin.
4. The reseller sees the new customer in their list, with the admin already invited.

If disabled, the reseller (or global admin) must **manually create** the tenant admin after creating the org.

## Security: anti-escalation {#segurança-anti-escalonamento}

The system blocks **privilege amplification**:

- An MSP admin (Reseller A) **cannot** make themselves global admin or create a global admin — any new delegation is limited to A's subtree.
- An org admin (Customer C1) **cannot** elevate themselves to MSP admin.
- When an admin delegates to another, the system validates that the **target is within the subtree** (anti-escape).
- An org admin **does not create sub-organizations** — only MSP admins and global admins can.

These restrictions run in the backend on **every write path** — there is no bypass, UI loophole, or race condition. Security is guaranteed by the data model (closure table) + validation in the code.

## Summary {#resumo}

| Persona | Role | Scope | Inheritance | Sees | Creates/Edits |
|--------|-------|--------|---------|----|----|
| **Global admin** | Admin | Root | Subtree | Everything | Org, reseller, any user |
| **MSP admin** | Admin | Reseller node | Subtree | The reseller's subtree | Customers (children), branch users |
| **Org admin** | Admin | Customer node | Self | Only their tenant | Integrations, mappings, local users |

---

To learn how to **manage users and roles** at each level, see [RBAC (Access control)](../concepts/rbac.md). To **create or modify organizations**, see [Organizations](./organizations.md).
