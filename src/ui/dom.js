import { DISTRICTS } from '../world/chunks.js';

const $ = id => document.getElementById(id);
let toastTimer = 0;
function showBanner(small, name, he){
  $('toastSmall').textContent = small; $('toastName').textContent = name; $('toastHe').textContent = he;
  const t = $('toast'); t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}
function showToast(i){
  showBanner('NOW ENTERING', DISTRICTS[i].name, DISTRICTS[i].he);
}

export { $, showBanner, showToast };
