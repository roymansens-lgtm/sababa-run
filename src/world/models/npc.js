/* Voxel people for the street and the beach: joggers, cyclists, couriers, beach-goers, pétanque players.
   Same builder and rig as the runner (src/player/runner.js), so they follow the style guide and
   can use the runner's poses. Looks are varied (skin, hair, face, outfit) but never the runner's
   own: no grin, no tattoo sleeve.

   Every look is derived from random numbers the obstacle code already draws, so the seeded
   world and obstacle sequence stay exactly the same. */
import * as THREE from 'three';
import { buildVoxelRunner, applyPose, RUNNER_BASE } from '../../player/runner.js';
import { voxelPaddle, PADDLE_CENTRE } from './paddle.js';
import { seeded, voxelMesh, mergeVoxelGeometries } from '../../core/voxel.js';
import { rnd } from '../../core/helpers.js';

const SKINS = [0x6e4430, 0x8f5a3c, 0xa86d48, 0xc98a5e, 0xd9a07a, 0xe8c1a0, 0xf0d2b6];
const HAIR_DARK = [0x1a1410, 0x2b1c14, 0x3b2516, 0x5a3a22];
const HAIR_LIGHT = [0x8a5a32, 0xc9a05a, 0xe0c27a, 0xa8a49e];
const SPORT = [0xe2553b, 0xf3a33a, 0x2aa6c4, 0xfbf5ea, 0x2fb5a8, 0xff7aa8, 0x9be22d, 0x3a4fb8, 0x26262c, 0xf6c445];
const DARKS = [0x26262c, 0x2a3550, 0x3a3f47, 0x4a2a3a];
const SNEAKER = [[0xfbf5ea, 0xd9d4cc], [0xff7a1a, 0xfbf5ea], [0x2aa6c4, 0xfbf5ea], [0x26262c, 0xfbf5ea], [0x9be22d, 0x26262c], [0xff2e93, 0xfbf5ea]];

const at = (list, r) => list[Math.floor(r() * list.length) % list.length];
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/* one seed from the obstacle's own random draws */
const seedOf = (...v) => v.reduce((s, x) => (s * 31 + Math.floor(x * 1e6)) % 2147483647, 7) || 1;

function hairFor(r, fem){
  const color = r() < 0.72 ? at(HAIR_DARK, r) : at(HAIR_LIGHT, r);
  const kind = fem ? at(['pony', 'pony', 'bun', 'straight', 'long', 'short'], r) : at(['short', 'short', 'buzz', 'curls', 'cap', 'cap'], r);
  return { kind, color, cap: mix(color, 0x000000, 0.15), capColor: at(SPORT, r), tie: at(SPORT, r) };
}
function faceFor(r, fem, hair, extra = {}){
  const beard = fem ? 'none' : at(['none', 'none', 'stubble', 'short'], r);
  /* face rules (README style guide): brows read apart from the hair, warmer and lighter than dark hair,
     darker than blonde or grey hair */
  const lum = new THREE.Color(hair.color).getHSL({}).l;
  const brow = lum < 0.25 ? mix(hair.color, 0x7a4a2c, 0.55) : mix(hair.color, 0x4a2f1e, 0.6);
  return { beard, beardColor: mix(hair.color, 0x2b1c14, 0.5), mouth: 'smile', tattoo: false, brow, ...extra };
}

/* jogger: running kit. a, b, c = the jogger's three random draws */
function joggerLook(a, b, c, shirtColors, avoid = null){
  const r = seeded(seedOf(a, b, c)), fem = r() < 0.5;
  const hair = hairFor(r, fem);
  let shirt = r() < 0.4 ? shirtColors[(b * shirtColors.length) | 0] : at(SPORT, r);
  if (avoid && avoid.has(shirt)) shirt = SPORT.find(c => !avoid.has(c));             // running club: everyone in a different colour
  if (avoid) avoid.add(shirt);
  const top = fem ? { kind: at(['crop', 'tank', 'tee'], r), color: shirt } : { kind: at(['tee', 'tee', 'tank'], r), color: shirt };
  if (top.kind !== 'crop' && r() < 0.3) top.bib = true;
  const tights = fem && r() < 0.6;
  const bcol = r() < 0.7 ? at(DARKS, r) : at(SPORT, r);
  const bottom = tights ? { kind: r() < 0.5 ? 'capri' : 'leggings', color: bcol, band: mix(bcol, 0x000000, 0.3), stripe: r() < 0.5 ? at(SPORT, r) : undefined }
                        : { kind: 'run', color: bcol, band: mix(bcol, 0xffffff, 0.25) };
  const [up, sole] = at(SNEAKER, r);
  const shoes = { kind: 'sneaker', up, sole, socks: r() < 0.5 ? 0xfbf5ea : undefined };
  const band = hair.kind !== 'cap' && r() < 0.35 ? [0xe2553b, 0xf3a33a, 0x2aa6c4, 0xfbf5ea, 0x2fb5a8, 0xff7aa8][(c * 6) | 0] : undefined;
  return { skin: SKINS[(a * SKINS.length) | 0], hair, face: faceFor(r, fem, hair, { band }), top, bottom, shoes };
}

