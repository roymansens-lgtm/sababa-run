import * as THREE from 'three';
import { SKY, scene, camera } from '../core/scene.js';
import { updateLighting, tagDynamic, castShadows, render } from '../core/lighting.js';
import { sunDisc } from '../world/sky.js';
import { rnd } from '../core/helpers.js';
import { LANES, movers, world, DISTRICTS, districtAt, applyDistrict, foamMat } from '../world/chunks.js';
import { sceneAnims } from '../world/anims.js';
import { traffic, applyTraffic } from '../world/traffic.js';
import { updateGate, maybeSpawnGate } from '../world/gate.js';
import { G, GRAV } from './state.js';
import { updateSound, sfx } from '../sound.js';
import { $, showBanner, showToast } from '../ui/dom.js';
import { owned } from '../shop/catalog.js';
import { runner, blob, heldShield } from '../player/player.js';
import { runnerPose, applyPose } from '../player/runner.js';
import { PODIUM_TOP } from '../ui/shop-ui.js';
import { obstacles, SPAWN_Z, spawnRow, dropObstacle } from '../obstacles/spawn.js';
import { coins, gemObjs, pickups, power, grantPower, meterAdd, updatePowerHud } from '../pickups/pickups.js';
import { die } from './flow.js';

/* ================= loop ================= */
const lerp = (a, b, k) => a + (b - a) * k;
const skyCol = new THREE.Color(SKY), tmpCol = new THREE.Color();
// the original fade state (sky colour, fog far, sun colour); lighting.js blends the district looks on top
const baseSun = new THREE.Color(0xfff6e8); let baseFar = 125, runnerD = 0;
const districtOfZ = z => districtAt(world.dist - z);
let clock = 0;
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now; clock += dt;
  if(import.meta.env.DEV && window.__photo && window.__photo.pre(dt)) return;   // dev-only photo mode (?photo=1): frozen, it draws the frame itself
  if(G.state === 'pause'){ updateSound(districtAt(world.dist), G.state); render(); return; }

  const sp = G.state === 'shop' ? 0 : G.state === 'title' ? 7 : G.state === 'run' ? G.speed * (power.boostT > 0 ? 1.6 : 1) : Math.max(0, G.speed * (1 - G.deadT*3));
  const d = sp * dt;

  for(const m of movers){ m.obj.position.z += d; if(m.obj.position.z > m.limit){ m.obj.position.z -= m.span; applyDistrict(m); } }
  foamMat.opacity = 0.5 + Math.sin(clock*1.3)*0.25;
  for(const f of sceneAnims) f(clock);
  updateGate(d);
  if(G.state === 'run'){
    maybeSpawnGate();
  }
  for(const t of traffic){
    t.mesh.position.z += d + t.dir * t.v * dt;
    if(t.mesh.position.z > 26){ t.mesh.position.z -= 200; applyTraffic(t); }
    else if(t.mesh.position.z < -200){ t.mesh.position.z += 220; applyTraffic(t); }
  }

  if(G.state === 'run'){
    G.dist += d; world.dist = G.dist;
    G.speed = Math.min(38, 15 + G.dist * 0.011);
    $('score').textContent = Math.floor(G.dist);
    G.spawnAcc += d;
    if(G.spawnAcc >= G.nextGap){ G.spawnAcc = 0; G.nextGap = 18 + rnd()*9 + G.speed*0.14; spawnRow(SPAWN_Z); }
    G.px = lerp(G.px, LANES[G.lane], Math.min(1, dt*14));
    G.vy += GRAV * dt; G.py += G.vy * dt;
    if(G.py <= 0){ if(G.vy < -3) sfx('land'); G.py = 0; G.vy = 0; }
    if(G.slideT > 0 && G.py <= 0) G.slideT -= dt;
  }
  const sliding = G.slideT > 0 && G.py <= 0.05;

  for(let i=obstacles.length-1;i>=0;i--){
    const o = obstacles[i];
    o.mesh.position.z += d + (G.state === 'run' || G.state === 'title' ? (o.extra || 0) * dt : 0);
    if(o.anim){ o.t += dt; o.anim(o.t); }
    if(o.mesh.position.z - o.len/2 > 12){ dropObstacle(o); obstacles.splice(i,1); continue; }
    if(G.state === 'run'){
      const z = o.mesh.position.z;
      if(Math.abs(o.mesh.position.x - G.px) < 1.15 && z - o.len/2 < 0.35 && z + o.len/2 > -0.35){
        const hit = o.kind === 'block' || (o.kind === 'low' && G.py < o.h) || (o.kind === 'high' && !sliding);
        if(hit){
          if(power.boostT > 0 || power.graceT > 0){ dropObstacle(o); obstacles.splice(i,1); sfx('smash'); G.shake = 0.15; continue; }
          if(power.shield){ power.shield = false; power.graceT = 1.2; heldShield.shatter(); dropObstacle(o); obstacles.splice(i,1); sfx('shieldHit'); G.shake = 0.25; updatePowerHud(); continue; }
          die();
        }
      }
    }
  }
  for(let i=gemObjs.length-1;i>=0;i--){
    const gm = gemObjs[i]; gm.position.z += d; gm.rotation.y += dt*3; gm.userData.ring.rotation.x = clock*2;
    if(power.magnetT > 0 && G.state === 'run' && gm.position.z > -16 && gm.position.z < 2 && Math.abs(gm.position.x - G.px) < 5.5){
      const k = Math.min(1, dt*9); gm.position.x = lerp(gm.position.x, G.px, k); gm.position.y = lerp(gm.position.y, G.py + 1, k); gm.position.z = lerp(gm.position.z, 0, k);
    }
    if(gm.position.z > 10){ scene.remove(gm); gemObjs.splice(i,1); continue; }
    if(G.state === 'run' && Math.abs(gm.position.x - G.px) < 0.95 && Math.abs(gm.position.z) < 0.9 && Math.abs(gm.position.y - (G.py + 0.9)) < 1.4){
      scene.remove(gm); gemObjs.splice(i,1); G.gemsRun++; $('gemsHud').textContent = G.gems + G.gemsRun;
      showBanner('RARE FIND', 'DIAMOND!', ''); sfx('diamond');
    }
  }
  for(let i=coins.length-1;i>=0;i--){
    const c = coins[i]; c.position.z += d; c.rotation.y += dt*4;
    if(power.magnetT > 0 && G.state === 'run' && c.position.z > -16 && c.position.z < 2 && Math.abs(c.position.x - G.px) < 5.5){
      const k = Math.min(1, dt*9); c.position.x = lerp(c.position.x, G.px, k); c.position.y = lerp(c.position.y, G.py + 0.9, k); c.position.z = lerp(c.position.z, 0, k);
    }
    if(c.position.z > 10){ scene.remove(c); coins.splice(i,1); continue; }
    if(G.state === 'run' && Math.abs(c.position.x - G.px) < 0.9 && Math.abs(c.position.z) < 0.8 && Math.abs(c.position.y - (G.py+0.9)) < 1.3){
      scene.remove(c); coins.splice(i,1); G.coinCount += owned.has('double') ? 2 : 1;
      $('coins').textContent = G.coinCount; meterAdd(1); sfx('coin');
    }
  }

  for(let i=pickups.length-1;i>=0;i--){
    const q = pickups[i]; q.mesh.position.z += d; if(q.type === 'shield') q.icon.rotation.y = Math.sin(clock*1.6)*0.45; else q.icon.rotation.y += dt*2.5;   // the star sways gently, always facing you
    q.icon.position.y = 1.15 + Math.sin(clock*4)*0.08;
    if(q.mesh.position.z > 10){ scene.remove(q.mesh); pickups.splice(i,1); continue; }
    if(G.state === 'run' && Math.abs(q.mesh.position.x - G.px) < 1.0 && Math.abs(q.mesh.position.z) < 0.9 && G.py < 2.4){
      scene.remove(q.mesh); pickups.splice(i,1);
      grantPower(q.type);
    }
  }
  if(G.state === 'run'){
    power.magnetT = Math.max(0, power.magnetT - dt); power.boostT = Math.max(0, power.boostT - dt); power.graceT = Math.max(0, power.graceT - dt);
    updatePowerHud();
  }
  heldShield.update(dt, clock, power.shield && G.state !== 'shop');

  /* runner pose */
  let rs = 'run';
  if(G.state === 'title') rs = 'idle';
  else if(G.state === 'shop') rs = 'stand';
  else if(G.state === 'dead') rs = 'dead';
  else if(sliding) rs = 'slide';
  else if(G.py > 0.05) rs = 'air';
  G.runPhase += dt * (G.state === 'title' ? 6 : 6 + G.speed*0.12);
  if(G.state === 'dead') G.deadT += dt;
  const airK = Math.min(1, 0.55 + G.py*0.4);
  applyPose(runner, runnerPose(rs, G.runPhase, airK), Math.min(1, dt * (rs === 'run' || rs === 'idle' ? 22 : 12)));
  runner.outer.position.set(G.px, G.py + (G.state === 'shop' ? PODIUM_TOP : 0), 0);   // in the shop he stands on the podium
  runner.outer.rotation.z = lerp(runner.outer.rotation.z, (LANES[G.lane] - G.px) * 0.1, Math.min(1, dt*12));
  blob.position.x = G.px; const bs = Math.max(0.4, 1 - G.py*0.25); blob.scale.set(bs, bs, bs);

  /* camera */
  G.shake = Math.max(0, G.shake - dt);
  const sh = G.shake * 0.6;
  if(G.state !== 'shop') camera.position.x = lerp(camera.position.x, G.px*0.55, Math.min(1, dt*6)) + (Math.random()-.5)*sh;
  if(G.state !== 'shop') camera.position.y = lerp(camera.position.y, 3.4 + G.py*0.35, Math.min(1, dt*5)) + (Math.random()-.5)*sh;
  const fovT = (camera.aspect < 0.75 ? 70 : 62) + (power.boostT > 0 ? 10 : 0);
  if(Math.abs(camera.fov - fovT) > 0.05){ camera.fov = lerp(camera.fov, fovT, Math.min(1, dt*4)); camera.updateProjectionMatrix(); }
  if(G.state === 'shop'){
    camera.position.set(lerp(camera.position.x, 0, Math.min(1, dt*5)), lerp(camera.position.y, 1.2 + PODIUM_TOP, Math.min(1, dt*5)), lerp(camera.position.z, -4.3, Math.min(1, dt*5)));
    camera.lookAt(0, 1.0 + PODIUM_TOP, 0);
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight*0.22, innerWidth, innerHeight);
    runner.outer.rotation.y = Math.PI + Math.sin(clock*0.7)*0.7;
  } else {
    if(camera.view && camera.view.enabled) camera.clearViewOffset();
    camera.position.z = lerp(camera.position.z, 7, Math.min(1, dt*5));
    camera.lookAt(G.px*0.35, 1.2 + G.py*0.2, -9);
  }

  /* district light + banner */
  const curD = districtAt(world.dist);
  tmpCol.setHex(DISTRICTS[curD].sky); skyCol.lerp(tmpCol, Math.min(1, dt*0.5));
  baseFar = lerp(baseFar, DISTRICTS[curD].far, Math.min(1, dt*0.5));
  tmpCol.setHex(DISTRICTS[curD].sun); baseSun.lerp(tmpCol, Math.min(1, dt*0.5));
  updateLighting(dt, curD, {sky: skyCol, fogFar: baseFar, sunColor: baseSun}, sunDisc);
  tagDynamic(obstacles, districtOfZ); tagDynamic(coins, districtOfZ); tagDynamic(gemObjs, districtOfZ); tagDynamic(pickups, districtOfZ);
  if(curD !== runnerD){ runnerD = curD; castShadows(runner.outer, curD === 0 || curD === 2); }   // the low Jaffa sun gives the runner a long shadow too
  if(G.state === 'run' && curD !== G.lastD){ G.lastD = curD; showToast(curD); }
  updateSound(curD, G.state);

  if(window.__loading) return;   // the cover hides the view while loading: leave the CPU/GPU to the warm-up
  render();
}

/* starts the render loop (the original started it at the very end of the script) */
function startLoop(){
  G.last = performance.now();
  requestAnimationFrame(frame);
}

export { startLoop };
