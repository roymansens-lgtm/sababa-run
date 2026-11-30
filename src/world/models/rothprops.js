/* Rothschild obstacles, voxel models (replacing the old café table and scaffold):
   - dog: a Canaan dog (Israel's own breed: sandy, pointed ears, tail curled over the back), 0.05 m voxels,
     4 coats; the dog walker's leash is built to run from the owner's hand to its collar
   - sandwich board: a café A-board with a chalk menu, 0.05 m voxels
   - aerial-root curtain: a low ficus limb across the path with a fringe of hanging air roots, 0.1 m wood,
     0.05 m roots, 0.2 m leaf blocks (style guide: tree canopies)
   - stroller: a pram with a hood, 0.05 m voxels, 4 fabric colours
   All built once and shared. Front (+Z) faces the runner; origin bottom centre unless noted. */
import * as THREE from 'three';
import { VoxelModel, voxelMesh, mergeVoxelGeometries, triCount } from '../../core/voxel.js';

const h3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };

/* ---------------- dog ---------------- */
// coat, light (chest, belly, paws, muzzle), dark (back, ear edges), collar
const DOGS = [
  { coat: 0xd9b98a, light: 0xf1e2c4, dark: 0xb8956a, collar: 0xd8443a },   // sandy, the classic Canaan
  { coat: 0x2c2a2e, light: 0xf2efe8, dark: 0x1e1d21, collar: 0x2aa6c4 },   // black with a white chest
  { coat: 0x9a6a44, light: 0xe8d2b4, dark: 0x7a5236, collar: 0xf3a33a },   // brown
  { coat: 0xf0e8da, light: 0xfbf7ef, dark: 0xd8cbb4, collar: 0x5cae5a },   // cream
];
const NOSE = 0x1b1a1c, EYE = 0x1b1a1c, TONGUE = 0xe86a7a;
/* side-on dog facing +x, pulling ahead (front legs reaching). Origin: between the feet. Collar at DOG_COLLAR. */
const DOG_COLLAR = new THREE.Vector3(0.3, 0.5, 0);
function buildDog(v){
  const C = DOGS[v], m = new VoxelModel(0.05);
  const coat = (x, y, z) => (y >= 9 && Math.abs(z + 0.5) < 1 ? C.dark : h3(x, y, z) < 0.12 ? C.dark : C.coat);
  // body: chest deeper than the waist, light belly
  for (let x = -5; x <= 5; x++){
    const y0 = x >= 2 ? 5 : x >= -1 ? 6 : 6, y1 = 9;
    for (let y = y0; y <= y1; y++) for (let z = -2; z <= 1; z++) m.set(x, y, z, y === y0 ? C.light : coat(x, y, z));
  }
  m.box(3, 5, -1, 5, 8, 0, C.light);                                        // white-ish chest blaze
  // legs (2×2), staggered: pulling forward
  const leg = (x, z, lean) => { for (let y = 0; y <= 5; y++){ const xx = x + Math.round(lean * (5 - y) / 5); m.box(xx, y, z, xx + 1, y, z + 1, y <= 1 ? C.light : C.coat); } };
  leg(4, -2, 1); leg(2, 0, 0); leg(-5, -2, 0); leg(-3, 0, -1);
  // neck and head, held forward and a little up
  m.box(5, 9, -2, 6, 11, 1, C.coat);
  m.box(6, 10, -2, 9, 13, 1, (x, y, z) => (y === 13 && Math.abs(z + 0.5) < 1 ? C.dark : C.coat));
  m.box(10, 10, -1, 11, 11, 0, C.light);                                    // muzzle
  m.box(12, 11, -1, 12, 11, 0, NOSE);
  m.set(10, 9, -1, TONGUE); m.set(11, 9, -1, TONGUE);                         // panting
  m.set(9, 12, -2, EYE); m.set(9, 12, 1, EYE);
  for (const z of [-2, 1]){ m.box(7, 14, z, 8, 14, z, C.coat); m.set(8, 15, z, C.dark); m.set(7, 14, z === -2 ? -1 : 0, C.light); }   // pricked ears
  // collar
  for (let y = 9; y <= 11; y++) for (let z = -2; z <= 1; z++) m.set(6, y, z, C.collar);
  m.set(6, 8, -1, 0xf6c445);                                                // tag
  // tail curled over the back
  for (const [x, y] of [[-6, 9], [-6, 10], [-6, 11], [-5, 12], [-4, 12], [-3, 11]]) m.box(x, y, -1, x, y, 0, y >= 12 ? C.light : C.coat);
  return m.build();
}

