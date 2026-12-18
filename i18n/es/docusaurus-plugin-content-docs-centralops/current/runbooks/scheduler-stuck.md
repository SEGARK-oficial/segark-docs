---
sidebar_position: 2
title: Integración activa que no está recolectando
description: ¿Una integración marcada como Activo dejó de traer eventos? Revisa su estado y la salud de la recolección, consulta los escenarios comunes y sabe cuándo acudir al admin.
---

# Integración activa que no está recolectando

Cuando una integración aparece como **Activo**, CentralOps debería buscar eventos de ella cada cierto tiempo de forma automática. Esta página te ayuda a entender qué mirar cuando una integración activa deja de traer datos (por ejemplo, la última recolección fue hace más de 15 minutos) y a decidir qué resolver desde la interfaz y cuándo acudir al administrador de la plataforma.

## Cuándo usar {#quando-usar}

- La integración de **Sophos** (o de otro proveedor) está como **Activo**, pero notas que hace un buen rato no aparece ningún evento nuevo de esa fuente.
- En una investigación notas un "hueco" en la línea de tiempo — los eventos de una fuente simplemente desaparecieron a partir de cierta hora, aunque la integración sigue activa.
- El panel inicial muestra una fuente con el indicador de recolección atrasado y necesitas saber si es un problema de credencial, de destino lento o algo que solo el equipo de plataforma resuelve.

## Cómo funciona el flujo (para entender el síntoma) {#como-o-fluxo-funciona-para-entender-o-sintoma}

CentralOps trabaja como una cinta transportadora: **recolecta** los eventos en el origen, **normaliza** (estandariza los campos), **enruta** por regla y **entrega** en los destinos.

Por eso "recolectó" y "entregó" son cosas distintas. Una integración puede estar recolectando con normalidad y, aun así, los eventos tardar en llegar al destino final porque la etapa de entrega está lenta. Saber en qué etapa está el atraso ayuda a elegir el camino correcto más abajo.

## Paso 1: confirma el estado de la integración {#passo-1-confirme-o-estado-da-integração}

1. Abre el menú **Recolecta -> Integraciones**.
2. Haz clic en la integración que dejó de recolectar.
3. Verifica dos campos:
   - **Estado**: debe estar **Activo**. Si está **Pausado** o **Error**, ese es el problema principal.
   - **Última recolección**: debe ser reciente (pocos minutos). Si está muy atrasada, sigue con los escenarios de abajo.

## Paso 2: revisa la salud general de la recolección {#passo-2-confira-a-saúde-geral-da-coleta}

Abre el menú **Visión general -> Salud del pipeline**. Esa pantalla muestra, de forma consolidada, si el procesamiento en segundo plano está fluyendo y si hay acumulación de eventos esperando ser entregados. Úsala para distinguir:

- **Problema solo en esa integración** (credencial, fuente no disponible) -> trátalo en la propia integración, consulta los escenarios de abajo.
- **Acumulación general / entrega lenta hacia varios destinos** -> probable cuello de botella en la entrega; consulta el Escenario C y, si persiste, acude al administrador.

## Escenarios y qué hacer {#cenários-e-o-que-fazer}

### Escenario A: la integración está en Error o Pausada {#cenário-a-a-integração-está-em-erro-ou-pausada}

| Estado | Qué significa | Qué hacer desde la UI |
| --- | --- | --- |
| **Pausado** | La recolección fue suspendida manualmente. | En **Recolecta -> Integraciones**, abre la integración y reactiva la recolección. |
| **Error** | CentralOps intentó recolectar y falló (en general, problema de conexión o de credencial). | Consulta el Escenario B. |

### Escenario B: credenciales expiradas o inválidas {#cenário-b-credenciais-expiradas-ou-inválidas}

**Síntoma**: la integración queda en **Error**, normalmente con un mensaje de no autorizado (por ejemplo, "401").

**Cómo resolverlo desde la UI**:

