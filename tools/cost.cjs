// Draw calls, triangles and textures per game, a proxy for how hard each scene is on a phone.
//   node tools/cost.cjs [game ids...]   (needs the preview server on 4173)
const { chromium } = require('playwright');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['menu', 'balloon', 'bowl', 'chop', 'comet', 'lesson', 'battle', 'dot', 'freeze', 'jelly', 'laser', 'pow', 'topple', 'trot', 'walls', 'wing'];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const g of ids) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    p.on('pageerror', e => console.log('[pageerror]', g, e.message.slice(0, 200)));
    await p.goto('http://localhost:4173/?sim=2&fast' + (g === 'menu' ? '' : '&game=' + g));
    await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const a = window.__ww; a.renderer.setAnimationLoop(null); a.noRender = true; let now = performance.now();
      for (let i = 0; i < 300; i++) { now += 33.3; a.frame(now); }
      a.noRender = false; a.renderer.info.autoReset = false; a.renderer.info.reset();
      a.renderer.render(a.scene, a.camera); const i = a.renderer.info;
      let meshes = 0, vis = 0; a.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { meshes++; if (o.visible) vis++; } });
      const t0 = performance.now(); for (let k = 0; k < 30; k++) { now += 33.3; a.noRender = true; a.frame(now); } const logic = (performance.now() - t0) / 30;
      return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs.length, meshes, vis, logicMs: +logic.toFixed(2) };
    });
    console.log(g.padEnd(8), JSON.stringify(r));
    await p.close();
  }
  await b.close();
})();