/* ---------------- leash ---------------- */
/* sagging leash between two points (in the obstacle's space), 0.05 m voxels */
function buildLeash(a, b){
  const m = new VoxelModel(0.05), n = 60, S = 1 / 0.05;
  for (let i = 0; i <= n; i++){
    const t = i / n, sag = Math.sin(t * Math.PI) * 0.09;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - sag, z = a.z + (b.z - a.z) * t;
    m.set(x * S, y * S, z * S, i < 3 ? 0x2a2a30 : 0xd8443a);                // hand loop dark, leash red
  }
  return m.build({ jitter: 0 });
}

/* ---------------- sandwich board ---------------- */
const WOOD = [0xb8875a, 0xa9794f], WOOD_D = 0x8a6a4c, SLATE = 0x26302b, SLATE_L = 0x2e3a33;
const CHALK = 0xece6da, CHALK_Y = 0xf6c445, CHALK_P = 0xff9ab0, CHALK_B = 0x9fd6e8;
// 3×5 chalk letters, rows top to bottom; "קפה" (coffee) reads right to left, so it is drawn ה פ ק
const GLYPH = {
  he:  ['###', '..#', '#.#', '#.#', '#.#'],
  pe:  ['###', '#.#', '..#', '..#', '###'],
  qof: ['###', '..#', '#.#', '#..', '#..'],
};
function buildBoard(){
  const m = new VoxelModel(0.05), W = 9, H = 19;                           // 0.95 m wide, 0.95 m tall
  // two panels leaning together: the front one faces the runner (+z), legs splayed 0.35 m apart at the foot
  for (const side of [1, -1]) for (let y = 0; y <= H; y++){
    const z = Math.round(side * (3.5 - (y / H) * 3));
    for (let x = -W; x <= W; x++){
      const frame = Math.abs(x) >= W - 1 || y >= H - 1 || y <= 2;
      if (y <= 2 && Math.abs(x) < W - 1) continue;                          // open between the legs
      m.set(x, y, z, frame ? (y >= H - 1 ? WOOD_D : WOOD[(y >> 1) & 1]) : SLATE);
    }
  }
  m.box(-2, H + 1, -1, 2, H + 1, 0, WOOD_D);                                // handle on top
  // chalk on the front panel: one voxel proud, following its lean
  const chalk = (x, y, c) => m.set(x, y, Math.round(3.5 - (y / H) * 3) + 1, c);
  const word = ['he', 'pe', 'qof'];
  word.forEach((g, i) => GLYPH[g].forEach((row, r) => [...row].forEach((ch, cx) => { if (ch === '#') chalk(-6 + i * 4 + cx, 16 - r, CHALK); })));
  for (let x = -6; x <= 5; x++) chalk(x, 10, CHALK_Y);                      // underline
  // a coffee cup with steam
  for (let x = -6; x <= -3; x++) chalk(x, 4, CHALK); for (let y = 5; y <= 7; y++){ chalk(-6, y, CHALK); chalk(-3, y, CHALK); } chalk(-2, 6, CHALK);
  for (const [x, y] of [[-5, 9], [-4, 8]]) chalk(x, y, CHALK);
  // price lines in coloured chalk
  for (const [y, c, n] of [[8, CHALK_P, 4], [6, CHALK_B, 5], [4, CHALK, 3]]) for (let x = 0; x < n; x++) chalk(x, y, c);
  for (const y of [8, 6, 4]) chalk(6, y, CHALK_Y);
  for (let x = -W + 2; x <= W - 2; x += 3) chalk(x, 3, SLATE_L);            // chalk dust smudges
  return m.build();
}

/* ---------------- aerial-root curtain ---------------- */
const BARK = [0x8a7d6e, 0x7d7163, 0x968a7a], BARK_D = 0x6b6055, AIR = [0x6f6357, 0x7d7163, 0x75695c], AIR_TIP = 0xa89a86;
const LEAF = [0x3f6b3a, 0x4f7a4a, 0x355e33, 0x45733f], LEAF_TOP = [0x5c8a50, 0x548446];
const LIMB_Y = 2.25;                                                       // limb centre height (m)
/* limb + leaves (static) and the roots (one mesh, so they can sway together). Origin: lane centre, ground.
   The limb dips low across the path from a big bough that climbs out of view on both sides, under a mass of
   canopy (3-5 m up), so it reads as the underside of the boulevard's ficus roof, not a branch on its own. */
