/* Lighting, shadows, sky, fog and colour grading.

   Each district has a lighting "look": the Tayelet a golden late afternoon by the sea, Rothschild a
   warmer, shadier afternoon under the ficus trees (higher sun, softer sky fill, so the canopy's
   dappled shadows read on the boulevard), Jaffa the sunset over the sea (a low gold sun ahead-left
   over the water, so the old stone fronts facing the sea glow, long shadows, a peach-pink horizon).
   Moving between districts blends the looks with the same slow fade the game already used for sky colour.

   Render path: RenderPass -> (GTAO ambient occlusion, high quality only) -> GradePass.
   GradePass does the linear -> sRGB conversion the renderer used to do, plus a highlight
   roll-off, warmth, contrast, saturation and vignette scaled by the district's look, so with the
   grade at 0 it reproduces the original image. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { renderer, scene, camera, sunL, hemiL } from './scene.js';

/* ---------------- quality tier ----------------
   'high' = 2048 shadow map + screen-space AO; 'low' = 1024 shadow map, no screen-space AO.
   Phones and small/low-memory devices get 'low'. Override with ?q=high or ?q=low. */
const qParam = new URLSearchParams(location.search).get('q');
const looksMobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600 ||
  (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4);
const quality = qParam === 'high' || qParam === 'low' ? qParam : looksMobile ? 'low' : 'high';

/* ---------------- looks ---------------- */
const ORIGINAL_SUN_POS = new THREE.Vector3(-6, 12, 4);          // original light, kept for Rothschild/Jaffa
const TAYELET = {
  sunDir: new THREE.Vector3(-0.72, 0.62, 0.32).normalize(),       // late-afternoon sun from the sea side, a little behind you
  sun: 0xffd8a8, sunI: 2.9,
  hemiSky: 0xd6eaff, hemiGround: 0xf2dcbc, hemiI: 2.05,
  fog: 0xf7dfc2, fogNear: 34, fogFar: 150,
  skyTop: 0x3f9de8, skyHorizon: 0xffe2bf, sunGlow: 0xffd9a0,
  ao: 0.85,
  grade: 1, warmth: 0.035, contrast: 0.05, saturation: 0.12, vignette: 0.1,
  disc: new THREE.Vector3(-175, 34, -185), discColor: 0xffe6b0,             // low over the sea, ahead-left
};
const ROTHSCHILD = {
  sunDir: new THREE.Vector3(-0.5, 0.78, 0.36).normalize(),        // higher afternoon sun from the sea side: short shadows, deep shade under the trees
  sun: 0xffd09a, sunI: 3.2,
  hemiSky: 0xcdd9e6, hemiGround: 0xe4cfa6, hemiI: 1.65,           // less sky fill than the Tayelet so sun patches pop; warm bounce keeps the shade from going grey
  fog: 0xf2d7b2, fogNear: 30, fogFar: 175,
  skyTop: 0x4f9fe0, skyHorizon: 0xffd8ac, sunGlow: 0xffcf96,
  ao: 1.0,
  grade: 1, warmth: 0.045, contrast: 0.07, saturation: 0.1, vignette: 0.14,
  disc: new THREE.Vector3(-160, 95, -150), discColor: 0xffeccc,
};
const JAFFA = {
  sunDir: new THREE.Vector3(-0.74, 0.4, -0.42).normalize(),       // low sunset sun over the sea, ahead-left: the stone fronts across the road face it
  sun: 0xffc488, sunI: 3.0,
  hemiSky: 0xc3c8e2, hemiGround: 0xf0c48c, hemiI: 1.7,            // cool lilac sky fill against warm stone bounce: golden light, soft violet shade
  fog: 0xf7c9a0, fogNear: 30, fogFar: 165,
  skyTop: 0x4f86d2, skyHorizon: 0xffbf98, sunGlow: 0xffa468,
  ao: 0.95,
  grade: 1, warmth: 0.055, contrast: 0.075, saturation: 0.11, vignette: 0.13,
  disc: new THREE.Vector3(-175, 24, -150), discColor: 0xffcf86,             // a big low sun over the water
};
const LOOKS = [TAYELET, ROTHSCHILD, JAFFA];                        // by district index

/* ---------------- shadows ---------------- */
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sunL.castShadow = true;
sunL.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024);
{
  const c = sunL.shadow.camera, r = quality === 'high' ? 40 : 30;
  c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 160;
}
sunL.shadow.bias = -0.0004;
sunL.shadow.normalBias = 0.04;
// The shadow box stays put and the world moves through it, so shadows don't shimmer.
const SHADOW_CENTER = new THREE.Vector3(0, 0, quality === 'high' ? -22 : -14);
sunL.target.position.copy(SHADOW_CENTER);
scene.add(sunL.target);

