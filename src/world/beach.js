import * as THREE from 'three';
import { M, box, put, rnd } from '../core/helpers.js';
import { LOW, recycle } from './chunks.js';
import { shirtColors } from './people.js';
import { beachLook, draws, posed, bakePerson, holdPaddle, paddleSpot, swing } from './models/npc.js';
import { sceneAnims } from './anims.js';

/* people on the beach (scenery) */
const towelCols = [0xe35d9b, 0xf6c445, 0x2aa6c4, 0x5cae5a, 0xfbf1dc, 0xa85cc0];
const person = (bare, pose, opts) => posed(beachLook(draws(opts), bare, shirtColors), pose);
function beachGroup(kind){
  const g = new THREE.Group();
  if(kind === 0){                                   // sunbathers on towels
    for(const dx of [-0.6, 0.6]){
      put(g, box(0.75, 0.02, 1.9, M(towelCols[(rnd()*6)|0], 0.9)), dx, 0.01, 0);
      const d = draws(), look = beachLook(d, true, shirtColors);
      const pp = bakePerson(posed(look, d.h < 0.5 ? 'lieBack' : 'lieRest'));
      pp.outer.rotation.x = -Math.PI/2; pp.outer.position.set(dx, 0.13, 0.85); g.add(pp.outer);
    }
  } else if(kind === 1){                            // two people chatting
    const a = bakePerson(person(false, 'stand')), b = bakePerson(person(false, 'chat'));
    a.outer.position.set(-0.4, 0, 0); a.outer.rotation.y = Math.PI/2; b.outer.position.set(0.4, 0, 0); b.outer.rotation.y = -Math.PI/2;
    g.add(a.outer); g.add(b.outer);
  } else if(kind === 2){                            // matkot on the sand
    const a = holdPaddle(person(true, 'ready'), 0x2aa6c4), b = holdPaddle(person(true, 'ready'), 0xf6c445);
    a.outer.position.set(0, 0, 2.2); a.outer.rotation.y = Math.PI; b.outer.position.set(0, 0, -2.2);
    g.add(a.outer); g.add(b.outer);
    const A = paddleSpot(a, g), B = paddleSpot(b, g);
    bakePerson(a, [a.arms.R.sh]); bakePerson(b, [b.arms.R.sh]);             // one mesh each, the paddle arm stays live
    const ball = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0xf6e05a, 0.5)), 0, 1.5, 0);
    const ph = rnd()*6;
    sceneAnims.push(t => {
      const k = Math.sin(t*3.2 + ph), u = (k + 1) / 2;
      ball.position.lerpVectors(B, A, u); ball.position.y += (1 - k*k)*0.5;
      swing(a, Math.max(0, k*k*k)); swing(b, Math.max(0, -k*k*k));
    });
  } else {                                          // someone strolling by the water
    const a = person(rnd() < 0.5, 'stand'); bakePerson(a, [a.arms.L.sh, a.arms.R.sh]); g.add(a.outer);
    const ph = rnd()*6;
    sceneAnims.push(t => { const k = Math.sin(t*5 + ph); a.J.shLx[0].x = k*0.5; a.J.shRx[0].x = -k*0.5; });
  }
  return g;
}

/* places beach-goers on the Tayelet sand (order matters: seeded RNG) */
function buildBeachPeople(){
  for(let i=0;i<18;i++){
    const kind = i % 4, b = beachGroup(kind);
    const x = kind === 3 ? -19.3 + rnd()*0.6 : -12.2 - rnd()*6;
    b.position.set(x, LOW, 8 - i*10 - rnd()*4); b.rotation.y = kind === 2 ? 0 : (rnd()-0.5)*0.8;
    recycle(b, 180, 14, {d:[0]});
  }
}

export { beachGroup, buildBeachPeople };
