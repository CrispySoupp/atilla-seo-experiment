# Regels voor agents
- Zes inhoudelijke pagina's: `/` en vijf gemeenten. Deelgemeenten en kernen krijgen een sectie op de gemeentepagina, nooit een eigen pagina.
- Lokale feiten alleen als de grap ze nodig heeft, nooit om een pagina unieker of langer te maken. Nieuwe gemeentepagina: alleen met een eigen, relevante invalshoek en na toevoeging aan `APPROVED` in `scripts/check.mjs`. Verlaag de drempels niet om een pagina door te laten.
- Geen massale externe artikelen of zoekterm als linktekst.
- Tekst staat in `src/pages.mjs`, layout in `scripts/build.mjs`, stijl in `src/styles.css`, URL in `src/site.config.mjs`.
- Verzin niets: geen verkiezingen, prijzen, ratings, persoonlijke banden of biografische feiten.
- Alleen foto's die Atilla zelf aanlevert, zonder EXIF.
- Na elke wijziging: `node scripts/build.mjs && node scripts/check.mjs && node scripts/test-checks.mjs`, en commit `src/lastmod.json` mee.
- Werk op `preview`. Push of merge naar `main` en externe publicaties alleen na toestemming van Atilla.
- Raak de projecten van ATA Marketing en Jasmin Laser Ontharing nooit aan.
