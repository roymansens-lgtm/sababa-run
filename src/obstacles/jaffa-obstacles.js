/* Jaffa obstacles, voxel, built to the style guide. Each one uses exactly the random draws of the old box obstacle
   it replaces (in the same order), so the run's sequence never changes:
   - crates (jump): stacked wooden fruit crates and a small antiques crate                      2 draws (as before)
   - café set (jump): a low copper tray table with tea glasses and two low stools               0 draws
   - kilims on a line (slide): two posts, a rope, two kilims airing, swaying a little            2 draws
   - produce cart (block): a wooden cart piled with fruit, pushed by its vendor                 4 draws
   - smokers (block): two or three men chatting, cigarettes, small soft smoke puffs              1 + 4 per man
   - shesh-besh (block, new): two men at backgammon on low stools, tiny coffee cups              the smokers' draws
   - motorbike (block): a black 125 with its rider in black (also the road's motorbikes)       2 draws
   People are built with the runner's builder and face rules (jaffaLook) and baked into one mesh where they don't move. */
import * as THREE from 'three';
import { rnd } from '../core/helpers.js';
import { VoxelModel, voxelMesh, voxelLOD, mergeVoxelGeometries, seeded } from '../core/voxel.js';
import { quality } from '../core/lighting.js';
import { buildVoxelRunner, applyPose, runnerPose, RUNNER_BASE } from '../player/runner.js';
import { jaffaLook, bakePerson, buildPerson } from '../world/models/npc.js';
import { kilim } from '../world/models/stall.js';

const WOOD = [0xb8875a, 0xa9794f], WOOD_D = [0x8a6a4c, 0x7a5c40], SLAT = 0x6f5238;
const FRUIT = [[0xf08a24, 0xe27a1a], [0xc0392b, 0x9e2a22], [0xf6c445, 0xe8b030], [0x5cae5a, 0x4a9a48], [0x7a3a6a, 0x6a2e5a]];
const COPPER = [0xc8743a, 0xa95f2e], BRASS = [0xd0a64a, 0xb88d36], GLASS_TEA = 0xb8542a, CREAM = 0xf2e6cc, IRON = 0x3a3a42;
const V = 0.05;
const seedOf = (...v) => v.reduce((s, x) => (s * 31 + Math.floor(x * 1e6)) % 2147483647, 7) || 1;
const FAR = 24 * (quality === 'low' ? 0.7 : 1);                              // past this the props switch to a 0.1 m version
const meshOf = geo => geo.userData.far ? voxelLOD([[geo, 0], [geo.userData.far, FAR]]) : voxelMesh(geo);

/* a person posed and baked (with extra geometries) into one mesh; returns { geo, p } */
/* the Jaffa men in obstacles come from a fixed cast: 6 looks per pose, baked once (warmup builds them all at load,
   so a spawn never bakes anything mid-run). Returns { geo, tip } (tip = the right hand, for the cigarette smoke). */
const CAST = new Map();
function castMember(s, pose, poseKey, extras){
  const k = (s % 6) + ':' + poseKey;
  if (!CAST.has(k)){ let tip = null; const geo = bakedPerson(jaffaLook('local', 101 + (s % 6) * 7), pose, p => { tip = handAt(p, 'R'); return extras ? extras(p) : []; }); CAST.set(k, { geo, tip }); }
  return CAST.get(k);
}
function bakedPerson(look, pose, extras = () => []){
  const p = buildVoxelRunner(); p.applyStyle(look); applyPose(p, { ...RUNNER_BASE, ...pose }, 1); p.outer.updateMatrixWorld(true);
  const ex = extras(p);
  bakePerson(p);
  return mergeVoxelGeometries([p.outer.children.find(o => o.isMesh).geometry, ...ex]);
}
const handAt = (p, side) => p.arms[side].el.localToWorld(new THREE.Vector3(0, -0.36, 0.02));
const build = (fn, size = V) => { const m = new VoxelModel(size); fn(m); const g = m.build({ jitter: 0.03 }); g.userData.far = m.downsample(2).build({ greedy: true, jitter: 0.03 }); return g; };

