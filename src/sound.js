/* Sound: a cheerful chiptune soundtrack and arcade sound effects, all generated in code (Web Audio).
   No sound files, nothing to download or license.

   - Starts on the player's first tap or key press (browsers only allow sound after a user gesture).
   - Soundtrack: one track for the whole game, C major at 130 bpm, 28 bars (about 52 s) before it repeats:
     a pulse-wave lead with little grace-note turns (the Mediterranean flavour) over a triangle bass in a
     3+3+2 bounce, a quiet 12.5% pulse arpeggio, and noise drums. Sections A B A' C, so it doesn't nag.
     Rendered once with OfflineAudioContext (off the main thread), the tail cross-faded into the start so it
     loops without a seam. A short fanfare jingle plays when you run into a new district.
   - Sound effects in the same style, each rendered once into a tiny buffer: coin (rising on fast combos),
     diamond, jump, slide, landing, hit, smash, shield / magnet / chilli power-ups, game over, district jingle,
     menu and shop clicks, buy, can't afford.
   - Music sits well under the effects. Mute: the HUD speaker button and the pause screen toggle; the choice
     is saved (localStorage 'sababa-sound'). Pause and the shop lower the music. */
import { audio } from './audio.js';

const MUSIC_VOL = 0.11, SFX_VOL = 0.42;
const S = { ctx: null, master: null, music: null, sfxBus: null, sfx: {}, started: false, district: -1, duck: 1, on: true, combo: 0, comboT: 0 };
try { S.on = localStorage.getItem('sababa-sound') !== '0'; } catch (e) {}
audio.soundOn = S.on;

/* ---------- synth helpers (work in any AudioContext, live or offline) ---------- */
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const waves = new WeakMap();
/* pulse wave with a given duty cycle (0.5 = square, 0.25 and 0.125 = the thinner NES-style pulses) */
function pulse(ctx, duty){
  let m = waves.get(ctx); if (!m) waves.set(ctx, m = {});
  if (m[duty]) return m[duty];
  const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);   // Fourier series of a pulse train
  return (m[duty] = ctx.createPeriodicWave(re, im));
}
let noiseBuf = null;
function noise(ctx){
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const n = ctx.sampleRate, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let s = 22222; for (let i = 0; i < n; i++){ s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  return (noiseBuf = b);
}
/* one note: oscillator (pulse duty, or 'triangle' / 'sine'), simple attack/decay envelope, optional pitch slide and vibrato */
function note(ctx, out, t, pitch, dur, { wave = 0.5, vol = 0.2, a = 0.004, rel = 0.04, slideTo, slideT, vib = 0, vibRate = 6, decay = 0, sustain = 0.55, hz = false } = {}){
  // pitch (and slideTo) are MIDI note numbers, or frequencies in Hz with hz: true
  const o = ctx.createOscillator(), g = ctx.createGain(), f = hz ? pitch : mtof(pitch);
  if (typeof wave === 'number') o.setPeriodicWave(pulse(ctx, wave)); else o.type = wave;
  o.frequency.setValueAtTime(f, t);
  if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(hz ? slideTo : mtof(slideTo), t + (slideT ?? dur));
  if (vib){ const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vibRate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vib, t + Math.min(0.25, dur)); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + rel); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (decay) g.gain.setTargetAtTime(vol * sustain, t + a, decay);
  g.gain.setValueAtTime(decay ? vol * sustain : vol, Math.max(t + a, t + dur - 0.001)); g.gain.linearRampToValueAtTime(0, t + dur + rel);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + rel + 0.01);
}
/* noise hit through a filter: drums, whooshes, crunches */
function hiss(ctx, out, t, dur, { vol = 0.2, type = 'highpass', f = 6000, fTo, q = 0.8, rel = 0.02 } = {}){
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise(ctx); s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (fTo) fl.frequency.exponentialRampToValueAtTime(fTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + rel);
  s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + rel + 0.01);
}

