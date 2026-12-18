---
title: Agente Linux
sidebar_position: 1
description: Códigos de salida del instalador, diagnóstico, cobertura del sensor, motor de comportamiento y problemas comunes del agente Linux.
---

# Solución de problemas: agente Linux

## Primer paso: el paquete de diagnóstico {#primeiro-passo-o-pacote-de-diagnóstico}

```bash
sudo /opt/sensor-spl/bin/sensor-diagnose
```

Genera un paquete en `/var/lib/sensor-spl/diagnose` con configuración, estado, versiones y las últimas líneas del journal. Es el archivo que soporte te va a pedir. También se genera solo cuando la instalación falla, y se puede recolectar desde la consola con la acción **Recolectar diagnóstico**.

Otros comandos útiles:

```bash
systemctl status 'sensor-*'                                          # estado dos serviços
journalctl -u 'sensor-*' --since '1 hour ago'                        # logs recentes
sudo /opt/sensor-spl/bin/sensor-installer verify                     # confere os arquivos instalados
sudo /opt/sensor-spl/bin/sensor-installer preflight                  # reavalia os requisitos do host
sudo /opt/sensor-spl/bin/sensor-updater status --config /etc/sensor-spl/updater.json
```

## Códigos de salida del instalador {#códigos-de-saída-do-instalador}

