import * as THREE from 'three';
import { grp } from '../core/helpers.js';
import { VoxelModel, voxelMesh } from '../core/voxel.js';

const RUNNER_BASE = {hipsY:1.0, rootRX:0, spineX:0, headX:0, shRx:0, shRz:-0.12, elR:-0.2, shLx:0, shLz:0.12, elL:-0.2,
  hipR:0, kneeR:0, ankR:0, hipL:0, kneeL:0, ankL:0};
function runnerPose(state, phase, airK){
  const p = {...RUNNER_BASE};
  if(state === 'run' || state === 'idle'){
    const s = Math.sin(phase), c = Math.cos(phase), a = state === 'idle' ? 0.55 : 1;
    p.hipL = -s*0.85*a; p.hipR = s*0.85*a;
    p.kneeL = 0.35 + 0.95*Math.max(0, -c)*a; p.kneeR = 0.35 + 0.95*Math.max(0, c)*a;
    p.ankL = 0.2; p.ankR = 0.2;
    p.shLx = s*0.85*a; p.shRx = -s*0.85*a; p.elL = -1.45; p.elR = -1.45;
    p.spineX = 0.16; p.headX = -0.1; p.hipsY = 0.96 + Math.abs(c)*0.06;
  } else if(state === 'air'){
    const air = airK;
    p.hipL = -1.15*air; p.kneeL = 1.5*air; p.hipR = -0.35*air - 0.05; p.kneeR = 0.9*air + 0.1;
    p.shLx = -2.4*air; p.shRx = -2.4*air; p.shLz = 0.3; p.shRz = -0.3; p.elL = -0.4; p.elR = -0.4;
    p.spineX = 0.1*air;
  } else if(state === 'slide'){
    p.hipsY = 0.36; p.spineX = -1.05; p.headX = 0.6;
    p.hipL = -1.45; p.kneeL = 0.15; p.hipR = -1.25; p.kneeR = 0.7;
    p.shLx = 0.7; p.shRx = 0.5; p.shLz = 0.55; p.shRz = -0.55; p.elL = -0.3; p.elR = -0.3;
  } else if(state === 'dead'){
    p.rootRX = -1.5; p.hipsY = 0.33;
    p.shLx = -2.6; p.shRx = -2.2; p.shLz = 0.7; p.shRz = -0.9; p.elL = -0.3; p.elR = -0.6;
    p.hipL = -0.4; p.kneeL = 0.5; p.hipR = -0.1; p.kneeR = 0.2; p.headX = 0.3;
  }
  return p;
}
/* ================= voxel runner =================
   Built to the style guide (README): character grid 0.05 m (20 voxels per metre), one merged voxel mesh
   per body part with baked AO and ±3.5% colour jitter, one shared material.
   The rig is unchanged: same groups, pivots and 16 joint channels (J), so every pose still works.
   Look: curly dark hair, short beard, tan skin, tattoo sleeve on the right arm, white tee,
   light denim shorts, brown sandals (the cover art). Outfits from the shop rebuild only the
   affected parts; every built part is cached, so switching back and forth costs nothing. */
const S = 0.05;
const SKIN = 0xd9965f, SKIN_D = 0xb7764a, SKIN_L = 0xe2a66f, TEETH = 0xfbf5ea, EYE = 0x1d1a1f;
const BROW = 0x5c3a24, MOUTH_LINE = 0x3d2418, EYE_HI = 0xfbf5ea, GLASS = 0x1d2230, GLASS_FRAME = 0x2a2a30, GLASS_HI = 0x5a7a92;
const BEARD = [0x2b1c14, 0x3a271c, 0x24170f], INK = 0x1d2230, GOLD = 0xc9a24a;
const DENIM = [0x7fa6d6, 0x6d93c4, 0x8db3e0], DENIM_BAND = 0x5b80b0, DENIM_CUFF = 0xa9c6ea;
const LEG_STRIPE = { black: 0x9be22d, pink: 0xffb3d9 };

