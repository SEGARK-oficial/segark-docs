---
sidebar_position: 9
title: "IRIS: caso abierto en el cliente equivocado"
description: "Cómo confirmar y corregir cuando una alerta abre (o deja de abrir) un caso en IRIS para el cliente equivocado, usando solo la interfaz de CentralOps."
---

# IRIS: caso abierto en el cliente equivocado

CentralOps puede encaminar alertas a **DFIR-IRIS**, abriendo un caso de investigación automáticamente. Para eso, cada organización de CentralOps necesita estar asociada al cliente correspondiente dentro de IRIS. Cuando esa asociación falta o apunta al lugar equivocado, el caso se crea en el cliente equivocado — o no se abre ningún caso. Esta página muestra cómo confirmar el problema y qué hacer, todo desde la interfaz web.

:::info[Quién hace qué]
La asociación entre una organización de CentralOps y un cliente de IRIS la configura el equipo de la plataforma. Como operador, tu papel es **identificar** el síntoma, **verificar** que la integración IRIS esté activa y mapeada, y **avisar** al administrador cuando la corrección sea de infraestructura. Los pasos de abajo dejan claro qué resuelves tú solo y qué necesita escalamiento.
:::

## Cuándo usar {#quando-usar}

Usa esta guía cuando, en la operación del día a día, notes uno de estos escenarios:

- **Caso en el cliente equivocado.** Una alerta de una organización abrió un caso en IRIS, pero el caso aparece bajo otro cliente (de otro tenant) o bajo un cliente que ni siquiera existe.
- **No se abrió ningún caso.** La alerta se procesó normalmente en CentralOps, pero el caso esperado no apareció en IRIS — señal de que la organización aún no está asociada a un cliente de IRIS.
- **Onboarding de un cliente nuevo.** Acabas de registrar una organización y activaste la integración IRIS, y quieres confirmar que las próximas alertas van a abrir casos en el cliente correcto antes de pasar a producción.

## Cómo confirmar desde la interfaz {#como-confirmar-pela-interface}

### 1. Identifica la organización de la alerta {#1-identifique-a-organização-do-alerta}

1. Busca los eventos de esa ventana en el destino que los recibió (en EE, usa **Detecta -> Búsqueda federada** para consultar los destinos sin salir de la consola).
2. Localiza el evento que abrió (o debería haber abierto) el caso y abre los detalles.
3. Anota la **organización** a la que pertenece el evento. Por esa organización se dirige el caso de IRIS.

### 2. Confirma que la integración IRIS esté activa {#2-confirme-que-a-integração-iris-está-ativa}

1. Abre el menú **Recolecta -> Integraciones**.
2. Verifica que exista una integración **IRIS** y que tenga estado activo/saludable.
3. Si la integración está inactiva o con error de conexión, ese es el motivo de que no se cree ningún caso. Avisa al administrador de la plataforma para reactivarla.

### 3. Revisa el destino IRIS y el mapeo de cliente (admin) {#3-confira-o-destino-iris-e-o-mapeamento-de-cliente-admin}

El encaminamiento a IRIS se trata como un **destino**. Quien tiene perfil de administrador puede revisar el mapeo:

1. Abre el menú **Enruta -> Destinos**.
2. Localiza el destino de tipo **IRIS** y abre sus detalles.
3. Verifica que la organización identificada en el paso 1 esté **asociada al cliente IRIS correcto**. Esa asociación decide en qué cliente de IRIS se abre el caso.

Lo que puedes encontrar:

| Situación | Qué significa | Qué hacer |
| --- | --- | --- |
| Organización **sin** asociación a un cliente IRIS | Por eso no se creó ningún caso | Avisa al administrador para configurar la asociación |
| Organización asociada al **cliente equivocado** | Por eso el caso salió en el cliente equivocado | Avisa al administrador para corregir la asociación |
| Asociación **correcta**, pero los casos siguen mal | La asociación está bien; el problema es más profundo | Sigue a **Escalamiento** |

:::note[Configuración hecha en el deploy]
El vínculo técnico entre la organización de CentralOps y el cliente de IRIS lo define el equipo de infraestructura en el momento del deploy. Si necesitas cambiarlo, habla con el administrador de la plataforma. Esta pantalla sirve para que **verifiques** el mapeo, no para reconfigurarlo manualmente.
:::

## Cómo reprocesar las alertas afectadas {#como-reprocessar-alertas-afetados}

Si varias alertas fueron al cliente equivocado (o no generaron caso) mientras el mapeo estaba incorrecto, una vez corregida la asociación puedes reenviar esos eventos:

1. Pide al administrador de IRIS que **cierre/descarte los casos abiertos en el cliente equivocado**, para evitar duplicidad.
2. En CentralOps, abre el menú **Normaliza -> Cuarentena** y localiza los eventos afectados.
3. **Reprocesa** los eventos desde la Cuarentena. Con la asociación ya corregida, se reenviarán y abrirán el caso en el cliente correcto.

Consulta [Cuarentena](../operations/quarantine.md) para el paso a paso completo de reprocesamiento.

:::tip[Verificar el reenvío a los destinos]
Si la entrega a IRIS quedó represada durante el problema, el administrador puede seguir la cola de reenvío en la pantalla **Enruta -> Destinos** y reprocesar lo que esté pendiente, sin necesidad de tocar la alerta original.
:::

## Cómo prevenir antes de pasar a producción {#como-prevenir-antes-de-ir-para-produção}

Al activar la integración IRIS para una nueva organización, confirma estos puntos desde la interfaz:

- La integración **IRIS** aparece como activa en **Recolecta -> Integraciones**.
- La organización está **asociada a un cliente IRIS** en el destino IRIS en **Enruta -> Destinos** (verificación hecha por un administrador).
- Una alerta de prueba de esa organización abre el caso **en el cliente correcto** dentro de IRIS.

Si alguno de estos puntos no está listo, la configuración de asociación la hace el equipo de infraestructura. Habla con el administrador de la plataforma antes de liberar a producción.

## Escalamiento {#escalonamento}

Avisa al administrador de la plataforma (o al equipo responsable de IRIS) cuando:

- La integración IRIS aparece con error en **Integraciones** y no logras reactivarla.
- La organización **no tiene** cliente IRIS asociado, o está asociada al cliente equivocado, y no tienes perfil de administrador.
- La asociación aparece **correcta**, pero los casos siguen saliendo en el cliente equivocado — en ese caso el problema puede estar del lado de IRIS (por ejemplo, el cliente realmente no existe allá).

Al escalar, informa lo que ayuda al equipo a localizar el caso rápidamente:

- Nombre de la **organización** afectada.
- El **evento** involucrado (localizado en el destino que lo recibió o, en EE, en **Detecta -> Búsqueda federada**).
- En qué **cliente de IRIS** apareció el caso (equivocado) o que **no se abrió ningún caso**.

## Enlaces {#links}

- [Cuarentena](../operations/quarantine.md)
- [Documentación de DFIR-IRIS](https://docs.dfir-iris.org/)
