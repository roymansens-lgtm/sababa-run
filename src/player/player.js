import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { buildVoxelRunner } from './runner.js';
import { styleOf, equip } from '../shop/catalog.js';

const runner = buildVoxelRunner();
runner.outer.rotation.y = Math.PI;      // face down the track
runner.applyStyle(styleOf(equip));
scene.add(runner.outer);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({color:0x2a1d33, transparent:true, opacity:.28, depthWrite:false}));
blob.rotation.x = -Math.PI/2; blob.position.y = 0.02; scene.add(blob);
const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), new THREE.MeshBasicMaterial({color:0x5fa8ff, transparent:true, opacity:.22, depthWrite:false}));
shieldBubble.position.y = 1.0; shieldBubble.visible = false;
runner.outer.add(shieldBubble);

export { runner, blob, shieldBubble };
