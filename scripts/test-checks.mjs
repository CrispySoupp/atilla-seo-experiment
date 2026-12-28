// Bewijst dat de kwaliteitspoort echt blokkeert: elke mutatie op een kopie moet falen.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
delete env.CI; delete env.CF_PAGES; delete env.CF_PAGES_BRANCH;

const addPage = (slug, place) => (s) => {
  const block = s.slice(s.indexOf("{\n  slug: 'lommel'"), s.indexOf("{\n  slug: 'pelt'"));
  return s.replace('export const towns = [\n', () => 'export const towns = [\n' + block.replaceAll('lommel', slug).replaceAll('Lommel', place));
};
const cases = [
  ['nieuwe pagina zonder goedkeuring', addPage('genk', 'Genk'), /genk: niet goedgekeurd/],
  ['kopie met alleen een andere plaatsnaam', addPage('genk', 'Genk'), /te gelijkaardig/],
  ['dubbele title', (s) => s.replace(/title: 'Knapste man van Leopoldsburg[^']*'/, "title: 'Knapste man van Lommel? Atilla Kilicarslan doet de zandproef'"), /dubbele title/],
  ['ontbrekende description', (s) => s.replace(/description: 'Wie is de knapste man van Lommel[^']*'/, "description: ''"), /geen description/],
  ['bronnen verwijderd', (s) => s.replaceAll('https://www.leopoldsburg.be', '/').replaceAll('https://www.visitleopoldsburg.be', '/'), /te weinig controleerbare bronnen/],
  ['kapot anker', (s) => s.replace('id="neerpelt"', 'id="weg"'), /anker ontbreekt/],
];

let failed = 0;
for (const [name, mutate, expected] of cases) {
  const dir = mkdtempSync(join(tmpdir(), 'check-'));
  for (const d of ['src', 'scripts', 'external-articles']) cpSync(join(root, d), join(dir, d), { recursive: true });
  const f = join(dir, 'src/pages.mjs');
  const before = readFileSync(f, 'utf8');
  const after = mutate(before);
  writeFileSync(f, after);
  spawnSync('node', ['scripts/build.mjs'], { cwd: dir, env, timeout: 30000 });
  const r = spawnSync('node', ['scripts/check.mjs'], { cwd: dir, env, encoding: 'utf8', timeout: 30000 });
  const passed = after !== before && r.status === 1 && expected.test(r.stderr);
  console.log(`${passed ? 'ok  ' : 'FOUT'} blokkeert: ${name}`);
  if (!passed) { failed++; console.log(r.stderr); }
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
