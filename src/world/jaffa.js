import * as THREE from 'three';
import { M, box, put, grp, canvasTex, rnd } from '../core/helpers.js';
import { recycle } from './chunks.js';
import { fanPalm, lamp } from './tayelet.js';
import { sceneAnims } from './anims.js';
import { voxelJaffaHouse, voxelTower } from './models/bauhaus.js';
import { voxelStall } from './models/stall.js';
import { jaffaPerson } from './models/jaffanpc.js';
import { quality } from '../core/lighting.js';
const LOD_K = quality === 'low' ? 0.7 : 1;                              // phones switch to the lighter versions sooner

// ---- Jaffa: old stone houses with arches, flea-market stalls, port with fishing boats, clock tower, hill ----
const stoneCols = [0xe2c896, 0xd9b77e, 0xeed5a6, 0xd2ab72, 0xe8cf9e];
const shutterCols = [0x2a8fd8, 0x2fb5a8, 0x3a6fb0, 0x5aa0c8, 0x8a5a3c];
const archDark = M(0x3a2a20, 0.8);
function archWindow(parent, f, x, y, z, w, h, col){                // a stepped voxel arch facing direction f
  put(parent, box(0.12, h, w, archDark), x, y, z);
  put(parent, box(0.12, 0.14, w*0.7, archDark), x, y + h/2 + 0.07, z);
  put(parent, box(0.12, 0.12, w*0.36, archDark), x, y + h/2 + 0.2, z);
  if(col !== undefined) put(parent, box(0.14, h*0.9, 0.12, M(col, 0.7)), x + f*0.02, y, z + w/2 + 0.08);
}
function oldHouse(w, d, h, side){
  const g = new THREE.Group(), f = -side, stone = M(stoneCols[(rnd()*stoneCols.length)|0], 0.95);
  put(g, box(w, h, d, stone), 0, h/2, 0);
  put(g, box(w + 0.2, 0.3, d + 0.2, M(0xf2dfb6, 0.9)), 0, h + 0.15, 0);                   // parapet
  const fx = f*(w/2 + 0.02), floors = Math.max(1, Math.floor(h/3));
  const col = shutterCols[(rnd()*shutterCols.length)|0];
  for(let fl=0; fl<floors; fl++) for(let z = -d/2 + 1.4; z <= d/2 - 1.2; z += 2.2){
    if(fl === 0 && Math.abs(z) < 1.2){ archWindow(g, f, fx, 1.3, z, 1.4, 2.4, col); continue; }  // arched door
    archWindow(g, f, fx, fl*3 + 1.6, z, 0.8, 1.2, rnd() < 0.6 ? col : undefined);
  }
  if(rnd() < 0.5) put(g, box(0.9, 0.12, d*0.5, M(0xf2dfb6, 0.9)), f*(w/2 + 0.45), Math.min(h - 1, 4.2), 0);   // little balcony
  if(rnd() < 0.35){ const dome = grp(g, 0, h + 0.3, 0); [1.6, 1.2, 0.8, 0.4].forEach((s2, k) => put(dome, box(s2, 0.3, s2, M(0xf2e6cc, 0.9)), 0, k*0.3 + 0.15, 0)); }
  if(rnd() < 0.4) put(g, box(0.06, 1.6, d*0.8, M(0x3fa84a, 0.8)), fx + f*0.05, h*0.55, 0);  // climbing bougainvillea
  if(rnd() < 0.4){ const b = put(g, box(0.3, 1.8, 1.2, M(0xe0408a, 0.8)), fx + f*0.15, h - 1.2, d*0.25); }
  return g;
}
function clockTower(){
  const g = new THREE.Group(), stone = M(0xe8cf9e, 0.9), trim = M(0xf6e6c4, 0.9);
  put(g, box(4, 8, 4, stone), 0, 4, 0);
  archWindow(g, -1, -2.02, 2.2, 0, 1.8, 3.2);
  put(g, box(3.2, 5, 3.2, stone), 0, 10.5, 0);
  put(g, box(3.6, 0.4, 3.6, trim), 0, 8.2, 0); put(g, box(3.6, 0.4, 3.6, trim), 0, 13.1, 0);
  for(const [x, z, ry] of [[-1.62, 0, 0], [0, 1.62, Math.PI/2], [0, -1.62, Math.PI/2]]){
    const c = grp(g, x, 11, z); c.rotation.y = ry;
    put(c, box(0.08, 1.6, 1.6, M(0xffffff, 0.6)), 0, 0, 0);
    put(c, box(0.1, 0.6, 0.12, M(0x161210, 0.6)), 0, 0.25, 0);
    put(c, box(0.1, 0.12, 0.5, M(0x161210, 0.6)), 0, 0, 0.2);
  }
  put(g, box(2.2, 1.6, 2.2, stone), 0, 14.1, 0);
  put(g, box(1.2, 0.8, 1.2, trim), 0, 15.3, 0);
  put(g, box(0.16, 1.4, 0.16, M(0x2a2a30, 0.6)), 0, 16.4, 0);
  return g;
}
function bellTower(){
  const g = new THREE.Group(), ochre = M(0xd98a4a, 0.85), trim = M(0xf2dfb6, 0.9);
  put(g, box(3.2, 14, 3.2, ochre), 0, 7, 0);
  for(const y of [4.5, 9.5]) put(g, box(3.4, 0.35, 3.4, trim), 0, y, 0);
  archWindow(g, -1, -1.62, 11.6, 0, 1.2, 2.2);
  put(g, box(2.4, 1.4, 2.4, ochre), 0, 14.7, 0);
  put(g, box(1.6, 1.0, 1.6, ochre), 0, 15.9, 0);
  put(g, box(0.18, 1.8, 0.18, M(0x2a2a30, 0.6)), 0, 17.3, 0);
  return g;
}
function minaret(){
  const g = new THREE.Group(), stone = M(0xeed5a6, 0.9), trim = M(0xf6e6c4, 0.9), green = M(0x2f7a4a, 0.7);
  put(g, box(2.2, 12, 2.2, stone), 0, 6, 0);
  for(let k=0;k<3;k++) archWindow(g, -1, -1.12, 3 + k*3.2, 0, 0.5, 1.0);
  put(g, box(3.0, 0.4, 3.0, trim), 0, 12.2, 0); put(g, box(2.9, 0.6, 2.9, M(0xd9b77e, 0.9)), 0, 12.7, 0);
  put(g, box(1.6, 3, 1.6, stone), 0, 14.5, 0);
  [1.6, 1.2, 0.8, 0.4].forEach((w, k) => put(g, box(w, 0.4, w, green), 0, 16.2 + k*0.4, 0));
  put(g, box(0.12, 1.0, 0.12, M(0xc9a24a, 0.4)), 0, 18.2, 0);
  return g;
}
// flea-market stalls on the left: canopy, table of goods, hanging rugs
const rugCols = [[0xc0392b, 0xf6c445], [0x2a6fb0, 0xf2dfb6], [0x8a3a6a, 0x2fb5a8], [0xd98a4a, 0x3a2a20], [0x2f7a4a, 0xe2553b]];
const KILIM_PALS = [
  ['#9e1b1b', '#e9c46a', '#1d3557', '#f2e6cc'], ['#1d3557', '#c0392b', '#f2e6cc', '#e9a23b'],
  ['#7a1f3d', '#2a9d8f', '#f2e6cc', '#e9c46a'], ['#b5541c', '#1f3d2b', '#f2e6cc', '#9e1b1b'], ['#2b2d6e', '#d98a4a', '#f2e6cc', '#8a1c1c']];