const h3 = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); };
const pick = (list, x, y, z) => list[Math.floor(h3(x, y, z) * list.length) % list.length];
const mul = (hex, f) => { const c = new THREE.Color(hex).multiplyScalar(f); return (Math.min(255, c.r * 255 | 0) << 16) | (Math.min(255, c.g * 255 | 0) << 8) | Math.min(255, c.b * 255 | 0); };
const tones = hex => [hex, mul(hex, 0.94), mul(hex, 1.04)];
/* tint: scale the sRGB value directly (mul works in linear space, so 0.98 there is a much bigger step); used for fine
   garment detail that should only just show: knit rows, stitching, pocket edges */
const tint = (hex, f) => [16, 8, 0].reduce((a, sh) => a | (Math.min(255, Math.round(((hex >> sh) & 255) * f)) << sh), 0);
const blend = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const bottomColor = B => B.kind === 'jeans' ? DENIM[0] : B.color ?? (B.tex === 'black' ? 0x26262c : 0xff2e93);
const bandColor = B => B.band ?? (B.kind === 'leggings' && !B.color ? (B.tex === 'black' ? 0x111114 : 0xc41f72) : mul(bottomColor(B), 0.8));
const stripeOf = B => B.stripe ?? LEG_STRIPE[B.tex];
const isTights = B => B.kind === 'leggings' || B.kind === 'capri';
/* skin and face options. Without them you get the runner exactly as designed; NPCs pass their own
   (st.skin = hex; st.face = {beard: 'short'|'stubble'|'none', mouth: 'grin'|'smile', tattoo, glasses, band, brow}) */
const RUNNER_SKIN = { s: SKIN, d: SKIN_D, l: SKIN_L, n: SKIN_D };
const RUNNER_FACE = { beard: 'short', mouth: 'grin', tattoo: true, brow: BROW };
const skinOf = st => st.skin == null ? RUNNER_SKIN : { s: st.skin, d: mul(st.skin, 0.84), l: mul(st.skin, 1.05), n: st.skin };   // NPC nose: skin colour, shaped by AO only
const faceOf = st => st.face ?? RUNNER_FACE;

