// Renders the soundtrack and every sound effect in the browser (the same code the game uses) and writes WAV files:
// soundtrack.wav (one full loop, played twice so you can hear the seam), sfx-demo.wav (every effect in turn, with a coin
// combo), and one file per effect in sfx/. Also reports render times and checks the loop seam.
// usage: npm run dev, then  node tools/sound-preview.cjs <outDir>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const outDir = process.argv[2] || 'sound-preview';
const wav = (file, ch, sr) => {
  const n = ch[0].length, pcm = Buffer.alloc(n * ch.length * 2);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch.length; c++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, ch[c][i])) * 32767), (i * ch.length + c) * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(ch.length, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * ch.length * 2, 28); h.writeUInt16LE(ch.length * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
};
// the demo's running order: [effect, gap after (s)]; coins first as a quick combo
const DEMO = [['coin', .12], ['coin', .12], ['coin', .12], ['coin', .12], ['coin', .12], ['coin', .8], ['diamond', .9], ['jump', .5], ['land', .7],
  ['slide', .7], ['lane', .5], ['shield', 1], ['magnet', 1], ['chilli', 1], ['shieldHit', .8], ['smash', .8], ['district', 1.1], ['click', .4], ['click', .5],
  ['buy', .8], ['nope', .8], ['hit', .5], ['gameover', 1.5]];
(async () => {
  fs.mkdirSync(path.join(outDir, 'sfx'), { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', String(e)));
  await p.goto('http://localhost:5173/viewer.html?model=palm');
  const r = await p.evaluate(async demo => {
    const S = await import('/src/sound.js');
    let t0 = performance.now(); const song = await S.renderSong(); const songMs = performance.now() - t0;
    t0 = performance.now(); const jaffa = await S.renderJaffaSong(); const jaffaMs = performance.now() - t0;
    t0 = performance.now(); await S.renderAllSfx(); const fxMs = performance.now() - t0;
    const d = song.getChannelData(0); let step = 0; for (let i = 1; i < d.length; i++) step += Math.abs(d[i] - d[i - 1]); step /= d.length;
    let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
    const j = jaffa.getChannelData(0); let jstep = 0; for (let i = 1; i < j.length; i++) jstep += Math.abs(j[i] - j[i - 1]); jstep /= j.length;
    return { jaffa: Array.from(j), jaffaMs: Math.round(jaffaMs), jseam: +(Math.abs(j[0] - j[j.length - 1]) / jstep).toFixed(2), sr: song.sampleRate, song: Array.from(d), songMs: Math.round(songMs), fxMs: Math.round(fxMs), seam: +(Math.abs(d[0] - d[d.length - 1]) / step).toFixed(2), peak: +peak.toFixed(2), secs: +(d.length / song.sampleRate).toFixed(1) };
  }, DEMO);
  const sr = r.sr;
  wav(path.join(outDir, 'soundtrack.wav'), [Float32Array.from([...r.song, ...r.song])], sr);   // twice: listen for the loop point
  console.log(`soundtrack: ${r.secs} s loop, rendered in ${r.songMs} ms, peak ${r.peak}, seam jump ${r.seam}x an average step`);
  wav(path.join(outDir, 'jaffa-theme.wav'), [Float32Array.from([...r.jaffa, ...r.jaffa])], sr);
  console.log(`jaffa theme: rendered in ${r.jaffaMs} ms, seam jump ${r.jseam}x an average step`);
  // the cross-fade as heard in a run: main theme, into Jaffa at 16 s (3 s fade, the loops in step), back out at 40 s
  { const n = 56 * sr, L = r.song.length, o = new Float32Array(n);
    for (let i = 0; i < n; i++){ const t = i / sr, w = t < 16 ? 0 : t < 19 ? (t - 16) / 3 : t < 40 ? 1 : t < 43 ? 1 - (t - 40) / 3 : 0;
      o[i] = r.song[i % L] * (1 - w) + r.jaffa[i % L] * w; }
    wav(path.join(outDir, 'jaffa-transition.wav'), [o], sr); }
  // sfx: render again in node-side buffers
  const fx = await p.evaluate(async () => { const S = await import('/src/sound.js'), b = await S.renderAllSfx(), o = {}; for (const k in b) o[k] = Array.from(b[k].getChannelData(0)); return o; });
  console.log(`sound effects: ${Object.keys(fx).length}, rendered in ${r.fxMs} ms total`);
  for (const [k, d] of Object.entries(fx)) wav(path.join(outDir, 'sfx', k + '.wav'), [Float32Array.from(d)], sr);
  // the demo track: effects in turn; the timeline is printed so you know what you're hearing
  let total = 0.4; for (const [k, gap] of DEMO) total += Math.max(gap, 0.1);
  total += 1.5;
  const out = new Float32Array(Math.ceil(total * sr)); let t = 0.4; const marks = [];
  for (const [k, gap] of DEMO) {
    const d = fx[k], start = Math.round(t * sr), rate = k === 'coin' ? Math.pow(2, Math.min(12, marks.filter(m => m[1] === 'coin').length) / 12) : 1;
    for (let i = 0; i * rate < d.length && start + i < out.length; i++) out[start + i] += d[Math.floor(i * rate)] * 0.42;
    marks.push([t.toFixed(1), k]); t += gap;
  }
  wav(path.join(outDir, 'sfx-demo.wav'), [out], sr);
  // in-game mix: 30 s of the soundtrack at the game's music level with a run's worth of effects at theirs
  const MUSIC = 0.11, SFX = 0.42, mixN = 30 * sr, mix = new Float32Array(mixN);
  for (let i = 0; i < mixN; i++) mix[i] = r.song[i] * MUSIC;
  const play = (k, t, rate = 1) => { const d = fx[k], st = Math.round(t * sr); for (let i = 0; i * rate < d.length && st + i < mixN; i++) mix[st + i] += d[Math.floor(i * rate)] * SFX; };
  for (let t = 1.5; t < 29; t += 2.6){ for (let c = 0; c < 6; c++) play('coin', t + c * 0.13, Math.pow(2, c / 12)); play('jump', t + 1.0); play('land', t + 1.55); if ((t | 0) % 3 === 0) play('slide', t + 2.0); else play('lane', t + 2.1); }
  play('magnet', 7.2); play('chilli', 15.4); play('smash', 16.6); play('shield', 20.6); play('district', 24.0); play('hit', 27.4); play('gameover', 27.9);
  let pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < mixN; i++) mix[i] *= 0.9 / pk;
  wav(path.join(outDir, 'ingame-mix.wav'), [mix], sr);
  console.log('sfx demo timeline:', marks.map(([s, k]) => `${s}s ${k}`).join(', '));
  await b.close();
})();
