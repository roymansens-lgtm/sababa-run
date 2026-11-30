import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { M, box, put, canvasTex, rnd } from '../core/helpers.js';

/* ================= ground ================= */
const LANES = [-2.2, 0, 2.2];
function plane(w, d, mat, x, y, z){ const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); p.rotation.x = -Math.PI/2; p.position.set(x, y, z); scene.add(p); return p; }
/* Cross-section, sea (-x) to city (+x):
   sea | sand | lower wooden deck | sitting-stairs | upper promenade (wave paving + bike lane) | sidewalk | city */
const LOW = -1.4;                                             // lower deck / sand level
// inland of the bike lane: palm median, 4-lane road, sidewalk, then buildings
const ROAD_L = 4.0, ROAD_R = 11.0;
const movers = [];   // recycled scenery: {obj, span, limit}
const world = {dist: 0};
const DISTRICTS = [
  {name:'TAYELET', he:'', sky:0xbfe6f2, sun:0xfff1dd, far:125},
  {name:'ROTHSCHILD', he:'', sky:0xf4d6a8, sun:0xffd2a0, far:190},
  {name:'JAFFA', he:'', sky:0x9fd6ff, sun:0xffe2b8, far:170},
];
const ONLY_D = null;         // set to a district index to preview just that area
const DISTRICT_LEN = 700;
const districtAt = x => ONLY_D !== null ? ONLY_D : Math.floor(Math.max(0, x) / DISTRICT_LEN) % DISTRICTS.length;
function applyDistrict(m){
  const dd = districtAt(world.dist - m.obj.position.z);
  if(m.d) m.obj.visible = m.d.includes(dd);
  if(m.byD) m.byD.forEach((c, i) => { if(c) c.visible = (i === dd); });
  if(m.mats) m.obj.material = m.mats[dd] || m.mats[0];
}
function recycle(obj, span, limit=14, opts={}){ const m = {obj, span, limit, ...opts}; movers.push(m); scene.add(obj); applyDistrict(m); return m; }
// textured ground strips, recycled in 8 m segments so they visibly move
function stripTex(w, h, draw){ return canvasTex(w, h, draw); }
const SEG = 8, SEGS = 17;
function strip(tex, width, x, y){
  const texs = Array.isArray(tex) ? tex : [tex];
  const mats = texs.map(t => new THREE.MeshStandardMaterial({map:t, roughness:0.92}));
  for(let i=0;i<SEGS;i++){
    const p = new THREE.Mesh(new THREE.PlaneGeometry(width, SEG), mats[0]);
    p.rotation.x = -Math.PI/2; p.position.set(x, y, 12 - SEG/2 - i*SEG);
    recycle(p, SEGS*SEG, 12 + SEG/2, mats.length > 1 ? {mats} : {});
  }
}
// 1 · wave paving (flowing bands, seamless along the run)
const waveTex = stripTex(512, 512, g => {
  g.fillStyle = '#4c4c52'; g.fillRect(0,0,512,512);
  const cols = ['#3e3e44', '#5c5c62', '#45454b', '#68686e', '#55555b'];
  for(let b=0;b<9;b++){
    const x0 = b*60 - 20, amp = 14 + (b%3)*6, cyc = 1 + (b%2), w = 18 + (b%4)*8;
    g.fillStyle = cols[b%5]; g.beginPath();
    for(let y=0;y<=512;y+=8) g.lineTo(x0 + Math.sin(y/512*Math.PI*2*cyc + b)*amp, y);
    for(let y=512;y>=0;y-=8) g.lineTo(x0 + w + Math.sin(y/512*Math.PI*2*cyc + b + 0.4)*amp, y);
    g.closePath(); g.fill();
  }
});
const rothPaveTex = stripTex(512, 512, g => {
  g.fillStyle = '#d8c7a6'; g.fillRect(0,0,512,512);
  for(let k=0;k<3000;k++){ g.fillStyle = `rgba(${Math.random()<.5?'120,95,60':'255,250,235'},${Math.random()*0.12})`; g.fillRect(Math.random()*512, Math.random()*512, 3, 3); }
  g.fillStyle = 'rgba(120,95,60,.25)'; for(let y=0;y<512;y+=64) g.fillRect(0, y, 512, 3);
  g.fillStyle = '#c9b38c'; g.fillRect(0,0,14,512); g.fillRect(498,0,14,512);
});
// Rothschild: the same strip paints road edge | tree strip | bike lane (lane 0) | gravel centre (lane 1)
const rothLeftTex = stripTex(512, 512, g => {
  const m = 512/5.6;                                     // px per metre, x = -4.5 at u = 0
  g.fillStyle = '#3b3b40'; g.fillRect(0, 0, 0.5*m, 512);
  g.fillStyle = '#e8e2d8'; g.fillRect(0.5*m - 4, 0, 8, 512); g.fillRect(1.2*m - 4, 0, 8, 512);
  g.fillStyle = '#cfc6b6'; g.fillRect(0.5*m + 4, 0, 0.7*m - 8, 512);                       // tree strip: paving stones (the trees stand in curbed pits)
  g.fillStyle = 'rgba(120,105,85,.35)'; for(let y=0;y<512;y+=28) g.fillRect(0.5*m + 4, y, 0.7*m - 8, 2);
  g.fillStyle = '#5cb85c'; g.fillRect(1.2*m + 4, 0, 2.2*m - 4, 512);                       // bike lane
  g.fillStyle = '#f4efe6'; g.fillRect(1.2*m + 4, 0, 6, 512); g.fillRect(3.4*m - 6, 0, 6, 512);
  g.strokeStyle = '#f4efe6'; g.lineWidth = 6; g.lineCap = 'round';
  const cx = 2.3*m, cy = 256;
  g.beginPath(); g.arc(cx-30, cy+22, 20, 0, Math.PI*2); g.stroke(); g.beginPath(); g.arc(cx+30, cy+22, 20, 0, Math.PI*2); g.stroke();
  g.beginPath(); g.moveTo(cx-30, cy+22); g.lineTo(cx-6, cy-8); g.lineTo(cx+20, cy-8); g.lineTo(cx+30, cy+22); g.moveTo(cx-6, cy-8); g.lineTo(cx+2, cy+22); g.lineTo(cx+20, cy-8); g.stroke();
  g.fillStyle = '#d8c7a6'; g.fillRect(3.4*m, 0, 2.2*m, 512);                               // gravel centre
  for(let k=0;k<2500;k++){ g.fillStyle = `rgba(${Math.random()<.5?'120,95,60':'255,250,235'},${Math.random()*0.16})`; g.fillRect(3.4*m + Math.random()*2.2*m, Math.random()*512, 3, 3); }
});
function cobbleTex(base, tones){                       // Jaffa: old sandstone cobbles, pixel-crisp
  const t = stripTex(128, 128, g => {
    g.fillStyle = base; g.fillRect(0,0,128,128);
    for(let y=0, r=0; y<128; y+=10, r++) for(let x=-(r%2)*7; x<128; x+=14){
      g.fillStyle = tones[(x*7 + y*3 + r) % tones.length]; g.fillRect(x+1, y+1, 12, 8);
    }
  });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
}
const jaffaCobTex = cobbleTex('#a88a62', ['#d9bf92', '#cfb282', '#e2cba2', '#c7a877', '#dcc49a']);
const jaffaCob2Tex = cobbleTex('#9c7f58', ['#cbb085', '#c2a476', '#d6bd92', '#bb9d6e']);
const jaffaQuayTex = stripTex(64, 64, g => { g.fillStyle = '#b89a6c'; g.fillRect(0,0,64,64);
  for(let y=0;y<64;y+=16) for(let x=(y/16%2)*16; x<64; x+=32){ g.fillStyle = ['#d8c096','#ccb187','#e0caa2'][(x+y)/16%3|0]; g.fillRect(x+1, y+1, 30, 14); } });
