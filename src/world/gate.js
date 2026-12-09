import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { put, scaleUV } from '../core/helpers.js';
import { LOW, world, ONLY_D, DISTRICT_LEN, districtAt } from './chunks.js';
import { hotelTex } from './tayelet.js';

/* district gateway: an arch with the district name, plus side blocks that hide the switch */
let gate = null, gateFor = -1;
const gateWall = new THREE.MeshStandardMaterial({color:0xf2ebdf, map:hotelTex, roughness:0.85});
function makeGate(toD){
  const g = new THREE.Group();
  const lw = 38, rw = 30;                                     // side blocks, from below the beach level up
  const L = put(g, new THREE.Mesh(new THREE.BoxGeometry(lw, 17, 12), gateWall), -4.5 - lw/2, LOW + 8.5, 0);
  const R = put(g, new THREE.Mesh(new THREE.BoxGeometry(rw, 17, 12), gateWall), 11.3 + rw/2, 8.5, 0);
  scaleUV(L.geometry, lw, 17); scaleUV(R.geometry, rw, 17);
  return g;
}
const dropGate = () => { scene.remove(gate); gate.traverse(o => o.isMesh && o.geometry.dispose()); gate = null; };   // its two walls are made for each gateway
function clearGate(){ if(gate) dropGate(); gateFor = -1; }
/* moves the gateway with the world; called every frame */
function updateGate(d){
  if(gate){ gate.position.z += d; if(gate.position.z > 30) dropGate(); }
}
/* while running, drops a gateway ahead of the next district boundary */
function maybeSpawnGate(){
  const nextB = (Math.floor(world.dist / DISTRICT_LEN) + 1) * DISTRICT_LEN;
  if(ONLY_D === null && !gate && gateFor !== nextB && nextB - world.dist < 140){
    gateFor = nextB; gate = makeGate(districtAt(nextB)); gate.position.z = -(nextB - world.dist); scene.add(gate);
  }
}

export { makeGate, clearGate, updateGate, maybeSpawnGate };
