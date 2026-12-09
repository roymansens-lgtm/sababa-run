/* Dev-only model viewer: original (left) vs new voxel model (right), Tayelet lighting. */
import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { updateLighting, castShadows, render } from '../core/lighting.js';
import { M } from '../core/helpers.js';
import { lifeguard, fanPalm } from '../world/tayelet.js';
import { rothKiosk, ficus, bauhaus } from '../world/rothschild.js';
import { voxelBauhaus } from '../world/models/bauhaus.js';
import { voxelFicus } from '../world/models/ficus.js';
import { voxelKiosk } from '../world/models/kiosk.js';
import { buildJaffaHouse } from '../world/models/jaffahouse-build.js';
import { voxelClockTower } from '../world/models/clocktower.js';
import { voxelStall } from '../world/models/stall.js';
import { voxelLOD } from '../core/voxel.js';
import { voxelPalm } from '../world/models/palm.js';
import { voxelLifeguard } from '../world/models/lifeguard.js';
import { buildVoxelRunner, runnerPose, applyPose, RUNNER_BASE } from '../player/runner.js';
import { buildVoxelRunner as buildOldRunner } from './runner_old.js';
import { styleOf, equip, SHOP } from '../shop/catalog.js';
import { makeJogger, makeCyclist, makeJoggerGroup, makeEbike, makeScooter, makeScooterRider, makeMatkot, makePetanque,
  makeDogWalker, makeSandwichBoard, makeRootCurtain, makeStroller } from '../obstacles/factories.js';
import { beachGroup } from '../world/beach.js';
import { sceneAnims } from '../world/anims.js';
import { joggerLook, cyclistLook, buildPerson } from '../world/models/npc.js';
import { shirtColors } from '../world/people.js';
import { makePowerup } from '../pickups/pickups.js';
import { carriedShield } from '../pickups/shield.js';
import { jaffaPerson } from '../world/models/jaffanpc.js';
import * as JO from '../obstacles/jaffa-obstacles.js';
import { runner as gameRunner, blob as gameBlob } from '../player/player.js';
gameRunner.outer.visible = false; gameBlob.visible = false;                       // importing the pickups brings in the game's own runner: keep it out of the shots

const q = new URLSearchParams(location.search), which = q.get('model') || 'palm', turn = q.get('turn') === '1';
const C = new THREE.Vector3(0, 0, -14);                       // inside the sun's shadow box
let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M(0xf2dcb0, 1));
ground.rotation.x = -Math.PI / 2; ground.position.copy(C); ground.receiveShadow = true; scene.add(ground);

