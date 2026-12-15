// Play every game to the scoreboard with pretend players (1, 2 and 4 of them, plus mirror mode),
// fast-forwarded, and fail on any error. The check to run before every push.
//   node tools/smoke.cjs [base url]      (default: the preview server on 4173)
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
const GAMES = ['toss', 'climb', 'splat', 'beat', 'jelly', 'walls', 'comet', 'chop', 'pow', 'balloon', 'wing', 'laser', 'trot', 'bowl', 'lesson', 'battle', 'freeze', 'dot', 'topple'];
const AR = ['toss', 'splat', 'beat', 'balloon', 'chop', 'jelly', 'pow', 'topple', 'freeze'];
const runs = [];
for (const g of GAMES) for (const n of [1, 2, 4]) runs.push(`sim=${n}&game=${g}`);
for (const g of AR) runs.push(`sim=2&game=${g}&ar=1`);
runs.push('sim=2&game=battle&genre=kpop', 'sim=3&game=lesson&genre=hiphop&lesson=2');
if (process.env.EXTRA) runs.push(...process.env.EXTRA.split(' '));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const t0 = Date.now();
  const one = async (q) => {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message.slice(0, 300) + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
    await p.goto(base + '?' + q + '&fast'); await p.waitForTimeout(1500);
    let out = null;
    for (let chunk = 0; chunk < 260 && !errs.length; chunk++) {
      out = await p.evaluate(() => {
        const a = window.__ww; a.renderer.setAnimationLoop(null); a.noRender = true; window.__now = window.__now || performance.now();
        for (let i = 0; i < 60; i++) { window.__now += 33.3; a.frame(window.__now); if (a.phase === 'results') window.__saw = true; if (a.phase === 'results' && a.phaseT > 3) break; }
        return { saw: !!window.__saw, phase: a.phase, phaseT: a.phaseT, t: Math.round(a.t), scores: a.scores.slice(), stage: a.stageNo ?? null };
      }).catch(e => ({ err: e.message }));
      if (out.err) { errs.push(out.err); break; }
      if (out.saw) break;
    }
    // one real drawn frame on the scoreboard, to catch shader and drawing errors
    await p.evaluate(() => { const a = window.__ww; a.noRender = false; window.__now += 33; a.frame(window.__now); }).catch(e => errs.push(e.message));
    const ok = !errs.length && out && out.saw;
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', q.padEnd(42), out && out.scores ? `${out.phase} t=${out.t}s scores=${out.scores.join(',')}` : '', errs.slice(0, 3).join(' || '));
    await p.close();
  };
  const queue = runs.slice(); const workers = Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (queue.length) await one(queue.shift()); });
  await Promise.all(workers);
  console.log(`${runs.length - bad}/${runs.length} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
