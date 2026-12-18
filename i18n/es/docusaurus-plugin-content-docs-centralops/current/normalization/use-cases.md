---
sidebar_position: 5
title: "Casos de Uso — Guías Paso a Paso"
description: Paso a paso para crear, probar con Dry Run y activar un mapeo en la pantalla Mapeos, con ejemplos de Microsoft Defender, Sophos y un vendor nuevo.
---

# Casos de Uso — Guías Paso a Paso

Esta página muestra, paso a paso en la interfaz, cómo crear y activar un mapeo que transforma los eventos de un vendor al formato estandarizado de CentralOps. Usa ejemplos reales (Microsoft Defender, Sophos y un vendor nuevo desde cero) para guiarte desde el primer evento recibido hasta el evento normalizado listo para entregarse a los destinos.

Un mapeo le dice a CentralOps **qué campos del evento original corresponden a qué campos del formato estándar** (severidad, dispositivo, usuario, indicadores). Creas y editas todo esto mediante formularios en la pantalla de Mapeos — no necesitas escribir ningún código.

## Cuándo usar {#quando-usar}

- **Onboarding de un nuevo vendor:** acabas de conectar una integración (por ejemplo, un EDR nuevo) y los eventos llegan, pero con campos del vendor. Necesitas crear un mapeo para que severidad, host e indicadores aparezcan correctamente en los destinos, que es donde buscas el evento.
- **Campos faltantes en las alertas:** los analistas se quejan de que el nombre del host o el usuario no aparece en una alerta de phishing. Abres el mapeo de ese vendor, identificas el campo de origen que está sin vincular y lo corriges.
- **El vendor cambió el formato:** el proveedor empezó a enviar la severidad como texto ("high") en lugar de número, y los eventos comenzaron a caer en Cuarentena. Ajustas la conversión de severidad en el mapeo y reprocesas.

---

## Antes de empezar: el ciclo de un mapeo {#antes-de-começar-o-ciclo-de-um-mapeamento}

Todo mapeo sigue el mismo ciclo en la pantalla **Normaliza -> Mapeos**:

1. **Crear / abrir** el mapeo del vendor.
2. **Vincular los campos** de origen (del vendor) a los campos de destino (formato estándar).
3. **Probar** con eventos de muestra usando la simulación (Dry Run), sin afectar producción.
4. **Revisar la cobertura** — qué campos del vendor quedaron fuera.
5. **Activar** — a partir de ahí los eventos pasan a normalizarse y siguen hacia la entrega.

Los ejemplos de abajo aplican este mismo ciclo a vendors de complejidad creciente.

---

## Qué debe completar todo mapeo {#o-que-todo-mapeamento-precisa-preencher}

Independientemente del vendor, el resultado estandarizado siempre tiene un conjunto de campos básicos. Al armar el mapeo, asegúrate de que estos estén vinculados a algún origen:

| Campo estandarizado | Qué representa | ¿Obligatorio? |
|-------------------|------------------|--------------|
| Tipo de evento | La categoría del evento (ej.: detección de seguridad) | Sí |
| Hora | Cuándo ocurrió el evento | Sí |
| Identificador | ID único del evento en el vendor | Sí |
| Severidad | La gravedad, estandarizada en una escala común | Sí |
| Título / mensaje | El resumen legible de lo que ocurrió | Recomendado |
| Dispositivo | Host, máquina o equipo involucrado | Recomendado |
| Usuario / actor | Quién estaba involucrado | Recomendado |
| Indicadores | IPs, correos, hashes, archivos, procesos (los IOCs) | Recomendado |
| Identificación del producto | Nombre y fabricante de la herramienta de origen | Recomendado |

Los campos obligatorios son los que, si no se completan, hacen que el evento vaya a **Cuarentena**. Mapéalos siempre primero.

---

## Caso 1: Microsoft Defender for Endpoint (detección) {#caso-1-microsoft-defender-for-endpoint-detecção}

**Vendor:** Microsoft Defender XDR
**Tipo de evento:** alerta de detección en endpoint
**Complejidad:** alta (varios indicadores, evento con estructura anidada)

Defender es un vendor de primera clase en CentralOps, integrado tanto como fuente como destino. Este caso refuerza que la plataforma es vendor-neutral: la misma normalización vale para Sophos, Microsoft, Wazuh o cualquier otra herramienta.

