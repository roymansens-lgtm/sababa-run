#!/usr/bin/env python3
"""One-off: split the original single-file game into Vite modules.

Code is copied line-for-line from the original. The only rewrites are:
  * shared mutable game variables -> fields on the shared `G` object (state.js)
  * actx / soundOn -> fields on the shared `audio` object (audio.js)
  * `arr = []` resets -> `arr.length = 0` (same behaviour, keeps the export live)
  * side-effect statements (placing scenery) wrapped in build*() functions so
    main.js calls them in the original order (the world layout uses a seeded RNG)

Usage: python3 tools/split-original.py reference/original/index.html .
(Already run; kept as a record of exactly how the single file was split.)
"""
import re, sys, os, textwrap

SRC, OUT = sys.argv[1], sys.argv[2]
lines = open(SRC, encoding='utf-8').read().split('\n')

def L(a, b=None, expect=None):
    b = b or a
    if expect is not None:
        got = lines[a - 1]
        assert got.lstrip().startswith(expect), f'line {a}: expected {expect!r}, got {got[:80]!r}'
    return '\n'.join(lines[a - 1:b])

def indent(s):
    s = textwrap.dedent(s)
    return '\n'.join(('  ' + x) if x.strip() else x for x in s.split('\n'))

G_ALL = ['state', 'lane', 'px', 'py', 'vy', 'slideT', 'speed', 'dist', 'coinCount', 'spawnAcc', 'nextGap',
         'runPhase', 'deadT', 'shake', 'best', 'bank', 'runs', 'gems', 'gemsRun', 'meter',
         'MAGNET_TIME', 'BOOST_TIME', 'last', 'lastD']

def toG(code, names):
    for n in names:
        code = re.sub(r'(?<![\w.$\'"\-])' + n + r'\b', 'G.' + n, code)
    return code

def toAudio(code):
    code = re.sub(r'(?<![\w.$])actx\b', 'audio.actx', code)
    code = re.sub(r'(?<![\w.$])soundOn\b', 'audio.soundOn', code)
    return code

def write(rel, text):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(text.rstrip('\n') + '\n')

# ---------------------------------------------------------------- styles + html
css = L(9, 614)
css = css.replace('url("cover.jpg?v=3")', 'url("../assets/cover.jpg")')
assert 'cover.jpg?v=3' not in css
write('src/styles/main.css', css)

html = '\n'.join([
    L(1, 6),
    '</head>',
    L(617, 793, '<body>'),
    L(794, 794, '<script>setTimeout'),
    '<script type="module" src="./src/main.js"></script>',
    '</body>',
    '</html>',
])
assert lines[615].strip() == '</head>', lines[615]
write('index.html', html)

# ---------------------------------------------------------------- core
write('src/core/voxelize.js', f'''import * as THREE from 'three';

{L(811, 831, '/* voxel pass')}

export {{ VOX_KEEP, voxelize }};''')

write('src/core/scene.js', f'''import * as THREE from 'three';
import './voxelize.js';

{L(800, 810, '/* ================= setup')}
{L(832, 845, 'const camera')}

export {{ SKY, renderer, scene, camera, sunL }};''')

write('src/core/helpers.js', f'''import * as THREE from 'three';

{L(847, 857, '/* ================= helpers')}
{L(1125, 1125, 'function scaleUV')}

export {{ M, box, put, grp, canvasTex, rnd, scaleUV }};''')

# ---------------------------------------------------------------- world: ground chunks
ground_defs = '\n'.join([
    L(859, 861, '/* ================= ground'), L(862, 864), L(866, 867),
    L(875, 950, 'const movers'), L(952, 965), L(967, 984), L(986, 998)])
ground_build = '\n'.join([
    L(865, 865, 'plane(9.4'), L(868, 874, 'plane(0.7'),
    L(951, 951, 'strip([waveTex'), L(966, 966, 'strip([roadTex'), L(985, 985, 'strip([bikeTex'),
    L(999, 1032, 'for(let i=0;i<SEGS')])
