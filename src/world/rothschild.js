import * as THREE from 'three';
import { M, box, put, canvasTex, rnd, scaleUV } from '../core/helpers.js';
import { VOX_KEEP } from '../core/voxelize.js';
import { voxelFicus } from './models/ficus.js';
import { voxelBauhaus } from './models/bauhaus.js';
import { recycle } from './chunks.js';
import { person } from './people.js';

// ---- Rothschild: ficus rows, Bauhaus buildings, kiosks ----
const ficusLeaf = [M(0x3f6b3a, 0.85), M(0x4f7a4a, 0.85), M(0x355e33, 0.85)], ficusBark = M(0x8a7d6e, 0.95);
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
function ficus(){
  const g = new THREE.Group();
  for(let k=0;k<3;k++){ const t = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.12 + k*0.03, 0.22, 3.6, 7), ficusBark), (k-1)*0.22, 1.8, (rnd()-0.5)*0.3); t.rotation.z = (k-1)*0.08; }
  for(let k=0;k<6;k++){ const c = put(g, new THREE.Mesh(leafGeo, ficusLeaf[k%3]), (rnd()-0.5)*2.8, 4.4 + rnd()*1.4, (rnd()-0.5)*2.8); c.scale.setScalar(1.2 + rnd()*0.8); }
  return g;
}
const FIC_GAP = 18, FICS = 14;           // 18 m apart per side (was 10), rows staggered: sky and skyline open up between the canopies
const bauhausTex = canvasTex(128, 128, g => {
  g.fillStyle = '#ffffff'; g.fillRect(0,0,128,128);
  g.fillStyle = '#7f95a3'; g.fillRect(0, 40, 128, 24);           // ribbon window
  g.fillStyle = '#e6dccf'; g.fillRect(0, 76, 128, 12);           // balcony band
  g.fillStyle = '#cfc4b8'; g.fillRect(0, 88, 128, 3);
});
bauhausTex.wrapS = bauhausTex.wrapT = THREE.RepeatWrapping;
const bauhausMats = [0xfbf7ef, 0xf6eedf, 0xf2ead8, 0xfff8ec].map(c => new THREE.MeshStandardMaterial({color:c, map:bauhausTex, roughness:0.9}));
function bauhaus(w, d, h, side){
  const g = new THREE.Group(), mat = bauhausMats[(rnd()*4)|0];
  const geo = new THREE.BoxGeometry(w, h, d); scaleUV(geo, w, h);
  put(g, new THREE.Mesh(geo, mat), 0, h/2, 0);
  const r = Math.min(w, d) * 0.3;                                   // rounded corner toward the street
  const cg = new THREE.CylinderGeometry(r, r, h, 20); scaleUV(cg, 6, h);
  put(g, new THREE.Mesh(cg, mat), -side*(w/2 - r*0.6), h/2, d/2 - r*0.6);
  const floors = Math.floor(h / 3.2);
  for(let f=1; f<floors; f++) put(g, box(0.7, 0.14, d*0.6, M(0xf4efe6, 0.9)), -side*(w/2 + 0.3), f*3.2, -d*0.1);   // balconies
  put(g, box(w*0.4, 1.2, d*0.4, mat), 0, h + 0.6, 0);                // rooftop room
  return g;
}
/* ---- skyline: the towers behind the White City ----
   Backdrop, so low detail by design: plain prisms (box, round, triangular) with a window grid from one shared
   tiling texture (one tile = one floor, 3.5 m, by one bay, 3 m). The grid is light floor slabs and mullions
   around darker panes, multiplied by the vertex colour: blue-grey for glass towers, white for residential
   high-rises (there the bays are stretched wide, so the panes read as long ribbon windows). Haze is baked into
   the vertex colours, stronger toward the top, so the towers fade into the sky and never compete with the
   street. All towers in a 48 m stretch of one side are merged into one mesh: one draw call, no shadows. */
