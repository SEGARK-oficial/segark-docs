---
sidebar_position: 2
title: First login · CentralOps
sidebar_label: First login
description: Sign in to CentralOps for the first time, create the initial administrator account, learn the menu, and give the SOC team access with the right role for each person.
---

# First login

This page shows how to sign in to CentralOps for the first time, create the initial administrator account, and give access to the rest of the team. Everything is done through the web interface: you do not need a terminal or any technical configuration.

## When to use it {#quando-usar}

- **First access to the platform**: the installation was just delivered and nobody has logged in yet.
- **Building the SOC team**: you are the administrator and need to create accounts for analysts, operators, and engineers.
- **Delegating access at the right level**: you want to give each person only what they need (for example, an on-call person who can pause integrations, but cannot edit mappings or create destinations).

## What you need before you start {#o-que-você-precisa-antes-de-começar}

CentralOps is accessed 100% through the browser. Installation and infrastructure are the responsibility of the team that runs the environment: you receive the platform already up and only need the access address.

| Item | Where to get it |
|------|-----------|
| Platform address (URL) | From the infrastructure administrator. |
| Your credentials | Set by you on first access (initial admin), or created by the administrator in **Administration → Users**. |
| An up-to-date browser | A recent Chrome, Edge, or Firefox. |

:::info
CentralOps uses **HTTPS**. Always access the address starting with `https://`. The URL, the use of HTTPS, and the certificate are set by the infrastructure team at deploy time.
:::

## Create the first account (administrator) {#criar-a-primeira-conta-administrador}

When the platform has no users yet, the login screen itself enters initial setup mode and asks you to create the **administrator** account. There is no factory username or password, and no separate setup URL: it is the same screen.

![CentralOps login screen](/img/centralops/console/console-login.png)

1. Open the platform address in the browser.
2. The screen indicates that no user exists and invites you to create the administrator account.
3. Fill in the details:
   - **Display name**: how your name appears in the console.
   - **Username**: the login name. It is a **username**, not an email. `admin` is a common choice.
   - **Password**: at least **10 characters**. There is no requirement for uppercase, number, or symbol, which makes a long phrase the safest and easiest-to-remember option.
4. Confirm.

You get into the platform **immediately**, with no need to log in again: creating the account already opens the session.

:::warning
Creating the first administrator is open to anyone who can reach the application's port. The only lock is that no user exists yet. Between bringing the platform up and creating this account, anyone with network access to the address can claim the global administrator. Do this step right after deploy and do not expose the port to the internet before it.
:::

From then on, **new accounts can only be created by an administrator** inside the platform (see [Create the second account](#criar-a-segunda-conta-por-exemplo-um-operador) below).

## If you cannot sign in {#se-você-não-conseguir-entrar}

| Symptom | What to do |
|---------|-------------|
| **The page does not open or shows "could not connect"** | Confirm that you typed the exact address provided by the administrator, starting with `https://`. If it still does not open, the platform may be down. Tell the administrator. |
| **Certificate warning or "connection is not private"** | In internal environments, the warning may be normal. Confirm with the administrator that the address is correct before proceeding. Do not ignore the warning on addresses you do not recognize. |
| **"Invalid username or password"** | Check the username (it is not your email) and the password, with no extra spaces. If you forgot the password, ask the administrator to reset it in **Administration → Users**. |
| **The password was rejected when creating the account** | The minimum is 10 characters. |
| **Several wrong attempts and now nothing works** | There is an attempt limit: five failures in five minutes block new attempts for a few minutes. Wait and try again, calmly. |
| **"Inactive account" or blocked access** | Your account may not have been activated or was suspended. Ask the administrator to check your user in **Administration → Users**. |
| **You got in, but do not see screens such as Organizations, Destinations, or Routes** | These screens are exclusive to administrators. If you need them, ask the administrator to adjust your access profile. |

## Get to know the menu {#conhecer-o-menu}

The side menu follows the **pipeline order**: an event enters through Collect, is standardized in Normalize, is delivered in Route, and becomes an alert in Detect. Each group has its own color, and the color means the stage, nothing more.

There is a fifth stage, **Reduce**, which today has no screen of its own and therefore does not appear in the menu: the volume savings numbers are in the cost card inside **Route → Data flow**.

![Console side menu, organized by pipeline stage](/img/centralops/console/console-navegacao.png)

The first three screens are fixed at the top, above a separator and **with no group header**: they are the ones you open at any time, regardless of which stage you are working on. The documentation refers to them as **Overview**.

| Group | Screens | What it is for |
|-------|-------|----------------|
| **Overview** (top, no header) | Dashboard, Pipeline health, History | Consolidated indicators, the end-to-end state of processing, and the execution history. |
| **Collect** | Integrations, Collectors | The sources that send events to the platform and the state of each collection. |
| **Normalize** | Mappings, Drift, Quarantine, OCSF Governance | How event fields are standardized, new fields detected, events held for triage, and OCSF compliance. |
| **Route** | Routes, Destinations, Data flow | The rules that decide where each event goes, the configured destinations, and the live topology. |
| **Detect** | Detections, Saved queries, Schedules | Triggered detections, the catalog of curated queries, and scheduled tasks. |
| **Administration** | Organizations, Users, Service accounts, Settings | Management of tenants, people, programmatic access, and platform settings. |

Your account (profile, password, and sessions) is in the **avatar menu**, in the top right corner, not in the side menu.

:::info[An idle console is a healthy console]
What is at rest gets no color. An enabled route gets no badge, a healthy integration is not shown in green. You scan the screen looking for what is **not** neutral: amber asks for attention, red has already failed. That is why amber stands out when it appears.
:::

### Enterprise edition {#edição-enterprise}

With the Enterprise license, the **Detect** group gains two more screens: **Federated search** and **Correlation**. They do not exist in the Community edition. See [Community vs Enterprise](/centralops/editions/community-vs-enterprise).

## Understand access control (roles) {#entender-o-controle-de-acesso-papéis}

Your first account is an **administrator** and has access to everything. Other users can be given roles with smaller permissions. Assign each person the minimum role necessary for their function.

| Role | Can read | Can change |
|-------|----------|--------------|
| **Viewer** | Everything (read-only) | Nothing. |
| **Operator** | Everything (read-only) | Discard items from quarantine, pause integrations, mark new fields as ignored, pause and reactivate routing rules. |
| **Engineer** | Everything (read-only) | Edit mappings, mark new fields as mapped, run historical recollection and roll back, simulate routing rules. |
| **Admin** | Everything | Everything, including creating and editing destinations and routes, creating users, managing organizations, and adjusting platform settings. |

For the details of each permission, see the [access control (RBAC)](../concepts/rbac.md) page.

## Create the second account (for example, an operator) {#criar-a-segunda-conta-por-exemplo-um-operador}

1. Open **Administration → Users**.
2. Click to add a new user.
3. Enter the username, the display name, and **set the initial password**. You type the password: the platform does not generate a temporary password or send a set-password link by email.
4. Select the role (for example, **Operator**).
5. Confirm the creation.
6. Agree with the person on a secure channel to pass the password along, and ask them to change it on first access, in **Account → Profile and security**.

:::tip
Changing your own password automatically revokes all other sessions of that user. This is the desired behavior when the initial password went through a channel you do not fully control.
:::

## Next steps {#próximos-passos}

With the team created, the next step is to connect your **first event source**.

- Follow the [Quickstart](./quickstart.md) to connect an integration and watch the event come out the other side.
- Then, see [Destinations](../outputs/destinations.md) and [Routing](../outputs/routing.md) to understand how to send events to your SIEMs and data lakes.