write('src/world/chunks.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ M, box, put, canvasTex, rnd }} from '../core/helpers.js';

{ground_defs}

/* places the ground strips, district side-ground segments and whitecaps (order matters: seeded RNG) */
function buildGround(){{
{indent(ground_build)}
}}

export {{ LANES, LOW, ROAD_L, ROAD_R, plane, movers, world, DISTRICTS, ONLY_D, DISTRICT_LEN, districtAt, applyDistrict,
  recycle, SEG, SEGS, foamMat, buildGround }};''')

# ---------------------------------------------------------------- world: districts
write('src/world/tayelet.js', f'''import * as THREE from 'three';
import {{ M, box, put, grp, canvasTex, rnd }} from '../core/helpers.js';
import {{ LOW, recycle }} from './chunks.js';

{L(1034, 1045, '/* ================= scenery')}
{L(1047, 1057)}
{L(1060, 1077)}
{L(1080, 1088)}
{L(1090, 1099)}

/* places Tayelet scenery (order matters: seeded RNG) */
function buildTayelet(){{
{indent(L(1046, 1046, 'for(let i=0;i<4'))}
{indent(L(1058, 1059, 'for(let i=0;i<14'))}
{indent(L(1078, 1079, 'for(let i=0;i<PALMS'))}
{indent(L(1089, 1089, 'for(let i=0;i<9'))}
{indent(L(1100, 1112, '{'))}
}}

export {{ lifeguard, umbrella, fanPalm, lamp, hotelTex, hotelMats, buildTayelet }};''')

write('src/world/rothschild.js', f'''import * as THREE from 'three';
import {{ M, box, put, canvasTex, rnd, scaleUV }} from '../core/helpers.js';
import {{ recycle }} from './chunks.js';
import {{ person }} from './people.js';

{L(1113, 1122, '// ---- Rothschild')}
{L(1126, 1145, 'const bauhausTex')}
{L(1156, 1159, '// glass skyscrapers')}
{L(1173, 1180, 'function rothKiosk')}
{L(2198, 2204, 'function bench')}

/* places Rothschild scenery (order matters: seeded RNG) */
function buildRothschild(){{
{indent(L(1123, 1124, 'for(let i=0;i<FICS'))}
{indent(L(1146, 1155, 'for(const side'))}
{indent(L(1160, 1171, 'for(const side'))}
}}
/* benches are placed later in the original order, after the beach people */
function buildBenches(){{
{indent(L(2205, 2205, 'for(let i=0;i<10'))}
}}

export {{ ficus, ficusLeaf, ficusBark, leafGeo, rothKiosk, bench, buildRothschild, buildBenches }};''')

jaffa_defs = '\n'.join([L(1182, 1207, '// ---- Jaffa'), L(1219, 1235, 'function clockTower'), L(1237, 1246, 'function bellTower'),
                        L(1248, 1257, 'function minaret'), L(1259, 1385, '// flea-market'), L(1389, 1402, '// fishing boats'),
                        L(1405, 1405, 'const boatsAnim')])
jaffa_build = '\n'.join([L(1208, 1218, 'for(let z = 12'), L(1236, 1236), L(1247, 1247), L(1258, 1258),
                         L(1386, 1388), L(1403, 1404, 'for(let i=0;i<10'), L(1406, 1407, 'for(let i=0;i<10')])
write('src/world/jaffa.js', f'''import * as THREE from 'three';
import {{ M, box, put, grp, canvasTex, rnd }} from '../core/helpers.js';
import {{ recycle }} from './chunks.js';
import {{ fanPalm, lamp }} from './tayelet.js';
import {{ sceneAnims }} from './anims.js';

{jaffa_defs}

/* places Jaffa scenery (order matters: seeded RNG) */
function buildJaffa(){{
{indent(jaffa_build)}
  sceneAnims.push(boatsAnim);
}}

export {{ rug, rugCols, kilimMats, buildJaffa }};''')

write('src/world/anims.js', '''/* per-frame scenery animations (boats bobbing, beach matkot, walkers) */
export const sceneAnims = [];''')

write('src/world/sky.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';

function buildSky(){{
{indent(L(1409, 1411, '// sun high'))}
}}

export {{ buildSky }};''')

write('src/world/people.js', f'''import * as THREE from 'three';
import {{ M, box, put, grp, rnd }} from '../core/helpers.js';

{L(1938, 1957, '// simple beach-goer')}
{L(2057, 2057, 'const shirtColors')}

export {{ skinTones, shirtColors, person, paddle }};''')

