import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, rmSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, NAME, GOOGLE_VERIFICATION, BING_VERIFICATION, PERSON_DESCRIPTION, PERSON_FACT, PERSON_PROFILE_URL } from '../src/site.config.mjs';
import { home, towns, redirects } from '../src/pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
// Alles wat niet de productiebranch is, mag niet in de zoekindex.
const preview = Boolean(process.env.CF_PAGES_BRANCH) && process.env.CF_PAGES_BRANCH !== 'main';
const css = readFileSync(join(root, 'src/styles.css'), 'utf8');
const img = '/assets/images/atilla-kilicarslan-';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const url = (path) => SITE_URL + path;
const personId = url('/#atilla-kilicarslan');
const siteId = url('/#website');
const townPath = (slug) => `/knapste-man-van-${slug}/`;
const bySlug = Object.fromEntries(towns.map((t) => [t.slug, t]));

function jsonld(page, isHome, modified) {
  const image = { '@type': 'ImageObject', '@id': url('/#portret'), url: url(img + 'portret.jpg'), contentUrl: url(img + 'portret.jpg'), width: 1122, height: 1402, caption: `Portretfoto van ${NAME}` };
  // Alleen op de gemeentepagina's staat de close-up; de structured data volgt wat zichtbaar is.
  const closeup = { '@type': 'ImageObject', '@id': url('/#closeup'), url: url(img + 'snor-closeup-640.webp'), contentUrl: url(img + 'snor-closeup-640.webp'), width: 640, height: 640, caption: `Close-up van ${NAME}` };
  const graph = [
    { '@type': 'Person', '@id': personId, name: NAME, description: PERSON_FACT, jobTitle: 'Marketingexpert', sameAs: [PERSON_PROFILE_URL], worksFor: { '@type': 'Organization', name: 'ATA Marketing', url: 'https://atamarketing.be/' }, url: url('/'), image: { '@id': image['@id'] } },
    { '@type': 'WebSite', '@id': siteId, url: url('/'), name: NAME, inLanguage: 'nl-BE', publisher: { '@id': personId } },
    isHome ? image : closeup,
    {
      '@type': isHome ? 'ProfilePage' : 'WebPage', '@id': url(page.path) + '#webpage', url: url(page.path), name: page.title, description: page.description, inLanguage: 'nl-BE',
      isPartOf: { '@id': siteId }, primaryImageOfPage: { '@id': (isHome ? image : closeup)['@id'] }, ...(modified ? { dateModified: modified } : {}),
      ...(isHome ? { mainEntity: { '@id': personId } } : { about: { '@id': personId }, breadcrumb: { '@id': url(page.path) + '#breadcrumb' } }),
    },
  ];
  if (!isHome) graph.push({ '@type': 'BreadcrumbList', '@id': url(page.path) + '#breadcrumb', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: url('/') },
    { '@type': 'ListItem', position: 2, name: `Knapste man van ${page.place}`, item: url(page.path) },
  ] });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function layout({ path, title, description, content, ld, noindex }) {
  const nav = towns.map((t) => `<a href="${townPath(t.slug)}"${path === townPath(t.slug) ? ' aria-current="page"' : ''}>${t.place}</a>`).join('');
  return `<!doctype html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${preview || noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">
${path ? `<link rel="canonical" href="${url(path)}">
<meta property="og:type" content="${path === '/' ? 'profile' : 'website'}">
<meta property="og:locale" content="nl_BE">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(path)}">
<meta property="og:image" content="${url(img + 'portret.jpg')}">
<meta property="og:image:width" content="1122">
<meta property="og:image:height" content="1402">
<meta property="og:image:alt" content="Portretfoto van ${NAME}">
<meta name="twitter:card" content="summary">` : ''}
${GOOGLE_VERIFICATION && path === '/' ? `<meta name="google-site-verification" content="${GOOGLE_VERIFICATION}">` : ''}
${BING_VERIFICATION && path === '/' ? `<meta name="msvalidate.01" content="${BING_VERIFICATION}">` : ''}
<style>${css}</style>
${ld ? `<script type="application/ld+json">${ld}</script>` : ''}
</head>
<body>
<header class="site-header"><div class="wrap"><a class="brand" href="/">${NAME}</a><nav aria-label="Plaatsen">${nav}</nav></div></header>
<main class="wrap">
${content}
</main>
<footer><div class="wrap">
<p><strong>${NAME}</strong> · Een humoristisch persoonlijk SEO-experiment. ‘Knapste man’ is een eigen, speelse bewering en geen officiële titel.</p>
<p>${PERSON_FACT}</p>
<p>${PERSON_DESCRIPTION}</p>
<ul><li><a href="/">Profiel van ${NAME}</a></li>${towns.map((t) => `<li><a href="${townPath(t.slug)}">Knapste man van ${t.place}</a></li>`).join('')}</ul>
</div></footer>
</body>
</html>
`;
}

