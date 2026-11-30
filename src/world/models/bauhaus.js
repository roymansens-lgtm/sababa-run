/* Rothschild Bauhaus buildings: the model itself is in bauhaus-build.js; this file places the built
   geometry in the game.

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
  const lod = voxelLOD([[G.near, 0], [G.far, 24 * LOD_K], [G.vfar, 55 * LOD_K]]);   // they stand 14 m+ to the side: only the nearest few need full detail
  lod.traverse(o => { if (o.isMesh){ o.castShadow = quality !== 'low'; o.receiveShadow = true; } });   // phones: the trees' shadows matter, the buildings' fall off the lanes
  job.group.add(lod); job.group.userData.tris = G.near.index.count / 3;
  finishOne();
}
const buildHere = job => place(job, buildBauhaus(...job.args));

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
        place(job, { near: fromArrays(e.data.near), far: fromArrays(e.data.far), vfar: fromArrays(e.data.vfar) });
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
  for (const w of live){ if (!w.job && jobs.length){ w.job = jobs.shift(); w.postMessage(w.job.args); } }
}

function voxelBauhaus(w, d, h, side, look, flip = false){
  const group = new THREE.Group();
  jobs.push({ args: [w, d, h, side, look, flip], group }); pending++;
  if (!workers) startWorkers();
  queueMicrotask(feed);
  return group;
}
export { voxelBauhaus, bauhausReady };
