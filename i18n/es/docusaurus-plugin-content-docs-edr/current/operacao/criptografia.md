---
title: Cifrado de disco
description: Cómo seguir BitLocker y LUKS de los hosts en SEGARK EDR, encontrar quién está desprotegido o sin contraseña guardada y hallar la contraseña de recuperación por el ID de la clave.
---

# Cifrado de disco

SEGARK EDR activa y sigue **BitLocker** en los hosts Windows y verifica el cifrado **LUKS** en los hosts Linux. La contraseña de recuperación de BitLocker queda guardada, cifrada, en la plataforma, antes de que el agente cifre el volumen.

Hay dos lugares en la consola:

| Dónde | Para qué |
|---|---|
| **Protección › Cifrado** | Ver la flota: quién está protegido, cifrando, desprotegido o sin contraseña guardada. Y encontrar una contraseña de recuperación. |
| **Políticas › Estaciones de trabajo** o **Servidores**, pestaña **Cifrado** | Las reglas: el modo (desactivado, auditoría o imposición), qué exigir cifrado, el protector (solo TPM o TPM y PIN), el algoritmo y la rotación de la contraseña. |

## Ver la flota {#ver-a-frota}

En **Protección › Cifrado**, pestaña **Dispositivos**, los totales muestran el estado de cada host activo. Cada número abre la lista de lo que cuenta. Los filtros **Tipo** (estaciones o servidores), **Sistema** y la búsqueda por host cambian los totales y la lista juntos.

| Estado | Significa |
|---|---|
| **Desprotegido** | El agente reportó el volumen sin protección, o fuera de lo que exige la política. |
| **Requieren atención** | Hay algo por resolver, en cualquier estado: contraseña de recuperación **no guardada** en la plataforma, política rechazada por el agente, error de BitLocker, reinicio pendiente o estado desactualizado (servicio del agente detenido). |
| **Cifrando** | La conversión está en curso; la lista muestra el porcentaje por volumen. |
| **Protegido** | Volúmenes cifrados y protegidos. |
| **Sin reporte** | El agente aún no reportó el cifrado: sin política de cifrado asignada o agente sin la función. |
| **No soportado** | El agente reportó que el host no ofrece el cifrado (por ejemplo, un Windows sin BitLocker). |

Haz clic en el nombre de un host para abrir el dispositivo en la pestaña **Protección › Controles del host**, con los volúmenes, el TPM, quién administra BitLocker y las contraseñas guardadas.

:::info[Captura de pantalla]
`static/img/edr/criptografia/frota.png`: la página Cifrado con los totales y la lista de dispositivos.
:::

## Encontrar la contraseña de recuperación {#encontrar-a-senha-de-recuperação}

Quien está en la pantalla de recuperación de BitLocker ve el **ID de la clave**: 8 caracteres. No siempre se sabe cuál es el equipo.

1. Abre **Protección › Cifrado**, pestaña **Contraseñas de recuperación**.
2. Escribe el ID de la clave y haz clic en **Buscar**. La búsqueda vale para todos los dispositivos, incluidos los eliminados dentro del plazo de retención.
3. Haz clic en **Revelar** en la fila de la contraseña. Indica el motivo y el código de tu autenticador (MFA).

La búsqueda exige el rol **Respondedor**; revelar exige **Administrador** con MFA. Con **Rotar la contraseña de recuperación después de revelada** activado en la política (el predeterminado), el agente cambia la contraseña poco después, y la que fue revelada deja de valer.

Toda revelación queda en la auditoría. El enlace **Ver quién reveló contraseñas de recuperación** abre la **Auditoría** ya filtrada.

:::info[Captura de pantalla]
`static/img/edr/criptografia/senha-recuperacao.png`: la búsqueda por ID de la clave con el resultado y el botón Revelar.
:::

## Versiones del agente {#versões-do-agente}

BitLocker lo activa y lo sigue el agente Windows. Dos opciones de la política exigen el agente Windows **3.3.0-dev.817 o más reciente**: **Pedir al usuario el PIN de inicio** y **Guardar en auditoría las contraseñas que ya existen**. El editor de la política marca cada una. En Linux el agente reporta si los volúmenes están cifrados con LUKS, pero no cifra el disco.
