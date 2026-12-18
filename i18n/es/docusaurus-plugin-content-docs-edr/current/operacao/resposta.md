---
title: Respuesta
sidebar_position: 5
description: "Respuesta a incidentes en SEGARK EDR: aislar hosts, terminar procesos, cuarentena, respuesta automática en la política y Live Response grabado, por rol."
---

# Respuesta a incidentes

Las acciones de respuesta son firmadas por la plataforma y verificadas por el agente antes de ejecutarse. Toda acción queda en la pista de auditoría.

## Acciones {#ações}

| Acción | Rol mínimo | Observación |
|---|---|---|
| Aislar host | Respondedor | Bloquea la red, excepto la plataforma y las redes de gestión configuradas |
| Escanear ahora | Respondedor | Escaneo bajo demanda |
| Limpiar amenazas | Respondedor | |
| Terminar proceso, borrar archivo, enviar y descargar archivo | Respondedor | |
| Recopilar diagnóstico | Respondedor | Genera el paquete de diagnóstico del agente |
| Restaurar o borrar de la cuarentena | El Respondedor lo solicita, **un administrador distinto lo aprueba** | Evita que una sola persona libere un archivo malicioso |

Aislar, escanear y actualizar también funcionan en lote, desde la lista de dispositivos.

:::tip[Antes de aislar un servidor]
Confirma que la red desde la que administras el servidor está en las redes de gestión. De lo contrario, el aislamiento también corta tu SSH.
:::

## Respuesta automática {#resposta-automática}

Además de las acciones que solicitas desde la consola, el agente puede actuar por sí solo. Cada tipo tiene su propio control en la política:

| Respuesta automática | Dónde se controla | Valor predeterminado |
|---|---|---|
| Terminar el proceso que abrió o ejecutó un archivo malicioso | Sección **Escaneo en tiempo real (on-access)** | Activada |
| Terminar el proceso según las reglas de detección del sensor Linux (por ejemplo, shell reverso) | Sección **Respuesta automática del sensor**: **Ejecutar las acciones de terminación de las reglas** y **Terminar de verdad** (desactivado = solo registra) | Activada |
| Aislar el dispositivo ante una detección | Sección **Respuesta automática del sensor** | **Desactivada** |
| Terminar el proceso de una regla del motor de comportamiento | Pestaña **Respuesta automática** de la política | **Desactivada** y en dry-run |

Las tres primeras dependen de la **Prevención activa (aceptación del cliente)**: sin ella, las detecciones solo generan alertas.

La respuesta del motor de comportamiento tiene un interruptor global, dry-run, un tope por minuto y permiso por regla y versión, y **en esta versión no ejecuta ninguna acción**: en dry-run solo registra lo que haría. Consulta [Detección de comportamiento](operacao/deteccao-comportamental.md#4-resposta-automática).

## Live Response {#live-response}

Una terminal en el host, abierta desde la consola, sin puerto de entrada en el endpoint.

- Exige el rol Respondedor y MFA.
- La sesión está autenticada y **se graba desde la primera tecla**. La transcripción solo admite adiciones.

![Sesión de Live Response grabada y auditada](/img/edr/resposta/live-response.png)
