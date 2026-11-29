/* Rothschild boulevard kiosk, voxel model, 0.1 m voxels (same rules as the lifeguard tower).
   Cream walls, green pitched roof with a slight overhang and darker green trim, a serving window with a wooden
   counter, a menu board above it, and inside: a coffee machine on the counter and a drinks fridge at the back.
   A small café set (round tables, bistro chairs) sits behind it, all inside one 2.2 m lane, plus a sandwich
   board by the front corner. Front (+Z) faces the runner. Origin: bottom centre of the kiosk. */
import * as THREE from 'three';
import { VoxelModel, voxelLOD, triCount } from '../../core/voxel.js';

const CREAM = [0xf4ecd8, 0xefe5ce], CREAM_D = 0xe2d6bc, ROOF = [0x2f8a6a, 0x379673], TRIM = 0x1f6a50, TRIM_D = 0x195a44;
const WOOD = [0xb8875a, 0xa9794f], WOOD_D = 0x8a6a4c, DARK = 0x2a2a30, INSIDE = 0x4a3f38, FLOOR = 0x6f5d4e;
const CHROME = 0x9aa3ab, CHROME_D = 0x7d868e, RED = 0xe2553b, BOARD = 0x24302a, CHALK = 0xe9e1d2, CHALK_Y = 0xf6c445;
const FRIDGE = 0xfbf5ea, GLASS = 0x5a7a92, BOTTLES = [0xe2553b, 0xf3a33a, 0x5cae5a, 0x2aa6c4, 0xf6c445];
const METAL = 0x2a3a34, SEAT = [0xb8875a, 0xa9794f], TABLE = 0xf4efe6;

/* bistro chair facing +z or -z (dir), seat 4×4, 1-voxel legs, slatted back */
function chair(m, x, z, dir){
  for (const dx of [0, 3]) for (const dz of [0, 3]) m.box(x + dx, 0, z + dz, x + dx, 3, z + dz, METAL);
  m.box(x, 4, z, x + 3, 4, z + 3, (xx, y, zz) => SEAT[(dir > 0 ? zz : xx) & 1]);
  const bz = dir > 0 ? z : z + 3;                                         // backrest on the far side from the table
  for (const dx of [0, 3]) m.box(x + dx, 5, bz, x + dx, 8, bz, METAL);
  m.box(x, 7, bz, x + 3, 8, bz, (xx, y) => (y === 8 ? METAL : SEAT[xx & 1]));
}
/* small round café table: pedestal, round top r ≈ 3.5 */
function table(m, x, z){
  m.box(x - 1, 0, z - 1, x + 1, 0, z + 1, METAL); m.box(x, 1, z, x, 6, z, METAL);
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (dx * dx + dz * dz <= 11) m.set(x + dx, 7, z + dz, Math.hypot(dx, dz) > 2.6 ? CREAM_D : TABLE);
  m.box(x - 1, 8, z, x, 8, z, 0xfbf5ea); m.set(x + 1, 8, z - 1, WOOD_D);   // coffee cups, a saucer
}