/* ---------- crates (jump) ---------- */
function crate(m, x0, y0, z0, w, h, d, fruit){                                 // slatted crate on the 0.05 grid, fruit heaped on top
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++){
    const wall = x === 0 || x === w - 1 || z === 0 || z === d - 1 || y === 0; if (!wall) continue;
    const post = (x === 0 || x === w - 1) && (z === 0 || z === d - 1);
    m.set(x0 + x, y0 + y, z0 + z, post ? WOOD_D[0] : (y % 3 === 2 ? SLAT : WOOD[(y >> 1) & 1]));
  }
  if (fruit) for (let x = 1; x < w - 1; x++) for (let z = 1; z < d - 1; z++){
    const bump = ((x * 7 + z * 3) % 4 === 0) ? 1 : 0; for (let k = 0; k <= bump; k++) m.set(x0 + x, y0 + h - 1 + k, z0 + z, fruit[(x + z + k) & 1]);
  }
}
const CRATE_GEO = new Map();
function makeJaffaCrates(){
  const a = (rnd() * 4) | 0, b = (rnd() * 4) | 0;                                // the old crates' two draws: fruit colours
  const key = a + ':' + b;
  if (!CRATE_GEO.has(key)) CRATE_GEO.set(key, build(m => {
    crate(m, -19, 0, -6, 18, 10, 12, FRUIT[a]); crate(m, 1, 0, -6, 18, 10, 12, FRUIT[b]);   // two fruit crates side by side
    crate(m, -7, 10, -5, 14, 8, 10, FRUIT[(a + 2) % 5]);                                      // a third on top
    // a copper pot and a brass lamp leaning on the top crate: the antiques dealer's
    for (let y = 0; y < 4; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (x * x + z * z <= 5) m.set(12 + x, 10 + y, z, COPPER[(y + x) & 1]);
    m.box(-15, 10, -1, -13, 14, 1, BRASS[0]); m.set(-14, 15, 0, BRASS[1]);
  }));
  const g = new THREE.Group(); g.add(meshOf(CRATE_GEO.get(key)));
  return { mesh: g, kind: 'low', h: 1.05, len: 0.7 };
}

/* ---------- café set (jump) ---------- */
let CAFE = null;
function makeJaffaCafe(){
  CAFE ??= build(m => {
    // round copper tray table on a folding wooden stand
    for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++){ const d = x * x + z * z; if (d <= 64) m.set(x, 11, z, d > 49 ? COPPER[1] : COPPER[(x + z) & 1 ? 0 : 0]); }
    for (const [x, z] of [[-5, -5], [5, 5], [-5, 5], [5, -5]]) for (let y = 0; y <= 10; y++) m.set(x + Math.sign(x) * Math.round((10 - y) * 0.15), y, z + Math.sign(z) * Math.round((10 - y) * 0.15), WOOD_D[(y >> 1) & 1]);
    // tea glasses (red-brown tea, a sprig of mint) and a little brass teapot
    for (const [x, z] of [[-4, -2], [3, -3], [-1, 4], [4, 3]]){ m.box(x, 12, z, x, 13, z, GLASS_TEA); m.set(x, 14, z, 0xe8e8e0); }
    m.set(-4, 14, -2, 0x5cae5a);
    m.box(0, 12, -1, 2, 14, 1, BRASS[0]); m.set(3, 14, 0, BRASS[1]); m.set(1, 15, 0, BRASS[1]);
    // two low woven stools either side
    for (const sx of [-1, 1]){
      const cx = sx * 15;
      for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) m.box(cx + x, 0, z, cx + x, 6, z, WOOD_D[0]);
      m.box(cx - 3, 7, -3, cx + 3, 7, 3, (x, y, z) => ((x + z) & 1 ? 0xd8b878 : 0xc4a060));   // woven seat
    }
  });
  const g = new THREE.Group(); g.add(meshOf(CAFE));
  return { mesh: g, kind: 'low', h: 0.95, len: 0.9 };
}

