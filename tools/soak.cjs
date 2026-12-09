// Soak test (dev build): one long unkillable run through every district, then crash-and-restart runs; reports
// per-frame CPU time (p50/p95/p99/max, frames over 50/100 ms), JS heap, GPU geometries/textures/programs and
// scene object counts along the way, plus console errors. A steady geometry count means nothing leaks.
// usage: npm run dev, then  node tools/soak.cjs 5173 low 3600 1   (port, quality low|high, metres, restarts)
const { chromium } = require('playwright');
(async () => {
  const [port, q, metres = '6000', restarts = '0'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const vp = q === 'low' ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const p = await (await b.newContext({ viewport: vp, deviceScaleFactor: 1 })).newPage();
  const errs = [], warns = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { const t = m.text(); if (/WebSocket|\[vite\]/.test(t)) return; if (m.type() === 'error') errs.push(t); else if (m.type() === 'warning') warns.push(t); });
  await p.route('**/loop.js*', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/\n(\s*)die\(\);/, '\n$1if(!window.__god) die();') }); });
  await p.addInitScript(() => {
    const real = performance.now.bind(performance); window.__real = real;
    let t = 1000; const q = []; performance.now = () => t;
    window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
    window.__q = q;
    window.__frames = [];
    window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { t += ms; const c = q.splice(0); const a = real(); c.forEach(f => f(t)); window.__frames.push(real() - a); } };
  });
  const t0 = Date.now();
  await p.goto(`http://localhost:${port}/?q=${q}`);
  await p.waitForFunction(() => window.__q && window.__q.length > 0, null, { timeout: 60000 });
  await p.waitForFunction(() => window.__loading === false, null, { timeout: 180000, polling: 250 });
  const loadMs = Date.now() - t0;
  const sample = () => p.evaluate(() => {
    const g = window.__game, i = g.renderer.info;
    let n = 0; g.scene.traverse(() => n++);
    return { dist: Math.round(g.G.dist), state: g.G.state, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs.length, calls: i.render.calls, objs: n, obst: g.obstacles.length, coins: g.coins.length, picks: g.pickups.length };
  });
  const out = { q, loadMs, warmupMs: await p.evaluate(() => window.__warmupMs), samples: [], runs: [] };
  const runOnce = async (god, m) => {
    await p.evaluate(g => { window.__god = g; window.__frames = []; }, god);
    await p.evaluate(() => window.__step(3)); await p.keyboard.press('Enter'); await p.evaluate(() => window.__step(3));
    let last = -1, stuck = 0;
    while (true) {
      await p.evaluate(() => { window.__step(120); });
      const s = await sample(); console.error(JSON.stringify(s));
      if (god && (s.dist >= +m)) { out.samples.push(s); break; }
      if (s.dist % 500 < 80 || s.state !== 'run') out.samples.push(s);
      if (!god && s.state !== 'run') break;
      if (s.dist === last && ++stuck > 3) { out.samples.push({ stuck: true, ...s }); break; } last = s.dist;
    }
    const f = await p.evaluate(() => { const a = window.__frames.slice().sort((x, y) => x - y); const k = p => a[Math.min(a.length - 1, Math.floor(a.length * p))]; return { n: a.length, p50: +k(0.5).toFixed(1), p95: +k(0.95).toFixed(1), p99: +k(0.99).toFixed(1), max: +a[a.length - 1].toFixed(1), over50: a.filter(x => x > 50).length, over100: a.filter(x => x > 100).length, worst: window.__frames.map((x, i) => [i, +x.toFixed(0)]).sort((x, y) => y[1] - x[1]).slice(0, 6) }; });
    out.runs.push({ god, f, end: await sample() }); console.error('RUN', JSON.stringify(f));
  };
  await runOnce(true, metres);
  // die and restart a few times (natural deaths), checking that memory/objects come back down
  for (let r = 0; r < +restarts; r++) {
    await p.evaluate(() => { window.__god = false; }); 
    for (let i = 0; i < 200 && (await p.evaluate(() => window.__game.G.state)) === 'run'; i++) await p.evaluate(() => window.__step(30));
    await p.waitForTimeout(1500); await p.evaluate(() => window.__step(60));
    // back to the title: Enter on the game-over screen restarts (or press the button)
    await runOnce(true, 800);
  }
  await p.evaluate(() => window.gc && window.gc());
  out.final = await sample();
  out.errors = errs; out.warnings = [...new Set(warns)].slice(0, 15);
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
