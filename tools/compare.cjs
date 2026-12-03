// Deterministic side-by-side capture of builds of the game (regression check).
//
// Every version gets the same fixed Math.random, a fake clock (frames are stepped by hand)
// and the same scripted key presses, so the same run happens in each and screenshots line up.
// Two test-only hooks are injected identically into every version: window.__ONLY_D pins a
// district, window.__god makes the runner unkillable.
//
// usage:   node tools/compare.cjs <outDir> <url> [<url> ...]
//          ONLY=tay,roth  run only some scenarios (title, shop, run, tay, roth, jaffa, powers, music)     VIEW=desktop  1280x720 instead of a 390x844 phone
// The original single-file version is served from reference/original at http://orig.test/.
// Example: npm run dev, then
//          node tools/compare.cjs out http://orig.test/ http://localhost:5173/ && python3 tools/diff.py out
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [outDir, ...urls] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, '..');
const THREE_LOCAL = path.join(ROOT, 'node_modules/three/build/three.module.js');
const ORIGINAL = path.join(ROOT, 'reference/original');
const VIEW = process.env.VIEW === 'desktop' ? { width: 1280, height: 720 } : { width: 390, height: 844 };

const INIT = () => {
  Math.random = () => 0.5;                                  // textures / shake / power choice become order-independent
  let t = 1000; const q = [];
  performance.now = () => t;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__q = q;
  window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { t += ms; const c = q.splice(0); c.forEach(f => f(t)); } };
};

