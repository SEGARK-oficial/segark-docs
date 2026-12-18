---
sidebar_position: 20
title: "Destino: Amazon Security Lake (OCSF Parquet)"
description: Graba eventos en Parquet OCSF en una custom source de Amazon Security Lake, con particionamiento determinístico y sin duplicados, listos para Athena.
---

# Destino: Amazon Security Lake (OCSF Parquet)

El destino **Amazon Security Lake** graba tus eventos normalizados como archivos Parquet OCSF en tu data lake de AWS. Úsalo para almacenamiento durable nativo OCSF, análisis sobre datos históricos y cumplimiento con retención a largo plazo — sin duplicados, con layout determinístico.

Esta pantalla solo aparece para los administradores de la plataforma.

## Cuándo usar {#quando-usar}

- **Data lake OCSF nativo en AWS.** El Security Lake de tu cliente ya está aprovisionado; quieres enviar eventos ya normalizados en Parquet, listos para consultas con Athena, QuickSight o Glue.
- **Retención a largo plazo en Parquet.** Necesitas guardar eventos por años (auditoría, cumplimiento) en un formato de consulta abierto y eficiente (Parquet comprimido).
- **Idempotencia y deduplicación garantizadas.** La misma clave (lote) sobrescribe los datos existentes — ninguna duplicación, ninguna galería de versiones S3 desordenada.
- **Cumplimiento con un schema OCSF riguroso.** Algunos clientes exigen que los eventos de seguridad se almacenen en un formato OCSF formal, ya mapeado por las custom sources de Security Lake.

## Qué necesitas antes de empezar {#o-que-você-precisa-antes-de-começar}

**Requisito previo crítico:** la custom source debe estar registrada en el Security Lake de AWS. La custom source define:

- El schema OCSF esperado.
- Las particiones (`region`, `accountId`, `eventDay`).
- El bucket S3 y los permisos de escritura.

Quien aprovisiona esto es el equipo de cloud/AWS. Pídeles que registren una custom source para CentralOps si todavía no existe.

Ten a mano:

- **Nombre de la custom source** — como aparece en Security Lake (ej.: `centralops`).
- **Bucket de Security Lake** — el bucket S3 adonde irán los datos (ej.: `aws-security-data-lake-us-east-1-123456789012`).
- **AWS Account ID** — se usa para particionar los datos.
- **Región AWS** — donde reside el bucket (ej.: `us-east-1`).
- **Credencial de acceso:**
  - **IAM Role del host** — la más simple; la infraestructura ya concede el permiso a la plataforma.
  - **AWS Access Key ID + Secret Access Key** — alternativa si no hay IAM role disponible.

> Se recomienda IAM role. Si no está disponible, pide al admin de AWS que genere un par de claves con permiso `s3:PutObject` y `s3:GetObject` en el bucket.

## Crear el destino {#criar-o-destino}

1. En el menú lateral, abre **Enruta → Destinos**.
2. Usa la opción de crear un nuevo destino.
3. Elige el tipo **Amazon Security Lake (OCSF Parquet)**.
4. Completa los campos de abajo.

| Campo | Qué informar |
|-------|----------------|
| **Nombre** | Un nombre que ayude a identificarlo (ej.: "Security Lake Prod"). |
| **Bucket** | El bucket S3 de Security Lake (ej.: `aws-security-data-lake-us-east-1-123456789012`). |
| **Account ID** | El AWS Account ID (12 dígitos, ej.: `123456789012`). |
| **Región** | La región del bucket (ej.: `us-east-1`). |
| **Custom Source** | Nombre de la custom source registrada en Security Lake (ej.: `centralops`). |
| **Compresión** | `zstd` (por defecto) o `snappy`. Zstd es más eficiente. |
| **Usar IAM Role** | Activado = usa la role del host; desactivado = usa Access Key. |
| **Access Key ID** | Si no usas IAM Role, indica el access key ID. |
| **Secret Access Key** | Si no usas IAM Role, guarda la secret en la bóveda (cifrada). |

### Autenticación {#autenticação}

**Con IAM Role (recomendado):**
- Marca "Usar IAM Role".
- Deja en blanco los campos de Access Key.
- La plataforma usa el permiso ya concedido por la infraestructura.

**Con Access Keys:**
- Desmarca "Usar IAM Role".
- Indica el Access Key ID.
- Guarda la Secret Access Key en la bóveda.

### Probar y guardar {#testar-e-salvar}

