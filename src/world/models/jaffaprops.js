/* The rest of Jaffa's scenery, voxel, built to the style guide (each model one mesh, baked AO, small tonal sets):
   - bell tower (St Peter's, ochre) and minaret (the sea mosque) on the hill, 0.2 m grid
   - bakery: a stone shopfront with an arched opening, racks of ka'ak, a red awning (its Arabic sign stays a sign)
   - shisha corner: canopy, rug, low tables with hookahs, string lights, two men at shesh-besh
   - fishing boat: painted wooden hull, wheelhouse, mast, nets and buoys (4 colourways), 0.1 m grid
   - breakwater boulders: rounded grey rock clusters, 0.2 m grid
   - old Jaffa street lamp: a dark iron post with a lantern, 0.1 m grid
   Every function here uses exactly the random draws the box model it replaces made (see jaffa.js). */
import * as THREE from 'three';
import { VoxelModel, voxelMesh, voxelLOD, mergeVoxelGeometries, seeded } from '../../core/voxel.js';
import { castMember, PLAY, BOARD, seedOf } from '../../obstacles/jaffa-obstacles.js';

const h3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
const build = (size, fn, opts = {}) => { const m = new VoxelModel(size); fn(m); return { m, g: m.build({ jitter: 0.03, ...opts }) }; };
import { quality } from '../../core/lighting.js';
const LOD_K = quality === 'low' ? 0.7 : 1;                                // phones switch to the lighter versions sooner
const lodOf = (m, g, far) => voxelLOD([[g, 0], [m.downsample(2).build({ greedy: true, jitter: 0.02 }), far * LOD_K]]);

/* ---------- towers on the hill (0.2 m) ---------- */
const OCHRE = [0xd98a4a, 0xcf8042, 0xe09252], TRIM = 0xf2dfb6, STONE = [0xeed5a6, 0xe6cb98, 0xf3ddb2], GREEN = [0x2f7a4a, 0x3a8a56], BRASS = 0xc9a24a, DARK = 0x3a2a20;
function square(m, y0, y1, r, col, open){                                // a hollow square shell; open(u, y) leaves a hole
  for (let y = y0; y <= y1; y++) for (let u = -r; u <= r; u++) for (const [x, z] of [[u, r], [r, u], [u, -r], [-r, u]]){
    if (open && open(u, y)) { m.set(x * 0.8, y, z * 0.8, DARK); continue; }
    m.set(x, y, z, col(y, u));
  }
}
let BELL = null;
function voxelBellTower(){
  BELL ??= build(0.2, m => {
    const c = (y) => OCHRE[(y >> 1) % 3];
    square(m, 0, 70, 8, c);
    for (const y of [22, 47]) square(m, y, y, 9, () => TRIM);
    square(m, 71, 72, 9, () => TRIM);
    square(m, 58, 70, 8, c, (u, y) => Math.abs(u) <= 3 && y >= 59 && y <= 67 - Math.max(0, Math.abs(u) - 1));   // belfry arches
    m.box(-1, 61, -1, 1, 64, 1, BRASS);                                    // the bell
    for (let k = 0; k < 7; k++) square(m, 73 + k, 73 + k, 6 - k, () => OCHRE[k & 1]);   // stepped roof
    m.box(0, 80, 0, 0, 84, 0, DARK);
  }, { greedy: true, jitterBlock: 4 });
  return lodOf(BELL.m, BELL.g, 60);
}
let MIN = null;
function voxelMinaret(){
  MIN ??= build(0.2, m => {
    const c = (y) => STONE[(y >> 1) % 3];
    square(m, 0, 60, 5, c, (u, y) => Math.abs(u) <= 1 && [15, 31, 47].some(b => y >= b && y <= b + 4));   // small arched windows
    for (let u = -7; u <= 7; u++) for (let v = -7; v <= 7; v++) if (Math.max(Math.abs(u), Math.abs(v)) >= 5){ m.set(u, 61, v, TRIM); m.set(u, 62, v, (u + v) & 1 ? TRIM : STONE[0]); }   // balcony
    square(m, 61, 74, 4, c);
    for (let k = 0; k < 5; k++){ const r = 4 - k; for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) m.set(u, 75 + k, v, GREEN[k & 1]); }   // green cap
    m.box(0, 80, 0, 0, 84, 0, BRASS);
  }, { greedy: true, jitterBlock: 4 });
  return lodOf(MIN.m, MIN.g, 60);
}