const kilimTex = KILIM_PALS.map(([bg, a, b, c]) => {
  const t = canvasTex(16, 24, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 16, 24);
    g.fillStyle = c; g.fillRect(0, 0, 16, 1); g.fillRect(0, 23, 16, 1); g.fillRect(0, 0, 1, 24); g.fillRect(15, 0, 1, 24);
    g.fillStyle = b; for(let y=2; y<22; y+=4) for(let x=2; x<14; x+=4) g.fillRect(x + ((y/4)%2 ? 2 : 0), y, 1, 1);
    for(const cy of [6, 12, 18]){                                         // stacked diamond medallions
      for(let k=0;k<4;k++){ g.fillStyle = k%2 ? b : a; g.fillRect(8 - (3-k), cy - k, (3-k)*2, 1); g.fillRect(8 - (3-k), cy + k, (3-k)*2, 1); }
      g.fillStyle = c; g.fillRect(7, cy - 1, 2, 2);
    }
    g.fillStyle = a; for(let x=1; x<15; x+=2){ g.fillRect(x, 1, 1, 1); g.fillRect(x, 22, 1, 1); }
  });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
});
const kilimMats = kilimTex.map(t => new THREE.MeshStandardMaterial({map:t, roughness:0.95}));
function rug(parent, x, y, z, w, h, ry){
  const r = grp(parent, x, y, z); r.rotation.y = ry || 0;
  put(r, box(0.05, h, w, kilimMats[(rnd()*kilimMats.length)|0]), 0, 0, 0);
  for(let k=0; k<Math.round(w/0.12); k++) put(r, box(0.04, 0.12, 0.04, M(0xf2e6cc, 0.9)), 0, -h/2 - 0.06, -w/2 + 0.06 + k*0.12);   // fringe
  return r;
}
// shop signs with Arabic lettering, drawn small and kept pixel-crisp
function arabicSign(word, bg, fg){
  const t = canvasTex(96, 32, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 96, 32);
    g.fillStyle = fg; g.fillRect(0, 0, 96, 2); g.fillRect(0, 30, 96, 2);
    g.font = 'bold 20px "Geeza Pro", "Noto Naskh Arabic", "Arial", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl'; g.fillText(word, 48, 17);
  });
  t.magFilter = THREE.NearestFilter; return new THREE.MeshStandardMaterial({map:t, roughness:0.8});
}
const SIGN_MATS = {
  bakery: arabicSign('مخبز', '#1f6b3a', '#f6e7b4'), coffee: arabicSign('قهوة', '#7a1f1f', '#f6e7b4'),
  hummus: arabicSign('حمص', '#f2e6cc', '#1f3d2b'), market: arabicSign('سوق', '#1d3557', '#f2e6cc'),
  shisha: arabicSign('أرجيلة', '#2b2d6e', '#e9c46a'), sweets: arabicSign('حلويات', '#b5541c', '#fff4d6'),
};
const SIGN_KEYS = Object.keys(SIGN_MATS);
function sign(parent, key, x, y, z, w, ry){ const s2 = put(parent, box(0.1, w/3, w, SIGN_MATS[key]), x, y, z); s2.rotation.y = ry || 0; return s2; }
// brass lanterns with coloured glass
const lanternGlass = [0xff5a3a, 0x3ac8ff, 0x7fe05a, 0xffd23f].map(c => new THREE.MeshBasicMaterial({color:c}));
function lantern(parent, x, y, z){
  const l = grp(parent, x, y, z), brass = M(0xc9a24a, 0.4);
  put(l, box(0.02, 0.3, 0.02, brass), 0, 0.25, 0);
  put(l, box(0.22, 0.05, 0.22, brass), 0, 0.08, 0);
  put(l, box(0.18, 0.26, 0.18, lanternGlass[(rnd()*4)|0]), 0, -0.1, 0);
  put(l, box(0.22, 0.05, 0.22, brass), 0, -0.25, 0);
  put(l, box(0.08, 0.08, 0.08, brass), 0, -0.32, 0);
  return l;
}
function marketStall(){
  const g = new THREE.Group(), wood = M(0x7a5a3a, 0.9), canvasC = [0xf2dfb6, 0xe2553b, 0x2fb5a8, 0xf6c445][(rnd()*4)|0];
  for(const [x, z] of [[-1.1, -1.4], [1.1, -1.4], [-1.1, 1.4], [1.1, 1.4]]) put(g, box(0.1, 2.5, 0.1, wood), x, 1.25, z);
  put(g, box(2.6, 0.14, 3.2, M(canvasC, 0.9)), 0, 2.55, 0).rotation.z = -0.12;
  put(g, box(1.2, 0.8, 2.6, wood), 0.4, 0.4, 0);
  for(let k=0;k<6;k++){ const c = [0xc0392b, 0x2a8fd8, 0xf6c445, 0xd2ab72, 0x2fb5a8, 0xffffff][(rnd()*6)|0];
    put(g, box(0.25, 0.2 + rnd()*0.3, 0.25, M(c, 0.7)), 0.1 + (k%2)*0.5, 0.92, -1 + k*0.4); }
  rug(g, -1.1, 1.3, 0, 2.2, 1.9);
  sign(g, rnd() < 0.5 ? 'market' : 'sweets', 1.15, 2.95, 0, 1.8);
  lantern(g, 0.9, 2.3, -1.0); lantern(g, 0.9, 2.3, 1.0);
  return g;
}
// bakery: a small stone shop open to the street, racks of sesame bread rings and pastries
function bakery(){
  const g = new THREE.Group(), stone = M(0xe2c896, 0.95), wood = M(0x8a5a3c, 0.9);
  put(g, box(3.2, 3.4, 3.6, stone), -0.4, 1.7, 0);
  put(g, box(0.14, 2.4, 2.4, M(0x3a2a20, 0.8)), 1.22, 1.3, 0);                      // open arch
  put(g, box(0.14, 0.3, 1.6, M(0x3a2a20, 0.8)), 1.22, 2.65, 0);
  sign(g, rnd() < 0.6 ? 'bakery' : 'hummus', 1.26, 3.1, 0, 2.4);
  put(g, box(1.0, 0.9, 2.2, wood), 1.8, 0.45, 0);                                    // counter
  const crust = M(0xd08a3a, 0.8), sesame = M(0xf2dfb6, 0.8);
  for(let k=0;k<4;k++){ const z = -0.75 + k*0.5; put(g, box(0.06, 0.9, 0.06, wood), 1.8, 1.35, z);
    for(let n=0;n<3;n++){ put(g, box(0.36, 0.1, 0.36, crust), 1.8, 1.05 + n*0.25, z); put(g, box(0.16, 0.11, 0.16, sesame), 1.8, 1.05 + n*0.25, z); } }
  for(let k=0;k<6;k++) put(g, box(0.22, 0.12, 0.3, M([0xe8b04a, 0xc77a2a, 0xf2d27a][k%3], 0.8)), 1.6 + (k%2)*0.35, 0.96, -0.9 + (k>>1)*0.7);
  put(g, box(0.9, 0.12, 3.4, M(0xc0392b, 0.8)), 1.95, 2.6, 0).rotation.z = -0.25;      // awning
  return g;
}
// shisha bar: low cushions, low tables, hookahs and a string of lights under a canopy
function shishaBar(){
  const g = new THREE.Group(), wood = M(0x6b4429, 0.9), canvasC = [0x8a3a6a, 0x2f7a4a, 0xc0392b][(rnd()*3)|0];
  for(const [x, z] of [[-1.3, -1.6], [1.3, -1.6], [-1.3, 1.6], [1.3, 1.6]]) put(g, box(0.1, 2.6, 0.1, wood), x, 1.3, z);
  put(g, box(2.8, 0.14, 3.4, M(canvasC, 0.9)), 0, 2.65, 0);
  put(g, box(2.4, 0.12, 0.14, M(0xf6c445, 0.9)), 0, 2.45, 1.62);
  const bulb = new THREE.MeshBasicMaterial({color:0xfff0a8});
  for(let k=0;k<6;k++) put(g, box(0.1, 0.1, 0.1, bulb), -1.1 + k*0.44, 2.36 - (k%2)*0.08, 1.62);
  for(const z of [-0.9, 0.9]){
    put(g, box(0.7, 0.3, 0.7, wood), 0.2, 0.15, z);                                 // low table
    for(const sx of [-1, 1]) put(g, box(0.5, 0.25, 0.9, M(rugCols[(rnd()*rugCols.length)|0][0], 0.9)), 0.2 + sx*0.75, 0.13, z);   // floor cushions
    const hk = grp(g, 0.2, 0.3, z);                                                  // hookah
    put(hk, box(0.2, 0.22, 0.2, M(0x2a6fb0, 0.3)), 0, 0.11, 0);
    put(hk, box(0.05, 0.5, 0.05, M(0xc9a24a, 0.4)), 0, 0.45, 0);
    put(hk, box(0.16, 0.1, 0.16, M(0x8a5a3c, 0.6)), 0, 0.72, 0);
    put(hk, box(0.03, 0.03, 0.45, M(0x2f7a4a, 0.6)), 0.12, 0.3, 0.18).rotation.x = 0.4;
  }
  rug(g, -1.3, 1.2, 0, 2.6, 1.8);
  sign(g, rnd() < 0.5 ? 'shisha' : 'coffee', 1.4, 3.0, 0, 2.2);
  for(let k=0;k<3;k++) lantern(g, 0.5, 2.25, -1.1 + k*1.1);
  // two old friends over a backgammon board, coffee pot on the side
  const tb = grp(g, -0.4, 0, 0);
  put(tb, box(0.6, 0.5, 0.6, M(0x6b4429, 0.9)), 0, 0.25, 0);
  put(tb, box(0.5, 0.04, 0.5, M(0xe9c46a, 0.8)), 0, 0.52, 0);
  for(let k=0;k<5;k++) put(tb, box(0.05, 0.03, 0.05, M(k%2 ? 0xffffff : 0x161210, 0.6)), -0.18 + k*0.09, 0.55, (k%2 ? 0.12 : -0.12));
  put(tb, box(0.1, 0.16, 0.1, M(0xc9a24a, 0.4)), 0.22, 0.62, 0.2);
  for(const sz of [-1, 1]){
    const m = grp(tb, 0, 0, sz*0.6), skinM = M([0xb87a52, 0xc98f62, 0x9a6440][(rnd()*3)|0], 0.8), shirt = M([0xf2f2ef, 0x6d8aa8, 0x8a6a4c][(rnd()*3)|0], 0.9);
    put(m, box(0.4, 0.25, 0.4, M(0x6b4429, 0.9)), 0, 0.12, 0);                       // stool
    put(m, box(0.38, 0.5, 0.24, shirt), 0, 0.55, 0);
    put(m, box(0.26, 0.26, 0.26, skinM), 0, 0.95, 0);
    put(m, box(0.27, 0.06, 0.27, M(0xd8d8d8, 0.9)), 0, 1.1, 0);                     // grey hair
    put(m, box(0.12, 0.03, 0.02, M(0xd8d8d8, 0.9)), 0, 0.9, -sz*0.14);              // moustache
    for(const sx of [-1, 1]) put(m, box(0.12, 0.13, 0.36, M(0x3a3a40, 0.9)), sx*0.1, 0.28, -sz*0.16);
  }
  return g;
}
// spice stall: wooden sacks with coloured mounds
function spiceStall(){
  const g = marketStall(), wood = M(0x7a5a3a, 0.9);
  for(let k=0;k<6;k++){ const z = -1.0 + (k%3)*0.95, x = 0.7 + (k>>1&1)*0.05 + (k>2 ? -0.55 : 0);
    put(g, box(0.5, 0.5, 0.5, M(0xd8c096, 0.9)), x + 1.0, 0.25, z);
    put(g, box(0.38, 0.2, 0.38, M([0xd9531e, 0xf2c12e, 0x8a3a1a, 0x5a8a3a, 0xe8961e, 0xb8261e][k], 0.9)), x + 1.0, 0.58, z);
    put(g, box(0.2, 0.12, 0.2, M([0xd9531e, 0xf2c12e, 0x8a3a1a, 0x5a8a3a, 0xe8961e, 0xb8261e][k], 0.9)), x + 1.0, 0.72, z); }
  return g;
}
/* the voxel flea-market stall (models/stall.js) in place of the old box one: it uses up exactly the 17 random draws
   the old stall made, so everything placed after it stays where it was. Variants cycle rugs / lamps / antiques. */
