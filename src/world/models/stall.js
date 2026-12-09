/* Jaffa flea-market stall (Shuk HaPishpeshim), voxel model.
   Frame and awning on the 0.1 m scenery grid: four wooden posts, a striped canvas awning sloping down to the front
   with a scalloped valance, a plank table with a kilim draped over its front. The small things are on the 0.05 m
   character grid (style guide: what people hold), merged into the same mesh: kilims hung from the back bar,
   brass lanterns with coloured glass, copper pots and coffee pots, a gramophone, rolled and folded rugs.
   A vendor stands behind the table (an elder built with the runner's builder, baked into one mesh).
   3 variants: 0 rugs, 1 lamps, 2 antiques; each built once and shared.
   Front (+Z) faces the shopper. Origin: bottom centre. About 2.6 × 2.2 m, 2.7 m tall. */
import * as THREE from 'three';
import { VoxelModel, voxelLOD, mergeVoxelGeometries, triCount } from '../../core/voxel.js';
import { elderLook, posed, bakePerson } from './npc.js';
import { shirtColors } from '../people.js';

const WOOD = [0x8a6a4c, 0x7a5c40], WOOD_L = [0xb8875a, 0xa9794f];
const CANVAS = [[0xd8473a, 0xf2e6cc], [0x2f8f8a, 0xf2e6cc], [0xd99a2b, 0xf2e6cc], [0x5f7a52, 0xf2e6cc]];
const SPICE = [[0xd9531e, 0xc2461a], [0xf2c12e, 0xe0ae22], [0x8a3a1a, 0x7a3216], [0x5a8a3a, 0x4e7a32], [0xe8961e, 0xd8861a], [0xb8261e, 0xa62018]], BURLAP = [0xc9b088, 0xb89e76];
const BRASS = [0xd0a64a, 0xb88d36], COPPER = [0xc8743a, 0xa95f2e], CREAM = 0xf2e6cc, IRON = 0x3a3a42;
const GLASS = [0xf3a33a, 0x2fa5a0, 0xc0392b, 0x5cae5a, 0x3a6fb0];
// kilim palettes: field, border, motif A, motif B
const KILIM = [[0x9e1b1b, 0x1d3557, 0xe9c46a, 0xf2e6cc], [0x1d3557, 0x9e1b1b, 0xf2e6cc, 0xe9a23b], [0x7a1f3d, 0xe9c46a, 0x2a9d8f, 0xf2e6cc],
               [0xb5541c, 0x1f3d2b, 0xf2e6cc, 0x9e1b1b], [0x2b2d6e, 0xd98a4a, 0xf2e6cc, 0x8a1c1c]];

