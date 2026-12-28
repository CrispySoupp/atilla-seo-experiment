// Kwaliteitspoort: controleert dist/ (draai eerst build.mjs). Stopt met code 1 bij een fout,
// waardoor ook de Cloudflare-deployment niet doorgaat.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, PERSON_FACT } from '../src/site.config.mjs';
import { towns, redirects } from '../src/pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const preview = Boolean(process.env.CF_PAGES_BRANCH) && process.env.CF_PAGES_BRANCH !== 'main';
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };
const read = (f) => readFileSync(join(dist, f), 'utf8');
const file = (path) => (path.endsWith('/') ? path + 'index.html' : path).slice(1);

// Eigen redactioneel beleid, GEEN eisen van Google. Google noemt geen minimum aantal woorden of bronnen.
// Of lokale inhoud relevant is, kan een script niet beoordelen. Daarom is een nieuwe pagina pas
// toegestaan na een bewuste beslissing hieronder, met de reden erbij.
const APPROVED = {
  'lommel': 'prioriteit; zandproef en glasvergelijking',
  'pelt': 'gemeente; fusie, muziek (Neerpelt) en keuring (Overpelt)',
  'leopoldsburg': 'gemeente; inspectie, gekoppeld aan het Kamp van Beverlo',
  'hamont-achel': 'gemeente; proclamatie, rust en verdeling over twee kernen',
  'dilsen-stokkem': 'gemeente; weerbericht, poortgesprek en programma voor alle kernen',
};
const STUB_WORDS = 100;      // vangt alleen lege of halfafgewerkte pagina's; geen kwaliteitsmaat
const MAX_SIMILARITY = 0.12; // eigen drempel: gedeelde reeksen van 4 woorden, plaats- en eigennaam weggefilterd

for (const t of towns) ok(Object.hasOwn(APPROVED, t.slug), `${t.slug}: niet goedgekeurd als gemeentepagina (zie APPROVED in scripts/check.mjs)`);
const paths = ['/', ...towns.map((t) => `/knapste-man-van-${t.slug}/`)];
const html = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
ok(html.length === paths.length + 1, `verwacht ${paths.length} pagina's + 404, gevonden ${html.length}`);

// --- Inhoud: eigen waarde en onderlinge gelijkenis ---
const places = [...towns.map((t) => t.slug), ...Object.keys(redirects)].sort((a, b) => b.length - a.length);
const words = (body) => body.replace(/<[^>]+>/g, ' ').toLowerCase()
  .replace(new RegExp(`(?<![\\p{L}-])(${places.join('|')}|atilla|kilicarslan)(?![\\p{L}-])`, 'gu'), ' ')
  .match(/\p{L}+|\d+/gu) ?? [];
const shingles = (w) => new Set(w.slice(3).map((_, i) => w.slice(i, i + 4).join(' ')));
const data = towns.map((t) => ({ t, w: words(t.body), s: shingles(words(t.body)) }));
for (const { t, w } of data) ok(w.length >= STUB_WORDS, `${t.slug}: pagina is leeg of onafgewerkt (${w.length} woorden)`);
let highest = 0;
for (let i = 0; i < data.length; i++) for (let j = i + 1; j < data.length; j++) {
  const [a, b] = [data[i], data[j]];
  const score = [...a.s].filter((x) => b.s.has(x)).length / Math.max(1, Math.min(a.s.size, b.s.size));
  highest = Math.max(highest, score);
  ok(score <= MAX_SIMILARITY, `${a.t.slug} en ${b.t.slug}: te gelijkaardig (${(score * 100).toFixed(0)}%)`);
}

