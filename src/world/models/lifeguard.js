/* Tel Aviv lifeguard tower, voxel model. 0.1 m voxels.
   Same footprint as the original: stilts ~2.4 m, cabin 2.1 × 1.3 × 1.8 m, pyramid roof, ramp down
   toward +x (the promenade side). Origin: bottom centre under the cabin. */
import * as THREE from 'three';
import { VoxelModel, voxelLOD, triCount } from '../../core/voxel.js';

const WOOD = 0x8a6a4c, WOOD_D = 0x6f5238, DECK = [0xb8875a, 0xa9794f], WHITE = 0xfbf5ea, WHITE_D = 0xe9e1d2;
const RED = 0xe2553b, GLASS = 0x22313f, GLASS_HI = 0x5a7a92, ROOF = [0xf3a33a, 0xe58e28], ROOF_EDGE = 0xd9792a;
const BUOY = [0xff6a2a, 0xffffff], GREY = 0x9aa3ab, DARK = 0x2a2a30;

function buildLifeguardGeometry(){
  const m = new VoxelModel(0.1);
  const DECK_Y = 24, CAB_TOP = 37;

  // stilts + cross bracing
  for (const x of [-9, 8]) for (const z of [-8, 7]) m.box(x, 0, z, x + 1, DECK_Y - 1, z + 1, (x + z) & 1 ? WOOD : WOOD_D);
  for (const z of [-8, 8]){                                     // X braces on the long sides
    m.line([-8, 3, z], [8, DECK_Y - 3, z], WOOD_D); m.line([8, 3, z], [-8, DECK_Y - 3, z], WOOD_D);
  }
  for (const x of [-9, 9]){ m.line([x, 3, -7], [x, DECK_Y - 3, 7], WOOD_D); m.line([x, 3, 7], [x, DECK_Y - 3, -7], WOOD_D); }

  // deck: planks running along x, with a railing on the open front
  m.box(-12, DECK_Y - 1, -11, 12, DECK_Y, 11, (x, y, z) => DECK[(z + 20) >> 1 & 1]);
  for (let x = -12; x <= 12; x += 3) m.box(x, DECK_Y + 1, 10, x, DECK_Y + 6, 10, WOOD);
  m.box(-12, DECK_Y + 6, 10, 12, DECK_Y + 6, 10, WOOD);

  // cabin: white walls, red band at the bottom, window band all round, door on the ramp side
  m.box(-10, DECK_Y + 1, -9, 10, CAB_TOP, 8, (x, y, z) => {
    const yy = y - DECK_Y;
    if (yy <= 4) return RED;
    if (yy >= 7 && yy <= 10 && !(x === 10 && z >= -3 && z <= 3)) {                 // window band
      const corner = Math.abs(x) === 10 && (z === -9 || z === 8);
      if (corner) return WHITE;
      return yy === 10 ? GLASS_HI : GLASS;
    }
    return yy === 5 || yy === 12 ? WHITE_D : WHITE;
  });
  for (let x = -10; x <= 10; x += 5) for (const z of [-9, 8]) m.box(x, DECK_Y + 7, z, x, DECK_Y + 10, z, WHITE);   // mullions
  for (let z = -9; z <= 8; z += 6) m.box(-10, DECK_Y + 7, z, -10, DECK_Y + 10, z, WHITE);
  m.box(10, DECK_Y + 1, -2, 10, DECK_Y + 10, 2, DARK);                   // door
  m.box(10, DECK_Y + 11, -3, 10, DECK_Y + 11, 3, WHITE_D);
  for (let a = 0; a < 40; a++){                                         // lifebuoy beside the door
    const t = a / 40 * Math.PI * 2, rr = 2.6;
    m.set(11, DECK_Y + 7 + Math.sin(t) * rr, -6 + Math.cos(t) * rr, BUOY[Math.floor(a / 5) & 1]);
  }

  // roof: overhanging slab + stepped pyramid
  m.box(-13, CAB_TOP + 1, -12, 13, CAB_TOP + 1, 11, ROOF_EDGE);
  for (let i = 0; i < 6; i++){
    const w = 12 - i * 2, d = 11 - i * 2;
    m.box(-w, CAB_TOP + 2 + i, -d - 1, w, CAB_TOP + 2 + i, d, ROOF[i & 1]);
  }
  // loudspeaker on the roof edge, flag pole with a plain white lifeguard flag (safe swimming)
  m.box(11, CAB_TOP + 2, 8, 12, CAB_TOP + 4, 9, GREY); m.box(13, CAB_TOP + 3, 8, 13, CAB_TOP + 4, 9, DARK);
  const POLE_TOP = CAB_TOP + 26;
  m.box(0, CAB_TOP + 8, 0, 0, POLE_TOP, 0, GREY);
  m.set(0, POLE_TOP + 1, 0, WHITE_D);                                    // pole cap
  const fx = 1, fy = POLE_TOP - 10;
  // a soft ripple: every other column steps out of the flag plane; the fly end is a shade darker
  m.box(fx, fy, 0, fx + 14, POLE_TOP, 0, (x) => (x - fx > 11 ? WHITE_D : WHITE));
  for (let x = fx + 3; x <= fx + 14; x += 4) for (let y = fy; y <= POLE_TOP; y++)
    for (const xx of [x, x + 1]) if (xx <= fx + 14){ const c = m.get(xx, y, 0).color; m.remove(xx, y, 0); m.set(xx, y, 1, c); }

  // ramp down to +x with treads and handrails
  const RX0 = 12, RX1 = 36;
  for (let x = RX0; x <= RX1; x++){
    const y = Math.round(DECK_Y - 1 - (x - RX0) * (DECK_Y - 1) / (RX1 - RX0));
    m.box(x, Math.max(0, y - 1), -4, x, y, 4, (x & 1) ? DECK[0] : DECK[1]);
    if (x % 4 === 0) for (const z of [-5, 5]) m.box(x, y, z, x, y + 6, z, WOOD);
    for (const z of [-5, 5]) m.set(x, y + 6, z, WOOD_D);
  }
  m.box(RX1 - 1, 0, -5, RX1, 3, 5, WOOD_D);                              // footing
  return { near: m.build(), far: m.downsample(2).build() };
}

let GEO = null;
function voxelLifeguard(){
  if (!GEO){
    GEO = buildLifeguardGeometry();
    if (import.meta.env.DEV) console.info('[lifeguard] triangles near/far:', triCount(GEO.near), triCount(GEO.far));
  }
  const g = new THREE.Group();
  g.add(voxelLOD([[GEO.near, 0], [GEO.far, 30]]));
  return g;
}

export { voxelLifeguard, buildLifeguardGeometry };
