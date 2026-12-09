import { scene } from '../core/scene.js';
import { movers, world, applyDistrict } from '../world/chunks.js';
import { traffic, applyTraffic } from '../world/traffic.js';
import { clearGate } from '../world/gate.js';
import { G } from './state.js';
import { audio } from '../audio.js';
import { sfx } from '../sound.js';
import { $ } from '../ui/dom.js';
import { owned } from '../shop/catalog.js';
import { obstacles, spawnRow, resetSpawn, dropObstacle } from '../obstacles/spawn.js';
import { coins, power, clearPower, updatePowerHud } from '../pickups/pickups.js';
import { applyUpgrades } from '../shop/catalog.js';

const pad3 = n => String(n).padStart(3, '0');
function updateChips(){}   // cover shows no stats
updateChips();
function resetWorld(){
  world.dist = 0; G.lastD = 0; clearGate();
  movers.forEach(applyDistrict); traffic.forEach(applyTraffic);
}
function reset(){
  resetWorld();
  obstacles.forEach(dropObstacle); coins.forEach(c => scene.remove(c));
  obstacles.length = 0; coins.length = 0; resetSpawn(); clearPower(); applyUpgrades();
  G.lane = 1; G.px = 0; G.py = 0; G.vy = 0; G.slideT = 0; G.speed = 15; G.dist = 0; G.coinCount = 0; G.deadT = 0; G.shake = 0;
  [-45, -68, -92].forEach(z => spawnRow(z));
  G.spawnAcc = 0; G.nextGap = 1;
  $('coins').textContent = 0; $('score').textContent = 0;
}
let overTimer = 0, overSfx = 0;   // the game-over screen and jingle come a moment after the crash: cancelled if a new run starts first
function start(){
  clearTimeout(overTimer); clearTimeout(overSfx);
  if(!audio.actx){ try { audio.actx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){} }
  if(audio.actx && audio.actx.state === 'suspended') audio.actx.resume();
  reset(); G.state = 'run';
  ['title','over','paused'].forEach(id => $(id).classList.add('hide'));
  $('hud').classList.add('on');
}
/* the big score on the game-over screen: as large as the design allows, but never wider than the screen minus a
   24 px margin each side (Press Start 2P is monospaced: every digit is 1 em wide, plus the outline) */
function fitScore(){
  const el = $('oScore'), n = Math.max(3, el.textContent.length);
  el.style.setProperty('font-size', Math.floor(Math.min(124, (innerWidth - 48) / (n + 0.15), innerHeight * 0.17)) + 'px', 'important');   // and short when the phone is sideways
  // the three result tiles: shrink a long number to fit its tile
  for (const b of document.querySelectorAll('.go .tile b')){
    b.style.removeProperty('font-size');
    const base = parseFloat(getComputedStyle(b).fontSize), w = b.parentElement.clientWidth - 12, need = b.textContent.length + 0.2;
    if (base * need > w) b.style.setProperty('font-size', Math.floor(w / need) + 'px', 'important');
  }
}
addEventListener('resize', () => { if(!$('over').classList.contains('hide')) fitScore(); });
function die(){
  G.state = 'dead'; G.deadT = 0; G.shake = 0.5; sfx('hit'); overSfx = setTimeout(() => sfx('gameover'), 450);
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = .7;
  requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; });
  const s = Math.floor(G.dist), isBest = s > G.best;
  if(isBest){ G.best = s; try { localStorage.setItem('duskline-tlv-best', G.best); } catch(e){} }
  G.bank += G.coinCount; G.runs++; G.gems += G.gemsRun;
  try { localStorage.setItem('yalla-gems', G.gems); } catch(e){}
  try { localStorage.setItem('yalla-bank', G.bank); localStorage.setItem('yalla-runs', G.runs); } catch(e){}
  $('oRank').textContent = s < 300 ? 'ROOKIE' : s < 700 ? 'JOGGER' : s < 1200 ? 'RUNNER' : s < 2000 ? 'TAYELET PRO' : 'LEGEND';
  $('oNo').textContent = pad3(G.runs); $('oGems').textContent = G.gemsRun;
  overTimer = setTimeout(() => {
    $('oScore').textContent = s; $('oCoins').textContent = G.coinCount; $('oBest').textContent = G.best;
    $('newBest').textContent = isBest && s > 0 ? 'NEW BEST!' : '';
    $('over').classList.remove('hide'); $('hud').classList.remove('on'); $('toast').classList.remove('on'); fitScore();   // no district banner over the results
  }, 1000);
}
function setPause(p){
  if(p && G.state === 'run'){ G.state = 'pause'; $('paused').classList.remove('hide'); }
  else if(!p && G.state === 'pause'){ G.state = 'run'; $('paused').classList.add('hide'); G.last = performance.now(); }
}
function showMenu(){
  clearTimeout(overTimer); clearTimeout(overSfx); resetWorld();
  obstacles.forEach(dropObstacle); coins.forEach(c => scene.remove(c));
  obstacles.length = 0; coins.length = 0; clearPower(); G.state = 'title'; G.py = 0; G.vy = 0; G.slideT = 0;
  ['over','paused'].forEach(id => $(id).classList.add('hide'));
  $('hud').classList.remove('on'); updateChips(); $('title').classList.remove('hide');
}

export { resetWorld, reset, start, die, setPause, showMenu };
