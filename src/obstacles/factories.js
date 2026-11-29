import * as THREE from 'three';
import { M, box, put, grp, canvasTex, rnd } from '../core/helpers.js';
import { person, paddle, skinTones, shirtColors } from '../world/people.js';
import { ficusBark, ficusLeaf, leafGeo, rothKiosk } from '../world/rothschild.js';
import { rug } from '../world/jaffa.js';
import { makeMotorbike } from '../world/traffic.js';
import { buildPerson, joggerLook, cyclistLook } from '../world/models/npc.js';
import { voxelBike, PEDAL } from '../world/models/bike.js';
import { runnerPose, applyPose, RUNNER_BASE } from '../player/runner.js';

/* rider on the city bike: seat position and the riding pose (leaning in, hands on the grips) */
const RIDER = { y: 0.12, z: -0.25 };
const RIDE_POSE = { spineX: 0.4, headX: -0.3, shRx: -1.0, shLx: -1.0, shRz: -0.08, shLz: 0.08, elR: -0.25, elL: -0.25 };
/* two-bone leg IK in the side plane: target (dz forward, dy up) relative to the hip joint -> joint angles
   in the runner rig's convention (hip/knee/ankle rotations about x) */
function legIK(dz, dy){
  const L1 = 0.44, L2 = 0.42, d = Math.min(Math.hypot(dz, dy), L1 + L2 - 0.005);
  const al = Math.atan2(dz, -dy), be = Math.acos(Math.min(1, (L1*L1 + d*d - L2*L2) / (2*L1*d)));
  const p1 = al + be, kz = L1*Math.sin(p1), ky = -L1*Math.cos(p1);
  const p2 = Math.atan2(dz - kz, -(dy - ky));
  return { hip: -p1, knee: p1 - p2, ankle: p2 };
}

