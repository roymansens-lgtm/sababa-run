import * as THREE from 'three';
import { M, box, put, grp, canvasTex, rnd } from '../core/helpers.js';
import { LOW, recycle } from './chunks.js';
import { voxelPalm } from './models/palm.js';
import { voxelLifeguard } from './models/lifeguard.js';

/* ================= scenery ================= */
// lifeguard towers
function lifeguard(){
  const g = new THREE.Group();
  for(const [x,z] of [[-0.8,-0.7],[0.8,-0.7],[-0.8,0.7],[0.8,0.7]]) put(g, box(0.12, 2.4, 0.12, M(0x8a6a4c)), x, 1.2, z);
  put(g, box(2.1, 1.3, 1.8, M(0xfbf5ea)), 0, 3.0, 0);
  put(g, box(2.12, 0.45, 1.82, M(0xe2553b)), 0, 2.55, 0);
  put(g, box(1.6, 0.45, 0.05, M(0x2a1d33, 0.4)), 0, 3.2, 0.92);
  const roof = put(g, new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.8, 4), M(0xf3a33a)), 0, 4.05, 0); roof.rotation.y = Math.PI/4;
  const ramp = put(g, box(3.2, 0.08, 0.9, M(0xb8875a)), 2.1, 1.15, 0); ramp.rotation.z = -0.7;
  return g;
}

// umbrellas + loungers on the sand
const umbColors = [0x2fb5a8, 0xf3a33a, 0xe2553b, 0xfbf5ea, 0x2aa6c4];
function umbrella(){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8), M(0xece2d2)), 0, 1.15, 0);
  const c = put(g, new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.55, 10), M(umbColors[(rnd()*5)|0], 0.9)), 0, 2.3, 0);
  c.rotation.z = (rnd()-.5)*0.25;
  for(const dx of [-0.55, 0.55]) put(g, box(0.55, 0.12, 1.6, M(0xfbf5ea)), dx, 0.2, 1.1);
  return g;
}
// 3 · tall, slim fan palms in two rows: beach side (lower deck) and street side
const fanMats = [0x5d8a4e, 0x4a7a43, 0x6a9658].map(c => new THREE.MeshStandardMaterial({color:c, roughness:0.8, side:THREE.DoubleSide}));
const trunkMat = M(0x8a7058, 0.95), skirtMat = M(0x7a5a3a, 1);
const fanGeo = new THREE.CircleGeometry(0.85, 9, 0, Math.PI);
function fanPalm(h){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, h, 8), trunkMat), 0, h/2, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.24, 1.3, 10), skirtMat), 0, h - 0.75, 0);   // dry-frond skirt
  const top = grp(g, 0, h, 0);
  for(let k=0;k<12;k++){
    const a = grp(top); a.rotation.y = k/12*Math.PI*2 + rnd()*0.25;
    const tilt = grp(a); tilt.rotation.x = 0.45 - rnd()*1.5;               // fronds fan up, out and a little down
    const f = put(tilt, new THREE.Mesh(fanGeo, fanMats[k%3]), 0, 0, 0.75);
    f.rotation.x = -Math.PI/2 + 0.25; f.rotation.z = Math.PI/2;
  }
  return g;
}
const PALM_GAP = 12, PALMS = 12;

// lamps on the sea wall
function lamp(){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4, 8), M(0x3a4a5a, 0.5, 0.3)), 0, 2, 0);
  put(g, box(0.9, 0.07, 0.07, M(0x3a4a5a, 0.5, 0.3)), 0.38, 3.95, 0);
  put(g, box(0.34, 0.12, 0.24, M(0xfbf5ea)), 0.75, 3.88, 0);
  return g;
}

// hotels on the right
const hotelTex = canvasTex(128, 128, g => {
  g.fillStyle = '#ffffff'; g.fillRect(0,0,128,128);
  g.fillStyle = '#9fb4c4'; for(let x=0;x<4;x++) g.fillRect(x*32+5, 34, 22, 52);
  g.fillStyle = '#d8cbc4'; g.fillRect(0, 92, 128, 14);
  g.fillStyle = '#c4b6ae'; g.fillRect(0, 104, 128, 3);
});
hotelTex.wrapS = hotelTex.wrapT = THREE.RepeatWrapping;
const hotelMats = [0xfbf5ea, 0xf4e8d8, 0xeef2f4, 0xf6e2cf].map(c => new THREE.MeshStandardMaterial({color:c, map:hotelTex, roughness:0.85}));

/* places Tayelet scenery (order matters: seeded RNG) */
function buildTayelet(){
  for(let i=0;i<4;i++){ const l = voxelLifeguard(); l.position.set(-15.5, LOW, 6 - i*45); recycle(l, 180, 14, {d:[0]}); }
  for(let i=0;i<14;i++){ const u = umbrella(); u.position.set(-12 - rnd()*6.5, LOW, 10 - i*12.8 - rnd()*4); recycle(u, 14*12.8, 14, {d:[0]}); }

  for(let i=0;i<PALMS;i++){ const p = voxelPalm(8 + rnd()*3, rnd); p.position.set(-10.4, LOW, 10 - i*PALM_GAP); recycle(p, PALMS*PALM_GAP, 14, {d:[0]}); }
  for(let i=0;i<PALMS;i++){ const p = voxelPalm(7 + rnd()*3, rnd); p.position.set(3.65, 0, 4 - i*PALM_GAP); recycle(p, PALMS*PALM_GAP, 14, {d:[0]}); }
  for(let i=0;i<9;i++){ const l = lamp(); l.position.set(-4.3, 0, 8 - i*20); recycle(l, 180, 14, {d:[0]}); }
  {
    let z = 12;
    while(z > 12 - 190){
      const w = 6 + rnd()*7, d = 7 + rnd()*7, h = 10 + rnd()*30;
      const geo = new THREE.BoxGeometry(w, h, d);
      const uv = geo.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*Math.max(1, Math.round(w/3)), uv.getY(i)*Math.max(1, Math.round(h/3)));
      const b = new THREE.Mesh(geo, hotelMats[(rnd()*4)|0]);
      b.position.set(14.4 + w/2 + rnd()*3, h/2, z - d/2);
      recycle(b, 190, 20, {d:[0]});
      z -= d + 1.5 + rnd()*3;
    }
  }
}

export { lifeguard, umbrella, fanPalm, lamp, hotelTex, hotelMats, buildTayelet };
