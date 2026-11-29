/* Tayelet fan palm (Washingtonia, the tall slim palms along the Tel Aviv seafront), voxel model.
   0.1 m voxels. Origin: bottom centre of the trunk. Height 7–11 m like the original palms. */
import * as THREE from 'three';
import { VoxelModel, seeded, mergeVoxelGeometries, voxelLOD, triCount } from '../../core/voxel.js';

const TRUNK = [0x8a7058, 0x7c634d, 0x95795e];          // ringed trunk, three tones
const FOOT  = 0x6b543f;
const SKIRT = [0x8f6b40, 0x7a5a36, 0xa47d4c, 0x6b4e2e]; // dry frond skirt under the crown
const STALK = 0x7d8f45;
const LEAF  = [0x3f7d3c, 0x4a8a44, 0x3a7338, 0x52924a];
const LEAF_OLD = [0x6f8a3e, 0x7f9444];                  // the lowest, oldest fronds are more olive
const TIP   = [0x6ea24e, 0x7cad55];

/* Trunk is built straight and then sheared, so a leaning palm is a smooth line with no steps. */
function shear(geo, sx, sz){
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++){ const y = p.getY(i); p.setX(i, p.getX(i) + sx * y); p.setZ(i, p.getZ(i) + sz * y); }
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}

/* One Washingtonia frond: a stalk rising out of the crown, arching over and drooping at the tip,
   with a fan blade that widens, then splits into leaflet fingers toward the end. */
function frond(crown, r, k, a, tier){
  const L = 24 + r() * 2.5;                                   // path length in voxels (~2.4-2.65 m)
  const [e0, e1] = [[1.0, -0.95], [0.6, -1.2], [0.2, -1.35]][tier];   // start / end elevation
  const ca = Math.cos(a), sa = Math.sin(a), wx = -sa, wz = ca;           // w = across the blade (horizontal)
  const blade0 = 0.32, maxW = 4.4 + r() * 0.9;
  const leaf = tier === 2 ? LEAF_OLD : [LEAF[k & 3], LEAF[(k + 1) & 3]];
  let x = 0, y = 0, z = 0;
  for (let s = 0; s <= L; s += 0.4){
    const u = s / L, e = e0 - (e0 - e1) * Math.pow(u, 1.35);
    const ce = Math.cos(e), se = Math.sin(e);
    x += ce * ca * 0.4; y += se * 0.4; z += ce * sa * 0.4;
    if (u < blade0){ crown.set(x, y, z, STALK); continue; }
    const v = (u - blade0) / (1 - blade0);                      // 0..1 along the blade
    const hw = maxW * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.25 + 0.05) ), 0.8) * (1 - 0.25 * v);
    const nx = -se * ca, ny = ce, nz = -se * sa;                // blade "up" (perpendicular to the path)
    for (let c = -hw; c <= hw + 0.01; c += 0.45){
      const ac = Math.abs(c);
      if (v > 0.45 && Math.abs(Math.sin(c * 1.7)) < 0.38) continue;       // gaps between the fingers
      const fold = -0.3 * ac - (v > 0.6 ? (v - 0.6) * ac * 0.8 : 0);       // V-fold, fingers hang at the end
      const col = v > 0.86 ? TIP[(k + (c > 0)) & 1] : leaf[(Math.floor(c + 8) & 1)];
      crown.set(x + wx * c + nx * fold, y + ny * fold, z + wz * c + nz * fold, col);
    }
  }
}

function buildPalmGeometry(hVox, seed, leanAmt){
  const r = seeded(seed), trunk = new VoxelModel(0.1), crown = new VoxelModel(0.1);

  // trunk: 4 voxels wide (6 at the foot, same centre), growth rings every 3 voxels
  for (let y = 0; y < hVox; y++){
    const w = y < 2 ? 3 : 2, col = y < 2 ? FOOT : TRUNK[Math.floor(y / 3) % 3];
    trunk.box(-w, y, -w, w - 1, y, w - 1, col);
  }
  const top = hVox;
  // short skirt of dry fronds right under the crown (kept tight so the crown stays compact)
  for (let y = top - 8; y <= top; y++){
    const t = (y - (top - 8)) / 8, rad = 2.4 + t * 1.1;
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++){
      const d = Math.hypot(x + 0.5, z + 0.5);
      if (d > rad || d < rad - 1.8) continue;
      if (y < top - 5 && r() < 0.4) continue;                    // ragged lower edge
      trunk.set(x, y, z, SKIRT[(x * 3 + z * 7 + y) & 3]);
    }
  }
  trunk.box(-2, top - 7, -2, 1, top + 1, 1, SKIRT[1]);

  // crown: 9 separate fronds in three tiers (up / out / drooping), evenly spaced around the top
  const n = 9, spin = r() * Math.PI * 2;
  for (let k = 0; k < n; k++){
    const a = spin + k / n * Math.PI * 2 + (r() - 0.5) * 0.25;
    frond(crown, r, k, a, k % 3);
  }
  crown.box(-1, -1, -1, 0, 1, 0, STALK);                         // where the stalks meet

  // lean: a gentle straight lean (0 for upright variants), applied as a shear of the trunk
  const la = r() * Math.PI * 2, sx = Math.cos(la) * leanAmt, sz = Math.sin(la) * leanAmt;
  const place = geo => { geo.translate(sx * top * 0.1, (top + 1) * 0.1, sz * top * 0.1); return geo; };
  const centre = g => g.translate(0.05, 0, 0.05);                // the 4-wide trunk is centred on x/z = 0

  const near = mergeVoxelGeometries([shear(centre(trunk.build()), sx, sz), place(crown.build())]);
  const far = mergeVoxelGeometries([shear(centre(trunk.downsample(2).build()), sx, sz), place(crown.downsample(2).build())]);
  return { near, far };
}

/* 5 shared variants (heights 7–11 m): palms reuse geometry, ready for instancing */
const LEANS = [0, 0.03, 0, 0.04, 0.02];  // shear (≈0–2.3°): some palms upright, some with a gentle lean
const VARIANTS = [70, 80, 90, 100, 110].map((h, i) => buildPalmGeometry(h, 11 + i * 7, LEANS[i]));
const PALM_LOD_DIST = 24;                 // metres from the camera where the far version takes over
if (import.meta.env.DEV) console.info('[palm] triangles near/far:', VARIANTS.map(v => `${triCount(v.near)}/${triCount(v.far)}`).join(' '));

/* Drop-in replacement for fanPalm(h): takes the same random draws the old palm did (12 fronds × 2),
   so the seeded world layout and obstacle sequence stay exactly the same. */
function voxelPalm(h, rnd){
  let pick = 0; for (let k = 0; k < 24; k++) pick += rnd();
  const v = Math.max(0, Math.min(4, Math.round(h - 7)));
  const g = new THREE.Group();
  const lod = voxelLOD([[VARIANTS[v].near, 0], [VARIANTS[v].far, PALM_LOD_DIST]]);
  lod.rotation.y = (pick % 1) * Math.PI * 2;              // vary the facing so neighbours don't look cloned
  g.add(lod);
  return g;
}

export { voxelPalm, buildPalmGeometry };
