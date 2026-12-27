// Packs the production build into one self-contained HTML page for an embedded preview (no camera there, so
// the tracking runtime is left out). Pictures and hero parts travel inside the page.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const css = readFileSync('dist/index.css', 'utf8');
const js = readFileSync('dist/app.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const b64 = (f) => readFileSync(f).toString('base64'), art = {};
for (const [dir, tag] of [['src/assets/worlds', ''], ['src/assets/cards', 'card-']]) for (const f of readdirSync(dir)) if (f.endsWith('.webp')) art[tag + f.slice(0, -5)] = 'data:image/webp;base64,' + b64(`${dir}/${f}`);
const out = process.argv[2] || 'dist-preview/wobble-world.html';
mkdirSync(out.replace(/\/[^/]*$/, '') || '.', { recursive: true });
const page = `<!DOCTYPE html>
<meta charset="utf-8">
<title>Wobble World</title>
<meta name="claude:search" content="A family party game console with nineteen comic-book style motion games: dancing, bowling, climbing, popping jellyfish, painting. In this preview a mouse or finger stands in for the camera and moves the first hero; the other heroes play themselves. Hold a hand over a card to pick a game.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="claude:viewport-fit-sides" content="cover">
<style>${css}</style>
<div id="ww"></div>
<script>globalThis.__WW_HEROES = '${b64('src/assets/heroes.bin')}'; globalThis.__WW_ART = ${JSON.stringify(art)};</script>
<script type="module">${js}</script>
`;
writeFileSync(out, page);
console.log(out, (page.length / 1e6).toFixed(1), 'MB');
