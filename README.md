# segark-docs

Fonte de **docs.segark.com**: a documentação de todos os produtos da SEGARK. A decisão e as alternativas estão em [`adr/0001`](adr/0001-portal-de-documentacao-multiproduto.md).

## Estrutura

```
products/
  centralops/docs/   SEGARK Pipeline · motor CentralOps   → /centralops
  edr/docs/          SEGARK EDR                           → /edr
  <produto>/docs/    produto novo: crie a pasta, a barra lateral em sidebars/ e a instância em docusaurus.config.ts
sidebars/            uma barra lateral por produto
static/img/<produto>/ capturas de tela, uma pasta por página
scripts/sync-changelog.mjs  changelog do CentralOps a partir das GitHub Releases
```

## Rodar

```bash
npm ci
npm run sync:changelog   # opcional: atualiza o changelog do CentralOps
npm start                # http://localhost:3000
npm run build            # falha em qualquer link quebrado
```

Node 20.19+ ou 22.12+: o `css-what` forçado abaixo só existe em ESM e é carregado por `require()`.

### `overrides` do package.json

O package.json não aceita comentário, então o motivo de cada um fica aqui. Todos são dependências transitivas do Docusaurus 3.x que a versão atual dele ainda puxa com falha de segurança (alertas do Dependabot):

| Pacote | Quem puxa | Por que forçar |
|---|---|---|
| `tinypool` ^2.1.2 | `@docusaurus/core` (pool de threads do SSG) | O core pede ^1; a correção só saiu na 2.x. |
| `serialize-javascript` ^7.1.3 | `copy-webpack-plugin`, `css-minimizer-webpack-plugin` | Pedem ^6; a correção só saiu na 7.x. |
| `css-what` ^8.1.0 | `css-select` (svgo, cheerio, renderkid) | Pedem ^6; a correção só saiu na 8.x. |
| `websocket-driver` ^0.8.3, `uuid` ^11.1.1 | `sockjs` do `webpack-dev-server` (só no `npm start`) | O sockjs parou na 0.3.24 com ^0.7 e ^8. |

Ao subir o Docusaurus, confira com `npm ls <pacote>` se ele já traz a versão corrigida e apague o override que sobrar. O teste é o build completo: `npm ci && npm run build`.

## Publicação e o que é automático

`.github/workflows/deploy.yml` publica no GitHub Pages a cada push na `main` e uma vez por dia (09:17 UTC). Em pull request ele só constrói e confere links e admonitions.