const skyTex = canvasTex(32, 32, g => {
  g.fillStyle = '#c7c7c7'; g.fillRect(0, 0, 32, 32);                 // pane
  g.fillStyle = '#b3b3b3'; g.fillRect(0, 0, 32, 12);                 // lower part of the pane catches less sky
  g.fillStyle = '#ffffff'; g.fillRect(0, 27, 32, 5);                 // floor slab / spandrel
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 3, 32);                  // mullion
});
skyTex.wrapS = skyTex.wrapT = THREE.RepeatWrapping;
skyTex.anisotropy = 4;
const skyMat = new THREE.MeshStandardMaterial({ map: skyTex, vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
/* the towers get about 40% of the scene fog, so they show as hazy silhouettes far down the street (full fog would
   hide them entirely); the layout repeats once further back so they only ever recycle where even this fog hides them */
const SKY_FOG = 0.42;
skyMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('smoothstep( fogNear, fogFar, vFogDepth )', `smoothstep( fogNear, fogFar, vFogDepth * ${SKY_FOG.toFixed(2)} )`)); };
const GLASS = [0x5f86b0, 0x86a9cc, 0x4f76a0, 0x7095bc], WHITE = 0xf4f0e8, HAZE = new THREE.Color(0xd9e2ec);   // blue-grey glass; haze cool like the sky above the horizon
/* vertical prism on a footprint polygon (counter-clockwise, seen from above), from y0 to y1, with world-scale UVs */
function prism(pts, y0, y1, col, h, bay, out){
  const P = out.p, N = out.n, U = out.u, C = out.c, c = new THREE.Color(), base = new THREE.Color(col);
  const colAt = y => { const k = 0.14 + 0.36 * Math.min(1, y / h); return c.copy(base).lerp(HAZE, k); };   // aerial haze, more toward the top
  let run = 0;
  for (let i = 0; i < pts.length; i++){
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / len, nz = (bx - ax) / len, u0 = run / bay, u1 = (run + len) / bay; run += len;
    const quad = [[ax, y0, az, u0], [bx, y0, bz, u1], [bx, y1, bz, u1], [ax, y0, az, u0], [bx, y1, bz, u1], [ax, y1, az, u0]];
    for (const [x, y, z, u] of quad){ P.push(x, y, z); N.push(nx, 0, nz); U.push(u, y / 3.5); const k = colAt(y); C.push(k.r, k.g, k.b); }
  }
  const k = colAt(y1), cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  for (let i = 0; i < pts.length; i++){                               // flat roof, drawn in the slab colour
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    for (const [x, z] of [[cx, cz], [bx, bz], [ax, az]]){ P.push(x, y1, z); N.push(0, 1, 0); U.push(0.5, 0.95); C.push(k.r, k.g, k.b); }
  }
}
const rect = (w, d, s = 1) => [[-w/2*s, d/2*s], [w/2*s, d/2*s], [w/2*s, -d/2*s], [-w/2*s, -d/2*s]];
const ngon = (n, r, a0 = 0) => Array.from({length: n}, (_, i) => { const a = a0 - i * Math.PI * 2 / n; return [Math.cos(a) * r, Math.sin(a) * r]; });
const move = (pts, x, z) => pts.map(([a, b]) => [a + x, b + z]);
/* one tower into the chunk buffers. cyl and look come from the tower's own random draws */
function skyTower(out, x, z, w, d, h, cyl, look){
  const top = (pts, y0) => prism(move(pts, x, z), y0, y0 + 3, 0x8c96a0, h, 3, out);                     // plant room on the roof
  if (cyl){                                                           // round glass tower
    const r = Math.min(w, d) / 2; prism(move(ngon(14, r), x, z), 0, h, GLASS[look], h, 3, out); top(ngon(8, r * 0.45), h);
  } else if (look === 2){                                             // triangular glass tower
    const r = Math.min(w, d) * 0.62; prism(move(ngon(3, r, Math.PI / 2), x, z), 0, h, GLASS[2], h, 3, out); top(ngon(3, r * 0.4, Math.PI / 2), h);
  } else if (look === 3){                                             // white residential high-rise: lower, long ribbon windows
    const hh = h * 0.62; prism(move(rect(w, d), x, z), 0, hh, WHITE, hh, 9, out); top(rect(w, d, 0.4), hh);
  } else if (look === 1){                                             // glass tower with a setback crown
    prism(move(rect(w, d), x, z), 0, h * 0.8, GLASS[1], h, 3, out); prism(move(rect(w, d, 0.7), x, z), h * 0.8, h, GLASS[1], h, 3, out); top(rect(w, d, 0.3), h);
  } else {                                                            // plain glass slab
    prism(move(rect(w, d), x, z), 0, h, GLASS[0], h, 3, out); top(rect(w, d, 0.35), h);
  }
}
function skyMesh(out){
  if (out.geo) return skyMeshOf(out.geo);
  const g = out.geo = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.u, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
  g.computeBoundingSphere(); VOX_KEEP.add(g);
  return skyMeshOf(g);
}
function skyMeshOf(g){
  const m = new THREE.Mesh(g, skyMat); m.userData.vox = true; m.userData.noCast = true;   // backdrop: never casts
  return m;
}
function rothKiosk(){
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.3, 16), M(0xfbf5ea)), 0, 1.15, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.7, 16), M(0x2a3a44, 0.3)), 0, 1.5, 0);
  put(g, new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 16), M(0x2f8a6a, 0.7)), 0, 2.6, 0);
  for(let k=0;k<3;k++) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 8), M(0x2a2a30)), (k-1)*0.55, 0.37, 1.15);
  return g;
}
function bench(){
  const g = new THREE.Group(), wood = M(0xa07850), metal = M(0x3a4a5a, 0.5, 0.3);
  put(g, box(1.6, 0.08, 0.45, wood), 0, 0.45, 0); put(g, box(1.6, 0.4, 0.06, wood), 0, 0.7, -0.22);
  for(const sx of [-0.7, 0.7]) put(g, box(0.06, 0.45, 0.4, metal), sx, 0.22, 0);
  if(rnd() < 0.7){ const pp = person(); pp.g.scale.y = 0.62; pp.g.position.set(-0.3, 0.2, 0.05); g.add(pp.g); }
  return g;
}