/* cyclist: everyday clothes, sometimes sunglasses or a cap */
function cyclistLook(a, b, shirtColors){
  const r = seeded(seedOf(a, b, 0.37)), fem = r() < 0.5;
  const hair = hairFor(r, fem);
  const top = { kind: fem ? at(['tee', 'tank', 'tee'], r) : 'tee', color: shirtColors[(b * shirtColors.length) | 0] };
  const bcol = at([0x2a3550, 0x7fa6d6, 0xd8c8a8, 0x3a3f47, 0x6b7a4a, 0xe8e2d6], r);
  const bottom = r() < 0.35 && fem ? { kind: 'capri', color: bcol, band: mix(bcol, 0x000000, 0.25) } : { kind: 'shorts', color: bcol, band: mix(bcol, 0x000000, 0.2) };
  const shoes = r() < 0.4 ? { kind: 'sandal', up: at([0x4a2f22, 0x26262c, 0x8a6a4c], r), sole: 0x2e1d15 } : { kind: 'sneaker', ...(([u, s]) => ({ up: u, sole: s }))(at(SNEAKER, r)) };
  return { skin: SKINS[(a * SKINS.length) | 0], hair, face: faceFor(r, fem, hair, { glasses: r() < 0.4 }), top, bottom, shoes };
}

/* food courier on the delivery e-bike: helmet, work clothes; a = the e-bike's one random draw (shirt colour, as before) */
function courierLook(a, shirtColors){
  const r = seeded(seedOf(a, 0.71)), fem = r() < 0.35;
  const hair = { ...hairFor(r, fem), kind: 'helmet', capColor: at([0xfbf5ea, 0x2fb5a8, 0xf3a33a], r) };
  const pants = at([0x26262c, 0x2a3550, 0x3a3f47], r);
  const [up, sole] = at([[0x26262c, 0xfbf5ea], [0x3a3f47, 0xd9d4cc], [0xfbf5ea, 0xd9d4cc]], r);
  return { skin: at(SKINS, r), hair, face: faceFor(r, fem, hairFor(r, fem), { glasses: r() < 0.25 }),
    top: { kind: 'tee', color: shirtColors[(a * shirtColors.length) | 0] },
    bottom: { kind: 'leggings', color: pants, band: mix(pants, 0x000000, 0.3) }, shoes: { kind: 'sneaker', up, sole } };
}

/* the random draws the old box person() made (skin, top, bottom, hair; a draw is skipped when the
   caller fixed that piece), so swapping the model keeps the seeded world identical */
function draws(opts = {}){
  const s = rnd(), t = opts.top === undefined ? rnd() : 0.5, b = opts.bottom === undefined ? rnd() : 0.5, h = opts.hair === undefined ? rnd() : 0.5;
  return { s, t, b, h };
}

const SWIM = [0xe2553b, 0xf3a33a, 0x2aa6c4, 0xff7aa8, 0x2fb5a8, 0xf6c445, 0x3a4fb8, 0x26262c, 0xfbf5ea, 0x9be22d];
const FLIP = [0x2aa6c4, 0xff7aa8, 0xf6c445, 0x26262c, 0x9be22d];
const sandal = r => ({ kind: 'sandal', up: at(FLIP, r), sole: at([0x2e1d15, 0xfbf5ea, 0x26262c], r) });