/* ---------- bakery (0.1 m): stone front, arched opening, ka'ak racks, red awning ---------- */
const SAND = [0xe2c896, 0xd8bc86, 0xe9d2a2], SAND_D = 0xc9a978, WOOD = [0x8a5a3c, 0x7a4e34], CRUST = [0xd08a3a, 0xc27a2e], SESAME = 0xf2dfb6, RED = [0xc0392b, 0xa83226], CREAM = 0xf2e6cc;
let BAKERY = null;
function bakeryGeo(){
  BAKERY ??= build(0.1, m => {
    // the shop: 3.2 wide (z), 3.4 high, front facing +x (the promenade)
    for (let y = 0; y < 34; y++) for (let z = -16; z <= 16; z++) for (let x = -20; x <= 10; x++){
      const wall = x === 10 || x === -20 || Math.abs(z) === 16 || y === 33; if (!wall) continue;
      const course = (y >> 2) & 1, block = Math.floor((z + (course ? 3 : 0)) / 6);
      let col = y < 2 ? SAND_D : SAND[Math.floor(h3(block, y >> 2, x) * 3)];
      if (x === 10 && Math.abs(z) <= 9 && y >= 2 && y < 24 - Math.max(0, Math.abs(z) - 6) * 2){ m.set(x - 3, y, z, 0x3a2a20); continue; }   // the arch, dark inside
      if (x === 10 && Math.abs(z) <= 10 && y < 26 - Math.max(0, Math.abs(z) - 6) * 2 && y >= 2) col = 0xf0dcb4;    // dressed arch frame
      m.set(x, y, z, col);
    }
    // counter in front, ka'ak rings on four upright poles, pastries in a tray
    m.box(11, 0, -10, 18, 8, 10, (x, y, z) => (y === 8 ? WOOD[1] : WOOD[(z >> 1) & 1]));
    for (const z of [-7, -2, 3, 8]){ m.box(15, 9, z, 15, 18, z, WOOD[0]);
      for (const y of [11, 14, 17]) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a) === 2 || Math.abs(b) === 2) m.set(15 + a, y, z + b, (a + b) & 1 ? CRUST[0] : SESAME); }
    for (let k = 0; k < 6; k++) m.box(12 + (k % 2) * 3, 9, -9 + (k >> 1) * 6, 13 + (k % 2) * 3, 9, -7 + (k >> 1) * 6, [0xe8b04a, 0xc77a2a, 0xf2d27a][k % 3]);
    // red awning, striped, sloping out over the counter
    for (let x = 10; x <= 21; x++) for (let z = -17; z <= 17; z++) m.set(x, 27 - Math.round((x - 10) * 0.35), z, (z >> 1) & 1 ? RED[0] : CREAM);
  }, { greedy: true, jitterBlock: 4 });
  return BAKERY;
}
function voxelBakery(signFn){
  const B = bakeryGeo(), g = new THREE.Group(); g.add(lodOf(B.m, B.g, 22));
  signFn(g);                                                                // the Arabic shop sign (a painted board) above the arch
  return g;
}