const SETUPS = {
  palm:      { make: [() => fanPalm(9.5), () => voxelPalm(9.5, r)], gap: 4.2, cam: [0, 5.2, 15], look: [0, 5.6, 0] },
  crown:     { make: [() => fanPalm(9.5), () => voxelPalm(9.5, r)], gap: 3.2, cam: [0, 9.6, 7.5], look: [0, 9.2, 0] },
  lifeguard: { make: [() => lifeguard(), () => voxelLifeguard()], gap: 4.4, cam: [1.2, 3.6, 10.5], look: [1.2, 2.6, 0] },
  ficus:     { make: [() => ficus(), () => voxelFicus(r)], gap: 5.2, cam: [0.6, 4.2, 15.5], look: [0.6, 3.6, 0], runner: [8.6, 1.5, -0.4], d: 1 },
  ficusbase: { make: [() => ficusOnStreet()], gap: 0, cam: [1.25, 1.9, 1.9], look: [0, 0.05, -0.1], d: 1 },
  ficusbase2:{ make: [() => ficusOnStreet()], gap: 0, cam: [3.4, 2.6, 6.5], look: [0, 0.6, -1.0], runner: [1.4, 1.2, -0.5], d: 1 },   // the tree pit between road and bike lane
  ficusup:   { make: [() => voxelFicus(r)], gap: 0, cam: [1.5, 1.7, 7.5], look: [0, 6.5, -2], runner: [1.8, 2.5, 0.3], d: 1 },   // looking up from under the canopy
  bauhaus:   { make: [() => bauhaus(10, 11, 13, 1), () => voxelBauhaus(10, 11, 13, 1, Number(q.get('look') ?? 1))],
               gap: 7.5, cam: [-6, 5.5, 22], look: [1.0, 5.5, 0], runner: [-0.6, 7.2, 0.3], d: 1 },
  bauhausst: { make: [() => voxelBauhaus(10, 11, 13, 1, Number(q.get('look') ?? 1))], gap: 0, cam: [-15, 3.2, 13], look: [0, 6.2, -1.5], runner: [-6.5, 5.5, -0.6], d: 1 },   // from the street, as you run past
  jhouse:    { make: [() => jaffaHouse(10, 9.6, 11.5, 1, Number(q.get('look') ?? 0))], gap: 0, cam: [-13, 3.0, 12], look: [0, 5.2, -1.5], runner: [-5.5, 4.5, -0.6], d: 2 },   // from the street, as you run past
  jhouse2:   { make: [() => jaffaHouse(8, 8.4, 9, 1, 1, true), () => jaffaHouse(9, 10, 12, 1, 2)], gap: 5.2, cam: [-16, 4.0, 15], look: [0, 5.5, -1], d: 2 },
  jtower:    { make: [() => voxelClockTower()], gap: 0, cam: [-9, 4.5, 24], look: [0, 11.5, 0], runner: [-3.2, 4.2, 0.3], d: 2 },
  jtowerup:  { make: [() => voxelClockTower()], gap: 0, cam: [-3, 15, 9], look: [0, 19, 0], d: 2 },
  kiosk:     { make: [() => rothKiosk(), () => voxelKiosk()], gap: 2.6, cam: [0.4, 2.6, 7.4], look: [0.4, 1.4, -0.6], runner: [4.6, 0.9, -0.5], d: 1 },
};
/* a Jaffa house as the game will place it (three detail levels) */
function jaffaHouse(w, d, h, side, look, flip = false){
  const G = buildJaffaHouse(w, d, h, side, look, flip), g = new THREE.Group();
  g.add(voxelLOD([[G.near, 0], [G.far, 30], [G.vfar, 70]])); g.userData.tris = G.near.index.count / 3;
  console.info('[jaffa house] triangles near/far/vfar:', G.near.index.count / 3, G.far.index.count / 3, G.vfar.index.count / 3);
  return g;
}
/* a ficus in its tree pit with the real strips around it (left side of Rothschild, seen from the lanes):
   road | white line | 0.7 m tree strip | white line | bike lane */
