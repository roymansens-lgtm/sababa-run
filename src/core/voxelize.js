import * as THREE from 'three';

/* voxel pass: any rounded mesh added to the world becomes a cube of the same footprint */
const VOX_KEEP = new WeakSet(), VOX_BOX = new Map(), VOX_MAT = new WeakSet();
const VOX_SKIP = new Set(['BoxGeometry','PlaneGeometry','CircleGeometry','ShapeGeometry','RingGeometry']);
function voxelize(obj){
  obj.traverse(o => {
    if(!o.isMesh || o.userData.vox) return; o.userData.vox = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if(ms.some(m => m && (m.isMeshBasicMaterial || m.transparent))) return;
    ms.forEach(m => { if(m && !VOX_MAT.has(m)){ VOX_MAT.add(m); m.flatShading = true; m.metalness = 0; m.needsUpdate = true; } });
    const g = o.geometry; if(!g || VOX_KEEP.has(g) || VOX_SKIP.has(g.type)) return;
    g.computeBoundingBox(); const b = g.boundingBox; if(!b) return;
    const sx = Math.max(0.02, b.max.x - b.min.x), sy = Math.max(0.02, b.max.y - b.min.y), sz = Math.max(0.02, b.max.z - b.min.z);
    const cx = (b.max.x + b.min.x)/2, cy = (b.max.y + b.min.y)/2, cz = (b.max.z + b.min.z)/2;
    const key = [sx, sy, sz, cx, cy, cz].map(v => v.toFixed(3)).join('|');
    let bg = VOX_BOX.get(key);
    if(!bg){ bg = new THREE.BoxGeometry(sx, sy, sz); bg.translate(cx, cy, cz); VOX_BOX.set(key, bg); }
    o.geometry = bg;
    if(Array.isArray(o.material)) o.material = o.material[0];
  });
}
{ const add0 = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function(...objs){ objs.forEach(o => o && o.isObject3D && voxelize(o)); return add0.apply(this, objs); }; }

export { VOX_KEEP, voxelize };
