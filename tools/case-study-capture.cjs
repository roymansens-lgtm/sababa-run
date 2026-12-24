// Case-study captures through the dev-only photo mode (?photo=1, src/dev/photo.js), headless Chromium.
// usage: npm run dev, then
//   node tools/case-study-capture.cjs 5173                      everything
//   node tools/case-study-capture.cjs 5173 worlds,props         only some sections
// sections: worlds character skins props ui strips cutouts loops palette
// Everything goes to case-study-assets/ in the repo (git-ignored), plus index.html (contact sheet) and report.json.
//
// Stills step a fake clock frame by frame, so every frame is complete however slow the software renderer is.
// Loops record the canvas with captureStream + MediaRecorder in real time; when this machine can't render at
// least 24 fps (a headless browser without a GPU can't), the loop is rendered instead frame by frame at 30 fps
// and encoded to WebM with ffmpeg, and report.json says which way each loop was made.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const [port = '5173', only = ''] = process.argv.slice(2);
const want = s => !only || only.split(',').includes(s);
const OUT = path.join(__dirname, '..', 'case-study-assets');
fs.mkdirSync(OUT, { recursive: true });
const URL = `http://localhost:${port}/?photo=1&q=high`;
const NAMES = ['tayelet', 'rothschild', 'jaffa'];
const report = fs.existsSync(path.join(OUT, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'report.json'))) : { files: {}, notes: [] };
report.notes = report.notes || [];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const save = (name, dataUrl, extra = {}) => {
  fs.writeFileSync(path.join(OUT, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
  report.files[name] = { ...(report.files[name] || {}), ...extra }; log('saved', name);
};

const FAKE_CLOCK = () => {
  const real = performance.now.bind(performance); let t = 1000; const q = [];
  performance.now = () => t; window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__q = q; window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { t += ms; q.splice(0).forEach(f => f(t)); } };
};
let browser;
async function open({ width, height, dpr = 1, mobile = false, fake = true }){
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/WebSocket|\[vite\]/.test(m.text())) p.errors.push(m.text()); });
  if (fake) await p.addInitScript(FAKE_CLOCK);
  await p.goto(URL);
  if (fake) await p.waitForFunction(() => window.__q && window.__q.length > 0, null, { timeout: 60000 });
  await p.waitForFunction(() => window.__loading === false && window.__photo && window.__photo.capture, null, { timeout: 300000, polling: 500 });
  return p;
}
// simulate n frames; only the last two are drawn (the game skips drawing while __loading is set), which keeps
// big viewports fast on a software renderer
const step = (p, n) => p.evaluate(n => { if (n > 2){ window.__loading = true; window.__step(n - 2); window.__loading = false; } window.__step(Math.min(n, 2)); }, n);
async function close(p, section){
  if (p.errors.length) report.notes.push(`${section}: page errors: ${[...new Set(p.errors)].slice(0, 5).join(' | ')}`);
  await p.context().close();
}

/* 1 · worlds: presets 1-4 (and 5, top-down) per district at 2560x1440, plus a 1080x1350 vertical */
async function worlds(){
  const p = await open({ width: 1280, height: 720 });
  for (let d = 0; d < 3; d++){
    await p.evaluate(d => { const P = window.__photo; P.autopilot = true; P.goDistrict(d); }, d);
    await step(p, 110);
    await p.evaluate(() => window.__photo.plain());
    await step(p, 40);
    // freeze at a moment with no coin right at the runner (it would fill the low hero shot)
    for (let i = 0; i < 20 && await p.evaluate(() => window.__game.coins.some(c => c.position.z > -6 && c.position.z < 6)); i++) await step(p, 6);
    await p.evaluate(() => window.__photo.freeze(true));
    for (const n of [1, 2, 3, 4, 5]){
      const url = await p.evaluate(n => { window.__photo.setPreset(n); return window.__photo.capture({ scale: 2 }); }, n);
      save(`world-${NAMES[d]}-${n}.png`, url, { section: 'worlds', district: NAMES[d], preset: n, extra: n === 5 });
    }
    await p.setViewportSize({ width: 540, height: 675 });
    const v = await p.evaluate(() => { window.__photo.setPreset(2); return window.__photo.capture({ scale: 2 }); });
    save(`world-${NAMES[d]}-vertical.png`, v, { section: 'worlds', district: NAMES[d], preset: 2 });
    await p.setViewportSize({ width: 1280, height: 720 });
  }
  await close(p, 'worlds');
}