/* ---------- kilims on a line (slide) ---------- */
const POST = build(m => { m.box(0, 0, 0, 1, 58, 1, (x, y) => WOOD_D[(y >> 2) & 1]); m.box(-1, 0, -1, 2, 1, 2, WOOD_D[1]); });
const ROPE = build(m => { for (let x = -21; x <= 21; x++) m.set(x, 56 - Math.round(Math.cos((x / 21) * Math.PI / 2) * 2), 0, CREAM); });
const KILIM_GEO = new Map();
function makeJaffaKilims(){
  const pa = (rnd() * 5) | 0, pb = (rnd() * 5) | 0;                              // the old rug line's two draws: which kilims
  const g = new THREE.Group();
  for (const x of [-1.05, 1.05]){ const p = meshOf(POST); p.position.x = x; g.add(p); }
  g.add(meshOf(ROPE));
  const hang = [];
  for (const [pal, x, w, h] of [[pa, -0.5, 18, 26], [pb, 0.48, 18, 24]]){
    const key = pal + ':' + w + ':' + h;
    if (!KILIM_GEO.has(key)) KILIM_GEO.set(key, build(m => { kilim(m, -w / 2, -h, w, h, 0, pal); for (let k = -w / 2; k < w / 2; k += 3) m.set(k, 0, 0, CREAM); }));   // hanging down from y = 0
    const piv = new THREE.Group(); piv.position.set(x, 2.78, 0); piv.add(meshOf(KILIM_GEO.get(key))); g.add(piv); hang.push(piv);
  }
  return { mesh: g, kind: 'high', len: 0.4, anim: t => hang.forEach((h, i) => { h.rotation.x = Math.sin(t * 1.4 + i * 1.7) * 0.07; }) };
}

/* ---------- produce cart (block) ---------- */
const CART_GEO = new Map();
function makeJaffaCart(){
  const c = (rnd() * 3) | 0;                                                     // the old cart's draw: what it carries
  const a = rnd(), b = rnd(), cc = rnd();                                       // and its vendor's three (the old cart's jogger)
  if (!CART_GEO.has(c)) CART_GEO.set(c, build(m => {
    // flat bed with side boards, two big spoked wheels, shafts the vendor pushes
    m.box(-11, 12, -17, 11, 13, 17, (x, y, z) => WOOD[(z >> 1) & 1]);
    for (const x of [-11, 11]) m.box(x, 14, -17, x, 16, 17, WOOD_D[0]);
    for (const z of [-17, 17]) m.box(-11, 14, z, 11, 16, z, WOOD_D[0]);
    for (const x of [-13, 13]) for (let y = -6; y <= 6; y++) for (let z = -6; z <= 6; z++){ const d = y * y + z * z; if (d <= 36 && (d >= 25 || y === 0 || z === 0 || d <= 1)) m.set(x, 7 + y, z, d >= 25 ? 0x2a2a30 : WOOD_D[1]); }
    for (const x of [-9, 9]) m.box(x, 13, -30, x, 14, -18, WOOD_D[0]);
    // the load: a heap of fruit (oranges / watermelons / pomegranates) with a few green tops
    const fr = [[0xf08a24, 0xe27a1a], [0x3f7d3c, 0x5cae5a], [0xc0392b, 0x9e2a22]][c];
    for (let x = -10; x <= 10; x++) for (let z = -16; z <= 16; z++){
      const hgt = 3 + Math.round(3 * Math.cos(x / 14) * Math.cos(z / 22)); for (let y = 14; y < 14 + hgt; y++) m.set(x, y, z, fr[(x + y + z) & 1]);
      if ((x * 5 + z * 3) % 11 === 0) m.set(x, 14 + hgt, z, 0x4a8a44);
    }
  }));
  const g = new THREE.Group(), cart = meshOf(CART_GEO.get(c)); cart.position.z = 0.3; g.add(cart);
  const p = buildPerson(jaffaLook('local', seedOf(a, b, cc) % 997)); p.outer.position.z = -1.05; g.add(p.outer);
  const pose = { ...RUNNER_BASE, shRx: -0.85, shLx: -0.85, elR: -0.15, elL: -0.15, spineX: 0.14 };
  const walk = t => { const ph = t * 4.5, s = Math.sin(ph), k = Math.cos(ph);
    pose.hipL = -s * 0.32; pose.hipR = s * 0.32; pose.kneeL = 0.1 + 0.35 * Math.max(0, -k); pose.kneeR = 0.1 + 0.35 * Math.max(0, k); applyPose(p, pose, 1); };
  walk(a * 6);
  return { mesh: g, kind: 'block', len: 3.0, extra: 1.0, anim: walk };
}