function buildCurtain(){
  const wood = new VoxelModel(0.1), leaves = new VoxelModel(0.2), roots = new VoxelModel(0.05);
  // limb: lowest over the path, climbing steeply past the lane edges into the canopy
  const limbAt = x => LIMB_Y + 0.05 * Math.cos(x * 1.3) + (Math.abs(x) > 0.85 ? (Math.abs(x) - 0.85) ** 2 * 2.4 : 0);
  const thick = x => 1.5 + Math.abs(x) * 0.7;                              // radius in 0.1 m voxels, thicker toward the bough
  for (let xi = -24; xi <= 24; xi++){
    const x = xi / 10, cy = limbAt(x), r = thick(x);
    if (cy > 5.2) continue;
    // where the limb climbs steeply, fill whole rows so it stays solid
    const yA = Math.floor((Math.min(cy, limbAt((xi - Math.sign(xi)) / 10)) - r / 10) * 10), yB = Math.ceil((cy + r / 10) * 10);
    for (let y = yA; y <= yB; y++) for (let z = -3; z <= 3; z++){
      const cyy = Math.min(Math.max(y / 10, Math.min(cy, limbAt((xi - Math.sign(xi)) / 10))), cy), dy = y - cyy * 10;
      if (dy * dy + z * z <= r * r) wood.set(xi, y, z, dy < -r * 0.5 ? BARK_D : BARK[Math.floor(h3(xi, y, z) * 3)]);
    }
  }
  // canopy overhead: lumpy leaf clumps from the limb up, spreading wider than the lane
  for (const [cx, cy, cz, rr] of [[-1.6, 3.9, 0.1, 3.4], [-0.4, 3.3, -0.3, 3.0], [0.6, 3.5, 0.3, 3.2], [1.7, 4.0, -0.2, 3.4],
                                  [-0.9, 4.5, 0.6, 3.0], [0.9, 4.6, -0.6, 3.0], [0, 2.9, 0.5, 2.0], [-2.3, 3.2, -0.4, 2.2], [2.4, 3.3, 0.4, 2.2]]){
    const X = cx / 0.2, Y = cy / 0.2, Z = cz / 0.2;
    for (let x = Math.floor(X - rr); x <= X + rr; x++) for (let y = Math.floor(Y - rr); y <= Y + rr; y++) for (let z = Math.floor(Z - rr); z <= Z + rr; z++){
      const d = ((x - X) ** 2 + ((y - Y) * 1.5) ** 2 + (z - Z) ** 2) / (rr * rr);
      if (d <= 1 && y * 0.2 >= 2.55 && h3(x, y, z) > d * 0.6) leaves.set(x, y, z, y > Y + rr * 0.3 ? LEAF_TOP[(x + z) & 1] : LEAF[Math.floor(h3(z, x, y) * 4)]);
    }
  }
  // air roots: a fringe of strands (0.1 m wide, so they still read from a distance) from the limb's underside down
  // to 1.3-1.75 m, two staggered rows, a few braided pairs, pale tips
  let k = 0;
  for (let xi = -20; xi <= 18; xi += 3) for (const row of [-1, 1]){
    const x = xi + (row > 0 ? 1 : 0), u = h3(x, row, 3), xm = x * 0.05;
    if (u < 0.12) continue;                                                 // gaps in the fringe
    const top = Math.floor((limbAt(xm) - 0.1) / 0.05), bottom = Math.round((1.3 + h3(x, 7, row) * 0.45) / 0.05);
    const z = row * 2, c = AIR[k++ % 3];
    for (let y = top; y >= bottom; y--){
      const wob = Math.round(Math.sin(y * 0.3 + x) * 0.6), col = y - bottom < 2 ? AIR_TIP : c;
      roots.set(x + wob, y, z, col); roots.set(x + wob + 1, y, z, col);
      if (u > 0.78 && y > bottom + 5) roots.set(x + wob + 2, y, z + row, c);   // a thicker, braided strand
    }
  }
  const limb = mergeVoxelGeometries([wood.build(), leaves.build({ jitter: 0.05 })]);
  return { limb, roots: roots.build({ jitter: 0.05 }) };
}

