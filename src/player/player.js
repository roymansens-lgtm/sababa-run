import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { buildVoxelRunner } from './runner.js';
import { styleOf, equip } from '../shop/catalog.js';
import { carriedShield } from '../pickups/shield.js';

const runner = buildVoxelRunner();
runner.outer.rotation.y = Math.PI;      // face down the track
runner.applyStyle(styleOf(equip));
scene.add(runner.outer);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({color:0x2a1d33, transparent:true, opacity:.28, depthWrite:false}));
blob.rotation.x = -Math.PI/2; blob.position.y = 0.02; scene.add(blob);
// the Star of David shield, carried on his left forearm while the shield power is active (see pickups/shield.js)
const heldShield = carriedShield(runner, scene);

export { runner, blob, heldShield };