/* beach-goer: swimwear and bare feet (bare = the old figure's shirtless flag), or summer clothes */
function beachLook(d, bare, shirtColors){
  const r = seeded(seedOf(d.s, d.t, d.b, d.h)), fem = r() < 0.5;
  const hair = hairFor(r, fem), skin = SKINS[(d.s * SKINS.length) | 0];
  const sw = at(SWIM, r);
  let top, bottom, shoes;
  if (bare){
    if (fem){
      const one = r() < 0.3;
      top = { kind: one ? 'swimsuit' : 'bikini', color: sw };
      bottom = { kind: 'bikini', color: one || r() < 0.6 ? sw : at(SWIM, r) };
    } else {
      top = { kind: 'bare', color: skin };
      bottom = { kind: 'trunks', color: sw, band: mix(sw, 0x000000, 0.2), stripe: r() < 0.5 ? at(SWIM.filter(c => c !== sw), r) : undefined };
    }
    shoes = r() < 0.7 ? { kind: 'bare' } : sandal(r);
  } else {
    top = { kind: fem ? at(['tee', 'tank', 'crop'], r) : at(['tee', 'tee', 'tank'], r), color: shirtColors[(d.t * shirtColors.length) | 0] };
    const bcol = [0x2a1d33, 0x2a6f9e, 0xe2553b, 0x1f9d6b, 0xe8e2d6, 0x7fa6d6][(d.b * 6) | 0];
    bottom = { kind: 'shorts', color: bcol, band: mix(bcol, 0x000000, 0.2) };
    shoes = sandal(r);
  }
  return { skin, hair, face: faceFor(r, fem, hair, { glasses: r() < 0.35 }), top, bottom, shoes };
}

/* pétanque regular: grey hair (the colour the obstacle always used), bald or a kova tembel,
   polo and shorts, sandals (sometimes with socks) */
function elderLook(d, hairColor, shirtColors, avoid = null){
  const r = seeded(seedOf(d.s, d.t, d.b, 0.53)), fem = r() < 0.35;
  const hair = { kind: fem ? at(['short', 'bun', 'short'], r) : at(['bald', 'bald', 'tembel', 'short', 'cap'], r), color: hairColor,
    cap: mix(hairColor, 0x000000, 0.12), capColor: at([0xf1ead8, 0xe8dcc0, 0xfbf5ea], r), tie: 0x2a3550 };
  if (hair.kind === 'cap') hair.capColor = at([0x2a3550, 0xfbf5ea, 0x2aa6c4], r);
  const face = faceFor(r, fem, hair, { glasses: r() < 0.5 });
  if (!fem){ face.beard = at(['none', 'stubble', 'short', 'short'], r); face.beardColor = mix(hairColor, 0x8a8580, 0.3); }
  const SHIRTS = [0xfbf5ea, 0x8fb8d8, 0xe8d8a8, 0x2aa6c4, 0xd86a5a, 0xf3a33a];
  let shirt = SHIRTS[(d.t * 6) | 0];
  if (avoid && avoid.has(shirt)) shirt = SHIRTS.find(c => !avoid.has(c));
  if (avoid) avoid.add(shirt);
  const top = { kind: fem ? 'tee' : 'polo', color: shirt };
  const bcol = [0xd8c8a8, 0x2a3550, 0xb8a888, 0x6b7a4a][(d.b * 4) | 0];
  const bottom = fem ? { kind: 'capri', color: bcol, band: mix(bcol, 0x000000, 0.25) } : { kind: 'shorts', color: bcol, band: mix(bcol, 0x000000, 0.2) };
  const shoes = { kind: 'sandal', up: at([0x4a2f22, 0x8a6a4c, 0x26262c], r), sole: 0x2e1d15, socks: !fem && r() < 0.4 ? 0xfbf5ea : undefined };
  return { skin: SKINS[(d.s * SKINS.length) | 0], hair, face, top, bottom, shoes };
}

/* bake a posed person into one mesh (one draw call). Meshes under the groups in keep stay live,
   so an arm can still swing */