/* ---------------- stroller ---------------- */
const FABRIC = [0x2f4a6a, 0x5f7a52, 0xc9b79a, 0x3a3a40], FRAME = 0xb9c0c7, FRAME_D = 0x7d868e, TYRE = 0x1e1e22, HUB = 0xd6d6d0, BLANKET = [0xf3c6d0, 0xbfe0f0, 0xf6e7a8, 0xfbf5ea];
/* pram facing +z (pushed from -z). Origin: ground under its middle. Handle grip at STROLLER_GRIP. */
const STROLLER_GRIP = new THREE.Vector3(0, 1.0, -0.52);
function buildStroller(v){
  const m = new VoxelModel(0.05), F = FABRIC[v], Fd = new THREE.Color(F).multiplyScalar(0.78).getHex();
  // wheels: big at the back, smaller at the front; x ±5 (outside the body)
  const wheel = (z0, y0, r, x) => { for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++){ const d = y * y + z * z; if (d <= r * r) m.set(x, y0 + y, z0 + z, d <= 1 ? HUB : d >= (r - 1.2) ** 2 ? TYRE : (y === 0 || z === 0 ? FRAME : null)); } };
  for (const x of [-5, 5]){ wheel(-6, 3, 3, x); wheel(6, 2, 2, x); }
  // chassis: axles and a side tube from the axles up to the body
  m.box(-5, 3, -6, 5, 3, -6, FRAME_D); m.box(-5, 2, 6, 5, 2, 6, FRAME_D);
  for (const x of [-4, 4]) for (let t = 0; t <= 6; t++){ m.set(x, 3 + t, -6 + Math.round(t * 0.6), FRAME); m.set(x, 2 + t, 6 - Math.round(t * 0.6), FRAME); }
  // carrycot: 0.4 wide, 0.8 long, sides 0.3 high, rounded ends
  for (let x = -4; x <= 4; x++) for (let z = -8; z <= 8; z++) for (let y = 9; y <= 15; y++){
    const inside = Math.abs(x) < 4 && Math.abs(z) < 8 && y > 9, end = Math.abs(z) >= 7 && Math.abs(x) >= 3;
    if (end && y <= 10) continue;
    if (!inside) m.set(x, y, z, y === 15 ? Fd : F);
  }
  m.box(-3, 14, -6, 3, 14, 6, BLANKET[v]);                                  // blanket at the top of the cot
  m.box(-2, 15, 3, 2, 15, 5, BLANKET[(v + 1) % 4]);                         // a little folded edge
  // hood over the back half: a quarter dome
  for (let x = -4; x <= 4; x++) for (let a = 0; a <= 8; a++){
    const ang = (a / 8) * Math.PI / 2, y = 15 + Math.round(Math.sin(ang) * 7), z = -1 - Math.round(Math.cos(ang) * 7);
    m.set(x, y, z, Math.abs(x) === 4 || a === 8 ? Fd : F);
    if (a < 8) m.set(x, y, z - 1, Math.abs(x) === 4 ? Fd : F);
  }
  for (let x = -4; x <= 4; x++) m.set(x, 22, -1, Fd);
  for (const x of [-4, 4]) for (let z = -8; z <= -1; z++){                 // the hood's side panels
    const dz = -1 - z, top = 15 + Math.round(Math.sqrt(Math.max(0, 49 - dz * dz)));
    for (let y = 15; y < top; y++) m.set(x, y, z, (y + z) % 3 === 0 ? Fd : F);
  }
  m.box(-1, 15, -6, 0, 16, -5, 0xe8c1a0); m.box(-1, 17, -6, 0, 17, -5, BLANKET[(v + 2) % 4]);   // the baby, in a little hat, peeking out
  // push bar rising behind the hood to the grip
  for (const x of [-4, 4]) for (let t = 0; t <= 8; t++) m.set(x, 14 + t, -8 - Math.round(t * 0.25), FRAME);
  m.box(-4, 20, -10, 4, 20, -10, 0x2a2a30);                                 // foam grip
  return m.build();
}

let G = null;
function geos(){
  if (G) return G;
  const curtain = buildCurtain();
  G = { dogs: DOGS.map((_, i) => buildDog(i)), board: buildBoard(), limb: curtain.limb, roots: curtain.roots,
    strollers: FABRIC.map((_, i) => buildStroller(i)), leash: null };
  if (import.meta.env.DEV) console.info('[roth props] triangles dog/board/curtain/stroller:', triCount(G.dogs[0]), triCount(G.board),
    triCount(G.limb) + triCount(G.roots), triCount(G.strollers[0]));
  return G;
}
const dogMesh = v => voxelMesh(geos().dogs[v]);
const boardMesh = () => voxelMesh(geos().board);
function curtainMeshes(){ const g = geos(); return { limb: voxelMesh(g.limb), roots: voxelMesh(g.roots) }; }
const strollerMesh = v => voxelMesh(geos().strollers[v]);
/* the leash is the same for every dog walker (same pose, same spots): built on first use */
function leashMesh(hand, collar){ const g = geos(); g.leash ??= buildLeash(hand, collar); return voxelMesh(g.leash); }

export { dogMesh, boardMesh, curtainMeshes, strollerMesh, leashMesh, DOG_COLLAR, STROLLER_GRIP, LIMB_Y, DOGS, FABRIC };
