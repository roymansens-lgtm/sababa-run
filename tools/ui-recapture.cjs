/* Re-captures the pause and game-over screens for the case study, fully settled.
   usage: node tools/ui-recapture.cjs <url> <outDir>
   For each viewport: start a run, pause it, wait for every transition to end plus 1.5 s, shoot; resume, let the
   runner crash with no input, wait the same way, shoot. Desktop 1440x900 and mobile 390x844, both at DPR 2. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [url = 'http://localhost:5190/', out = 'ui-recapture'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

/* settled = the overlay is visible at full opacity, the death flash is gone, and no CSS animation or
   transition is still running anywhere in the document (endless idle loops, like the start button's pulse,
   never end and are ignored) */
async function settle(page, id){
  await page.waitForFunction(id => {
    const el = document.getElementById(id);
    if (!el || el.classList.contains('hide')) return false;
    if (getComputedStyle(el).opacity !== '1') return false;
    const f = document.getElementById('flash');
    if (f && parseFloat(getComputedStyle(f).opacity) > 0) return false;
    return document.getAnimations().every(a => a.playState !== 'running' && a.playState !== 'pending' || a.effect.getTiming().iterations === Infinity);
  }, id, { timeout: 180000, polling: 100 });
  const t = Date.now();
  await page.waitForTimeout(1500);
  // still settled after the extra 1.5 s (nothing restarted)
  const ok = await page.evaluate(id => getComputedStyle(document.getElementById(id)).opacity === '1' &&
    document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity), id);
  if (!ok) throw new Error(`${id} not settled after the wait`);
  return Date.now() - t;
}

async function shoot(browser, name, ctxOpts, mobile){
  const ctx = await browser.newContext({ ...ctxOpts, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__loading === false, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const tap = async sel => mobile ? page.tap(sel) : page.click(sel);
  await tap('#startBtn');
  await page.waitForFunction(() => document.getElementById('hud').classList.contains('on'), null, { timeout: 60000 });
  await page.waitForTimeout(3000);                                   // a few seconds into the run

  // 1 · pause
  await tap('#pauseBtn');
  await settle(page, 'paused');
  await page.screenshot({ path: path.join(out, `ui-pause-${name}.png`) });
  log('saved', `ui-pause-${name}.png`);

  // 2 · game over: resume and give no input, so the runner crashes into the next obstacle in its lane
  await tap('#resumeBtn');
  await page.waitForFunction(() => !document.getElementById('over').classList.contains('hide'), null, { timeout: 240000, polling: 200 });
  await settle(page, 'over');
  await page.screenshot({ path: path.join(out, `ui-gameover-${name}.png`) });
  log('saved', `ui-gameover-${name}.png`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  await shoot(browser, 'desktop', { viewport: { width: 1440, height: 900 } }, false);
  await shoot(browser, 'mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, true);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
