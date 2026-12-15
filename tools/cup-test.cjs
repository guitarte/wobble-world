// Plays a whole Party cup with pretend players, fast-forwarded, and prints each phase change,
// the cup points and any page errors.   node tools/cup-test.cjs [rounds] [players]
const { chromium } = require('playwright');
(async () => {
  const [rounds = '2', n = '2'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  await p.goto(`http://localhost:4173/?sim=${n}&party&rounds=${rounds}&fast`, { timeout: 90000 });
  await p.waitForTimeout(2500);
  const log = [];
  for (let chunk = 0; chunk < 4000; chunk++) {
    const r = await p.evaluate(() => {
      const a = window.__ww; a.renderer.setAnimationLoop(null); a.noRender = true; window.__now = window.__now || performance.now();
      const seen = [];
      for (let i = 0; i < 30; i++) { window.__now += 33.3; a.frame(window.__now); const ph = a.phase + (a.game ? ':' + a.game.constructor.id : ''); if (ph !== window.__ph) { window.__ph = ph; if (a.phase === 'cup') { a.noRender = false; window.__now += 33.3; a.frame(window.__now); a.noRender = true; } const m = a.renderer.info.memory; seen.push(ph + '@' + a.t.toFixed(0) + (a.phase === 'cup' ? ` [geo ${m.geometries} tex ${m.textures} prog ${a.renderer.info.programs.length} heap ${Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6)}MB]` : '')); } }
      return { seen, podium: a.phase === 'podium', pts: a.party?.pts, rounds: a.party?.history.map(h => h.G.id + ' ' + JSON.stringify(Object.fromEntries(Object.entries(h.got).map(([s, g]) => [s, g.p])))) };
    });
    log.push(...r.seen);
    if (r.podium) { console.log(log.join('  ')); console.log('cup points', JSON.stringify(r.pts)); console.log((r.rounds || []).join('\n')); break; }
  }
  console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no errors');
  await b.close();
})();
