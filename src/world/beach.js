import * as THREE from 'three';
import { M, box, put, rnd } from '../core/helpers.js';
import { LOW, recycle } from './chunks.js';
import { person, paddle } from './people.js';
import { sceneAnims } from './anims.js';

/* people on the beach (scenery) */
const towelCols = [0xe35d9b, 0xf6c445, 0x2aa6c4, 0x5cae5a, 0xfbf1dc, 0xa85cc0];
function beachGroup(kind){
  const g = new THREE.Group();
  if(kind === 0){                                   // sunbathers on towels
    for(const dx of [-0.6, 0.6]){
      put(g, box(0.75, 0.02, 1.9, M(towelCols[(rnd()*6)|0], 0.9)), dx, 0.01, 0);
      const pp = person({bare: true}); pp.g.rotation.x = -Math.PI/2; pp.g.position.set(dx, 0.14, 0.85); g.add(pp.g);
    }
  } else if(kind === 1){                            // two people chatting
    const a = person(), b = person();
    a.g.position.set(-0.4, 0, 0); a.g.rotation.y = Math.PI/2; b.g.position.set(0.4, 0, 0); b.g.rotation.y = -Math.PI/2;
    b.armL.rotation.x = -0.6; g.add(a.g); g.add(b.g);
  } else if(kind === 2){                            // matkot on the sand
    const a = person({bare: true}), b = person({bare: true});
    a.g.position.set(0, 0, 2.2); a.g.rotation.y = Math.PI; b.g.position.set(0, 0, -2.2);
    a.armR.rotation.x = -1.6; b.armR.rotation.x = -1.6;
    paddle(a.armR, 0x2aa6c4); paddle(b.armR, 0xf6c445); g.add(a.g); g.add(b.g);
    const ball = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0xf6e05a, 0.5)), 0, 1.5, 0);
    const ph = rnd()*6;
    sceneAnims.push(t => { const k = Math.sin(t*3.2 + ph); ball.position.z = k*1.9; ball.position.y = 1.4 + (1 - k*k)*0.5; });
  } else {                                          // someone walking by the water
    const a = person({bare: rnd() < 0.5}); g.add(a.g);
    const ph = rnd()*6;
    sceneAnims.push(t => { const k = Math.sin(t*5 + ph); a.armL.rotation.x = k*0.5; a.armR.rotation.x = -k*0.5; });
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
