---
title: Requisitos del servidor
sidebar_position: 1
description: "Lo que el servidor de SEGARK EDR necesita antes de instalar: Linux con Docker Compose v2, nombre DNS, NTP, salida HTTPS y los servicios que ejecuta."
---

# Requisitos del servidor de la plataforma

La plataforma se ejecuta en **un servidor Linux con Docker Compose**. Una instalación atiende a una empresa: cada empresa tiene su propia pila, con datos, claves y certificados separados.

## Software {#software}

| Elemento | Requisito |
|---|---|
| Sistema operativo | Linux de 64 bits con Docker Engine. |
| Arquitectura | `x86_64` (`linux/amd64`) o `arm64` (`linux/arm64`). |
| Orquestación | Docker Compose v2 (el comando `docker compose`). Kubernetes y Helm no están soportados. |
| Nombre DNS | Un nombre que los agentes resuelvan al servidor, por ejemplo `edr.suaempresa.com.br`. El certificado del gateway se emite para él. |
| Hora | Reloj sincronizado por NTP. Los agentes rechazan diferencias mayores de 5 minutos. |
| Salida a internet | En la instalación y en cada actualización de la plataforma: HTTPS hacia `github.com`, `ghcr.io`, Docker Hub, PyPI y el registry de npm, para descargar el código y construir las imágenes. Siempre: HTTPS hacia `dl.segark.com`, para descargar paquetes del agente y contenido de detección. Vea [Puertos y firewall](rede/portas-e-firewall.md#saida-instalacao). |

## Qué se ejecuta en el servidor {#o-que-roda-no-servidor}

| Servicio | Función | Límite de memoria |
|---|---|---|
| PostgreSQL 15 | Dispositivos, usuarios, políticas, acciones y auditoría | 2 GB |
| ClickHouse 24.3 | Telemetría y alertas (data lake) | 4 GB |
| Gateway | Recibe a los agentes | 1 GB (2 vCPU) |
| API | Atiende a la consola | 768 MB (1 vCPU) |
| Firmador | Firma políticas, acciones y actualizaciones | 256 MB |
| nginx, relay, sincronización de versiones | Borde TLS y servicios de apoyo | 256 MB cada uno |

Los límites de memoria suman unos **9 GB**, sin contar el sistema operativo.

## Dimensionamiento {#dimensionamento}

:::caution[En validación]
Aún no publicamos cifras oficiales de CPU, memoria y disco por tamaño de flota. La prueba de carga interna mostró que, por encima de unas 9.000 filas de telemetría por segundo, la latencia de escritura supera 1 segundo. Mida en su hardware antes de dimensionar para producción.
:::

| Flota | vCPU | RAM | Disco (90 días de retención) |
|---|---|---|---|
| Piloto, hasta 50 endpoints | _por definir_ | _por definir_ | _por definir_ |
| Hasta 500 endpoints | _por definir_ | _por definir_ | _por definir_ |

Use disco SSD para el volumen de ClickHouse y deje el volumen de copias de seguridad en otro disco.

## Antes de seguir {#antes-de-seguir}

- [ ] Servidor x86_64 o arm64 con Docker y Compose v2
- [ ] Nombre DNS del gateway creado
- [ ] NTP funcionando
- [ ] Salida HTTPS permitida hacia `dl.segark.com` y, durante la instalación, hacia `github.com`, `ghcr.io`, Docker Hub, PyPI y el registry de npm
- [ ] Licencia generada en el portal de SEGARK