/* ---------- smokers (block) ---------- */
const PUFF_MAT = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false });
const PUFF_GEO = new THREE.BoxGeometry(0.07, 0.07, 0.07);
const cigarette = (p, side) => { const h = handAt(p, side); return build(m => { const x = h.x / V, y = h.y / V, z = h.z / V; m.set(x, y, z + 1, 0xf4f1ea); m.set(x, y, z + 2, 0xf4f1ea); m.set(x, y, z + 3, 0xff6a2a); }); };
const SMOKE_POSE = [
  { shRx: -1.45, elR: -2.25, shRz: 0.12, shLz: 0.1, elL: -0.2, headX: -0.05 },             // cigarette at the lips
  { shRx: -0.35, elR: -1.5, shRz: -0.05, shLx: -0.15, elL: -0.4, headX: 0.05, spineX: -0.03 },  // cigarette held out, talking
  { shLx: -0.5, elL: -1.4, shRz: -0.1, elR: -0.2, headX: 0.1 },                               // hands in conversation
];
function makeJaffaSmokers(){
  const n = rnd() < 0.5 ? 2 : 3, g = new THREE.Group(), puffs = [];               // the old smokers' draws, in order
  const spots = n === 2 ? [[-0.45, 0.1], [0.45, -0.1]] : [[-0.6, 0.2], [0.55, 0.25], [0, -0.45]];
  for (let i = 0; i < n; i++){
    const ry = (rnd() - 0.5) * 1.2 + (i === 2 ? Math.PI * 0.2 : 0), s1 = rnd(), s2 = rnd(), s3 = rnd();
    const pose = SMOKE_POSE[i % 3];
    const { geo, tip } = castMember(seedOf(s1, s2, s3), pose, 'smoke' + (i % 3), i < 2 ? p => [cigarette(p, 'R')] : null);
    const holder = new THREE.Group(); holder.position.set(spots[i][0], 0, spots[i][1]); holder.rotation.y = ry + (spots[i][0] < 0 ? 0.6 : -0.6); holder.add(meshOf(geo)); g.add(holder);
    if (i < 2) for (let k = 0; k < 3; k++){                                     // small soft puffs drifting up from the cigarette
      const pf = new THREE.Mesh(PUFF_GEO, PUFF_MAT); pf.userData.noAO = true; pf.userData.vox = true;
      pf.userData.base = tip.clone().add(new THREE.Vector3(0, 0.02, 0.15)); pf.userData.ph = k / 3 + i * 0.37; holder.add(pf); puffs.push(pf);
    }
  }
  return { mesh: g, kind: 'block', len: 1.4, anim: t => puffs.forEach(pf => {
    const k = (t * 0.4 + pf.userData.ph) % 1, b = pf.userData.base;
    pf.position.set(b.x + Math.sin(k * 5 + pf.userData.ph * 9) * 0.06, b.y + k * 0.55, b.z + k * 0.05);
    pf.scale.setScalar(k < 0.85 ? 0.5 + k * 1.3 : (1 - k) * 10);                // grow as it rises, then thin away
  }) };
}

