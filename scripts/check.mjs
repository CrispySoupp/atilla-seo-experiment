// Controleert dist/ (draai eerst build.mjs). Stopt met code 1 bij een fout.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, PERSON_DESCRIPTION } from '../src/site.config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const preview = Boolean(process.env.CF_PAGES_BRANCH) && process.env.CF_PAGES_BRANCH !== 'main';
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };
const read = (f) => readFileSync(join(dist, f), 'utf8');
const file = (path) => (path.endsWith('/') ? path + 'index.html' : path).slice(1);
const towns = ['lommel', 'pelt', 'neerpelt', 'overpelt', 'leopoldsburg', 'hamont', 'achel', 'hamont-achel', 'dilsen', 'stokkem', 'dilsen-stokkem'];
const paths = ['/', ...towns.map((t) => `/knapste-man-van-${t}/`)];

const html = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
ok(html.length === 13, `verwacht 12 pagina's + 404, gevonden ${html.length}`);

const seen = { title: new Set(), description: new Set(), h1: new Set() };
for (const p of paths) {
  if (!existsSync(join(dist, file(p)))) { errors.push(`ontbreekt: ${p}`); continue; }
  const s = read(file(p));
  const h1 = [...s.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)];
  const values = { title: s.match(/<title>(.*?)<\/title>/)?.[1], description: s.match(/name="description" content="(.*?)"/)?.[1], h1: h1[0]?.[1] };
  ok(h1.length === 1, `${p}: ${h1.length} H1's`);
  for (const [k, v] of Object.entries(values)) { ok(v, `${p}: geen ${k}`); ok(!seen[k].has(v), `${p}: dubbele ${k}`); seen[k].add(v); }
  ok(values.title?.includes('Atilla Kilicarslan'), `${p}: naam niet in title`);
  if (p !== '/') {
    const term = 'Knapste man van ' + p.split('/')[1].replace('knapste-man-van-', '');
    ok(values.title?.toLowerCase().includes(term.toLowerCase()), `${p}: zoekterm niet in title`);
    ok(s.includes('href="/"'), `${p}: geen link naar home`);
  }
  ok(s.includes(`<link rel="canonical" href="${SITE_URL + p}">`), `${p}: canonical fout`);
  ok(s.includes(`property="og:url" content="${SITE_URL + p}"`), `${p}: og:url fout`);
  ok(s.includes('<html lang="nl-BE">'), `${p}: taal ontbreekt`);
  ok(s.includes('content="noindex') === preview, `${p}: robots-meta past niet bij ${preview ? 'preview' : 'productie'}`);
  try {
    const graph = JSON.parse(s.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    ok(graph.some((n) => n['@type'] === 'Person' && n['@id'] === `${SITE_URL}/#atilla-kilicarslan`), `${p}: Person-entity fout`);
    ok(graph.some((n) => n.description === PERSON_DESCRIPTION) && s.includes(`<p>${PERSON_DESCRIPTION}</p>`), `${p}: persoonsbeschrijving niet zichtbaar of niet in JSON-LD`);
  } catch (e) { errors.push(`${p}: JSON-LD ongeldig (${e.message})`); }
}

for (const f of html) {
  const s = read(f);
  const refs = [...s.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]);
  for (const m of s.matchAll(/srcset="([^"]*)"/g)) refs.push(...m[1].split(',').map((x) => x.trim().split(' ')[0]));
  for (const r of refs) ok(existsSync(join(dist, file(r))), `${f}: gebroken verwijzing ${r}`);
  for (const m of s.matchAll(/<img [^>]*>/g)) ok(/ width=/.test(m[0]) && / height=/.test(m[0]) && / alt="[^"]+/.test(m[0]), `${f}: img zonder maat of alt`);
}
for (const p of paths.slice(1)) ok(read('index.html').includes(`href="${p}"`), `home mist link naar ${p}`);

const locs = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
ok(locs.join() === paths.map((p) => SITE_URL + p).join(), 'sitemap komt niet overeen met de 12 pagina\'s');
ok(read('robots.txt').includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt: sitemapverwijzing fout');

for (const name of ['medium', 'blogger', 'substack']) {
  const f = join(root, 'external-articles', `${name}.md`);
  if (!existsSync(f)) { errors.push(`artikel ontbreekt: ${name}`); continue; }
  const links = [...readFileSync(f, 'utf8').matchAll(/\]\((https?:[^)]+)\)/g)].map((m) => m[1]);
  ok(links.length > 0, `${name}: geen links`);
  for (const l of links) ok(paths.some((p) => SITE_URL + p === l), `${name}: ongeldige link ${l}`);
}
for (const private_ of ['external-articles', 'README.md', 'AGENTS.md', 'src', 'scripts']) ok(!existsSync(join(dist, private_)), `niet-openbaar bestand in dist: ${private_}`);

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Alle controles geslaagd.');