### El desafío de este evento {#o-desafio-deste-evento}

Una alerta de detección de Defender trae una lista de evidencias, y cada evidencia puede ser un archivo, un proceso o un usuario. Quieres que **cada una de esas evidencias se convierta en un indicador separado** en el evento estandarizado, para que los analistas puedan pivotar por hash, por nombre de proceso o por usuario.

### Pasos en la interfaz {#passos-na-interface}

1. Ve a **Normaliza -> Mapeos** y haz clic para crear un nuevo mapeo.
2. Selecciona el vendor (Microsoft Defender) y el tipo de evento de detección.
3. Completa los campos básicos:
   - **Severidad:** Defender envía texto ("informational", "low", "medium", "high", "critical"). Configura la conversión a la escala estándar de severidad de CentralOps.
   - **Estado:** Defender clasifica como verdadero positivo / falso positivo. Vincula ese campo al estado estandarizado.
   - **Hora, identificador y título** vinculados a los campos correspondientes de la alerta.
   - **Dispositivo y usuario** vinculados al nombre/ID de la máquina y al responsable asignado.
4. Configura los **indicadores** a partir de la lista de evidencias. Como la lista mezcla tipos distintos, separa un indicador para cada tipo:
   - ruta y hash de archivo,
   - nombre de proceso y línea de comandos,
   - usuario.

   Cuando la evidencia trae una lista, marca la opción que genera **un indicador por ítem** de la lista, para no perder evidencias.
5. Habilita la **eliminación de duplicados** de los indicadores, para que valores repetidos (ej.: el mismo destinatario citado dos veces) aparezcan solo una vez.
6. Haz clic en **Dry Run** con eventos de muestra y revisa el resultado.

### Resultado esperado {#resultado-esperado}

Una vez activado, una alerta de "credential dumping" de Defender llega normalizada ya con:

- severidad estandarizada,
- estado (verdadero/falso positivo) traducido,
- host, sistema operativo y analista responsable completados,
- y una lista de indicadores con el archivo `lsass.dmp`, su hash, el proceso `ntdsutil.exe`, la línea de comandos y el usuario, cada uno con posibilidad de búsqueda en el destino al que CentralOps entregó el evento (tu SIEM, data lake o bucket).

> **Sobre la escala de severidad:** cada vendor usa una escala propia. El mapeo traduce la escala del vendor a la escala estandarizada de CentralOps. Verifica siempre en la simulación que "medium", "high", etc. hayan caído en el nivel esperado.

---

## Caso 2: Detección de Sophos XDR (correo) {#caso-2-detecção-do-sophos-xdr-e-mail}

**Vendor:** Sophos Central
**Tipo de evento:** detección de seguridad de correo (phishing)
**Complejidad:** alta (campo anidado con detalles de correo, varios indicadores)

### El desafío de este evento {#o-desafio-deste-evento-1}

Sophos entrega la detección como un evento "plano", pero los detalles más útiles (IP del cliente, remitente, destinatarios y adjuntos) vienen empaquetados dentro de un campo anidado. Quieres **abrir ese campo anidado** y extraer de allí los indicadores.

### Pasos en la interfaz {#passos-na-interface-1}

1. En **Normaliza -> Mapeos**, crea un nuevo mapeo para Sophos (tipo detección).
2. Habilita el **preprocesamiento del campo anidado**: indica qué campo del evento contiene los detalles de correo empaquetados, para que CentralOps lo expanda y ponga a disposición del mapeo los campos internos (IP, remitente, destinatarios, adjuntos).
3. Completa los campos básicos (tipo, hora, identificador, título, dispositivo).
   - **Severidad:** Sophos envía un número. Vincúlalo directamente al campo de severidad — verifica en la simulación que el rango numérico de Sophos tenga sentido en la escala estándar (consulta la nota de abajo).
   - **Título:** usa la regla de detección como título principal y configura un **valor alternativo** (el tipo de ataque) para el caso de que el título llegue vacío.
4. Mapea las **tácticas MITRE ATT&CK** provenientes del evento al formato estandarizado, para enriquecer la investigación.
5. Configura los **indicadores** a partir de los campos ya expandidos del correo:
   - IP de origen,
   - correo del remitente,
   - correos de los destinatarios (genera **un indicador por destinatario**),
   - hash y nombre de cada adjunto (genera **un indicador por adjunto**).
