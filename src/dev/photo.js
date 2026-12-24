/* Dev-only photo mode for case-study captures. Loaded by main.js only when the dev server runs with ?photo=1,
   so none of it reaches the production build. It never changes how the game plays or looks: it freezes the
   frame, moves the camera, and reads the canvas.

   Keys
     1  gameplay camera (as in the game)      2  low hero angle behind/beside the runner
     3  isometric 3/4 overview of the street  4  side-on orthographic (diorama)       5  top-down
     F or 0   freeze / unfreeze (1-5 freeze too; unfreezing goes back to the game camera)
     P  save a PNG at 2x device resolution    T  same, with a transparent background (sky, fog and ground cleared)
     [ ]  previous / next district (Tayelet, Rothschild, Jaffa): jumps there, lets the run settle, freezes again
     U  show / hide the HUD and menus (hidden while frozen, for clean shots)
     Shift+A  autopilot on / off (the runner dodges by itself). You can't crash in photo mode.
   Drag with the mouse to orbit a frozen preset, wheel to zoom.

   The capture script (tools/case-study-capture.cjs) drives the same functions through window.__photo. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { renderer, scene, camera, sunL, hemiL } from '../core/scene.js';
import { render, updateLighting, skyDome, gradePass, LOOKS, castShadows } from '../core/lighting.js';
import { sunDisc } from '../world/sky.js';
import { G, JUMP_V } from '../game/state.js';
import { LANES, movers, world, DISTRICTS, applyDistrict } from '../world/chunks.js';
import { traffic, applyTraffic } from '../world/traffic.js';
import { clearGate } from '../world/gate.js';
import { obstacles, spawnRow, dropObstacle } from '../obstacles/spawn.js';
import { coins, gemObjs, pickups, power, makeCoin, makeGem, makePowerup, updatePowerHud } from '../pickups/pickups.js';
import { runner, blob } from '../player/player.js';
import { buildVoxelRunner, runnerPose, applyPose, RUNNER_BASE } from '../player/runner.js';
import { styleOf, equip, SHOP } from '../shop/catalog.js';
import { start, die } from '../game/flow.js';
import { openShop } from '../ui/shop-ui.js';
import * as F from '../obstacles/factories.js';
import * as J from '../obstacles/jaffa-obstacles.js';

const NAMES = ['tayelet', 'rothschild', 'jaffa'];
const P = {
  frozen: false, preset: 1, d: 0, autopilot: false, uiShown: true, transparent: false,
  orbit: { az: 0, el: 0, zoom: 1 }, settleT: 0, studioOn: false,
};
window.__photo = P;

/* ---------------- UI hiding ---------------- */
const css = document.createElement('style');
css.textContent = 'body.photo-noui > :not(canvas){ visibility:hidden !important; }';
document.head.appendChild(css);
function setUI(show){ P.uiShown = show; document.body.classList.toggle('photo-noui', !show); }

/* ---------------- see-through render path ----------------
   The game's grade pass writes alpha 1. This copy of it keeps the coverage the scene leaves in alpha (clear
   colour fully transparent), grades the un-premultiplied colour and writes it back premultiplied. */
