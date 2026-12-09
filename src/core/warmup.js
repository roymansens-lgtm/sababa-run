/* Load-time warm-up: everything a run needs is made ready before the title's PLAY button turns on, so the
   first seconds of a run never stall.

   1. Bauhaus buildings: built in Web Workers while the rest loads (bauhausReady, see models/bauhaus.js).
   2. Sample obstacles, pickups, coins and the gem are built once, so their cached voxel parts (people,
      bikes, scooters...) exist before the first spawn, and the first run's rows are replayed (same seeded
      draws, same order as the game loop) so every look the first run meets is built. The world's random
      sequence is saved and restored around this, so the run that follows draws exactly the same numbers.
   3. One warm-up render with every object in the scene forced visible (all districts, every LOD level, no
      frustum culling) and the samples in view, casting shadows: three.js compiles every shader program it
      will need (main and shadow passes) and uploads every geometry and texture to the GPU now, not at the
      first sight of each one mid-run. Afterwards everything is put back exactly as it was. */
import * as THREE from 'three';
import { renderer, scene, camera } from './scene.js';
import { render, castShadows } from './lighting.js';
import { rnd, rndState, setRndState } from './helpers.js';
import { bauhausReady } from '../world/models/bauhaus.js';
import * as F from '../obstacles/factories.js';
import * as J from '../obstacles/jaffa-obstacles.js';
import { makeCoin, makeGem, makePowerup, coins, gemObjs, pickups } from '../pickups/pickups.js';
import { obstacles, spawnRow, resetSpawn, trackSpawn } from '../obstacles/spawn.js';
import { world } from '../world/chunks.js';
import { G } from '../game/state.js';

const timeout = ms => new Promise(r => setTimeout(r, ms));

function buildSamples(){
  const seed = rndState(), list = [];
  J.prewarmJaffa();                                     // the Jaffa obstacles' cast of people and riders
  for (const [M, k] of [...Object.keys(F).map(k => [F, k]), ...Object.keys(J).map(k => [J, k])]){   // every obstacle factory, Jaffa's too
    if (!/^make/.test(k) || typeof M[k] !== 'function') continue;
    try { const o = M[k](); if (o && o.mesh){ list.push(o.mesh); trackSpawn(o.mesh); } }   // counted, so cached models count as shared
    catch (e){ /* a sample that can't be built alone is just skipped */ }
  }
  for (const t of ['shield', 'magnet', 'boost']) list.push(makePowerup(t).mesh);
  list.push(makeCoin(), makeGem());
  setRndState(seed);                                    // the samples used no draws as far as the world is concerned
  return list;
}

/* Replay the first rows of the coming run (same seeded draws, same order as the game loop), then throw them away
   and rewind the sequence: every person, bike and pickup the first run meets has its parts built already. */
function rehearseFirstRun(rows = 26){
  const seed = rndState(), state = G.state, dist = world.dist, list = [];
  const keep = [obstacles, coins, gemObjs, pickups].map(a => a.length);
  resetSpawn(); world.dist = 0;
  [-45, -68, -92].forEach(z => spawnRow(z));            // reset() spawns these while the state is still the title's
  G.state = 'run';
  // the loop's first spawn comes at 1 m (nextGap starts at 1), then every drawn gap
  let d = 1, moved = 1;
  for (let i = 0; i < rows; i++){
    const speed = Math.min(38, 15 + d * 0.011), gap = 18 + rnd() * 9 + speed * 0.14; world.dist = d;
    // a power-up blocks the next one until it has passed the runner (z > 10), as in the game loop
    for (let k = pickups.length - 1; k >= keep[3]; k--){ const q = pickups[k]; q.mesh.position.z += moved; if (q.mesh.position.z > 10) list.push(pickups.splice(k, 1)[0].mesh); }
    spawnRow(-120);
    d += gap; moved = gap;
  }
  for (const [a, n] of [[obstacles, keep[0]], [coins, keep[1]], [gemObjs, keep[2]], [pickups, keep[3]]])
    for (const o of a.splice(n)) list.push(o.isObject3D ? o : o.mesh);
  G.state = state; world.dist = dist; resetSpawn(); setRndState(seed);
  return list;
}

async function warmup(){
  // the buildings first (the workers have been at it since the world was placed); don't wait forever
  await Promise.race([bauhausReady, timeout(30000)]);

  const samples = buildSamples(), holder = new THREE.Group();
  samples.forEach((m, i) => { m.position.set(((i % 6) - 2.5) * 2.2, 0, -8 - Math.floor(i / 6) * 3); holder.add(m); });
  for (const m of rehearseFirstRun()) m.parent && m.parent.remove(m);   // built only for their parts; not rendered
  castShadows(holder);
  scene.add(holder);

  // force everything into this one render, remembering how it was
  const saved = [];
  scene.traverse(o => {
    if (o.isLOD){ saved.push([o, 'autoUpdate', o.autoUpdate]); o.autoUpdate = false; }
    if (!o.visible){ saved.push([o, 'visible', false]); o.visible = true; }
    if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled){ saved.push([o, 'frustumCulled', true]); o.frustumCulled = false; }
  });
  renderer.compile(scene, camera);
  render();
  for (const [o, k, v] of saved) o[k] = v;
  scene.remove(holder);
}

export { warmup };
