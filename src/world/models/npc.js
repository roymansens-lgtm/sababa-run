/* Voxel people for the street: joggers, cyclists (and later beach-goers).
   Same builder and rig as the runner (src/player/runner.js), so they follow the style guide and
   can use the runner's poses. Looks are varied (skin, hair, face, outfit) but never the runner's
   own: no grin, no tattoo sleeve.

   Every look is derived from random numbers the obstacle code already draws, so the seeded
   world and obstacle sequence stay exactly the same. */
import * as THREE from 'three';
import { buildVoxelRunner, applyPose, RUNNER_BASE } from '../../player/runner.js';
import { seeded } from '../../core/voxel.js';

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

function buildPerson(look){
  const p = buildVoxelRunner();
  p.applyStyle(look);
  applyPose(p, { ...RUNNER_BASE }, 1);
  return p;
}

export { joggerLook, cyclistLook, courierLook, buildPerson, SKINS };