6. Habilita la **eliminación de duplicados** de los indicadores.
7. Ejecuta el **Dry Run** y revisa la cobertura.

### Resultado esperado {#resultado-esperado-1}

Una detección de phishing de Sophos llega normalizada con la IP del remitente, el correo del atacante, los dos destinatarios como indicadores separados, y los dos adjuntos (con nombre y hash) — todo listo para correlación y bloqueo.

> **Sobre la severidad de Sophos:** Sophos usa una escala numérica propia. Por defecto, el valor se almacena tal como llegó, sin reescalar. Si tu equipo necesita alinear esa escala con la severidad estandarizada de CentralOps, configura una conversión de valores en el mapeo. Decídelo de forma consciente — no dejes que ocurra por accidente.

---

## Caso 3: Alerta de Sophos (firewall / EDR) {#caso-3-alerta-do-sophos-firewall--edr}

**Vendor:** Sophos Central
**Tipo de evento:** alerta de firewall o EDR
**Complejidad:** media (sin campo anidado, indicadores simples)

### El desafío de este evento {#o-desafio-deste-evento-2}

Las alertas de Sophos son más simples que las detecciones: todos los datos ya vienen planos. Aquí el foco es mostrar las **diferencias** respecto al Caso 2.

### Diferencias respecto al mapeo de detección {#diferenças-em-relação-ao-mapeamento-de-detecção}

| Aspecto | Detección (Caso 2) | Alerta (Caso 3) |
|---------|-------------------|-----------------|
| Campo anidado | Necesita expandir el campo de correo | No hay — todo ya es plano |
| Hora | Un único campo de hora | Prueba la hora de creación y, si falta, usa la de registro como alternativa |
| Severidad | Número directo | Texto ("high", "medium"…) — configura la conversión a la escala estándar |
| Indicadores | IPs, correos, hashes (listas) | Solo host e identificador del tenant — sin listas |
| Tácticas MITRE | Presentes | Ausentes — no las mapees |

### Pasos en la interfaz {#passos-na-interface-2}

1. Crea el mapeo de alerta de Sophos en **Normaliza -> Mapeos**.
2. Configura la **hora** con un valor alternativo: usa la hora de creación como principal y la de registro como respaldo.
3. Configura la **severidad por texto**, traduciendo "critical/high/medium/low/info" a la escala estandarizada.
4. Vincula **dispositivo** (nombre, host, tipo) y **usuario** (nombre, ID) a los campos del agente y de la persona.
5. Configura indicadores simples: identificador y nombre del dispositivo e identificador del tenant.
6. Ejecuta el **Dry Run** y activa.

---

## Caso 4: Vendor nuevo desde cero (plantilla) {#caso-4-vendor-novo-do-zero-template}

**Vendor:** Acme EDR (ficticio)
**Tipo de evento:** detección / amenaza
**Complejidad:** punto de partida para un vendor aún no soportado

### Escenario {#cenário}

Estás integrando "Acme EDR", una plataforma de detección de endpoint nueva. Ya recibiste algunos eventos de ejemplo y quieres tener un mapeo funcional en unos 30 minutos.

### Paso 1: Mira qué campos espera el estándar {#passo-1-veja-quais-campos-o-padrão-espera}

Antes de mapear, recuerda los campos básicos que todo evento estandarizado necesita (consulta la tabla al inicio de esta página): tipo, hora, identificador, severidad, dispositivo, usuario, indicadores e identificación del producto. Ese es tu "esqueleto".

### Paso 2: Compara los campos del vendor con el estándar {#passo-2-compare-os-campos-do-vendor-com-o-padrão}

Mira un evento de muestra de Acme y anota la correspondencia. Por ejemplo, para un evento como este:

- `event_id` -> identificador del evento
- `timestamp` -> hora
- `alert_name` -> título
- `alert_severity` -> severidad
- `machine.hostname` -> nombre del dispositivo
- `user.username` -> usuario
- `process.name`, `file.path`, `file.hash` -> indicadores (IOCs)

Esa tabla de correspondencia es lo que vas a reproducir en los formularios del mapeo.

### Paso 3: Arma el mapeo inicial {#passo-3-monte-o-mapeamento-inicial}

