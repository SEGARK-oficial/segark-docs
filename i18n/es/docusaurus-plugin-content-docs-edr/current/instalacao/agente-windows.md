---
title: Agente Windows
sidebar_position: 4
description: "Agente Windows de SEGARK EDR en prelanzamiento: qué cubre ya el MSI (ETW, AMSI, cuarentena, aislamiento) y cómo instalarlo para evaluarlo en laboratorio."
---

# Agente Windows

:::warning[Prelanzamiento: solo para evaluación]
Hoy el agente Windows se publica solo en las versiones de prelanzamiento, con instalador MSI. No hay versión estable y aún no se validó en el host de un cliente. Úsalo en laboratorio, no en producción.
:::

## Qué existe ya {#o-que-já-existe}

El MSI instala el agente en **modo usuario**:

- telemetría por ETW;
- inspección de scripts mediante AMSI;
- análisis de archivos y cuarentena;
- aislamiento de red mediante el Firewall de Windows;
- [motor de comportamiento](operacao/deteccao-comportamental.md) en sombra y alerta, con la misma política de Linux (sin respuesta automática);
- [modelo de machine learning de PE](operacao/machine-learning.md), solo en alerta.

La **protección en kernel aún no está disponible**: el controlador (driver) del agente solo tiene firma de prueba, y el MSI de las versiones de prelanzamiento no lo instala.

Probado en laboratorio y en integración continua: Windows 11, Windows Server 2022 y Windows Server 2025. Solo x64.

## Instalar para evaluación {#instalar-para-avaliação}

Necesitas el rol de administrador en la consola.

1. En la consola, abre **Implantación** y elige **Windows**.
2. En la tarjeta **Agente Windows**, revisa la versión seleccionada y haz clic en **Descargar MSI**. La tarjeta muestra el SHA-256 del archivo y los pendientes, si los hay.
3. En la tarjeta **Instalar el agente en Windows**, haz clic en **Obtener el comando de instalación**. Para elegir el token de registro, la vigencia y el límite de usos, abre **Versiones, enlaces y opciones avanzadas de implantación**, usa la tarjeta **Línea msiexec personalizada (token, vigencia y límite)** y haz clic en **Generar comando de instalación**. La consola muestra la línea `msiexec` una sola vez: cópiala antes de cerrar.
4. En el host, abre un prompt elevado (Administrador) en la carpeta del MSI y pega la línea.

El MSI es el mismo para todos los clientes y no lleva credenciales. El tenant, el grupo y las etiquetas vienen del enlace, y cada host recibe una credencial de registro de un solo uso. El instalador fija el certificado del gateway y no usa las autoridades certificadoras del sistema.

Si algo falla, el MSI revierte la instalación. El motivo queda en el log que la propia línea escribe, en la carpeta donde la ejecutaste; el token no se escribe en el log.

Para varias máquinas, distribuye el MSI con tu herramienta de distribución de software y usa la misma línea. Al revocar el enlace en la consola, las nuevas instalaciones con él dejan de funcionar; los agentes ya instalados continúan.

El host debe alcanzar el gateway en el puerto del agente, igual que en Linux. Consulta [Puertos y firewall](rede/portas-e-firewall.md).
