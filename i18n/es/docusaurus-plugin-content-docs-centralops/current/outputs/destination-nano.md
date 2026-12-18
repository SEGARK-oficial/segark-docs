---
sidebar_position: 12
title: "Destino: nano SIEM"
description: Entrega eventos ya normalizados al nano SIEM, eligiendo entre los dos caminos de entrega y sabiendo qué cobra cada uno a cambio.
---

# Destino: nano SIEM

nano es un SIEM liviano que guarda los eventos en ClickHouse y acepta OCSF ya listo. Como CentralOps ya recolecta del fabricante, normaliza a OCSF 1.8, enriquece y reduce, el encaje es directo: entregas el evento normalizado y nano se encarga de la búsqueda, la detección y la investigación.

Esta pantalla solo aparece para los administradores de la plataforma.

![Pantalla de Destinos de la consola](/img/centralops/console/console-destinos.png)

## Dos caminos, y no son equivalentes {#dois-caminhos-e-eles-não-são-equivalentes}

nano abre dos puertas de entrada y la elección entre ellas tiene consecuencias. Lee esta sección antes de crear el destino, porque cambiar de camino después significa rehacer la configuración de ambos lados.

| | **Entrega directa** | **Entrega por colector (HEC)** |
|---|---|---|
| Cómo funciona | CentralOps escribe directamente en la base de datos de nano | CentralOps entrega al servicio de nano, que escribe |
| Qué configuras en nano | Un usuario de base de datos con permiso de escritura | Un token de ingesta y un archivo de traducción |
| Quién escribe | CentralOps, con credencial de base de datos | El propio nano, con sus credenciales |
| Latencia | Menor: un salto menos | Algo mayor |
| Si nano cambia por dentro | La entrega puede detenerse | Sigue funcionando |
| Necesita permiso de base de datos | Sí | No |

### Cuándo elegir la entrega directa {#quando-escolher-a-entrega-direta}

Es el camino más corto y el de menor latencia. El evento sale de CentralOps y entra a la base de datos de nano sin intermediario.

Lo que ganas:

- **Nada se reprocesa.** nano recibe exactamente el OCSF que produjo CentralOps.
- **Menos partes móviles.** No hay archivo de traducción que mantener.
- **Un salto menos**, lo que se nota en la latencia cuando el volumen es alto.

Lo que pagas:

