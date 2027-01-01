---
sidebar_position: 12
title: "Enriquecimento parado ou incompleto"
description: O que fazer quando os eventos chegam sem contexto, uma fonte entra em pausa, a credencial é recusada ou uma tabela para de renovar.
---

# Enriquecimento parado ou incompleto

O enriquecimento nunca segura a entrega. Quando uma fonte falha, o evento segue para o destino sem aquele contexto. Este guia mostra como achar a causa e voltar ao normal.

## Quando usar

Um destes alertas disparou:

| Alerta | O que significa |
|---|---|
| **CentralOpsEnrichmentSourceQuarantined** | Uma fonte falhou várias vezes seguidas e entrou em pausa. Ela é testada de novo de tempos em tempos |
| **CentralOpsEnrichmentCredentialRejected** | O provedor recusou a chave de acesso |
| **CentralOpsEnrichmentUnanswered** | Mais da metade dos eventos está passando sem resposta da fonte |
| **CentralOpsEnrichmentTableStale** | Um feed não renova há mais de 6 horas. Os eventos usam a última cópia boa |
| **CentralOpsEnrichmentCacheUnavailable** | O Redis do enriquecimento não responde |

Ou você notou eventos sem contexto no destino. Se a regra estiver configurada para marcar falhas (**Se der erro**: `tag`), esses eventos trazem a etiqueta `enrich_degraded`.

## Como achar a causa

Abra **Enriquece → Enriquecimento → Execução** na organização afetada. Cada tentativa que falhou aparece com o motivo:

| Motivo | Causa | O que fazer |
|---|---|---|
| `auth` | Chave vencida, revogada ou sem permissão | Troque a credencial da fonte e clique em **Testar** |
| `rate_limit` | Cota do provedor esgotada | Restrinja a regra com uma condição ou contrate mais cota |
| `http` | O provedor não responde ou devolve erro | Verifique a rede e a página de status do provedor |
| `timeout`, `deadline` | O provedor responde mais devagar do que o lote espera | Nada, se for passageiro: a resposta fica guardada e serve aos próximos eventos. Se for constante, aumente o tempo de consulta por lote |
| `busy` | Consultas anteriores da fonte ainda não terminaram | O provedor está mais lento que a chegada de eventos. Restrinja a regra |
| `breaker_open` | A fonte está em pausa | Corrija a causa original, que aparece logo antes na lista |
| `no_l2_cache` | O Redis do enriquecimento não está configurado | Configure em **Configurações → Enriquecimento** |
| `config` | A fonte ou a tabela citada na regra não existe ou é de outro tipo | Corrija a regra ou a fonte |
| `table_too_big` | A tabela passa do limite de memória | Reduza a tabela ou aumente o limite de memória por tabela |
| `parse` | A resposta ou o arquivo veio em formato inesperado | No GeoIP, baixe a base de novo. Nos feeds, confira o endereço |

## Situações comuns

### A fonte está em pausa

Depois de falhas seguidas, a fonte é pausada por 2 minutos. Se a nova tentativa também falhar, a pausa dobra, até 32 minutos. Quando o provedor volta a responder, a pausa acaba sozinha.

### O feed parou de renovar

A última cópia boa continua em uso por até 24 horas. Depois disso ela é descartada, para o evento não receber informação vencida. Use **Testar** na fonte para ver o erro atual do servidor.

Se o erro disser que o servidor **redirecionou para outro endereço**, cadastre na fonte o endereço final. Por segurança, a credencial não acompanha um redirecionamento para outro servidor.

### A base GeoIP foi atualizada

Basta trocar o arquivo no diretório das bases. A versão nova passa a valer sozinha, sem reiniciar nada.

### O Redis do enriquecimento não responde

As tabelas e os feeds continuam funcionando. As fontes consultadas pela internet gastam mais cota, porque cada processo passa a consultar por conta própria. Confira se o serviço está no ar e use **Testar conexão** na tela de configuração.

## Ajustes finos

Os limites do dia a dia ficam na tela de configuração. Estes outros são variáveis de ambiente do processador de eventos:

| Variável | Padrão | O que controla |
|---|---|---|
| `ENRICH_REMOTE_LATE_TIMEOUT_S` | `30` | Quanto tempo uma consulta pode continuar depois que o lote seguiu |
| `ENRICH_REMOTE_LATE_MAX_TASKS` | `32` | Quantas consultas podem ficar em andamento por processo |
| `ENRICH_REDIS_TIMEOUT_S` | `0.25` | Espera máxima pelo Redis do enriquecimento |
| `ENRICH_TABLE_MAX_STALE_S` | `86400` | Por quanto tempo a última cópia boa de um feed continua em uso |
| `ENRICH_TABLE_LOAD_TIMEOUT_S` | `300` | Tempo máximo para carregar uma tabela ou um feed inteiro |
| `ENRICH_HTTP_MAX_BYTES` | `33554432` | Maior resposta aceita de um provedor |

## Próximos passos

- [O que é o enriquecimento](../enrichment/overview.md)
- [Como enriquecer um evento](../enrichment/how-to-enrich.md)
- [Redis cheio](./redis-capacity.md)