/* ---------- the soundtrack ---------- */
const BPM = 130, E8 = 60 / BPM / 2, BAR = E8 * 8;                   // an eighth note; a 4/4 bar
const CH = { C: [48, 52, 55], G: [43, 47, 50], Am: [45, 48, 52], F: [41, 45, 48], Em: [40, 43, 47], Bb: [46, 50, 53], Dm: [38, 41, 45] };
// melody bars: [midi or null (rest), length in eighths], 8 eighths a bar. All original.
const A = [
  ['C',  [[76, 2], [79, 1], [76, 1], [72, 2], [74, 1], [76, 1]]],
  ['G',  [[79, 3], [77, 1], [76, 1], [74, 1], [71, 2]]],
  ['Am', [[72, 1], [74, 1], [76, 2], [81, 2], [79, 1], [76, 1]]],
  ['F',  [[77, 3], [76, 1], [74, 2], [null, 2]]],
  ['C',  [[76, 1], [76, 1], [79, 2], [84, 2], [83, 1], [81, 1]]],
  ['G',  [[79, 2], [74, 1], [79, 1], [83, 2], [81, 1], [79, 1]]],
  ['F',  [[81, 1], [79, 1], [77, 1], [76, 1], [74, 2], [71, 1], [74, 1]]],
  ['C',  [[72, 4], [null, 2], [74, 1], [76, 1]]],
];
const B = [                                                           // the 3+3+2 hook, then up an octave
  ['F',  [[81, 3], [81, 3], [79, 2]]],
  ['G',  [[79, 3], [79, 3], [77, 2]]],
  ['Em', [[76, 3], [79, 3], [83, 2]]],
  ['Am', [[81, 6], [null, 2]]],
  ['F',  [[77, 1], [81, 1], [84, 2], [84, 1], [83, 1], [81, 2]]],
  ['G',  [[79, 1], [83, 1], [86, 2], [86, 1], [84, 1], [83, 2]]],
  ['C',  [[84, 2], [79, 2], [76, 2], [79, 2]]],
  ['C',  [[84, 4], [null, 4]], 'fill'],
];
const C = [                                                           // a sunny mixolydian turn (flat seven) and a run back up
  ['Bb', [[82, 2], [81, 1], [79, 1], [77, 2], [79, 2]]],
  ['F',  [[81, 3], [77, 1], [72, 4]]],
  ['G',  [[74, 1], [76, 1], [77, 1], [79, 1], [81, 1], [83, 1], [84, 1], [86, 1]]],
  ['G',  [[79, 2], [83, 2], [86, 2], [null, 2]], 'fill'],
];
const SONG = [...A.map(b => [...b, 'A']), ...B.map(b => [...b, 'B']), ...A.map(b => [...b, 'A2']), ...C.map(b => [...b, 'C'])];
const SONG_LEN = SONG.length * BAR;
const DIATONIC = [0, 2, 4, 5, 7, 9, 11];
const thirdBelow = m => { const pc = ((m % 12) + 12) % 12, i = DIATONIC.indexOf(pc); return i < 0 ? m - 3 : m - ((pc - DIATONIC[(i + 5) % 7] + 12) % 12); };
function buildSong(ctx, out){
  const lead = ctx.createGain(); lead.gain.value = 1; lead.connect(out);
  const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = E8 * 3; fb.gain.value = 0.25; wet.gain.value = 0.25; lead.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(out);
  SONG.forEach(([ch, mel, fill, sec], bar) => {
    if (sec === undefined && typeof fill === 'string' && fill !== 'fill'){ sec = fill; fill = undefined; }
    const t0 = bar * BAR, chord = CH[ch];
    // lead: pulse 25%, grace-note turn from the note above on long notes, vibrato on held ones
    let t = t0;
    for (const [m, len] of mel){
      const d = len * E8;
      if (m !== null){
        if (len >= 2 && (bar + Math.round(t / E8)) % 3 !== 1){ note(ctx, lead, t, m + 2, 0.035, { wave: 0.25, vol: 0.12, rel: 0.005 }); note(ctx, lead, t + 0.035, m, d - 0.06, { wave: 0.25, vol: 0.13, vib: len >= 3 ? 0.012 : 0 }); }
        else note(ctx, lead, t, m, d - 0.03, { wave: 0.25, vol: 0.13 });
        if (sec === 'A2') note(ctx, out, t, thirdBelow(m), d - 0.04, { wave: 0.5, vol: 0.05 });   // harmony on the reprise
      }
      t += d;
    }
    // bass: triangle, 3+3+2 bounce (root, root, fifth); octave jumps in B
    const r = chord[0] - 12 + (chord[0] < 40 ? 12 : 0);
    [[0, r, 3], [3, sec === 'B' ? r + 12 : r, 3], [6, r + 7, 2]].forEach(([e, m, len]) => note(ctx, out, t0 + e * E8, m, len * E8 - 0.05, { wave: 'triangle', vol: 0.3, rel: 0.02 }));
    // arpeggio channel: thin pulse in 16ths through the chord (from B on)
    if (sec !== 'A') for (let k = 0; k < 16; k++){ const m = chord[k % 3] + 24 + (k % 6 >= 3 ? 12 : 0); note(ctx, out, t0 + k * E8 / 2, m, E8 / 2 - 0.01, { wave: 0.125, vol: 0.035, a: 0.002, rel: 0.01 }); }
    // drums: kick on the 3+3+2, snare on 3, closed hats on 8ths, a snare roll on fill bars
    for (const e of [0, 3, 6]) note(ctx, out, t0 + e * E8, 150, 0.09, { hz: true, wave: 'triangle', vol: 0.45, slideTo: 45, slideT: 0.08, rel: 0.02 });
    if (fill) for (let k = 8; k < 16; k++) hiss(ctx, out, t0 + k * E8 / 2, 0.05, { vol: 0.05 + k * 0.006, type: 'bandpass', f: 2200, q: 0.6 });
    else hiss(ctx, out, t0 + 4 * E8, 0.11, { vol: 0.14, type: 'bandpass', f: 2000, q: 0.5 });
    for (let k = 0; k < 8; k++) hiss(ctx, out, t0 + k * E8, k % 2 ? 0.05 : 0.025, { vol: k % 2 ? 0.05 : 0.03, f: 8000 });
  });
}
/* ---------- the Jaffa variation ----------
   Same tempo and the same 28-bar length as the main theme, so the two loops run in step and crossing into or out of
   Jaffa is a simple cross-fade on the beat. D Hijaz (D Eb F# G A Bb C: the augmented second Eb-F# gives the Middle
   Eastern colour), over D / Gm / Cm; a plucked, oud-like pulse lead with grace-note turns, a plucked oud bass line,
   a darbuka playing maqsum (doum - tek - tek - doum - tek) with a light riq jingle. All original. */
