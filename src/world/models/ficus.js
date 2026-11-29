/* Rothschild ficus (Ficus microcarpa / benjamina, the boulevard's big shade trees), voxel model, 0.1 m voxels.
   A short, thick grey trunk made of several fused stems with buttress roots, heavy limbs that spread out, a few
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
const LEAF = [0x3f6b3a, 0x4f7a4a, 0x355e33, 0x45733f], LEAF_TOP = [0x5c8a50, 0x548446], LEAF_UNDER = [0x2f5230, 0x2a4a2b];
const h3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };

function buildFicusGeometry(variant){
  const r = seeded(9173 + variant * 101), m = new VoxelModel(0.1), L = new VoxelModel(0.2);   // wood at 0.1 m, leaf blocks at 0.2 m
  const bark = (x, y, z) => BARK[Math.floor(h3(x, y >> 1, z) * 3)];
  // trunk: three fused stems, together about 1 m thick, up to the fork at ~3.6 m
  const stems = [[-2, -1, -0.05], [2, 1, 0.05], [0, -2, 0.02]];
  for (const [sx, sz, lean] of stems) for (let y = 0; y <= 36; y++){
    const cx = sx + lean * y, w = y < 5 ? 3 : 2.2;
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) for (let z = sz - 2; z <= sz + 2; z++)
      if ((x - cx) ** 2 + (z - sz) ** 2 <= (w + 0.6) ** 2) m.set(x, y, z, bark(x, y, z));
  }
  // buttress roots: low flares running out across the ground
  for (let k = 0; k < 7; k++){
    const a = k / 7 * Math.PI * 2 + r() * 0.5, len = 8 + r() * 6;
    for (let t = 0; t <= len; t++){
      const x = Math.cos(a) * (3 + t), z = Math.sin(a) * (3 + t), hgt = Math.max(0, Math.round(5 * (1 - t / len)));
      for (let y = 0; y <= hgt; y++) m.set(x, y, z, y === 0 ? BARK_D : ROOT);
    }
  }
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
  lod.rotation.y = d[1] * Math.PI * 2; lod.scale.setScalar(0.92 + d[2] * 0.16);
  g.add(lod);
  return g;
}
export { voxelFicus, buildFicusGeometry };