let stallN = 0;
function voxelMarketStall(){
  for (let k = 0; k < 17; k++) rnd();
  const g = new THREE.Group(), st = voxelStall(stallN++ % 3, LOD_K); st.rotation.y = Math.PI / 2; g.add(st);   // facing the promenade
  return g;
}
/* the old box house's random draws, in the same order (stone colour, shutter colour, one per window, then balcony,
   dome, vine, bougainvillea): the voxel house takes its look from the first two */
function oldHouseDraws(w, d, h){
  const stone = rnd(), col = rnd(), floors = Math.max(1, Math.floor(h/3));
  for(let fl=0; fl<floors; fl++) for(let z = -d/2 + 1.4; z <= d/2 - 1.2; z += 2.2){ if(fl === 0 && Math.abs(z) < 1.2) continue; rnd(); }
  for(let k=0;k<4;k++) rnd();
  return Math.floor(stone * 5) + Math.floor(col * 5);
}
const JAFFA_SHOPS = [voxelMarketStall, bakery, spiceStall, shishaBar, voxelMarketStall, bakery, shishaBar, spiceStall];
// fishing boats moored off the quay, gently bobbing
const boatCols = [[0x2a8fd8, 0xffffff], [0xffffff, 0x2fb5a8], [0xe2553b, 0xffffff], [0xf6c445, 0x2a6fb0]];
function fishingBoat(){
  const g = new THREE.Group(), [hc, sc] = boatCols[(rnd()*boatCols.length)|0];
  put(g, box(1.8, 0.7, 5, M(hc, 0.7)), 0, 0.35, 0);
  put(g, box(1.4, 0.5, 1.2, M(hc, 0.7)), 0, 0.3, 3.0);
  put(g, box(0.8, 0.4, 0.8, M(hc, 0.7)), 0, 0.3, 3.8);
  put(g, box(1.84, 0.14, 5.04, M(sc, 0.7)), 0, 0.62, 0);
  put(g, box(1.2, 1.0, 1.4, M(0xffffff, 0.7)), 0, 1.2, -0.8);
  put(g, box(1.22, 0.3, 1.42, M(sc, 0.7)), 0, 1.8, -0.8);
  put(g, box(0.1, 3.2, 0.1, M(0x8a5a3c, 0.8)), 0, 2.2, 0.8);
  return g;
}
const boats = [];
const boatsAnim = (t => boats.forEach(b => { b.position.y = -1.1 + Math.sin(t*1.6 + b.userData.ph)*0.08; b.rotation.z = Math.sin(t*1.3 + b.userData.ph)*0.04; }));

