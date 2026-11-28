import { DISTRICTS } from '../world/chunks.js';
import { beep } from '../audio.js';

const $ = id => document.getElementById(id);
let toastTimer = 0;
function showBanner(small, name, he){
  $('toastSmall').textContent = small; $('toastName').textContent = name; $('toastHe').textContent = he;
  const t = $('toast'); t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}
function showToast(i){
  showBanner('NOW ENTERING', DISTRICTS[i].name, DISTRICTS[i].he);
  beep(523, 784, .18, 'square', .05); setTimeout(() => beep(784, 1047, .2, 'square', .05), 140);
}

export { $, showBanner, showToast };
