import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { VOX_KEEP } from '../core/voxelize.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, box, put, grp, canvasTex } from '../core/helpers.js';
import { G } from '../game/state.js';
import { sfx } from '../sound.js';
import { $, showBanner } from '../ui/dom.js';
import { styleOf, equip } from '../shop/catalog.js';
import { runner } from '../player/player.js';

/* coins: shekels */
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8); coinGeo.rotateX(Math.PI/2); coinGeo.rotateZ(Math.PI/8);
const coinFaceTex = canvasTex(16, 16, g => {
  const glyph = ["sssss.s","s...s.s","s.s.s.s","s.s.s.s","s.s.s.s","s.s...s","s.sssss"];
  for(let y=0;y<16;y++) for(let x=0;x<16;x++){
    const d = Math.hypot(x-7.5, y-7.5); let c = d > 6.6 ? '#e8960f' : '#ffd23f';
    if(c === '#ffd23f' && x + y < 9 && d > 3.5) c = '#fff1a0';
    const gx = x-4, gy = y-4; if(gx>=0 && gx<7 && gy>=0 && gy<7 && glyph[gy][gx] === 's') c = '#9a5f08';
    g.fillStyle = c; g.fillRect(x, y, 1, 1);
  }
});
coinFaceTex.magFilter = THREE.NearestFilter; coinFaceTex.minFilter = THREE.NearestFilter;
const coinSide = new THREE.MeshStandardMaterial({color:0xe8960f, roughness:0.7, flatShading:true, emissive:0x6a3e00, emissiveIntensity:.25});
const coinFace = new THREE.MeshStandardMaterial({map:coinFaceTex, roughness:0.7, emissive:0x6a3e00, emissiveIntensity:.2});
const coinMats = [coinSide, coinFace, coinFace];
const gemGeo = new THREE.OctahedronGeometry(0.34, 0); gemGeo.scale(1, 1.25, 1); VOX_KEEP.add(gemGeo); VOX_KEEP.add(coinGeo);
const gemMat = new THREE.MeshStandardMaterial({color:0x5fe3ff, roughness:0.12, metalness:0.3, emissive:0x1a7fd6, emissiveIntensity:0.55, flatShading:true});
const gemObjs = [];
function makeGem(){ const g = new THREE.Group(); g.add(new THREE.Mesh(gemGeo, gemMat));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 28), new THREE.MeshBasicMaterial({color:0xbff6ff, transparent:true, opacity:.7})); g.add(ring); g.userData.ring = ring; g.scale.setScalar(1.7); return g; }
function makeCoin(){ const g = new THREE.Group(); g.add(new THREE.Mesh(coinGeo, coinMats)); g.scale.setScalar(1.75); return g; }
const coins = [];

/* power-ups: Star of David = shield, pink leggings = magnet, chilli = speed boost */
const pickups = [];
const power = {shield:false, magnetT:0, boostT:0, graceT:0};
/* hexagram: two equilateral triangle rings (point up, point down) extruded with a one-step chamfer, so
   every diagonal is one straight edge (a voxel grid would stair-step them). Built once, shared. */
