import * as THREE from 'three';
import './voxelize.js';

/* ================= setup ================= */
const SKY = 0x8fd6ff;
// dev-only photo mode (?photo=1, see src/dev/photo.js) needs a readable, see-through canvas; the normal build is unchanged
const PHOTO = import.meta.env.DEV && new URLSearchParams(location.search).get('photo') === '1';
const renderer = new THREE.WebGLRenderer(PHOTO ? {antialias:true, alpha:true, preserveDrawingBuffer:true} : {antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, PHOTO ? 3 : 2));
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 38, 125);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 320);
camera.position.set(0, 3.4, 7);

const hemiL = new THREE.HemisphereLight(0xffffff, 0xcfd8e6, 1.9);
scene.add(hemiL);
const sunL = new THREE.DirectionalLight(0xfff6e8, 2.0);
sunL.position.set(-6, 12, 4); scene.add(sunL);

function onResize(){
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth/innerHeight;
  camera.fov = camera.aspect < 0.75 ? 70 : 62;
  camera.updateProjectionMatrix();
}
addEventListener('resize', onResize); onResize();

export { SKY, renderer, scene, camera, sunL, hemiL };