function ficusOnStreet(){
  const g = new THREE.Group(), flat = (w, x, c) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 12), M(c, 0.95)); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.003, 0); p.receiveShadow = true; g.add(p); };
  flat(3, -1.85, 0x3b3b40); flat(0.7, 0, 0xcfc6b6); flat(2.2, 1.45, 0x5cb85c); flat(0.05, -0.35, 0xe8e2d8); flat(0.05, 0.35, 0xe8e2d8); flat(2.2, 3.65, 0xd8c7a6);
  g.add(voxelFicus(r));
  return g;
}
/* NPCs: ?model=npc&view=joggers|faces|cyclists|run (the real game obstacles, next to the runner) */
if (which === 'npc'){
  const view = q.get('view') || 'joggers', t = Number(q.get('t') || 0.4);
  const runner = buildVoxelRunner(); runner.applyStyle(styleOf(equip));
  const place = (o, x, z, ry) => { o.position.set(C.x + x, C.y, C.z + z); o.rotation.y = ry; scene.add(o); castShadows(o); };
  const items = [];
  if (view === 'heads'){                       // face rules check: runner + 9 NPC looks, standing
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -2.4, 0, 0);
    for (let i = 0; i < 9; i++){
      const u = (k) => ((i * 0.6180339 + k * 0.4142) % 1);
      const look = i % 3 === 2 ? cyclistLook(u(1), u(2), shirtColors) : joggerLook(u(1), u(2), u(3), shirtColors);
      const p = buildPerson(look); place(p.outer, -2.0 + i * 0.75, -0.4 * (i % 2), 0);
    }
  } else if (view === 'ebike' || view === 'scooters'){   // delivery e-bike, dumped scooter, scooter under the branch
    applyPose(runner, { ...RUNNER_BASE }, 1);
    if (view === 'ebike'){
      place(runner.outer, -1.9, 0.6, 0.3);
      for (let i = 0; i < 2; i++){ const e = makeEbike(); place(e.mesh, -0.3 + i * 1.9, -0.4 * i, 0.9 - i * 0.5); }
    } else {
      place(runner.outer, -2.2, 0.4, 0.2);
      const d = makeScooter(); place(d.mesh, -0.8, 0.6, 0.3);
      for (let i = 0; i < 2; i++){ const u = makeScooterRider(); place(u.mesh, 0.7 + i * 1.3, -0.3 - 0.3 * i, 0.6); }
    }
  } else if (view === 'matkot'){              // matkot rally obstacle (two of them) next to the runner
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -2.6, 0.8, 0.3);
    for (let i = 0; i < 2; i++){ const m = makeMatkot(); m.anim(t * 2 + i * 0.5); place(m.mesh, -0.2 + i * 2.6, -0.8 * i, 0.35); }
  } else if (view === 'petanque'){
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -2.4, 0.6, 0.3);
    for (let i = 0; i < 3; i++){ const m = makePetanque(); place(m.mesh, -0.9 + i * 1.6, -0.5 * (i % 2), 0); }
  } else if (view === 'beach'){                // sunbathers, chatting, strolling (scenery), at game scale
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -3.0, 0.8, 0.3);
    const B = [[0, -1.4, 0, 0.3], [1, 1.1, 0.3, 0.2], [3, 2.9, 0.6, -0.4], [1, 4.0, -1.5, -0.5], [3, -2.0, -1.2, 0.4], [0, 4.6, 1.2, 0.0]];
    for (const [k, x, z, ry] of B){ const g = beachGroup(k); place(g, x, z, ry); }
    for (const f of sceneAnims) f(t);
  } else if (view === 'rally'){                // matkot on the sand (scenery)
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -1.6, 0.8, 0.4);
    const g = beachGroup(2); place(g, 0.4, -0.5, Math.PI / 2 - 0.25);
    for (const f of sceneAnims) f(t);
  } else if (view === 'clubs'){                // running clubs: every member in a different shirt colour
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -3.2, 1.5, 0);
    for (let i = 0; i < 4; i++){ const c = makeJoggerGroup(); c.anim(t * 7 + i); place(c.mesh, -2.4 + i * 1.7, -0.5 * (i % 2), 0); }
  } else if (['dogwalker', 'board', 'roots', 'stroller'].includes(view)){   // Rothschild obstacles in a 2.2 m lane, the runner beside it
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 14), M(0xd8c7a6, 0.95)); lane.rotation.x = -Math.PI / 2; lane.position.set(C.x, 0.004, C.z); lane.receiveShadow = true; scene.add(lane);
    for (const x of [-1.1, 1.1]){ const e = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 14), M(0xbfb09a, 0.95)); e.rotation.x = -Math.PI / 2; e.position.set(C.x + x, 0.006, C.z); scene.add(e); }
    const v = Number(q.get('v') || 0);
    const make = { dogwalker: () => makeDogWalker([0.31, 0.12, 0.47, 0.83][v]), board: () => makeSandwichBoard(0.7), roots: () => makeRootCurtain(), stroller: () => { for (let i = 0; i < v; i++) makeStroller(); return makeStroller(); } }[view];
    const o = make(); if (o.anim) o.anim(t * 4); place(o.mesh, 0, 0, Number(q.get('ry') || 0)); items.push(o);
    const pose = view === 'roots' ? runnerPose(q.get('pose') || 'run', 1.1, 0) : { ...RUNNER_BASE };
    applyPose(runner, pose, 1); place(runner.outer, { dogwalker: 2.0, board: 1.45, roots: 2.25, stroller: 1.55 }[view], 0.5, -0.35);
  } else if (view === 'cyclists'){
    applyPose(runner, { ...RUNNER_BASE }, 1); place(runner.outer, -2.3, 0.6, 0.5);
    for (let i = 0; i < 3; i++){ const c = makeCyclist(); c.anim(t + i * 0.25); place(c.mesh, -0.9 + i * 1.5, -i * 0.3, 0.75); items.push(c); }
  } else {
    applyPose(runner, view === 'faces' ? { ...RUNNER_BASE } : runnerPose('run', 1.1, 0), 1); place(runner.outer, -2.6, 0.3, 0.2);
    for (let i = 0; i < 6; i++){ const j = makeJogger(); j.anim(t * 7 + i * 1.3); if (view === 'faces') applyPose(j.mesh.userData.person, { ...RUNNER_BASE }, 1); place(j.mesh, -1.5 + i * 0.95, -0.2 * (i % 2), 0.15); items.push(j); }
  }
  const CAM = { matkot: [[0.6, 2.0, 5.6], [0.6, 1.1, 0]], petanque: [[0.2, 1.9, 5.0], [0.2, 0.9, 0]], beach: [[0.8, 3.2, 7.8], [0.8, 0.6, 0]], rally: [[0, 2.2, 6.4], [0, 1.1, 0]], heads: [[0.6, 1.8, 3.6], [0.6, 1.5, 0]], ebike: [[0.2, 1.9, 5.4], [0.2, 0.95, 0]], scooters: [[0, 1.9, 5.6], [0, 0.8, 0]], clubs: [[0, 2.2, 7.5], [0, 1.0, 0]], joggers: [[0, 1.6, 6.2], [0, 1.0, 0]], faces: [[-0.6, 1.85, 3.0], [-0.6, 1.6, 0]], cyclists: [[0.3, 1.9, 6.0], [0.3, 1.0, 0]],
                dogwalker: [[0.9, 1.7, 4.6], [0.6, 0.6, 0]], board: [[0.75, 1.35, 3.4], [0.7, 0.75, 0]], roots: [[0.9, 2.0, 5.6], [0.9, 1.6, 0]], stroller: [[1.4, 1.75, 4.6], [0.7, 0.8, 0]],
                run: [[0, 1.6, 6.2], [0, 1.0, 0]] }[view];
  SETUPS.npc = { make: [], gap: 0, cam: CAM[0], look: CAM[1], d: Number(q.get('d') ?? 0) };
}
/* pickup: ?model=pickup, the shield power-up (Star of David) as it floats in the game, next to the runner */
if (which === 'pickup'){
  const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, { ...RUNNER_BASE }, 1);
  rr.outer.position.set(C.x - 1.1, C.y, C.z); rr.outer.rotation.y = 0.3; scene.add(rr.outer); castShadows(rr.outer);
  const p = makePowerup('shield'); p.mesh.position.set(C.x + 0.6, C.y, C.z); p.icon.position.y = 1.15;
  p.icon.rotation.y = Number(q.get('ry') || 0); scene.add(p.mesh); castShadows(p.mesh);
  SETUPS.pickup = { make: [], gap: 0, cam: [0, 1.6, 4.2], look: [0, 1.1, 0] };
}
/* Jaffa market stalls: ?model=jstall (the 3 variants in a row, the runner beside them) */
if (which === 'jstall'){
  const one = q.get('v');
  const vs = one !== null ? [Number(one)] : [0, 1, 2];
  vs.forEach((v, i) => { const st = voxelStall(v); st.position.set(C.x + (i - (vs.length - 1) / 2) * 3.2, C.y, C.z); scene.add(st); castShadows(st); st.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); });
  const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, { ...RUNNER_BASE }, 1);
  rr.outer.position.set(C.x + (vs.length === 1 ? 1.9 : 4.9), C.y, C.z + 1.0); rr.outer.rotation.y = -0.4; scene.add(rr.outer); castShadows(rr.outer);
  SETUPS.jstall = vs.length === 1 ? { make: [], gap: 0, cam: [0.8, 2.0, 5.0], look: [0.3, 1.2, 0], d: 2 } : { make: [], gap: 0, cam: [0.8, 2.6, 9.0], look: [0.8, 1.2, 0], d: 2 };
}
/* shield: ?model=shield, the Star of David shield pickup, and the runner carrying it (from behind, as the game camera
   sees him, and from the front); &t= poses the run cycle */