const CHJ = { D: [50, 54, 57], Gm: [43, 46, 50], Cm: [48, 51, 55] };
const JA = [
  ['D',  [[74, 2], [75, 1], [74, 1], [72, 1], [70, 1], [69, 2]]],
  ['D',  [[69, 1], [70, 1], [72, 1], [70, 1], [69, 2], [66, 1], [67, 1]]],
  ['Gm', [[67, 2], [70, 1], [69, 1], [67, 2], [66, 1], [63, 1]]],
  ['D',  [[62, 4], [null, 2], [66, 1], [69, 1]]],
  ['D',  [[74, 1], [75, 1], [78, 2], [75, 1], [74, 1], [72, 2]]],
  ['Cm', [[72, 1], [75, 1], [72, 1], [70, 1], [69, 2], [70, 1], [72, 1]]],
  ['Gm', [[70, 2], [69, 1], [67, 1], [66, 2], [63, 1], [66, 1]]],
  ['D',  [[62, 4], [null, 4]]],
];
const JB = [
  ['Gm', [[79, 3], [79, 3], [78, 2]]],
  ['D',  [[78, 3], [75, 3], [74, 2]]],
  ['Cm', [[75, 3], [72, 3], [70, 2]]],
  ['D',  [[69, 6], [null, 2]]],
  ['Gm', [[79, 1], [78, 1], [79, 1], [81, 1], [82, 2], [81, 2]]],
  ['D',  [[78, 1], [75, 1], [78, 1], [79, 1], [81, 2], [78, 2]]],
  ['Cm', [[75, 2], [74, 1], [72, 1], [70, 2], [69, 2]]],
  ['D',  [[74, 4], [null, 4]], 'fill'],
];
const JC = [                                                            // a quick taqsim-like run and back home
  ['D',  [[62, 1], [63, 1], [66, 1], [67, 1], [69, 1], [70, 1], [72, 1], [74, 1]]],
  ['Gm', [[75, 2], [74, 1], [72, 1], [70, 2], [69, 2]]],
  ['Cm', [[72, 1], [70, 1], [69, 1], [67, 1], [66, 1], [67, 1], [69, 1], [70, 1]]],
  ['D',  [[69, 2], [66, 2], [62, 2], [null, 2]], 'fill'],
];
const JSONG = [...JA.map(b => [b[0], b[1], b[2], 'A']), ...JB.map(b => [b[0], b[1], b[2], 'B']), ...JA.map(b => [b[0], b[1], b[2], 'A2']), ...JC.map(b => [b[0], b[1], b[2], 'C'])];
function buildJaffaSong(ctx, out){
  const lead = ctx.createGain(); lead.connect(out);
  const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = E8 * 3; fb.gain.value = 0.22; wet.gain.value = 0.22; lead.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(out);
  const oud = (t, m, d, vol, o = lead) => note(ctx, o, t, m, Math.min(d, 0.5), { wave: 0.3, vol, a: 0.003, decay: 0.07, sustain: 0.12, rel: 0.05 });   // plucked: bright attack, quick fall
  JSONG.forEach(([ch, mel, fill, sec], bar) => {
    const t0 = bar * BAR, chord = CHJ[ch];
    // lead: plucked; long notes get a trill-like turn (up a step and back) and are re-plucked, the oud way
    let t = t0;
    for (const [m, len] of mel){
      const d = len * E8;
      if (m !== null){
        if (len >= 2 && (bar + Math.round(t / E8)) % 2 === 0){ oud(t, m + 1, 0.04, 0.1); oud(t + 0.04, m, 0.05, 0.1); oud(t + 0.09, m, d - 0.09, 0.14); }
        else oud(t, m, d, 0.14);
        if (len >= 4) for (let k = 2; k < len; k += 2) oud(t + k * E8, m, E8 * 2, 0.08);   // tremolo re-plucks on the held notes
        if (sec === 'A2') oud(t, m - 12, d, 0.07, out);                                   // the reprise doubled an octave down
      }
      t += d;
    }
    // oud bass: root on 1, root on the "and" of 2, fifth on 3, a step above the root leading back
    const r = chord[0] - 12 + (chord[0] < 40 ? 12 : 0);
    [[0, r, 2], [3, r, 1], [4, r + 7, 2], [6, r + (bar % 2 ? 1 : 12), 1], [7, r + 7, 1]].forEach(([e, m, len]) =>
      note(ctx, out, t0 + e * E8, m, len * E8 - 0.03, { wave: 'triangle', vol: 0.32, decay: 0.12, sustain: 0.3, rel: 0.03 }));
    // a thin pulse arpeggio over the chord from B on, as in the main theme
    if (sec !== 'A') for (let k = 0; k < 16; k++){ const m = chord[k % 3] + 24 + (k % 6 >= 3 ? 12 : 0); note(ctx, out, t0 + k * E8 / 2, m, E8 / 2 - 0.01, { wave: 0.125, vol: 0.03, a: 0.002, rel: 0.01 }); }
    // darbuka, maqsum in 8ths: D T . T D . T . ; doum = a low drum with a pitch drop, tek = a bright slap
    ['D', 'T', '', 'T', 'D', '', 'T', fill ? 'T' : ''].forEach((h, k) => {
      const tt = t0 + k * E8;
      if (h === 'D') note(ctx, out, tt, 125, 0.16, { hz: true, wave: 'triangle', vol: 0.5, slideTo: 62, slideT: 0.14, rel: 0.03 });
      else if (h === 'T'){ hiss(ctx, out, tt, 0.05, { vol: 0.16, type: 'bandpass', f: 3400, q: 1.6 }); note(ctx, out, tt, 420, 0.03, { hz: true, wave: 'triangle', vol: 0.08, slideTo: 300 }); }
    });
    if (fill) for (let k = 8; k < 16; k++) hiss(ctx, out, t0 + k * E8 / 2, 0.035, { vol: 0.06 + (k - 8) * 0.01, type: 'bandpass', f: 3000, q: 1.4 });   // a tek roll into the next section
    for (let k = 0; k < 16; k++) hiss(ctx, out, t0 + k * E8 / 2 + (k & 1 ? 0.012 : 0), 0.03, { vol: k % 4 === 2 ? 0.045 : 0.02, f: 9000 });   // riq jingles, lightly swung
  });
}
async function renderJaffaSong(sr = 22050){
  const tail = 1.5, ctx = new OfflineAudioContext(1, Math.ceil((SONG_LEN + tail) * sr), sr);
  buildJaffaSong(ctx, ctx.destination);
  return seamless(await ctx.startRendering(), SONG_LEN);
}

