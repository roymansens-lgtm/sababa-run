import * as THREE from 'three';
import { M, box, put, grp, rnd } from '../core/helpers.js';

// simple beach-goer figure (static pose), facing +z
const skinTones = [0xb87a52, 0xd9a07a, 0x8f5a3c, 0xe8c1a0, 0xc98a5e];
function person(opts={}){
  const g = new THREE.Group();
  const skinM = M(skinTones[(rnd()*5)|0], 0.65), top = M(opts.top ?? shirtColors[(rnd()*6)|0], 0.8), bottom = M(opts.bottom ?? [0x2a1d33, 0x2a6f9e, 0xe2553b, 0x1f9d6b][(rnd()*4)|0], 0.8);
  put(g, box(0.13, 0.86, 0.13, skinM), -0.09, 0.43, 0); put(g, box(0.13, 0.86, 0.13, skinM), 0.09, 0.43, 0);
  put(g, box(0.34, 0.22, 0.22, bottom), 0, 0.92, 0);
  put(g, box(0.36, 0.5, 0.22, opts.bare ? skinM : top), 0, 1.28, 0);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 9), skinM), 0, 1.68, 0);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 9, 0, Math.PI*2, 0, Math.PI*0.5), M(opts.hair ?? [0x2b1c14, 0x5a3a22, 0x111111, 0xc9a05a][(rnd()*4)|0], 0.8)), 0, 1.7, 0);
  const armL = grp(g, -0.23, 1.5, 0), armR = grp(g, 0.23, 1.5, 0);
  put(armL, box(0.1, 0.5, 0.1, skinM), 0, -0.24, 0); put(armR, box(0.1, 0.5, 0.1, skinM), 0, -0.24, 0);
  return {g, armL, armR, skinM};
}
function paddle(parent, color){
  const p = grp(parent, 0, -0.5, 0.05);
  const disc = put(p, new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), M(color, 0.6)), 0, -0.12, 0); disc.rotation.x = Math.PI/2;
  put(p, box(0.04, 0.14, 0.04, M(0x2a1d33)), 0, 0.02, 0);
  return p;
}
const shirtColors = [0xe2553b, 0xf3a33a, 0x2aa6c4, 0xffffff, 0x2fb5a8, 0xff7aa8];

export { skinTones, shirtColors, person, paddle };