- **Depende de permisos de base de datos.** El usuario de ingesta debe poder escribir en la tabla de destino **y** tener acceso a algunas tablas internas que nano usa para armar sus estadísticas. Si falta cualquiera, la escritura es rechazada. Consulta [Cuando la escritura es rechazada por permiso](#quando-a-gravacao-e-recusada-por-permissao).
- **Sigue los cambios internos de nano.** Una actualización que toque la estructura interna puede exigir ajustar el permiso otra vez.
- **La conexión puede estar perfecta y la escritura fallar igual.** Es el punto que más confunde, y está explicado en [Lo que la prueba de conexión no dice](#o-que-o-teste-de-conexao-nao-diz).

### Cuándo elegir la entrega por colector {#quando-escolher-a-entrega-por-coletor}

Aquí CentralOps conversa con el servicio de ingesta de nano, y quien escribe en la base de datos es nano.

Lo que ganas:

- **Ningún permiso de base de datos.** Usas un token de ingesta. El problema de permisos simplemente no existe en este camino.
- **Resistente a cambios internos.** Si nano reorganiza sus tablas, tu entrega sigue en pie.
- **Errores más legibles.** El servicio responde con mensajes de aplicación, no con errores de base de datos.

Lo que pagas:

- **Un archivo de traducción del lado de nano.** No reprocesa nada, solo convierte el formato de entrega al formato que nano guarda. Está descrito en el [paso a paso](#caminho-b-entrega-por-coletor-hec).
- **Un salto más**, y por lo tanto algo más de latencia.

**Ante la duda, elige la entrega por colector.** Cuesta un archivo más y devuelve independencia: tu ingesta deja de depender de cómo está organizado nano por dentro.

## Lo que debes tener a mano {#o-que-ter-em-mãos}

Para los dos caminos:

- **La dirección de nano en tu red.**
- **Una etiqueta para este origen**, en minúsculas, sin espacios (por ejemplo `centralops_sophos`). Es por ella que separas y filtras los datos dentro de nano.

Solo para la entrega directa:

- **Usuario y contraseña de ingesta de nano.** El instalador crea ese usuario y genera la contraseña.

Solo para la entrega por colector:

- **El token de ingesta de nano.**

> La contraseña y el token se guardan cifrados. Después de guardar, ya no aparecen en pantalla.

## Camino A: entrega directa {#caminho-a-entrega-direta}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Crea un nuevo destino y elige el tipo **nano SIEM**.
3. Completa:

| Campo | Qué informar |
|---|---|
| **Nombre** | Algo que ayude a reconocer el destino después, como "nano SIEM Producción". |
| **URL** | La dirección de nano con el puerto de la interfaz web de la base de datos: `http://seu-nano:8123`, o `https://seu-nano:8443` si es con TLS. Verifica cuál de ellos publicó tu deploy. |
| **Etiqueta del origen** | En minúsculas, sin espacios. Usa una por feed. |
| **Etiqueta derivada de** | Déjalo vacío por ahora. Vuelve aquí después de leer [Un destino para varios clientes](#um-destino-para-varios-clientes). |
| **Usuario** | El usuario de ingesta de nano. |
| **Contraseña** | La contraseña de ese usuario. |
| **Base de datos** y **Tabla** | Los valores ya vienen completados con el estándar de nano. Cámbialos solo si tu instalación usa otros. |
| **Verificar TLS** | Déjalo activado. Desactívalo solo si nano usa un certificado propio y la conexión falla por causa de él. |

4. Guarda. El destino nace activo y pasa a recibir lo que se enrute hacia él.

:::caution[Un puerto que parece correcto y no lo es]
Si intentas apuntar al puerto 9000, el guardado es rechazado con una explicación. Ese puerto usa un protocolo diferente y no sirve para este camino. Usa 8123, o 8443 con TLS.
:::

## Camino B: entrega por colector (HEC) {#caminho-b-entrega-por-coletor-hec}

Este camino usa el tipo de destino **Splunk HEC**, porque nano habla el mismo protocolo de recolección.

1. En el menú lateral, abre **Enruta → Destinos**.
2. Crea un nuevo destino y elige el tipo **Splunk HEC**.
3. Completa:

| Campo | Qué informar |
|---|---|
| **Nombre** | Algo como "nano SIEM (colector)". |
| **URL** | La dirección de nano con el puerto del colector: `https://seu-nano:8088`. |
| **Token** | El token de ingesta de nano. |
| **Sourcetype** | La etiqueta de este origen, en minúsculas y sin espacios. Cumple el mismo papel que la etiqueta del origen en el otro camino. |
| **Payload** | **OCSF.** Este campo es el que más importa aquí: elegir la otra opción hace que nano reciba un formato que no sabe guardar, y la traducción rechaza el evento. |
| **Canal** | Déjalo vacío. CentralOps lo completa solo con un identificador estable. |
| **Verificar TLS** | Déjalo activado, con la misma salvedad del certificado propio. |

4. Guarda.

5. **Instala el archivo de traducción en nano.** Sin él, los eventos llegan pero nano no sabe dónde guardarlos. El archivo toma lo que entrega CentralOps y lo convierte a la forma que nano almacena. No reinterpreta el contenido: el evento ya viene normalizado, y reprocesar sería rehacer un trabajo que ya se hizo, con riesgo de que el resultado diverja.

El archivo hace cuatro cosas:

- Reaprovecha el evento tal como está, sin tocar el contenido.
- Copia la etiqueta del origen al campo que nano usa para separar las fuentes.
- Convierte la hora del evento al formato que nano espera.
- Reaprovecha el identificador del evento, para que un mismo evento entregado dos veces no se convierta en dos filas.

También rechaza el evento, en lugar de guardarlo torcido, si percibe que el **Payload** quedó en la opción equivocada. Es mejor ver un error contado que descubrir semanas después que una parte de los datos entró sin clasificación.

[Descarga el archivo de traducción](/files/centralops/nano-centralops.vrl) y colócalo en la carpeta de traductores de nano. Si tu instalación tiene una ruta diferente de la estándar, quien administra nano sabe dónde es.

## Un destino para varios clientes {#um-destino-para-varios-clientes}

Si atiendes a más de un cliente, la etiqueta fija se vuelve un problema de escala: un destino, una ruta y una credencial por cliente. Con diez todavía se puede; con cincuenta, no.

El campo **Etiqueta derivada de** resuelve esto. En lugar de escribir la etiqueta, eliges de dónde sale, y cada evento entregado lleva la etiqueta del cliente que lo originó. Un solo destino atiende a todos.

La opción más usada es **organización + fabricante**, que produce etiquetas como `acme_sophos` y `beta_wazuh`. Separa por cliente, que es lo que importa para el alcance, y mantiene visible al fabricante, que es lo que suele aparecer en los filtros.

La **Etiqueta del origen** sigue siendo útil junto con esta: pasa a ser el valor de reserva, usado cuando el evento no trae la información de origen.

:::tip[Esto cambia cómo escribir las reglas en nano]
Con etiqueta derivada, cada cliente pasa a tener la suya. Una regla escrita para una etiqueta específica deja de ver todas las demás, en silencio.

Escribe las reglas filtrando por el **contenido** del evento (tipo, severidad, categoría) y usa la etiqueta solo como columna de resultado, para saber de quién es. Así una regla atiende a todos los clientes, que es justamente el motivo de normalizar antes de entregar.
:::

## Probar la conexión {#testar-a-conexão}

En la página del destino, usa el botón **Probar**. Verifica si nano responde, si la credencial es aceptada y si el formato coincide con lo que hay del otro lado.

### Lo que la prueba no dice {#o-que-o-teste-de-conexao-nao-diz}

La prueba le hace preguntas a nano; no escribe nada. Esto significa que **pasar la prueba no es prueba de que los eventos se están guardando**. Existe una situación real en la que la prueba pasa y la escritura falla: cuando la dirección, la credencial y el formato son todos correctos, pero nano rechaza la escritura por permiso.

Por eso el resultado de la prueba dice lo que no cubre y apunta dónde está la respuesta de verdad: la **cola de reenvío** del destino. Si está vacía y el contador de eventos sube, está entregando. Si crece, no lo está, independientemente de lo que dijo la prueba.

Verifica siempre ambos.

## Confirmar que los datos llegaron {#confirmar-que-os-dados-chegaram}

Abre **Enruta → Destinos**, selecciona el destino y mira el contador de eventos y la cola de reenvío.

Del lado de nano, busca por la etiqueta que configuraste. Los eventos quedan en la tabla de logs consolidada.

:::warning[No busques en la tabla de entrada]
La tabla donde escribe CentralOps es solo una puerta de entrada: por diseño **no guarda nada**, solo reenvía. Consultarla devolverá cero incluso cuando todo esté funcionando, y es una manera fácil de concluir erróneamente que la integración está detenida.

Busca en la tabla de logs, filtrando por tu etiqueta.
:::

## Cuando la escritura es rechazada por permiso {#quando-a-gravacao-e-recusada-por-permissao}

Esto vale solo para la **entrega directa**.

Al recibir un evento, nano no solo guarda la fila: también actualiza algunas tablas internas de estadísticas. Esa actualización ocurre con los permisos de quien está escribiendo, es decir, tu usuario de ingesta. Si falta acceso a cualquiera de esas tablas internas, nano rechaza el evento completo.

Cómo se ve esto en la práctica:

- la prueba de conexión pasa;
- la cola de reenvío crece sin parar;
- los eventos que logran entrar son solo una fracción de lo que se envió.

Qué hacer: pide a quien administra nano que conceda al usuario de ingesta el acceso de lectura a las tablas de agregación. En algunas instalaciones el usuario se crea por archivo de configuración, y en ese caso el ajuste debe hacerse en ese archivo, en el servidor, y no por comando.

Ningún evento se pierde mientras tanto: quedan en la cola de reenvío y se entregan cuando se corrija el permiso.

**Si aparece este problema, considera migrar a la entrega por colector.** No depende de permisos de base de datos, por lo que este modo de falla deja de existir.

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

No necesitas configurar nada de esto, pero ayuda saber qué esperar:

- **Van en lotes**, lo que es más eficiente que uno a uno.
- **Si falla, reintenta solo**, esperando un poco más en cada intento.
- **Si nano se vuelve inestable**, el envío se pausa por un breve período y vuelve automáticamente, para no empeorar la situación del otro lado.
- **Un evento puede llegar duplicado** ante una caída en el momento equivocado. Cada evento lleva un identificador propio, lo que permite identificar repeticiones.

## Dar seguimiento a la salud {#acompanhar-a-saúde}

| Color | Qué significa |
|---|---|
| Verde | Entregando con normalidad, sin nada detenido. |
| Amarillo | Entregando, pero hay elementos en la cola de reenvío. |
| Rojo | Envío en pausa, o nano no disponible. |
| Gris | Destino desactivado. |

La cola de reenvío muestra cada evento rechazado con el motivo, la hora y el contenido exacto. Es por donde se comienza cualquier investigación de entrega.

## Problemas comunes {#problemas-comuns}

| Lo que ves | Qué verificar |
|---|---|
| **Consulté la tabla y está vacía** | Verifica que no estés consultando la tabla de entrada, que por diseño no guarda nada. Busca en la tabla de logs, filtrando por tu etiqueta. |
| **La prueba pasa pero la cola de reenvío crece** | Casi siempre es un permiso en nano. Consulta [Cuando la escritura es rechazada por permiso](#quando-a-gravacao-e-recusada-por-permissao). |
| **No conecta** | ¿La dirección está completa, con `http://` o `https://` y el puerto? ¿El puerto está publicado hacia afuera del host? Es común que el deploy publique solo uno de ellos. |
| **Usuario o contraseña rechazados** | ¿El usuario existe en nano y la contraseña coincide? Puede haber sido regenerada en una reinstalación. |
| **Reenvié el mismo lote y no apareció nada** | No es un error. nano ignora un lote idéntico reenviado, lo que hace segura la repetición. Para probar de nuevo, usa un evento diferente. |
| **Los datos aparecen sin clasificación de origen** | ¿La etiqueta se escribió igual en ambos lados? Distingue mayúsculas de minúsculas. |
| **Después de activar la etiqueta derivada, las reglas dejaron de funcionar** | Esperable: la etiqueta cambió. Reescribe las reglas filtrando por contenido en lugar de por etiqueta. |
| **Falla de certificado** | Ocurre cuando nano usa un certificado propio. Habla con quien se ocupa del deploy, o desactiva la verificación de TLS si es un entorno interno controlado. |

## Próximos pasos {#próximos-passos}

- **Elegir qué va a cada destino:** [Enrutamiento](./routing.md).
- **Ver otros destinos disponibles:** [visión general](./overview.md).
- **Entender la cola de reenvío:** [operación de destinos](./destination-operations.md).