/* 2 · character turnaround + poses, 3 · shop looks: transparent 2048x2048 */
const RUNNER_FRAME = { center: { x: 0, y: 1.07, z: 0 }, radius: 1.16, az: 0, el: 0.1, fov: 20, pad: 1.05 };   // the runner is 2.14 m with hair
async function character(){
  const p = await open({ width: 1024, height: 1024 });
  await p.evaluate(() => window.__photo.studioBegin());
  for (let a = 0; a < 360; a += 45){
    const url = await p.evaluate(([a, f]) => { const P = window.__photo; P.setSubject(P.character({ angle: a }), f); return P.capture({ scale: 2 }); }, [a, RUNNER_FRAME]);
    save(`character-turn-${a}.png`, url, { section: 'character', angle: a });
  }
  for (const pose of ['run', 'jump', 'slide', 'fall']){
    const url = await p.evaluate(pose => { const P = window.__photo; P.setSubject(P.character({ pose, angle: 32 }), { az: 0, el: 0.16, fov: 20, pad: 1.06 }); return P.capture({ scale: 2 }); }, pose);
    save(`character-pose-${pose}.png`, url, { section: 'character', pose });
  }
  await close(p, 'character');
}
async function skins(){
  const p = await open({ width: 1024, height: 1024 });
  await p.evaluate(() => window.__photo.studioBegin());
  const list = await p.evaluate(() => window.__photo.skinList());
  for (const s of list){
    const url = await p.evaluate(([s, f]) => { const P = window.__photo; P.setSubject(P.character({ style: P.skinStyle(s.cat, s.id), angle: 32 }), f); return P.capture({ scale: 2 }); }, [s, RUNNER_FRAME]);
    save(`character-skin-${s.id}.png`, url, { section: 'skins', slot: s.cat, item: s.name });
  }
  await close(p, 'skins');
}

/* 4 · obstacles and pickups, transparent 1024x1024, 3/4 view */
async function props(){
  const p = await open({ width: 512, height: 512 });
  await p.evaluate(() => window.__photo.studioBegin());
  const names = await p.evaluate(() => window.__photo.PROPS);
  for (const n of names){
    const url = await p.evaluate(n => { const P = window.__photo; P.setSubject(P.prop(n), { az: -0.62, el: 0.4, fov: 22, pad: 1.04 }); return P.capture({ scale: 2 }); }, n);
    save(`prop-${n}.png`, url, { section: 'props' });
  }
  await close(p, 'props');
}

/* 5 · UI with the HUD: start, in-run HUD, shop, game over; desktop 2560x1440 and phone 1170x2532 */
async function ui(){
  for (const [dev, opt] of [['desktop', { width: 1280, height: 720, dpr: 2 }], ['mobile', { width: 390, height: 844, dpr: 3, mobile: true }]]){
    const p = await open(opt);
    const shot = async (screen) => { await p.waitForTimeout(700); await step(p, 2); const f = path.join(OUT, `ui-${screen}-${dev}.png`); await p.screenshot({ path: f }); report.files[`ui-${screen}-${dev}.png`] = { section: 'ui', screen, device: dev }; log('saved', path.basename(f)); };
    await step(p, 30); await shot('start');
    await p.evaluate(() => window.__photo.openShop()); await step(p, 40); await shot('shop');
    await p.click('#shopBack'); await step(p, 30);
    await p.evaluate(() => { const P = window.__photo; P.start(); P.autopilot = true; P.goDistrict(0); }); await step(p, 70);
    await p.evaluate(() => window.__photo.plain()); await step(p, 30);
    await shot('hud');
    await p.evaluate(() => { window.__photo.autopilot = false; window.__photo.die(); }); await step(p, 50);
    await p.waitForTimeout(1300); await step(p, 10); await p.waitForTimeout(2500); await shot('gameover');   // after the screen's fade-in
    await close(p, 'ui-' + dev);
  }
}

