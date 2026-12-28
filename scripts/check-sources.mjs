// Opent elke externe bron van de gemeentepagina's en kijkt of het gebruikte gegeven erin staat.
// Niet blokkerend: een externe site die even plat ligt, mag een deployment niet tegenhouden.
import { home, towns } from '../src/pages.mjs';
import { PERSON_PROFILE_URL } from '../src/site.config.mjs';

const expect = {
  'https://www.visitlimburg.be/en/limburgse-kempen/lommel': /Sahara/i,
  'https://www.gemeentepelt.be/geschiedenis-van-pelt': /2019/,
  'https://emj.be/': /Neerpelt|Muziekfestival|Music Festival/i,
  'https://en.wikipedia.org/wiki/Beverloo_Camp': /1835/,
  'https://en.wikipedia.org/wiki/Hamont-Achel': /1977/,
  'https://nl.wikipedia.org/wiki/Hamont': /stadsrechten/i,
  'https://en.wikipedia.org/wiki/Achel_Abbey': /Trappist/i,
  'https://en.wikipedia.org/wiki/Dilsen-Stokkem': /1971/,
  [PERSON_PROFILE_URL]: /Lommel/,
};
const urls = new Set([home, ...towns].flatMap((p) => [...p.body.matchAll(/href="(https:\/\/[^"]+)"/g)].map((m) => m[1])));
let problems = 0;
for (const url of urls) {
  let note;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } });
    const text = await r.text();
    if (!r.ok) note = `HTTP ${r.status}`;
    else if (expect[url] && !expect[url].test(text)) note = `gegeven niet gevonden (${expect[url].source})`;
  } catch (e) { note = e.cause?.code ?? e.name; }
  if (note) problems++;
  console.log(note ? `::warning::${url} - ${note}` : `::notice::${url} - in orde`);
}
console.log(`${urls.size - problems}/${urls.size} bronnen in orde`);