/* ---------------- sky dome (gradient + warm glow toward the sun) ---------------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    flatSky: { value: new THREE.Color() }, top: { value: new THREE.Color(TAYELET.skyTop) },
    horizon: { value: new THREE.Color(TAYELET.skyHorizon) }, glow: { value: new THREE.Color(TAYELET.sunGlow) },
    sunDir: { value: new THREE.Vector3() }, k: { value: 1 },
  },
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 flatSky, top, horizon, glow, sunDir; uniform float k; varying vec3 vDir;
    void main(){
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 g = mix(horizon, top, pow(h, 0.38));
      float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
      g += glow * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.6) * (1.0 - h * 0.6);
      gl_FragColor = vec4(mix(flatSky, g, k), 1.0);     // linear; GradePass converts to sRGB
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat);
skyDome.userData.vox = true;          // opt out of the voxel pass: it would turn the dome into a box
skyDome.renderOrder = -1;
skyDome.frustumCulled = false;
scene.add(skyDome);

/* ---------------- post-processing ---------------- */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, k: { value: 1 }, warmth: { value: 0.035 }, contrast: { value: 0.05 },
    saturation: { value: 0.12 }, vignette: { value: 0.1 }, shoulder: { value: 0.85 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float k, warmth, contrast, saturation, vignette, shoulder; varying vec2 vUv;
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
      // soft highlight roll-off instead of hard clipping on sunlit white walls
      vec3 over = max(c - shoulder, 0.0), room = vec3(1.0 - shoulder);
      vec3 rolled = min(c, vec3(shoulder)) + room * (1.0 - exp(-over / room));
      c = mix(c, rolled, k);
      c = toSRGB(clamp(c, 0.0, 1.0));
      vec3 g = c;
      g *= vec3(1.0 + warmth, 1.0 + warmth * 0.35, 1.0 - warmth * 0.6);          // golden white balance
      g = (g - 0.5) * (1.0 + contrast) + 0.5;                                    // a touch of contrast
      float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
      g = mix(vec3(l), g, 1.0 + saturation);                                     // a touch more colour
      vec2 v = vUv - 0.5; g *= 1.0 - vignette * smoothstep(0.35, 0.85, length(v * vec2(1.0, 0.8)));
      gl_FragColor = vec4(mix(c, clamp(g, 0.0, 1.0), k), 1.0);
    }`,
};
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
let aoPass = null;
if (quality === 'high') {
  aoPass = new GTAOPass(scene, camera, 1, 1);
  aoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
  aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  // glows and other see-through effects (userData.noAO) stay out of the AO depth/normal pass, or they would cast dark halos
  const hideForAO = aoPass.overrideVisibility.bind(aoPass);
  aoPass.overrideVisibility = function(){ hideForAO(); this.scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); };
  composer.addPass(aoPass);
}
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
function resizeComposer(){
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  if (aoPass) aoPass.setSize(Math.ceil(innerWidth * renderer.getPixelRatio() / 2), Math.ceil(innerHeight * renderer.getPixelRatio() / 2));
}
addEventListener('resize', resizeComposer); resizeComposer();

/* ---------------- shadow casters ----------------
   Things in districts with a look cast (Tayelet, Rothschild), so Jaffa stays exactly as it was.
   Objects marked userData.noCast (the glass towers: their shadows would cover the whole street) never cast. Recycled scenery
   keeps its district, and spawned obstacles / pickups never leave the district they spawned in. */
function castShadows(obj, on = true){ if (obj.userData.noCast) return; obj.traverse(o => { if (o.isMesh && !o.material.transparent && !o.material.isMeshBasicMaterial) o.castShadow = on; }); }
function setupStaticShadows(movers, traffic){
  scene.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  for (const m of movers){
    if (m.d && m.d.some(d => LOOKS[d])) castShadows(m.obj);
    if (m.byD) LOOKS.forEach((L, d) => { if (m.byD[d]) castShadows(m.byD[d]); });
  }
  for (const t of traffic) if (t.d && t.d.some(d => LOOKS[d])) castShadows(t.mesh);
}
function tagDynamic(list, districtOfZ){
  for (const it of list){
    const obj = it.isObject3D ? it : it.mesh;
    if (obj.userData.shadowTagged) continue;
    obj.userData.shadowTagged = true;
    obj.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    if (LOOKS[districtOfZ(obj.position.z)]) castShadows(obj);
  }
}

/* ---------------- per-frame blend ---------------- */
const W = LOOKS.map((L, d) => (d === 0 ? 1 : 0));   // how much of each look is showing; the game starts on the Tayelet
const cA = new THREE.Color(), cB = new THREE.Color(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
/* weighted mix of the looks (weights sum to 1) */
const mixN = (key, w) => LOOKS.reduce((a, L, d) => a + L[key] * w[d], 0);
const mixC = (key, w, out) => { out.setRGB(0, 0, 0); LOOKS.forEach((L, d) => { if (w[d]) out.add(cB.setHex(L[key]).multiplyScalar(w[d])); }); return out; };
const mixV = (key, w, out) => { out.set(0, 0, 0); LOOKS.forEach((L, d) => out.addScaledVector(L[key], w[d])); return out; };
/* base: the values the original code computed this frame (sky colour, fog far, sun colour) */
function updateLighting(dt, curD, base, sunDisc){
  LOOKS.forEach((L, d) => { W[d] += ((curD === d ? 1 : 0) - W[d]) * Math.min(1, dt * 0.5); });
  let sum = W.reduce((a, b) => a + b, 0);
  const k = sum < 0.002 ? 0 : sum > 0.998 ? 1 : sum;   // snap the tails so a faded-out look is exactly the original
  const w = W.map(x => (sum > 0 ? x / sum : 0));      // the looks' mix, normalised
  direct = k === 0;
  skyDome.visible = !direct;
  if (direct) w.fill(0), w[0] = 1;                    // any look will do: k = 0 below

  cA.copy(base.sky).lerp(mixC('fog', w, vColor), k);
  scene.background.copy(cA); scene.fog.color.copy(cA);
  scene.fog.near = THREE.MathUtils.lerp(38, mixN('fogNear', w), k);
  scene.fog.far = THREE.MathUtils.lerp(base.fogFar, mixN('fogFar', w), k);

  sunL.color.copy(base.sunColor).lerp(mixC('sun', w, vColor), k);
  sunL.intensity = THREE.MathUtils.lerp(2.0, mixN('sunI', w), k);
  vA.copy(ORIGINAL_SUN_POS).normalize().lerp(mixV('sunDir', w, vB).normalize(), k).normalize();
  sunL.position.copy(SHADOW_CENTER).addScaledVector(vA, 70);
  hemiL.color.setHex(0xffffff).lerp(mixC('hemiSky', w, vColor), k);
  hemiL.groundColor.setHex(0xcfd8e6).lerp(mixC('hemiGround', w, vColor), k);
  hemiL.intensity = THREE.MathUtils.lerp(1.9, mixN('hemiI', w), k);

  const disc = mixV('disc', w, vB);
  skyMat.uniforms.flatSky.value.copy(base.sky);
  skyMat.uniforms.k.value = k;
  skyMat.uniforms.top.value.copy(mixC('skyTop', w, vColor));
  skyMat.uniforms.horizon.value.copy(mixC('skyHorizon', w, vColor));
  skyMat.uniforms.glow.value.copy(mixC('sunGlow', w, vColor));
  skyMat.uniforms.sunDir.value.copy(disc).normalize();
  skyDome.position.copy(camera.position);
  if (sunDisc){                                   // the visible sun moves with the look and warms up
    sunDisc.position.set(-70, 60, -190).lerp(disc, k);
    sunDisc.lookAt(0, 0, 0);
    sunDisc.material.color.setHex(0xfffbe8).lerp(mixC('discColor', w, vColor), k);
  }

  const U = gradePass.uniforms;
  U.k.value = mixN('grade', w) * k;
  for (const key of ['warmth', 'contrast', 'saturation', 'vignette']) U[key].value = mixN(key, w);
  if (aoPass){ aoPass.blendIntensity = mixN('ao', w) * k; aoPass.enabled = k > 0.01; }
}
const vColor = new THREE.Color();

/* With the Tayelet look fully faded out, render straight to the screen exactly like the original
   (same anti-aliasing, same blending of see-through things like the blob shadow and foam), which
   also skips the post-processing cost in the other districts. */
let direct = false;
renderer.info.autoReset = false;      // count draw calls for the whole frame (shadow + scene + post passes)
function render(){ renderer.info.reset(); if (direct) renderer.render(scene, camera); else composer.render(); }
if (import.meta.env.DEV) window.__sababa = { renderer, scene, camera, quality, get direct(){ return direct; } };

export { quality, setupStaticShadows, tagDynamic, castShadows, updateLighting, render, skyDome, gradePass, LOOKS };
