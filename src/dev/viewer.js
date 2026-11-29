/* Dev-only model viewer: original (left) vs new voxel model (right), Tayelet lighting. */
import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { updateLighting, castShadows, render } from '../core/lighting.js';
import { M } from '../core/helpers.js';
import { lifeguard, fanPalm } from '../world/tayelet.js';
import { voxelPalm } from '../world/models/palm.js';
import { voxelLifeguard } from '../world/models/lifeguard.js';
import { buildVoxelRunner, runnerPose, applyPose, RUNNER_BASE } from '../player/runner.js';
import { buildVoxelRunner as buildOldRunner } from './runner_old.js';
import { styleOf, equip, SHOP } from '../shop/catalog.js';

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
/* outfits: ?model=outfits, five shop looks on the new runner */
if (which === 'outfits'){
  const by = (cat, id) => SHOP[cat].find(i => i.id === id);
  const LOOKS = [['tee_white', 'jeans', 'curls', 'sandals'], ['tank_black', 'shorts_teal', 'buzz', 'white'],
                 ['crop_pink', 'leggings_black', 'blonde', 'neon'], ['tee_blue', 'shorts_red', 'long', 'black'], ['tee_yellow', 'leggings_pink', 'pink_curls', 'gold']];
  LOOKS.forEach((L, i) => {
    const rr = buildVoxelRunner(); rr.applyStyle({ top: by('top', L[0]), bottom: by('bottom', L[1]), hair: by('hair', L[2]), shoes: by('shoes', L[3]) });
    applyPose(rr, { ...RUNNER_BASE }, 1); rr.outer.position.set(C.x - 2.4 + i * 1.2, C.y, C.z); rr.outer.rotation.y = 0.25;
    scene.add(rr.outer); castShadows(rr.outer);
  });
  SETUPS.outfits = { make: [], gap: 0, cam: [0, 1.5, 5.2], look: [0, 1.0, 0] };
}
/* runner: ?model=runner&view=front|side|run|wide (old runner left, new runner middle, palm right for scale) */
if (which === 'runner'){
  const view = q.get('view') || 'front', st = styleOf(equip);
  const runners = [buildOldRunner(), buildVoxelRunner()];
  const pose = view === 'run' ? runnerPose('run', 1.1, 0) : { ...RUNNER_BASE };
  runners.forEach((r, i) => {
    r.applyStyle(st); applyPose(r, pose, 1);
    r.outer.position.set(C.x + (i ? 0.45 : -0.95), C.y, C.z);
    r.outer.rotation.y = { side: Math.PI / 2, run: 0.55, back: Math.PI, face: 0.35 }[view] || 0;
    scene.add(r.outer); castShadows(r.outer); r.outer.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  });
  const palm = voxelPalm(9.5, r); palm.position.set(C.x + 1.9, C.y, C.z - 0.6); scene.add(palm); castShadows(palm);
  const CAM = { front: [[-0.25, 1.45, 3.6], [-0.25, 1.05, 0]], side: [[-0.25, 1.45, 3.6], [-0.25, 1.05, 0]], back: [[-0.25, 1.7, 3.6], [-0.25, 1.05, 0]],
                face: [[0.45, 1.75, 1.6], [0.45, 1.65, 0]],
                run: [[-0.25, 1.4, 3.6], [-0.25, 1.05, 0]], wide: [[0.4, 3.2, 11], [0.4, 3.6, 0]] }[view];
  camera.position.set(C.x + CAM[0][0], C.y + CAM[0][1], C.z + CAM[0][2]);
  camera.lookAt(C.x + CAM[1][0], C.y + CAM[1][1], C.z + CAM[1][2]);
  SETUPS.runner = { make: [], gap: 0, cam: CAM[0], look: CAM[1] };
}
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
