import * as THREE from 'three';
import { M, box, put, canvasTex, rnd, scaleUV } from '../core/helpers.js';
import { recycle } from './chunks.js';
import { person } from './people.js';

// ---- Rothschild: ficus rows, Bauhaus buildings, kiosks ----
const ficusLeaf = [M(0x3f6b3a, 0.85), M(0x4f7a4a, 0.85), M(0x355e33, 0.85)], ficusBark = M(0x8a7d6e, 0.95);
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
function ficus(){
  const g = new THREE.Group();
  for(let k=0;k<3;k++){ const t = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.12 + k*0.03, 0.22, 3.6, 7), ficusBark), (k-1)*0.22, 1.8, (rnd()-0.5)*0.3); t.rotation.z = (k-1)*0.08; }
  for(let k=0;k<6;k++){ const c = put(g, new THREE.Mesh(leafGeo, ficusLeaf[k%3]), (rnd()-0.5)*2.8, 4.4 + rnd()*1.4, (rnd()-0.5)*2.8); c.scale.setScalar(1.2 + rnd()*0.8); }
  return g;
}
const FIC_GAP = 10, FICS = 14;
const bauhausTex = canvasTex(128, 128, g => {
  g.fillStyle = '#ffffff'; g.fillRect(0,0,128,128);
  g.fillStyle = '#7f95a3'; g.fillRect(0, 40, 128, 24);           // ribbon window
  g.fillStyle = '#e6dccf'; g.fillRect(0, 76, 128, 12);           // balcony band
  g.fillStyle = '#cfc4b8'; g.fillRect(0, 88, 128, 3);
});
bauhausTex.wrapS = bauhausTex.wrapT = THREE.RepeatWrapping;
const bauhausMats = [0xfbf7ef, 0xf6eedf, 0xf2ead8, 0xfff8ec].map(c => new THREE.MeshStandardMaterial({color:c, map:bauhausTex, roughness:0.9}));
function bauhaus(w, d, h, side){
  const g = new THREE.Group(), mat = bauhausMats[(rnd()*4)|0];
  const geo = new THREE.BoxGeometry(w, h, d); scaleUV(geo, w, h);
  put(g, new THREE.Mesh(geo, mat), 0, h/2, 0);
  const r = Math.min(w, d) * 0.3;                                   // rounded corner toward the street
  const cg = new THREE.CylinderGeometry(r, r, h, 20); scaleUV(cg, 6, h);
  put(g, new THREE.Mesh(cg, mat), -side*(w/2 - r*0.6), h/2, d/2 - r*0.6);
  const floors = Math.floor(h / 3.2);
  for(let f=1; f<floors; f++) put(g, box(0.7, 0.14, d*0.6, M(0xf4efe6, 0.9)), -side*(w/2 + 0.3), f*3.2, -d*0.1);   // balconies
  put(g, box(w*0.4, 1.2, d*0.4, mat), 0, h + 0.6, 0);                // rooftop room
  return g;
}
// glass skyscrapers behind the boulevard
const towerTex = canvasTex(64, 64, g => { g.fillStyle = '#9fb7c9'; g.fillRect(0,0,64,64); g.fillStyle = '#7f98ad'; for(let y=0;y<64;y+=8) g.fillRect(0,y,64,2); g.fillStyle = 'rgba(255,255,255,.25)'; for(let x=0;x<64;x+=16) g.fillRect(x,0,2,64); });
towerTex.wrapS = towerTex.wrapT = THREE.RepeatWrapping;
const towerMats = [0x9fb7c9, 0xb7c6d2, 0x8ea6b8, 0xc9d3db].map(c => new THREE.MeshStandardMaterial({color:c, map:towerTex, roughness:0.35, metalness:0.35}));
function rothKiosk(){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.3, 16), M(0xfbf5ea)), 0, 1.15, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.7, 16), M(0x2a3a44, 0.3)), 0, 1.5, 0);
  put(g, new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 16), M(0x2f8a6a, 0.7)), 0, 2.6, 0);
  for(let k=0;k<3;k++) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 8), M(0x2a2a30)), (k-1)*0.55, 0.37, 1.15);
  return g;
}
function bench(){
  const g = new THREE.Group(), wood = M(0xa07850), metal = M(0x3a4a5a, 0.5, 0.3);
  put(g, box(1.6, 0.08, 0.45, wood), 0, 0.45, 0); put(g, box(1.6, 0.4, 0.06, wood), 0, 0.7, -0.22);
  for(const sx of [-0.7, 0.7]) put(g, box(0.06, 0.45, 0.4, metal), sx, 0.22, 0);
  if(rnd() < 0.7){ const pp = person(); pp.g.scale.y = 0.62; pp.g.position.set(-0.3, 0.2, 0.05); g.add(pp.g); }
  return g;
}

/* places Rothschild scenery (order matters: seeded RNG) */
function buildRothschild(){
  for(let i=0;i<FICS;i++){ const f = ficus(); f.position.set(-3.95, 0, 8 - i*FIC_GAP); recycle(f, FICS*FIC_GAP, 14, {d:[1]}); }
  for(let i=0;i<FICS;i++){ const f = ficus(); f.position.set(3.65, 0, 3 - i*FIC_GAP); recycle(f, FICS*FIC_GAP, 14, {d:[1]}); }
  for(const side of [1, -1]){
    let z = 12;
    while(z > 12 - 190){
      const w = 7 + rnd()*5, d = 8 + rnd()*5, h = 9 + rnd()*6;
      const b = bauhaus(w, d, h, side);
      b.position.set(side > 0 ? 14.4 + w/2 + rnd()*2 : -(14.8 + w/2 + rnd()*2), 0, z - d/2);
      recycle(b, 190, 20, {d:[1]});
      z -= d + 1 + rnd()*2.5;
    }
  }
  for(const side of [1, -1]){
    let z = 0;
    while(z > -240){
      const w = 12 + rnd()*10, d = 12 + rnd()*10, h = 55 + rnd()*85;
      const geo = (rnd() < 0.25) ? new THREE.CylinderGeometry(w/2, w/2, h, 24) : new THREE.BoxGeometry(w, h, d);
      scaleUV(geo, w, h);
      const t = new THREE.Mesh(geo, towerMats[(rnd()*4)|0]);
      t.position.set(side*(30 + rnd()*18), h/2, z - d/2); t.userData.noCast = true;   // a tower's shadow would cover the whole street
      recycle(t, 260, 40, {d:[1]});
      z -= d + 10 + rnd()*20;
    }
  }
}
/* benches are placed later in the original order, after the beach people */
function buildBenches(){
  for(let i=0;i<10;i++){ const b = bench(); b.position.set(3.75, 0, -2 - i*18); b.rotation.y = -Math.PI/2; recycle(b, 180, 14, {d:[1]}); }
}

export { ficus, ficusLeaf, ficusBark, leafGeo, rothKiosk, bench, buildRothschild, buildBenches };
