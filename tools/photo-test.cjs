// Photo finish check: fast-forward a game, draw its last seconds for real so photos get taken,
// then picture the scoreboard.   node tools/photo-test.cjs <game> [players] [name]
const { chromium } = require('playwright');
(async () => {
  const [g = 'jelly', n = '2', name = 'photo-' + g] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 300)));
  await p.goto(`http://localhost:4173/?sim=${n}&game=${g}&fast`); await p.waitForTimeout(2000);
  await p.evaluate(() => { const a = window.__ww; a.renderer.setAnimationLoop(null); a.noRender = true; window.__now = performance.now(); for (let i = 0; i < 1400 && !(a.phase === 'play' && a.t > 30); i++) { window.__now += 33.3; a.frame(window.__now); } a.noRender = false; });
  for (let i = 0; i < 4000; i++) { const ph = await p.evaluate(() => { const a = window.__ww; for (let k = 0; k < 4; k++) { window.__now += 33.3; a.noRender = k < 3; a.frame(window.__now); } return a.phase === 'results' && a.phaseT > 3 ? 'done' : a.phase; }); if (ph === 'done') break; }
  await p.waitForTimeout(800); await p.screenshot({ path: `shots/${name}.png` });
  console.log(await p.evaluate(() => JSON.stringify(window.__ww.photos.shots.map(s => s && s.label))));
  await b.close();
})();