async function capture(url, tag, scenario) {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // one router: three.js from node_modules, the original from disk (http://orig.test/), everything else fetched;
  // then the same test-only hooks are injected into both versions' scripts
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    let body, headers = {}, status = 200, ct;
    if (u.host === 'cdn.jsdelivr.net') { body = fs.readFileSync(THREE_LOCAL, 'utf8'); ct = 'application/javascript'; }
    else if (u.host === 'orig.test') {
      const f = path.join(ORIGINAL, u.pathname === '/' ? 'index.html' : u.pathname);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream';
      if (ct !== 'text/html') return r.fulfill({ path: f, contentType: ct });
      body = fs.readFileSync(f, 'utf8');
    } else {
      if (!/\.(js|html)(\?.*)?$|\/$/.test(u.pathname + u.search) || u.host.includes('fonts.g')) return r.continue();
      const res = await r.fetch(); body = await res.text(); headers = res.headers(); status = res.status();
    }
    body = body.replace('const ONLY_D = null;', 'const ONLY_D = window.__ONLY_D ?? null;')
               .replace(/\n(\s*)die\(\);/, '\n$1if(!window.__god) die();');
    r.fulfill({ status, headers, contentType: ct, body });
  });
  await page.addInitScript(INIT);
  await page.addInitScript(s => { if (s.d !== undefined) window.__ONLY_D = s.d; if (s.god) window.__god = true; }, scenario);
  await page.goto(url);
  await page.waitForFunction(() => window.__q && window.__q.length > 0, null, { timeout: 30000 });
  await page.waitForFunction(() => !window.__loading, null, { timeout: 90000, polling: 250 });   // load-time warm-up (PLAY is off until it is done); rAF is faked, so poll on a timer
  // CSS animations/transitions run on the real clock, not the fake one; freeze them so captures line up
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const shots = [];
  const snap = async name => { const f = path.join(outDir, `${scenario.name}-${name}-${tag}.png`); await page.screenshot({ path: f }); shots.push(f); };
  const step = n => page.evaluate(n => window.__step(n), n);

  if (scenario.name === 'powers') {
    // picks up each power-up in a real run and checks it does its own job and nothing else (needs the dev
    // build's window.__game test hook; versions without it, like the original, are skipped)
    if (!(await page.evaluate(() => !!window.__game))) { shots.push('skipped: no test hook'); await browser.close(); return { shots, errors }; }
    const results = [];
    for (const type of ['shield', 'magnet', 'boost', 'none']) {
      await step(2); await page.keyboard.press('Enter'); await step(30);
      results.push(await page.evaluate(type => {
        const g = window.__game, G = g.G, lane = G.lane, X = g.LANES[lane], other = g.LANES[lane < 2 ? lane + 1 : lane - 1];
        const clear = () => { for (const a of [g.obstacles, g.pickups]) { a.forEach(o => g.scene.remove(o.mesh)); a.length = 0; } g.coins.forEach(c => g.scene.remove(c)); g.coins.length = 0; G.meter = 0; G.spawnAcc = -1e9; };
        clear(); Object.assign(g.power, { shield: false, magnetT: 0, boostT: 0, graceT: 0 });
        // 1. pick it up: a power-up straight ahead in the runner's lane
        if (type !== 'none') { const q = g.makePowerup(type); q.mesh.position.set(X, 0, -4); g.scene.add(q.mesh); g.pickups.push(q); for (let i = 0; i < 120 && g.pickups.includes(q); i++) window.__step(1); }
        const got = { shield: g.power.shield, magnet: g.power.magnetT > 0, boost: g.power.boostT > 0 };
        // 2. a coin one lane over: only the magnet may pull it in
        const c = g.makeCoin(); c.position.set(other, 1.05, -9); g.scene.add(c); g.coins.push(c);
        const n0 = G.coinCount, d0 = G.dist; window.__step(30);
        const pulled = G.coinCount > n0 || Math.abs(c.position.x - other) > 0.05;
        // 3. speed: the chilli runs 1.6x as fast
        const speed = (G.dist - d0) / (0.5 * G.speed);
        // 4. a block obstacle in the runner's lane: the shield absorbs it once, the chilli smashes it, otherwise you crash
        const o = g.factories.makeKioskObstacle(); o.mesh.position.set(X, 0, -8); g.scene.add(o.mesh); g.obstacles.push(o);
        for (let i = 0; i < 90 && G.state === 'run' && g.obstacles.includes(o); i++) window.__step(1);
        return { type, got, pulled, speed: +speed.toFixed(2), survived: G.state === 'run', obstacleGone: !g.obstacles.includes(o), shieldLeft: g.power.shield };
      }, type));
      await page.waitForTimeout(1200); await step(5);
    }
    const expect = { shield: { got: 'shield', pulled: false, speed: 1, survived: true, shieldLeft: false },
                     magnet: { got: 'magnet', pulled: true, speed: 1, survived: false },
                     boost:  { got: 'boost', pulled: false, speed: 1.6, survived: true },
                     none:   { got: null, pulled: false, speed: 1, survived: false } };
    for (const r of results) {
      const e = expect[r.type], gotOnly = Object.keys(r.got).filter(k => r.got[k]), fails = [];
      if (JSON.stringify(gotOnly) !== JSON.stringify(e.got ? [e.got] : [])) fails.push(`active powers ${gotOnly.join('+') || 'none'}`);
      if (r.pulled !== e.pulled) fails.push(r.pulled ? 'pulled a coin from the next lane' : 'did not pull the coin in');
      if (Math.abs(r.speed - e.speed) > 0.08) fails.push(`speed x${r.speed}, expected x${e.speed}`);
      if (r.survived !== e.survived) fails.push(r.survived ? 'survived a block it should crash into' : 'crashed');
      if (e.shieldLeft === false && r.shieldLeft) fails.push('shield not used up');
      r.result = fails.length ? 'FAIL: ' + fails.join('; ') : 'PASS';
      shots.push(JSON.stringify(r));
    }
    fs.writeFileSync(path.join(outDir, `powers-${tag}.json`), JSON.stringify(results, null, 1));
  } else if (scenario.name === 'music') {
    // the soundtrack follows the district: the main theme everywhere, the Jaffa variation in Jaffa, cross-faded both ways
    // (dev build only: it reads the sound state through window.__game)
    if (!(await page.evaluate(() => !!(window.__game && window.__game.sound)))) { shots.push('skipped: no test hook'); await browser.close(); return { shots, errors }; }
    await step(2); await page.keyboard.press('Enter');                                 // the first key press starts the sound
    await page.waitForFunction(() => window.__game.sound.jaffaReady, null, { timeout: 120000, polling: 250 });
    const results = [];
    for (const [name, d, jaffa] of [['tayelet', 0, false], ['rothschild', 1, false], ['jaffa', 2, true], ['tayelet again', 3, false]]) {
      await page.evaluate(d => { window.__game.G.dist = d * 700 + 60; window.__step(6); }, d);
      await page.waitForTimeout(4500);                                                  // the cross-fade runs on the audio clock (real time)
      await page.evaluate(() => window.__step(2));
      const r = await page.evaluate(() => { const s = window.__game.sound; return { district: s.district, main: +s.mainGain.gain.value.toFixed(2), jaffa: +s.jaffaGain.gain.value.toFixed(2), music: +s.music.gain.value.toFixed(3), ctx: s.ctx.state }; });
      const ok = r.ctx === 'running' && r.music > 0 && (jaffa ? r.jaffa > 1.0 && r.main < 0.1 : r.main > 0.9 && r.jaffa < 0.1);
      results.push({ at: name, playing: jaffa ? 'jaffa' : 'main', ...r, result: ok ? 'PASS' : 'FAIL' });
    }
    for (const r of results) shots.push(JSON.stringify(r));
    fs.writeFileSync(path.join(outDir, `music-${tag}.json`), JSON.stringify(results, null, 1));
  } else if (scenario.name === 'title') {
    await step(1); await snap('f001'); await step(120); await snap('f121');
  } else if (scenario.name === 'shop') {
    await step(2); await page.click('#shopBtn'); await step(90); await snap('open');
    await page.click('.tab[data-tab="hair"]'); await step(30); await snap('hair');
  } else {
    await step(2); await page.keyboard.press('Enter');
    const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'];
    const total = scenario.frames;
    for (let f = 1; f <= total; f++) {
      await step(1);
      if (f % 37 === 0) await page.keyboard.press(keys[(f / 37) % keys.length]);
      if (f % scenario.every === 0) await snap('f' + String(f).padStart(4, '0'));
    }
    if (!scenario.god) { await page.waitForTimeout(1300); await step(5); await snap('end'); }
    const txt = await page.evaluate(() => ({ score: document.getElementById('score').textContent, coins: document.getElementById('coins').textContent,
      over: !document.getElementById('over').classList.contains('hide'), oScore: document.getElementById('oScore').textContent }));
    shots.push(JSON.stringify(txt));
  }
  await browser.close();
  return { shots, errors };
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const scenarios = [
    { name: 'title' }, { name: 'shop' },
    { name: 'run', frames: 900, every: 150 },
    { name: 'tay', d: 0, god: true, frames: 600, every: 200 },
    { name: 'roth', d: 1, god: true, frames: 900, every: 300 },
    { name: 'jaffa', d: 2, god: true, frames: 900, every: 300 },
    { name: 'powers' },
    { name: 'music', god: true },
  ];
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const report = {};
  for (const sc of scenarios) {
    if (only && !only.includes(sc.name)) continue;
    report[sc.name] = [];
    for (let i = 0; i < urls.length; i++) report[sc.name].push(await capture(urls[i], 'v' + i, sc));
  }
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  console.log('done');
})();