Antes de guardar, usa el botón **Probar conexión**. CentralOps verifica:

- si logra alcanzar el bucket (HEAD request);
- si las credenciales son válidas.

Si la prueba pasa, guarda. El destino queda **activo** (badge verde).

## Cómo se entregan los eventos {#como-os-eventos-são-entregues}

- **Conversión a Parquet OCSF.** Cada lote de eventos se convierte en un archivo Parquet con compresión (zstd o snappy).
- **Particionamiento determinístico.** Los archivos se graban en:
  ```
  ext/{source}/region={region}/accountId={account_id}/eventDay={YYYYMMDD}/{hash}.parquet
  ```
  - `{source}` = nombre de la custom source.
  - `{region}` = región configurada.
  - `{account_id}` = ID de la cuenta configurada.
  - `{YYYYMMDD}` = fecha del primer evento del lote (OCSF time).
  - `{hash}` = SHA1 determinístico de los event IDs del lote.

- **Idempotencia.** Un lote reenviado sobrescribe el archivo anterior — sin duplicados.
- **Reintento automático.** Las fallas transitorias (timeouts, throttling) disparan un reenvío automático.
- **Protección contra destino inestable.** Si el bucket queda inaccesible de forma persistente, CentralOps pausa y reanuda automáticamente.

## Seguir la salud del destino {#acompanhar-a-saúde-do-destino}

Abre **Enruta → Destinos** y selecciona tu destino Security Lake.

El badge de salud muestra:

| Color | Significado |
|-----|-------------|
| Verde | Eventos entregándose con normalidad. |
| Amarillo | Eventos llegando, pero hay elementos en la cola de reenvío. |
| Rojo | Envío en pausa o bucket inaccesible. |
| Gris | Destino desactivado. |

En la vista del destino puedes seguir:

- **Eventos por segundo** — tasa de entrega en la última hora.
- **Latencia promedio** — tiempo de escritura en S3.
- **Elementos en la cola de reenvío (24h)** — eventos rechazados.

Para ver lo que no se entregó, abre la **cola de reenvío**. Cada elemento muestra el motivo (ej.: "sin credencial AWS", "access denied") y el contenido.

## Resolver problemas comunes {#resolver-problemas-comuns}

| Síntoma | Qué verificar |
|---------|-----------------|
| **"Sin credencial AWS"** | Si usas IAM Role: confirma que esté marcado "Usar IAM Role". Si usas Access Keys: confirma que la secret fue guardada en la bóveda. |
| **"Access denied" / "403 Forbidden"** | La credencial o el permiso es incorrecto. Si es IAM Role: pide al admin de AWS que confirme la role. Si es Access Key: confirma que tenga `s3:PutObject` y `s3:GetObject` en el bucket. |
| **"Bucket no encontrado"** | ¿El nombre del bucket es correcto? ¿La región es correcta? Prueba con `aws s3 ls s3://seu-bucket --region sua-region`. |
| **"Custom source inválida"** | La custom source debe estar registrada en Security Lake. Confirma el nombre en **Security Lake → Custom sources** en la consola de AWS. |
| **"El schema Parquet no coincide"** | Los eventos tienen campos que no coinciden con el schema de la custom source. Consulta el schema registrado en Security Lake y verifica qué campos se están enviando. Si necesitas ajustarlo, habla con el administrador de la plataforma. |
| **pyarrow/aioboto3 no instalado** | El entorno de backend necesita esas bibliotecas. Pide al administrador que instale `pip install -r requirements-sinks.txt`. |

## Consultar los datos en Security Lake {#consultar-os-dados-no-security-lake}

Cuando los datos lleguen, podrás consultarlos:

1. En la consola de AWS, abre **Athena**.
2. Conéctate a la tabla o `glue_table` de Security Lake para tu custom source.
3. Usa SQL para consultar: ej., `SELECT * FROM your_table WHERE eventDay='20240621'`.
4. Exporta a QuickSight, pandas o cualquier herramienta que lea Parquet.

## Próximos pasos {#próximos-passos}

- **Confirmar que los datos están llegando:** abre **Enruta → Destinos**, selecciona Security Lake y mira las métricas de eventos por segundo.
- **Investigar eventos rechazados:** abre la cola de reenvío en la vista del destino.
- **Agregar otros destinos:** consulta la [visión general de destinos](./overview.md).
- **Decidir qué eventos van a cada destino:** usa la pantalla de [Enrutamiento](./routing.md).
