# atilla-seo-experiment

Persoonlijk, humoristisch SEO-/GEO-experiment van Atilla Kilicarslan: 6 statische pagina's op Cloudflare Pages.

## Infrastructuur
- Hosting: Cloudflare Pages (gratis), project `atilla-seo-experiment`, gekoppeld aan deze repository.
- Productiebranch: `main`. Ontwikkelbranch: `preview`. Elke push deployt automatisch.
- Buildcommando: `node scripts/build.mjs && node scripts/check.mjs`, uitvoermap: `dist`.
- Alleen `dist/` is openbaar. `external-articles/` en de documentatie worden niet meegedeployed.

## Werkwijze
1. Werk op `preview`; bekijk de preview-deployment (altijd noindex).
2. Akkoord? Merge `preview` naar `main`.

Lokaal: `node scripts/build.mjs && node scripts/check.mjs`. Geen dependencies.

## Zoekmachines (na productiepublicatie)
1. Google Search Console: property van het type "URL-voorvoegsel" met de productie-URL, verificatie via HTML-tag. De tag staat al in `GOOGLE_VERIFICATION` (`src/site.config.mjs`), push, klik op Verifiëren, dien `sitemap.xml` in.
2. Bing Webmaster Tools: importeer uit Search Console, of gebruik `BING_VERIFICATION` op dezelfde manier.

## Externe artikelen
`external-articles/{medium,blogger,substack}.md`. Alleen publiceren na toestemming en pas als productie live is.

## Kwaliteitscontrole
`scripts/check.mjs` draait in het buildcommando en in GitHub Actions. Het blokkeert: niet-goedgekeurde gemeentepagina's, lege of onafgewerkte pagina's (eigen drempels, geen Google-eisen), te gelijkaardige pagina's, ontbrekende of dubbele metadata, foute canonicals, noindex in productie, kapotte links en ankers, foute sitemap, robots.txt of redirects. `scripts/test-checks.mjs` bewijst dat de blokkades werken.
