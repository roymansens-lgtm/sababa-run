/* Shop podium: a round piece of the Tayelet promenade (the grey wave paving) with a pale kerb, and a
   drift of beach sand blown over one side. 0.1 m scenery grid, top face at y = 0. */
import { VoxelModel, voxelMesh } from '../../core/voxel.js';

const WAVE = [0x3e3e44, 0x5c5c62, 0x45454b, 0x68686e, 0x55555b];          // same bands as the wave paving texture
const KERB = [0xc9c4b8, 0xbdb8ab];
const SAND = [0xf2dcb0, 0xe8cf9e, 0xf7e6c2];

function buildPodium(){
  const m = new VoxelModel(0.1), R = 10.5;
  const band = (x, z) => WAVE[((Math.floor((x + Math.sin(z * 0.45) * 2.2 + 40) / 3)) % 5 + 5) % 5];   // flowing bands, 3 voxels wide
  for (let x = -11; x <= 11; x++) for (let z = -11; z <= 11; z++){
    const d = Math.hypot(x, z);
    if (d > R) continue;
    const kerb = d > R - 1.2;
    for (let y = -2; y <= -1; y++) m.set(x, y, z, kerb ? KERB[(x + z + y) & 1] : y === -1 ? band(x, z) : 0x4c4c52);
  }
  // sand drift over the front-left edge: deepest at the rim, thinning toward the middle, spilling to the floor
  for (let x = -13; x <= 4; x++) for (let z = -3; z <= 13; z++){
    const d = Math.hypot(x, z), a = Math.atan2(z, x);                   // drift centred at about 135 degrees (front-left)
    const along = Math.cos(a - 2.3), depth = (d - 6.5) * 0.55 * along;
    if (along < 0.35 || depth < 0.2) continue;
    const top = d <= R ? -1 : -2;                                        // on the paving, or on the stage floor beside it
    const h = Math.min(d <= R ? 2 : 3, Math.round(depth + (d > R ? 1 : 0)));
    if (d > R + 2.6 || h < 1) continue;
    for (let k = 1; k <= h; k++) m.set(x, top + k, z, SAND[(x * 3 + z + k) % 3 < 0 ? 0 : (x * 3 + z + k) % 3]);
  }
  return m.build({ jitter: 0.035 });
}
let geo = null;
const voxelPodium = () => voxelMesh(geo ??= buildPodium());
export { voxelPodium };