/* ================= obstacles ================= */
// kinds: 'low' = jump it (h = clearance), 'high' = slide under, 'block' = change lane
// shared-scooter look: white body, neon-green accents
const scWhite = M(0xf7f7f4, 0.5), scLime = M(0x9be22d, 0.45), scTire = M(0x232326, 0.8);
function makeScooter(){
  const g = new THREE.Group();
  const deck = put(g, box(1.3, 0.09, 0.24, scWhite), 0, 0.14, 0); deck.rotation.z = 0.05;
  put(g, box(1.0, 0.02, 0.25, scLime), 0, 0.19, 0);
  for(const x of [-0.6, 0.6]){
    const w = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14), scTire), x, 0.13, 0); w.rotation.x = Math.PI/2;
    put(g, box(0.3, 0.03, 0.1, scLime), x, 0.27, 0);
  }
  const stem = put(g, box(0.07, 0.07, 0.95, scWhite), 0.62, 0.12, 0.45); stem.rotation.y = 0.15;
  put(g, box(0.5, 0.05, 0.05, scTire), 0.7, 0.12, 0.92);
  put(g, box(0.12, 0.08, 0.1, scLime), 0.68, 0.14, 0.86);
  return {mesh:g, kind:'low', h:0.5, len:0.6};
}
// someone riding a shared scooter toward you
function makeScooterRider(){
  const g = new THREE.Group();
  put(g, box(0.24, 0.09, 1.1, scWhite), 0, 0.16, 0);
  put(g, box(0.25, 0.02, 0.8, scLime), 0, 0.21, 0);
  for(const z of [-0.5, 0.5]){ const w = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), scTire), 0, 0.12, z); w.rotation.z = Math.PI/2; }
  put(g, box(0.07, 1.05, 0.07, scWhite), 0, 0.68, 0.52);
  put(g, box(0.5, 0.05, 0.05, scTire), 0, 1.2, 0.52);
  const skinM = M([0xb87a52, 0xd9a07a, 0x8f5a3c, 0xe8c1a0][(rnd()*4)|0], 0.65), shirt = M(shirtColors[(rnd()*6)|0], 0.8), pants = M(0x2a2a30, 0.8);
  for(const sx of [-1, 1]) put(g, box(0.13, 0.82, 0.13, pants), sx*0.09, 0.62, sx*0.12);
  put(g, box(0.36, 0.5, 0.22, shirt), 0, 1.3, 0.05).rotation.x = 0.12;
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), skinM), 0, 1.7, 0.1);
  for(const sx of [-1, 1]){ const a = put(g, box(0.09, 0.09, 0.48, skinM), sx*0.2, 1.38, 0.3); a.rotation.x = 0.35; }
  return {mesh:g, kind:'block', len:1.1, extra:4};
}
function makeLounger(){
  const g = new THREE.Group(), wood = M(0xb8875a), cloth = M([0x2fb5a8, 0xf3a33a, 0xe2553b][(rnd()*3)|0], 0.9);
  for(const x of [-0.75, 0.75]) for(const z of [-0.35, 0.35]) put(g, box(0.06, 0.4, 0.06, wood), x, 0.2, z);
  put(g, box(1.8, 0.08, 0.8, wood), 0, 0.42, 0);
  put(g, box(1.7, 0.06, 0.7, cloth), 0, 0.48, 0);
  const back = put(g, box(0.06, 0.62, 0.72, cloth), 0.78, 0.72, 0); back.rotation.z = -0.4;
  return {mesh:g, kind:'low', h:0.95, len:0.8};
}
// matkot rally across the lane: slide under the ball
function makeMatkot(){
  const g = new THREE.Group();
  const a = person({bare: rnd() < 0.5}), b = person({bare: rnd() < 0.5});
  a.g.position.set(-0.95, 0, 0); a.g.rotation.y = Math.PI/2;
  b.g.position.set(0.95, 0, 0); b.g.rotation.y = -Math.PI/2;
  g.add(a.g); g.add(b.g);
  a.armR.rotation.x = -1.9; b.armR.rotation.x = -1.9;
  paddle(a.armR, 0x2aa6c4); paddle(b.armR, 0xe2553b);
  const ball = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 9), M(0xf6e05a, 0.5)), 0, 1.5, 0);
  const trail = put(g, box(1.6, 0.05, 0.05, new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.45})), 0, 1.5, 0);
  return {mesh:g, kind:'high', len:0.4, anim:(t) => {
    const k = Math.sin(t*4.5);
    ball.position.x = k*0.82; ball.position.y = 1.5 + (1 - k*k)*0.18;
    a.armR.rotation.z = Math.max(0, -k)*0.6; b.armR.rotation.z = -Math.max(0, k)*0.6;
    trail.material.opacity = 0.3 + Math.abs(k)*0.2;
  }};
}
// Rothschild: café table + chairs (jump)
function makeCafe(){
  const g = new THREE.Group(), dark = M(0x2a2a30, 0.6), top = M(0xf4efe6, 0.5);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18), top), 0, 0.75, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), dark), 0, 0.37, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 14), dark), 0, 0.02, 0);
  for(const sx of [-1, 1]){
    const c = grp(g, sx*0.7, 0, 0);
    put(c, box(0.42, 0.05, 0.42, M(0xe2553b, 0.6)), 0, 0.46, 0);
    for(const [a, b] of [[-0.18,-0.18],[0.18,-0.18],[-0.18,0.18],[0.18,0.18]]) put(c, box(0.04, 0.46, 0.04, dark), a, 0.23, b);
    put(c, box(0.04, 0.42, 0.42, dark), sx*0.2, 0.7, 0);
  }
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 10), M(0xffffff, 0.4)), 0.12, 0.83, 0.05);
  return {mesh:g, kind:'low', h:0.95, len:0.9};
}
// Rothschild: low ficus branch across the lane (slide)
function makeBranch(){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.2, 8), ficusBark), 1.15, 1.6, 0);
  const br = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.5, 8), ficusBark), 0, 1.55, 0); br.rotation.z = Math.PI/2 + 0.06;
  for(let k=0;k<4;k++){ const c = put(g, new THREE.Mesh(leafGeo, ficusLeaf[k%3]), -0.9 + k*0.6, 1.95 + rnd()*0.2, (rnd()-0.5)*0.4); c.scale.setScalar(0.45 + rnd()*0.2); }
  for(let k=0;k<3;k++) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), ficusBark), -0.6 + k*0.5, 1.25, 0);
  return {mesh:g, kind:'high', len:0.5};
}
// a cyclist on a city bike, riding toward you (voxel bike + voxel rider, pedalling)
function makeCyclist(){
  const frame = [0x2aa6c4, 0xe35d9b, 0xf6c445, 0x2a2b30, 0x5cae5a][(rnd()*5)|0];   // same draws, same order as before
  const basket = rnd() < 0.5, a = rnd(), b = rnd();
  const g = new THREE.Group();
  g.add(voxelBike(frame, basket));
  const p = buildPerson(cyclistLook(a, b, shirtColors));
  p.outer.position.set(0, RIDER.y, RIDER.z); g.add(p.outer);
  const pose = { ...RUNNER_BASE, ...RIDE_POSE };
  const pedal = t => {
    for (const [side, ph] of [['L', 0], ['R', Math.PI]]){
      const q = t * 9 + ph, L = legIK(PEDAL.z - Math.cos(q) * PEDAL.r - RIDER.z, PEDAL.y + 0.07 + Math.sin(q) * PEDAL.r - (RIDER.y + 0.94));
      pose['hip' + side] = L.hip; pose['knee' + side] = L.knee; pose['ank' + side] = L.ankle;
    }
    applyPose(p, pose, 1);
  };
  pedal(0);
  return {mesh:g, kind:'block', len:1.6, extra:5, anim: pedal};
}
// pétanque players with their steel balls
function makePetanque(){
  const g = new THREE.Group();
  const a = person({hair:0xd8d8d8}), b = person({hair:0xbfbfbf});
  a.g.position.set(-0.45, 0, 0.2); a.g.rotation.y = 0.5; a.g.rotation.x = 0.25; a.armR.rotation.x = -0.9;
  b.g.position.set(0.5, 0, -0.3); b.g.rotation.y = -0.4; g.add(a.g); g.add(b.g);
  const steel = M(0xb8bcc2, 0.25, 0.9);
  for(const [x, z] of [[-0.2, 0.7], [0.15, 0.85], [0.35, 0.55], [0.0, 1.0]]) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), steel), x, 0.06, z);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xd9a050, 0.7)), 0.05, 0.03, 0.75);
  return {mesh:g, kind:'block', len:1.5};
}
// construction scaffold across the lane (slide)
function makeWorksite(){
  const g = new THREE.Group(), pipe = M(0xa9adb3, 0.4, 0.6), orange = M(0xff7a1a, 0.7);
  const meshTex = canvasTex(128, 32, c => { c.fillStyle = '#ff7a1a'; c.fillRect(0,0,128,32); c.fillStyle = 'rgba(0,0,0,.18)'; for(let x=0;x<128;x+=8) c.fillRect(x,0,3,32); for(let y=0;y<32;y+=8) c.fillRect(0,y,128,2); c.fillStyle='#fff'; c.fillRect(0,0,128,3); c.fillRect(0,29,128,3); });
  for(const x of [-1.0, 1.0]){ put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), pipe), x, 1.4, 0); put(g, box(0.3, 0.05, 0.3, pipe), x, 0.03, 0); }
  for(const y of [1.36, 2.6]){ const h = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), pipe), 0, y, 0); h.rotation.z = Math.PI/2; }
  put(g, box(2.0, 0.52, 0.03, new THREE.MeshStandardMaterial({map:meshTex, roughness:0.8})), 0, 1.66, 0.02);
  const sign = put(g, box(0.42, 0.42, 0.03, M(0xf6c445, 0.6)), 0, 2.2, 0.03); sign.rotation.z = Math.PI/4;
  for(const x of [-0.75, 0.75]){ put(g, new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 12), orange), x, 0.22, 0.35); put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.08, 12), M(0xffffff, 0.6)), x, 0.24, 0.35); }
  return {mesh:g, kind:'high', len:0.5};
}
function makeJogger(avoid){
  const a = rnd(), b = rnd(), c = rnd();                       // same three draws as the old jogger (skin, shirt, cap)
  const g = new THREE.Group(), p = buildPerson(joggerLook(a, b, c, shirtColors, avoid));
  g.add(p.outer); g.userData.person = p;
  const run = t => applyPose(p, runnerPose('run', t * 11, 0), 1);
  run(a * 6);
  return {mesh:g, kind:'block', len:0.6, extra:2.5, anim: run};
}
// Jaffa: stacked crates of fruit and antiques (jump)
function makeCrates(){
  const g = new THREE.Group(), wood = M(0xb8875a, 0.9);
  for(const [x, w] of [[-0.45, 0.8], [0.45, 0.8]]){
    put(g, box(w, 0.55, 0.6, wood), x, 0.28, 0);
    const c = [0xf3a33a, 0xe2553b, 0x3fbf4a, 0xf6c445][(rnd()*4)|0];
    for(let k=0;k<4;k++) put(g, box(0.16, 0.16, 0.16, M(c, 0.6)), x - 0.24 + (k%2)*0.3, 0.62, -0.12 + (k>>1)*0.24);
  }
  put(g, box(0.7, 0.4, 0.55, wood), 0, 0.82, 0);
  return {mesh:g, kind:'low', h:1.05, len:0.7};
}
// Jaffa: a line of rugs hung across the lane to air (slide)
function makeRugLine(){
  const g = new THREE.Group(), wood = M(0x7a5a3a, 0.9);
  for(const x of [-1.05, 1.05]) put(g, box(0.12, 2.9, 0.12, wood), x, 1.45, 0);
  put(g, box(2.2, 0.06, 0.06, M(0xf2dfb6, 0.8)), 0, 2.8, 0);
  rug(g, -0.48, 2.15, 0, 0.9, 1.25, Math.PI/2); rug(g, 0.48, 2.2, 0, 0.9, 1.15, Math.PI/2);
  return {mesh:g, kind:'high', len:0.4};
}
// Jaffa: a wooden market cart pushed toward you (change lane)
function makeCart(){
  const g = new THREE.Group(), wood = M(0x8a5a3c, 0.9), dark = M(0x2a2a30, 0.7);
  put(g, box(1.2, 0.5, 1.8, wood), 0, 0.75, 0);
  for(const sx of [-1, 1]) for(const z of [-0.6, 0.6]) put(g, box(0.1, 0.5, 0.5, dark), sx*0.65, 0.3, z);
  for(const sx of [-1, 1]) put(g, box(0.06, 0.06, 0.9, wood), sx*0.45, 0.9, 1.3);
  const c = [[0xf3a33a, 0xe2553b], [0x3fbf4a, 0xf6c445], [0xc0392b, 0xf2dfb6]][(rnd()*3)|0];
  for(let k=0;k<9;k++) put(g, box(0.28, 0.28, 0.28, M(c[k%2], 0.6)), -0.35 + (k%3)*0.35, 1.15 + (k>5 ? 0.25 : 0), -0.5 + ((k/3)|0)*0.5);
  const j = makeJogger(); j.mesh.position.set(0, 0, -1.4); g.add(j.mesh);
  return {mesh:g, kind:'block', len:3.0, extra:1.0, anim:(t) => j.anim(t*0.5)};
}
// a running club: 2–3 joggers together in one lane
function makeJoggerGroup(){
  const g = new THREE.Group(), n = rnd() < 0.5 ? 2 : 3, members = [], shirts = new Set();
  const spots = n === 2 ? [[-0.42, 0.3], [0.42, -0.3]] : [[-0.5, 0.5], [0.5, 0.3], [0, -0.6]];
  for(let i=0;i<n;i++){ const j = makeJogger(shirts); j.mesh.position.set(spots[i][0], 0, spots[i][1]); g.add(j.mesh); members.push({j, off: rnd()*6}); }
  return {mesh:g, kind:'block', len:1.9, extra:2.5, anim:(t) => members.forEach(m => m.j.anim(t + m.off))};
}
function makeEbike(){
  const g = new THREE.Group(), dark = M(0x2a1d33, 0.5), tealM = M(0x2fb5a8, 0.7);
  for(const z of [-0.65, 0.65]){
    const w = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 20), dark), 0, 0.37, z); w.rotation.y = Math.PI/2;
  }
  const frame = put(g, box(0.07, 0.07, 1.25, dark), 0, 0.68, 0); frame.rotation.x = 0.1;
  put(g, box(0.07, 0.6, 0.07, dark), 0, 0.75, 0.62);
  put(g, box(0.6, 0.05, 0.05, dark), 0, 1.05, 0.58);
  put(g, box(0.18, 0.28, 0.4, M(0x44505c, 0.5)), 0, 0.55, 0.0);                           // battery
  put(g, box(0.72, 0.62, 0.62, tealM), 0, 1.25, -0.72);                                   // delivery box
  put(g, box(0.73, 0.1, 0.63, M(0x1f8a80, 0.7)), 0, 1.4, -0.72);
  const rider = grp(g, 0, 0.95, -0.15);
  put(rider, box(0.36, 0.55, 0.26, M(shirtColors[(rnd()*6)|0], 0.8)), 0, 0.42, 0.1).rotation.x = 0.35;
  put(rider, new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), M(0xfbf5ea, 0.4)), 0, 0.85, 0.3);   // helmet
  for(const sx of [-1, 1]){
    const arm = put(rider, box(0.09, 0.09, 0.5, M(0xb87a52, 0.65)), sx*0.2, 0.55, 0.42); arm.rotation.x = 0.4;
    const thigh = put(rider, box(0.13, 0.13, 0.45, M(0x2a1d33, 0.8)), sx*0.12, 0.05, 0.2);
    put(rider, box(0.11, 0.5, 0.11, M(0x2a1d33, 0.8)), sx*0.12, -0.2, 0.42);
  }
  put(g, box(0.18, 0.1, 0.05, new THREE.MeshBasicMaterial({color:0xfff3c4})), 0, 0.95, 0.66);
  return {mesh:g, kind:'block', len:1.8, extra:5};
}
function makeKioskObstacle(){ const k = rothKiosk(); k.scale.set(0.85, 1, 0.85); return {mesh:k, kind:'block', len:2.0}; }
// Jaffa: a group hanging out and smoking in your lane (change lane)
const smokeMat = new THREE.MeshBasicMaterial({color:0xe8eef2, transparent:true, opacity:.55, depthWrite:false});
function makeSmokers(){
  const g = new THREE.Group(), n = rnd() < 0.5 ? 2 : 3, puffs = [];
  const spots = n === 2 ? [[-0.45, 0.1], [0.45, -0.1]] : [[-0.6, 0.2], [0.55, 0.25], [0, -0.45]];
  for(let i=0;i<n;i++){
    const p = grp(g, spots[i][0], 0, spots[i][1]); p.rotation.y = (rnd()-0.5)*1.2 + (i===2 ? Math.PI*0.2 : 0);
    const skinM = M([0xb87a52, 0xc98f62, 0x9a6440, 0xd9a07a][(rnd()*4)|0], 0.8), top = M([0x161618, 0xf2f2ef, 0x2a3a5a, 0x6b4429, 0x2f5a3a][(rnd()*5)|0], 0.85), pants = M([0x1e1e22, 0x3a4a6a, 0x5a5048][(rnd()*3)|0], 0.85);
    for(const sx of [-1, 1]){ put(p, box(0.14, 0.86, 0.14, pants), sx*0.09, 0.43, 0); put(p, box(0.15, 0.1, 0.24, M(0x1a1a1d, 0.7)), sx*0.09, 0.05, 0.04); }
    put(p, box(0.38, 0.52, 0.24, top), 0, 1.12, 0);
    put(p, box(0.12, 0.08, 0.12, skinM), 0, 1.42, 0);
    put(p, box(0.26, 0.26, 0.26, skinM), 0, 1.58, 0);
    put(p, box(0.28, 0.1, 0.28, M(0x161210, 0.8)), 0, 1.73, -0.01);
    put(p, box(0.04, 0.05, 0.02, M(0x161210, 0.6)), -0.06, 1.6, 0.13); put(p, box(0.04, 0.05, 0.02, M(0x161210, 0.6)), 0.06, 1.6, 0.13);
    put(p, box(0.1, 0.5, 0.1, skinM), -0.24, 1.1, 0);                                  // relaxed arm
    const arm = grp(p, 0.24, 1.32, 0); arm.rotation.x = -1.9; arm.rotation.z = 0.35;  // arm up, hand to mouth
    put(arm, box(0.1, 0.42, 0.1, skinM), 0, -0.2, 0);
    const tip = grp(arm, 0, -0.43, 0.02);
    put(tip, box(0.03, 0.03, 0.12, M(0xffffff, 0.6)), 0, 0, 0.06);
    put(tip, box(0.035, 0.035, 0.03, new THREE.MeshBasicMaterial({color:0xff6a2a})), 0, 0, 0.13);
    for(let k=0;k<3;k++){ const pf = put(g, box(0.12, 0.12, 0.12, smokeMat), spots[i][0] + 0.12, 1.8, spots[i][1]); pf.userData.ph = k/3 + i*0.37; pf.userData.x0 = spots[i][0] + 0.12; puffs.push(pf); }
  }
  return {mesh:g, kind:'block', len:1.4, anim:(t) => puffs.forEach(pf => {
    const k = (t*0.45 + pf.userData.ph) % 1;
    pf.position.y = 1.75 + k*1.1; pf.position.x = pf.userData.x0 + Math.sin(k*6 + pf.userData.ph*9)*0.12;
    pf.scale.setScalar(0.6 + k*1.6);
  })};
}
// Jaffa: a black motorbike riding at you down your lane (change lane)
function makeMotoRider(){ const m = makeMotorbike(); m.mesh.scale.setScalar(1.15); return {mesh:m.mesh, kind:'block', len:1.7, extra:6}; }

export { makeScooter, makeScooterRider, makeLounger, makeMatkot, makeCafe, makeBranch, makeCyclist, makePetanque,
  makeWorksite, makeJogger, makeCrates, makeRugLine, makeCart, makeJoggerGroup, makeEbike, makeKioskObstacle,
  makeSmokers, makeMotoRider };