// --- Metadata, canonical, indexeerbaarheid, structured data ---
const seen = { title: new Set(), description: new Set(), h1: new Set() };
for (const p of paths) {
  if (!existsSync(join(dist, file(p)))) { errors.push(`ontbreekt: ${p}`); continue; }
  const s = read(file(p));
  const h1 = [...s.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)];
  const values = { title: s.match(/<title>(.*?)<\/title>/)?.[1], description: s.match(/name="description" content="(.*?)"/)?.[1], h1: h1[0]?.[1] };
  ok(h1.length === 1, `${p}: ${h1.length} H1's`);
  for (const [k, v] of Object.entries(values)) { ok(v, `${p}: geen ${k}`); ok(!seen[k].has(v), `${p}: dubbele ${k}`); seen[k].add(v); }
  ok((values.title?.length ?? 0) <= 75, `${p}: title langer dan 75 tekens`);
  ok((values.description?.length ?? 0) >= 70 && values.description.length <= 180, `${p}: description ${values.description?.length ?? 0} tekens (70-180)`);
  if (p !== '/') {
    const term = 'Knapste man van ' + p.split('/')[1].replace('knapste-man-van-', '');
    ok(values.title?.toLowerCase().includes(term.toLowerCase()), `${p}: zoekterm niet in title`);
    ok(s.includes('href="/"'), `${p}: geen link naar home`);
  }
  ok([...s.matchAll(/rel="canonical"/g)].length === 1 && s.includes(`<link rel="canonical" href="${SITE_URL + p}">`), `${p}: canonical fout`);
  ok(s.includes(`property="og:url" content="${SITE_URL + p}"`), `${p}: og:url fout`);
  ok(s.includes('<html lang="nl-BE">'), `${p}: taal ontbreekt`);
  ok(s.includes('name="viewport"'), `${p}: viewport ontbreekt`);
  ok(/<meta name="robots" content="noindex/.test(s) === preview, `${p}: robots-meta past niet bij ${preview ? 'preview' : 'productie'}`);
  try {
    const graph = JSON.parse(s.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    ok(graph.some((n) => n['@type'] === 'Person' && n['@id'] === `${SITE_URL}/#atilla-kilicarslan`), `${p}: Person-entity fout`);
    ok(graph.some((n) => n.description === PERSON_FACT) && s.includes(`<p>${PERSON_FACT}</p>`), `${p}: persoonsbeschrijving niet zichtbaar of niet in JSON-LD`);
    for (const n of graph.filter((x) => x['@type'] === 'ImageObject')) ok(s.includes(n.url.replace(SITE_URL, '')), `${p}: structured-data-afbeelding staat niet op de pagina`);
    ok(/<link rel="icon"[^>]*href="\/assets\//.test(s), `${p}: favicon ontbreekt`);
    for (const n of graph.filter((x) => x['@type'] === 'BreadcrumbList')) for (const i of n.itemListElement) ok(paths.some((x) => SITE_URL + x === i.item), `${p}: breadcrumb wijst naar ${i.item}`);
  } catch (e) { errors.push(`${p}: JSON-LD ongeldig (${e.message})`); }
}

// --- Links, ankers en afbeeldingen ---
for (const f of html) {
  const s = read(f);
  const refs = [...s.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]);
  for (const m of s.matchAll(/srcset="([^"]*)"/g)) refs.push(...m[1].split(',').map((x) => x.trim().split(' ')[0]));
  for (const r of refs) {
    const [path, anchor] = r.split('#');
    const exists = existsSync(join(dist, file(path)));
    ok(exists, `${f}: gebroken verwijzing ${r}`);
    if (exists && anchor) ok(read(file(path)).includes(`id="${anchor}"`), `${f}: anker ontbreekt ${r}`);
  }
  for (const m of s.matchAll(/<img [^>]*>/g)) ok(/ width=/.test(m[0]) && / height=/.test(m[0]) && / alt="[^"]+/.test(m[0]), `${f}: img zonder maat of alt`);
}
for (const p of paths.slice(1)) ok(read('index.html').includes(`href="${p}"`), `home mist link naar ${p}`);

// --- Sitemap, robots, redirects ---
const sitemap = read('sitemap.xml');
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
ok(locs.join() === paths.map((p) => SITE_URL + p).join(), 'sitemap komt niet overeen met de pagina\'s');
ok([...sitemap.matchAll(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)].length === paths.length, 'sitemap: lastmod ontbreekt of is ongeldig');
const robots = read('robots.txt');
ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt: sitemapverwijzing fout');
ok(!/^Disallow:\s*\S/m.test(robots), 'robots.txt blokkeert crawlen');
const rules = read('_redirects').trim().split('\n').map((l) => l.split(' '));
for (const [from, to, code] of rules) {
  const [path, anchor] = to.split('#');
  ok(code === '301', `redirect ${from}: geen 301`);
  ok(paths.includes(path), `redirect ${from}: doel ${path} bestaat niet`);
  ok(!anchor || (existsSync(join(dist, file(path))) && read(file(path)).includes(`id="${anchor}"`)), `redirect ${from}: anker ontbreekt`);
  ok(!existsSync(join(dist, file(from.endsWith('/') ? from : from + '/'))), `redirect ${from}: er bestaat nog een pagina`);
}
for (const slug of Object.keys(redirects)) ok(rules.some(([f]) => f === `/knapste-man-van-${slug}/`), `redirect voor ${slug} ontbreekt`);

// --- Externe artikelen: geldige links, geen zoekterm als linktekst, eigen werk vermeld ---
const valid = new Set(paths.map((p) => SITE_URL + p));
for (const name of ['medium', 'blogger', 'substack']) {
  const f = join(root, 'external-articles', `${name}.md`);
  if (!existsSync(f)) { errors.push(`artikel ontbreekt: ${name}`); continue; }
  const text = readFileSync(f, 'utf8');
  const own = [...text.matchAll(/\[([^\]]*)\]\((https?:[^)]+)\)/g)].filter((m) => m[2].startsWith(SITE_URL));
  for (const m of own) ok(valid.has(m[2]), `${name}: ongeldige link ${m[2]}`);
  ok(own.length >= 1 && own.length <= 2, `${name}: ${own.length} links naar de eigen site (1-2)`);
  for (const m of own) ok(!/knapste man van/i.test(m[1]), `${name}: zoekterm als linktekst ("${m[1]}")`);
  ok(text.includes('Dit schreef ik zelf'), `${name}: vermelding van eigen publicatie ontbreekt`);
}
for (const private_ of ['external-articles', 'README.md', 'AGENTS.md', 'src', 'scripts']) ok(!existsSync(join(dist, private_)), `niet-openbaar bestand in dist: ${private_}`);

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Alle controles geslaagd (hoogste gelijkenis ${(highest * 100).toFixed(1)}%; woorden: ${data.map((d) => `${d.t.slug} ${d.w.length}`).join(', ')}).`);
