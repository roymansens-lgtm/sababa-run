import * as THREE from 'three';

/* ================= helpers ================= */
const matCache = {};
const M = (c, r=0.8, m=0) => matCache[c+'_'+r+'_'+m] ||= new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:m});
// one shared geometry per box size: obstacles are made all run long, and a new geometry each time would stay on the GPU
const BOX_GEO = new Map();
const box = (w,h,d,mat) => { const k = w+'|'+h+'|'+d; let g = BOX_GEO.get(k); if(!g){ g = new THREE.BoxGeometry(w,h,d); BOX_GEO.set(k, g); } return new THREE.Mesh(g, mat); };
function put(parent, mesh, x=0, y=0, z=0){ mesh.position.set(x,y,z); parent.add(mesh); return mesh; }
function grp(parent, x=0, y=0, z=0){ const g = new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g; }
function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
/* save / restore the world sequence (the load-time warm-up builds sample obstacles without using up any draws) */
const rndState = () => seed, setRndState = s => { seed = s; };
function scaleUV(geo, w, h){ const uv = geo.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*Math.max(1, Math.round(w/3)), uv.getY(i)*Math.max(1, Math.round(h/3))); }

export { M, box, put, grp, canvasTex, rnd, rndState, setRndState, scaleUV };
