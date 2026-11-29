/* City bike, voxel model on the character grid (0.05 m): things characters ride or hold use the
   character grid so they match the rider. Step-through frame, mudguards, chain guard, rear rack,
   optional wicker basket. Faces +Z (riding toward the player). Origin: ground under the bottom bracket.
   One merged mesh; geometry cached per (frame colour, basket). */
import * as THREE from 'three';
import { VoxelModel, voxelMesh } from '../../core/voxel.js';

const S = 0.05;
const TIRE = 0x232326, RIM = 0xb8bcc2, SPOKE = 0x9aa3ab, DARK = 0x2a2a30, SADDLE = 0x4a2f22, GRIP = 0x2a2a30;
const WICKER = [0xc8a06a, 0xa98050], METAL = 0x8a9098;

function wheel(m, cz, cy){
  for (let a = 0; a < 96; a++){
    const t = a / 96 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    m.set(0, cy + s * 6.4, cz + c * 6.4, TIRE);
    m.set(0, cy + s * 5.6, cz + c * 5.6, TIRE);
    m.set(0, cy + s * 4.8, cz + c * 4.8, RIM);
  }
  for (let k = 0; k < 6; k++){                                          // a few spokes, enough to read as a wheel
    const t = k / 6 * Math.PI * 2 + 0.3;
    m.line([0, cy, cz], [0, cy + Math.sin(t) * 4.3, cz + Math.cos(t) * 4.3], SPOKE);
  }
  m.set(0, cy, cz, METAL); m.set(-1, cy, cz, METAL); m.set(1, cy, cz, METAL);
}

function buildBike(frame, basket){
  const m = new VoxelModel(S), fd = new THREE.Color(frame).multiplyScalar(0.82).getHex();
  const RA = [-11, 7], FA = [11, 7], BB = [0, 6], ST = [-4, 16], HT = [8, 17], HB = [9, 13];
  wheel(m, RA[0], RA[1]); wheel(m, FA[0], FA[1]);
  const tube = (a, b, c = frame) => m.line([0, a[1], a[0]], [0, b[1], b[0]], c);
  tube(BB, ST); tube(HB, [3, 8]); tube([3, 8], BB);                    // seat tube, low step-through tube
  tube(HB, [4, 10]); tube([4, 10], [-1, 8]);                            // second step-through tube
  tube(BB, RA, fd); tube(ST, RA, fd);                                   // chain and seat stays
  tube(HT, HB); tube(HB, FA, fd);                                       // head tube, fork
  for (const x of [-1, 1]) m.line([x, 9, 10], [x, FA[1], FA[0]], fd);
  // chain guard and chainring
  for (let z = -10; z <= 1; z++) for (let y = 6; y <= 8; y++) if (!(y === 8 && (z < -8 || z > -1))) m.set(1, y, z, frame);
  for (let a = 0; a < 24; a++){ const t = a / 24 * Math.PI * 2; m.set(1, 6 + Math.sin(t) * 2, Math.cos(t) * 2, METAL); }
  // mudguards over both wheels
  for (const [cz, cy] of [RA, FA]) for (let a = 12; a <= 168; a += 4){
    const t = a * Math.PI / 180; m.set(0, cy + Math.sin(t) * 7.4, cz + Math.cos(t) * 7.4, frame);
  }
  // seat post + saddle, rear rack
  tube(ST, [-5, 19], METAL);
  m.box(-1, 20, -8, 1, 20, -3, SADDLE); m.box(-1, 19, -8, 1, 19, -7, SADDLE);
  m.box(-1, 15, -16, 1, 15, -9, METAL); m.line([0, 15, -9], [0, 16, -4], METAL); m.line([0, 15, -15], [0, 8, -12], METAL);
  // stem, swept-back handlebar, grips, bell
  tube(HT, [8, 20], METAL);
  for (let x = -5; x <= 5; x++) m.set(x, 20, 8 - Math.round(Math.abs(x) * 0.4), METAL);
  for (const x of [-6, -5, 5, 6]) m.set(x, 20, 6, GRIP);
  m.set(3, 21, 7, RIM); m.set(-1, 18, 10, 0xfbf5ea);                    // bell, lamp
  // kickstand
  m.line([1, 6, -2], [2, 0, -4], DARK);
  // wicker basket on the front
  if (basket) for (let x = -3; x <= 3; x++) for (let y = 15; y <= 19; y++) for (let z = 10; z <= 15; z++){
    const wall = x === -3 || x === 3 || z === 10 || z === 15 || y === 15;
    if (wall) m.set(x, y, z, y === 19 ? WICKER[1] : WICKER[(x + y + z) & 1]);
  }
  return m.build();
}

const CACHE = new Map();
function voxelBike(frame, basket){
  const k = frame + ':' + basket;
  if (!CACHE.has(k)) CACHE.set(k, buildBike(frame, basket));
  return voxelMesh(CACHE.get(k));
}
/* where the rider's feet go round: crank centre (bottom bracket) in metres, and crank length */
const PEDAL = { z: 0.0, y: 0.33, r: 0.16 };

export { voxelBike, PEDAL };
