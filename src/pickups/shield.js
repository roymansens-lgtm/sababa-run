/* The Star of David shield: the shield power-up's pickup, its shop icon, and the shield the runner carries.
   A voxel heater shield on the character grid (0.05 m, like everything people hold): a white face, a raised
   blue rim, a strap on the back. On the face, the blue Star of David: two clean triangle outlines (an
   extruded hexagram, so every diagonal is one straight edge; on a voxel grid they would stair-step).
   Carried on the runner's left forearm while the power is active, with a soft glow behind it; when it takes
   a hit it shatters into white and blue voxel shards and is gone.
   Origin: the centre of the shield; the face points +Z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VoxelModel, voxelMesh } from '../core/voxel.js';
import { VOX_KEEP } from '../core/voxelize.js';
import { canvasTex } from '../core/helpers.js';

const FACE = [0xf7f8fc, 0xeef1f8], RIM = [0x1f6fe0, 0x2a7ff0], RIM_D = 0x1856b8, STRAP = 0x3a4a6a, BOSS = 0xdfe6f2;
const W = 6, H = 14;                      // half width and height in voxels: 0.65 m wide, 0.7 m tall
/* half width of the heater shield at row y (0 = the point at the bottom) */
const half = y => y >= 6 ? W : Math.round(W * Math.sin((y / 6) * Math.PI / 2) + 0.3);
function buildShieldGeometry(){
  const m = new VoxelModel(0.05);
  const inside = (x, y) => y >= 0 && y < H && Math.abs(x) <= half(y);
  for (let y = 0; y < H; y++) for (let x = -W; x <= W; x++){
    if (!inside(x, y)) continue;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1) || !inside(x, y - 1) || y === H - 1;
    m.set(x, y, 0, rim ? RIM[(x + y) & 1] : FACE[((x >> 1) + (y >> 1)) & 1]);
    if (rim) m.set(x, y, 1, RIM[(x + y + 1) & 1]);                       // the rim stands proud of the face
    else m.set(x, y, -1, BOSS);                                           // a little thickness behind the face
  }
  for (let x = -W + 1; x <= W - 1; x++) m.set(x, H, 0, RIM_D);           // top edge band
  for (const y of [5, 9]) for (let x = -3; x <= 3; x++) m.set(x, y, -2, STRAP);   // arm straps on the back
  const g = m.build({ jitter: 0.02 });
  g.translate(0, -H * 0.05 / 2, 0);                                       // origin at the centre
  return g;
}
/* the hexagram: two triangle outlines, extruded with a one-step chamfer */
function triangleRing(R, w, up){
  const tri = r => [0, 1, 2].map(k => { const a = (up ? Math.PI / 2 : -Math.PI / 2) + k * Math.PI * 2 / 3; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const shape = new THREE.Shape(tri(R));
  shape.holes.push(new THREE.Path(tri(R - 2 * w).reverse()));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, up ? -0.031 : -0.019);                                // the down triangle a hair in front, so overlaps never flicker
  return g;
}
const starGeo = mergeGeometries([triangleRing(0.47, 0.058, true), triangleRing(0.47, 0.058, false)]);
VOX_KEEP.add(starGeo);
const starMat = new THREE.MeshStandardMaterial({ color: 0x1f6fe0, roughness: 0.42, metalness: 0.05, flatShading: true });

let GEO = null;
/* the shield model (voxel shield + the star on its face), facing +Z */
function shieldModel(){
  GEO ??= buildShieldGeometry();
  const g = new THREE.Group(), body = voxelMesh(GEO); g.add(body);
  const star = new THREE.Mesh(starGeo, starMat); star.userData.vox = true;
  star.scale.set(0.42, 0.42, 0.35); star.position.set(0, 0.03, 0.04);     // flush on the face, a little above centre
  g.add(star);
  return g;
}

/* ---- the carried shield ---- */
const glowTex = canvasTex(64, 64, c => {
  const r = c.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(190,225,255,0.9)'); r.addColorStop(0.45, 'rgba(120,185,255,0.35)'); r.addColorStop(1, 'rgba(90,160,255,0)');
  c.fillStyle = r; c.fillRect(0, 0, 64, 64);
});
const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
const shardMats = [...FACE, ...RIM].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
const shardGeo = new THREE.BoxGeometry(0.06, 0.06, 0.05); VOX_KEEP.add(shardGeo);

/* attach a shield to a runner rig: on the left forearm, kept upright and turned out to the side (so the camera behind
   the runner sees its face), with a glow. Returns { update(dt, t, on), shatter() }. */
function carriedShield(rig, scene){
  const holder = new THREE.Group(), yaw = new THREE.Group(), model = shieldModel(), glow = new THREE.Sprite(glowMat);
  rig.arms.L.el.add(holder); holder.position.set(0.17, -0.2, -0.02); holder.add(yaw);
  yaw.rotation.y = Math.PI * 0.82; yaw.add(model); model.scale.setScalar(0.85);   // face mostly back toward the game camera, a little out to the side
  glow.scale.setScalar(1.05); glow.position.z = -0.08; glow.renderOrder = -1; glow.userData.noAO = true; yaw.add(glow);
  holder.visible = false;
  const shards = [], tmp = new THREE.Vector3(), burst = new THREE.Sprite(glowMat.clone());
  burst.visible = false; burst.userData.noAO = true; scene.add(burst);
  let flash = 0;
  function shatter(){
    if (!holder.visible) return;
    model.updateMatrixWorld(true); model.getWorldPosition(tmp);
    for (let i = 0; i < 18; i++){
      const s = new THREE.Mesh(shardGeo, shardMats[i % shardMats.length]); s.userData.vox = true;
      s.position.copy(tmp).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.3) * 0.5, (Math.random() - 0.5) * 0.2));
      s.userData.v = new THREE.Vector3((Math.random() - 0.5) * 5, 1.5 + Math.random() * 3.5, (Math.random() - 0.2) * 4);
      s.userData.w = new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      s.userData.life = 0.6 + Math.random() * 0.3;
      scene.add(s); shards.push(s);
    }
    burst.position.copy(tmp); burst.visible = true; flash = 1; holder.visible = false;   // a quick bright pop where it broke
  }
  function update(dt, t, on){
    if (on && !holder.visible && flash <= 0) holder.visible = true;
    if (!on && holder.visible) holder.visible = false;
    // keep the shield upright whatever the arm does (cancel the shoulder and elbow swing)
    holder.rotation.x = -(rig.arms.L.sh.rotation.x + rig.arms.L.el.rotation.x);
    glow.material.opacity = 0.4 + Math.sin(t * 4) * 0.15;
    if (flash > 0){ flash -= dt * 3.5; burst.scale.setScalar(0.6 + (1 - flash) * 2.2); burst.material.opacity = Math.max(0, flash) * 0.9; if (flash <= 0) burst.visible = false; }
    for (let i = shards.length - 1; i >= 0; i--){
      const s = shards[i], u = s.userData; u.life -= dt;
      u.v.y -= 14 * dt; s.position.addScaledVector(u.v, dt); s.rotation.x += u.w.x * dt; s.rotation.y += u.w.y * dt;
      s.scale.setScalar(Math.max(0.01, Math.min(1, u.life * 3)));
      if (u.life <= 0 || s.position.y < 0){ scene.remove(s); shards.splice(i, 1); }
    }
  }
  return { update, shatter, holder };
}

export { shieldModel, carriedShield, starGeo, starMat };