/* build and move a part so its joint pivot is at the origin; (cx, cz) = voxel-space x/z centre */
function finish(m, cx = 0, cz = 0){
  const g = m.build({ jitter: 0.035 });
  g.translate(-cx * S, 0, -cz * S);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/* tattoo sleeve: mostly ink, broken by skin rings and spiralling skin lines, wrapped around a 3×3 arm.
   gy = row counted up from the wrist (forearm and upper arm share one pattern) */
function inked(x, z, gy){
  if (Math.abs(x) < 1 && Math.abs(z) < 1) return false;
  if (gy < 1) return false;                                              // clean wrist
  const p = Math.round((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) % 8;
  if (gy % 5 === 0) return false;                                        // skin rings between motifs
  return (p + gy) % 4 !== 0;                                             // dark sleeve with spiralling skin lines
}

const PARTS = {
  head(st){
    const K = skinOf(st), FX = faceOf(st);
    const H = st.hair, m = new VoxelModel(S);
    m.box(-4, -4, -3, 3, 3, 3, K.s);
    for (const x of [-5, 4]) m.box(x, -1, 0, x, 0, 0, K.d);                     // ears
    m.set(-5, 0, 1, K.d); m.set(4, 0, 1, K.d);
    const F = (x, y, c, z = 3) => m.set(x, y, z, c);
    // face rows, top to bottom: 4 hairline, 3 bare forehead, 2 brows, 1-0 eyes, -1 nose, -2..-4 smile
    for (const x0 of [-3, 1]){
      F(x0, 1, EYE_HI); F(x0 + 1, 1, EYE); F(x0, 0, EYE); F(x0 + 1, 0, EYE);       // 2×2 eyes, highlight top-left on both
      F(x0, 2, FX.brow); F(x0 + 1, 2, FX.brow);                                    // brows: warmer and lighter than the hair
    }
    if (FX.glasses){                                                               // sunglasses: frame row + dark lenses
      for (let x = -4; x <= 3; x++) F(x, 1, GLASS_FRAME);
      for (const x0 of [-3, 1]){ F(x0, 0, GLASS); F(x0 + 1, 0, GLASS); F(x0, 1, GLASS_HI); }
    }
    F(-1, -1, K.n, 4); F(0, -1, K.n, 4); F(-1, 0, K.l, 4); F(0, 0, K.l, 4);
    // short beard: sideburns, cheeks below the nose, moustache, chin; open smile with teeth
    if (FX.beard !== 'none'){
      const bc = FX.beardColor ?? BEARD[0];
      const bcol = FX.beard === 'stubble' ? [blend(K.s, bc, 0.45), blend(K.s, bc, 0.52)] : FX.beardColor ? [bc, mul(bc, 1.12)] : BEARD;
      const bd = (x, y, z) => m.set(x, y, z, pick(bcol, x, y, z));
      for (let z = -1; z <= 3; z++) for (let y = -4; y <= -3; y++) for (const x of [-4, 3]) bd(x, y, z);   // jaw line, from the bottom of the nose down
      for (let y = -2; y <= 0; y++) for (const x of [-4, 3]) bd(x, y, 2);                          // thin sideburns join hair and beard
      for (let x = -4; x <= 3; x++) for (let z = -1; z <= 3; z++) bd(x, -4, z);
      for (const x of [-4, -3, 2, 3]) bd(x, -3, 3);                                    // beard frames the smile; cheeks (rows -1, -2) stay bare
      if (FX.beard === 'short') for (let x = -3; x <= 2; x++) for (let z = 0; z <= 3; z++) bd(x, -5, z);   // short chin beard under the jaw
    }
    if (FX.mouth === 'grin') for (let x = -2; x <= 1; x++){ F(x, -2, MOUTH_LINE); F(x, -3, TEETH); F(x, -4, MOUTH_LINE); }   // smile: teeth between two mouth lines
    else { F(-1, -3, MOUTH_LINE); F(0, -3, MOUTH_LINE); F(-2, -2, MOUTH_LINE); F(1, -2, MOUTH_LINE); }                      // closed smile
    // hair
    const hc = tones(H.color).concat(mul(H.color, 0.82)), cap = H.kind === 'long' ? H.color : H.kind === 'straight' || !H.cap ? mul(H.color, 0.9) : H.cap;
    const hair = (x, y, z) => m.set(x, y, z, pick(hc, x, y, z));
    const fade = (x, y, z) => m.set(x, y, z, pick([cap, mul(cap, 0.92)], x, y, z));
    for (let x = -4; x <= 3; x++) for (let z = -3; z <= 2; z++) fade(x, 3, z);   // front row 3 stays skin: forehead
    for (let z = -3; z <= 2; z++) for (let y = 1; y <= 2; y++){ fade(-4, y, z); fade(3, y, z); }
    for (let x = -4; x <= 3; x++) for (let y = -2; y <= 2; y++) fade(x, y, -3);
    const band = () => {                                                          // headband sits on the hair (row 4), the forehead row stays bare
      if (!FX.band) return;
      for (let x = -6; x <= 5; x++) for (let z = -6; z <= 5; z++){
        if (!m.has(x, 4, z)) continue;
        if (!m.has(x + 1, 4, z) || !m.has(x - 1, 4, z) || !m.has(x, 4, z + 1) || !m.has(x, 4, z - 1)) m.set(x, 4, z, FX.band);
      }
    };
    if (H.kind === 'bald'){                                                         // bald crown, a grey ring of hair round the sides and back
      for (let x = -3; x <= 2; x++) for (let z = -2; z <= 2; z++){ m.set(x, 3, z, K.s); m.set(x, 4, z, (x + z) % 3 === 0 ? K.l : K.s); }
      return finish(m, -0.5, 0);
    }
    if (H.kind === 'tembel'){                                                       // kova tembel: soft cone hat, brim drooping all round
      const hc = H.capColor ?? 0xf1ead8, hd = mul(hc, 0.88);
      const ring = (y, r0, r1, c) => { for (let x = -r0 - 1; x <= r0; x++) for (let z = -r1; z <= r1; z++) if (!((x === -r0 - 1 || x === r0) && (z === -r1 || z === r1))) m.set(x, y, z, c(x, z)); };
      ring(4, 4, 4, (x, z) => x === -5 || x === 4 || z === -4 || z === 4 ? hd : hc);
      ring(5, 3, 3, () => hc); ring(6, 2, 2, () => hc); for (const x of [-1, 0]) for (const z of [-1, 0]) m.set(x, 7, z, hc);   // low soft crown
      for (const x of [-5, 4]) for (let z = -3; z <= 2; z++) m.set(x, 3, z, hd);    // the brim droops at the sides and back
      for (let x = -4; x <= 3; x++) m.set(x, 3, -4, hd);
      return finish(m, -0.5, 0);
    }
    if (H.kind === 'buzz'){
      for (let x = -4; x <= 3; x++) for (let z = -3; z <= 3; z++) fade(x, 4, z);
      band(); return finish(m, -0.5, 0);
    }
    if (H.kind === 'helmet'){                                                       // cycling helmet: shell, vents, short visor
      const hc = H.capColor, hd = mul(hc, 0.85), vent = 0x2a2a30;
      for (let x = -5; x <= 4; x++) for (let z = -4; z <= 4; z++){
        const ex = Math.abs(x + 0.5), ez = Math.abs(z);
        if (ex > 4.6 || ez > 4.6 || (ex > 3.6 && ez > 3.6)) continue;
        if (z < 4) m.set(x, 4, z, (x === -5 || x === 4 || z === -4) ? hd : hc);
        if (ex < 4 && ez < 4) m.set(x, 5, z, (x === -2 || x === 1) && z > -3 && z < 3 ? vent : hc);
        if (ex < 3 && ez < 3) m.set(x, 6, z, hc);
      }
      for (const x of [-5, 4]) for (let z = -3; z <= 1; z++) m.set(x, 3, z, hd);
      for (let x = -4; x <= 3; x++) m.set(x, 4, 4, hd);                              // visor over the forehead
      m.set(-5, 1, 1, vent); m.set(4, 1, 1, vent); m.set(-5, 2, 1, vent); m.set(4, 2, 1, vent);   // straps
      return finish(m, -0.5, 0);
    }
    if (H.kind === 'cap'){                                                          // baseball cap, visor to the front
      const cc = H.capColor, cd = mul(cc, 0.86);
      for (let x = -4; x <= 3; x++) for (let z = -3; z <= 3; z++){ m.set(x, 4, z, cc); if (x === -4 || x === 3 || z === -3 || z === 3) m.set(x, 3, z, z === 3 ? cd : cc); }
      for (let x = -3; x <= 2; x++) for (let z = -2; z <= 2; z++) m.set(x, 5, z, cc);
      m.set(-1, 6, 0, cd); for (let x = -3; x <= 2; x++) for (let z = 4; z <= 5; z++) m.set(x, 4, z, cd);
      return finish(m, -0.5, 0);
    }
    if (H.kind === 'short' || H.kind === 'pony' || H.kind === 'bun' || H.kind === 'straight'){
      for (let x = -4; x <= 3; x++) for (let z = -3; z <= 3; z++) hair(x, 4, z);
      for (let x = -3; x <= 2; x++) for (let z = -3; z <= 2; z++) if (H.kind !== 'short' || h3(x, 5, z) < 0.6) hair(x, 5, z);
      for (let x = -3; x <= 2; x++) if (h3(x, 4, 4) < 0.5) hair(x, 4, 4);                    // a little fringe
      if (H.kind === 'pony'){
        for (let x = -1; x <= 0; x++){ for (let y = 2; y <= 4; y++) hair(x, y, -4); m.set(x, 2, -4, H.tie ?? 0xe2553b); }
        for (let y = -3; y <= 2; y++) for (let x = -1; x <= 0; x++) if (y > -3 || x === 0) hair(x, y, -5);
      }
      if (H.kind === 'bun') for (let x = -2; x <= 1; x++) for (let y = 5; y <= 7; y++) for (let z = -4; z <= -2; z++) if (!(y === 7 && (x === -2 || x === 1))) hair(x, y, z);
      if (H.kind === 'straight'){
        for (let x = -4; x <= 3; x++) for (let y = -5; y <= 3; y++) hair(x, y, -4);
        for (const x of [-5, 4]) for (let z = -3; z <= 2; z++) for (let y = -3; y <= 4; y++) hair(x, y, z);
      }
      band(); return finish(m, -0.5, 0);
    }
    // curly mop on top: two full layers a bit wider than the head, then loose curls
    for (let y = 4; y <= 5; y++) for (let x = -5; x <= 4; x++) for (let z = -4; z <= 4; z++){
      if ((x === -5 || x === 4) && (z === -4 || z === 4)) continue;
      if (y === 4 && z === 4 && h3(x, y, z) < 0.3) continue;
      hair(x, y, z);
    }
    for (let x = -4; x <= 3; x++) for (let z = -3; z <= 3; z++){
      if (h3(x, 6, z) < 0.72) hair(x, 6, z);
      if (Math.abs(x + 0.5) < 3 && Math.abs(z) < 2.5 && h3(x, 7, z) < 0.3) hair(x, 7, z);
    }
    for (let z = -3; z <= 3; z++) for (const x of [-5, 4]) if (h3(x, 3, z) < 0.6) hair(x, 3, z);
    for (let x = -4; x <= 3; x++) if (h3(x, 3, -4) < 0.7) hair(x, 3, -4);
    if (H.kind === 'long'){
      for (let x = -4; x <= 3; x++) for (let y = -6; y <= 3; y++) if (y > -6 || h3(x, y, -4) < 0.6) hair(x, y, -4);
      for (const x of [-5, 4]) for (let z = -3; z <= 1; z++) for (let y = -4; y <= 3; y++) if (y > -4 || h3(x, y, z) < 0.6) hair(x, y, z);
    }
    band(); return finish(m, -0.5, 0);
  },

  torso(st){
    const K = skinOf(st), FX = faceOf(st);
    const T = st.top, m = new VoxelModel(S), sh = mul(T.color, 0.9), side = mul(T.color, 0.96);
    const swim = T.kind === 'bikini' || T.kind === 'swimsuit';
    m.box(-4, 0, -2, 3, 8, 2, (x, y, z) => {
      const navel = x === -1 && y === 2 && z === 2;
      if (T.kind === 'bare') return navel ? K.d : K.s;                                     // shirtless
      if (swim){
        const strap = (x === -3 || x === 2) && y >= 7 && (z === 2 || z === -2 || y === 8);
        if (T.kind === 'swimsuit'){                                                         // one-piece: scoop neck, bare shoulders
          if (y >= 7 || ((x === -4 || x === 3) && y >= 6)) return strap ? T.color : K.s;
          return y === 6 && z === 2 && (x === -1 || x === 0) ? K.s : (x === -4 || x === 3) && z === 0 ? side : T.color;
        }
        if (strap || y === 5 || (y === 6 && z === 2 && x !== -1 && x !== 0)) return T.color;   // bikini: band, two cups, straps
        return navel ? K.d : K.s;
      }
      if (T.kind === 'crop' && y <= 2) return x === -1 && y === 1 && z === 2 ? K.d : K.s;   // bare midriff, navel
      if (T.kind === 'tank' && (x === -4 || x === 3) && y >= 6) return K.s;                    // bare shoulders
      if (T.bib && z === 2 && y >= 3 && y <= 5 && x >= -2 && x <= 1) return y === 5 && (x === -2 || x === 1) ? 0xb8bcc2 : y === 4 && (x === -1 || x === 0) ? 0x1d2230 : 0xfbf5ea;   // race bib: pins, number
      if (z === 2 && y === 8 && (x === -1 || x === 0)) return K.s;                              // neckline
      if (T.kind === 'tank' && z === 2 && y === 7 && (x === -1 || x === 0)) return K.s;
      const hem = T.kind === 'crop' ? 3 : 0;
      if (y === hem || (y === 8 && (z === -2 || x === -2 || x === 1))) return sh;          // hem, collar
      if (y === hem + 1 && z === 2 && (x & 1)) return tint(T.color, 0.9);                    // hem stitching
      if ((x === -4 || x === 3) && z === 0) return side;                                      // side seams
      return y & 1 ? tint(T.color, 0.965) : T.color;                                         // knit: faint horizontal rows
    });
    if (T.kind === 'tee' || T.kind === 'crop' || T.kind === 'polo')                           // ribbed crew collar round the neck
      for (let x = -2; x <= 1; x++) for (let z = -2; z <= 1; z++) if (!(x >= -1 && x <= 0 && z >= -1 && z <= 0)) m.set(x, 9, z, (x + z) & 1 ? tint(T.color, 0.86) : tint(T.color, 0.92));
    if (T.kind === 'polo'){ m.set(-2, 8, 3, sh); m.set(1, 8, 3, sh); m.set(-1, 7, 2, sh); m.set(-1, 6, 2, mul(T.color, 0.72)); }   // collar points, placket, button
    m.box(-1, 9, -1, 0, 10, 0, K.s);                                                      // neck
    return finish(m, -0.5, 0);
  },

  pelvis(st){
    const K = skinOf(st), FX = faceOf(st);
    const B = st.bottom, m = new VoxelModel(S);
    const base = bottomColor(B), band = B.kind === 'jeans' ? DENIM_BAND : bandColor(B);
    m.box(-4, -2, -2, 3, 1, 2, (x, y, z) => {
      if (B.kind === 'bikini') return y === 1 || (y === 0 && (x === -4 || x === 3)) ? K.s : base;   // low and high-cut
      if (B.kind === 'trunks' && y === 1 && z === 2 && (x === -1 || x === 0)) return 0xfbf5ea;          // drawstring
      if (y === 1) return band;
      if (B.kind === 'jeans' && z === 2 && x === -1 && y >= -1) return DENIM[1];              // fly seam
      return base;
    });
    if (B.kind === 'jeans'){ m.set(-1, 1, 3, GOLD); for (const x of [-3, 2]) m.set(x, 1, 3, DENIM[1]); }   // button, belt loops
    return finish(m, -0.5, 0);
  },

  upper(st, side){
    const K = skinOf(st), FX = faceOf(st);
    const T = st.top, m = new VoxelModel(S), tat = side === 'R' && FX.tattoo, out = side === 'R' ? -1 : 1;
    const sleeve = T.kind === 'tee' || T.kind === 'polo', sh = mul(T.color, 0.9);
    for (let y = -6; y <= 0; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++){
      if (sleeve && y >= -3) m.set(x, y, z, y === -3 ? sh : y === -2 && (x + z) & 1 ? tint(T.color, 0.9) : T.color);   // hem and its stitching
      else m.set(x, y, z, tat && inked(x, z, y + 12) ? INK : K.s);
    }
    if (sleeve) for (let y = -3; y <= 0; y++) for (let z = -1; z <= 1; z++) m.set(2 * out, y, z, y === -3 ? sh : T.color);   // fuller sleeve, shoulder line
    return finish(m, 0, 0);
  },

  fore(st, side){
    const K = skinOf(st), FX = faceOf(st);
    const m = new VoxelModel(S), tat = side === 'R' && FX.tattoo;
    for (let y = -5; y <= 0; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++)
      m.set(x, y, z, tat && y <= -1 && inked(x, z, y + 6) ? INK : K.s);
    m.box(-1, -8, -1, 1, -6, 1, (x, y, z) => (z === 1 && y === -6 ? K.d : K.s));      // fist, knuckle line
    m.set(0, -6, 2, K.s); m.set(0, -7, 2, K.d);                                        // thumb
    return finish(m, 0, 0);
  },

  thigh(st, side){
    const K = skinOf(st), FX = faceOf(st);
    const B = st.bottom, m = new VoxelModel(S), out = side === 'R' ? -1 : 1, leg = isTights(B), stripe = stripeOf(B);
    for (let y = -9; y <= -1; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++)
      m.set(x, y, z, leg ? (stripe && x === out && z === 0 ? stripe : bottomColor(B)) : K.s);
    if (B.kind === 'run'){                                                              // short running shorts with a side split
      const base = bottomColor(B), cuff = bandColor(B);
      for (let y = -3; y <= 0; y++) for (let x = -1; x <= 1; x++) for (let z = -2; z <= 1; z++){
        if (z === -2 && y < -1) continue;
        m.set(x, y, z, y === -3 ? cuff : base);
      }
      for (let y = -2; y <= 0; y++) for (let z = -1; z <= 1; z++) m.set(out * 2, y, z, base);
    } else if (!leg && B.kind !== 'bikini'){
      const lo = B.kind === 'trunks' ? -4 : -6;                                            // swim trunks sit higher
      const base = bottomColor(B), seam = B.kind === 'jeans' ? DENIM[1] : B.kind === 'trunks' && B.stripe ? B.stripe : mul(B.color, 0.92), cuff = B.kind === 'jeans' ? DENIM_CUFF : B.band;
      for (let y = lo; y <= 0; y++) for (let x = -1; x <= 1; x++) for (let z = -2; z <= 1; z++){
        if (z === -2 && y < -3) continue;                                                  // seat
        m.set(x, y, z, y === lo ? cuff : base);
      }
      for (let y = lo; y <= 0; y++) for (let z = -1; z <= 1; z++) m.set(out * 2, y, z, y === lo ? cuff : z === 0 ? seam : base);   // outer seam
      if (B.kind === 'jeans') for (let x = -1; x <= 1; x++) for (const z of [-1, 1]) if (h3(x, -7, z) < 0.35) m.set(x, -7, z * 1, DENIM_CUFF);   // frayed hem
      const open = tint(base, 0.72), stitch = B.kind === 'jeans' ? DENIM_CUFF : tint(base, 0.86);
      m.set(0, 0, 1, open); m.set(out, -1, 1, open);                                       // front pocket: a slanted opening
      for (let x = -1; x <= 1; x++) m.set(x, -1, -2, stitch);                              // back pocket: top edge
      m.set(-1, -2, -2, stitch); m.set(1, -2, -2, stitch);                                 // and its sides
      if (B.kind === 'jeans') m.set(out, 0, 1, GOLD);                                      // rivet
    }
    return finish(m, 0, 0);
  },

  shin(st, side){
    const K = skinOf(st), FX = faceOf(st);
    const B = st.bottom, m = new VoxelModel(S), out = side === 'R' ? -1 : 1, stripe = stripeOf(B), socks = st.shoes && st.shoes.socks;
    const col = (x, y, z) => (B.kind === 'leggings' || (B.kind === 'capri' && y >= -4)) ? (stripe && x === out && z === 0 ? stripe : bottomColor(B))
      : socks && y <= -7 ? socks : K.s;
    for (let y = -8; y <= 0; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) m.set(x, y, z, col(x, y, z));
    for (let y = -4; y <= -2; y++) for (let x = -1; x <= 1; x++) m.set(x, y, -2, col(x, y, -2));    // calf
    return finish(m, 0, 0);
  },

  foot(st){
    const K = skinOf(st), FX = faceOf(st);
    const Sh = st.shoes, m = new VoxelModel(S);
    if (Sh.kind === 'bare'){                                                            // barefoot on the sand: toes split by a lighter middle
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 3; z++){
        m.set(x, -2, z, z === 3 && x === 0 ? K.l : K.s);
        if (z <= 2) m.set(x, -1, z, K.s);
        if (z <= 1) m.set(x, 0, z, K.s);
      }
    } else if (Sh.kind === 'sandal'){
      const sk = Sh.socks ?? K.s, toe = Sh.socks ?? K.d;                                  // socks in sandals, if he insists
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 3; z++){
        m.set(x, -2, z, Sh.sole);
        m.set(x, -1, z, z === 0 || z === 2 ? Sh.up : z === 3 ? toe : sk);
        if (z <= 1) m.set(x, 0, z, z === 0 ? Sh.up : sk);
      }
      m.set(-1, -2, 4, Sh.sole); m.set(0, -2, 4, Sh.sole); m.set(1, -2, 4, Sh.sole);
    } else {
      const lace = Sh.sole, tongue = tint(Sh.up, 1.06), collar = tint(Sh.up, 0.82);
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 4; z++){
        m.set(x, -2, z, Sh.sole);
        if (z <= 3) m.set(x, -1, z, z === 3 ? Sh.sole : x !== 0 && (z === 1 || z === 2) ? (z === 1 ? Sh.sole : Sh.up) : Sh.up);   // rubber toe cap, side stripe
        if (z <= 2) m.set(x, 0, z, z === -1 ? collar : z === 1 ? lace : z === 2 ? (x === 0 ? lace : Sh.up) : x === 0 ? tongue : Sh.up);   // padded collar, criss-cross laces
      }
      m.set(0, 1, 0, tongue);                                                            // tongue
      m.set(0, -1, -2, Sh.sole); m.set(0, 0, -2, Sh.sole);                               // heel tab
    }
    return finish(m, 0, 0);
  },
};