jaffaQuayTex.magFilter = THREE.NearestFilter;
// road markings: dashed lane lines, double centre line
const roadTex = stripTex(512, 512, g => {
  g.fillStyle = '#3b3b40'; g.fillRect(0,0,512,512);
  for(let k=0;k<2500;k++){ g.fillStyle = `rgba(255,255,255,${Math.random()*0.05})`; g.fillRect(Math.random()*512, Math.random()*512, 2, 2); }
  g.fillStyle = '#eeeae2';
  for(const x of [128, 384]) g.fillRect(x-4, 0, 8, 256);
  g.fillRect(246, 0, 6, 512); g.fillRect(260, 0, 6, 512);
  g.fillRect(0, 0, 6, 512); g.fillRect(506, 0, 6, 512);
});
const road2Tex = stripTex(512, 512, g => {
  g.fillStyle = '#3b3b40'; g.fillRect(0,0,512,512);
  for(let k=0;k<2500;k++){ g.fillStyle = `rgba(255,255,255,${Math.random()*0.05})`; g.fillRect(Math.random()*512, Math.random()*512, 2, 2); }
  g.fillStyle = '#eeeae2'; g.fillRect(252, 0, 8, 256); g.fillRect(0, 0, 6, 512); g.fillRect(506, 0, 6, 512);
});
// 2 · bike lane on the inland lane
const bikeTex = stripTex(256, 512, g => {
  g.fillStyle = '#5cb85c'; g.fillRect(0,0,256,512);
  g.fillStyle = 'rgba(255,255,255,.04)'; for(let k=0;k<1200;k++) g.fillRect(Math.random()*256, Math.random()*512, 2, 2);
  g.fillStyle = '#f4efe6'; g.fillRect(0,0,8,512); g.fillRect(248,0,8,512);
  g.strokeStyle = '#f4efe6'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = 128, cy = 256;                                   // bicycle symbol
  g.beginPath(); g.arc(cx-40, cy+30, 26, 0, Math.PI*2); g.stroke();
  g.beginPath(); g.arc(cx+40, cy+30, 26, 0, Math.PI*2); g.stroke();
  g.beginPath(); g.moveTo(cx-40, cy+30); g.lineTo(cx-8, cy-12); g.lineTo(cx+28, cy-12); g.lineTo(cx+40, cy+30);
  g.moveTo(cx-8, cy-12); g.lineTo(cx+2, cy+30); g.lineTo(cx+28, cy-12); g.moveTo(cx+28, cy-12); g.lineTo(cx+22, cy-30); g.lineTo(cx+36, cy-30);
  g.moveTo(cx-16, cy-24); g.lineTo(cx, cy-24); g.stroke();
});
const walkTex = stripTex(256, 512, g => {
  g.fillStyle = '#d9d2c6'; g.fillRect(0,0,256,512);
  g.fillStyle = 'rgba(90,80,70,.22)'; for(let y=0;y<512;y+=42) g.fillRect(0, y, 256, 3); for(let x=0;x<256;x+=64) g.fillRect(x, 0, 3, 512);
  g.fillStyle = '#e8e2d8'; g.fillRect(0,0,6,512); g.fillRect(250,0,6,512);
});
// lower wooden deck (bamboo planks)
const deckTex = stripTex(512, 512, g => {
  const tones = ['#c8955a', '#bf8a50', '#d09d63', '#c4904f'];
  for(let x=0;x<512;x+=32){ g.fillStyle = tones[(x/32)%4]; g.fillRect(x, 0, 32, 512); g.fillStyle = 'rgba(80,50,20,.35)'; g.fillRect(x, 0, 2, 512); }
  g.fillStyle = 'rgba(80,50,20,.25)'; for(let x=0;x<512;x+=32) g.fillRect(x, ((x*7)%512), 32, 2);
});
// left of the run: per-district ground, recycled in 8 m segments
const stepMat = M(0xd6cfc4, 0.9), stepEdge = M(0xc4bcb0, 0.9), curbMat = M(0xe8e2d8, 0.9);
const foamMat = new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.7});
const seaMat = M(0x2aa6c4, 0.35), sandMat = M(0xf2dcb0, 1), deckMat = new THREE.MeshStandardMaterial({map:deckTex, roughness:0.92});
const road2Mat = new THREE.MeshStandardMaterial({map:road2Tex, roughness:0.92});
const jaffaQuayMat = new THREE.MeshStandardMaterial({map:jaffaQuayTex, roughness:0.95}), jaffaSeaMat = new THREE.MeshStandardMaterial({color:0x2a9cc2, roughness:0.24});   // port water: glossier, so the low sunset sun lays a bright path on it
const segPlane = (parent, w, mat, x, y) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, SEG), mat); q.rotation.x = -Math.PI/2; q.position.set(x, y, 0); parent.add(q); return q; };

