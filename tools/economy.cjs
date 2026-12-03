// Economy check: plays many full runs with a bot that plays like an average player, and reports what a run earns
// (distance, shekels, diamonds). Used to set shop prices.
//
// The bot: sees what's in its lane, reacts after a human-ish delay (REACT s), and misses an obstacle entirely with
// probability MISS (it "doesn't see it"), so runs end the way a casual player's do. It steers into coin lines when
// that's safe. No shop upgrades. Rendering is off (window.__loading short-circuits the draw), the clock is faked.
//
// usage: npm run dev, then  node tools/economy.cjs [runs=200] [miss=0.06] [react=0.35]     (dev build: uses window.__game)
const { chromium } = require('playwright');
const [RUNS = 200, MISS = 0.06, REACT = 0.35] = process.argv.slice(2).map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => console.log('page error', String(e)));
  p.on('console', m => { if (m.text().startsWith('[run]')) console.error(m.text()); });
  await p.addInitScript(() => {
    localStorage.clear(); localStorage.setItem('sababa-sound', '0');
    let t = 1000; const q = []; performance.now = () => t; window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
    window.__step = n => { for (let i = 0; i < n; i++){ t += 1000 / 60; q.splice(0).forEach(f => f(t)); } };
  });
  await p.goto(process.env.URL || 'http://localhost:5173/');
  await p.waitForFunction(() => window.__loading === false && window.__game, null, { timeout: 120000, polling: 250 });
  const out = await p.evaluate(async ([RUNS, MISS, REACT]) => {
    const g = window.__game, G = g.G, key = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    let seed = 4242; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__loading = true;                                              // skip rendering: the game logic runs as normal
    const runs = [];
    for (let r = 0; r < RUNS; r++){
      window.__loading = false; key('Enter'); window.__loading = true; window.__step(2);   // PLAY is ignored while loading
      const seen = new Map();                                             // obstacle -> { miss, noticedAt }
      let frames = 0, lastMove = -99;
      const t0 = Date.now();
      while (G.state === 'run' && G.dist < 5000){
        const sp = G.speed * (g.power.boostT > 0 ? 1.6 : 1), lane = G.lane;
        // what's ahead in each lane (within 2.2 s), and react to it after the delay unless missed
        const ahead = [[], [], []];
        for (const o of g.obstacles){ const z = o.mesh.position.z; if (z < 1 && z > -sp * 2.2) ahead[o.lane].push(o); }
        for (const L of ahead) for (const o of L){ if (!seen.has(o)) seen.set(o, { miss: rand() < MISS, at: frames }); }
        const live = o => { const s = seen.get(o); return !s.miss && (frames - s.at) / 60 >= REACT; };
        const threat = ahead[lane].filter(live).sort((a, b) => b.mesh.position.z - a.mesh.position.z)[0];
        const blocked = L => ahead[L].some(o => o.kind === 'block' && o.mesh.position.z > -sp * 1.2);
        if (threat){
          const dist = -threat.mesh.position.z - threat.len / 2;
          if (threat.kind === 'block'){
            if (frames - lastMove > 8){ const opts = [lane - 1, lane + 1].filter(L => L >= 0 && L <= 2 && !blocked(L)); if (opts.length){ key(opts[0] < lane ? 'ArrowLeft' : 'ArrowRight'); lastMove = frames; } }
          } else if (threat.kind === 'low' && dist < sp * 0.28 && G.py <= 0.001) key('ArrowUp');
          else if (threat.kind === 'high' && dist < sp * 0.32 && G.slideT <= 0) key('ArrowDown');
        } else if (frames - lastMove > 20){
          // no danger: drift toward the nearest coin line if the lane next to us is clear
          let best = null; for (const c of g.coins){ const z = c.position.z; if (z < -2 && z > -30){ const L = Math.round(c.position.x / 2.2) + 1; if (!best || z > best.z) best = { L, z }; } }
          if (best && best.L !== lane && !blocked(best.L > lane ? lane + 1 : lane - 1)){ key(best.L < lane ? 'ArrowLeft' : 'ArrowRight'); lastMove = frames; }
        }
        window.__step(1); frames++;
      }
      runs.push({ dist: Math.floor(G.dist), coins: G.coinCount, gems: G.gemsRun });
      console.log(`[run] ${r + 1}: ${Math.floor(G.dist)} m, ${G.coinCount} coins, ${G.gemsRun} gems (${frames} frames, ${Date.now() - t0} ms)`);
      window.__step(5);
    }
    return runs;
  }, [RUNS, MISS, REACT]);
  const avg = k => out.reduce((a, r) => a + r[k], 0) / out.length;
  const med = k => { const s = out.map(r => r[k]).sort((a, b) => a - b); return s[s.length >> 1]; };
  const pct = (k, q) => { const s = out.map(r => r[k]).sort((a, b) => a - b); return s[Math.floor(q * (s.length - 1))]; };
  console.log(JSON.stringify({ runs: out.length, miss: MISS, react: REACT,
    distance: { avg: Math.round(avg('dist')), median: med('dist'), p25: pct('dist', .25), p75: pct('dist', .75), p90: pct('dist', .9) },
    coins: { avg: +avg('coins').toFixed(1), median: med('coins'), p75: pct('coins', .75), p90: pct('coins', .9) },
    gems: { avg: +avg('gems').toFixed(2), runsWithAGem: +(out.filter(r => r.gems > 0).length / out.length).toFixed(2), p90: pct('gems', .9) } }, null, 1));
  await b.close();
})();