if (which === 'shield'){
  const t = Number(q.get('t') ?? 1.1);
  const p = makePowerup('shield'); p.mesh.position.set(C.x - 2.3, C.y, C.z); p.icon.position.y = 1.15; scene.add(p.mesh); castShadows(p.mesh);
  for (const [x, ry] of [[-0.2, Math.PI], [1.7, 0.5]]){
    const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, runnerPose('run', t, 0), 1);
    rr.outer.position.set(C.x + x, C.y, C.z); rr.outer.rotation.y = ry; scene.add(rr.outer);
    const sh = carriedShield(rr, scene); sh.update(0.016, 0, true); castShadows(rr.outer);
  }
  SETUPS.shield = { make: [], gap: 0, cam: [0, 1.75, 4.6], look: [0, 1.05, 0] };
}
/* Jaffa people: ?model=jnpc (shoppers, ka'ak vendor, fishermen, tourists, the runner for scale); &close=1 nearer */
if (which === 'jnpc'){
  const row = [['shopper', 1, 0, 0.3], ['shopper', 2, 1, -0.3], ['vendor', 3, 0, 0.1], ['fisher', 4, 0, 1.2], ['fisher', 5, 0, 1.0], ['tourist', 6, 0, 0.35], ['tourist', 7, 1, -0.2]];
  row.forEach(([k, sd, v, ry], i) => { const o = jaffaPerson(k, sd, v); o.position.set(C.x - 4.6 + i * 1.45, C.y, C.z - (k === 'fisher' ? 0.8 : 0)); o.rotation.y = ry; scene.add(o); castShadows(o); });
  const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, { ...RUNNER_BASE }, 1);
  rr.outer.position.set(C.x + 5.7, C.y, C.z + 0.3); rr.outer.rotation.y = -0.3; scene.add(rr.outer); castShadows(rr.outer);
  SETUPS.jnpc = q.get('close') ? { make: [], gap: 0, cam: [Number(q.get('x') || 0), 1.6, 3.4], look: [Number(q.get('x') || 0), 1.05, 0], d: 2 } : { make: [], gap: 0, cam: [0.5, 2.2, 8.2], look: [0.5, 1.0, 0], d: 2 };
}
/* Jaffa obstacles: ?model=jobs (all of them in a row, each in its own 2.2 m lane, the runner at the end);
   &one=<name> for one close up: crates | cafe | kilims | cart | smokers | sheshbesh | moto */