function buildKioskGeometry(){
  const m = new VoxelModel(0.1);
  const X0 = -10, X1 = 9, Z0 = -9, Z1 = 8, TOP = 25;               // 2.0 × 1.8 m, walls 2.5 m
  // floor + walls (a shell, so the window shows the inside)
  m.box(X0, 0, Z0, X1, 0, Z1, FLOOR);
  m.box(X0, 1, Z0, X1, TOP, Z1, (x, y, z) => {
    const edge = x === X0 || x === X1 || z === Z0 || z === Z1;
    if (!edge) return null;
    if (y <= 2) return CREAM_D;                                            // plinth
    if ((x === X0 || x === X1) && (z === Z0 || z === Z1)) return CREAM_D;  // corners
    return CREAM[(y >> 1) & 1];
  });
  for (const [k, v] of [...m.cells]) if (v.color === null) m.cells.delete(k);
  // serving window in the front wall, framed in dark green; wooden counter ledge outside, worktop inside
  const WY0 = 10, WY1 = 18, WX0 = -7, WX1 = 6;
  for (let x = WX0; x <= WX1; x++) for (let y = WY0; y <= WY1; y++) m.remove(x, y, Z1);
  for (let x = WX0 - 1; x <= WX1 + 1; x++){ m.set(x, WY1 + 1, Z1, TRIM); m.set(x, WY0 - 1, Z1, TRIM); }
  for (let y = WY0; y <= WY1; y++){ m.set(WX0 - 1, y, Z1, TRIM); m.set(WX1 + 1, y, Z1, TRIM); }
  m.box(WX0 - 2, WY0 - 1, Z1 + 1, WX1 + 2, WY0 - 1, Z1 + 2, (x) => WOOD[x & 1]);           // counter outside
  m.box(X0 + 1, WY0 - 1, Z1 - 3, X1 - 1, WY0 - 1, Z1 - 1, (x) => WOOD[x & 1]);           // worktop inside
  m.box(X0 + 1, 1, Z1 - 3, X1 - 1, WY0 - 2, Z1 - 3, INSIDE);                               // counter front, inside
  // inside: back wall darker, coffee machine (left), drinks fridge (right), snack shelf
  m.box(X0 + 1, 1, Z0 + 1, X1 - 1, TOP - 1, Z0 + 1, INSIDE);
  m.box(-5, WY0, Z1 - 3, -2, WY0 + 4, Z1 - 2, (x, y, z) => (y === WY0 + 4 ? CHROME_D : z === Z1 - 2 && y === WY0 + 2 ? DARK : CHROME));
  m.set(-4, WY0 + 2, Z1 - 1, CHROME_D); m.set(-3, WY0 + 3, Z1 - 1, RED);                   // group head, red light
  m.box(-4, WY0, Z1 - 1, -3, WY0, Z1 - 1, 0xfbf5ea);                                       // cup under the spout
  m.box(1, 1, Z0 + 2, 6, 18, Z0 + 5, (x, y, z) => {                                         // fridge: white frame, glass door with bottles
    if (x === 1 || x === 6 || y === 1 || y === 18 || y === 2) return FRIDGE;
    if (z !== Z0 + 5) return INSIDE;
    if (y % 4 === 3) return CHROME;                                                        // shelves
    return (y % 4 === 0 || y % 4 === 1) ? BOTTLES[(x + (y >> 2)) % 5] : GLASS;
  });
  m.box(1, 19, Z0 + 2, 6, 19, Z0 + 5, RED);                                                // fridge header
  m.box(-7, 14, Z0 + 2, -2, 14, Z0 + 3, WOOD_D);                                           // snack shelf
  for (let x = -7; x <= -2; x++) m.set(x, 15, Z0 + 2, BOTTLES[(x + 9) % 5]);
  // menu board above the window: dark green, chalk lines, yellow prices
  m.box(WX0, WY1 + 2, Z1 + 1, WX1, TOP - 1, Z1 + 1, (x, y) => {
    if (x === WX0 || x === WX1 || y === WY1 + 2 || y === TOP - 1) return TRIM;
    return (x >= WX1 - 2) ? ((y & 1) ? CHALK_Y : BOARD) : ((y & 1) && (x + y) % 5 !== 0 ? CHALK : BOARD);
  });
  // roof: overhanging eaves with dark trim, stepped pitched roof (ridge along x), ridge cap
  m.box(X0 - 2, TOP + 1, Z0 - 2, X1 + 2, TOP + 1, Z1 + 2, (x, y, z) => (z === Z0 - 2 || z === Z1 + 2 || x === X0 - 2 || x === X1 + 2 ? TRIM : ROOF[0]));
  for (const z of [Z0 - 2, Z1 + 2]) m.box(X0 - 2, TOP, z, X1 + 2, TOP, z, TRIM_D);         // fascia drops below the eaves
  for (let i = 0; i < 5; i++){
    const za = Z0 - 1 + i * 2, zb = Z1 + 1 - i * 2;
    m.box(X0 - 1, TOP + 2 + i, za, X1 + 1, TOP + 2 + i, zb, (x, y, z) => (z <= za + 1 || z >= zb - 1 ? ROOF[i & 1] : CREAM_D));
  }
  m.box(X0 - 1, TOP + 7, -1, X1 + 1, TOP + 7, 0, TRIM);                                    // ridge cap
  for (const x of [X0 - 1, X1 + 1]) for (let i = 0; i < 5; i++) m.box(x, TOP + 2 + i, Z0 - 1 + i * 2, x, TOP + 2 + i, Z1 + 1 - i * 2, TRIM);   // gable trim
  // café set behind the kiosk (inside the lane) and a sandwich board at the front corner
  table(m, -5, Z0 - 8); chair(m, -10, Z0 - 10, 1); chair(m, -3, Z0 - 13, -1);
  table(m, 5, Z0 - 9); chair(m, 1, Z0 - 7, 1); chair(m, 6, Z0 - 14, -1);
  const AZ = Z1 + 8;                                                                       // sandwich board: two boards leaning together (A-frame)
  for (let y = 0; y <= 7; y++){
    const lean = Math.floor(y / 3);
    for (let x = X1 - 2; x <= X1 + 1; x++){
      const face = (x === X1 - 2 || x === X1 + 1 || y === 7 || y === 0) ? WOOD_D : (y & 1) && x !== X1 ? CHALK : BOARD;
      m.set(x, y, AZ + 2 - lean, face); m.set(x, y, AZ - 2 + lean, WOOD_D);
    }
  }
  return { near: m.build(), far: m.downsample(2).build() };
}

let GEO = null;
function voxelKiosk(){
  if (!GEO){
    GEO = buildKioskGeometry();
    if (import.meta.env.DEV) console.info('[kiosk] triangles near/far:', triCount(GEO.near), triCount(GEO.far));
  }
  const g = new THREE.Group();
  g.add(voxelLOD([[GEO.near, 0], [GEO.far, 30]]));
  return g;
}
export { voxelKiosk };
