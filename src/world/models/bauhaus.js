/* Unique buildings built in Web Workers: the Rothschild Bauhaus buildings (model in bauhaus-build.js) and the
   old Jaffa sandstone houses (jaffahouse-build.js). This file runs the worker pool and places the built geometry.

   Buildings are unique (each keeps its own size) and take about 0.1 s each to build on a desktop
   (0.3-0.4 s on a phone), about 30 of them. Built on the main thread, that froze the first seconds of a run
   when Play was pressed soon after loading. They are now built in Web Workers, in parallel with the rest
   of loading, and bauhausReady resolves once every building is in place (the title waits for it).
   voxelBauhaus returns the (empty) group at once; the geometry lands when its worker is done.
   Without workers (or if one fails) the same code runs on the main thread instead. */
import * as THREE from 'three';
import { voxelLOD } from '../../core/voxel.js';
import { VOX_KEEP } from '../../core/voxelize.js';
import { quality } from '../../core/lighting.js';
import { buildBauhaus } from './bauhaus-build.js';
import { buildJaffaHouse } from './jaffahouse-build.js';
import { buildClockTower } from './clocktower.js';
const BUILDERS = { bauhaus: buildBauhaus, jaffa: buildJaffaHouse, tower: buildClockTower };
const LOD_AT = { bauhaus: [24, 55], jaffa: [24, 55], tower: [40, 90] };   // metres to the far and very-far levels
const LOD_K = quality === 'low' ? 0.7 : 1;                                  // phones switch to the lighter versions sooner

const jobs = [];                       // { args, group, done }
let pending = 0, resolveReady;
const bauhausReady = new Promise(r => { resolveReady = r; });
const finishOne = () => { if (--pending === 0) resolveReady(); };

/* attribute arrays from the worker -> the geometry the main-thread build would have made */
function fromArrays(a){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(a.color, 3));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  VOX_KEEP.add(g);
  return g;
}
function place(job, G){
  const [f, vf] = LOD_AT[job.kind];
  for (const group of [job.group, ...(job.more || [])]){                     // one build can serve several identical copies (the two clock towers)
    const lod = voxelLOD([[G.near, 0], [G.far, f * LOD_K], [G.vfar, vf * LOD_K]]);   // they stand 14 m+ to the side: only the nearest few need full detail
    lod.traverse(o => { if (o.isMesh){ o.castShadow = quality !== 'low'; o.receiveShadow = true; } });   // phones: the trees' shadows matter, the buildings' fall off the lanes
    group.add(lod); group.userData.tris = G.near.index.count / 3;
    finishOne();
  }
}
const buildHere = job => place(job, BUILDERS[job.kind](...job.args));

/* worker pool: one job per worker at a time */
let workers = null;
function startWorkers(){
  const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
  try {
    workers = [];
    for (let i = 0; i < n; i++){
      const w = new Worker(new URL('./bauhaus.worker.js', import.meta.url), { type: 'module' });
      w.job = null;
      w.onmessage = e => {
        const job = w.job; w.job = null;
        const far = fromArrays(e.data.far); place(job, { near: e.data.near ? fromArrays(e.data.near) : far, far, vfar: fromArrays(e.data.vfar) });
        feed(w);
      };
      w.onerror = () => { const job = w.job; w.job = null; w.dead = true; if (job) buildHere(job); feed(); };   // fall back to the main thread
      workers.push(w);
    }
  } catch (e){ workers = null; }
}
function feed(){
  const live = workers ? workers.filter(w => !w.dead) : [];
  if (!live.length){ while (jobs.length) buildHere(jobs.shift()); return; }
  for (const w of live){ if (!w.job && jobs.length){ w.job = jobs.shift(); w.postMessage({ kind: w.job.kind, args: w.job.args }); } }
}

function queueBuild(kind, args){
  const group = new THREE.Group();
  jobs.push({ kind, args, group }); pending++;
  if (!workers) startWorkers();
  queueMicrotask(feed);
  return group;
}
const voxelBauhaus = (w, d, h, side, look, flip = false) => queueBuild('bauhaus', [w, d, h, side, look, flip]);
/* an old Jaffa house; near = false for the far-off ones on the hill (their nearest level is the far model) */
const voxelJaffaHouse = (w, d, h, side, look, flip = false, near = true) => queueBuild('jaffa', [w, d, h, side, look, flip, !near]);
/* the Jaffa clock tower (clocktower.js): built once in a worker, every copy shares it */
let towerJob = null;
function voxelTower(){
  if (!towerJob){ const g = queueBuild('tower', []); towerJob = jobs[jobs.length - 1]; towerJob.more = []; return g; }
  const g = new THREE.Group(); towerJob.more.push(g); pending++; return g;
}
const buildsReady = bauhausReady;
export { voxelBauhaus, voxelJaffaHouse, voxelTower, bauhausReady, buildsReady };