/* ---------- shisha corner (0.1 m canopy, 0.05 m details) with two men at shesh-besh ---------- */
const CANVAS = [[0x8a3a6a, CREAM], [0x2f7a4a, CREAM], [0xc0392b, CREAM]], RUG = [0x9e1b1b, 0x1d3557, 0xe9c46a];
let SHISHA = [];
function shishaGeo(c){
  return SHISHA[c] ??= (() => {
    const m = new VoxelModel(0.1), s = new VoxelModel(0.05);
    for (const [x, z] of [[-13, -16], [13, -16], [-13, 16], [13, 16]]) m.box(x, 0, z, x, 25, z, WOOD[0]);
    for (let x = -14; x <= 14; x++) for (let z = -17; z <= 17; z++) m.set(x, 26, z, ((x + 14) >> 2) & 1 ? CANVAS[c][0] : CANVAS[c][1]);
    for (let z = -16; z <= 16; z += 4) m.set(14, 25, z, 0xf6c445);         // a string of light bulbs along the front edge
    for (let x = -11; x <= 11; x++) for (let z = -14; z <= 14; z++) m.set(x, 0, z, Math.abs(x) >= 10 || Math.abs(z) >= 13 ? RUG[2] : ((x + z) & 3) ? RUG[0] : RUG[1]);   // floor rug
    for (const z of [-9, 9]){                                                // a low table with a hookah, cushions either side
      m.box(1, 1, z - 3, 6, 3, z + 3, WOOD[1]);
      for (const sx of [-1, 1]) m.box(3 + sx * 7 - 2, 1, z - 4, 3 + sx * 7 + 2, 2, z + 4, sx < 0 ? 0x8a3a6a : 0x2a6fb0);
      s.box(6, 8, z * 2 - 1, 8, 12, z * 2 + 1, 0x2a6fb0); s.box(7, 13, z * 2, 7, 21, z * 2, BRASS); s.box(6, 22, z * 2 - 1, 8, 22, z * 2 + 1, WOOD[0]);   // hookah: base, stem, bowl
      for (let k = 0; k < 6; k++) s.set(9 + k, 14 - (k >> 1), z * 2 + k, 0x2f7a4a);                                                                     // hose
    }
    return { near: mergeVoxelGeometries([m.build({ jitter: 0.03 }), s.build({ jitter: 0.03 })]), far: m.downsample(2).build({ greedy: true, jitter: 0.02 }) };
  })();
}
function voxelShishaBar(draws){                                             // draws: the 14 the old shisha bar made
  const g = new THREE.Group(), c = Math.floor(draws[0] * 3) % 3, G = shishaGeo(c);
  g.add(voxelLOD([[G.near, 0], [G.far, 20 * LOD_K]]));                     // the people stay at every distance
  // the shesh-besh table and two players, at the back of the rug
  const board = voxelMesh(BOARD); board.position.set(-4 * 0.1 - 0.4, 0, 0); board.rotation.y = Math.PI / 2; g.add(board);
  for (const [i, sz] of [[0, -1], [1, 1]]){
    const p = voxelMesh(castMember(seedOf(draws[10 + i * 2], draws[11 + i * 2]), PLAY, 'sit').geo);
    const h = new THREE.Group(); h.position.set(-0.8, 0, sz * 0.65); h.rotation.y = sz > 0 ? Math.PI : 0; h.add(p); g.add(h);
  }
  return g;
}

