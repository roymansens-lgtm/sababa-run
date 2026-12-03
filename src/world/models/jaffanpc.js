/* Jaffa people (scenery), built with the runner's builder and rig like every NPC, posed and baked into one mesh
   with what they hold (one draw call each). Props are on the character grid (0.05 m).
   - shopper: browsing a stall, a wicker basket of produce or a string bag of oranges on one arm
   - vendor: a ka'ak seller holding a wooden tray of sesame bread rings
   - fisher: on the quay edge with a long rod (line down to the water), a bucket and a cool box by his feet
   - tourist: sun hat, sunglasses, a backpack; taking a photo, or reading a map
   They never use the world's random sequence (each has its own seed). Front faces +Z; origin between the feet. */
import * as THREE from 'three';
import { VoxelModel, voxelMesh, mergeVoxelGeometries, triCount } from '../../core/voxel.js';
import { buildVoxelRunner, applyPose, RUNNER_BASE } from '../../player/runner.js';
import { jaffaLook, bakePerson } from './npc.js';

const V = 0.05;
const WICKER = [0xc9a26a, 0xb48c58], WOOD = [0x8a6a4c, 0x7a5c40], ORANGE = [0xf08a24, 0xe27a1a], LEAF = 0x4a8a44;
const KAAK = [0xd08a3a, 0xc27a2e], SESAME = 0xf2dfb6, ROD = [0x2a2a30, 0x5a5a62], LINE = 0xe8e8e8, BUCKET = [0x2a8fd8, 0x2276b8];
const COOL = [0xfbf5ea, 0xe2553b], CAM = [0x26262c, 0x3a3a42], LENS = 0x5a7a92, PACK = [0x2f5a7a, 0xe2553b, 0x5f7a52], MAP = [0xf6efdc, 0x9fd3a8, 0x8fb8d8];

const build = fn => { const m = new VoxelModel(V); fn(m); return m.build({ jitter: 0.03 }); };
/* a prop geometry, placed at p (metres, in the person's space) */
const at = (geo, p, ry = 0) => geo.clone().rotateY(ry).translate(p.x, p.y, p.z);

const BASKET = build(m => {                                                   // wicker basket with a handle, fruit and greens on top
  for (let y = 0; y < 5; y++) for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++){
    const wall = Math.abs(x) === 3 || Math.abs(z) === 2 || y === 0; if (wall) m.set(x, y, z, WICKER[(x + y + z) & 1]);
  }
  for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) m.set(x, 5, z, (x + z) & 1 ? ORANGE[0] : x < 0 ? LEAF : 0xd9531e);
  for (let k = -3; k <= 3; k++) m.set(k, 6 + (3 - Math.abs(k)) * 0.7, 0, WICKER[1]);
});
const STRING_BAG = build(m => {                                               // string bag of oranges
  for (let y = 0; y < 6; y++){ const r = y < 1 || y > 4 ? 1 : 2; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (x * x + z * z <= r * r + 1) m.set(x, y, z, (x + y + z) % 3 === 0 ? 0xf2e6cc : ORANGE[(x + z) & 1]); }
  for (let y = 6; y < 9; y++) m.set(0, y, 0, 0xf2e6cc);
});
const TRAY = build(m => {                                                     // wooden tray with ka'ak rings
  m.box(-6, 0, -3, 6, 0, 3, WOOD[0]); for (const x of [-6, 6]) m.box(x, 1, -3, x, 1, 3, WOOD[1]); for (const z of [-3, 3]) m.box(-6, 1, z, 6, 1, z, WOOD[1]);
  for (const [cx, cz] of [[-4, -1], [0, -1], [4, -1], [-2, 1], [2, 1]]) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (x || z) m.set(cx + x, 1, cz + z, (x + z) & 1 ? KAAK[0] : SESAME);
  for (const [cx, cz] of [[-2, -1], [2, -1], [0, 1]]) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (x || z) m.set(cx + x, 2, cz + z, (x + z) & 1 ? KAAK[1] : SESAME);
});
const BUCKET_G = build(m => { for (let y = 0; y < 6; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++){ const d = x * x + z * z; if (d <= 9 + y && (d >= 4 + y || y === 0)) m.set(x, y, z, BUCKET[y & 1]); } for (let x = -2; x <= 2; x++) m.set(x, 4, 0, 0x9aa3ab); m.set(-1, 5, 1, 0xb8bcc2); });
const COOLER = build(m => { m.box(-5, 0, -3, 5, 6, 3, (x, y) => (y >= 5 ? COOL[1] : COOL[0])); m.box(-2, 7, 0, 2, 7, 0, 0x2a2a30); });
const CAMERA = build(m => { m.box(-2, 0, -1, 2, 2, 1, (x, y) => CAM[(x + y) & 1]); m.box(-1, 0, 2, 1, 2, 2, LENS); m.set(1, 3, 0, CAM[0]); });
const BACKPACK = build(m => { m.box(-3, 0, -2, 3, 7, 1, (x, y, z) => (y === 4 && z === 1 ? 0x2a2a30 : PACK[0])); m.box(-2, 1, 2, 2, 3, 2, PACK[0]); });
const MAP_G = build(m => { m.box(-4, 0, 0, 4, 5, 0, (x, y) => ((x + 4) % 3 === 0 ? MAP[2] : (x * y) % 5 === 0 ? MAP[1] : MAP[0])); });