/* places Jaffa scenery (order matters: seeded RNG) */
function buildJaffa(){
  let prevLook = -1, n = 0;
  for(let z = 12; z > 12 - 190;){                                          // right side, across the road: voxel sandstone houses (built in the workers)
    const w = 6 + rnd()*4, d = 6 + rnd()*5, h = 6 + rnd()*7;
    let look = oldHouseDraws(w, d, h) % 4; if(look === prevLook) look = (look + 1) % 4; prevLook = look;   // neighbours never share a look
    const b = voxelJaffaHouse(w, d, h, 1, look, (n++ & 1) === 1); b.position.set(14.4 + w/2 + rnd()*1.5, 0, z - d/2); recycle(b, 190, 20, {d:[2]});
    z -= d + 0.2 + rnd()*1;
  }
  for(let z = 0; z > -200;){                                               // old Jaffa rising on the hill behind
    const w = 7 + rnd()*6, d = 7 + rnd()*6, h = 5 + rnd()*6, step = 4 + rnd()*7;
    const look = oldHouseDraws(w, d, h) % 4, b = voxelJaffaHouse(w, d, h, 1, look, (n++ & 1) === 1, false); b.position.set(26 + rnd()*14, step, z - d/2);
    put(b, box(w + 3, step, d + 3, M(0xc9a978, 1)), 0, -step/2, 0);       // terrace under it
    recycle(b, 200, 30, {d:[2]}); z -= d + 2 + rnd()*5;
  }
  for(const z of [-40, -135]){ const c = voxelTower(); c.rotation.y = -Math.PI / 2; c.position.set(17.5, 0, z); recycle(c, 190, 30, {d:[2]}); }   // the voxel clock tower, doorway to the street
  { const b = bellTower(); b.position.set(34, 12, -120); recycle(b, 200, 40, {d:[2]}); }
  { const m = minaret(); m.position.set(22, 0, -95); recycle(m, 190, 30, {d:[2]}); }
  for(let i=0;i<16;i++){ const m = JAFFA_SHOPS[i % JAFFA_SHOPS.length](); m.position.set(-7.4, 0, 8 - i*11.5 - rnd()*2); recycle(m, 184, 14, {d:[2]}); }
  for(let i=0;i<10;i++){ const p = fanPalm(7 + rnd()*3); p.position.set(-9.6, 0, 2 - i*18); recycle(p, 180, 14, {d:[2]}); }
  for(let i=0;i<8;i++){ const l = lamp(); l.position.set(-5.0, 0, 6 - i*22); l.rotation.y = Math.PI; recycle(l, 176, 14, {d:[2]}); }
  for(let i=0;i<10;i++){ const b = fishingBoat(); b.position.set(-13.5 - (i%3)*3.4 - rnd(), -1.1, 6 - i*17); b.rotation.y = (rnd() - 0.5)*0.5; b.userData.ph = rnd()*6;
    recycle(b, 170, 14, {d:[2]}); boats.push(b); }
  for(let i=0;i<10;i++){ const r = box(3 + rnd()*3, 1.6 + rnd(), 2.5 + rnd()*2, M([0x8f8a80, 0x7d786f, 0xa29d92][i%3], 1));     // breakwater rocks
    r.position.set(-34 - rnd()*4, -0.6, 6 - i*18); r.rotation.y = rnd(); recycle(r, 180, 14, {d:[2]}); }
  sceneAnims.push(boatsAnim);
  placeJaffaPeople();
}

