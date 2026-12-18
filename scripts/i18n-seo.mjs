#!/usr/bin/env node
/**
 * Pós-build de SEO multilíngue. Roda depois do `docusaurus build`.
 *
 * O Docusaurus publica TODA página em /en e /es, traduzida ou não: a que não
 * tem arquivo em `i18n/<locale>/` sai com o texto em português, `lang="en"`,
 * canonical próprio e hreflang dizendo ao Google que aquilo é a versão em
 * inglês. São URLs duplicadas que dividem a força da página original.
 *
 * Para cada página de doc em en/es SEM tradução, este script:
 *   - põe `noindex, follow` (o leitor segue navegando; o buscador não indexa);
 *   - troca o `lang` do <html> para pt-BR (leitor de tela lê na língua certa);
 *   - tira a URL do hreflang de todas as versões e do sitemap do locale.
 * Página traduzida não é tocada. Quando a tradução chega, ela volta sozinha
 * ao índice no build seguinte.
 *
 * Também liga cada página de doc à entidade do produto no www.segark.com
 * (JSON-LD com o mesmo @id), para o buscador tratar site, doc e repositório
 * como um produto só.
 *
 * Qual página tem tradução: o link "Editar esta página" aponta para o fonte
 * pt-BR (`products/<produto>/docs/<caminho>`); a tradução existe se houver
 * `i18n/<locale>/docusaurus-plugin-content-docs-<produto>/current/<caminho>`.
 */
import {existsSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join, relative, sep} from 'node:path';

const ROOT = process.cwd();
const BUILD = join(ROOT, 'build');
const SITE = 'https://docs.segark.com';
const LOCALES = ['en', 'es'];
const HTML_LANG = {'pt-BR': 'pt-BR', en: 'en', es: 'es'};

const WWW = 'https://www.segark.com';
const ORG = {'@type': 'Organization', '@id': `${WWW}/#org`, name: 'SEGARK', url: WWW};
const PRODUCTS = {
  centralops: {
    '@type': 'SoftwareApplication',
    '@id': `${WWW}/pipeline#software`,
    name: 'SEGARK Pipeline',
    alternateName: ['CentralOps', 'SEGARK CentralOps'],
    url: `${WWW}/en/pipeline`,
    sameAs: ['https://github.com/SEGARK-oficial/CentralOps'],
    applicationCategory: 'SecurityApplication',
  },
  edr: {
    '@type': 'SoftwareApplication',
    '@id': `${WWW}/edr#software`,
    name: 'SEGARK EDR',
    url: `${WWW}/en/edr`,
    sameAs: ['https://github.com/SEGARK-oficial/segark-edr'],
    applicationCategory: 'SecurityApplication',
  },
};

const EDIT_RE = /segark-docs\/edit\/[^/]+\/products\/([^/]+)\/docs\/([^\s>"']+)/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

/** build/en/centralops/x.html → /en/centralops/x ; build/centralops.html → /centralops */
function urlOf(file) {
  let r = '/' + relative(BUILD, file).split(sep).join('/');
  r = r.replace(/\/index\.html$/, '').replace(/\.html$/, '');
  return SITE + (r || '/');
}

function localeOf(file) {
  const first = relative(BUILD, file).split(sep)[0];
  return LOCALES.includes(first) ? first : 'pt-BR';
}

if (!existsSync(BUILD)) {
  console.error('i18n-seo: build/ não existe; rode depois do docusaurus build.');
  process.exit(1);
}

const files = walk(BUILD);
const pages = []; // páginas de doc: {file, locale, url, product, rel, translated}
for (const file of files) {
  const m = EDIT_RE.exec(readFileSync(file, 'utf8'));
  if (!m) continue;
  const locale = localeOf(file);
  const [, product, rel] = m;
  const translated =
    locale === 'pt-BR' ||
    existsSync(join(ROOT, 'i18n', locale, `docusaurus-plugin-content-docs-${product}`, 'current', rel));
  pages.push({file, locale, url: urlOf(file), product, rel, translated});
}

// Sem nenhuma página de doc encontrada, o formato do HTML mudou: falhar alto
// é melhor que publicar sem a proteção achando que ela rodou.
if (pages.length === 0) {
  console.error('i18n-seo: nenhuma página de doc reconhecida (link de edição mudou?).');
  process.exit(1);
}

const hidden = new Set(pages.filter((p) => !p.translated).map((p) => p.url));

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LINK_ALT_RE = /<link\b[^>]*\brel=["']?alternate["']?[^>]*\bhreflang=[^>]*>/g;
const hrefOf = (tag) => (/\bhref=["']?([^\s"'>]+)/.exec(tag) || [])[1];

function jsonLd(page, html) {
  const product = PRODUCTS[page.product];
  if (!product) return null;
  const title = (/<title[^>]*>([^<]*)<\/title>/.exec(html) || [])[1] || '';
  const data = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title.replace(/\s*\|\s*SEGARK Docs\s*$/, '').trim(),
    url: page.url,
    inLanguage: page.translated ? HTML_LANG[page.locale] : 'pt-BR',
    about: product,
    publisher: ORG,
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

let touched = 0;
for (const page of pages) {
  let html = readFileSync(page.file, 'utf8');
  const before = html;

  // hreflang: some com toda alternativa que aponta para página sem tradução.
  html = html.replace(LINK_ALT_RE, (tag) => (hidden.has(hrefOf(tag)) ? '' : tag));

  if (!page.translated) {
    // A própria página não traduzida sai do cluster de idiomas por inteiro.
    html = html.replace(LINK_ALT_RE, '');
    html = html.replace(/<html([^>]*)\blang=["']?[\w-]+["']?/, '<html$1lang=pt-BR');
    if (!/<meta[^>]+name=["']?robots/.test(html)) {
      html = html.replace(/<head>/, '<head><meta name="robots" content="noindex, follow">');
    }
  }

  const ld = jsonLd(page, html);
  if (ld && !html.includes('"@type":"TechArticle"')) html = html.replace('</head>', `${ld}</head>`);

  if (html !== before) {
    writeFileSync(page.file, html);
    touched++;
  }
}

// Sitemaps por locale: sai toda URL marcada como noindex.
let dropped = 0;
for (const locale of LOCALES) {
  const sm = join(BUILD, locale, 'sitemap.xml');
  if (!existsSync(sm)) continue;
  const xml = readFileSync(sm, 'utf8');
  const out = xml.replace(/<url>(?:(?!<\/url>).)*<\/url>/gs, (entry) => {
    const loc = (/<loc>([^<]+)<\/loc>/.exec(entry) || [])[1];
    if (loc && hidden.has(loc)) {
      dropped++;
      return '';
    }
    return entry;
  });
  if (out !== xml) writeFileSync(sm, out);
}

const byLocale = LOCALES.map((l) => {
  const all = pages.filter((p) => p.locale === l);
  return `${l}: ${all.length - all.filter((p) => !p.translated).length}/${all.length} traduzidas`;
});
console.log(
  `i18n-seo: ${pages.length} páginas de doc, ${touched} reescritas; ${byLocale.join(', ')}; ` +
    `${hidden.size} em noindex, ${dropped} fora dos sitemaps.`,
);
