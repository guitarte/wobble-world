const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 300)));
  await p.goto('http://localhost:4173/', { timeout: 90000 });
  await p.evaluate(() => { localStorage.setItem('ww-stars-jelly', 3); localStorage.setItem('ww-stars-walls', 2); localStorage.setItem('ww-stars-comet', 1); localStorage.setItem('ww-stars-chop', 3); localStorage.setItem('ww-stars-pow', 3); });
  await p.goto('http://localhost:4173/?sim=2', { timeout: 90000 });
  await p.waitForTimeout(4000);
  await p.screenshot({ path: 'shots/jar-menu.png' });
  await p.evaluate(() => { const a = window.__ww; a.enterCreator ? a.enterCreator(0) : null; });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const a = window.__ww; if (a.make) { a.make.step = 7; a.make.page = 0; a.make.c.extra = 'wings'; a.wearDraft(); a.showCreator(); } });
  await p.waitForTimeout(2500); await p.screenshot({ path: 'shots/jar-creator1.png' });
  await p.evaluate(() => { const a = window.__ww; if (a.make) { a.make.page = 1; a.make.c.extra = 'crown'; a.wearDraft(); a.showCreator(); } });
  await p.waitForTimeout(2500); await p.screenshot({ path: 'shots/jar-creator2.png' });
  console.log(await p.evaluate(() => !!window.__ww.make));
  await b.close();
})();