/* fold the rendered tail back over the start so the loop has no seam */
function seamless(buf, L){
  const sr = buf.sampleRate, n = Math.floor(L * sr), T = buf.length - n, out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: n, sampleRate: sr });
  for (let c = 0; c < buf.numberOfChannels; c++){
    const a = buf.getChannelData(c), o = out.getChannelData(c); o.set(a.subarray(0, n));
    for (let i = 0; i < T; i++){ const w = i / T; o[i] = a[i] * w + a[n + i] * (1 - w); }
  }
  return out;
}
async function renderSong(sr = 22050){
  const tail = 1.5, ctx = new OfflineAudioContext(1, Math.ceil((SONG_LEN + tail) * sr), sr);
  buildSong(ctx, ctx.destination);
  return seamless(await ctx.startRendering(), SONG_LEN);
}

/* ---------- sound effects ---------- */
const SFX = {
  coin:    (c, o, T = 0) => { note(c, o, T + 0, 83, 0.05, { wave: 0.5, vol: 0.22, rel: 0.01 }); note(c, o, T + 0.05, 88, 0.12, { wave: 0.5, vol: 0.22, rel: 0.05 }); },
  diamond: (c, o, T = 0) => { [84, 88, 91, 96, 100, 103].forEach((m, i) => note(c, o, T + i * 0.035, m, 0.05, { wave: 0.25, vol: 0.16, rel: 0.03 })); [96, 100, 103, 108].forEach((m, i) => note(c, o, T + 0.25 + i * 0.06, m, 0.05, { wave: 'triangle', vol: 0.12 - i * 0.02, rel: 0.08 })); },
  jump:    (c, o, T = 0) => note(c, o, T + 0, 220, 0.16, { hz: true, wave: 0.5, vol: 0.16, slideTo: 700, slideT: 0.13, vib: 0.03, vibRate: 30, rel: 0.03 }),
  slide:   (c, o, T = 0) => { hiss(c, o, T + 0, 0.28, { vol: 0.24, type: 'bandpass', f: 2400, fTo: 500, q: 1.2 }); note(c, o, T + 0, 500, 0.2, { hz: true, wave: 0.125, vol: 0.05, slideTo: 160 }); },
  land:    (c, o, T = 0) => { note(c, o, T + 0, 160, 0.07, { hz: true, wave: 'triangle', vol: 0.35, slideTo: 60, rel: 0.02 }); hiss(c, o, T + 0, 0.04, { vol: 0.06, type: 'lowpass', f: 900 }); },
  lane:    (c, o, T = 0) => note(c, o, T + 0, 900, 0.03, { hz: true, wave: 0.125, vol: 0.06, slideTo: 1100, rel: 0.01 }),
  hit:     (c, o, T = 0) => { hiss(c, o, T + 0, 0.3, { vol: 0.4, type: 'lowpass', f: 3000, fTo: 300, q: 1 }); note(c, o, T + 0, 140, 0.3, { hz: true, wave: 0.5, vol: 0.22, slideTo: 35, rel: 0.05 }); note(c, o, T + 0.02, 95, 0.25, { hz: true, wave: 0.25, vol: 0.12, slideTo: 30 }); },
  smash:   (c, o, T = 0) => { hiss(c, o, T + 0, 0.16, { vol: 0.3, type: 'bandpass', f: 1800, fTo: 400, q: 0.8 }); note(c, o, T + 0, 300, 0.12, { hz: true, wave: 0.5, vol: 0.14, slideTo: 90 }); },
  shieldHit: (c, o, T = 0) => { [88, 84, 79].forEach((m, i) => note(c, o, T + i * 0.05, m, 0.06, { wave: 'triangle', vol: 0.2, rel: 0.05 })); hiss(c, o, T + 0, 0.2, { vol: 0.12, f: 5000 }); },
  shield:  (c, o, T = 0) => { [72, 76, 79, 84].forEach((m, i) => { note(c, o, T + i * 0.07, m, 0.08, { wave: 0.5, vol: 0.13 }); note(c, o, T + i * 0.07, m + 12, 0.08, { wave: 'triangle', vol: 0.1 }); }); note(c, o, T + 0.3, 88, 0.3, { wave: 0.25, vol: 0.12, vib: 0.02, rel: 0.12 }); },
  magnet:  (c, o, T = 0) => { note(c, o, T + 0, 300, 0.45, { hz: true, wave: 0.25, vol: 0.13, slideTo: 1200, slideT: 0.45, vib: 0.08, vibRate: 18, rel: 0.05 }); note(c, o, T + 0.45, 91, 0.12, { wave: 0.5, vol: 0.12, rel: 0.08 }); },
  chilli:  (c, o, T = 0) => { for (let i = 0; i < 8; i++) note(c, o, T + i * 0.035, 60 + i * 3, 0.04, { wave: 0.5, vol: 0.12, rel: 0.005 }); hiss(c, o, T + 0.05, 0.35, { vol: 0.18, type: 'bandpass', f: 600, fTo: 4000, q: 1 }); note(c, o, T + 0.3, 96, 0.2, { wave: 0.25, vol: 0.12, vib: 0.03, vibRate: 12, rel: 0.1 }); },
  gameover: (c, o, T = 0) => { [[76, 0.16], [75, 0.16], [74, 0.16], [73, 0.55]].reduce((t, [m, d]) => { note(c, o, T + t, m, d - 0.02, { wave: 0.5, vol: 0.15, vib: d > 0.3 ? 0.03 : 0, vibRate: 5 }); return t + d; }, 0.05); note(c, o, T + 0.53, 49, 0.55, { wave: 'triangle', vol: 0.3 }); },
  district: (c, o, T = 0) => { [[72, 0], [76, 1], [79, 2], [84, 3]].forEach(([m, i]) => note(c, o, T + i * 0.09, m, 0.08, { wave: 0.5, vol: 0.13 })); note(c, o, T + 0.36, 88, 0.36, { wave: 0.25, vol: 0.14, vib: 0.015 }); note(c, o, T + 0.36, 84, 0.36, { wave: 0.5, vol: 0.07 }); note(c, o, T + 0.36, 48, 0.36, { wave: 'triangle', vol: 0.25 }); for (const k of [0, 3]) note(c, o, T + k * 0.09, 150, 0.08, { hz: true, wave: 'triangle', vol: 0.3, slideTo: 45 }); },
  click:   (c, o, T = 0) => note(c, o, T + 0, 1500, 0.025, { hz: true, wave: 0.25, vol: 0.12, rel: 0.01 }),
  buy:     (c, o, T = 0) => { [79, 84, 88].forEach((m, i) => note(c, o, T + i * 0.06, m, 0.07, { wave: 0.5, vol: 0.14 })); note(c, o, T + 0.18, 91, 0.2, { wave: 0.25, vol: 0.13, rel: 0.1 }); },
  nope:    (c, o, T = 0) => { note(c, o, T + 0, 58, 0.1, { wave: 0.5, vol: 0.13 }); note(c, o, T + 0.12, 54, 0.18, { wave: 0.5, vol: 0.13 }); },
};
const SFX_LEN = { gameover: 1.3, diamond: 0.6, shield: 0.75, magnet: 0.7, chilli: 0.65, district: 0.85, buy: 0.45, hit: 0.45 };
async function renderSfx(name, sr = 22050){
  const len = SFX_LEN[name] ?? 0.4, ctx = new OfflineAudioContext(1, Math.ceil(len * sr), sr);
  SFX[name](ctx, ctx.destination);
  return ctx.startRendering();
}