| Código | Causa | Qué hacer |
|---|---|---|
| `1` | No es Linux | — |
| `2` | No se ejecutó como root | Ejecuta con `sudo` |
| `5` | Menos de 2048 MiB libres en el sistema de archivos de `/opt` | Consulta [Poco espacio en /opt](#pouco-espaço-no-opt) |
| `9` | Arquitectura no soportada, o sin versión publicada para ella | Revisa `uname -m`: solo `x86_64` y `aarch64` |
| `13` | Falla de integridad (hash o firma) | No insistas. Genera un comando nuevo; si se repite, habla con soporte |
| `21` | glibc anterior a la 2.17 | Sistema demasiado antiguo |
| `29` | El PID 1 no es systemd | No soportado |
| `30` | Falta un comando (`curl`/`wget`, `tar`, `sha256sum`…) | Instala lo que indique el mensaje |
| `31` | Poco espacio en disco | Libera espacio en el directorio temporal |
| `33` | Plataforma inalcanzable o enlace rechazado | Consulta abajo |
| `38` | Kernel sin soporte para el sensor eBPF (anterior a la 4.18) | Actualiza el kernel o usa `--allow-degraded` |
| `39` | Kernel sin BTF | Consulta [Requisitos de los endpoints](requisitos/endpoints.md#kernel-sem-btf) |

### Código 33 {#código-33}

El mensaje indica la causa exacta. Las más comunes:

- **DNS o conexión rechazada**: el host no llega al gateway. Prueba `nc -vz edr.suaempresa.com.br 9080` y revisa el firewall ([Puertos y firewall](rede/portas-e-firewall.md)).
- **TLS o pin**: un proxy está inspeccionando TLS en el camino, o el certificado del gateway se cambió sin actualizar los pins.
- **Enlace vencido, revocado o ya usado**: genera otro comando. Cada descarga instala un solo host.
- **Sin asiento de licencia** (HTTP 409): la licencia llegó al límite. Libera asientos o amplía la licencia en el portal.

### Poco espacio en /opt {#pouco-espaço-no-opt}

El instalador exige 2048 MiB libres en el sistema de archivos donde está `/opt`. El mensaje indica cuánto hay:

```text
disk: 1389 MiB livres em /opt; necessário 2048 MiB
```

Algunas imágenes de nube de RHEL 8 dejan el `/` con 2 GB en LVM, y `/opt` queda en él. Revisa y amplía el volumen antes de instalar:

```bash
df -m /opt                      # espaço livre, em MiB, e o volume onde o /opt está
sudo vgs                        # espaço livre em cada grupo de volumes (VFree)
sudo lvs                        # nome do grupo e do volume
```

Si el grupo de volúmenes tiene espacio libre, amplía el volumen y el sistema de archivos de una vez, con los nombres que mostró `lvs`:

```bash
sudo lvextend -r -L +4G /dev/<grupo>/<volume>
```

Sin espacio en el grupo, agrega un disco al grupo o monta un volumen propio en `/opt`. Después ejecuta la instalación de nuevo; si el código `33` dice que el enlace ya fue usado, genera otro comando en la consola.

## El host no aparece en línea {#o-host-não-aparece-online}

1. `systemctl status sensor-agentd`: ¿el servicio está en ejecución?
2. `journalctl -u sensor-agentd -n 100`: busca errores de conexión o de certificado.
3. Revisa la hora: `timedatectl`. Una diferencia mayor de 5 minutos tumba la sesión.
4. Prueba el puerto del agente desde el host.

## Consumo alto de CPU {#consumo-alto-de-cpu}

Los programas que tocan muchos archivos (respaldo, compilación, bases de datos) generan muchos eventos. Crea exclusiones por ruta en la política del grupo de esos servidores, siempre en auditoría primero.

## Cobertura del sensor {#cobertura-do-sensor}

El sensor eBPF carga un conjunto de programas en el kernel. En un kernel antiguo, parte de ellos no se levanta, y el sensor sigue con el resto: el host queda en línea, pero ve menos.

En la consola: dispositivo, pestaña **Diagnóstico**, tarjeta **Salud del agente**, línea **Sensor eBPF**, con **Programas cargados** y **Programas anexados**.

En el host, el sensor registra la cobertura en cada inicio:

```bash
journalctl -u sensor-ebpf -b -o cat | grep -E '^\[(COVERAGE|COVERAGE-WARN|PROBE)\]'
```

Cómo leerlo:

- `[COVERAGE]` trae los totales: `programs` (los esperados), `loaded` (cargados), `attached` (anexados), `skipped` (por lo general, de recursos que solo se levantan cuando una regla activa los usa: es normal), `load_failed` y `attach_failed`.
- `[COVERAGE-WARN]` lista cada programa que no se levantó, con el motivo. Sin esa línea, todo lo esperado se levantó.
- `[PROBE] variante=` indica el canal de eventos: `Ringbuf` en los kernels nuevos, `Compat` en los que no tienen ring buffer (Ubuntu 20.04, por ejemplo).

Causas comunes, según lo que aparece en el motivo:

| En el motivo | Causa | Qué cambia |
|---|---|---|
| `file`: `nenhuma variante de 'file' utilizavel`; `mount`: `failed to create map` | Kernel sin almacenamiento por tarea (`BPF_MAP_TYPE_TASK_STORAGE`, a partir de la 5.11): RHEL/Rocky 8, Ubuntu 20.04 | Sin eventos de archivo y de montaje del sensor |
| `bpf_prog_attach failed` en `dns`, `tls`, `sock` o `cgroup_connect4`/`cgroup_connect6` | cgroup v1 o híbrido | Red reducida: las reglas que dependen de la conexión TCP no se disparan |
| `perf_event_open do uprobe negado (EACCES)` | La unit del sensor perdió la capacidad de anexar uprobes (un drop-in local, por ejemplo) | Sin los eventos de autenticación (PAM) |

Para saber qué cgroup usa el host:

```bash
stat -fc %T /sys/fs/cgroup      # cgroup2fs = v2; tmpfs = v1 ou híbrido
ls -d /sys/fs/cgroup/unified    # existe no modo híbrido
```

Lo que significa cada restricción por sistema está en [Requisitos de los endpoints](requisitos/endpoints.md#restrições-medidas-em-kernels-antigos). Si un host con kernel nuevo muestra programas que no se levantan, genera el [paquete de diagnóstico](#primeiro-passo-o-pacote-de-diagnóstico) y habla con soporte.

## Motor de comportamiento {#motor-comportamental}

El estado del [motor de comportamiento](operacao/deteccao-comportamental.md) de cada host aparece en el dispositivo, pestaña **Actividad › Línea de tiempo**, tarjeta **Motor de comportamiento (modo sombra)**. Muestra lo que el agente informa en el estado: modo efectivo y de la política, reglas cargadas, políticas rechazadas, eventos y observaciones descartados, fallas.

En el host:

```bash
journalctl -u sensor-ebpf -o cat | grep '\[COMPORTAMENTO\]' | tail -n 20
```

En el arranque, el sensor registra el paquete y el modo, por ejemplo `[COMPORTAMENTO] pacote builtin:<id> (… regras Linux); modo off pela política`. Con la sombra activada aparece `[COMPORTAMENTO] motor em sombra: … regras Linux`.

| En la tarjeta | Causa probable | Qué hacer |
|---|---|---|
| "El agente aún no informó el estado del motor de comportamiento" | Agente anterior al motor | [Actualiza el agente](operacao/atualizacoes.md) |
| **Modo de la política** Desactivado, aunque la versión publicada esté en Sombra | La política aún no llegó al host, o fue rechazada | Revisa **Política aplicada** y **Políticas rechazadas** en la misma tarjeta. Después de recibir la política, el sensor la aplica en pocos segundos |
| **Políticas rechazadas** mayor que cero | El agente rechazó una versión de la política del motor y mantuvo la anterior | Recolecta el diagnóstico y habla con soporte |
| **Reglas en alerta / con modo en otra versión**: el segundo número mayor que cero | Una regla promovida cambió de versión en el paquete y volvió a la sombra | [Promueve la versión nueva](operacao/deteccao-comportamental.md#quando-uma-regra-muda-de-versão) con una medición nueva |
| **Observaciones emitidas / descartadas**: descartes en aumento | Una regla ruidosa llegó al tope de 60 por minuto en el host | Revisa el conteo por regla en la misma tarjeta y [desactiva la regla](operacao/deteccao-comportamental.md#2-desligar-uma-regra-ruidosa) si es el caso |
| **Eventos evaluados / descartados (cola llena)**: descartes en aumento | El host genera más eventos de los que el motor logra evaluar | Recolecta el diagnóstico y habla con soporte |
| **Fallas contenidas del motor** mayor que cero | El motor falló y reinició vacío. Después de 5 fallas queda desactivado hasta que el sensor se reinicie | Recolecta el diagnóstico y habla con soporte |
| Una regla nunca se dispara en un kernel antiguo | El sensor no recibe los eventos de los que ella depende | Consulta la [cobertura del sensor](#cobertura-do-sensor) |