/* a kilim in the x-y plane at depth z (0.05 m grid): border, a column of stepped diamonds, little hooks, cream fringe */
function kilim(m, x0, y0, wv, hv, z, pal){
  const [F, B, A, C] = KILIM[pal % KILIM.length], cx = x0 + (wv - 1) / 2;
  for (let y = 0; y < hv; y++) for (let x = 0; x < wv; x++){
    const X = x0 + x, Y = y0 + y, edge = x < 2 || x >= wv - 2 || y < 2 || y >= hv - 2;
    let c = edge ? (((x + y) & 3) === 0 ? A : B) : F;
    if (!edge){
      const span = Math.floor((hv - 4) / 3), cy = y0 + 2 + span * Math.floor((y - 2) / span) + span / 2, dx = Math.abs(X - cx), dy = Math.abs(Y - cy);
      const dd = dx + dy, R = Math.min(span / 2, wv / 2 - 3);
      if (dd <= R) c = dd <= R * 0.35 ? C : (Math.round(dd) & 1 ? A : B);
      else if ((x === 3 || x === wv - 4) && (y & 1)) c = A;                   // side hooks
    }
    m.set(X, Y, z, c);
  }
  for (let x = 0; x < wv; x += 2) m.set(x0 + x, y0 - 1, z, CREAM);           // fringe
}
/* a brass lantern hanging by a chain from (x, ytop, z): cap, coloured glass body with brass ribs, finial */
function lantern(m, x, ytop, z, len, glass){
  for (let y = ytop; y > ytop - len; y--) m.set(x, y, z, IRON);
  const y0 = ytop - len;
  m.box(x - 1, y0, z - 1, x + 1, y0, z + 1, BRASS[0]); m.set(x, y0 + 1, z, BRASS[1]);
  for (let y = y0 - 4; y < y0; y++) m.box(x - 1, y, z - 1, x + 1, y, z + 1, (xx, yy, zz) => (Math.abs(xx - x) + Math.abs(zz - z) === 2 ? BRASS[1] : glass));
  m.box(x - 1, y0 - 5, z - 1, x + 1, y0 - 5, z + 1, BRASS[0]); m.set(x, y0 - 6, z, BRASS[1]);
}
const pot = (m, x, y, z, r, h, cols) => {                                    // round pot / bowl with a rim
  for (let k = 0; k < h; k++){ const rr = k === h - 1 ? r : Math.max(1, r - (k === 0 ? 1 : 0)); for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) if (dx * dx + dz * dz <= rr * rr + 1 && (k < h - 1 || dx * dx + dz * dz >= (rr - 1) ** 2)) m.set(x + dx, y + k, z + dz, cols[(k + dx) & 1]); }
};
const dallah = (m, x, y, z) => {                                             // Arab coffee pot: body, waist, lid, beak spout
  pot(m, x, y, z, 2, 3, BRASS); m.box(x - 1, y + 3, z - 1, x + 1, y + 3, z + 1, BRASS[1]); m.box(x - 1, y + 4, z - 1, x + 1, y + 5, z + 1, BRASS[0]); m.set(x, y + 6, z, BRASS[1]);
  for (let k = 0; k < 3; k++) m.set(x + 2 + k, y + 3 + k, z, BRASS[0]);
};
function gramophone(m, x, y, z){
  m.box(x - 3, y, z - 3, x + 3, y + 3, z + 3, (xx, yy) => (yy === y + 3 ? WOOD_L[0] : WOOD[(xx & 1)]));
  m.box(x - 2, y + 4, z - 2, x + 2, y + 4, z + 2, 0x26262c);                // record
  m.box(x + 2, y + 4, z + 2, x + 2, y + 7, z + 2, BRASS[1]);                 // tone arm post
  for (let k = 0; k < 7; k++){ const r = Math.floor(k / 2); for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (dx * dx + dy * dy <= r * r + r) m.set(x + 2 + dx, y + 8 + k + dy, z + 2 + k, k === 6 && dx * dx + dy * dy < r * r - 1 ? 0x3a2a20 : BRASS[(k + dx) & 1]); }   // flaring horn, dark mouth
}
function rolledRug(m, x, y, z, len, pal, upright){
  const [F, B, A] = KILIM[pal % KILIM.length];
  for (let k = 0; k < len; k++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++){
    const c = Math.abs(a) + Math.abs(b) === 2 ? null : (k % 6 < 2 ? B : (a === 0 && b === 0 ? A : F));
    if (c === null) continue;
    if (upright) m.set(x + a, y + k, z + b, c); else m.set(x + k, y + a + 1, z + b, c);
  }
}

