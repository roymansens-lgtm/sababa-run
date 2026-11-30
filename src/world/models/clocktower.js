/* Jaffa clock tower (the Ottoman-era limestone tower at the entrance to old Jaffa), voxel model, 0.1 m voxels,
   greedy meshing (big flat stone faces). About 26 m tall, four storeys that step in a little each time:
   1. a plinth and a tall ground storey with a pointed-arch doorway (wooden doors, a marble plaque above)
   2. a pair of tall pointed-arch windows on each face
   3. the clock storey: a round white dial on every face, in a dressed-stone ring
   4. a crown of merlons, then a small open lantern with pointed arches, a stepped cap and a brass finial.
   Corner pilasters run up every storey; a stone cornice marks each floor. Courses show as faint bands.
   Origin: bottom centre; the doorway faces +Z (the runner). */
import * as THREE from 'three';
import { VoxelModel, voxelLOD, triCount } from '../../core/voxel.js';

const STONE = [0xe9d6ae, 0xe4cfa4, 0xedddb8], DRESSED = 0xf4e8cc, SHADE = 0xd9c39a, PLINTH = 0xcdb68c;
const DIAL = 0xf8f3e6, INK = 0x2a2a30, GLASS = 0x2b3440, DOOR = [0x6f4a30, 0x5e3e28], PLAQUE = 0xf6f1e6, IRON = 0x3a3a42, BRASS = 0xc9a24a;

