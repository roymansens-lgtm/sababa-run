import { scene } from '../core/scene.js';
import { rnd } from '../core/helpers.js';
import { LANES, world, districtAt } from '../world/chunks.js';
import { G } from '../game/state.js';
import { owned } from '../shop/catalog.js';
import { coins, gemObjs, pickups, makeCoin, makeGem, makePowerup } from '../pickups/pickups.js';
import * as F from './factories.js';
import * as J from './jaffa-obstacles.js';
const { makeScooter, makeScooterRider, makeLounger, makeMatkot, makeCafe, makeCyclist, makePetanque, makeWorksite,
  makeJogger, makeCrates, makeRugLine, makeCart, makeJoggerGroup, makeEbike, makeKioskObstacle, makeSmokers, makeMotoRider } = F;

const obstacles = [];
/* GPU memory: the people on the Tayelet and Rothschild are built fresh for every obstacle, so their geometry has to be
   freed when the obstacle is gone, or a long run slowly fills the GPU. Cached models are shared by many obstacles and
   must stay: every geometry counts the obstacles it has been part of, and only one used by a single obstacle is freed. */
const USES = new WeakMap();
function trackSpawn(obj){ const seen = new Set(); obj.traverse(o => { if (o.geometry && !seen.has(o.geometry)){ seen.add(o.geometry); USES.set(o.geometry, (USES.get(o.geometry) || 0) + 1); } }); }
function dropObstacle(o){
  scene.remove(o.mesh);
  const seen = new Set(); o.mesh.traverse(m => { const g = m.geometry; if (g && !seen.has(g)){ seen.add(g); if (USES.get(g) === 1) g.dispose(); } });
}
let prevOpen = [true, true, true];
const SPAWN_Z = -120;
function spawnRow(z){
  const cand = [0,1,2].filter(i => prevOpen[i]);
  const free = cand[(rnd()*cand.length)|0];
  const others = [0,1,2].filter(i => i !== free).sort(() => rnd() - 0.5);
  const nBlocked = rnd() < 0.45 ? 1 : 2;
  const open = [true, true, true];
  const sd = districtAt(world.dist - z);
  for(let k=0;k<nBlocked;k++){
    const lane = others[k], r = rnd(), q = rnd();
    let o;
    if(sd === 2){                                            // Jaffa
      if(lane === 2) o = r < 0.45 ? J.makeJaffaMotoRider() : r < 0.65 ? makeScooterRider() : r < 0.82 ? J.makeJaffaCart() : J.makeJaffaCrates();
      else o = r < 0.18 ? J.makeJaffaCrates() : r < 0.32 ? J.makeJaffaKilims() : r < 0.44 ? J.makeJaffaCart() : r < 0.64 ? J.makeJaffaMotoRider()
             : r < 0.84 ? (q < 0.5 ? J.makeJaffaSmokers() : J.makeSheshBesh()) : r < 0.94 ? (q < 0.5 ? makeJoggerGroup() : makeJogger()) : J.makeJaffaCafe();   // voxel Jaffa obstacles (same draws)
    } else if(sd === 1){                                     // Rothschild
      if(lane === 0) o = r < 0.2 ? makeScooter() : r < 0.6 ? makeCyclist() : r < 0.8 ? makeEbike() : makeScooterRider();   // bike lane
      else if(lane === 1) o = r < 0.5 ? makePetanque() : r < 0.75 ? makeKioskObstacle() : makeWorksite();              // gravel centre
      else o = r < 0.2 ? makeCafe() : r < 0.4 ? makeWorksite() : r < 0.8 ? (q < 0.5 ? makeJoggerGroup() : makeJogger()) : makeScooterRider();  // walkers' path
    } else {                                                 // Tayelet
      if(lane === 2) o = r < 0.15 ? makeScooter() : r < 0.5 ? makeCyclist() : r < 0.75 ? makeEbike() : makeScooterRider();  // bike lane
      else o = r < 0.14 ? makeScooter() : r < 0.24 ? makeLounger() : r < 0.42 ? makeMatkot()
             : r < 0.72 ? (q < 0.5 ? makeJoggerGroup() : makeJogger()) : r < 0.88 ? makeCyclist() : makeScooterRider();
    }
    o.lane = lane; o.t = rnd()*10;
    o.mesh.position.set(LANES[lane], 0, z - o.len/2);
    scene.add(o.mesh); obstacles.push(o); trackSpawn(o.mesh);
    if(o.kind === 'block') open[lane] = false;
  }
  if(rnd() < 0.11 && pickups.length === 0 && G.state === 'run'){
    // which power: one draw as always; with the Lucky Star upgrade half of them are shields
    const pr = rnd(), type = owned.has('starOften') ? (pr < 0.5 ? 'shield' : pr < 0.75 ? 'magnet' : 'boost') : ['shield', 'magnet', 'boost'][(pr*3)|0], q = makePowerup(type);
    q.mesh.position.set(LANES[free], 0, z + 8); scene.add(q.mesh); pickups.push(q);
  }
  if(rnd() < (owned.has('lucky') ? 0.1 : 0.05) && G.state === 'run'){   // rare diamond
    const gm = makeGem(); gm.position.set(LANES[free], 1.2, z - 5); scene.add(gm); gemObjs.push(gm);
  }
  if(rnd() < 0.72){
    const lane = rnd() < 0.75 ? free : (others[nBlocked] ?? free);
    const n = 5 + ((rnd()*4)|0);
    for(let i=0;i<n;i++){ const c = makeCoin(); c.position.set(LANES[lane], 1.05, z + 3 - i*1.9); scene.add(c); coins.push(c); }
  }
  prevOpen = open;
}
function resetSpawn(){ prevOpen = [true,true,true]; }

export { obstacles, SPAWN_Z, spawnRow, resetSpawn, trackSpawn, dropObstacle };