if (which === 'jobs'){
  const ALL = { crates: JO.makeJaffaCrates, cafe: JO.makeJaffaCafe, kilims: JO.makeJaffaKilims, cart: JO.makeJaffaCart, smokers: JO.makeJaffaSmokers, sheshbesh: JO.makeSheshBesh, moto: JO.makeJaffaMotorbike };
  const one = q.get('one'), names = one ? [one] : Object.keys(ALL);
  names.forEach((k, i) => {
    const x = C.x + (i - (names.length - 1) / 2) * 2.6;
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6), M(0xd9bf92, 0.95)); lane.rotation.x = -Math.PI / 2; lane.position.set(x, 0.004, C.z); lane.receiveShadow = true; scene.add(lane);
    const o = ALL[k](); if (o.anim) o.anim(1.3); o.mesh.position.set(x, C.y, C.z); o.mesh.rotation.y = Number(q.get('ry') || 0); scene.add(o.mesh); castShadows(o.mesh); o.mesh.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  });
  const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, { ...RUNNER_BASE }, 1);
  const end = (names.length - 1) / 2 * 2.6 + 1.9;
  rr.outer.position.set(C.x + end, C.y, C.z + 0.6); rr.outer.rotation.y = -0.35; scene.add(rr.outer); castShadows(rr.outer);
  SETUPS.jobs = one ? { make: [], gap: 0, cam: [1.0, 1.7, 3.7], look: [0.75, 0.85, 0], d: 2 } : { make: [], gap: 0, cam: [1.2, 3.2, 13], look: [1.2, 0.9, 0], d: 2 };
}
/* outfits: ?model=outfits, five shop looks on the new runner */
if (which === 'outfits'){
  const by = (cat, id) => SHOP[cat].find(i => i.id === id);
  const LOOKS = [['tee_white', 'jeans', 'curls', 'sandals'], ['tank_black', 'shorts_teal', 'buzz', 'white'],
                 ['crop_pink', 'leggings_black', 'blonde', 'neon'], ['tee_blue', 'shorts_red', 'long', 'black'], ['tee_yellow', 'leggings_pink', 'pink_curls', 'gold']];
  LOOKS.forEach((L, i) => {
    const rr = buildVoxelRunner(); rr.applyStyle({ top: by('top', L[0]), bottom: by('bottom', L[1]), hair: by('hair', L[2]), shoes: by('shoes', L[3]) });
    applyPose(rr, { ...RUNNER_BASE }, 1); rr.outer.position.set(C.x - 2.4 + i * 1.2, C.y, C.z); rr.outer.rotation.y = 0.25;
    scene.add(rr.outer); castShadows(rr.outer);
  });
  SETUPS.outfits = { make: [], gap: 0, cam: [0, 1.5, 5.2], look: [0, 1.0, 0] };
}
/* runner: ?model=runner&view=front|side|run|wide (old runner left, new runner middle, palm right for scale) */
if (which === 'runner'){
  const view = q.get('view') || 'front', st = styleOf(equip);
  const runners = [buildOldRunner(), buildVoxelRunner()];
  const pose = view === 'run' ? runnerPose('run', 1.1, 0) : { ...RUNNER_BASE };
  runners.forEach((r, i) => {
    r.applyStyle(st); applyPose(r, pose, 1);
    r.outer.position.set(C.x + (i ? 0.45 : -0.95), C.y, C.z);
    r.outer.rotation.y = { side: Math.PI / 2, run: 0.55, back: Math.PI, face: 0.35 }[view] || 0;
    scene.add(r.outer); castShadows(r.outer); r.outer.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  });
  const palm = voxelPalm(9.5, r); palm.position.set(C.x + 1.9, C.y, C.z - 0.6); scene.add(palm); castShadows(palm);
  const CAM = { front: [[-0.25, 1.45, 3.6], [-0.25, 1.05, 0]], side: [[-0.25, 1.45, 3.6], [-0.25, 1.05, 0]], back: [[-0.25, 1.7, 3.6], [-0.25, 1.05, 0]],
                face: [[0.45, 1.75, 1.6], [0.45, 1.65, 0]],
                run: [[-0.25, 1.4, 3.6], [-0.25, 1.05, 0]], wide: [[0.4, 3.2, 11], [0.4, 3.6, 0]] }[view];
  camera.position.set(C.x + CAM[0][0], C.y + CAM[0][1], C.z + CAM[0][2]);
  camera.lookAt(C.x + CAM[1][0], C.y + CAM[1][1], C.z + CAM[1][2]);
  SETUPS.runner = { make: [], gap: 0, cam: CAM[0], look: CAM[1] };
}
const S = SETUPS[which];
const models = S.make.map((f, i) => { const o = f(); o.position.set(C.x + (i ? S.gap : -S.gap), C.y, C.z); scene.add(o); castShadows(o); o.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); return o; });
if (S.runner){                                   // the runner beside the new model, for scale
  const rr = buildVoxelRunner(); rr.applyStyle(styleOf(equip)); applyPose(rr, { ...RUNNER_BASE }, 1);
  rr.outer.position.set(C.x + S.runner[0], C.y, C.z + S.runner[1]); rr.outer.rotation.y = S.runner[2]; scene.add(rr.outer); castShadows(rr.outer);
}
const LOOK_D = Number(q.get('d') ?? S.d ?? 0);    // which district's lighting look (0 Tayelet, 1 Rothschild)
if (q.get('ry')) models.forEach(m => { m.rotation.y = Number(q.get('ry')); });   // fixed turn, e.g. a 3/4 back view

camera.position.set(C.x + S.cam[0], C.y + S.cam[1], C.z + S.cam[2]);
camera.lookAt(C.x + S.look[0], C.y + S.look[1], C.z + S.look[2]);
const base = { sky: new THREE.Color(0xbfe6f2), fogFar: 125, sunColor: new THREE.Color(0xfff1dd) };
let last = performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (turn) models.forEach(m => { m.rotation.y += dt * 0.5; });
  updateLighting(dt, LOOK_D, base, null);
  render();
  window.__frames = (window.__frames || 0) + 1;
}
requestAnimationFrame(frame);
