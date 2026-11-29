/* Matkot paddle, 0.05 m grid (a held thing, like the bikes). Origin at the grip, the blade along -y,
   face in the x-y plane. Wooden rim, coloured face, taped handle. */
import * as THREE from 'three';
import { VoxelModel, voxelMesh } from '../../core/voxel.js';

const mul = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const CACHE = new Map();
function paddleGeometry(color){
  if (CACHE.has(color)) return CACHE.get(color);
  const m = new VoxelModel(0.05), wood = 0xc99a62, tape = 0x2a1d33, cy = -6;
  for (let y = -2; y <= 1; y++) m.set(0, y, 0, y === -2 ? wood : tape);          // handle
  for (let x = -3; x <= 3; x++) for (let y = cy - 3; y <= cy + 3; y++){
    const d = x * x + (y - cy) * (y - cy);
    if (d > 12.5) continue;
    m.set(x, y, 0, d > 7.5 ? wood : d < 1.5 ? mul(color, 0.82) : color);          // rim, face, a darker centre
  }
  const g = m.build({ jitter: 0.03 });
  CACHE.set(color, g); return g;
}
const voxelPaddle = color => voxelMesh(paddleGeometry(color));
const PADDLE_CENTRE = -0.275;   // local y of the blade's centre
export { voxelPaddle, PADDLE_CENTRE };
