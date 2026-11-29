/* City bike, voxel model on the character grid (0.05 m): things characters ride or hold use the
   character grid so they match the rider. Step-through frame, mudguards, chain guard, rear rack,
   optional wicker basket. Faces +Z (riding toward the player). Origin: ground under the bottom bracket.
   One merged mesh; geometry cached per (frame colour, basket). */
import * as THREE from 'three';
import { VoxelModel, voxelMesh } from '../../core/voxel.js';

const S = 0.05;
const TIRE = 0x232326, RIM = 0xb8bcc2, SPOKE = 0x9aa3ab, DARK = 0x2a2a30, SADDLE = 0x4a2f22, GRIP = 0x2a2a30;
const WICKER = [0xc8a06a, 0xa98050], METAL = 0x8a9098;

function wheel(m, cz, cy, fat = false){
  for (let a = 0; a < 96; a++){
    const t = a / 96 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    for (const x of fat ? [-1, 0, 1] : [0]){ m.set(x, cy + s * 6.4, cz + c * 6.4, TIRE); m.set(x, cy + s * 5.6, cz + c * 5.6, TIRE); }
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

/* Delivery e-bike (food courier): fat tyres, dark frame, battery on the down tube, hub motor,
   rear rack with a big insulated delivery box (generic teal, no real brand), front lamp. */
const BOX = 0x2fb5a8, BOX_D = 0x1f8a80, BOX_L = 0x5cc9bd, EFRAME = 0x2a2d36, BATT = 0x44505c, LED = 0x9be22d, LAMP = 0xfff3c4;
function buildEbike(){
  const m = new VoxelModel(S), fd = 0x22242c;
  const RA = [-13, 7], FA = [13, 7], BB = [0, 6], ST = [-4, 16], HT = [10, 17], HB = [11, 13];
  wheel(m, RA[0], RA[1], true); wheel(m, FA[0], FA[1], true);
  for (let x = -1; x <= 1; x++) for (let y = 6; y <= 8; y++) for (let z = -14; z <= -12; z++) m.set(x, y, z, 0x3a3f47);   // hub motor
  const tube = (a, b, c = EFRAME, xs = [0]) => { for (const x of xs) m.line([x, a[1], a[0]], [x, b[1], b[0]], c); };
  tube(BB, ST, EFRAME, [0, 1]); tube(HB, BB, EFRAME, [0, 1]); tube(ST, HT, EFRAME, [0, 1]);   // chunky frame
  tube(BB, RA, fd, [-1, 1]); tube(ST, RA, fd, [-1, 1]); tube(HT, HB); tube(HB, FA, fd, [-1, 1]);
  // battery on the down tube, with a charge LED
  for (let i = 0; i <= 8; i++){ const t = i / 8, z = HB[0] + (BB[0] - HB[0]) * t, y = HB[1] + (BB[1] - HB[1]) * t + 1.5;
    for (let x = -1; x <= 1; x++) for (let dy = 0; dy <= 1; dy++) m.set(x, y + dy, z - 1, BATT); }
  m.set(1, 13, 7, LED);
  // mudguards, chainring, kickstand
  for (const [cz, cy] of [RA, FA]) for (let a = 12; a <= 168; a += 4){ const t = a * Math.PI / 180; for (const x of [-1, 0, 1]) m.set(x, cy + Math.sin(t) * 7.6, cz + Math.cos(t) * 7.6, fd); }
  for (let a = 0; a < 24; a++){ const t = a / 24 * Math.PI * 2; m.set(2, 6 + Math.sin(t) * 2, Math.cos(t) * 2, METAL); }
  m.line([1, 6, -3], [3, 0, -5], DARK);
  // seat post + saddle, stem, flat bar with grips, lamp
  tube(ST, [-5, 19], METAL);
  m.box(-1, 20, -8, 1, 20, -2, DARK); m.box(-1, 19, -8, 1, 19, -7, DARK);
  tube(HT, [9, 21], METAL);
  for (let x = -6; x <= 6; x++) m.set(x, 21, 9, x <= -5 || x >= 5 ? GRIP : DARK);
  m.box(-1, 17, 12, 0, 18, 12, LAMP); m.box(-1, 17, 11, 0, 18, 11, DARK);
  // rear rack and the delivery box (insulated bag: lid band, zip, reflective stripe)
  m.box(-4, 16, -22, 3, 16, -8, METAL); m.line([0, 16, -12], [0, 8, -13], METAL); m.line([-3, 16, -20], [-1, 8, -14], METAL); m.line([2, 16, -20], [1, 8, -14], METAL);
  for (let x = -7; x <= 6; x++) for (let y = 17; y <= 29; y++) for (let z = -23; z <= -10; z++){
    const surf = x === -7 || x === 6 || y === 17 || y === 29 || z === -23 || z === -10;
    if (!surf) continue;
    let c = BOX;
    if (y >= 27) c = BOX_D;                                              // lid
    if (y === 27) c = 0x2a2a30;                                          // zip line
    if (y === 21 && (x === -7 || x === 6 || z === -23)) c = 0xe9e1d2;   // reflective stripe
    if (y === 29 && (x === -7 || x === 6 || z === -23 || z === -10)) c = BOX_L;   // lid rim highlight
    m.set(x, y, z, c);
  }
  for (let x = -2; x <= 1; x++) for (let y = 23; y <= 25; y++) if (!((x === -2 || x === 1) && y !== 24)) m.set(x, y, -24, 0xfbf5ea);   // simple bag icon on the back
  m.box(-1, 30, -18, 0, 30, -15, 0x2a2a30);                             // handle
  return m.build();
}
let EBIKE = null;
function voxelEbike(){ if (!EBIKE) EBIKE = buildEbike(); return voxelMesh(EBIKE); }

const CACHE = new Map();
function voxelBike(frame, basket){
  const k = frame + ':' + basket;
  if (!CACHE.has(k)) CACHE.set(k, buildBike(frame, basket));
  return voxelMesh(CACHE.get(k));
}
/* where the rider's feet go round: crank centre (bottom bracket) in metres, and crank length */
const PEDAL = { z: 0.0, y: 0.33, r: 0.16 };

export { voxelBike, voxelEbike, PEDAL };