/* places Rothschild scenery (order matters: seeded RNG) */
function buildRothschild(){
  // voxel ficus rows (same 27 draws per tree as before), each in its tree pit in the middle of the tree strip
  // (x -4.0..-3.3 on the left, 3.3..4.0 on the right); the right row sits half a gap behind the left one
  for(let i=0;i<FICS;i++){ const f = voxelFicus(rnd); f.position.set(-3.65, 0, 8 - i*FIC_GAP); recycle(f, FICS*FIC_GAP, 14, {d:[1]}); }   // centre of the 0.7 m tree strip
  for(let i=0;i<FICS;i++){ const f = voxelFicus(rnd); f.position.set(3.65, 0, 8 - FIC_GAP/2 - i*FIC_GAP); recycle(f, FICS*FIC_GAP, 14, {d:[1]}); }
  // voxel Bauhaus buildings: same draws (size, then the look the old material draw picked); a neighbour never repeats
  // the look before it, and every other building is mirrored front to back (rounded corner at the near or far end)
  for(const side of [1, -1]){
    let z = 12, prev = -1, n = 0;
    while(z > 12 - 190){
      const w = 7 + rnd()*5, d = 8 + rnd()*5, h = 9 + rnd()*6;
      let look = (rnd()*4)|0; if(look === prev) look = (look + 1) % 4; prev = look;
      const b = voxelBauhaus(w, d, h, side, look, (n++ & 1) === 1);
      b.position.set(side > 0 ? 14.4 + w/2 + rnd()*2 : -(14.8 + w/2 + rnd()*2), 0, z - d/2);
      recycle(b, 190, 20, {d:[1]});
      z -= d + 1 + rnd()*2.5;
    }
  }
  /* skyline: same random draws in the same order as the original towers; towers are grouped into 48 m chunks per
     side, each one mesh whose origin is its far end, so a chunk only jumps back once all its towers are behind you
     (and reappears beyond the fog) */
  const CH = 48;
  for(const side of [1, -1]){
    const chunks = new Map();
    let z = 0;
    while(z > -240){
      const w = 12 + rnd()*10, d = 12 + rnd()*10, h = 55 + rnd()*85;
      const cyl = rnd() < 0.25, look = (rnd()*4)|0, x = side*(30 + rnd()*18), tz = z - d/2;
      const k = Math.floor(-tz / CH), o = -(k + 1) * CH;              // chunk index and its far end
      if(!chunks.has(k)) chunks.set(k, {o, p:[], n:[], u:[], c:[]});
      skyTower(chunks.get(k), x, tz - o, w, d, h, cyl, look);
      z -= d + 10 + rnd()*20;
    }
    for(const ch of chunks.values()) for(const rep of [0, 1]){          // the skyline twice, 260 m apart, cycling over 520 m
      const m = skyMesh(ch); m.position.z = ch.o - rep*260; recycle(m, 520, 40, {d:[1]});
    }
  }
}
/* benches are placed later in the original order, after the beach people */
function buildBenches(){
  for(let i=0;i<10;i++){ const b = bench(); b.position.set(3.75, 0, -2 - i*18); b.rotation.y = -Math.PI/2; recycle(b, 180, 14, {d:[1]}); }
}

export { ficus, ficusLeaf, ficusBark, leafGeo, rothKiosk, bench, bauhaus, buildRothschild, buildBenches };