/* ---------- shesh-besh (block, new) ---------- */
const WATCH = { spineX: 0.12, headX: 0.35, shRx: 0.3, shLx: 0.3, elR: -0.5, elL: -0.5 };
const SIT = { hipsY: 0.5, hipR: -1.5, hipL: -1.5, kneeR: 1.45, kneeL: 1.45, ankR: 0.05, ankL: 0.05, spineX: 0.14, headX: 0.32 };
const PLAY = { ...SIT, shRx: -0.75, shLx: -0.6, elR: -0.9, elL: -1.0, shRz: -0.05, shLz: 0.08 };
const BOARD = build(m => {                                                     // low table, the open board, checkers, coffee
  for (const [x, z] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) m.box(x, 0, z, x, 9, z, WOOD_D[0]);
  m.box(-7, 10, -6, 7, 10, 6, WOOD[1]);
  m.box(-6, 11, -5, 6, 11, 5, (x, y, z) => (x === 0 ? WOOD_D[1] : Math.abs(z) === 5 || Math.abs(x) === 6 ? WOOD_D[0] : 0xe8d2a8));   // board frame, hinge
  for (let x = -5; x <= 5; x++) if (x) for (const zs of [-1, 1]) for (let k = 0; k < 3; k++) m.set(x, 11, zs * (4 - k), (x + 6) % 2 ? 0x9e2a22 : 0x2a2a30);   // the points
  for (const [x, z, c] of [[-4, -3, 0xfbf5ea], [-4, -2, 0xfbf5ea], [2, 3, 0x2a2a30], [3, 3, 0x2a2a30], [-2, 2, 0xfbf5ea], [5, -3, 0x2a2a30]]) m.set(x, 12, z, c);   // checkers
  m.set(1, 12, -1, 0xfbf5ea); m.set(2, 12, 1, 0xfbf5ea);                       // dice
  for (const [x, z] of [[-7, 7], [7, -7]]){ m.set(x, 11, z, 0xfbf5ea); m.set(x, 12, z, 0x3a2418); }   // tiny coffee cups (finjan)
  m.box(8, 0, 7, 9, 3, 8, BRASS[0]); m.set(9, 4, 8, BRASS[1]); m.set(10, 3, 8, BRASS[1]);             // the coffee pot on the ground
  for (const sx of [-1, 1]){ const cx = sx * 13; for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) m.box(cx + x, 0, z, cx + x, 7, z, WOOD_D[0]); m.box(cx - 3, 8, -3, cx + 3, 8, 3, (x, y, z) => ((x + z) & 1 ? 0xd8b878 : 0xc4a060)); }   // stools
});
function makeSheshBesh(){
  const n = rnd() < 0.5 ? 2 : 3, g = new THREE.Group(), seeds = [];              // exactly the smokers' draws (the slot it shares)
  for (let i = 0; i < n; i++){ rnd(); seeds.push(seedOf(rnd(), rnd(), rnd()) % 997); }
  g.add(meshOf(BOARD));
  for (const [i, sx] of [[0, -1], [1, 1]]){
    const pose = PLAY;
    const holder = new THREE.Group(); holder.position.set(sx * 0.65, 0, 0); holder.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;   // facing each other across the board
    holder.add(meshOf(castMember(seeds[i], pose, 'sit').geo)); g.add(holder);
  }
  if (n === 3){                                                                 // a third man standing, watching the game
    const holder = new THREE.Group(); holder.position.set(0.2, 0, -0.75); holder.rotation.y = 0.2;
    holder.add(meshOf(castMember(seeds[2], WATCH, 'watch').geo)); g.add(holder);
  }
  return { mesh: g, kind: 'block', len: 1.4 };
}