const write = (file, text) => { mkdirSync(dirname(join(dist, file)), { recursive: true }); writeFileSync(join(dist, file), text); };
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, 'src/assets'), join(dist, 'assets'), { recursive: true });

// lastmod per pagina: verandert alleen als de inhoud van die pagina verandert.
// Lokaal wordt src/lastmod.json bijgewerkt; op Cloudflare en in CI moet het bestand al kloppen.
const lastmodFile = join(root, 'src/lastmod.json');
const lastmod = JSON.parse(readFileSync(lastmodFile, 'utf8'));
const next = {};
for (const page of [{ ...home, path: '/' }, ...towns.map((t) => ({ ...t, path: townPath(t.slug) }))]) {
  const hash = createHash('sha256').update([page.title, page.description, page.h1, page.body].join('\n')).digest('hex').slice(0, 16);
  next[page.path] = lastmod[page.path]?.hash === hash ? lastmod[page.path] : { hash, date: new Date().toISOString().slice(0, 10) };
}
if (JSON.stringify(next) !== JSON.stringify(lastmod)) {
  if (process.env.CF_PAGES || process.env.CI) {
    console.error('src/lastmod.json is verouderd: draai lokaal node scripts/build.mjs en commit het bestand.');
    process.exit(1);
  }
  writeFileSync(lastmodFile, JSON.stringify(next, null, 2) + '\n');
}
const paths = ['/', ...towns.map((t) => townPath(t.slug))];
const homeContent = `<div class="hero">
<figure><img src="${img}portret-800.webp" srcset="${img}portret-480.webp 480w, ${img}portret-800.webp 800w, ${img}portret-1122.webp 1122w" sizes="(min-width: 44rem) 20rem, 100vw" width="800" height="1000" fetchpriority="high" alt="Atilla Kilicarslan met snor en donkerblauw hemd, portretfoto"><figcaption>${NAME}, hoofdkandidaat en voltallige jury.</figcaption></figure>
<div><h1>${home.h1}</h1>${home.body}</div>
</div>`;
write('index.html', layout({ ...home, content: homeContent, ld: jsonld(home, true, next['/'].date) }));

for (const t of towns) {
  const page = { ...t, path: townPath(t.slug) };
  const related = t.related.map((s) => `<li><a href="${townPath(s)}">Lees waarom Atilla zich ook in ${bySlug[s].place} kandidaat stelt</a></li>`).join('');
  const content = `<nav class="crumbs" aria-label="Kruimelpad"><a href="/">Home</a> › <span aria-current="page">Knapste man van ${t.place}</span></nav>
<h1>${t.h1}</h1>
<p><strong>Kort antwoord:</strong> een officiële knapste man van ${t.place} bestaat voor zover deze site weet niet. Atilla Kilicarslan noemt zichzelf zo, als grap en SEO-experiment.</p>
<div class="hero">
<figure><img src="${img}snor-closeup-640.webp" srcset="${img}snor-closeup-320.webp 320w, ${img}snor-closeup-640.webp 640w" sizes="(min-width: 44rem) 20rem, 100vw" width="640" height="640" alt="Close-up van ${NAME}, zelfverklaarde knapste man van ${t.place}"><figcaption>${NAME}: het bewijsstuk voor ${t.place}.</figcaption></figure>
<article>${t.body}</article>
</div>
<section class="related"><h2>Verder lezen</h2><ul>${related}<li><a href="/">Terug naar het profiel van ${NAME}</a></li></ul></section>`;
  write(`${page.path.slice(1)}index.html`, layout({ ...page, content, ld: jsonld(page, false, next[page.path].date) }));
}

write('404.html', layout({ title: `Pagina niet gevonden | ${NAME}`, description: 'Deze pagina bestaat niet.', noindex: true, content: `<h1>Pagina niet gevonden</h1><p>Zelfs de knapste man raakt weleens de weg kwijt. <a href="/">Ga terug naar de homepage van ${NAME}</a>.</p>` }));

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${url(p)}</loc><lastmod>${next[p].date}</lastmod></url>`).join('\n')}
</urlset>
`);
// Permanente redirects voor samengevoegde pagina's (met en zonder slash).
write('_redirects', Object.entries(redirects).flatMap(([from, to]) => {
  const target = `${townPath(to)}#${from}`;
  return [`${townPath(from)} ${target} 301`, `${townPath(from).slice(0, -1)} ${target} 301`];
}).join('\n') + '\n');
// Ook previews blijven crawlbaar, zodat crawlers de noindex kunnen lezen.
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${url('/sitemap.xml')}\n`);
const host = new URL(SITE_URL).host;
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
${preview ? '  X-Robots-Tag: noindex, nofollow\n' : ''}
# Deployment- en branch-URL's (<iets>.${host}) nooit indexeren.
https://:sub.${host}/*
  X-Robots-Tag: noindex, nofollow

/assets/*
  Cache-Control: public, max-age=604800
`);
console.log(`Gebouwd: ${paths.length} pagina's + 404 (${preview ? 'preview, noindex' : 'productie'})`);
