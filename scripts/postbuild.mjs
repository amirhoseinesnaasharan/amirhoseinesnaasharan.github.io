// After `vite build`: one HTML file per page (so each URL works on GitHub Pages and has its own SEO tags),
// a Content-Security-Policy meta tag, sitemap.xml and 404.html.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { caseStudies } from '../src/content/projects.js';
import { ui, GITHUB, TELEGRAM, PONISHA, PHOTO_LARGE } from '../src/content/site.js';

const SITE = 'https://amir-esn.github.io';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'none'; object-src 'none'";
const dist = new URL('../dist/', import.meta.url);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const urls = [];

function jsonLd(lang, path) {
  const t = ui[lang];
  const other = ui[lang === 'fa' ? 'en' : 'fa'];
  const person = {
    '@context': 'https://schema.org', '@type': 'Person', '@id': `${SITE}/#person`,
    name: t.name, alternateName: [other.name], url: `${SITE}/`, image: `${SITE}${PHOTO_LARGE}`, jobTitle: t.role,
    sameAs: [GITHUB, TELEGRAM.url, PONISHA].filter(Boolean), knowsAbout: t.seo.knows,
  };
  const graph = [person];
  if (path === '/' || path === '/fa/') {
    graph.push({ '@type': 'WebSite', '@id': `${SITE}/#website`, name: `${t.name} | Portfolio`, url: `${SITE}${path}`, inLanguage: lang, author: { '@id': `${SITE}/#person` } });
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph.map(({ '@context': _c, ...rest }) => rest) }).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

function page(template, { lang, path, altPath, title, description, noindex = false }) {
  const t = ui[lang];
  const tags = [
    `<meta http-equiv="Content-Security-Policy" content="${CSP}">`,
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITE}${path}">`,
    ...(altPath ? [
      `<link rel="alternate" hreflang="en" href="${SITE}${altPath}">`,
      `<link rel="alternate" hreflang="fa" href="${SITE}/fa${altPath}">`,
    ] : []),
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${SITE}${path}">`,
    `<meta property="og:image" content="${SITE}/images/og.png">`,
    `<meta property="og:site_name" content="${esc(t.name)}">`,
    `<meta property="og:locale" content="${lang === 'fa' ? 'fa_IR' : 'en_US'}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    ...(noindex ? [] : [jsonLd(lang, path)]),
  ].join('\n  ');
  if (!noindex) urls.push(SITE + path);
  return template
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace('<html lang="en" dir="ltr">', `<html lang="${lang}" dir="${lang === 'fa' ? 'rtl' : 'ltr'}">`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript><h1>${esc(t.name)}</h1><p>${esc(t.role)}. ${esc(description)}</p></noscript>`)
    .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  ${tags}`);
}

function write(file, html) {
  const target = new URL(file, dist);
  mkdirSync(new URL('./', target), { recursive: true });
  writeFileSync(target, html);
}

const site = readFileSync(new URL('index.html', dist), 'utf8');
const demo = readFileSync(new URL('demo/index.html', dist), 'utf8');

for (const lang of ['en', 'fa']) {
  const prefix = lang === 'fa' ? '/fa' : '';
  const t = ui[lang];
  write(`.${prefix}/index.html`, page(site, { lang, path: `${prefix}/`, altPath: '/', title: t.seo.title, description: t.seo.description }));
  for (const p of caseStudies) {
    const rel = `/projects/${p.slug}/`;
    write(`.${prefix}${rel}index.html`, page(site, { lang, path: prefix + rel, altPath: rel, title: `${p.name[lang]} | ${t.name}`, description: p.summary[lang].length < 120 ? `${p.summary[lang]} ${t.seo.suffix}` : p.summary[lang] }));
  }
}
write('./demo/index.html', page(demo, { lang: 'en', path: '/demo/', title: 'Arya Trade Management | Interactive Demo', description: 'Front-end only interactive demo with fictional data: sales dashboard, products, customers, orders and inventory.' }));
write('./404.html', page(site, { lang: 'en', path: '/404.html', title: 'Page not found', description: ui.en.notFoundText, noindex: true }));
writeFileSync(new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`postbuild: ${urls.length} indexed pages`);
