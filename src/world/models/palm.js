/* Tayelet fan palm (Washingtonia, the tall slim palms along the Tel Aviv seafront), voxel model.
   0.1 m voxels. Origin: bottom centre of the trunk. Height 7–11 m like the original palms. */
import * as THREE from 'three';
import { VoxelModel, seeded, mergeVoxelGeometries, voxelLOD, triCount } from '../../core/voxel.js';

const TRUNK = [0x8a7058, 0x7c634d, 0x95795e];          // ringed trunk, three tones
const SKIRT = [0x8f6b40, 0x7a5a36, 0xa47d4c, 0x6b4e2e]; // dry frond skirt under the crown
const STALK = 0x6f8a3c;
const LEAF  = [0x3f7d3c, 0x4a8a44, 0x356c34, 0x55964c];
const TIP   = [0x6ea24e, 0x7cad55];

function buildPalmGeometry(hVox, seed){
  const r = seeded(seed), m = new VoxelModel(0.1), crown = new VoxelModel(0.1);   // m = trunk + skirt
  const lean = (r() - 0.5) * 3.5;                     // crown offset in voxels, a gentle curve
  const leanDir = r() * Math.PI * 2;
  const lx = Math.cos(leanDir) * lean, lz = Math.sin(leanDir) * lean;
  const at = y => { const t = y / hVox; return [lx * t * t, lz * t * t]; };

  // trunk: 4 voxels wide with a wider foot, growth rings (colour bands) every 3 voxels
  for (let y = 0; y < hVox; y++){
    const [cx, cz] = at(y).map(Math.round), col = y < 3 ? 0x6b543f : TRUNK[Math.floor(y / 3) % 3];
    const [a, b] = y < 3 ? [-2, 2] : [-2, 1];
    m.box(cx + a, y, cz + a, cx + b, y, cz + b, col);
  }
  const [tx, tz] = at(hVox), top = hVox;

  // skirt: shaggy dead fronds hanging under the crown
  for (let y = top - 14; y <= top + 1; y++){
    const t = (y - (top - 14)) / 15, rad = 2.6 + t * 2.6;
    for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++){
      const d = Math.sqrt(x * x + z * z);
      if (d > rad || d < rad - 2.2) continue;
      if (y < top - 9 && r() < 0.35) continue;               // ragged lower edge
      m.set(tx + x, y, tz + z, SKIRT[(x * 3 + z * 7 + y) & 3]);
    }
  }
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) m.box(tx + x, top - 13, tz + z, tx + x, top + 1, tz + z, SKIRT[1]);

  // crown: fan fronds on short stalks, fanned up, out and a little down
  const n = 14;
  for (let k = 0; k < n; k++){
    const a = k / n * Math.PI * 2 + (r() - 0.5) * 0.35;
    const elev = 0.85 - (k % 3) * 0.45 - r() * 0.35;            // some up, some level, some drooping
    const ux = Math.cos(elev) * Math.cos(a), uy = Math.sin(elev), uz = Math.cos(elev) * Math.sin(a);
    const wx = -Math.sin(a), wz = Math.cos(a);                   // across the fan, horizontal
    const stalk = 7 + Math.floor(r() * 3), R = 12 + r() * 3, droop = 0.03 + r() * 0.025;
    const ox = tx, oy = top + 2, oz = tz;
    for (let s = 0; s <= stalk; s += 0.5) crown.set(ox + ux * s, oy + uy * s, oz + uz * s, STALK);
    const bx = ox + ux * stalk, by = oy + uy * stalk, bz = oz + uz * stalk;
    const spread = 1.15 + r() * 0.3;                              // half-angle of the fan
    for (let rr = 0.5; rr <= R; rr += 0.45){
      const steps = Math.max(3, Math.ceil(spread * 2 * rr / 0.45));
      for (let i = 0; i <= steps; i++){
        const th = -spread + (2 * spread) * i / steps;
        // split leaflets toward the edge: gaps between "fingers"
        if (rr > R * 0.55 && Math.abs(Math.sin(th * 9)) < 0.28) continue;
        const along = rr * Math.cos(th), across = rr * Math.sin(th);
        const sag = droop * along * along;
        const x = bx + ux * along + wx * across, y = by + uy * along - sag, z = bz + uz * along + wz * across;
        const col = rr > R - 0.9 ? TIP[(i + k) & 1] : LEAF[(Math.floor(rr / 2) + k + (i & 1)) & 3];
        crown.set(x, y, z, col);
      }
    }
  }
  /* near: 0.1 m trunk + 0.2 m crown (a full 0.1 m crown is ~40k triangles per palm);
     far: everything at 0.3 m */
  const near = mergeVoxelGeometries([m.build(), crown.downsample(2).build()]);
  const far = new VoxelModel(0.1).absorb(m).absorb(crown).downsample(3).build();
  return { near, far };
}

/* 5 shared variants (heights 7–11 m): palms reuse geometry, ready for instancing */
const VARIANTS = [70, 80, 90, 100, 110].map((h, i) => buildPalmGeometry(h, 11 + i * 7));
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
