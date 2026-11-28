import * as THREE from 'three';
import { scene } from '../core/scene.js';

let sunDisc = null;
function buildSky(){
  // sun high over the sea
  sunDisc = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({color:0xfffbe8, fog:false}));
  sunDisc.position.set(-70, 60, -190); sunDisc.lookAt(0, 0, 0); scene.add(sunDisc);
}

export { buildSky, sunDisc };
