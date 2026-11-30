/* Rothschild ficus (Ficus microcarpa / benjamina, the boulevard's big shade trees), voxel model, 0.1 m voxels.
   A short, thick grey trunk made of several fused stems in a stone-curbed tree pit (roots sunk into the soil), heavy limbs that spread out, a few
   hanging air roots, and a wide dome canopy (about 9 m across) of lumpy leaf clumps, with sky showing between the
   clumps at the edge (dappled shade, the skyline shows through). Wood is on the 0.1 m grid; the leaf masses use
   0.2 m leaf blocks (style guide: tree canopies), a quarter of the faces for the same canopy.
   4 shared variants, near + 2 far levels.
   Origin: bottom centre of the trunk. */
import * as THREE from 'three';
import { VoxelModel, voxelLOD, seeded, triCount, mergeVoxelGeometries } from '../../core/voxel.js';
import { quality } from '../../core/lighting.js';
const LOD_K = quality === 'low' ? 0.7 : 1;                                  // phones switch to the lighter versions sooner

const BARK = [0x8a7d6e, 0x7d7163, 0x968a7a], BARK_D = 0x6b6055, ROOT = 0x75695c, AIR = [0x6f6357, 0x7d7163];
const SOIL = [0x3d2f24, 0x4a3a2c, 0x34281f], LITTER = 0x6f6a3a, CURB = [0xbfb8ab, 0xb1aa9c];
const LEAF = [0x3f6b3a, 0x4f7a4a, 0x355e33, 0x45733f], LEAF_TOP = [0x5c8a50, 0x548446], LEAF_UNDER = [0x2f5230, 0x2a4a2b];
const h3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };

function buildFicusGeometry(variant){
  const r = seeded(9173 + variant * 101), m = new VoxelModel(0.1), L = new VoxelModel(0.2);   // wood at 0.1 m, leaf blocks at 0.2 m
  const bark = (x, y, z) => BARK[Math.floor(h3(x, y >> 1, z) * 3)];
  // trunk: three fused stems in a row along the bed (z), about 0.5 m across the bed and 0.9 m along it, from below
  // the soil up to the fork at ~3.6 m. Trees only ever turn 0° or 180°, so the narrow side always faces the lanes.
  const stems = [[0, -2, -0.03], [0, 2, 0.03], [0, 0, 0.0]];
  for (const [sx, sz, lean] of stems) for (let y = -3; y <= 36; y++){
    const cx = sx + lean * Math.max(0, y), w = y < 4 ? 1.8 : 1.5;
    for (let x = Math.floor(cx - w - 1); x <= Math.ceil(cx + w + 1); x++) for (let z = sz - 3; z <= sz + 3; z++)
      if ((x - cx) ** 2 + (z - sz) ** 2 <= (w + 0.6) ** 2) m.set(x, y, z, bark(x, y, z));
  }
  // tree pit, set into the paving: a 0.7 × 2.1 m bed of dark soil inside a low stone curb (the model sits 8 cm down,
  // so the soil is flush with the paving and the curb stands 12 cm proud)
  const PZ = 10;                                                  // pit half-length along the strip
  for (let x = -3; x <= 3; x++) for (let z = -PZ; z <= PZ; z++){
    const curb = Math.abs(x) === 3 || Math.abs(z) === PZ;
    if (curb){ for (let y = 0; y <= 1; y++) m.set(x, y, z, CURB[(x + z + y) & 1]); continue; }
    if (!m.has(x, 0, z)) m.set(x, 0, z, h3(x, 0, z) < 0.08 ? LITTER : SOIL[Math.floor(h3(z, 1, x) * 3)]);
    m.set(x, -1, z, SOIL[1]);
  }
  // roots: sunk into the soil, only their tops show; they run along the bed (never across into a lane or the road),
  // and the longest push up over the curb at the pit's ends. Uses the same 14 seeded draws the old flare did.
  for (let k = 0; k < 7; k++){
    const a = r(), len = 3 + r() * 9, dir = k & 1 ? 1 : -1, drift = (a - 0.5) * 0.5;
    for (let t = 0; t <= len; t++){
      const z = dir * (3 + t), x = Math.max(-2, Math.min(2, Math.round(drift * t + (k % 3 - 1))));
      if (Math.abs(z) >= PZ){                                     // over the curb at the end of the pit (still in the tree strip)
        if (len > 9 && Math.abs(z) <= PZ + 1) m.set(x, 2, z, ROOT);
        continue;
      }
      m.set(x, t < 2 ? 1 : 0, z, t < 2 ? ROOT : BARK_D);          // a low hump by the trunk, then flush with the soil
    }
  }
  for (const [x, z] of [[-2, -3], [2, -2], [-2, 2], [2, 3], [0, -5], [0, 5]]) m.set(x, 1, z, ROOT);   // the flare where the trunk meets the soil
  // canopy (metres): a big centre dome and a ring of clumps around it; neighbouring ring clumps only just touch,
  // so sky shows through between them at the edge
  const clumps = [[0, 7.0, 0, 2.0, 1.3]];
  const N = 7;
  for (let k = 0; k < N; k++){
    const a = (k + r() * 0.3) / N * Math.PI * 2, d = 3.1 + r() * 0.8;
    clumps.push([Math.cos(a) * d, 5.6 + r() * 1.0, Math.sin(a) * d, 1.35 + r() * 0.35, 0.9 + r() * 0.3]);
  }
  // limbs from the fork out under each ring clump (thick lines), air roots hanging from some
  for (const [cx, cy, cz] of clumps.slice(1)){
    const sy = 34 + Math.round(r() * 4), ex = cx * 7.5, ey = (cy - 0.7) * 10, ez = cz * 7.5;
    const mx = ex * 0.5, my = sy + (ey - sy) * 0.5, mz = ez * 0.5;
    m.line([0, sy, 0], [mx, my, mz], BARK[1], 1);                       // thick near the trunk
    m.line([mx, my, mz], [ex, ey, ez], BARK[0]);                         // thinner toward the leaves
    if (r() < 0.7){
      const ax = Math.round(ex * 0.65), az = Math.round(ez * 0.65), top = Math.round(sy + (ey - sy) * 0.65), len = 14 + Math.floor(r() * 16);
      for (let y = top; y > top - len; y--) m.set(ax + (y % 6 === 0 ? 1 : 0), y, az, AIR[y & 1]);
    }
  }
  for (const [mx, my, mz, rx, ry] of clumps){
    const cx = mx / 0.2, cy = my / 0.2, cz = mz / 0.2, Rx = rx / 0.2, Ry = ry / 0.2;
    for (let x = Math.floor(cx - Rx - 1); x <= cx + Rx + 1; x++) for (let z = Math.floor(cz - Rx - 1); z <= cz + Rx + 1; z++) for (let y = Math.floor(cy - Ry - 1); y <= cy + Ry + 1; y++){
      const dx = (x - cx) / Rx, dy = (y - cy) / (y < cy ? Ry * 0.6 : Ry), dz = (z - cz) / Rx;     // flatter underneath
      if (dx * dx + dy * dy + dz * dz > 1 - (h3(x, y, z) - 0.5) * 0.18) continue;                // gently lumpy edge
      const up = dy > 0.5, down = dy < -0.5;
      L.set(x, y, z, up ? LEAF_TOP[(x + z) & 1] : down ? LEAF_UNDER[(x + z) & 1] : LEAF[Math.floor(h3(x, y, z) * 4)]);
    }
  }
  return {
    near: mergeVoxelGeometries([m.build(), L.build()]),
    mid: mergeVoxelGeometries([m.downsample(2).build(), L.downsample(2).build()]),
    far: mergeVoxelGeometries([m.downsample(4).build(), L.downsample(3).build()]),
    vfar: mergeVoxelGeometries([m.downsample(8).build(), L.downsample(5).build()]),       // a silhouette for the far end of the street
  };
}

const GEO = [];
function geo(v){
  if (!GEO[v]){
    GEO[v] = buildFicusGeometry(v);
    if (import.meta.env.DEV) console.info('[ficus] variant', v, 'triangles near/mid/far/vfar:', triCount(GEO[v].near), triCount(GEO[v].mid), triCount(GEO[v].far), triCount(GEO[v].vfar));
  }
  return GEO[v];
}
/* one ficus; draws exactly the 27 random numbers the original ficus() drew, and uses them for variant, turn, size */
function voxelFicus(rnd){
  const d = Array.from({ length: 27 }, rnd);
  const G = geo(Math.floor(d[0] * 4) % 4), g = new THREE.Group();
  const lod = voxelLOD([[G.near, 0], [G.mid, 14 * LOD_K], [G.far, 35 * LOD_K], [G.vfar, 70 * LOD_K]]);
  lod.rotation.y = d[1] < 0.5 ? 0 : Math.PI;                      // only 0° or 180°: the pit and trunk stay inside the 0.7 m tree bed
  lod.scale.setScalar(0.92 + d[2] * 0.08);                        // never above 1, so the pit never grows past the 0.7 m bed
  lod.position.y = -0.08 * lod.scale.y;                           // soil flush with the paving, curb 12 cm proud
  g.add(lod);
  return g;
}
export { voxelFicus, buildFicusGeometry };