beach = L(2162, 2190, '/* people on the beach').replace('const sceneAnims = [boatsAnim];\n', '')
write('src/world/beach.js', f'''import * as THREE from 'three';
import {{ M, box, put, rnd }} from '../core/helpers.js';
import {{ LOW, recycle }} from './chunks.js';
import {{ person, paddle }} from './people.js';
import {{ sceneAnims }} from './anims.js';

{beach}

/* places beach-goers on the Tayelet sand (order matters: seeded RNG) */
function buildBeachPeople(){{
{indent(L(2191, 2196, 'for(let i=0;i<18'))}
}}

export {{ beachGroup, buildBeachPeople }};''')

write('src/world/traffic.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ M, box, put, rnd }} from '../core/helpers.js';
import {{ world, districtAt }} from './chunks.js';

{L(2039, 2056, '// cars:')}
{L(2207, 2240, '/* road traffic')}
{L(2271, 2275, 'const traffic')}

/* spawns road traffic (order matters: seeded RNG) */
function buildTraffic(){{
{indent(L(2276, 2286, 'TRAFFIC_LANES.forEach'))}
}}

export {{ makeCar, makeBus, makeMotorbike, traffic, applyTraffic, buildTraffic }};''')

gate = L(2400, 2410, '/* district gateway')
gate_upd = L(2632, 2632, 'if(gate)')
gate_spawn = L(2634, 2637, 'const nextB')
write('src/world/gate.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ put, scaleUV }} from '../core/helpers.js';
import {{ LOW, world, ONLY_D, DISTRICT_LEN, districtAt }} from './chunks.js';
import {{ hotelTex }} from './tayelet.js';

{gate}
{L(2411, 2411, 'function clearGate')}
/* moves the gateway with the world; called every frame */
function updateGate(d){{
{indent(gate_upd)}
}}
/* while running, drops a gateway ahead of the next district boundary */
function maybeSpawnGate(){{
{indent(gate_spawn)}
}}

export {{ makeGate, clearGate, updateGate, maybeSpawnGate }};''')

# ---------------------------------------------------------------- player
write('src/player/runner.js', f'''import * as THREE from 'three';
import {{ box, put, grp, canvasTex }} from '../core/helpers.js';

{L(1619, 1645, 'const RUNNER_BASE')}
{L(1647, 1776, '/* ================= voxel runner')}

export {{ RUNNER_BASE, runnerPose, buildVoxelRunner, applyPose }};''')

write('src/player/player.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ buildVoxelRunner }} from './runner.js';
import {{ styleOf, equip }} from '../shop/catalog.js';

{L(1891, 1896, 'const runner')}
{L(2321, 2323, 'const shieldBubble')}

export {{ runner, blob, shieldBubble }};''')

# ---------------------------------------------------------------- shop
catalog = toG(L(1778, 1889, '/* ================= shop'), ['MAGNET_TIME', 'BOOST_TIME'])
write('src/shop/catalog.js', f'''import {{ G }} from '../game/state.js';

{catalog}

export {{ SHOP, CATS, hex, pxArt, productSVG, owned, equip, styleOf, saveShop, applyUpgrades }};''')

shop_ui = toAudio(toG(L(2528, 2603, "let shopTab"), ['state', 'lane', 'px', 'py', 'bank', 'gems']))
write('src/ui/shop-ui.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ canvasTex }} from '../core/helpers.js';
import {{ G }} from '../game/state.js';
import {{ audio, beep }} from '../audio.js';
import {{ $ }} from './dom.js';
import {{ SHOP, pxArt, productSVG, owned, equip, styleOf, saveShop, applyUpgrades }} from '../shop/catalog.js';
import {{ runner }} from '../player/player.js';

{shop_ui}

export {{ shopStage, renderShop, openShop, closeShop }};''')

# ---------------------------------------------------------------- obstacles
obst = '\n'.join([L(1898, 1937, '/* ================= obstacles'), L(1958, 2038, '// matkot rally'),
                  L(2058, 2138, 'function makeJogger'), L(1172, 1172, 'function makeKioskObstacle'),
                  L(2241, 2270, '// Jaffa: a group hanging out')])