1. Abre **Recolecta -> Integraciones** y haz clic en la integración.
2. Edita las credenciales e ingresa los nuevos datos (por ejemplo, un nuevo secreto de cliente de Sophos).
3. Usa la opción de **probar la conexión** antes de guardar.
4. Si la prueba pasa, guarda.

El estado vuelve a **Activo** y la recolección suele reanudarse en poco tiempo. Si la prueba sigue fallando incluso con credenciales nuevas, confirma con quien administra la cuenta del proveedor si el acceso sigue siendo válido.

### Escenario C: la recolección funciona, pero los eventos tardan en llegar al destino {#cenário-c-coleta-funciona-mas-os-eventos-demoram-a-chegar-ao-destino}

**Síntoma**: la **Última recolección** es reciente (es decir, la integración está recolectando), pero los eventos procesados aparecen atrasados en los destinos.

Esto apunta a la etapa de **entrega**, no a la de recolección. Un destino lento o no disponible retiene el envío y genera acumulación.

**Cómo investigar desde la UI**:

1. Abre **Visión general -> Salud del pipeline** y revisa si hay acumulación de eventos esperando entrega.
2. (Solo administrador) Abre **Enruta -> Destinos** y verifica si algún destino tiene activada la protección contra destino inestable o si la cola de reenvío está creciendo. En esa pantalla es posible seguir y reprocesar los eventos que quedaron retenidos.
3. (Solo administrador) Abre **Enruta -> Rutas** para confirmar a qué destinos se están enviando los eventos de esa fuente.

Si el destino (por ejemplo, Wazuh, Splunk o un almacenamiento en la nube) no está disponible o rechaza los eventos, la entrega solo se normaliza cuando el destino vuelva. Mientras tanto, las fallas cortas se reintentan automáticamente y lo que no pasa va a la **cola de reenvío** del destino. Cuando el destino vuelva, reprocesa la cola con el botón **Reprocesar** en **Enruta -> Destinos**; si no disminuye, acude al administrador de la plataforma.

### Escenario D: la integración desapareció de la lista {#cenário-d-a-integração-sumiu-da-lista}

**Síntoma**: la integración que recolectaba ya no aparece en **Recolecta -> Integraciones**.

**Cómo resolverlo desde la UI**:

1. Vuelve a registrar la integración en **Recolecta -> Integraciones**, completando de nuevo los datos de acceso.
2. Guarda. En pocos instantes CentralOps vuelve a programar la recolección de esa fuente automáticamente.

### Escenario E: nada de lo anterior lo resuelve {#cenário-e-nada-acima-resolve}

Si el estado es **Activo**, las credenciales son válidas, no hay un destino trabado y aun así la recolección no se reanuda, el problema probablemente está en la infraestructura de procesamiento en segundo plano (fuera del alcance de la interfaz).

En ese caso, acude al administrador de la plataforma con esta información:

- Nombre de la integración afectada y hora aproximada en que se detuvo la recolección.
- Lo que ya verificaste (estado, credenciales, destinos).
- Una captura de la pantalla **Visión general -> Salud del pipeline**.

La programación de la recolección y el procesamiento en segundo plano los define el equipo de infraestructura al momento del deploy. Si necesitas modificarlos, habla con el administrador de la plataforma.

## Prevención {#prevenção}

- Haz el seguimiento regular de la pantalla **Visión general -> Salud del pipeline** para notar atrasos antes de que se conviertan en huecos en la recolección.
- Mantén renovadas las credenciales de las integraciones: muchos proveedores expiran los secretos periódicamente.
- Cuando el producto enruta una fuente a varios destinos al mismo tiempo, recuerda que un único destino lento puede atrasar la entrega — por eso vale la pena revisar **Enruta -> Destinos** (administrador) al investigar atrasos.

## Próximos pasos {#próximos-passos}

- **¿Seguir la salud del procesamiento?** Abre **Visión general -> Salud del pipeline**.
- **¿Revisar una integración con problemas?** Abre **Recolecta -> Integraciones**.
- **¿Verificar adónde van los eventos?** (administrador) Abre **Enruta -> Rutas** y **Enruta -> Destinos**.