/* 6 · six-second gameplay loops */
async function loops(){
  const probe = await open({ width: 1280, height: 720, fake: false });
  for (let d = 0; d < 3; d++){
    const name = `loop-${NAMES[d]}.webm`;
    await probe.evaluate(d => { const P = window.__photo; P.autopilot = true; P.goDistrict(d); }, d);
    await probe.waitForTimeout(2500);
    await probe.evaluate(() => window.__photo.plain());
    const r = await probe.evaluate(() => window.__photo.record(6, 30));
    const fps = r.frames / r.seconds;
    log(`${name}: MediaRecorder ${r.frames} frames in ${r.seconds.toFixed(1)} s = ${fps.toFixed(1)} fps`);
    if (fps >= 24){ save(name, 'data:;base64,' + r.base64, { section: 'loops', fallback: false, method: `captureStream + MediaRecorder (${r.mime}), ${fps.toFixed(0)} fps` }); continue; }
    fs.writeFileSync(path.join(OUT, `.realtime-${name}`), Buffer.from(r.base64, 'base64'));
    report.files[name] = { section: 'loops', fallback: true, realtimeFps: +fps.toFixed(1), method: `frame-by-frame at 30 fps, encoded with ffmpeg (VP9): real-time captureStream + MediaRecorder reached only ${fps.toFixed(1)} fps on this machine (software WebGL)` };
  }
  await close(probe, 'loops-realtime');
  const todo = [0, 1, 2].filter(d => report.files[`loop-${NAMES[d]}.webm`].fallback);
  if (!todo.length) return;
  const p = await open({ width: 1280, height: 720 });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'loop-'));
  for (const d of todo){
    const name = `loop-${NAMES[d]}.webm`;
    await p.evaluate(d => { const P = window.__photo; P.autopilot = true; P.goDistrict(d); }, d);
    await step(p, 120); await p.evaluate(() => window.__photo.plain()); await step(p, 30);
    for (let i = 0; i < 180; i++){
      await step(p, 2);                                   // 2 game frames at 60 Hz per video frame at 30 fps
      const url = await p.evaluate(() => window.__photo.snap('image/jpeg', 0.95));
      fs.writeFileSync(path.join(tmp, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(tmp, 'f%04d.jpg'), '-c:v', 'libvpx-vp9', '-b:v', '8M', '-pix_fmt', 'yuv420p', '-row-mt', '1', path.join(OUT, name)]);
    fs.readdirSync(tmp).forEach(f => fs.unlinkSync(path.join(tmp, f)));
    log('saved', name);
  }
  await close(p, 'loops');
}

/* 7 · panoramic side strips for section dividers: side-on orthographic, street + buildings + sky, no runner,
   obstacles, coins or HUD, 3840x640 */
async function strips(){
  const p = await open({ width: 1920, height: 320 });
  for (let d = 0; d < 3; d++){
    await p.evaluate(d => { const P = window.__photo; P.autopilot = true; P.goDistrict(d); }, d);
    await step(p, 60);
    await p.evaluate(() => window.__photo.freeze(true));
    const url = await p.evaluate(() => { window.__photo.setPreset('strip'); return window.__photo.capture({ scale: 2 }); });
    save(`strip-${NAMES[d]}.png`, url, { section: 'strips', district: NAMES[d] });
  }
  await close(p, 'strips');
}

/* 8 · big action cutouts: transparent 3000x3000, rendered without anti-aliasing so every voxel edge is a hard
   pixel edge (alpha is only ever fully opaque or fully clear) */