/* ---------- motorbike (block; also the road's motorbikes) ---------- */
const BIKE = build(m => {                                                      // a black 125, 1.8 m long, facing +z
  const wheel = (z0, r) => { for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++){ const d = y * y + z * z; if (d <= r * r) for (const x of [-1, 0, 1]){ const c = d >= (r - 1.5) ** 2 ? 0x1e1e22 : d <= 2 ? 0x9aa0a8 : (y === 0 || z === 0 || y === z || y === -z) && x === 0 ? 0x7a828a : null; if (c !== null) m.set(x, r + y, z0 + z, c); } } };   // tyre, hub, spokes
  wheel(-12, 6); wheel(12, 6);
  m.box(-2, 8, -10, 2, 12, 8, (x, y, z) => (y === 12 ? 0x26262c : 0x16161a));      // frame / engine block
  m.box(-3, 13, -12, 3, 14, 2, 0x26262c);                                         // seat
  m.box(-3, 12, 3, 3, 16, 8, (x, y) => (y === 16 ? 0x2a2a30 : 0x16161a));        // tank
  for (let k = 0; k < 10; k++) m.box(-1, 6 + k, 12 - Math.round(k * 0.35), 1, 6 + k, 12 - Math.round(k * 0.35), 0x9aa0a8);   // front fork
  m.box(-7, 19, 9, 7, 19, 9, 0x9aa0a8); m.box(-8, 19, 9, -7, 19, 9, 0x26262c); m.box(7, 19, 9, 8, 19, 9, 0x26262c);   // bars, grips
  m.box(-1, 15, 11, 1, 17, 12, 0xfff3cc);                                         // headlight
  m.box(3, 7, -14, 3, 8, -4, 0x9aa0a8);                                           // exhaust
  m.box(-1, 11, -15, 1, 12, -13, 0xc0392b);                                       // tail light
});
const RIDE = { hipsY: 0.98, hipR: -1.35, hipL: -1.35, kneeR: 1.7, kneeL: 1.7, ankR: -0.3, ankL: -0.3, spineX: 0.35, headX: -0.25, shRx: -1.0, shLx: -1.0, elR: -0.35, elL: -0.35, shRz: -0.25, shLz: 0.25 };
const MOTO_GEO = new Map();
function motoGeo(a, b){
  const key = ((a * 3) | 0) + ':' + (b < 0.5);
  if (!MOTO_GEO.has(key)) MOTO_GEO.set(key, mergeVoxelGeometries([BIKE, bakedPerson(jaffaLook('rider', ((a * 3) | 0) * 2 + (b < 0.5 ? 1 : 0)), RIDE).translate(0, -0.24, -0.12)]));
  return MOTO_GEO.get(key);
}
function makeJaffaMotorbike(){
  const a = rnd(), b = rnd();                                                    // the old rider's two draws (skin, beard)
  const g = new THREE.Group(); g.add(meshOf(motoGeo(a, b)));
  return { mesh: g, kind: 'block', len: 1.4 };
}
function makeJaffaMotoRider(){ const m = makeJaffaMotorbike(); m.mesh.scale.setScalar(1.15); return { mesh: m.mesh, kind: 'block', len: 1.7, extra: 6 }; }

/* build every cast member and every rider at load (warmup.js), so nothing is baked during a run */
function prewarmJaffa(){
  for (let s = 0; s < 6; s++){
    SMOKE_POSE.forEach((pose, i) => castMember(s, pose, 'smoke' + i, i < 2 ? p => [cigarette(p, 'R')] : null));
    castMember(s, PLAY, 'sit'); castMember(s, WATCH, 'watch');
  }
  for (let a = 0; a < 3; a++) for (const b of [0.25, 0.75]) motoGeo(a / 3 + 0.01, b);
}
export { prewarmJaffa, castMember, PLAY, bakedPerson, SIT, BOARD, seedOf, makeJaffaCrates, makeJaffaCafe, makeJaffaKilims, makeJaffaCart, makeJaffaSmokers, makeSheshBesh, makeJaffaMotorbike, makeJaffaMotoRider };