function triangleRing(R, w, up){
  const tri = r => [0, 1, 2].map(k => { const a = (up ? Math.PI / 2 : -Math.PI / 2) + k * Math.PI * 2 / 3; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const shape = new THREE.Shape(tri(R));
  shape.holes.push(new THREE.Path(tri(R - 2 * w).reverse()));      // inner edge sits w in from every outer edge
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, up ? -0.031 : -0.019);                          // the down triangle sits a hair in front, so overlaps never flicker
  return g;
}
const starGeo = mergeGeometries([triangleRing(0.47, 0.058, true), triangleRing(0.47, 0.058, false)]);
VOX_KEEP.add(starGeo);
const starMat = new THREE.MeshStandardMaterial({ color: 0x1f6fe0, roughness: 0.42, metalness: 0.05, flatShading: true, emissive: 0x0a2a6a, emissiveIntensity: 0.25 });
function makePowerup(type){
  const g = new THREE.Group(), icon = grp(g, 0, 1.35, 0); icon.scale.setScalar(1.75);
  const ring = put(icon, new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 32), new THREE.MeshBasicMaterial({color:0xfff2a0})), 0, 0, 0);
  if(type === 'shield'){                                   // Star of David: two clean triangle outlines, open centre, like the flag
    put(icon, new THREE.Mesh(starGeo, starMat), 0, 0, 0);
  } else if(type === 'magnet'){                            // neon pink short leggings
    const pk = M(0xff2e93, 0.45), bd = M(0xc41f72, 0.5);
    put(icon, box(0.56, 0.12, 0.22, bd), 0, 0.2, 0);
    put(icon, box(0.56, 0.18, 0.22, pk), 0, 0.06, 0);
    put(icon, box(0.25, 0.34, 0.22, pk), -0.155, -0.2, 0);
    put(icon, box(0.25, 0.34, 0.22, pk), 0.155, -0.2, 0);
    put(icon, box(0.04, 0.3, 0.23, M(0xffffff, 0.5)), -0.28, -0.1, 0);
    put(icon, box(0.04, 0.3, 0.23, M(0xffffff, 0.5)), 0.28, -0.1, 0);
  } else {                                                 // red chilli pepper
    const red = M(0xe8261e, 0.4), red2 = M(0xc41a14, 0.4), green = M(0x3fa84a, 0.6);
    const segs = [[0, 0.28, 0.2], [0.02, 0.14, 0.2], [0.03, 0.0, 0.18], [0.02, -0.14, 0.16], [-0.02, -0.26, 0.13], [-0.08, -0.36, 0.1], [-0.15, -0.42, 0.07]];
    segs.forEach(([x, y, w], k) => put(icon, box(w, 0.15, w, k%2 ? red2 : red), x, y, 0));
    put(icon, box(0.24, 0.07, 0.24, green), 0, 0.39, 0);
    put(icon, box(0.07, 0.16, 0.07, green), 0.03, 0.49, 0);
    put(icon, box(0.05, 0.1, 0.02, M(0xff8a80, 0.4)), -0.05, 0.2, 0.11);
  }
  return {mesh:g, type, icon, ring};
}
const POWER_INFO = {shield:{name:'STAR SHIELD!', he:''}, magnet:{name:'LEGGINGS MAGNET!', he:''}, boost:{name:'CHILLI BOOST!', he:''}, gem:{name:'DIAMOND!', he:''}};
function clearPower(){ gemObjs.forEach(g => scene.remove(g)); gemObjs.length = 0; G.gemsRun = 0; if(document.getElementById('gemsHud')) $('gemsHud').textContent = G.gems; power.shield = false; power.magnetT = 0; power.boostT = 0; power.graceT = 0; G.meter = 0; pickups.forEach(q => scene.remove(q.mesh)); pickups.length = 0; updatePowerHud(); }
const METER_COINS = 40;
function grantPower(type){
  if(type === 'shield') power.shield = true; else if(type === 'magnet') power.magnetT = G.MAGNET_TIME; else power.boostT = G.BOOST_TIME;
  showBanner('POWER-UP', POWER_INFO[type].name, POWER_INFO[type].he);
  sfx(type === 'boost' ? 'chilli' : type);                    // each power its own jingle
}
function meterAdd(n){
  if(power.boostT > 0 || power.magnetT > 0) return;
  G.meter = Math.min(1, G.meter + n / METER_COINS);
  if(G.meter >= 1){ G.meter = 0; const opts = ['magnet','boost']; if(!power.shield) opts.push('shield'); grantPower(opts[Math.floor(Math.random()*opts.length)]); }
}
const MAGNET_LOOK = {top:{kind:'crop', color:0xff2e93}, bottom:{kind:'shorts', color:0xff2e93, band:0xc41f72}, hair:{kind:'long', color:0xf2d36b, cap:0xd4b04e}};
runner.warm({...styleOf(equip), ...MAGNET_LOOK});
let magnetLook = false;
function setMagnetLook(on){
  if(on === magnetLook) return; magnetLook = on;
  const st = styleOf(equip);
  runner.applyStyle(on ? {...st, top:MAGNET_LOOK.top, bottom:MAGNET_LOOK.bottom, hair:MAGNET_LOOK.hair} : st);
}
function updatePowerHud(){
  setMagnetLook(power.magnetT > 0);
  const bar = $('pbar'); if(!bar) return;
  let mode = 'coin', k = G.meter;
  if(power.boostT > 0){ mode = 'boost'; k = power.boostT / G.BOOST_TIME; }
  else if(power.magnetT > 0){ mode = 'magnet'; k = power.magnetT / G.MAGNET_TIME; }
  else if(power.shield){ mode = 'shield'; k = 1; }
  if(bar.dataset.mode !== mode) bar.dataset.mode = mode;
  $('pbarFill').style.height = (Math.max(0, Math.min(1, k)) * 100).toFixed(1) + '%';
}

export { coinGeo, gemGeo, makeCoin, makeGem, coins, gemObjs, pickups, power, makePowerup, POWER_INFO, clearPower,
  METER_COINS, grantPower, meterAdd, setMagnetLook, updatePowerHud };
