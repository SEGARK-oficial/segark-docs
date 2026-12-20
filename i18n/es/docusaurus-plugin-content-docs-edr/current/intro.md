---
title: Visión general · SEGARK EDR
sidebar_label: Visión general
slug: /
sidebar_position: 1
description: Qué es SEGARK EDR, cómo encajan la plataforma y el agente, cómo circulan los datos, la licencia gratuita de hasta 50 endpoints y por dónde empezar.
---

# SEGARK EDR

SEGARK EDR detecta ataques en servidores, ayuda a investigar qué pasó y responde en el propio host: lo aísla, termina procesos y pone archivos en cuarentena. Funciona completo en su entorno.

Esta documentación es para quienes instalan y operan: administradores de sistemas, de redes y equipos de SecOps.

:::warning[Beta]
SEGARK EDR está en beta, en el programa de acceso anticipado. Las funciones marcadas como **laboratorio** vienen desactivadas por defecto. La página [Versiones](https://www.segark.com/es/releases#edr) muestra el estado de cada función.
:::

## Las dos partes {#as-duas-partes}

| Parte | Qué hace | Dónde se ejecuta |
|---|---|---|
| **Plataforma** | Consola web, API y el gateway que recibe a los agentes. Guarda alertas, telemetría y el registro de auditoría. | Un servidor suyo, con Docker Compose. |
| **Agente** | Recoge eventos del sistema, detecta amenazas por firma y por comportamiento, aplica las políticas y ejecuta las acciones de respuesta. | Cada servidor Linux protegido. El agente Windows está en prerrelease, solo para evaluación ([detalles](instalacao/agente-windows.md)). |

## Cómo circulan los datos {#como-os-dados-circulam}

- El agente se conecta a la plataforma por TLS, en el **puerto del agente** (por defecto `9080`). La plataforma nunca abre conexiones hacia el agente.
- Las alertas y la telemetría quedan en la plataforma, en su entorno. La retención por defecto es de 90 días.
- La plataforma descarga los paquetes del agente y las actualizaciones de contenido de detección del servidor de distribución de SEGARK (`dl.segark.com`), autenticada con su licencia.
- Nada de su entorno se envía a SEGARK, salvo que un administrador active el [intercambio de inteligencia](https://www.segark.com/es/privacy#inteligencia).

## Código fuente {#código-fonte}

El código fuente de la plataforma está publicado en GitHub, en [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr), bajo la Elastic License 2.0. Las versiones están en [Releases](https://github.com/SEGARK-oficial/segark-edr/releases) y los cambios de cada una en el [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md). La [instalación](instalacao/plataforma.md) parte de ese repositorio.

## Licencia {#licença}

Toda instalación usa una licencia SEGARK, incluida la gratuita, que cubre hasta 50 endpoints. Cree una cuenta en [segark.com](https://www.segark.com), genere la licencia en el portal e impórtela en la consola en **Administração › Licença** (Administración › Licencia).

La licencia es lo que permite descargar el agente y el contenido de detección, sin ninguna configuración. Sin licencia importada, ningún agente puede registrarse y la plataforma no descarga ninguna versión del agente. Importe la licencia antes de instalar el primer agente ([primer acceso](instalacao/primeiro-acesso.md#licenca)).

Superar el límite de puestos solo impide que se registren agentes **nuevos**. Los agentes ya registrados siguen protegidos.

## Por dónde empezar {#por-onde-começar}

1. Revise los requisitos del [servidor](requisitos/servidor.md) y de los [endpoints](requisitos/endpoints.md).
2. Abra los [puertos y reglas de firewall](rede/portas-e-firewall.md).
3. [Instale la plataforma](instalacao/plataforma.md) y haga el [primer acceso](instalacao/primeiro-acesso.md).
4. [Instale el agente](instalacao/agente-linux.md) en los servidores.
5. Active la [detección por comportamiento](operacao/deteccao-comportamental.md) en modo sombra en un grupo piloto y mida el ruido antes de convertir reglas en alertas.
