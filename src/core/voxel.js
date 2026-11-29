/* Voxel model builder.

   A model is a sparse grid of coloured cubes. build() turns it into ONE merged BufferGeometry:
   - only faces that touch empty space are kept (hidden inner faces are dropped)
   - each face corner gets baked ambient occlusion from its neighbours, so creases and
     corners darken softly (this is the "voxel AO" look and costs nothing at runtime)
   - colours go into vertex colours, so a whole model is a single draw call with one material

   Units: `size` is the edge of one voxel in metres (0.1 = 10 voxels per metre).
   Origin: x/z centred on `origin` (default 0,0), y = 0 at the bottom of voxel row 0. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VOX_KEEP } from './voxelize.js';

const voxelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });

// [normal, the 4 corners (unit cube, counter-clockwise seen from outside), the two in-plane axes]
const FACES = [
  { n: [1, 0, 0],  c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0],  c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1],  c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
const AO_LEVELS = [0.5, 0.68, 0.84, 1.0];

const key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);

class VoxelModel {
  constructor(size = 0.1){ this.size = size; this.cells = new Map(); this.offset = [0, 0]; }
  /* copy every voxel of another model (same voxel size) into this one */
  absorb(other){ for (const v of other.cells.values()) this.set(v.x, v.y, v.z, v.color); return this; }
  /* coarser copy for distant LODs: each f×f×f block becomes one voxel if anything is in it
     (so thin leaves survive), coloured by the most common colour in the block */
  downsample(f){
    const blocks = new Map();
    for (const v of this.cells.values()){
      const X = Math.floor(v.x / f), Y = Math.floor(v.y / f), Z = Math.floor(v.z / f), k = key(X, Y, Z);
      let b = blocks.get(k); if (!b) blocks.set(k, b = { X, Y, Z, n: new Map() });
      b.n.set(v.color, (b.n.get(v.color) || 0) + 1);
    }
    const out = new VoxelModel(this.size * f);
    out.offset = this.offset.map(o => ((f - 1) / 2 + o) / f);      // keep block centres where the fine voxels were
    for (const b of blocks.values()){
      let best = 0, col = 0; for (const [c, n] of b.n) if (n > best){ best = n; col = c; }
      out.set(b.X, b.Y, b.Z, col);
    }
    return out;
  }
  set(x, y, z, color){ x = Math.round(x); y = Math.round(y); z = Math.round(z); this.cells.set(key(x, y, z), { x, y, z, color }); return this; }
  get(x, y, z){ return this.cells.get(key(Math.round(x), Math.round(y), Math.round(z))); }
  has(x, y, z){ return this.cells.has(key(x, y, z)); }
  remove(x, y, z){ this.cells.delete(key(Math.round(x), Math.round(y), Math.round(z))); return this; }
  /* inclusive box; color may be a function (x, y, z) => hex */
  box(x0, y0, z0, x1, y1, z1, color){
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
          this.set(x, y, z, typeof color === 'function' ? color(x, y, z) : color);
    return this;
  }
  /* straight line of voxels between two points (inclusive) */
  line(a, b, color, thick = 0){
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])) * 2) || 1;
    for (let i = 0; i <= n; i++){
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      if (thick) this.box(Math.round(x - thick), Math.round(y), Math.round(z - thick), Math.round(x + thick), Math.round(y), Math.round(z + thick), color);
      else this.set(x, y, z, color);
    }
    return this;
  }

  /* jitter: per-voxel brightness variation (0.04 = ±4%), deterministic.
     greedy: merge neighbouring faces that share a colour and have even AO (no crease nearby) into one rectangle;
     for big flat models (buildings), with jitterBlock > 1 so the jitter varies per plaster patch, not per voxel.
     Off by default: every other model builds exactly as before. */
  build({ jitter = 0.035, origin = [0, 0], greedy = false, jitterBlock = 1 } = {}){
    const pos = [], nor = [], col = [], idx = [];
    const c = new THREE.Color();
    const s = this.size, jb = jitterBlock;
    const planes = greedy ? new Map() : null;
    const emit = (F, corner, rgb, ao) => {
      const base = pos.length / 3, [nx, ny, nz] = F.n;
      for (let i = 0; i < 4; i++){
        const [px, py, pz] = corner(i), a = ao[i];
        pos.push((px - 0.5 + this.offset[0] - origin[0]) * s, py * s, (pz - 0.5 + this.offset[1] - origin[1]) * s);
        nor.push(nx, ny, nz); col.push(rgb[0] * a, rgb[1] * a, rgb[2] * a);
      }
      // flip the quad diagonal so AO interpolates without a visible seam
      if (ao[0] + ao[2] < ao[1] + ao[3]) idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (const v of this.cells.values()){
      c.setHex(v.color);
      if (jitter){
        const jx = Math.floor(v.x / jb), jy = Math.floor(v.y / jb), jz = Math.floor(v.z / jb);
        const h = Math.sin(jx * 12.9898 + jy * 78.233 + jz * 37.719) * 43758.5453;
        const f = 1 + (h - Math.floor(h) - 0.5) * 2 * jitter;
        c.r *= f; c.g *= f; c.b *= f;
      }
      const rgb = [c.r, c.g, c.b];
      for (let fi = 0; fi < 6; fi++){
        const F = FACES[fi], [nx, ny, nz] = F.n;
        if (this.has(v.x + nx, v.y + ny, v.z + nz)) continue;
        const ao = [];
        for (const k of F.c){
          // neighbours around this corner, one step out along the normal
          const dx = k[0] ? 1 : -1, dy = k[1] ? 1 : -1, dz = k[2] ? 1 : -1;
          const ox = v.x + nx, oy = v.y + ny, oz = v.z + nz;
          let s1, s2, cr;
          if (nx){ s1 = this.has(ox, v.y + dy, oz); s2 = this.has(ox, oy, v.z + dz); cr = this.has(ox, v.y + dy, v.z + dz); }
          else if (ny){ s1 = this.has(v.x + dx, oy, oz); s2 = this.has(ox, oy, v.z + dz); cr = this.has(v.x + dx, oy, v.z + dz); }
          else { s1 = this.has(v.x + dx, oy, oz); s2 = this.has(ox, v.y + dy, oz); cr = this.has(v.x + dx, v.y + dy, oz); }
          ao.push(AO_LEVELS[s1 && s2 ? 0 : 3 - (s1 + s2 + cr)]);
        }
        if (greedy){
          const ax = nx ? 0 : ny ? 1 : 2, u = ax === 0 ? 1 : 0, w = ax === 2 ? 1 : 2;
          // AO may only be stretched along an axis it does not change along (corners that differ only in that axis agree)
          let canU = true, canW = true;
          for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++){
            const ki = F.c[i], kj = F.c[j];
            if (ki[w] === kj[w] && ki[u] !== kj[u] && ao[i] !== ao[j]) canU = false;
            if (ki[u] === kj[u] && ki[w] !== kj[w] && ao[i] !== ao[j]) canW = false;
          }
          if (canU || canW){
            const P = [v.x, v.y, v.z], pk = fi * 4096 + P[ax] + 2048;
            let pl = planes.get(pk); if (!pl) planes.set(pk, pl = { F, ax, u, w, at: P[ax], cells: new Map() });
            pl.cells.set(P[u] * 4096 + P[w], { a: P[u], b: P[w], key: v.color + ':' + ao.join(',') + ':' + rgb[0].toFixed(5) + ':' + canU + canW, rgb, ao, canU, canW });
            continue;
          }
        }
        emit(F, i => { const k = F.c[i]; return [v.x + k[0], v.y + k[1], v.z + k[2]]; }, rgb, ao);
      }
    }
    if (greedy) for (const pl of planes.values()){
      const done = new Set(), { F, ax, u, w } = pl;
      const at = (a, b) => pl.cells.get(a * 4096 + b);
      const cells = [...pl.cells.values()].sort((p, q) => p.b - q.b || p.a - q.a);
      for (const c0 of cells){
        const k0 = c0.a * 4096 + c0.b; if (done.has(k0)) continue;
        const same = (a, b) => { const q = at(a, b); return q && !done.has(a * 4096 + b) && q.key === c0.key; };
        let du = 1; if (c0.canU) while (same(c0.a + du, c0.b)) du++;
        let dv = 1; if (c0.canW) grow: for (;;){ for (let i = 0; i < du; i++) if (!same(c0.a + i, c0.b + dv)) break grow; dv++; }
        for (let j = 0; j < dv; j++) for (let i = 0; i < du; i++) done.add((c0.a + i) * 4096 + c0.b + j);
        const aoq = c0.ao;
        emit(F, i => {
          const k = F.c[i], out = [0, 0, 0];
          out[ax] = pl.at + k[ax]; out[u] = c0.a + k[u] * du; out[w] = c0.b + k[w] * dv;
          return out;
        }, c0.rgb, aoq);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere(); g.computeBoundingBox();
    VOX_KEEP.add(g);                 // already voxels: the global box pass must leave it alone
    return g;
  }
}

/* one mesh for a built voxel geometry; userData.vox also tells the box pass to skip it */
function voxelMesh(geometry){
  const m = new THREE.Mesh(geometry, voxelMaterial);
  m.userData.vox = true;
  return m;
}

/* several built voxel geometries -> one (still a single draw call) */
function mergeVoxelGeometries(list){
  const g = mergeGeometries(list);
  g.computeBoundingSphere(); g.computeBoundingBox();
  VOX_KEEP.add(g);
  return g;
}

/* distance-based detail levels: [[geometry, fromDistanceInMetres], ...], nearest first.
   three.js picks the level per camera every frame (also for the shadow pass). */
function voxelLOD(levels){
  const lod = new THREE.LOD();
  lod.userData.vox = true;
  for (const [geo, dist] of levels) lod.addLevel(voxelMesh(geo), dist);
  return lod;
}
const triCount = g => g.index.count / 3;

/* small deterministic RNG for model details (separate from the world's seeded rnd()) */
function seeded(seed){ let s = (seed * 9301 + 49297) % 233280 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export { VoxelModel, voxelMesh, voxelMaterial, seeded, mergeVoxelGeometries, voxelLOD, triCount };
