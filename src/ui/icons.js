/* Shop icons rendered from the game's own 3D models, so the shop shows exactly what you will wear:
   each clothing item on the voxel runner (only the body parts it covers), each power from its
   in-game pickup. Rendered once per item into a small transparent image with the game's renderer
   (an off-screen target, no second WebGL context) and cached as a data URL. */
import * as THREE from 'three';
import { renderer } from '../core/scene.js';
import { buildVoxelRunner, applyPose, RUNNER_BASE } from '../player/runner.js';
import { SHOP } from '../shop/catalog.js';
import { makePowerup, makeGem, makeCoin } from '../pickups/pickups.js';

const SIZE = 384;                                  // pixels: about 4 per css px at 88 px, so voxels stay crisp on 2x/3x screens
const stage = new THREE.Scene();
stage.add(new THREE.HemisphereLight(0xeaf2ff, 0xcdb894, 1.35));                                // soft fill
const key = new THREE.DirectionalLight(0xfff0dc, 2.9); key.position.set(-3, 4, 4); stage.add(key);       // warm key, front-left above
const rim = new THREE.DirectionalLight(0xd8ecff, 2.2); rim.position.set(3.5, 2.5, -4); stage.add(rim);   // cool rim from behind-right
/* soft contact shadow: a radial gradient on a flat card under the object */
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(29,34,48,.42)'); gr.addColorStop(0.55, 'rgba(29,34,48,.2)'); gr.addColorStop(1, 'rgba(29,34,48,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
contact.rotation.x = -Math.PI / 2; contact.renderOrder = -1;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
let rt = null, pixels = null, canvas = null;

/* which runner parts each category shows, the pose, and the view angle */
const VIEW = {
  top:    { parts: ['torso', 'upper'], pose: { shRz: -0.3, shLz: 0.3 }, yaw: 0.62, pitch: 0.32 },
  bottom: { parts: ['pelvis', 'thigh'], legs: ['shin'], pose: { hipR: -0.12, hipL: 0.1 }, yaw: 0.62, pitch: 0.3, pad: 1.24 },
  hair:   { parts: ['head'], pose: {}, yaw: 0.62, pitch: 0.26 },
  shoes:  { parts: ['foot'], side: 'L', pose: {}, yaw: -1.05, pitch: 0.42 },          // one shoe, outer side, toe to the right
};
let rig = null;
const BASE = { top: SHOP.top[0], bottom: SHOP.bottom[0], hair: SHOP.hair[0], shoes: SHOP.shoes[0] };

function snap(obj, yaw, pitch, pad = 1.12, shadow = false){
  stage.add(obj);
  obj.rotation.set(0, yaw, 0); obj.updateMatrixWorld(true);
  const box = new THREE.Box3();
  obj.traverse(o => { if (o.isMesh && o.visible){ o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  if (shadow){                                     // contact shadow just under the object, a little wider than it
    const sz0 = box.getSize(new THREE.Vector3()), c0 = box.getCenter(new THREE.Vector3()), w = Math.max(sz0.x, sz0.z) * 1.25;
    contact.scale.set(w, w * 0.8, 1); contact.position.set(c0.x, box.min.y - 0.004, c0.z); stage.add(contact);
    box.expandByPoint(new THREE.Vector3(c0.x, box.min.y, c0.z + w * 0.4));
  }
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  cam.position.set(c.x, c.y + Math.sin(pitch) * 10, c.z + Math.cos(pitch) * 10); cam.lookAt(c);
  const r = Math.max(sz.x, sz.y, sz.z) * 0.5 * pad;
  Object.assign(cam, { left: -r, right: r, top: r, bottom: -r }); cam.updateProjectionMatrix();
  if (!rt){
    rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    pixels = new Uint8Array(SIZE * SIZE * 4);
    canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  }
  const prevTarget = renderer.getRenderTarget(), prevColor = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(stage, cam);
  stage.remove(contact);
  renderer.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, pixels);
  renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevColor, prevAlpha); renderer.shadowMap.autoUpdate = prevShadow;
  stage.remove(obj);
  const g = canvas.getContext('2d'), img = g.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) img.data.set(pixels.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);   // GL rows are bottom-up
  g.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function clothing(cat, it){
  if (!rig) rig = buildVoxelRunner();
  const v = VIEW[cat];
  rig.applyStyle({ ...BASE, [cat]: it });
  applyPose(rig, { ...RUNNER_BASE, ...v.pose }, 1);
  const tights = cat === 'bottom' && (it.kind === 'leggings' || it.kind === 'capri');   // leggings show the whole leg
  for (const p of rig.parts) p.mesh.visible = (v.parts.includes(p.name) && (!v.side || p.side === v.side)) || (tights && v.legs.includes(p.name));
  return snap(rig.outer, v.yaw, v.pitch, v.pad ?? 1.1, true);
}
function power(it){
  let obj;
  if (it.kind === 'lucky'){ obj = makeGem(); obj.userData.ring.visible = false; }
  else if (it.kind === 'double'){ obj = new THREE.Group(); const a = makeCoin(), b = makeCoin(); a.position.set(-0.3, -0.1, -0.2); b.position.set(0.3, 0.12, 0.2); obj.add(a, b); }
  else { const p = makePowerup(it.kind); p.ring.visible = false; obj = p.icon; obj.parent && obj.parent.remove(obj); obj.position.set(0, 0, 0); }
  return snap(obj, it.kind === 'double' ? 0.35 : it.kind === 'shield' ? 0.12 : 0.3, 0.08, 1.22);   // the star faces you, like the flag
}

const CACHE = new Map();
function itemIcon(cat, it){
  const k = cat + ':' + it.id;
  if (!CACHE.has(k)) CACHE.set(k, cat === 'powers' ? power(it) : clothing(cat, it));
  return `<img class="vox-icon${cat === 'powers' ? '' : ' lit'}" alt="" src="${CACHE.get(k)}">`;   // clothing has its own contact shadow
}
export { itemIcon };
