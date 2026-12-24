/* Sababa Run: Tel Aviv, entry point.
   Module imports set up the renderer, materials and model builders; the build*() calls
   below then place the world. Keep these calls in this order: the world layout comes
   from one seeded random sequence, so reordering them would change where things stand. */
import '@fontsource/press-start-2p/400.css';
import './styles/main.css';
import './core/scene.js';
import { buildGround } from './world/chunks.js';
import { buildTayelet } from './world/tayelet.js';
import { buildRothschild, buildBenches } from './world/rothschild.js';
import { buildJaffa } from './world/jaffa.js';
import { buildSky } from './world/sky.js';
import { buildBeachPeople } from './world/beach.js';
import { buildTraffic, traffic } from './world/traffic.js';
import { movers } from './world/chunks.js';
import { setupStaticShadows, castShadows } from './core/lighting.js';
import { runner } from './player/player.js';
import './player/player.js';
import './ui/shop-ui.js';
import './game/input.js';
import { startLoop } from './game/loop.js';
import { soundState } from './sound.js';
import { warmup } from './core/warmup.js';
import { $ } from './ui/dom.js';
import { scene, renderer } from './core/scene.js';
import { G } from './game/state.js';
import { LANES } from './world/chunks.js';
import { obstacles } from './obstacles/spawn.js';
import * as F from './obstacles/factories.js';
import { power, coins, pickups, makeCoin, makePowerup, grantPower } from './pickups/pickups.js';

window.__ok = true;

buildGround();
buildTayelet();
buildRothschild();
buildJaffa();
buildSky();
buildBeachPeople();
buildBenches();
buildTraffic();
setupStaticShadows(movers, traffic);
castShadows(runner.outer);

startLoop();

/* PLAY stays off (showing LOADING) until the warm-up is done: buildings built, shaders compiled, every model
   on the GPU. window.__loading is also what the test tools wait for. */
window.__loading = true;
// dev-only test hook (the regression harness's power-up check uses it); not in production builds
if (import.meta.env.DEV) window.__game = { renderer, G, power, coins, pickups, obstacles, scene, LANES, makeCoin, makePowerup, grantPower, factories: F, sound: soundState };
// dev-only photo mode for case-study captures (?photo=1); not in production builds
if (import.meta.env.DEV && new URLSearchParams(location.search).get('photo') === '1') import('./dev/photo.js');
const play = $('startBtn'), shopBtn = $('shopBtn');
play.disabled = true; play.classList.add('loading'); if (shopBtn) shopBtn.disabled = true;
const t0 = performance.now();
warmup().catch(e => console.warn('warm-up', e)).finally(() => {
  window.__loading = false; window.__warmupMs = Math.round(performance.now() - t0);
  play.disabled = false; play.classList.remove('loading'); if (shopBtn) shopBtn.disabled = false;
});