const CUTOUTS = [['jump', 'jump', 28, 0.1], ['slide', 'slide', 55, 0.12], ['run', 'run', 10, 0.06], ['celebrate', 'celebrate', 18, 0.1]];
async function cutouts(){
  const p = await open({ width: 1500, height: 1500 });
  await p.evaluate(() => window.__photo.studioBegin());
  for (const [name, pose, angle, el] of CUTOUTS){
    const url = await p.evaluate(([pose, angle, el]) => { const P = window.__photo; P.setSubject(P.character({ pose, angle }), { az: 0, el, fov: 20, pad: 1.03 }); return P.capture({ scale: 2, sharp: true }); }, [pose, angle, el]);
    save(`cutout-${name}.png`, url, { section: 'cutouts', pose: name, note: name === 'celebrate' ? 'photo-only pose, not in the game' : undefined });
  }
  await close(p, 'cutouts');
}

/* palette.json */
async function palette(){
  const p = await open({ width: 640, height: 360 });
  const pal = await p.evaluate(() => window.__photo.palette());
  fs.writeFileSync(path.join(OUT, 'palette.json'), JSON.stringify(pal, null, 2));
  report.files['palette.json'] = { section: 'data' }; log('saved palette.json');
  await close(p, 'palette');
}

/* checks: size, empty frames, transparency; then the contact sheet */
async function checks(){
  const p = await (await browser.newContext()).newPage();
  for (const f of fs.readdirSync(OUT).filter(f => f.endsWith('.png'))){
    const b64 = fs.readFileSync(path.join(OUT, f)).toString('base64');
    const r = await p.evaluate(async ([b64, full]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height).data; let opaque = 0, sum = 0, sum2 = 0, n = d.length / 4, edge = 0;
      for (let i = 0; i < d.length; i += 4){ if (d[i + 3] > 8){ opaque++; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; sum += l; sum2 += l * l; } }
      const W = c.width, H = c.height;                     // anything touching the border of a transparent render is cut off
      for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (d[(y * W + x) * 4 + 3] > 8) edge++;
      for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (d[(y * W + x) * 4 + 3] > 8) edge++;
      const mean = opaque ? sum / opaque : 0;
      let softAlpha;                                          // cutouts: count partly transparent pixels at full size
      if (full){ const C = document.createElement('canvas'); C.width = w; C.height = h; const G = C.getContext('2d'); G.drawImage(img, 0, 0);
        const D = G.getImageData(0, 0, w, h).data; softAlpha = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 0 && D[i] < 255) softAlpha++; }
      return { w, h, softAlpha, coverage: +(opaque / n).toFixed(3), lumaSD: +Math.sqrt(Math.max(0, (opaque ? sum2 / opaque : 0) - mean * mean)).toFixed(1), edge };
    }, [b64, f.startsWith('cutout-')]);
    const e = report.files[f] = { ...(report.files[f] || {}), ...r }, flags = [];
    if (r.coverage < 0.01) flags.push('empty frame');
    else if (r.lumaSD < 4) flags.push('flat / near-empty frame');
    if (r.coverage < 0.999 && r.edge > 4 && /^(character|prop|cutout)-/.test(f)) flags.push('subject touches the frame edge');
    if (/^cutout-/.test(f) && r.softAlpha > 0) flags.push(`${r.softAlpha} partly transparent pixels (expected hard edges)`);
    const expect = /^strip-/.test(f) ? [3840, 640] : /^cutout-/.test(f) ? [3000, 3000] : /^world-.*-vertical/.test(f) ? [1080, 1350] : /^world-/.test(f) ? [2560, 1440] : /^character-/.test(f) ? [2048, 2048] : /^prop-/.test(f) ? [1024, 1024] : /-desktop/.test(f) ? [2560, 1440] : /-mobile/.test(f) ? [1170, 2532] : null;
    if (expect && (r.w !== expect[0] || r.h !== expect[1])) flags.push(`size ${r.w}x${r.h}, expected ${expect.join('x')}`);
    e.flags = flags;
  }
  await p.context().close();
}
function sheet(){
  const files = fs.readdirSync(OUT).filter(f => !f.startsWith('.') && f !== 'index.html' && f !== 'report.json').sort();
  const groups = [['Worlds', f => f.startsWith('world-')], ['Character', f => f.startsWith('character-turn') || f.startsWith('character-pose')], ['Action cutouts', f => f.startsWith('cutout-')], ['Shop looks', f => f.startsWith('character-skin')],
    ['Obstacles & pickups', f => f.startsWith('prop-')], ['UI', f => f.startsWith('ui-')], ['Panoramic strips', f => f.startsWith('strip-')], ['Gameplay loops', f => f.endsWith('.webm')], ['Data', f => f.endsWith('.json')]];
  const card = f => {
    const r = report.files[f] || {}, dims = r.w ? `${r.w}×${r.h}` : '', flags = (r.flags || []).map(x => `<em>${x}</em>`).join(' ');
    const alpha = /^(character|prop|cutout)-/.test(f) ? ' alpha' : /^strip-/.test(f) ? ' wide' : '';
    const media = f.endsWith('.webm') ? `<video src="${f}" autoplay loop muted playsinline></video>` : f.endsWith('.json') ? `<a class="doc" href="${f}">${f}</a>` : `<a href="${f}"><img loading="lazy" src="${f}" alt="${f}"></a>`;
    return `<figure class="${alpha}">${media}<figcaption><code>${f}</code> <span>${dims}</span> ${flags}</figcaption></figure>`;
  };
  let pal = '';
  try {
    const P = JSON.parse(fs.readFileSync(path.join(OUT, 'palette.json')));
    pal = Object.entries(P).map(([d, v]) => `<div class="pal"><h3>${d}</h3><div>${v.materials.map(m => `<i style="background:${m.hex}" title="${m.hex} · ${m.share}% · ${m.usedIn.join(', ')}"><b>${m.hex}</b></i>`).join('')}</div>
      <div>${Object.entries(v.light).map(([k, h]) => `<i style="background:${h}" title="${k} ${h}"><b>${k}</b></i>`).join('')}</div></div>`).join('');
  } catch (e) {}
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sababa Run · case-study captures</title>
<style>
body{margin:0;padding:32px;background:#16141c;color:#eee;font:14px/1.4 system-ui,sans-serif}h1{margin:0 0 4px}h2{margin:40px 0 12px;font-size:18px}p.sub{color:#aaa;margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}figure{margin:0;background:#22202a;border-radius:8px;overflow:hidden}
figure img,figure video{display:block;width:100%;height:auto;max-height:420px;object-fit:contain;background:#2b2934}
figure.wide{grid-column:1/-1}figure.alpha img{background:repeating-conic-gradient(#3a3844 0 25%,#2b2934 0 50%) 0 0/24px 24px}
figcaption{padding:8px 10px;font-size:12px;color:#bbb}figcaption span{color:#777}figcaption em{display:inline-block;margin-top:4px;padding:1px 6px;border-radius:4px;background:#7a2d2d;color:#fff;font-style:normal}
a.doc{display:block;padding:40px 12px;text-align:center;color:#9cf}.pal h3{margin:12px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#aaa}
.pal div{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}.pal i{width:84px;height:48px;border-radius:4px;display:flex;align-items:flex-end;padding:3px;box-sizing:border-box}
.pal b{font:600 10px monospace;background:rgba(0,0,0,.45);padding:1px 3px;border-radius:2px;color:#fff}
</style></head><body><h1>Sababa Run: Tel Aviv · case-study captures</h1><p class="sub">${files.length} files · generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by tools/case-study-capture.cjs</p>
${groups.map(([t, f]) => { const fs_ = files.filter(f); return fs_.length ? `<h2>${t} <small style="color:#777">(${fs_.length})</small></h2><div class="grid">${fs_.map(card).join('')}</div>` : ''; }).join('')}
${pal ? `<h2>Palette</h2>${pal}` : ''}
</body></html>`;
  fs.writeFileSync(path.join(OUT, 'index.html'), html); log('saved index.html');
}

(async () => {
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    if (want('worlds')) await worlds();
    if (want('character')) await character();
    if (want('skins')) await skins();
    if (want('props')) await props();
    if (want('ui')) await ui();
    if (want('strips')) await strips();
    if (want('cutouts')) await cutouts();
    if (want('loops')) await loops();
    if (want('palette')) await palette();
    await checks(); sheet();
  } finally {
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
    await browser.close();
  }
})();