/* places the ground strips, district side-ground segments and whitecaps (order matters: seeded RNG) */
function buildGround(){
  plane(9.4, 260, M(0x4c4c52, 0.95), 0, -0.01, -100);           // upper promenade base
  plane(0.7, 260, M(0xcfc8bc, 0.95), 3.65, 0.02, -100);         // palm median
  put(scene, box(0.08, 0.14, 260, M(0xe8e2d8, 0.9)), 3.33, 0.07, -100);
  put(scene, box(0.08, 0.14, 260, M(0xe8e2d8, 0.9)), 3.97, 0.07, -100);
  plane(ROAD_R - ROAD_L, 260, M(0x3b3b40, 0.95), (ROAD_L + ROAD_R)/2, -0.02, -100);
  plane(3, 260, M(0xd2cbc0, 0.95), 12.5, 0.02, -100);           // sidewalk
  put(scene, box(0.1, 0.14, 260, M(0xe8e2d8, 0.9)), 11.05, 0.07, -100);
  plane(60, 260, M(0xb9ad9c, 1), 44, -0.03, -100);              // city ground
  strip([waveTex, rothLeftTex, jaffaCobTex], 5.6, -1.7, 0.003);
  strip([roadTex, road2Tex, road2Tex], ROAD_R - ROAD_L, (ROAD_L + ROAD_R)/2, 0.0);
  strip([bikeTex, walkTex, jaffaCob2Tex], 2.2, 2.2, 0.004);
  for(let i=0;i<SEGS;i++){
    const g = new THREE.Group(); g.position.z = 12 - SEG/2 - i*SEG;
    const tay = new THREE.Group(), roth = new THREE.Group(), diz = new THREE.Group(); g.add(tay); g.add(roth); g.add(diz);
    // Tayelet: sitting-stairs, wooden deck, sand, foam, sea
    for(let k=0;k<3;k++){
      const top = -0.35*(k+1), h = top - LOW + 0.01;
      put(tay, box(0.6, h, SEG, stepMat), -4.8 - k*0.6, LOW + h/2, 0);
      put(tay, box(0.6, 0.012, SEG, stepEdge), -4.8 - k*0.6 + 0.24, top + 0.006, 0);
    }
    put(tay, box(0.05, 0.36, SEG, stepEdge), -4.52, -0.17, 0);
    segPlane(tay, 3.6, deckMat, -8.1, LOW + 0.005);
    segPlane(tay, 10.2, sandMat, -15.0, LOW - 0.01);
    segPlane(tay, 0.9, foamMat, -20.1, LOW - 0.06);
    segPlane(tay, 400, seaMat, -220, LOW - 0.1);
    // Rothschild: ficus strip, side road, sidewalk, city
    segPlane(roth, 7, road2Mat, -8.0, 0.0);
    put(roth, box(0.1, 0.14, SEG, curbMat), -11.55, 0.07, 0);
    segPlane(roth, 3, M(0xd2cbc0, 0.95), -13.1, 0.0);
    segPlane(roth, 120, M(0xb9ad9c, 1), -74.6, -0.02);
    put(roth, box(0.2, LOW*-1 + 0.2, SEG, M(0x9a9088, 1)), -4.6, LOW/2, 0);       // fills the gap where the beach level drops
    // Jaffa: market strip + stone quay, then the port water
    segPlane(diz, 5.6, jaffaQuayMat, -7.3, 0.002);
    put(diz, box(0.6, 1.4, SEG, M(0xc9a978, 0.95)), -10.4, -0.7, 0);              // quay wall
    put(diz, box(0.7, 0.18, SEG, M(0xe2cba2, 0.9)), -10.4, 0.09, 0);               // quay coping
    segPlane(diz, 400, jaffaSeaMat, -210, -1.1);
    put(diz, box(0.2, LOW*-1 + 0.2, SEG, M(0xc9a978, 1)), -4.6, LOW/2, 0);
    put(diz, box(0.14, 0.14, SEG, M(0xe2cba2, 0.9)), -4.62, 0.07, 0);
    recycle(g, SEGS*SEG, 12 + SEG/2, {byD:[tay, roth, diz]});
  }

  for(let i=0;i<34;i++){                                        // whitecaps on the sea
    const w = box(1 + rnd()*2, 0.02, 0.18, new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.55}));
    w.position.set(-23 - rnd()*45, LOW - 0.08, 12 - rnd()*170); recycle(w, 170, 14, {d:[0]});
  }
}

export { LANES, LOW, ROAD_L, ROAD_R, plane, movers, world, DISTRICTS, ONLY_D, DISTRICT_LEN, districtAt, applyDistrict,
  recycle, SEG, SEGS, foamMat, buildGround };
