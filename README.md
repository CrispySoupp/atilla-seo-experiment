# atilla-seo-experiment

Persoonlijk, humoristisch SEO-/GEO-experiment van Atilla Kilicarslan: 12 statische pagina's op Cloudflare Pages.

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
1. Google Search Console: property van het type "URL-voorvoegsel" met de productie-URL, verificatie via HTML-tag. Zet de `content`-waarde in `GOOGLE_VERIFICATION` (`src/site.config.mjs`), push, klik op Verifiëren, dien `sitemap.xml` in.
2. Bing Webmaster Tools: importeer uit Search Console, of gebruik `BING_VERIFICATION` op dezelfde manier.

## Externe artikelen
`external-articles/{medium,blogger,substack}.md`. Alleen publiceren na toestemming en pas als productie live is.
