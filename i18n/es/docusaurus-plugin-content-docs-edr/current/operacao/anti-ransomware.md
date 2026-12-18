---
title: Anti-ransomware
sidebar_position: 3
description: Cómo el anti-ransomware de SEGARK EDR detecta y contiene ransomware con archivos señuelo y restauración, los modos, las exclusiones y qué hacer después de una alerta.
---

# Anti-ransomware

El anti-ransomware reconoce un programa, o un cliente de recurso compartido de red (SMB/Samba), que cifra o destruye archivos en secuencia. Usa el patrón de modificación de los archivos y **archivos señuelo** distribuidos en carpetas que un ransomware suele recorrer.

## Modos {#modos}

| Modo | Qué ocurre |
|---|---|
| **Desactivado** | Nada. |
| **Auditoría** | Genera la alerta, sin interrumpir. Úsalo en grupos piloto o para programas legítimos que reescriben muchos archivos, hasta crear la exclusión. |
| **Bloqueo** (predeterminado) | Contiene el ataque y, con la restauración activada, deshace los cambios a partir de las copias guardadas antes de cada modificación. |

En Linux, la restauración cubre **solo datos de usuario**: nunca rutas del sistema ni archivos escritos por un gestor de paquetes. Los agentes antiguos reciben el modo auditoría, sin restauración, hasta que se actualicen.

## Después de una alerta {#depois-de-um-alerta}

La alerta tiene severidad alta y técnica MITRE ATT&CK T1486. En la alerta, quien tiene el rol Respondedor puede:

- **Rehacer rollback**, para restaurar de nuevo si algún archivo no volvió;
- **Liberar** el programa, cuando era legítimo (y luego crear la exclusión en la política).

Estas acciones están disponibles para hosts Linux.

## Estados de la alerta {#estados-do-alerta}

La alerta solo dice **contenido** cuando el sensor confirma que terminó el proceso del ataque y que no ocurrió nada más después. Solicitar la contención no basta. El estado aparece en la parte superior de la alerta, con el motivo:

| Estado | Cuándo | Severidad |
|---|---|---|
| **Detectado: bloqueo solicitado, contención no confirmada** | El agente solicitó la contención y la confirmación aún no llegó | Alta |
| **Contención falló** | No se terminó ningún proceso del ataque, o el ataque continuó después de la terminación | Crítica |
| **Contención parcial** | Parte de los procesos se terminó, pero alguno siguió activo | Crítica |
| **Contenido** | El ataque se terminó y no ocurrió nada más después | Alta |
| **Contenido y revertido** | Contenido, y el rollback restauró todo | Alta |
| **Contenido, revertido parcialmente** | Contenido, y el rollback restauró solo una parte | Alta |
| **Contenido, con daño irreversible** | Contenido, pero hay archivos perdidos sin copia | Crítica |

La severidad solo sube sola, nunca baja. Cuando la alerta está en un caso, el cambio de estado aparece en la línea de tiempo del caso.

Si el sensor se cae o se reinicia mientras hay un ransomware o una manipulación del agente abiertos, se emite de inmediato una alerta crítica de **sensor caído durante incidente**, en el mismo caso. En esa situación, aísla el host y verifícalo mediante Live Response.

## Exclusiones {#exclusões}

Los programas de respaldo y de compresión pueden parecer ransomware. Exclúyelos por la ruta o por la huella digital (SHA-256) del ejecutable en la política. Agregar una exclusión exige la aprobación de un segundo administrador.

![Alerta de ransomware con las acciones Rehacer rollback y Liberar](/img/edr/anti-ransomware/alerta.png)