/* all the effects in one offline render (one pass instead of seventeen), then cut into one buffer each */
async function renderAllSfx(sr = 22050){
  const names = Object.keys(SFX), at = {}; let t = 0;
  for (const k of names){ at[k] = t; t += (SFX_LEN[k] ?? 0.4) + 0.05; }
  const ctx = new OfflineAudioContext(1, Math.ceil(t * sr), sr);
  for (const k of names) SFX[k](ctx, ctx.destination, at[k]);
  const all = (await ctx.startRendering()).getChannelData(0), out = {};
  for (const k of names){ const a = Math.round(at[k] * sr), n = Math.ceil((SFX_LEN[k] ?? 0.4) * sr), b = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }); b.getChannelData(0).set(all.subarray(a, a + n)); out[k] = b; }
  return out;
}
/* ---------- playback ---------- */
async function startMusic(){
  if (S.started || !S.ctx) return; S.started = true;
  const t0 = performance.now(), buf = await renderSong();
  S.mainGain = S.ctx.createGain(); S.mainGain.gain.value = S.district === 2 ? 0 : 1; S.mainGain.connect(S.music);
  S.jaffaGain = S.ctx.createGain(); S.jaffaGain.gain.value = 0; S.jaffaGain.connect(S.music);
  const s = S.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
  const t = S.ctx.currentTime; S.music.gain.setValueAtTime(0, t); S.music.gain.linearRampToValueAtTime(MUSIC_VOL * S.duck, t + 1.5);
  s.connect(S.mainGain); s.start(t); S.songStart = t;
  S.renderMs = Math.round(performance.now() - t0);
  if (import.meta.env.DEV) console.info('[sound] soundtrack rendered in', S.renderMs, 'ms');
  // the Jaffa variation: same length and tempo, started in step with the main theme so the cross-fade lands on the beat
  const jb = await renderJaffaSong(), j = S.ctx.createBufferSource(); j.buffer = jb; j.loop = true; j.connect(S.jaffaGain);
  j.start(S.ctx.currentTime, (S.ctx.currentTime - S.songStart) % SONG_LEN);
  setJaffaMix(S.district === 2, 0.05);
  S.jaffaReady = true;
}
/* cross-fade between the main theme and the Jaffa variation (~2.5 s) */
const JAFFA_LEVEL = 1.25;                                                     // the Jaffa mix is a little quieter: match the main theme
function setJaffaMix(on, tc = 0.8){
  if (!S.mainGain) return; const t = S.ctx.currentTime;
  S.mainGain.gain.setTargetAtTime(on ? 0 : 1, t, tc); S.jaffaGain.gain.setTargetAtTime(on ? JAFFA_LEVEL : 0, t, tc);
}
function unlock(){
  if (!audio.actx){ try { audio.actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e){ return; } }
  if (audio.actx.state === 'suspended') audio.actx.resume();
  if (S.ctx) return;
  const ctx = S.ctx = audio.actx;
  S.master = ctx.createGain(); S.master.gain.value = S.on ? 1 : 0; S.master.connect(ctx.destination);
  S.sfxBus = ctx.createGain(); S.sfxBus.gain.value = SFX_VOL; S.sfxBus.connect(S.master);
  audio.out = S.sfxBus;                                                       // any old-style beep goes through the effects bus
  S.music = ctx.createGain(); S.music.gain.value = 0; S.music.connect(S.master);
  renderAllSfx().then(b => { S.sfx = b; });                                   // all effects in one quick offline pass
  if (S.on) startMusic();
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true });