write('src/obstacles/factories.js', f'''import * as THREE from 'three';
import {{ M, box, put, grp, canvasTex, rnd }} from '../core/helpers.js';
import {{ person, paddle, skinTones, shirtColors }} from '../world/people.js';
import {{ ficusBark, ficusLeaf, leafGeo, rothKiosk }} from '../world/rothschild.js';
import {{ rug }} from '../world/jaffa.js';
import {{ makeMotorbike }} from '../world/traffic.js';

{obst}

export {{ makeScooter, makeScooterRider, makeLounger, makeMatkot, makeCafe, makeBranch, makeCyclist, makePetanque,
  makeWorksite, makeJogger, makeCrates, makeRugLine, makeCart, makeJoggerGroup, makeEbike, makeKioskObstacle,
  makeSmokers, makeMotoRider }};''')

spawn = toG(L(2355, 2398, 'let prevOpen'), ['state'])
write('src/obstacles/spawn.js', f'''import {{ scene }} from '../core/scene.js';
import {{ rnd }} from '../core/helpers.js';
import {{ LANES, world, districtAt }} from '../world/chunks.js';
import {{ G }} from '../game/state.js';
import {{ owned }} from '../shop/catalog.js';
import {{ coins, gemObjs, pickups, makeCoin, makeGem, makePowerup }} from '../pickups/pickups.js';
import * as F from './factories.js';
const {{ makeScooter, makeScooterRider, makeLounger, makeMatkot, makeCafe, makeCyclist, makePetanque, makeWorksite,
  makeJogger, makeCrates, makeRugLine, makeCart, makeJoggerGroup, makeEbike, makeKioskObstacle, makeSmokers, makeMotoRider }} = F;

const obstacles = [];
{spawn}
function resetSpawn(){{ prevOpen = [true,true,true]; }}

export {{ obstacles, SPAWN_Z, spawnRow, resetSpawn }};''')

# ---------------------------------------------------------------- pickups
coins_src = L(2140, 2160, '/* coins: shekels').replace('let gemObjs = [];', 'const gemObjs = [];')
pw = L(2288, 2320, '/* power-ups') + '\n' + L(2324, 2352, 'const POWER_INFO')
pw = pw.replace('let pickups = [];', 'const pickups = [];')
pw = pw.replace('let MAGNET_TIME = 8, BOOST_TIME = 5;\n', '')
pw = pw.replace('const METER_COINS = 40; let meter = 0;', 'const METER_COINS = 40;')
pw = pw.replace('gemObjs = [];', 'gemObjs.length = 0;').replace('pickups = []; updatePowerHud', 'pickups.length = 0; updatePowerHud')
pw = toG(pw, ['gemsRun', 'gems', 'meter', 'MAGNET_TIME', 'BOOST_TIME'])
write('src/pickups/pickups.js', f'''import * as THREE from 'three';
import {{ scene }} from '../core/scene.js';
import {{ VOX_KEEP }} from '../core/voxelize.js';
import {{ M, box, put, grp, canvasTex }} from '../core/helpers.js';
import {{ G }} from '../game/state.js';
import {{ beep }} from '../audio.js';
import {{ $, showBanner }} from '../ui/dom.js';
import {{ styleOf, equip }} from '../shop/catalog.js';
import {{ runner }} from '../player/player.js';

{coins_src}
const coins = [];

{pw}

export {{ coinGeo, gemGeo, makeCoin, makeGem, coins, gemObjs, pickups, power, makePowerup, POWER_INFO, clearPower,
  METER_COINS, grantPower, meterAdd, setMagnetLook, updatePowerHud }};''')

# ---------------------------------------------------------------- audio + ui
write('src/audio.js', f'''/* tiny Web Audio synth: beeps and a hit thud */
const audio = {{ actx: null, soundOn: true }};
{toAudio(L(2415, 2429, 'function beep'))}

export {{ audio, beep, thud }};''')

write('src/ui/dom.js', f'''import {{ DISTRICTS }} from '../world/chunks.js';
import {{ beep }} from '../audio.js';

{L(2432, 2432, 'const $')}
let toastTimer = 0;
{L(2612, 2619, 'function showBanner')}

export {{ $, showBanner, showToast }};''')

