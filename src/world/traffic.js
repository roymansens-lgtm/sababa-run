import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { M, box, put, rnd } from '../core/helpers.js';
import { world, districtAt } from './chunks.js';

// cars: city hatchbacks and the odd taxi, nose toward you
const carColors = [0xf2f2ef, 0xb9bcc0, 0x2a2b30, 0x6d7177, 0xf2f2ef];
function makeCar(){
  const g = new THREE.Group(), L = 4.0, taxi = rnd() < 0.25;
  const paint = new THREE.MeshStandardMaterial({color: taxi ? 0xf2f2ef : carColors[(rnd()*5)|0], roughness:0.35, metalness:0.3});
  const glassM = M(0x1d2630, 0.15, 0.5), trim = M(0x1a1a1d, 0.7);
  put(g, box(1.8, 0.62, L, paint), 0, 0.58, 0);
  put(g, box(1.62, 0.58, 2.3, paint), 0, 1.16, -0.25);
  put(g, box(1.64, 0.42, 2.0, glassM), 0, 1.16, -0.22);
  const ws = put(g, box(1.5, 0.5, 0.06, glassM), 0, 1.13, 0.93); ws.rotation.x = -0.55;
  put(g, box(1.82, 0.2, 0.12, trim), 0, 0.36, L/2);
  for(const sx of [-1, 1]){
    put(g, box(0.36, 0.13, 0.04, new THREE.MeshBasicMaterial({color:0xfff6dc})), sx*0.6, 0.72, L/2 + 0.01);
    for(const z of [-1.3, 1.3]){ const w = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16), trim), sx*0.84, 0.33, z); w.rotation.z = Math.PI/2; }
  }
  if(taxi){ put(g, box(0.6, 0.18, 0.28, M(0xf5c518, 0.5)), 0, 1.54, -0.3); }
  return {mesh:g, kind:'block', len:L};
}
/* road traffic (scenery): drives on the right, both directions */
function makeBus(){
  const g = new THREE.Group(), L = 12;
  const body = M(0xf4f4f0, 0.4, 0.2), green = M(0x1f9d6b, 0.6), glassM = M(0x1d2630, 0.15, 0.5), trim = M(0x1a1a1d, 0.7);
  put(g, box(2.5, 2.7, L, body), 0, 1.75, 0);
  put(g, box(2.52, 0.9, L - 0.6, glassM), 0, 2.25, -0.2);
  put(g, box(2.52, 0.35, L, green), 0, 0.9, 0);
  put(g, box(2.3, 1.4, 0.06, glassM), 0, 2.05, L/2 + 0.01);
  put(g, box(1.6, 0.28, 0.06, new THREE.MeshBasicMaterial({color:0xffb000})), 0, 2.9, L/2 + 0.02);   // amber route sign
  for(const sx of [-1, 1]) put(g, box(0.34, 0.16, 0.04, new THREE.MeshBasicMaterial({color:0xfff6dc})), sx*0.85, 0.75, L/2 + 0.02);
  for(const sx of [-1, 1]) for(const z of [-3.8, 3.6]){ const w = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), trim), sx*1.12, 0.5, z); w.rotation.z = Math.PI/2; }
  return {mesh:g, len:L};
}
// Jaffa: scooter-style motorbikes with riders (road scenery)
const motoCols = [0xe2553b, 0x2a8fd8, 0xf6c445, 0x26262c, 0xffffff, 0x2fb5a8];
function makeMotorbike(){                                   // black bike, rider in black head to toe
  const g = new THREE.Group(), body = M(0x16161a, 0.35), dark = M(0x0c0c0e, 0.7), chrome = M(0x9aa0a8, 0.3), black = M(0x1e1e22, 0.85);
  for(const z of [-0.6, 0.6]){ put(g, box(0.14, 0.5, 0.5, dark), 0, 0.25, z); put(g, box(0.16, 0.16, 0.16, chrome), 0, 0.25, z); }
  put(g, box(0.4, 0.3, 1.1, body), 0, 0.55, -0.1);
  put(g, box(0.36, 0.5, 0.25, body), 0, 0.7, 0.55);
  put(g, box(0.7, 0.06, 0.06, chrome), 0, 1.05, 0.5);
  put(g, box(0.18, 0.12, 0.05, new THREE.MeshBasicMaterial({color:0xfff6dc})), 0, 0.85, 0.69);
  put(g, box(0.06, 0.06, 0.5, chrome), 0.18, 0.35, -0.5);                         // exhaust
  put(g, box(0.36, 0.5, 0.24, black), 0, 1.05, -0.05);
  const skinH = M([0xb87a52, 0xc98f62, 0x9a6440][(rnd()*3)|0], 0.8);
  put(g, box(0.26, 0.26, 0.26, skinH), 0, 1.46, -0.02);                            // head
  put(g, box(0.28, 0.1, 0.28, M(0x161210, 0.8)), 0, 1.62, -0.03);                  // short black hair
  put(g, box(0.28, 0.2, 0.06, M(0x161210, 0.8)), 0, 1.52, -0.15);
  put(g, box(0.22, 0.06, 0.02, M(0x0c0c0e, 0.2)), 0, 1.49, 0.115);                // shades
  if(rnd() < 0.5) put(g, box(0.24, 0.07, 0.02, M(0x2a1c14, 0.8)), 0, 1.36, 0.115); // beard
  for(const sx of [-1, 1]){ put(g, box(0.1, 0.42, 0.1, black), sx*0.25, 1.05, 0.25).rotation.x = -0.9; put(g, box(0.13, 0.13, 0.45, black), sx*0.12, 0.72, 0.1);
    put(g, box(0.12, 0.1, 0.2, dark), sx*0.12, 0.42, 0.38); }
  return {mesh:g, kind:'block', len:1.4};
}
const traffic = [];
function applyTraffic(t){ if(t.d) t.mesh.visible = t.d.includes(districtAt(world.dist - t.mesh.position.z)); }
const TRAFFIC_LANES = [{x:4.9, dir:1, v:11, d:[0]}, {x:6.6, dir:1, v:14, d:[0]}, {x:8.4, dir:-1, v:13, d:[0]}, {x:10.1, dir:-1, v:10, d:[0]},
  {x:5.75, dir:-1, v:12, d:[1]}, {x:9.25, dir:-1, v:9, d:[1]}, {x:-6.25, dir:1, v:12, d:[1]}, {x:-9.75, dir:1, v:9, d:[1]},
  {x:5.75, dir:1, v:10, d:[2], moto:0.7, n:6}, {x:9.25, dir:-1, v:8, d:[2], moto:0.7, n:6}, {x:7.0, dir:1, v:16, d:[2], moto:1, n:4}, {x:8.1, dir:-1, v:15, d:[2], moto:1, n:4}];   // dir 1 = oncoming; one speed per lane so nothing overlaps

/* spawns road traffic (order matters: seeded RNG) */
function buildTraffic(){
  TRAFFIC_LANES.forEach((ln, li) => {
    const n = ln.n || 3;
    for(let k=0;k<n;k++){
      const isMoto = rnd() < (ln.moto || 0), isBus = !isMoto && rnd() < 0.3;
      const v = isMoto ? makeMotorbike() : isBus ? makeBus() : makeCar();
      v.mesh.position.set(ln.x, 0, -20 - k*(180/n) - li*15 - rnd()*15);
      if(ln.dir < 0) v.mesh.rotation.y = Math.PI;
      scene.add(v.mesh);
      const t = {mesh:v.mesh, dir:ln.dir, v:ln.v, d:ln.d}; traffic.push(t); applyTraffic(t);
    }
  });
}

export { makeCar, makeBus, makeMotorbike, traffic, applyTraffic, buildTraffic };