1. En **Normaliza -> Mapeos**, crea un nuevo mapeo y selecciona el vendor Acme.
2. Completa primero los **campos obligatorios** (tipo, hora, identificador, severidad) — así fallas pronto si algo falta.
3. A continuación, vincula **dispositivo** y **usuario**.
4. Por último, configura los **indicadores** (nombre del proceso, ruta del archivo, hash).
5. Completa la identificación del producto (nombre "Acme EDR", fabricante "Acme").

### Paso 4: Prueba con la simulación (Dry Run) {#passo-4-teste-com-a-simulação-dry-run}

1. Guarda el mapeo.
2. Haz clic en **Dry Run** con tus eventos de muestra.
3. Revisa el resultado:
   - **¿Pasaron todos los eventos?** Busca campos marcados como "100% valor predeterminado" — señal de que el vínculo no tomó nada y necesitas ajustar el origen.
   - **¿Algún evento fue a Cuarentena?** Mira el motivo — normalmente es un campo obligatorio ausente o una conversión (ej.: de hora) que falló.
   - **¿Algún campo del vendor quedó fuera?** La pantalla de **Drift** (en Normaliza -> Drift) lista los campos nuevos/no usados. Decide cuáles vale la pena mapear.

### Paso 5: Itera con base en los hallazgos {#passo-5-itere-com-base-nos-achados}

Ejemplos típicos de ajustes después de la simulación:

| Hallazgo en la simulación | Acción |
|---------------------|------|
| Un campo de IP de red aparece en la mitad de los eventos, pero no está mapeado | Agrégalo como indicador, generando uno por ítem de la lista |
| La severidad a veces llega vacía y cae en el valor predeterminado | Marca esa regla como intencional, para que el panel no la acuse como problema |
| Un campo (ej.: proceso padre) no es accionable | Ignóralo — no necesitas mapear todo |

### Paso 6: Activa — y el evento sigue hacia la entrega {#passo-6-ative--e-o-evento-segue-para-a-entrega}

Cuando la simulación muestre una cobertura razonable (la mayoría de los campos mapeada o ignorada conscientemente):

1. **Guarda** el mapeo — CentralOps registra una nueva versión.
2. **Activa** el mapeo — los eventos pasan a normalizarse.
3. A partir de ahí, cada evento normalizado **sigue automáticamente hacia la entrega**:
   - Si hay **reglas de enrutamiento activas**, el evento se envía a los destinos que coinciden con las condiciones (severidad, vendor, etc.).
   - Si ninguna regla aplica, el evento sigue al **destino predeterminado**, garantizando que nada se pierda.
   - Un mismo evento puede enviarse a **varios destinos al mismo tiempo** (por ejemplo, un camino hacia el SIEM principal y otro hacia almacenamiento de bajo costo).

> La creación y activación de reglas de enrutamiento y la configuración de destinos las hace el administrador, en las pantallas **Enruta -> Rutas** y **Enruta -> Destinos** (visibles solo para administradores). Consulta [Enrutamiento y Destinos](../outputs/routing.md) y [Destinos](../outputs/destinations.md).

---

## Resumen del flujo {#resumo-do-fluxo}

| Fase | Acción | Dónde, en la interfaz | Esfuerzo |
|------|------|--------------------|---------|
| Descubrimiento | Revisar eventos de muestra y los campos del vendor | Normaliza -> Mapeos / Drift | ~5 min |
| Esqueleto | Completar los campos obligatorios (tipo, hora, ID, severidad) | Normaliza -> Mapeos | ~5 min |
| Mapeo | Vincular dispositivo, usuario e indicadores | Normaliza -> Mapeos | ~10 min |
| Pruebas | Ejecutar Dry Run, revisar drift e iterar | Mapeos + Drift | ~10 min |
| Activación | Guardar y activar el mapeo | Normaliza -> Mapeos | ~5 min |
| **Total** | | | **~35 min** |

**Consejos:**

- Empieza siempre por los campos obligatorios — así el evento falla pronto y de forma visible si falta algo crítico.
- Para campos que pueden venir en más de un lugar del evento, configura un **valor alternativo**.
- Para listas (varios destinatarios, varios adjuntos), genera **un indicador por ítem**.
- Ejecuta el Dry Run temprano y con frecuencia — detecta la mayor parte de los problemas antes de producción.
- Una vez activado, el resultado es **vendor-neutral**: el mismo evento normalizado puede ir a cualquier destino configurado.
- Si algún comportamiento de enrutamiento o destino no está disponible para ti, probablemente es exclusivo del administrador — habla con el administrador de la plataforma.
