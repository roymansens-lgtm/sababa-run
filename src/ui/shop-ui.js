import * as THREE from 'three';
import { scene } from '../core/scene.js';
import { canvasTex } from '../core/helpers.js';
import { G } from '../game/state.js';
import { audio, beep } from '../audio.js';
import { $ } from './dom.js';
import { SHOP, pxArt, productSVG, owned, equip, styleOf, saveShop, applyUpgrades } from '../shop/catalog.js';
import { runner } from '../player/player.js';

let shopTab = 'top';
const shopStage = new THREE.Group(); shopStage.visible = false; scene.add(shopStage);
{
  const bgTex = canvasTex(512, 512, g => {
    const gr = g.createRadialGradient(256, 210, 10, 256, 256, 380);
    gr.addColorStop(0, '#e8f8ff'); gr.addColorStop(0.3, '#8fdcff'); gr.addColorStop(0.65, '#3fa8f0'); gr.addColorStop(1, '#1d5fb8');
    g.fillStyle = gr; g.fillRect(0,0,512,512);
    g.globalAlpha = 0.13; g.fillStyle = '#ffffff';
    for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; g.beginPath(); g.moveTo(256, 210); g.lineTo(256 + Math.cos(a)*520, 210 + Math.sin(a)*520); g.lineTo(256 + Math.cos(a + 0.2)*520, 210 + Math.sin(a + 0.2)*520); g.fill(); }
    g.globalAlpha = 0.7; for(let k=0;k<40;k++){ g.beginPath(); g.arc(Math.random()*512, Math.random()*512, Math.random()*2 + 0.6, 0, Math.PI*2); g.fill(); }
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({map:bgTex, fog:false}));
  back.position.set(0, 2.4, 3.4); back.rotation.y = Math.PI; shopStage.add(back);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({color:0x2a78d0, fog:false}));
  floor.rotation.x = -Math.PI/2; floor.position.y = 0.03; shopStage.add(floor);
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.2, 48), new THREE.MeshStandardMaterial({color:0x9fe0ff, roughness:0.6, emissive:0x2a78d0, emissiveIntensity:0.35}));
  podium.position.y = -0.06; shopStage.add(podium);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.04, 8, 64), new THREE.MeshBasicMaterial({color:0xffe08a, fog:false}));
  ring.rotation.x = Math.PI/2; ring.position.y = 0.05; shopStage.add(ring);
}
function renderShop(){
  $('shopBank').textContent = G.bank; $('shopGems').textContent = G.gems;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
  const tier = it => it.price === 0 ? 0 : it.cur === 'gem' ? 3 : it.price < 200 ? 1 : 2;
  $('shopItems').innerHTML = SHOP[shopTab].map(it => {
    const isOwned = owned.has(it.id), isPower = shopTab === 'powers';
    const isOn = !isPower && equip[shopTab] === it.id;
    const curIcon = it.cur === 'gem' ? '<span class="gem sm"></span>' : '<span class="coin sm"></span>';
    let label = it.price === 0 ? 'FREE' : curIcon + it.price, cls = 'buy';
    if(isPower && isOwned){ label = 'OWNED'; cls += ' on'; }
    else if(isOn){ label = 'WEARING'; cls += ' on'; }
    else if(isOwned){ label = 'WEAR'; cls += ' equip'; }
    return `<div class="item${isOn ? ' eq' : ''}" data-id="${it.id}">
      <div class="art-tile t${tier(it)}"><span class="disc">${pxArt(productSVG(shopTab, it), 24)}</span><em>${'★'.repeat(tier(it) + 1)}</em>${it.cur === 'gem' && !isOwned ? '<i class="rare">RARE</i>' : ''}</div>
      <b>${it.name}</b>${it.desc ? `<p>${it.desc}</p>` : ''}
      <button class="${cls}" data-id="${it.id}">${label}</button></div>`;
  }).join('');
  const find = (cat) => SHOP[cat].find(x => x.id === equip[cat]);
  $('bubTop').innerHTML = pxArt(productSVG('top', find('top')), 20);
  $('bubBottom').innerHTML = pxArt(productSVG('bottom', find('bottom')), 20);
  $('bubHair').innerHTML = pxArt(productSVG('hair', find('hair')), 20);
  $('bubShoes').innerHTML = pxArt(productSVG('shoes', find('shoes')), 20);
  const pw = SHOP.powers.find(x => owned.has(x.id)) || SHOP.powers[0];
  $('bubPowers').innerHTML = pxArt(productSVG('powers', pw), 20);
  document.querySelectorAll('.bub').forEach(bb => bb.classList.toggle('on', bb.dataset.tab === shopTab));
}
$('shopItems').addEventListener('click', e => {
  const btn = e.target.closest('button.buy'); if(!btn) return;
  const it = SHOP[shopTab].find(x => x.id === btn.dataset.id); if(!it) return;
  const isPower = shopTab === 'powers';
  if(owned.has(it.id)){
    if(!isPower){ equip[shopTab] = it.id; saveShop(); runner.applyStyle(styleOf(equip)); beep(520, 780, .12, 'square', .05); renderShop(); }
    return;
  }
  const wallet = it.cur === 'gem' ? G.gems : G.bank;
  if(wallet < it.price){
    const card = btn.closest('.item'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    btn.innerHTML = 'NEED ' + (it.cur === 'gem' ? '<span class="gem sm"></span>' : '<span class="coin sm"></span>') + (it.price - wallet); btn.classList.add('no'); beep(200, 120, .2, 'square', .05);
    setTimeout(renderShop, 1100); return;
  }
  if(it.cur === 'gem') G.gems -= it.price; else G.bank -= it.price;
  owned.add(it.id); try { localStorage.setItem('yalla-bank', G.bank); localStorage.setItem('yalla-gems', G.gems); } catch(err){}
  if(!isPower) equip[shopTab] = it.id;
  saveShop(); runner.applyStyle(styleOf(equip)); applyUpgrades();
  beep(660, 990, .12, 'square', .06); setTimeout(() => beep(990, 1320, .16, 'square', .06), 110);
  renderShop();
});
document.querySelectorAll('.tab, .bub').forEach(t => t.onclick = () => { shopTab = t.dataset.tab; renderShop(); });
function openShop(){
  shopStage.visible = true;
  if(!audio.actx){ try { audio.actx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){} }
  G.state = 'shop'; G.lane = 1; G.px = 0; G.py = 0;
  $('title').classList.add('hide'); $('shop').classList.remove('hide'); renderShop();
}
function closeShop(){ shopStage.visible = false; G.state = 'title'; $('shop').classList.add('hide'); $('title').classList.remove('hide'); runner.outer.rotation.y = Math.PI; }
$('shopBtn').onclick = openShop; $('shopBack').onclick = closeShop;

export { shopStage, renderShop, openShop, closeShop };