const AlphaGrade = {
  uniforms: { tDiffuse: { value: null }, k: { value: 1 }, warmth: { value: 0 }, contrast: { value: 0 }, saturation: { value: 0 }, shoulder: { value: 0.85 } },
  vertexShader: gradePass.material.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float k, warmth, contrast, saturation, shoulder; varying vec2 vUv;
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec4 src = texture2D(tDiffuse, vUv);
      float a = clamp(src.a, 0.0, 1.0);
      vec3 c = a > 0.0 ? max(src.rgb / a, 0.0) : vec3(0.0);
      vec3 over = max(c - shoulder, 0.0), room = vec3(1.0 - shoulder);
      vec3 rolled = min(c, vec3(shoulder)) + room * (1.0 - exp(-over / room));
      c = mix(c, rolled, k);
      c = toSRGB(clamp(c, 0.0, 1.0));
      vec3 g = c;
      g *= vec3(1.0 + warmth, 1.0 + warmth * 0.35, 1.0 - warmth * 0.6);
      g = (g - 0.5) * (1.0 + contrast) + 0.5;
      float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
      g = mix(vec3(l), g, 1.0 + saturation);
      gl_FragColor = vec4(mix(c, clamp(g, 0.0, 1.0), k) * a, a);
    }`,
};
const aComposer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
aComposer.addPass(new RenderPass(scene, camera));
const aGrade = new ShaderPass(AlphaGrade);
aComposer.addPass(aGrade);
// the same without multisampling: hard pixel edges and fully opaque or fully clear alpha (cutouts)
const sComposer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 }));
sComposer.addPass(new RenderPass(scene, camera));
const sGrade = new ShaderPass(AlphaGrade);
sComposer.addPass(sGrade);
function resizeAlpha(){ for (const c of [aComposer, sComposer]){ c.setPixelRatio(renderer.getPixelRatio()); c.setSize(innerWidth, innerHeight); } }
addEventListener('resize', resizeAlpha); resizeAlpha();

/* in a see-through world shot, the sky, sun, fog and flat ground are cleared */
const isGround = o => o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && Math.abs(Math.abs(o.rotation.x) - Math.PI / 2) < 0.01;
function renderAlpha(sharp = false){
  const U = gradePass.uniforms, A = (sharp ? sGrade : aGrade).uniforms;
  for (const k of ['k', 'warmth', 'contrast', 'saturation', 'shoulder']) A[k].value = U[k].value;
  const bg = scene.background, fog = scene.fog, hidden = [];
  const hide = o => { if (o && o.visible){ o.visible = false; hidden.push(o); } };
  hide(skyDome); hide(sunDisc);
  if (!P.studioOn) scene.traverse(o => { if (isGround(o)) hide(o); });
  scene.background = null; scene.fog = null;
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  (sharp ? sComposer : aComposer).render();
  renderer.setClearColor(cc, ca);
  scene.background = bg; scene.fog = fog;
  hidden.forEach(o => { o.visible = true; });
}

/* ---------------- camera presets ----------------
   3-5 are orthographic in look: a very long lens far away (the game's post-processing and AO are tied to its
   perspective camera, so the camera stays the same object). camera.zoom carries most of the narrowing, which
   keeps the distance three.js uses to pick model detail levels near the real framing distance, so far-away
   shots still show the near (full detail) models. */
const FAR_D = 600;                                    // camera distance for the "orthographic" presets
let saved = null;                                     // the game camera at the moment of freezing
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
function presetSpec(n){
  const px = G.px, py = G.py, asp = camera.aspect;
  if (n === 2){                                       // beside the runner on the side away from the kerb and palm median
    const side = px > 1 ? -1 : 1, off = asp < 1 ? 0.95 : 1.55;
    return { pos: v3(px + side * off, 0.5 + py * 0.6, 3.9), look: v3(px - side * off * 0.22, 1.25 + py * 0.6, -6), fov: asp < 1 ? 58 : 50 };
  }
  // Rothschild has buildings on both sides: the overview and side views cut away the row nearest the camera
  // (a vertical cut just past the left sidewalk, like a diorama cross-section)
  const cut = P.d === 1 ? -14 : null;
  if (n === 3) return { cut, ortho: true, target: v3(cut === null ? 0 : 5, 0, -16), az: THREE.MathUtils.degToRad(-42), el: THREE.MathUtils.degToRad(35.26), h: Math.max(30, 52 / asp) };   // from the sea side: nothing tall in front of the street
  if (n === 4) return { cut, ortho: true, target: v3(0, 3.6, -6.5), az: THREE.MathUtils.degToRad(-90), el: THREE.MathUtils.degToRad(9), h: Math.max(15, 28 / asp) };
  // panoramic strip (section dividers): side-on from the sea side, low, wide enough for a 6:1 frame, sky on top
  if (n === 'strip') return { cut, ortho: true, target: v3(0, 15.8, STRIP_Z), az: THREE.MathUtils.degToRad(-90), el: 0.02, h: Math.max(26, 186 / asp) };   // near-level: the bottom edge sits at street level
  if (n === 5) return { ortho: true, target: v3(1.5, 0, -14), az: 0, el: THREE.MathUtils.degToRad(89.9), h: Math.max(34, 60 / asp), up: v3(0, 0, -1) };
  return null;
}
const STRIP_Z = -82;                                  // the strip's centre: scenery runs from about z +14 to -180, the strip ~186 m of it
let fogShift = 0;
function applyCamera(){
  camera.up.set(0, 1, 0); camera.zoom = 1; camera.near = 0.1; camera.far = 320; fogShift = 0; skyDome.scale.setScalar(1);
  renderer.clippingPlanes = [];
  if (P.studioOn){ placeStudioCamera(); camera.updateProjectionMatrix(); return; }
  const s = presetSpec(P.preset), o = P.orbit;
  if (!s){                                            // 1: the game camera as it was
    camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov;
    if (o.az || o.el || o.zoom !== 1){ const t = saved.pos.clone().add(v3(0, 0, -16).applyQuaternion(saved.quat)); orbitAround(t, o); }
  } else if (!s.ortho){
    camera.position.copy(s.pos); camera.fov = s.fov; camera.lookAt(s.look);
    if (o.az || o.el || o.zoom !== 1) orbitAround(s.look, o);
  } else {
    const az = s.az + o.az, el = THREE.MathUtils.clamp(s.el + o.el, 0.02, Math.PI / 2 - 0.0002), h = s.h / o.zoom;
    camera.position.copy(s.target).add(v3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(FAR_D));
    if (s.up) camera.up.copy(s.up);
    if (s.cut !== null && s.cut !== undefined) renderer.clippingPlanes = [new THREE.Plane(v3(1, 0, 0), -s.cut)];
    camera.lookAt(s.target);
    const Z = FAR_D / 10;                             // detail levels see a distance of ~10 m: every model at full detail
    camera.zoom = Z; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Z * h / 2 / FAR_D));
    camera.near = FAR_D - 140; camera.far = FAR_D + 260;
    fogShift = FAR_D - 30;                            // fog counts from about where a player would stand
    skyDome.scale.setScalar((FAR_D + 200) / 300);     // the sky dome inside the clipping range
  }
  camera.updateProjectionMatrix();
}
function orbitAround(t, o){
  const off = camera.position.clone().sub(t), sph = new THREE.Spherical().setFromVector3(off);
  sph.theta += o.az; sph.phi = THREE.MathUtils.clamp(sph.phi - o.el, 0.05, Math.PI - 0.05); sph.radius /= o.zoom;
  camera.position.copy(t).add(off.setFromSpherical(sph)); camera.lookAt(t);
}

/* ---------------- frozen frame ---------------- */
const baseOf = d => ({ sky: new THREE.Color(DISTRICTS[d].sky), fogFar: DISTRICTS[d].far, sunColor: new THREE.Color(DISTRICTS[d].sun) });
/* the strip is ~150 m wide: the sun's shadow box (80 m around the runner) is moved to its centre and widened
   for that one render, then put back */
function wideShadows(on){
  const c = sunL.shadow.camera;
  if (on){
    wideShadows.prev = { r: c.right, far: c.far, size: sunL.shadow.mapSize.x, tz: sunL.target.position.z };
    const dz = STRIP_Z - sunL.target.position.z;
    sunL.target.position.z += dz; sunL.position.z += dz; sunL.target.updateMatrixWorld();
    c.left = c.bottom = -110; c.right = c.top = 110; c.far = 340; setShadowSize(4096);
  } else if (wideShadows.prev){
    const q = wideShadows.prev; wideShadows.prev = null;
    sunL.target.position.z = q.tz; sunL.target.updateMatrixWorld();
    c.left = c.bottom = -q.r; c.right = c.top = q.r; c.far = q.far; setShadowSize(q.size);
  }
  c.updateProjectionMatrix();
}
function setShadowSize(n){ if (sunL.shadow.mapSize.x === n) return; sunL.shadow.mapSize.setScalar(n); if (sunL.shadow.map){ sunL.shadow.map.dispose(); sunL.shadow.map = null; } }
/* a long lens sees the sky in one direction only, which is one flat colour: the strip gets the district's own
   sky gradient (top colour to horizon colour, the same values the sky dome uses) as a screen-space background */
const stripSky = (() => { const c = document.createElement('canvas'); c.width = 2; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t }; })();
function stripBackground(d){
  const L = LOOKS[d], g = stripSky.c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  const css = h => '#' + new THREE.Color(h).getHexString();
  gr.addColorStop(0, css(L.skyTop)); gr.addColorStop(0.75, css(L.skyHorizon)); gr.addColorStop(1, css(L.skyHorizon));
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256); stripSky.t.needsUpdate = true; return stripSky.t;
}
/* everything that moves with the run: the runner (and the shield in his hand), obstacles, coins, power-ups */
function actors(){ return [runner.outer, blob, ...obstacles.map(o => o.mesh), ...coins, ...pickups.map(q => q.mesh), ...gemObjs]; }
function draw(transparent = P.transparent, sharp = false){
  applyCamera();
  updateLighting(0, P.studioOn ? 0 : P.d, baseOf(P.studioOn ? 0 : P.d), sunDisc);   // dt 0: keeps the look, re-aims the sky dome
  if (fogShift){ scene.fog.near += fogShift; scene.fog.far += fogShift; }
  const strip = P.preset === 'strip' && !P.studioOn, hidden = [];
  const bg = scene.background;
  if (strip){ wideShadows(true); for (const o of [...actors(), skyDome, sunDisc]) if (o.visible){ o.visible = false; hidden.push(o); } scene.background = stripBackground(P.d); }
  if (transparent || P.studioOn) renderAlpha(sharp); else render();
  if (strip){ wideShadows(false); hidden.forEach(o => { o.visible = true; }); scene.background = bg; }
}
P.pre = dt => {
  if (G.state === 'run') power.graceT = Math.max(power.graceT, 0.2);   // photo mode: obstacles you hit are knocked away, no crash
  if (P.settleT > 0){ P.settleT -= dt; if (P.settleT <= 0) freeze(true); return false; }
  if (P.autopilot && !P.frozen && G.state === 'run') pilot();
  if (!P.frozen) return false;
  draw(); return true;
};
function freeze(on){
  if (on && !P.frozen){
    saved = { pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov };
    P.frozen = true; setUI(false);
  } else if (!on && P.frozen){
    P.frozen = false; P.orbit = { az: 0, el: 0, zoom: 1 };
    camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov; camera.zoom = 1;
    camera.near = 0.1; camera.far = 320; camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); skyDome.scale.setScalar(1);
    renderer.clippingPlanes = [];
    setUI(true); G.last = performance.now();
  }
}

/* ---------------- districts ---------------- */
function clearRun(){
  obstacles.forEach(dropObstacle); obstacles.length = 0;
  coins.forEach(c => scene.remove(c)); coins.length = 0;
  pickups.forEach(q => scene.remove(q.mesh)); pickups.length = 0;
  gemObjs.forEach(g => scene.remove(g)); gemObjs.length = 0;
}
/* jump into district d mid-run: the scenery, lighting and obstacles all belong to that district */
function goDistrict(d){
  const wasFrozen = P.frozen; if (wasFrozen) freeze(false);
  if (G.state !== 'run') start();
  P.d = d;
  G.dist = world.dist = d * 700 + 160; G.lastD = d;
  clearGate(); movers.forEach(applyDistrict); traffic.forEach(applyTraffic);
  clearRun();
  [-34, -58, -82, -106].forEach(z => spawnRow(z));
  G.spawnAcc = 0; G.nextGap = 20;
  updateLighting(10, d, baseOf(d), sunDisc);          // snap the district's light instead of the slow fade
  castShadows(runner.outer, d === 0 || d === 2); plain();
  return wasFrozen;
}

/* back to the equipped outfit and normal field of view: no magnet look or boost running (the coin meter fills
   powers by itself during a run) */
function plain(){ power.magnetT = 0; power.boostT = 0; G.meter = 0; updatePowerHud(); }

/* ---------------- autopilot: dodge like a player would ---------------- */
function pilot(){
  const sp = G.speed * (power.boostT > 0 ? 1.6 : 1);
  const inLane = (o, l) => Math.abs(o.mesh.position.x - LANES[l]) < 1.1;
  const ahead = o => -(o.mesh.position.z + o.len / 2);                     // metres until it reaches the runner
  const blocked = (l, horizon) => obstacles.some(o => inLane(o, l) && o.kind === 'block' && o.mesh.position.z - o.len / 2 < 0.8 && ahead(o) < horizon);
  const next = obstacles.filter(o => inLane(o, G.lane) && o.mesh.position.z - o.len / 2 < 0.4 && ahead(o) > -0.4).sort((a, b) => ahead(a) - ahead(b))[0];
  const horizon = sp * 0.85;
  if (next && ahead(next) < horizon){
    const t = ahead(next) / sp;
    if (next.kind === 'low' && t < 0.3 && G.py <= 0.001){ G.vy = JUMP_V; G.slideT = 0; return; }
    if (next.kind === 'high' && t < 0.24 && G.slideT <= 0 && G.py <= 0.05){ G.slideT = 0.75; return; }
    if (next.kind === 'block'){
      const opts = [G.lane - 1, G.lane + 1].filter(l => l >= 0 && l <= 2 && !blocked(l, horizon + 4));
      if (opts.length){ G.lane = opts.sort((a, b) => Math.abs(1 - a) - Math.abs(1 - b))[0]; return; }
    }
    return;
  }
  // nothing to dodge: drift toward the nearest coins in a clear neighbouring lane
  const c = coins.filter(c => c.position.z < -4 && c.position.z > -26).sort((a, b) => b.position.z - a.position.z)[0];
  if (c){ const l = LANES.indexOf(LANES.reduce((a, b) => Math.abs(b - c.position.x) < Math.abs(a - c.position.x) ? b : a));
    if (l !== G.lane && Math.abs(l - G.lane) === 1 && !blocked(l, horizon + 6)) G.lane = l; }
}

/* ---------------- studio (isolated subjects on a transparent background) ---------------- */
const STUDIO = v3(0, 0, -14);                         // inside the sun's shadow box, so subjects shadow themselves
const studio = { obj: null, hidden: [], az: 0.6, el: 0.35, fov: 22, center: v3(), radius: 1, pad: 1.08 };
function studioBegin(){
  if (P.studioOn) return;
  if (!P.frozen) freeze(true);
  studio.hidden = scene.children.filter(o => o.visible && !o.isLight && o !== sunL.target);
  studio.hidden.forEach(o => { o.visible = false; });
  P.studioOn = true;
  updateLighting(10, 0, baseOf(0), sunDisc);          // one light for every isolated render: the Tayelet afternoon
}
function studioEnd(){
  if (!P.studioOn) return;
  setSubject(null); studio.hidden.forEach(o => { o.visible = true; }); studio.hidden = [];
  P.studioOn = false; updateLighting(10, P.d, baseOf(P.d), sunDisc);
}
function setSubject(obj, opts = {}){
  if (studio.obj){ scene.remove(studio.obj); studio.obj = null; }
  if (!obj) return;
  obj.position.add(STUDIO); scene.add(obj); castShadows(obj);
  obj.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  studio.obj = obj;
  const { center, radius, ...view } = opts;
  Object.assign(studio, { az: 0.6, el: 0.35, fov: 22, pad: 1.08 }, view);
  if (center){ studio.center.set(center.x, center.y, center.z).add(STUDIO); studio.radius = radius; }
  else {                                               // frame the subject's bounding sphere
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), sph = box.getBoundingSphere(new THREE.Sphere());
    studio.center.copy(sph.center); studio.radius = sph.radius;
  }
}
function placeStudioCamera(){
  const s = studio, dist = s.radius * s.pad / Math.sin(THREE.MathUtils.degToRad(s.fov) / 2);
  camera.fov = s.fov;
  camera.position.copy(s.center).add(v3(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), Math.cos(s.az) * Math.cos(s.el)).multiplyScalar(dist));
  camera.lookAt(s.center);
  camera.near = Math.max(0.05, dist - s.radius * 3); camera.far = dist + s.radius * 3;
}

/* the runner in a given look and pose (0 deg = facing the camera) */
const studioRunner = buildVoxelRunner();
const POSES = { idle: ['stand', 0, 0], run: ['run', 1.1, 0], jump: ['air', 0, 1], slide: ['slide', 0, 0], fall: ['dead', 0, 0],
  // photo-only pose for the case study (not in the game): both arms up in a V, one knee up
  celebrate: { ...RUNNER_BASE, shLx: -2.9, shRx: -2.9, shLz: 0.5, shRz: -0.5, elL: -0.25, elR: -0.25,
    hipL: -1.05, kneeL: 1.35, hipR: -0.08, kneeR: 0.15, spineX: -0.1, headX: -0.25 } };
function character({ style = styleOf(equip), pose = 'idle', angle = 0 } = {}){
  const r = studioRunner;
  r.applyStyle(style);
  const P_ = POSES[pose] || POSES.idle;
  applyPose(r, Array.isArray(P_) ? runnerPose(...P_) : P_, 1);
  r.outer.position.set(0, 0, 0); r.outer.rotation.set(0, THREE.MathUtils.degToRad(angle), 0);
  return r.outer;
}
/* every shop look: the default outfit with one slot swapped */
function skinList(){
  const out = [];
  for (const cat of ['top', 'bottom', 'hair', 'shoes']) for (const it of SHOP[cat]) out.push({ cat, id: it.id, name: it.name });
  return out;
}
function skinStyle(cat, id){
  const base = { ...equip }; base[cat] = id; return styleOf(base);
}

/* every obstacle and pickup the game spawns, by file name */
const PROPS = {
  'delivery-ebike': () => F.makeEbike(), 'scooter': () => F.makeScooter(), 'scooter-rider': () => F.makeScooterRider(),
  'jogger': () => F.makeJogger(), 'jogger-group': () => F.makeJoggerGroup(), 'cyclist': () => F.makeCyclist(),
  'matkot-players': () => F.makeMatkot(), 'sun-lounger': () => F.makeLounger(), 'cafe-table': () => F.makeCafe(),
  'petanque': () => F.makePetanque(), 'kiosk': () => F.makeKioskObstacle(), 'worksite': () => F.makeWorksite(),
  'jaffa-crates': () => J.makeJaffaCrates(), 'jaffa-cafe': () => J.makeJaffaCafe(), 'jaffa-kilims': () => J.makeJaffaKilims(),
  'jaffa-fruit-cart': () => J.makeJaffaCart(), 'jaffa-smokers': () => J.makeJaffaSmokers(), 'jaffa-shesh-besh': () => J.makeSheshBesh(),
  'jaffa-moto-rider': () => J.makeJaffaMotoRider(),
  'coin': () => ({ mesh: wrap(makeCoin(), 1.05) }), 'diamond': () => ({ mesh: wrap(makeGem(), 1.2) }),
  'powerup-shield': () => makePowerup('shield'), 'powerup-magnet': () => makePowerup('magnet'), 'powerup-boost': () => makePowerup('boost'),
};
function wrap(o, y){ const g = new THREE.Group(); o.position.y = y; g.add(o); return g; }
function prop(name){
  const o = PROPS[name]();
  if (o.anim) o.anim(1.3);
  return o.mesh;
}

/* ---------------- capture ---------------- */
function captureScale(){
  const s = 2 * (devicePixelRatio || 1), big = Math.max(innerWidth, innerHeight) * s;
  return big > 8192 ? 8192 / Math.max(innerWidth, innerHeight) : s;
}
function capture({ transparent = false, sharp = false, scale = captureScale(), type = 'image/png', quality } = {}){
  const pr = renderer.getPixelRatio();
  if (scale !== pr){ renderer.setPixelRatio(scale); dispatchEvent(new Event('resize')); }
  draw(transparent, sharp);
  const url = renderer.domElement.toDataURL(type, quality);
  if (scale !== pr){ renderer.setPixelRatio(pr); dispatchEvent(new Event('resize')); draw(); }
  return url;
}
/* the canvas as the game last drew it (for frame-by-frame recording of a live run) */
const snap = (type = 'image/png', quality) => renderer.domElement.toDataURL(type, quality);
function download(url, name){ const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

/* canvas.captureStream + MediaRecorder: a real-time recording of the canvas */
function record(seconds = 6, fps = 30){
  return new Promise((resolve, reject) => {
    const stream = renderer.domElement.captureStream(fps);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6 });
    const parts = []; let frames = 0; const t0 = performance.now();
    const count = () => { frames++; if (rec.state === 'recording') requestAnimationFrame(count); };
    rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    rec.onerror = e => reject(e.error || e);
    rec.onstop = async () => {
      const blob = new Blob(parts, { type: mime }), buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      resolve({ mime, frames, seconds: (performance.now() - t0) / 1000, base64: btoa(bin) });
    };
    rec.start(500); requestAnimationFrame(count);
    setTimeout(() => rec.stop(), seconds * 1000);
  });
}

/* ---------------- palette: the colours each district's models are painted with ---------------- */
function palette(){
  const col = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const byD = NAMES.map(() => new Map());
  const add = (d, hex, w, where) => {
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, bl = hex & 255, key = (r >> 3) << 10 | (g >> 3) << 5 | (bl >> 3);
    const m = byD[d]; let e = m.get(key); if (!e){ e = { r: 0, g: 0, b: 0, w: 0, where: new Map() }; m.set(key, e); }
    e.r += r * w; e.g += g * w; e.b += bl * w; e.w += w; e.where.set(where, (e.where.get(where) || 0) + w);
  };
  const texCache = new Map(), MESH_CAP = 120;
  const texColours = tex => {                          // a canvas texture's pixels, binned
    if (texCache.has(tex)) return texCache.get(tex);
    const img = tex.image, cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
    const px = g.getImageData(0, 0, 64, 64).data, out = new Map();
    for (let i = 0; i < px.length; i += 4){ const h = px[i] << 16 | px[i + 1] << 8 | px[i + 2]; out.set(h, (out.get(h) || 0) + 1 / 4096); }
    texCache.set(tex, out); return out;
  };
  const scan = (root, d, where, material = null) => {
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (o.parent && o.parent.isLOD && o.parent.levels[0].object !== o) return;          // near detail level only
      const geo = o.geometry, pos = geo.attributes.position, vc = geo.attributes.color, idx = geo.index;
      const mats = Array.isArray(material || o.material) ? (material || o.material) : [material || o.material];
      const mat = mats[0];
      if (!mat || mat.visible === false || mat.isShaderMaterial) return;
      const n = idx ? idx.count : pos.count, sc = o.matrixWorld.getMaxScaleOnAxis() ** 2;
      const local = new Map(); let area = 0;
      const put = (h, w) => local.set(h, (local.get(h) || 0) + w);
      for (let i = 0; i < n; i += 3){
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
        const t = b.sub(a).cross(c.sub(a)).length() * 0.5 * sc; area += t;
        if (vc && mat.vertexColors){ col.fromBufferAttribute(vc, i0); if (mat.color) col.multiply(mat.color); put(col.getHex(), t); }
      }
      if (!(vc && mat.vertexColors)){
        if (mat.map && mat.map.image && mat.map.image.getContext){ for (const [h, f] of texColours(mat.map)) put(h, area * f); }
        else if (mat.color) put(mat.color.getHex(), area);
      }
      // one mesh counts for at most MESH_CAP m2: the sea, the 260 m ground planes and the skyline backdrop would
      // otherwise outweigh every model that is actually looked at
      const k = area > MESH_CAP ? MESH_CAP / area : 1;
      for (const [h, w] of local) add(d, h, w * k, where);
    });
  };
  const whereOf = (o, d) => {
    const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), cx = (b.min.x + b.max.x) / 2;
    return s.y < 0.2 && (cx > -7 || d === 1) ? 'ground & paving' : cx < -7 && s.y < 4.5 && d !== 1 ? 'sea & beach' : s.y < 0.2 ? 'ground & paving' : s.y > 4.5 ? 'buildings & trees' : 'street props & people';
  };
  for (const m of movers){
    for (let d = 0; d < 3; d++){
      if (m.mats) scan(m.obj, d, 'ground & paving', m.mats[d] || m.mats[0]);
      else if (m.byD){ if (m.byD[d]) scan(m.byD[d], d, whereOf(m.byD[d], d)); }
      else if (!m.d || m.d.includes(d)) scan(m.obj, d, whereOf(m.obj, d));     // no district list: shared by all three
    }
  }
  const moving = new Set(movers.map(m => m.obj));
  for (const o of scene.children) if (isGround(o) && !moving.has(o)) for (let d = 0; d < 3; d++) scan(o, d, 'ground & paving');   // the fixed ground under everything
  for (const t of traffic) if (t.d) for (const d of t.d) scan(t.mesh, d, 'traffic');
  const spawnable = [['delivery-ebike', 'scooter', 'scooter-rider', 'jogger', 'jogger-group', 'cyclist', 'matkot-players', 'sun-lounger'],
    ['scooter', 'cyclist', 'delivery-ebike', 'scooter-rider', 'petanque', 'kiosk', 'worksite', 'cafe-table', 'jogger', 'jogger-group'],
    ['jaffa-crates', 'jaffa-cafe', 'jaffa-kilims', 'jaffa-fruit-cart', 'jaffa-smokers', 'jaffa-shesh-besh', 'jaffa-moto-rider', 'scooter-rider', 'jogger']];
  spawnable.forEach((list, d) => list.forEach(n => scan(prop(n), d, 'obstacles')));
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const out = {};
  byD.forEach((m, d) => {
    const total = [...m.values()].reduce((s, e) => s + e.w, 0);
    const list = [...m.values()].map(e => ({ r: e.r / e.w, g: e.g / e.w, b: e.b / e.w, w: e.w, where: e.where }))
      .sort((x, y) => y.w - x.w);
    const picked = [];
    for (const e of list){                             // merge near-identical shades into the bigger one
      const near = picked.find(p => Math.hypot(p.r - e.r, p.g - e.g, p.b - e.b) < 26);
      if (near){ near.w += e.w; for (const [k, v] of e.where) near.where.set(k, (near.where.get(k) || 0) + v); }
      else picked.push({ ...e, where: new Map(e.where) });
    }
    const L = LOOKS[d];
    out[NAMES[d]] = {
      materials: picked.sort((x, y) => y.w - x.w).slice(0, 14).map(p => ({
        hex: hex(p.r, p.g, p.b), share: +(100 * p.w / total).toFixed(1),
        usedIn: [...p.where].sort((x, y) => y[1] - x[1]).filter(([, v]) => v / p.w > 0.08).map(([k]) => k),
      })),
      light: {
        skyTop: '#' + new THREE.Color(L.skyTop).getHexString(), skyHorizon: '#' + new THREE.Color(L.skyHorizon).getHexString(),
        sunGlow: '#' + new THREE.Color(L.sunGlow).getHexString(), sun: '#' + new THREE.Color(L.sun).getHexString(),
        fog: '#' + new THREE.Color(L.fog).getHexString(), skyFill: '#' + new THREE.Color(L.hemiSky).getHexString(),
        groundBounce: '#' + new THREE.Color(L.hemiGround).getHexString(), sunDisc: '#' + new THREE.Color(L.discColor).getHexString(),
      },
    };
  });
  return out;
}

/* ---------------- keys and mouse ---------------- */
addEventListener('keydown', e => {
  const k = e.key;
  let used = true;
  if (k >= '1' && k <= '5'){ if (!P.frozen) freeze(true); P.preset = +k; P.orbit = { az: 0, el: 0, zoom: 1 }; }
  else if (k === 'f' || k === 'F' || k === '0') freeze(!P.frozen);
  else if (k === 'p' || k === 'P'){ if (!P.frozen) freeze(true); download(capture(), `sababa-${NAMES[P.d]}-${P.preset}-${stamp()}.png`); }
  else if (k === 't' || k === 'T'){ if (!P.frozen) freeze(true); download(capture({ transparent: true }), `sababa-${NAMES[P.d]}-${P.preset}-alpha-${stamp()}.png`); }
  else if (k === '[' || k === ']'){ const was = goDistrict((P.d + (k === ']' ? 1 : 2)) % 3); if (was || P.frozen) P.settleT = 1.2; }
  else if (k === 'u' || k === 'U') setUI(!P.uiShown);
  else if ((k === 'a' || k === 'A') && e.shiftKey) P.autopilot = !P.autopilot;
  else used = false;
  if (used){ e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { if (P.frozen) drag = { x: e.clientX, y: e.clientY, az: P.orbit.az, el: P.orbit.el }; }, true);
addEventListener('pointermove', e => { if (!drag) return; P.orbit.az = drag.az - (e.clientX - drag.x) * 0.005; P.orbit.el = drag.el + (e.clientY - drag.y) * 0.005; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('wheel', e => { if (P.frozen){ P.orbit.zoom = THREE.MathUtils.clamp(P.orbit.zoom * Math.exp(-e.deltaY * 0.001), 0.3, 6); } }, { passive: true });

Object.assign(P, {
  NAMES, freeze, setUI, plain, snap, goDistrict, capture, record, draw, palette, skinList, skinStyle, character, prop, PROPS: Object.keys(PROPS),
  studioBegin, studioEnd, setSubject, openShop, die, start,
  setPreset(n){ P.preset = n; P.orbit = { az: 0, el: 0, zoom: 1 }; },
  info: () => ({ state: G.state, dist: Math.round(G.dist), d: P.d, frozen: P.frozen, preset: P.preset, obstacles: obstacles.length, coins: coins.length, pickups: pickups.length, w: renderer.domElement.width, h: renderer.domElement.height }),
});
console.info('[photo mode] 1-5 camera · F freeze · P png · T transparent png · [ ] district · U ui · Shift+A autopilot · drag/wheel orbit');