/* ---------- fishing boat (0.1 m) ---------- */
const BOATCOLS = [[0x2a8fd8, 0xffffff], [0xffffff, 0x2fb5a8], [0xe2553b, 0xffffff], [0xf6c445, 0x2a6fb0]];
const BOATS = [];
function boatGeo(k){
  return BOATS[k] ??= build(0.1, m => {
    const [hull, stripe] = BOATCOLS[k];
    // the hull: 5 m long (z), widest amidships, a pointed bow at +z, rising sheer at both ends
    for (let z = -25; z <= 25; z++){
      const t = z / 25, half = Math.round(9 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t), 2.2))) * (t < -0.8 ? 0.85 : 1)), top = 7 + Math.round(Math.pow(Math.abs(t), 3) * 3);
      for (let x = -half; x <= half; x++) for (let y = 0; y <= top; y++){
        const shell = Math.abs(x) >= half - 1 || y === 0 || Math.abs(z) === 25; if (!shell && y < top - 1) continue;
        if (!shell && y === top - 1){ m.set(x, y - 2, z, 0x8a6a4c); continue; }   // deck planks inside
        m.set(x, y - (y < 1 ? 0 : 0), z, y >= top - 1 ? stripe : y <= 1 ? 0x6b4a34 : hull);
      }
    }
    // wheelhouse, mast, a pile of nets, orange buoys
    for (let x = -5; x <= 5; x++) for (let z = -12; z <= -4; z++) for (let y = 7; y <= 16; y++) if (Math.abs(x) === 5 || z === -12 || z === -4 || y === 16) m.set(x, y, z, y === 16 ? stripe : (y >= 11 && y <= 13 && Math.abs(x) < 5) ? 0x2b3440 : 0xffffff);
    m.box(0, 7, 8, 0, 34, 8, 0x8a5a3c); m.box(-5, 28, 8, 5, 28, 8, 0x8a5a3c);
    for (let x = -4; x <= 3; x++) for (let z = 12; z <= 18; z++) { const hh = 1 + ((x * 3 + z) % 3 === 0 ? 1 : 0); for (let y = 6; y < 6 + hh; y++) m.set(x, y, z, (x + z) & 1 ? 0x4a6a5a : 0x5a7a6a); }
    for (const [x, z] of [[-9, -2], [9, 4], [-9, 10]]) { m.box(x, 4, z, x, 5, z + 1, 0xf3a33a); }
  }, { greedy: true, jitterBlock: 4 });
}
function voxelBoat(draw){                                                   // the old boat's one draw: its colours
  const k = (draw * BOATCOLS.length) | 0, G = boatGeo(k);
  const g = new THREE.Group(); g.add(lodOf(G.m, G.g, 20));
  return g;
}

/* ---------- breakwater boulders (0.2 m) ---------- */
const ROCK = [0x8f8a80, 0x7d786f, 0xa29d92, 0x6e6a62];
const ROCKS = [];
function rockGeo(v){
  return ROCKS[v] ??= build(0.2, m => {
    const r = seeded(500 + v * 13);
    for (let b = 0; b < 4; b++){
      const cx = (r() - 0.5) * 10, cz = (r() - 0.5) * 8, R = 4 + r() * 4, sq = 0.65 + r() * 0.2;
      for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) for (let y = 0; y <= R * sq * 1.6; y++){
        const d = (x * x + z * z) / (R * R) + Math.pow(y / (R * sq * 1.6), 2);
        if (d <= 1 && h3(x + b, y, z) > 0.04) m.set(Math.round(cx + x), y, Math.round(cz + z), ROCK[Math.floor(h3(x, y >> 1, z) * 4)]);
      }
    }
  }, { greedy: true, jitterBlock: 3 });
}
function voxelRocks(i, w, h, d){                                            // a boulder cluster about the size of the old box
  const G = rockGeo(i % 4), g = new THREE.Group(), l = lodOf(G.m, G.g, 40);
  l.scale.setScalar(Math.max(w, d) / 3.2); g.add(l);
  return g;
}

/* ---------- old Jaffa street lamp (0.1 m) ---------- */
let LAMP = null;
function voxelLamp(){
  LAMP ??= build(0.1, m => {
    const IRON = [0x2f3a34, 0x26302b];
    m.box(-1, 0, -1, 1, 3, 1, IRON[0]); m.box(0, 4, 0, 0, 36, 0, IRON[1]);
    for (const y of [10, 24]) m.box(-1, y, -1, 1, y, 1, IRON[0]);
    m.box(0, 37, 0, 6, 37, 0, IRON[1]); m.set(6, 36, 0, IRON[1]);              // the bracket
    for (let y = 31; y <= 35; y++) for (let x = 4; x <= 8; x++) for (let z = -2; z <= 2; z++) if (x === 4 || x === 8 || Math.abs(z) === 2 || y === 35) m.set(x, y, z, (x === 4 || x === 8) && Math.abs(z) === 2 || y === 35 ? IRON[0] : 0xfff0b8);   // lantern, warm glass
    m.box(5, 36, -1, 7, 36, 1, IRON[0]);
  });
  const g = new THREE.Group(); g.add(voxelMesh(LAMP.g));
  return g;
}

export { voxelBellTower, voxelMinaret, voxelBakery, voxelShishaBar, voxelBoat, voxelRocks, voxelLamp };