/* storey: [y0, y1, half width (voxels)] */
const ST = [[0, 72, 23], [76, 134, 21], [138, 186, 19], [190, 204, 21]];
function buildClockTower(){
  const m = new VoxelModel(0.1);
  const course = (y) => STONE[[0, 1, 0, 2][Math.floor(y / 4) % 4]];          // horizontal courses only: whole rows merge (greedy)
  // the four faces of a square shell, half width r, from y0 to y1; face(u, y) may return a colour, null = carve (recess), or undefined = stone
  const shell = (y0, y1, r, face) => {
    for (let y = y0; y <= y1; y++) for (let u = -r; u <= r; u++){
      for (const [f, x, z] of [[0, u, r], [1, r, -u], [2, -u, -r], [3, -r, u]]){
        let c = face ? face(f, u, y) : undefined;
        if (c === null){ const [ix, iz] = f === 0 ? [x, z - 2] : f === 1 ? [x - 2, z] : f === 2 ? [x, z + 2] : [x + 2, z]; m.set(ix, y, iz, GLASS); continue; }
        const corner = Math.abs(u) >= r - 2;                                   // corner pilaster: dressed, standing out one voxel
        if (c === undefined) c = corner ? DRESSED : course(y);
        m.set(x, y, z, c);
        if (corner && Math.abs(u) === r - 1){ const [ox, oz] = f === 0 ? [x, z + 1] : f === 1 ? [x + 1, z] : f === 2 ? [x, z - 1] : [x - 1, z]; m.set(ox, y, oz, DRESSED); }
      }
    }
  };
  const ring = (y, r, c, out = 1) => { for (let k = 0; k <= out; k++) for (let u = -r - k; u <= r + k; u++) for (const [x, z] of [[u, r + k], [r + k, u], [u, -r - k], [-r - k, u]]) m.set(x, y, z, c); };
  const pointed = (u, y, u0, ww, y0, hh) => {                               // inside a pointed arch opening?
    if (u < u0 || u >= u0 + ww || y < y0) return false;
    if (y < y0 + hh) return true;
    const k = y - (y0 + hh) + 1, half = ww / 2, c = u0 + half - 0.5;
    return Math.abs(u - c) <= half - k * (half / (ww * 0.55)) - 0.5;
  };

  // plinth
  for (let y = 0; y <= 5; y++) ring(y, 24, y === 5 ? DRESSED : PLINTH, 0);
  // storey 1: doorway on the front, a blind arch on the other faces, plaque above the door
  shell(6, ST[0][1], ST[0][2], (f, u, y) => {
    const door = pointed(u, y, -9, 18, 6, 30);
    if (door){
      if (f === 0){ return null; }
      return SHADE;                                                          // blind arch on the other faces
    }
    if (pointed(u, y, -11, 22, 6, 31) || (y >= 6 && Math.abs(u) === 10 && y < 37)) return DRESSED;   // arch frame
    if (f === 0 && y >= 48 && y <= 58 && Math.abs(u) <= 8) return y === 48 || y === 58 || Math.abs(u) === 8 ? DRESSED : ((u + y) % 3 === 0 && y % 2 === 0 && y > 50 && y < 56 ? INK : PLAQUE);
    return undefined;
  });
  // wooden double door set back in the front arch, with a dark fanlight
  for (let y = 6; y <= 44; y++) for (let u = -9; u < 9; u++) if (pointed(u, y, -9, 18, 6, 30))
    m.set(u, y, ST[0][2] - 2, y >= 30 ? GLASS : (u === -1 || u === 0) ? DOOR[1] : (y % 6 === 0 ? DOOR[1] : DOOR[0]));
  for (const y of [18, 26]) for (const u of [-3, 2]) m.set(u, y, ST[0][2] - 1, BRASS);   // studs / handles
  ring(ST[0][1] + 1, ST[0][2], SHADE, 1); ring(ST[0][1] + 2, ST[0][2], DRESSED, 2); ring(ST[0][1] + 3, ST[0][2], DRESSED, 1);
  // storey 2: two tall pointed windows per face, little sills
  shell(ST[1][0], ST[1][1], ST[1][2], (f, u, y) => {
    for (const u0 of [-11, 4]){
      if (pointed(u, y, u0, 7, ST[1][0] + 12, 26)) return y >= ST[1][0] + 34 ? GLASS : null;
      if (pointed(u, y, u0 - 1, 9, ST[1][0] + 11, 27)) return DRESSED;
    }
    return undefined;
  });
  for (let f = 0; f < 4; f++) for (const u0 of [-11, 4]) for (let u = u0 - 1; u <= u0 + 7; u++){   // sills
    const r = ST[1][2] + 1, y = ST[1][0] + 10, [x, z] = [[u, r], [r, -u], [-u, -r], [-r, u]][f]; m.set(x, y, z, DRESSED);
  }
  ring(ST[1][1] + 1, ST[1][2], SHADE, 1); ring(ST[1][1] + 2, ST[1][2], DRESSED, 2); ring(ST[1][1] + 3, ST[1][2], DRESSED, 1);
  // storey 3: the clock faces
  const CY = ST[2][0] + 24, CR = 12;
  shell(ST[2][0], ST[2][1], ST[2][2], (f, u, y) => {
    const d = Math.hypot(u, y - CY);
    if (d <= CR + 2.2 && d > CR) return DRESSED;
    return undefined;
  });
  for (let f = 0; f < 4; f++){
    const r = ST[2][2] + 1;
    for (let y = CY - CR; y <= CY + CR; y++) for (let u = -CR; u <= CR; u++){
      const d = Math.hypot(u, y - CY); if (d > CR) continue;
      let c = d > CR - 1.2 ? INK : DIAL;
      const a = Math.atan2(y - CY, u), tick = d > CR - 3 && d <= CR - 1.2 && Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.42;
      if (tick) c = INK;
      const hand = (ang, len) => { const ux = Math.cos(ang), uy = Math.sin(ang); const t = u * ux + (y - CY) * uy, perp = Math.abs(-u * uy + (y - CY) * ux); return t >= -1 && t <= len && perp < 0.75; };
      if (hand(Math.PI * (90 - 300) / 180, 6.5) || hand(Math.PI * (90 - 60) / 180, 9.5) || d < 1.2) c = INK;   // ten past ten
      const [x, z] = [[u, r], [r, -u], [-u, -r], [-r, u]][f]; m.set(x, y, z, c);
    }
  }
  ring(ST[2][1] + 1, ST[2][2], SHADE, 1); ring(ST[2][1] + 2, ST[2][2], DRESSED, 2); ring(ST[2][1] + 3, ST[2][2], DRESSED, 2);
  // storey 4: crown of merlons round a flat roof
  for (let x = -ST[3][2]; x <= ST[3][2]; x++) for (let z = -ST[3][2]; z <= ST[3][2]; z++) m.set(x, ST[3][0], z, SHADE);
  for (let y = ST[3][0] + 1; y <= ST[3][1]; y++) for (let u = -ST[3][2]; u <= ST[3][2]; u++){
    const merlon = ((u + 100) % 8) < 5 || y <= ST[3][0] + 6;
    if (!merlon) continue;
    for (const [x, z] of [[u, ST[3][2]], [ST[3][2], u], [u, -ST[3][2]], [-ST[3][2], u]]) m.set(x, y, z, y === ST[3][1] || y === ST[3][0] + 6 ? DRESSED : course(y));
  }
  // lantern: four piers, pointed arches, a stepped cap, a finial
  const LY = ST[3][0] + 1, LR = 8;
  for (let y = LY; y <= LY + 26; y++) for (let u = -LR; u <= LR; u++){
    const open = pointed(u, y, -5, 10, LY, 14);
    for (const [x, z] of [[u, LR], [LR, u], [u, -LR], [-LR, u]]) if (!open) m.set(x, y, z, Math.abs(u) >= LR - 1 ? DRESSED : course(y));
  }
  for (let k = 0; k <= 8; k++){ const r = LR + 1 - k; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) === r || k === 8) m.set(x, LY + 27 + k, z, k === 0 ? DRESSED : SHADE); }
  m.box(0, LY + 36, 0, 0, LY + 50, 0, IRON);                               // finial rod with a brass ball
  m.box(-1, LY + 51, -1, 1, LY + 53, 1, BRASS);
  return { near: m.build({ greedy: true, jitter: 0.025, jitterBlock: 16 }), far: m.downsample(2).build({ greedy: true, jitter: 0.025, jitterBlock: 8 }),   // jitter per 1.6 m patch
           vfar: m.downsample(4).build({ greedy: true, jitter: 0 }) };
}

let GEO = null;
function voxelClockTower(lodK = 1){
  if (!GEO){
    GEO = buildClockTower();
    if (import.meta.env.DEV) console.info('[clock tower] triangles near/far/vfar:', triCount(GEO.near), triCount(GEO.far), triCount(GEO.vfar));
  }
  const g = new THREE.Group();
  g.add(voxelLOD([[GEO.near, 0], [GEO.far, 40 * lodK], [GEO.vfar, 90 * lodK]]));
  return g;
}
export { voxelClockTower, buildClockTower };