/* poses on top of RUNNER_BASE (runner rig channels) */
const POSE = {
  browse: { headX: 0.18, spineX: 0.08, shRx: 0.05, shRz: -0.1, elR: -0.25, shLx: -0.55, shLz: 0.1, elL: -0.75 },
  tray:   { shRx: -0.3, shLx: -0.3, elR: -1.3, elL: -1.3, shRz: -0.18, shLz: 0.18, headX: -0.05 },
  fish:   { shRx: -0.85, shLx: -0.55, elR: -0.55, elL: -0.95, shRz: 0.05, shLz: -0.05, spineX: 0.06, hipR: -0.1, kneeR: 0.15 },
  photo:  { shRx: -1.2, shLx: -1.2, elR: -1.6, elL: -1.6, shRz: 0.3, shLz: -0.3, headX: -0.1, spineX: -0.04 },
  map:    { shRx: -0.45, shLx: -0.45, elR: -1.0, elL: -1.0, shRz: 0.06, shLz: -0.06, headX: 0.32, spineX: 0.06 },
};
const hand = (p, side) => p.arms[side].el.localToWorld(new THREE.Vector3(0, -0.36, 0.02));

/* one Jaffa person, baked with their props into one geometry. kind: shopper | vendor | fisher | tourist; s: seed */
function buildJaffaPerson(kind, s, variant = 0){
  const p = buildVoxelRunner();
  p.applyStyle(jaffaLook(kind, s));
  const pose = kind === 'shopper' ? 'browse' : kind === 'vendor' ? 'tray' : kind === 'fisher' ? 'fish' : variant ? 'map' : 'photo';
  applyPose(p, { ...RUNNER_BASE, ...POSE[pose] }, 1);
  p.outer.updateMatrixWorld(true);
  const R = hand(p, 'R'), L = hand(p, 'L'), extra = [];
  if (kind === 'shopper') extra.push(at(variant ? STRING_BAG : BASKET, new THREE.Vector3(R.x - 0.02, R.y - (variant ? 0.42 : 0.33), R.z + 0.02)));
  if (kind === 'vendor') extra.push(at(TRAY, new THREE.Vector3((R.x + L.x) / 2, (R.y + L.y) / 2 + 0.02, (R.z + L.z) / 2 + 0.05)));
  if (kind === 'fisher'){
    // the rod from his hands out over the water, the line straight down from the tip
    const g = build(m => {
      const a = new THREE.Vector3((R.x + L.x) / 2, (R.y + L.y) / 2, (R.z + L.z) / 2), tip = a.clone().add(new THREE.Vector3(0.1, 1.5, 2.3));
      const n = Math.ceil(a.distanceTo(tip) / V * 1.2);
      for (let i = 0; i <= n; i++){ const q = a.clone().lerp(tip, i / n); m.set(q.x / V, q.y / V, q.z / V, i < n * 0.25 ? ROD[1] : ROD[0]); }
      for (let y = tip.y; y > -1.15; y -= V) m.set(tip.x / V, y / V, tip.z / V, LINE);
    });
    extra.push(g, at(BUCKET_G, new THREE.Vector3(0.45, 0, -0.05)), at(COOLER, new THREE.Vector3(-0.5, 0, -0.15), 0.3));
  }
  if (kind === 'tourist'){
    const mid = new THREE.Vector3((R.x + L.x) / 2, (R.y + L.y) / 2, (R.z + L.z) / 2);
    extra.push(variant ? at(MAP_G, mid.clone().add(new THREE.Vector3(0, -0.12, 0.05))) : at(CAMERA, mid.clone().add(new THREE.Vector3(0, -0.06, 0.03))));
    extra.push(at(BACKPACK, new THREE.Vector3(0, 1.12, -0.22)));
  }
  bakePerson(p);
  const body = p.outer.children.find(o => o.isMesh).geometry;
  return mergeVoxelGeometries([body, ...extra]);
}

const CACHE = new Map();
/* a Jaffa person mesh (geometry shared per kind/seed/variant) */
function jaffaPerson(kind, s = 0, variant = 0){
  const k = kind + s + ':' + variant;
  if (!CACHE.has(k)){ CACHE.set(k, buildJaffaPerson(kind, s, variant)); if (import.meta.env.DEV) console.info(`[jaffa ${kind}] triangles`, triCount(CACHE.get(k))); }
  const g = new THREE.Group(); g.add(voxelMesh(CACHE.get(k)));
  return g;
}
export { jaffaPerson };
