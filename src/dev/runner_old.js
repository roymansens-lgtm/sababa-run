/* Dev only: the previous box runner, kept for side-by-side comparison in the model viewer. */
import * as THREE from 'three';
import { box, put, grp, canvasTex } from '../core/helpers.js';

const RUNNER_BASE = {hipsY:1.0, rootRX:0, spineX:0, headX:0, shRx:0, shRz:-0.12, elR:-0.2, shLx:0, shLz:0.12, elL:-0.2,
  hipR:0, kneeR:0, ankR:0, hipL:0, kneeL:0, ankL:0};
function runnerPose(state, phase, airK){
  const p = {...RUNNER_BASE};
  if(state === 'run' || state === 'idle'){
    const s = Math.sin(phase), c = Math.cos(phase), a = state === 'idle' ? 0.55 : 1;
    p.hipL = -s*0.85*a; p.hipR = s*0.85*a;
    p.kneeL = 0.35 + 0.95*Math.max(0, -c)*a; p.kneeR = 0.35 + 0.95*Math.max(0, c)*a;
    p.ankL = 0.2; p.ankR = 0.2;
    p.shLx = s*0.85*a; p.shRx = -s*0.85*a; p.elL = -1.45; p.elR = -1.45;
    p.spineX = 0.16; p.headX = -0.1; p.hipsY = 0.96 + Math.abs(c)*0.06;
  } else if(state === 'air'){
    const air = airK;
    p.hipL = -1.15*air; p.kneeL = 1.5*air; p.hipR = -0.35*air - 0.05; p.kneeR = 0.9*air + 0.1;
    p.shLx = -2.4*air; p.shRx = -2.4*air; p.shLz = 0.3; p.shRz = -0.3; p.elL = -0.4; p.elR = -0.4;
    p.spineX = 0.1*air;
  } else if(state === 'slide'){
    p.hipsY = 0.36; p.spineX = -1.05; p.headX = 0.6;
    p.hipL = -1.45; p.kneeL = 0.15; p.hipR = -1.25; p.kneeR = 0.7;
    p.shLx = 0.7; p.shRx = 0.5; p.shLz = 0.55; p.shRz = -0.55; p.elL = -0.3; p.elR = -0.3;
  } else if(state === 'dead'){
    p.rootRX = -1.5; p.hipsY = 0.33;
    p.shLx = -2.6; p.shRx = -2.2; p.shLz = 0.7; p.shRz = -0.9; p.elL = -0.3; p.elR = -0.6;
    p.hipL = -0.4; p.kneeL = 0.5; p.hipR = -0.1; p.kneeR = 0.2; p.headX = 0.3;
  }
  return p;
}
/* ================= voxel runner (cubes only, matches the cover) ================= */
function buildVoxelRunner(){
  const mat = (c, r=0.85) => new THREE.MeshStandardMaterial({color:c, roughness:r, flatShading:true});
  const skin = mat(0xd9965f), skinD = mat(0xb7764a), stub = mat(0x8a5a3c), ink = mat(0x161210), white = mat(0xffffff), mouth = mat(0x6b1e1e), brow = mat(0x2b1c14);
  const topMat = mat(0xf4efe6), topShade = mat(0xdcd6cc);
  const botMat = mat(0x7fa6d6), botBand = mat(0x5b80b0), cuffMat = mat(0xa9c6ea);
  const capMat = mat(0x4a3428);
  const hairMats = [mat(0x2b1c14), mat(0x3a271c), mat(0x24170f)];
  const solMat = mat(0x2e1d15), upMat = mat(0x6b4429), shoeUp = mat(0xffffff), shoeSole = mat(0xdddddd);
  const pxTex = (w, h, rows, pal) => { const t = canvasTex(w, h, g => { rows.forEach((row, y) => [...row].forEach((ch, x) => { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); })); });
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t; };
  const tatPal = {'.':'#d9965f', 'k':'#161210'};
  const foreTat = new THREE.MeshStandardMaterial({roughness:0.85, flatShading:true, map:pxTex(8, 12, [
    'kkkkkkkk','........','.k.kk.k.','kk.kk.kk','.k.kk.k.','........','k.k..k.k','.kkkkkk.','k.k..k.k','........','kkkkkkkk','........'], tatPal)});
  const upperTat = new THREE.MeshStandardMaterial({roughness:0.85, flatShading:true, map:pxTex(8, 10, [
    '..kkkk..','.k....k.','k.kkkk.k','k.k..k.k','k.kkkk.k','.k....k.','..kkkk..','........','kkkkkkkk','k.k.k.k.'], tatPal)});
  const B = (parent, w, h, d, m, x=0, y=0, z=0) => put(parent, box(w, h, d, m), x, y, z);

  const outer = new THREE.Group();
  const root = grp(outer);
  const hips = grp(root, 0, 1.0, 0);
  const pelvis = B(hips, 0.36, 0.2, 0.22, botMat, 0, -0.02, 0);
  const band = B(hips, 0.37, 0.05, 0.23, botBand, 0, 0.08, 0);

  const spine = grp(hips, 0, 0.08, 0);
  const torsoLo = B(spine, 0.38, 0.18, 0.22, topMat, 0, 0.09, 0);
  const torsoHi = B(spine, 0.40, 0.26, 0.23, topMat, 0, 0.31, 0);
  const collar = B(spine, 0.14, 0.03, 0.02, topShade, 0, 0.43, 0.116);
  B(spine, 0.12, 0.08, 0.12, skin, 0, 0.47, 0);                       // neck

  const head = grp(spine, 0, 0.66, 0);
  B(head, 0.34, 0.34, 0.32, skin);
  for(const sx of [-1, 1]) B(head, 0.04, 0.08, 0.06, skinD, sx*0.185, -0.01, 0);           // ears
  B(head, 0.05, 0.06, 0.04, skinD, 0, -0.02, 0.175);                                     // nose
  for(const sx of [-1, 1]){
    B(head, 0.055, 0.07, 0.02, ink, sx*0.075, 0.03, 0.165);                            // eyes
    B(head, 0.02, 0.02, 0.01, white, sx*0.075 + 0.012, 0.05, 0.176);                   // eye shine
    B(head, 0.09, 0.025, 0.02, brow, sx*0.078, 0.095, 0.165);                          // brows
  }
  B(head, 0.13, 0.05, 0.02, mouth, 0, -0.085, 0.165);                                    // open smile
  B(head, 0.11, 0.018, 0.01, white, 0, -0.068, 0.176);                                   // teeth
  B(head, 0.34, 0.07, 0.02, stub, 0, -0.135, 0.163).material.transparent = false;         // stubble jaw
  for(const sx of [-1, 1]) B(head, 0.05, 0.12, 0.02, stub, sx*0.145, -0.09, 0.163);
  // hair: fade cap + cube curls (+ long hair, hidden by default)
  const cap = B(head, 0.355, 0.1, 0.335, capMat, 0, 0.13, -0.005);
  const capBack = B(head, 0.355, 0.2, 0.06, capMat, 0, 0.04, -0.15);
  const curls = [];
  let hs = 7; const hr = () => (hs = (hs*16807) % 2147483647) / 2147483647;
  for(let ix=-2; ix<=2; ix++) for(let iz=-2; iz<=2; iz++){
    if(Math.abs(ix) === 2 && Math.abs(iz) === 2) continue;
    const sz = 0.085 + hr()*0.03;
    const c = B(head, sz, sz, sz, hairMats[(ix+iz+4)%3], ix*0.07 + (hr()-0.5)*0.02, 0.2 + hr()*0.05 - (Math.abs(ix)===2||Math.abs(iz)===2 ? 0.03 : 0), iz*0.065 + 0.01);
    curls.push(c);
  }
  for(let i=0;i<5;i++){ const c = B(head, 0.08, 0.08, 0.06, hairMats[i%3], -0.14 + i*0.07, 0.15 + (i%2)*0.02, 0.15); curls.push(c); }   // fringe
  const longHair = grp(head);
  const longKids = [];
  for(let i=0;i<4;i++) for(let j=0;j<4;j++) longKids.push(B(longHair, 0.1, 0.1, 0.07, hairMats[(i+j)%3], -0.15 + i*0.1, 0.05 - j*0.1, -0.18));
  for(const sx of [-1, 1]) for(let j=0;j<4;j++) longKids.push(B(longHair, 0.06, 0.1, 0.12, hairMats[j%3], sx*0.19, 0.06 - j*0.1, -0.06));
  longHair.visible = false;

  const arms = {}, sleeves = [], upperArms = [];
  for(const side of ['R', 'L']){
    const sx = side === 'R' ? -1 : 1;
    const sh = grp(spine, sx*0.27, 0.41, 0);
    const up = B(sh, 0.13, 0.3, 0.13, side === 'R' ? upperTat : skin, 0, -0.15, 0); upperArms.push(up);
    sleeves.push(B(sh, 0.155, 0.15, 0.155, topMat, 0, -0.04, 0));
    const el = grp(sh, 0, -0.3, 0);
    B(el, 0.12, 0.27, 0.12, side === 'R' ? foreTat : skin, 0, -0.135, 0);
    B(el, 0.13, 0.12, 0.13, skin, 0, -0.32, 0);                                        // fist
    arms[side] = {sh, el};
  }
  const legs = {}, shortLegs = [], cuffs = [], legMeshes = [], sandalParts = [], shoeGroups = [];
  for(const side of ['R', 'L']){
    const sx = side === 'R' ? -1 : 1;
    const hip = grp(hips, sx*0.095, -0.06, 0);
    const thigh = B(hip, 0.15, 0.44, 0.15, skin, 0, -0.22, 0); legMeshes.push(thigh);
    shortLegs.push(B(hip, 0.175, 0.3, 0.175, botMat, 0, -0.12, 0));
    cuffs.push(B(hip, 0.18, 0.05, 0.18, cuffMat, 0, -0.27, 0));
    const knee = grp(hip, 0, -0.44, 0);
    const shin = B(knee, 0.14, 0.42, 0.14, skin, 0, -0.21, 0); legMeshes.push(shin);
    const ankle = grp(knee, 0, -0.42, 0);
    sandalParts.push(B(ankle, 0.13, 0.06, 0.24, skin, 0, -0.03, 0.04));
    sandalParts.push(B(ankle, 0.15, 0.035, 0.27, solMat, 0, -0.075, 0.045));
    for(const z of [-0.02, 0.09]) sandalParts.push(B(ankle, 0.15, 0.035, 0.04, upMat, 0, -0.01, z));
    const shoe = grp(ankle); shoe.visible = false;
    B(shoe, 0.15, 0.1, 0.27, shoeUp, 0, -0.03, 0.045);
    B(shoe, 0.16, 0.04, 0.29, shoeSole, 0, -0.085, 0.05);
    shoeGroups.push(shoe);
    legs[side] = {hip, knee, ankle};
  }
  const J = {
    hipsY:[hips.position,'y'], rootRX:[root.rotation,'x'], spineX:[spine.rotation,'x'], headX:[head.rotation,'x'],
    shRx:[arms.R.sh.rotation,'x'], shRz:[arms.R.sh.rotation,'z'], elR:[arms.R.el.rotation,'x'],
    shLx:[arms.L.sh.rotation,'x'], shLz:[arms.L.sh.rotation,'z'], elL:[arms.L.el.rotation,'x'],
    hipR:[legs.R.hip.rotation,'x'], kneeR:[legs.R.knee.rotation,'x'], ankR:[legs.R.ankle.rotation,'x'],
    hipL:[legs.L.hip.rotation,'x'], kneeL:[legs.L.knee.rotation,'x'], ankL:[legs.L.ankle.rotation,'x'],
  };
  const legSkinMats = legMeshes.map(m => m.material);
  const legOn = mat(0xff2e93);
  function applyStyle(st){
    const T = st.top, Bt = st.bottom, H = st.hair, S = st.shoes;
    topMat.color.setHex(T.color); topShade.color.setHex(T.color).multiplyScalar(0.88);
    sleeves.forEach(m => m.visible = T.kind === 'tee');
    collar.visible = T.kind === 'tee';
    torsoLo.material = T.kind === 'crop' ? skin : topMat;
    // bottoms
    const leg = Bt.kind === 'leggings';
    if(Bt.kind === 'jeans'){ botMat.color.setHex(0x7fa6d6); botBand.color.setHex(0x5b80b0); cuffMat.color.setHex(0xa9c6ea); }
    else if(Bt.kind === 'shorts'){ botMat.color.setHex(Bt.color); botBand.color.setHex(Bt.band); cuffMat.color.setHex(Bt.band); }
    else { const c = Bt.tex === 'black' ? 0x26262c : 0xff2e93; botMat.color.setHex(c); botBand.color.setHex(Bt.tex === 'black' ? 0x111114 : 0xc41f72); legOn.color.setHex(c); }
    shortLegs.forEach(m => m.visible = !leg);
    cuffs.forEach(m => m.visible = Bt.kind === 'jeans');
    legMeshes.forEach((m, i) => m.material = leg ? legOn : legSkinMats[i]);
    // hair
    const shade = [1, 0.85, 1.12];
    hairMats.forEach((m, i) => m.color.setHex(H.color).multiplyScalar(shade[i]));
    capMat.color.setHex(H.kind === 'long' ? H.color : H.cap);
    curls.forEach(c => c.visible = H.kind !== 'buzz');
    cap.scale.y = H.kind === 'buzz' ? 0.6 : 1;
    longHair.visible = H.kind === 'long';
    // shoes
    sandalParts.forEach(m => m.visible = S.kind === 'sandal');
    shoeGroups.forEach(g => g.visible = S.kind === 'sneaker');
    shoeUp.color.setHex(S.up); shoeSole.color.setHex(S.sole);
  }
  return {outer, root, J, applyStyle};
}

function applyPose(r, p, k){ for(const n in r.J){ const [o, ax] = r.J[n]; o[ax] += (p[n] - o[ax]) * k; } }

export { RUNNER_BASE, runnerPose, buildVoxelRunner, applyPose };