| O quê | Como chega aqui |
|---|---|
| Texto da doc (CentralOps e EDR) | PR neste repositório. Mudar código no CentralOps ou no EDR **não** altera a doc. |
| Changelog do CentralOps | Automático: `npm run sync:changelog` lê as GitHub Releases (release-please) antes de cada build. Uma release nova aparece no próximo build: no máximo um dia, ou na hora com "Run workflow" no Actions. |
| Changelog do EDR | À mão em `products/edr/docs/changelog.md` (e nas traduções em `i18n/`): um resumo por versão, com link para a release e o `CHANGELOG.md` de [segark-edr](https://github.com/SEGARK-oficial/segark-edr). |
| Capturas do console do CentralOps | `frontend/scripts/docs-screenshots*.mjs` no CentralOps, gravando em `static/img/centralops/console/` deste repositório. |
| Capturas do console do EDR | `e2e/run.sh docs-screenshots <dir>` no OpenEDR, com dados sintéticos (instruções em `docs/docs-screenshots.md` de lá). Depois, copie `<dir>/edr/` para `static/img/edr/` deste repositório. |

## Tradução (en, es) e indexação

A doc é escrita em pt-BR; a tradução de cada página fica em `i18n/<locale>/docusaurus-plugin-content-docs-<produto>/current/<mesmo caminho>`.

- **Página sem tradução não é indexada.** O Docusaurus publica toda página em `/en` e `/es`, e a que não tem arquivo em `i18n/` sai com o texto em português. `scripts/i18n-seo.mjs` (roda no fim do `npm run build`) marca essas páginas com `noindex`, troca o `lang` para pt-BR, tira a URL do hreflang das outras versões e do sitemap do locale. Quando a tradução chega, a página volta ao índice no build seguinte, sem mexer em nada.
- **Página nova em pt-BR: traduza para en e es no mesmo PR** sempre que puder. Sem tradução ela continua funcionando, só não aparece nas buscas em inglês e espanhol.
- **Títulos traduzidos mantêm a âncora em português** com `{#id}` no fim (`## Troubleshooting {#solução-de-problemas}`): os links `arquivo.md#âncora` são os mesmos nas três línguas e só funcionam assim.
- Blocos de código não se traduzem; mensagens que o produto mostra em português ficam como estão.
- O script também põe em cada página de doc um JSON-LD `TechArticle` que aponta para a entidade do produto no www.segark.com (mesmo `@id` do site), para o buscador tratar site, doc e repositório como um produto só.

## Medição (Microsoft Clarity)

O site usa o mesmo projeto do Clarity do www.segark.com, com a mesma regra: nada é carregado antes de o leitor aceitar o aviso, e "Preferências de cookies" no rodapé permite voltar atrás. O id vem de `CLARITY_ID` no build que publica (`deploy.yml`); em dev e em PR ele é vazio e não há aviso. Para ver só a doc no painel, filtre pela etiqueta `site = docs` ou pela URL `docs.segark.com`. Mudar o que se mede exige atualizar antes a política de privacidade (repositório do site) e trocar o sufixo da chave em `src/components/Analytics/consent.ts`.

## Versionamento

As versões seguem a **linha maior** de cada produto, como o Wazuh faz com 3.x e 4.x:

- A doc atual de um produto acompanha a linha corrente (por exemplo, 2.x). Versões menores e correções só atualizam a doc atual.
- Quando sai uma **versão maior** (mudança incompatível), congele a linha anterior antes de mudar o texto:

  ```bash
  npm run version:centralops 2.x   # cria versioned_docs/version-2.x e /centralops/2.x
  ```

  Depois atualize o rótulo de `current` em `docusaurus.config.ts` para a linha nova e escreva as notas de atualização.
- Mantenha publicadas só as linhas com suporte. Ao encerrar o suporte de uma linha, apague a pasta dela e o item em `*_versions.json`.

## Escrever para o EDR

- Público: quem instala e opera (sysadmin, SecOps). Diga o que fazer e por quê; detalhe de engenharia interna fica fora.
- Cada página responde a uma tarefa: preparar, instalar, operar, resolver.
- Comandos completos, prontos para copiar. Valores de exemplo: `suaempresa`, `edr.suaempresa.com.br`, `10.0.0.0/8`.
- Arquivos `.md` são CommonMark: admonition com título usa colchetes, `:::info[Título]`.
- Links entre páginas do EDR partem da raiz da doc, sem `./` nem `../`: `[Portas e firewall](rede/portas-e-firewall.md)`. Só assim o link funciona em en/es, onde parte das páginas está traduzida em `i18n/` e o resto cai no texto em português.

### Capturas de tela

Cada lugar que precisa de imagem tem um bloco:

```md
:::info[Captura de tela]
`static/img/edr/<página>/<nome>.png`: o que a imagem deve mostrar.
:::
```

Para preencher: salve a imagem no caminho indicado (PNG, largura de 1600 px, tema claro, sem dados reais de cliente) e troque o bloco por `![Descrição curta](/img/edr/<página>/<nome>.png)`.

Para listar o que falta: `grep -rn "Captura de tela" products/`.

As capturas do EDR não são tiradas à mão. O OpenEDR tem um script que sobe a pilha do e2e com dados sintéticos (empresa `suaempresa`, hosts e endereços fictícios) e grava as imagens nos nomes e nas pastas daqui, com 1600 px de largura, tema claro e segredos mascarados:

```bash
# no repositório OpenEDR
E2E_PROJECT=openedr-docs E2E_AGENT_PORT=9080 E2E_CONSOLE_PORT=9443 \
  e2e/run.sh docs-screenshots /tmp/capturas-edr
E2E_PROJECT=openedr-docs e2e/run.sh down
# aqui
cp -R /tmp/capturas-edr/edr/. static/img/edr/
```

Para uma tela nova, acrescente-a ao script (`web/scripts/docs-screenshots.mjs` e `e2e/docs_seed.py` no OpenEDR, ver `docs/docs-screenshots.md` de lá) em vez de capturar à mão. Assim todas as imagens se refazem juntas quando o console muda.