/* Jaffa people (scenery): shoppers at the stalls, a ka'ak seller by a bakery, fishermen on the quay edge with their
   lines in the water, tourists photographing the clock tower and the sea. Placed last and with fixed spots, so they
   take nothing from the world's random sequence (the run stays the same). 9 baked figures, reused. */
function placeJaffaPeople(){
  const put1 = (o, x, z, ry) => { o.position.set(x, 0, z); o.rotation.y = ry; recycle(o, 184, 14, {d:[2]}); };
  const W = -Math.PI / 2, E = Math.PI / 2;                                 // facing the sea / facing the road
  // shoppers browsing a stall (the stalls stand at x -7.4, facing the promenade)
  [[0, 1, 0], [2, 2, 1], [4, 3, 0], [6, 1, 1], [9, 2, 0], [12, 3, 1]].forEach(([i, sd, v]) => put1(jaffaPerson('shopper', sd, v), -5.75, 8 - i * 11.5 - 1.0 + v * 0.6, W + (v ? 0.3 : -0.2)));
  put1(jaffaPerson('vendor', 1), -5.5, 8 - 5 * 11.5 - 4.5, E - 0.3);                       // ka'ak seller by a bakery
  // fishermen on the quay edge, rods out over the water
  [[-20, 1], [-62, 2], [-105, 1], [-150, 2]].forEach(([z, sd], k) => put1(jaffaPerson('fisher', sd), -9.75, z, W + (k & 1 ? 0.15 : -0.1)));
  // tourists: one photographing the clock tower across the road, one with a map, one photographing the sea
  put1(jaffaPerson('tourist', 1, 0), -5.9, -31, Math.atan2(23, -9));                     // between two stalls, at the promenade edge
  put1(jaffaPerson('tourist', 2, 1), -6.0, -90, E - 0.4);
  put1(jaffaPerson('tourist', 3, 0), -9.2, -128, W + 0.4);
}

export { rug, rugCols, kilimMats, buildJaffa };
