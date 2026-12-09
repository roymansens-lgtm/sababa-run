// UI flow check (dev build), real clock: title, shop (every tab, buy, equip, save), run, swipes, pause, sound
// toggles, hidden tab, rotation, crash, game over, play again, quick restart, menu, reload, corrupt and blocked
// saves, and the title / game-over buttons on 320x568, 844x390 (phone sideways) and 1920x1080.
// usage: npm run dev, then  node tools/flows.cjs 5173   (prints PASS / FAIL per check; screenshots next to this file)
const { chromium } = require('playwright');
const port = process.argv[2] || 5173, URL = `http://localhost:${port}/?q=low`;
const res = []; const ok = (name, pass, info = '') => { res.push({ name, pass: !!pass, info }); };
async function open(b, init, vp = { width: 390, height: 844 }){
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e)));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/WebSocket|\[vite\]/.test(t)) p.errs.push(t); });
  await p.route('**/loop.js*', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/\n(\s*)die\(\);/, '\n$1if(!window.__god) die();') }); });
  await p.addInitScript(() => { window.__god = true; });
  if (init) await p.addInitScript(init);
  await p.goto(URL); await p.waitForFunction(() => window.__loading === false, null, { timeout: 180000, polling: 250 });
  return p;
}
const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return !!e && !e.classList.contains('hide') && getComputedStyle(e).display !== 'none'; }, id);
const st = p => p.evaluate(() => window.__game.G.state);
const crash = p => p.evaluate(() => { window.__god = false; setTimeout(() => window.__god = true, 2500); const g = window.__game, G = g.G; Object.assign(g.power, { shield: false, boostT: 0, graceT: 0 }); const o = g.factories.makeKioskObstacle(); o.mesh.position.set(g.LANES[G.lane], 0, -3); g.scene.add(o.mesh); g.obstacles.push(o); });
const waitState = (p, s, ms = 20000) => p.waitForFunction(s => window.__game.G.state === s, s, { timeout: ms, polling: 100 }).then(() => true, () => false);
(async () => { try {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let p = await open(b);
  ok('title visible', await vis(p, 'title'));
  // shop: every tab, buy one item per tab with seeded money, equip
  await p.evaluate(() => { const G = window.__game.G; G.bank = 100000; G.gems = 1000; });
  await p.click('#shopBtn'); ok('shop opens', await vis(p, 'shop') && await st(p) === 'shop');
  for (const tab of ['bubTop', 'bubBottom', 'bubShoes', 'bubHair', 'bubPowers']) {
    await p.click('#' + tab); await p.waitForTimeout(300);
    const n = await p.$$eval('#shopItems button.buy', bs => bs.length);
    const btns = await p.$$('#shopItems button.buy'); if (btns.length > 1) { await btns[1].click(); await p.waitForTimeout(200); }
    ok('shop tab ' + tab, n > 0, n + ' items');
  }
  const saved = await p.evaluate(() => ({ owned: JSON.parse(localStorage.getItem('yalla-owned') || '[]').length, equip: localStorage.getItem('yalla-equip'), bank: localStorage.getItem('yalla-bank') }));
  ok('purchases saved', saved.owned >= 9 && +saved.bank < 100000, JSON.stringify(saved));
  await p.click('#shopBack'); ok('shop closes', await vis(p, 'title') && await st(p) === 'title');
  // run, swipe, pause/resume, mute
  await p.click('#startBtn'); ok('play starts run', await waitState(p, 'run'));
  await p.waitForTimeout(800);
  const box = await p.$eval('canvas', c => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const lane0 = await p.evaluate(() => window.__game.G.lane);
  await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x - 80, box.y, { steps: 4 }); await p.mouse.up();
  ok('swipe left changes lane', (await p.evaluate(() => window.__game.G.lane)) === lane0 - 1);
  await p.mouse.move(box.x, box.y + 50); await p.mouse.down(); await p.mouse.move(box.x, box.y - 50, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100);
  ok('swipe up jumps', (await p.evaluate(() => window.__game.G.py)) > 0.05);
  await p.click('#pauseBtn'); ok('pause', await st(p) === 'pause' && await vis(p, 'paused'));
  const d0 = await p.evaluate(() => window.__game.G.dist); await p.waitForTimeout(1000);
  ok('paused world stands still', (await p.evaluate(() => window.__game.G.dist)) === d0);
  await p.click('#soundBtn'); const off = await p.evaluate(() => localStorage.getItem('sababa-sound'));
  await p.click('#soundBtn'); const on = await p.evaluate(() => localStorage.getItem('sababa-sound'));
  ok('sound toggle saves', off === '0' && on === '1', off + '/' + on);
  await p.click('#resumeBtn'); ok('resume', await st(p) === 'run' && !(await vis(p, 'paused')));
  await p.click('#muteBtn'); ok('HUD mute does not pause/jump', await st(p) === 'run'); await p.click('#muteBtn');
  // tab hidden pauses
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok('hidden tab pauses', await st(p) === 'pause');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
  await p.click('#resumeBtn');
  // rotate during the run
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(800); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500);
  ok('rotate during run', await st(p) === 'run');
  // crash -> game over -> play again
  await crash(p); ok('crash ends run', await waitState(p, 'dead', 8000));
  await p.waitForTimeout(1500);
  ok('game over screen', await vis(p, 'over'), await p.$eval('#oScore', e => e.textContent));
  const fit = await p.$eval('#oScore', e => e.scrollWidth <= innerWidth); ok('score fits', fit);
  await p.click('#againBtn'); ok('play again', await waitState(p, 'run') && !(await vis(p, 'over')));
  // quick restart: Enter right after the crash, before the game-over screen shows
  await p.waitForTimeout(500); await crash(p); await waitState(p, 'dead', 8000); await p.waitForTimeout(150);
  await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
  ok('quick restart: no game-over over a live run', !((await st(p)) === 'run' && await vis(p, 'over')), 'state ' + await st(p) + ', over shown ' + await vis(p, 'over') + ', hud ' + await p.evaluate(() => document.getElementById('hud').classList.contains('on')));
  // pause during a run -> menu
  if (await st(p) !== 'run') { await p.keyboard.press('Enter'); await waitState(p, 'run'); }
  await p.keyboard.press('Escape'); await p.click('#menuBtn2'); ok('pause -> menu', await st(p) === 'title' && await vis(p, 'title') && !(await vis(p, 'paused')));
  const left = await p.evaluate(() => { const g = window.__game; return { obst: g.obstacles.length, coins: g.coins.length, picks: g.pickups.length }; });
  ok('menu clears run objects', left.obst + left.coins + left.picks === 0, JSON.stringify(left));
  // game over -> menu -> play
  await p.click('#startBtn'); await waitState(p, 'run'); await p.waitForTimeout(300); await crash(p); await waitState(p, 'dead'); await p.waitForTimeout(1500);
  await p.click('#menuBtn'); ok('game over -> menu', await st(p) === 'title' && await vis(p, 'title'));
  ok('no errors (main session)', p.errs.length === 0, p.errs.slice(0, 5).join(' | '));
  // reload: saved state comes back
  const before = await p.evaluate(() => ({ owned: localStorage.getItem('yalla-owned'), best: localStorage.getItem('duskline-tlv-best') }));
  await p.reload(); await p.waitForFunction(() => window.__loading === false, null, { timeout: 180000, polling: 250 });
  const after = await p.evaluate(() => ({ owned: localStorage.getItem('yalla-owned'), best: localStorage.getItem('duskline-tlv-best'), G: { best: window.__game.G.best } }));
  ok('state survives reload', before.owned === after.owned && +before.best === after.G.best, JSON.stringify(after.G));
  await p.context().close();
  // broken saves
  p = await open(b, () => { localStorage.setItem('yalla-owned', '{bad'); localStorage.setItem('yalla-equip', '5'); localStorage.setItem('yalla-bank', 'abc'); localStorage.setItem('yalla-gems', 'NaN'); });
  ok('corrupt save loads', p.errs.length === 0 && await vis(p, 'title'), p.errs.slice(0, 3).join(' | '));
  await p.click('#startBtn'); ok('corrupt save: run starts', await waitState(p, 'run'));
  await p.click('#pauseBtn'); await p.click('#menuBtn2'); await p.click('#shopBtn'); ok('corrupt save: shop opens', await vis(p, 'shop'), JSON.stringify(await p.evaluate(() => ({ bank: window.__game.G.bank, gems: window.__game.G.gems }))));
  await p.context().close();
  // storage blocked (private mode / cookies off)
  p = await open(b, () => { Object.defineProperty(window, 'localStorage', { get(){ throw new Error('blocked'); } }); });
  ok('blocked storage loads', p.errs.length === 0 && await vis(p, 'title'), p.errs.slice(0, 3).join(' | '));
  await p.click('#startBtn'); ok('blocked storage: run starts', await waitState(p, 'run'));
  await crash(p); await waitState(p, 'dead'); await p.waitForTimeout(1500); ok('blocked storage: game over', await vis(p, 'over') && p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
  await p.context().close();
  // small and landscape screens: title and game over fit
  for (const vp of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1920, height: 1080 }]) {
    p = await open(b, null, vp);
    const fits = await p.evaluate(() => [...document.querySelectorAll('#title button')].every(bt => { const r = bt.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > 0; }));
    await p.screenshot({ path: `${require('os').tmpdir()}/flow-title-${vp.width}x${vp.height}.png` });
    await p.click('#startBtn'); await waitState(p, 'run'); await p.waitForTimeout(500); await crash(p); await waitState(p, 'dead'); await p.waitForTimeout(1500);
    const goFits = await p.evaluate(() => [...document.querySelectorAll('#over button')].every(bt => { const r = bt.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > 0; }));
    await p.screenshot({ path: `${require('os').tmpdir()}/flow-over-${vp.width}x${vp.height}.png` });
    ok(`title + game over buttons on screen ${vp.width}x${vp.height}`, fits && goFits, `title ${fits}, over ${goFits}`);
    await p.context().close();
  }
  await b.close();
  } catch (e) { res.push({ name: 'SCRIPT STOPPED', pass: false, info: String(e).split('\n')[0] }); }
  for (const r of res) console.log(r.pass ? 'PASS' : 'FAIL', r.name, r.info);
  process.exit(0);
})();
