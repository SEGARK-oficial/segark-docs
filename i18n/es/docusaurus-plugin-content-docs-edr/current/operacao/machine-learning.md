---
title: Machine learning
sidebar_position: 4
description: Los modelos de machine learning ELF y PE de SEGARK EDR para ejecutables Linux y Windows, los modos desactivado, informe, alerta y bloqueo, y lo que aplica en esta versión.
---

# Machine learning

:::caution[Laboratorio]
Desde la versión 1.2.0 el modelo de **ELF viene activado** en la política de protección contra amenazas: en **bloqueo** cuando la política tiene la aceptación de prevención, en **alerta** sin ella. En esta fase el modelo publicado aún no tiene un rango de bloqueo medido y, en la práctica, **solo alerta**: no bloquea ni pone archivos en cuarentena. El modelo de **PE** sigue desactivado.
:::

SEGARK EDR tiene dos modelos de machine learning que dan a cada ejecutable una puntuación de riesgo. Complementan las firmas y las reglas de comportamiento: detectan variantes de malware que todavía no tienen firma.

| Modelo | Evalúa | Dónde se ejecuta |
|---|---|---|
| ELF | Ejecutables Linux | Agente Linux, en el escaneo en tiempo real y en los escaneos |
| PE | Ejecutables Windows | Agente Windows (pre-release) |

- El análisis se ejecuta en el propio host, sin enviar el archivo.
- Del host salen solo atributos numéricos del archivo, y solo si el [intercambio de inteligencia](https://www.segark.com/es/privacy#inteligencia) está activado.
- Los modelos se actualizan como contenido firmado, junto con las reglas. Publicar un modelo nuevo no activa nada.
- Una alerta de ML aparece en **Detecciones** con el origen **Aprendizaje automático**. Filtra por ese origen en el triaje.

## Los modos {#os-modos}

| Modo | Qué ocurre |
|---|---|
| **Desactivado** | No se calcula nada. Predeterminado del PE. |
| **Informe** | El modelo puntúa y registra, sin generar alerta. Úsalo para medir el ruido en tu entorno. |
| **Alerta** | El archivo por encima del umbral se convierte en una detección solo de alerta: se permite el acceso, no se termina ni se pone en cuarentena nada. |
| **Bloqueo** (solo ELF) | Predeterminado del ELF con la aceptación de prevención. Niega la ejecución de un ELF en el rango de bloqueo del modelo, cuando el modelo firmado declara ese rango como medido. El modelo de esta fase no lo declara, así que el efecto es el mismo del modo alerta. |

Si otra capa (firma, base de hashes, lista de bloqueo, reputación) decide bloquear el mismo archivo, su bloqueo sigue como siempre.

Pasa de un modo a otro solo después de revisar los resultados del anterior.

## Qué activa cada modelo en esta versión {#o-que-liga-cada-modelo-nesta-versão}

| | ELF (Linux) | PE (Windows) |
|---|---|---|
| Quién define el modo | La política firmada del dispositivo | Una clave del registro, en el propio host |
| Desde la consola | En la política de protección contra amenazas. La política efectiva del dispositivo muestra el modo que recibe el agente | Aún no: la consola no administra la clave |
| Bloqueo | Solo con la aceptación de prevención; en esta fase el modelo aún no bloquea | No existe |

### Activar el modelo de PE en un host Windows de evaluación {#ligar-o-modelo-de-pe-num-host-windows-de-avaliação}

En un símbolo del sistema con privilegios elevados (Administrador), elige el modo:

```bat
:: 1 = relatório (só registra no log do agente)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 1 /f /reg:64

:: 2 = alerta (detecção só de alerta no console)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 2 /f /reg:64

:: 0 = desligado (o padrão)
reg add HKLM\SOFTWARE\sensor-spl\PeMl /v Mode /t REG_DWORD /d 0 /f /reg:64
```

El agente vuelve a leer la clave cada 30 segundos, sin reiniciar. Cualquier valor distinto de `1` o `2` equivale a desactivado.

En el modo alerta, cada archivo genera como máximo una alerta por modelo cada 24 horas. Para silenciar un falso positivo, incluye el SHA-256 del archivo en **Archivos permitidos (SHA-256)** en la política, o la ruta en **Exclusiones del escaneo bajo demanda (Windows)**.