function buildStallGeometry(v){
  const m = new VoxelModel(0.1), s = new VoxelModel(0.05), [CA, CB] = CANVAS[v % CANVAS.length];
  // posts (front 2.3 m, back 2.7 m)
  for (const [x, z, h] of [[-12, 9, 23], [12, 9, 23], [-12, -9, 27], [12, -9, 27]]) m.box(x, 0, z, x, h, z, WOOD[0]);
  m.box(-12, 24, -9, 12, 24, -9, WOOD[1]);                                    // back bar the kilims hang from
  for (const x of [-12, 12]) m.box(x, 21, -8, x, 21, 8, WOOD[1]);            // side rails
  // awning: striped canvas sloping to the front, scalloped valance
  for (let z = -11; z <= 13; z++){
    const y = Math.round(28 - (z + 11) * (5 / 24));
    for (let x = -13; x <= 13; x++) m.set(x, y, z, Math.floor((x + 13) / 3) & 1 ? CB : CA);
    if (z === 13) for (let x = -13; x <= 13; x++){ m.set(x, y - 1, z, Math.floor((x + 13) / 3) & 1 ? CB : CA); if (((x + 13) % 3) === 1) m.set(x, y - 2, z, Math.floor((x + 13) / 3) & 1 ? CB : CA); }
  }
  // plank table, legs, a kilim draped over the front edge
  m.box(-11, 8, 1, 11, 8, 8, (x) => WOOD_L[((x + 11) >> 1) & 1]);
  for (const [x, z] of [[-10, 2], [10, 2], [-10, 7], [10, 7]]) m.box(x, 0, z, x, 7, z, WOOD[0]);
  kilim(s, -20, 3, 41, 14, 18, v + 2);                                       // on the 0.05 grid: z 18 = just in front of the table edge
  // kilims hanging from the back bar
  const kw = v === 0 ? 3 : v === 3 ? 1 : 2;
  for (let i = 0; i < kw; i++){
    const wv = Math.floor(48 / kw) - 2, x0 = -24 + i * (wv + 2);
    kilim(s, x0, 12, wv, 34 - (i & 1) * 4, -17, v + i);
  }
  // goods on the table (0.05 grid: table top at y = 17)
  const T = 17;
  if (v === 0){                                                             // rugs: folded stack, rolled rugs leaning on the front posts
    for (let k = 0; k < 5; k++) s.box(-16, T + k, 4, -4, T + k, 12, KILIM[k % 5][k & 1 ? 0 : 1]);
    for (let k = 0; k < 3; k++) rolledRug(s, 0, T, 6 + k * 4, 18, k + 1, false);
    rolledRug(s, -18, 0, 24, 30, 2, true); rolledRug(s, 18, 0, 25, 26, 4, true);   // stood up against the table front
    dallah(s, 14, T, 8);
  } else if (v === 1){                                                      // lamps: lanterns hanging under the awning, more on the table
    for (let i = 0; i < 7; i++) lantern(s, -21 + i * 7, 44 - (i & 1) * 2, 16 - (i % 3) * 4, 3 + (i % 3) * 2, GLASS[i % GLASS.length]);
    for (let i = 0; i < 4; i++){ const x = -15 + i * 9; s.box(x - 1, T, 9, x + 1, T, 11, BRASS[1]); lantern(s, x, T + 9, 10, 1, GLASS[(i + 2) % GLASS.length]); }
    pot(s, 15, T, 8, 3, 2, BRASS);                                           // brass tray
  } else if (v === 3){                                                      // spices: burlap sacks rolled down, each a heaped cone of colour
    for (let i = 0; i < 6; i++){
      const cx = -15 + (i % 3) * 15, cz = i < 3 ? 6 : 14, y0 = i < 3 ? T : 0;      // three on the table, three in front on the ground
      for (let y = 0; y < 6; y++) for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) if ((Math.abs(x) === 4 || Math.abs(z) === 3) && (y < 5 || (x + z) & 1)) s.set(cx + x, y0 + y, cz + z, BURLAP[(y + x) & 1]);
      for (let k = 0; k < 4; k++){ const r = 3 - k; for (let x = -r; x <= r; x++) for (let z = -Math.min(r, 2); z <= Math.min(r, 2); z++) s.set(cx + x, y0 + 5 + k, cz + z, SPICE[i][(x + z + k) & 1]); }
      s.set(cx, y0 + 9, cz, 0xc0a060);                                       // a little brass scoop on top
    }
  } else {                                                                  // antiques: gramophone, copper pots, coffee pots, candlesticks
    gramophone(s, -12, T, 8);
    pot(s, 2, T, 6, 3, 4, COPPER); pot(s, 9, T, 10, 2, 3, COPPER);
    dallah(s, 16, T, 7); dallah(s, -3, T, 12);
    for (const x of [6, 12]) { s.box(x, T, 13, x, T + 6, 13, BRASS[0]); s.set(x, T + 7, 13, CREAM); }
    s.box(-24, 0, 14, -16, 0, 22, WOOD_L[0]);                                // a little wooden chair by the post
    for (const [x, z] of [[-24, 14], [-16, 14], [-24, 22], [-16, 22]]) s.box(x, 0, z, x, 8, z, WOOD[0]);
    s.box(-24, 9, 14, -16, 9, 22, WOOD_L[1]); s.box(-24, 10, 14, -24, 20, 22, (x, y, z) => ((y + z) & 1 ? WOOD[0] : WOOD_L[0]));
  }
  // the vendor, behind the table (built with the runner's builder; seeded, no world draws)
  const look = elderLook({ s: [0.55, 0.3, 0.75, 0.2][v], t: [0.2, 0.7, 0.45, 0.9][v], b: [0.6, 0.1, 0.35, 0.8][v] }, [0xd8d8d8, 0x3a271c, 0xbfbfbf, 0x2b1c14][v], shirtColors);
  const p = bakePerson(posed(look, 'watch'));
  p.outer.updateMatrixWorld(true);
  const vendor = p.outer.children.find(o => o.isMesh).geometry.clone().translate(1.0, 0, -0.45);
  // far: the frame at 0.2 m, the small things at 0.1 m (both one step coarser), the vendor as he is
  return { near: mergeVoxelGeometries([m.build(), s.build(), vendor]),
           far: mergeVoxelGeometries([m.downsample(2).build({ greedy: true, jitterBlock: 4 }), s.downsample(2).build({ greedy: true }), vendor]), vendorTris: vendor.index.count / 3 };
}

const GEO = [];
function voxelStall(v = 0, lodK = 1){
  if (!GEO[v]){
    GEO[v] = buildStallGeometry(v);
    if (import.meta.env.DEV) console.info(`[stall ${v}] triangles near/far (vendor):`, triCount(GEO[v].near), triCount(GEO[v].far), GEO[v].vendorTris);
  }
  const g = new THREE.Group(); g.add(voxelLOD([[GEO[v].near, 0], [GEO[v].far, 22 * lodK]]));
  return g;
}
export { voxelStall, kilim, KILIM };