/* which style pieces each part depends on (for the cache key) */
const DEPS = { head: ['hair', 'skin', 'face'], torso: ['top', 'skin'], pelvis: ['bottom', 'skin'], upper: ['top', 'skin', 'face'], fore: ['skin', 'face'],
  thigh: ['bottom', 'skin'], shin: ['bottom', 'skin', 'shoes'], foot: ['shoes', 'skin'] };
/* The cache is capped: the people on the street get random colours, so over a long run it would keep growing (memory
   and GPU). The least recently used parts go first and are freed; a part still on someone gets re-uploaded when drawn.
   The cap is well above what the load-time rehearsal of the first run puts in. */
const CACHE = new Map(), CACHE_MAX = 1200;
function partGeo(name, st, side = ''){
  const key = name + side + JSON.stringify(DEPS[name].map(d => st[d]));
  let g = CACHE.get(key);
  if (g){ CACHE.delete(key); CACHE.set(key, g); return g; }        // most recently used goes to the end
  g = PARTS[name](st, side); CACHE.set(key, g);
  if (CACHE.size > CACHE_MAX){ const [k0, g0] = CACHE.entries().next().value; CACHE.delete(k0); g0.dispose(); }
  return g;
}

function buildVoxelRunner(){
  const outer = new THREE.Group();
  const root = grp(outer);
  const hips = grp(root, 0, 1.0, 0);
  const spine = grp(hips, 0, 0.08, 0);
  const head = grp(spine, 0, 0.66, 0);
  const slots = [];                                       // [mesh, part name, side, y offset]
  const part = (parent, name, side = '', x = 0, y = 0, z = 0) => {
    const mesh = voxelMesh(new THREE.BufferGeometry()); mesh.position.set(x, y, z);
    parent.add(mesh); slots.push([mesh, name, side]); return mesh;
  };
  part(hips, 'pelvis'); part(spine, 'torso'); part(head, 'head');
  const arms = {}, legs = {};
  for (const side of ['R', 'L']){
    const sx = side === 'R' ? -1 : 1;
    const sh = grp(spine, sx*0.27, 0.41, 0); part(sh, 'upper', side);
    const el = grp(sh, 0, -0.3, 0); part(el, 'fore', side);
    arms[side] = {sh, el};
    const hip = grp(hips, sx*0.095, -0.06, 0); part(hip, 'thigh', side);
    const knee = grp(hip, 0, -0.44, 0); part(knee, 'shin', side);
    const ankle = grp(knee, 0, -0.42, 0); part(ankle, 'foot', side, 0, 0.012, 0);
    legs[side] = {hip, knee, ankle};
  }
  const J = {
    hipsY:[hips.position,'y'], rootRX:[root.rotation,'x'], spineX:[spine.rotation,'x'], headX:[head.rotation,'x'],
    shRx:[arms.R.sh.rotation,'x'], shRz:[arms.R.sh.rotation,'z'], elR:[arms.R.el.rotation,'x'],
    shLx:[arms.L.sh.rotation,'x'], shLz:[arms.L.sh.rotation,'z'], elL:[arms.L.el.rotation,'x'],
    hipR:[legs.R.hip.rotation,'x'], kneeR:[legs.R.knee.rotation,'x'], ankR:[legs.R.ankle.rotation,'x'],
    hipL:[legs.L.hip.rotation,'x'], kneeL:[legs.L.knee.rotation,'x'], ankL:[legs.L.ankle.rotation,'x'],
  };
  function applyStyle(st){ for (const [mesh, name, side] of slots) mesh.geometry = partGeo(name, st, side); }
  /* build a look into the cache without showing it (avoids a hitch the first time it appears mid-run) */
  function warm(st){ for (const [, name, side] of slots) partGeo(name, st, side); }
  return {outer, root, J, arms, parts: slots.map(([mesh, name, side]) => ({ mesh, name, side })), applyStyle, warm};
}

function applyPose(r, p, k){ for(const n in r.J){ const [o, ax] = r.J[n]; o[ax] += (p[n] - o[ax]) * k; } }

export { RUNNER_BASE, runnerPose, buildVoxelRunner, applyPose };
