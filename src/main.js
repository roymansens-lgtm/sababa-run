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
