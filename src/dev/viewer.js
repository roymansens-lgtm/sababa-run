/* Dev-only model viewer: original (left) vs new voxel model (right), Tayelet lighting. */
import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { updateLighting, castShadows, render } from '../core/lighting.js';
import { M } from '../core/helpers.js';
import { lifeguard, fanPalm } from '../world/tayelet.js';
import { voxelPalm } from '../world/models/palm.js';
import { voxelLifeguard } from '../world/models/lifeguard.js';

const q = new URLSearchParams(location.search), which = q.get('model') || 'palm', turn = q.get('turn') === '1';
const C = new THREE.Vector3(0, 0, -14);                       // inside the sun's shadow box
let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M(0xf2dcb0, 1));
ground.rotation.x = -Math.PI / 2; ground.position.copy(C); ground.receiveShadow = true; scene.add(ground);

const SETUPS = {
  palm:      { make: [() => fanPalm(9.5), () => voxelPalm(9.5, r)], gap: 4.2, cam: [0, 5.2, 15], look: [0, 5.6, 0] },
  crown:     { make: [() => fanPalm(9.5), () => voxelPalm(9.5, r)], gap: 3.2, cam: [0, 9.6, 7.5], look: [0, 9.2, 0] },
  lifeguard: { make: [() => lifeguard(), () => voxelLifeguard()], gap: 4.4, cam: [1.2, 3.6, 10.5], look: [1.2, 2.6, 0] },
};
const S = SETUPS[which];
const models = S.make.map((f, i) => { const o = f(); o.position.set(C.x + (i ? S.gap : -S.gap), C.y, C.z); scene.add(o); castShadows(o); o.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); return o; });

camera.position.set(C.x + S.cam[0], C.y + S.cam[1], C.z + S.cam[2]);
camera.lookAt(C.x + S.look[0], C.y + S.look[1], C.z + S.look[2]);
const base = { sky: new THREE.Color(0xbfe6f2), fogFar: 125, sunColor: new THREE.Color(0xfff1dd) };
let last = performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (turn) models.forEach(m => { m.rotation.y += dt * 0.5; });
  updateLighting(dt, 0, base, null);
  render();
  window.__frames = (window.__frames || 0) + 1;
}
requestAnimationFrame(frame);