/* play an effect; coins climb a semitone per quick pickup (up to an octave), resetting after a pause */
function sfx(name){
  if (!S.ctx || !S.on || !S.sfx[name]) return;
  const s = S.ctx.createBufferSource(); s.buffer = S.sfx[name];
  if (name === 'coin'){
    const now = S.ctx.currentTime; S.combo = now - S.comboT < 0.45 ? Math.min(12, S.combo + 1) : 0; S.comboT = now;
    s.playbackRate.value = Math.pow(2, S.combo / 12);
  }
  s.connect(S.sfxBus); s.start();
  if (name === 'district' || name === 'gameover') duckFor(name === 'gameover' ? 2.5 : 1.2);
}
function duckFor(secs){
  if (!S.music) return; const t = S.ctx.currentTime, g = S.music.gain;
  g.cancelScheduledValues(t); g.setTargetAtTime(MUSIC_VOL * S.duck * 0.3, t, 0.05); g.setTargetAtTime(MUSIC_VOL * S.duck, t + secs, 0.3);
}

/* called every frame by the game loop: district jingle, lower the music while paused or shopping */
function updateSound(district, state){
  if (district !== S.district){ if (S.district >= 0 && state === 'run') sfx('district'); if ((district === 2) !== (S.district === 2)) setJaffaMix(district === 2); S.district = district; }
  if (!S.ctx) return;
  const duck = state === 'pause' ? 0.35 : state === 'shop' ? 0.6 : 1;
  if (duck !== S.duck){ S.duck = duck; S.music.gain.setTargetAtTime(MUSIC_VOL * duck, S.ctx.currentTime, 0.2); }
}
function setSound(on){
  S.on = on; audio.soundOn = on;
  try { localStorage.setItem('sababa-sound', on ? '1' : '0'); } catch (e){}
  if (S.ctx){ S.master.gain.setTargetAtTime(on ? 1 : 0, S.ctx.currentTime, 0.05); if (on) startMusic(); }
  for (const cb of listeners) cb(on);
}
const listeners = [];
const onSoundChange = cb => { listeners.push(cb); cb(S.on); };
// clicks on every menu, shop and pause button
addEventListener('click', e => { if (e.target.closest && e.target.closest('button') && !e.target.closest('#startBtn,#againBtn')) sfx('click'); }, true);

export { updateSound, setSound, onSoundChange, unlock, sfx, S as soundState, renderSong, renderJaffaSong, renderSfx, renderAllSfx, SFX, SFX_LEN, SONG_LEN };