function bakePerson(p, keep = []){
  p.outer.updateMatrixWorld(true);
  const inv = p.outer.matrixWorld.clone().invert(), kept = new Set(), list = [], drop = [];
  for (const k of keep) k.traverse(o => kept.add(o));
  p.outer.traverse(o => {
    if (!o.isMesh || kept.has(o)) return;
    list.push(o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  p.outer.add(voxelMesh(mergeVoxelGeometries(list)));
  return p;
}

/* poses for the beach and the pétanque court (runner rig channels on top of RUNNER_BASE) */
const POSES = {
  stand:   { shRz: -0.08, shLz: 0.08, elR: -0.15, elL: -0.15 },
  chat:    { hipR: -0.06, kneeR: 0.12, shLx: -0.6, elL: -0.9, shRz: -0.08, elR: -0.2, headX: 0.05 },
  ready:   { hipsY: 0.97, hipR: -0.18, kneeR: 0.35, ankR: -0.15, hipL: 0.12, kneeL: 0.25, ankL: -0.1, spineX: 0.12, headX: -0.12,
             shRx: -0.5, shRz: -0.15, elR: -1.1, shLx: -0.3, shLz: 0.25, elL: -0.6 },
  lieBack: { shRz: -0.18, shLz: 0.18, elR: -0.1, elL: -0.1, ankR: 0.5, ankL: 0.5 },
  lieRest: { shRx: -2.8, shRz: -0.45, elR: -2.1, shLx: -2.8, shLz: 0.45, elL: -2.1, hipL: -0.7, kneeL: 1.35, ankL: -0.5, ankR: 0.5 },
  throw:   { hipsY: 0.9, spineX: 0.45, headX: -0.35, hipR: -0.75, kneeR: 1.0, ankR: -0.2, hipL: 0.3, kneeL: 0.35, ankL: 0.05,
             shRx: -0.85, shRz: -0.1, elR: -0.15, shLx: 0.35, shLz: 0.35, elL: -0.5 },
  watch:   { spineX: 0.1, headX: 0.05, shRx: 0.25, shRz: 0.12, elR: -0.7, shLx: 0.25, shLz: -0.12, elL: -0.7 },
};
function posed(look, pose){
  const p = buildVoxelRunner();
  p.applyStyle(look);
  applyPose(p, { ...RUNNER_BASE, ...POSES[pose] }, 1);
  return p;
}
/* matkot paddle in the right hand, blade kept upright facing the partner whatever the arm does */
function holdPaddle(p, color){
  const pad = voxelPaddle(color), el = p.arms.R.el, sh = p.arms.R.sh;
  pad.position.set(0, -0.36, 0); pad.rotation.y = 0.6; el.add(pad);   // wrist cocked: the face shows, not just the edge
  const aim = () => { pad.rotation.x = Math.PI - (sh.rotation.x + el.rotation.x); };
  aim(); p.paddle = pad; p.aim = aim;
  return p;
}
/* where the ball meets this person's paddle, in the coordinates of group g */
function paddleSpot(p, g){
  g.updateMatrixWorld(true);
  return g.worldToLocal(p.paddle.localToWorld(new THREE.Vector3(0, PADDLE_CENTRE, 0.06)));
}
/* swing the paddle arm: k = 0 (waiting) .. 1 (hitting) */
function swing(p, k){
  p.J.shRx[0].x = -0.5 - k * 0.45; p.J.elR[0].x = -1.1 + k * 0.35; p.aim();
}

/* Jaffa people (scenery: they never cost a world draw; s is their own seed).
   shopper: everyday clothes; vendor: a stallholder's apron look; fisher: an older man in a cap, polo, rolled jeans
   and dark boots; tourist: sun hat (kova tembel), sunglasses, tee and shorts, sneakers with socks */
function jaffaLook(kind, s){
  const r = seeded(9001 + s * 37), fem = kind === 'fisher' || kind === 'vendor' || kind === 'local' || kind === 'rider' ? false : r() < 0.5;
  const skin = kind === 'tourist' ? at([0xf0d2b6, 0xe8c1a0, 0xd9a07a, 0xc98a5e], r) : at(SKINS, r);
  let hair = hairFor(r, fem);
  const SHIRTS = [0xfbf5ea, 0x8fb8d8, 0xe8d8a8, 0x2aa6c4, 0xd86a5a, 0xf3a33a, 0x5f7a52, 0xc96a8a];
  let top = { kind: fem ? at(['tee', 'tank', 'tee'], r) : at(['tee', 'polo', 'tee'], r), color: at(SHIRTS, r) };
  const bcol = at([0x2a3550, 0x7fa6d6, 0xd8c8a8, 0x3a3f47, 0x6b7a4a, 0xe8e2d6], r);
  let bottom = r() < 0.5 ? { kind: 'jeans', color: bcol, band: mix(bcol, 0x000000, 0.2) } : { kind: fem ? 'capri' : 'shorts', color: bcol, band: mix(bcol, 0x000000, 0.2) };
  let shoes = { kind: 'sandal', up: at([0x4a2f22, 0x8a6a4c, 0x26262c], r), sole: 0x2e1d15 };
  let extra = { glasses: r() < 0.3 };
  if (kind === 'fisher'){
    const grey = at([0xd8d8d8, 0xbfbfbf, 0x8a8580, 0x3a271c], r);
    hair = { kind: 'cap', color: grey, cap: mix(grey, 0x000000, 0.12), capColor: at([0x2a3550, 0x5f6a52, 0xe8dcc0], r), tie: 0x2a3550 };
    top = { kind: 'polo', color: at([0x8fb8d8, 0xe8d8a8, 0x5f7a52, 0xd86a5a, 0xfbf5ea], r) };
    bottom = { kind: 'leggings', color: 0x3a4a6a, band: 0x2a3550 };              // work trousers
    shoes = { kind: 'sneaker', up: 0x2a2f2a, sole: 0x1e1e22 };                 // rubber boots, near enough
    extra = { glasses: false, beard: at(['short', 'stubble', 'short'], r), beardColor: mix(grey, 0x8a8580, 0.3) };
  } else if (kind === 'tourist'){
    hair = { ...hair, kind: 'tembel', capColor: at([0xf1ead8, 0xe8dcc0, 0xfbf5ea], r), cap: mix(hair.color, 0x000000, 0.12) };
    top = { kind: 'tee', color: at([0xfbf5ea, 0x2aa6c4, 0xff7aa8, 0xf6c445, 0x9be22d], r) };
    bottom = { kind: 'shorts', color: at([0xd8c8a8, 0x6b7a4a, 0x7fa6d6], r), band: 0x5a5048 };
    shoes = { kind: 'sneaker', up: 0xfbf5ea, sole: 0xdddddd, socks: 0xfbf5ea };
    extra = { glasses: true };
  } else if (kind === 'local'){                                        // a local man: shirt or polo, trousers, often a moustache, often grey
    const hc = r() < 0.45 ? at([0xd8d8d8, 0xbfbfbf, 0x8a8580], r) : at([0x2b1c14, 0x3a271c, 0x24170f], r);
    hair = { kind: at(['short', 'short', 'bald', 'buzz', 'cap'], r), color: hc, cap: mix(hc, 0x000000, 0.12), capColor: at([0x2a3550, 0xe8dcc0, 0x5f6a52], r), tie: 0x2a3550 };
    top = { kind: at(['polo', 'tee', 'polo'], r), color: at([0xfbf5ea, 0x8fb8d8, 0xe8d8a8, 0x5f7a52, 0x2a3550, 0xd86a5a, 0x6b4429], r) };
    const tc = at([0x2a2a30, 0x3a3f47, 0x5a5048, 0x2a3550], r);
    bottom = { kind: 'leggings', color: tc, band: mix(tc, 0x000000, 0.25) };       // full-length trousers ('jeans' are the runner's denim shorts)
    shoes = { kind: 'sneaker', up: at([0x26262c, 0x4a2f22, 0xfbf5ea], r), sole: 0x1e1e22 };
    extra = { glasses: r() < 0.25, beard: at(['short', 'stubble', 'short', 'none'], r), beardColor: mix(hc, 0x8a8580, 0.3) };
  } else if (kind === 'rider'){                                        // the motorbike rider: black head to toe, shades
    hair = { kind: 'short', color: 0x161210, cap: 0x0c0c0e, capColor: 0x161210, tie: 0x161210 };
    top = { kind: 'tee', color: 0x1e1e22 }; bottom = { kind: 'leggings', color: 0x1a1a1e, band: 0x111114 };
    shoes = { kind: 'sneaker', up: 0x1a1a1e, sole: 0x2a2a30 };
    extra = { glasses: true, beard: r() < 0.5 ? 'short' : 'stubble', beardColor: 0x161210 };
  } else if (kind === 'vendor'){
    top = { kind: 'tee', color: at([0xfbf5ea, 0xe8d8a8], r) };
    bottom = { kind: 'jeans', color: 0x2a3550, band: 0x1e2540 };
  }
  const face = faceFor(r, fem, hair, extra);
  if (extra.beard){ face.beard = extra.beard; face.beardColor = extra.beardColor; }
  return { skin, hair, face, top, bottom, shoes };
}

function buildPerson(look){
  const p = buildVoxelRunner();
  p.applyStyle(look);
  applyPose(p, { ...RUNNER_BASE }, 1);
  return p;
}

export { jaffaLook, POSES, posed, holdPaddle, paddleSpot, swing, joggerLook, cyclistLook, courierLook, beachLook, elderLook, draws, bakePerson, buildPerson, SKINS };