# ---------------------------------------------------------------- game state / flow / input / loop
write('src/game/state.js', f'''/* shared mutable game state (was top-level lets in the single-file version) */
const G = {{
  state: 'title',
  lane: 1, px: 0, py: 0, vy: 0, slideT: 0, speed: 15, dist: 0, coinCount: 0,
  spawnAcc: 0, nextGap: 1, runPhase: 0, deadT: 0, shake: 0,
  best: 0, bank: 0, runs: 0, gems: 5, gemsRun: 0,
  meter: 0, MAGNET_TIME: 8, BOOST_TIME: 5,
  last: 0, lastD: 0,
}};
{toG(L(2437, 2438, 'try {'), G_ALL)}
{L(2442, 2442, 'const GRAV')}

export {{ G, GRAV, JUMP_V }};''')

flow = '\n'.join([L(2439, 2441, 'const pad3'), L(2444, 2485, 'function resetWorld'), L(2519, 2525, 'function showMenu')])
flow = flow.replace('obstacles = []; coins = []; prevOpen = [true,true,true];', 'obstacles.length = 0; coins.length = 0; resetSpawn();')
flow = flow.replace('obstacles = []; coins = [];', 'obstacles.length = 0; coins.length = 0;')
assert 'obstacles = []' not in flow
flow = toAudio(toG(flow, G_ALL))
write('src/game/flow.js', f'''import {{ scene }} from '../core/scene.js';
import {{ movers, world, applyDistrict }} from '../world/chunks.js';
import {{ traffic, applyTraffic }} from '../world/traffic.js';
import {{ clearGate }} from '../world/gate.js';
import {{ G }} from './state.js';
import {{ audio, thud }} from '../audio.js';
import {{ $ }} from '../ui/dom.js';
import {{ owned }} from '../shop/catalog.js';
import {{ obstacles, spawnRow, resetSpawn }} from '../obstacles/spawn.js';
import {{ coins, power, clearPower, updatePowerHud }} from '../pickups/pickups.js';
import {{ applyUpgrades }} from '../shop/catalog.js';

{flow}

export {{ resetWorld, reset, start, die, setPause, showMenu }};''')

inp = '\n'.join([L(2487, 2518, '/* ================= input'), L(2526, 2526, "$('menuBtn')"), L(2604, 2606, "$('pauseBtn')")])
inp = toAudio(toG(inp, ['state', 'lane', 'py', 'vy', 'slideT']))
write('src/game/input.js', f'''import {{ renderer }} from '../core/scene.js';
import {{ G, JUMP_V }} from './state.js';
import {{ audio, beep }} from '../audio.js';
import {{ $ }} from '../ui/dom.js';
import {{ start, setPause, showMenu }} from './flow.js';

{inp}''')

loop = '\n'.join([L(2608, 2610, '/* ================= loop'), L(2620, 2631, 'let last'), '  updateGate(d);',
                  L(2633, 2633, "if(state === 'run')"), '    maybeSpawnGate();', L(2638, 2757, '}')])
loop = loop.replace('let last = performance.now(), clock = 0;', 'let clock = 0;')
loop = toG(loop, G_ALL)
write('src/game/loop.js', f'''import * as THREE from 'three';
import {{ SKY, renderer, scene, camera, sunL }} from '../core/scene.js';
import {{ rnd }} from '../core/helpers.js';
import {{ LANES, movers, world, DISTRICTS, districtAt, applyDistrict, foamMat }} from '../world/chunks.js';
import {{ sceneAnims }} from '../world/anims.js';
import {{ traffic, applyTraffic }} from '../world/traffic.js';
import {{ updateGate, maybeSpawnGate }} from '../world/gate.js';
import {{ G, GRAV }} from './state.js';
import {{ beep }} from '../audio.js';
import {{ $, showBanner, showToast }} from '../ui/dom.js';
import {{ owned }} from '../shop/catalog.js';
import {{ runner, blob, shieldBubble }} from '../player/player.js';
import {{ runnerPose, applyPose }} from '../player/runner.js';
import {{ obstacles, SPAWN_Z, spawnRow }} from '../obstacles/spawn.js';
import {{ coins, gemObjs, pickups, power, grantPower, meterAdd, updatePowerHud }} from '../pickups/pickups.js';
import {{ die }} from './flow.js';

{loop}

/* starts the render loop (the original started it at the very end of the script) */
function startLoop(){{
  G.last = performance.now();
  requestAnimationFrame(frame);
}}

export {{ startLoop }};''')

print('ok')
