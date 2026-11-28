import { G } from '../game/state.js';

/* ================= shop ================= */
const SHOP = {
  top: [
    {id:'tee_white',  name:'Classic Tee',     kind:'tee',  color:0xf4efe6, price:0,   cur:'coin'},
    {id:'tee_yellow', name:'Sunny Tee',       kind:'tee',  color:0xf6c445, price:120, cur:'coin'},
    {id:'tee_blue',   name:'Sea Blue Tee',    kind:'tee',  color:0x2a8fd8, price:150, cur:'coin'},
    {id:'tank_white', name:'White Tank',      kind:'tank', color:0xf4efe6, price:180, cur:'coin'},
    {id:'tank_black', name:'Black Tank',      kind:'tank', color:0x26262c, price:220, cur:'coin'},
    {id:'crop_pink',  name:'Neon Pink Crop',  kind:'crop', color:0xff2e93, price:12,  cur:'gem'},
    {id:'crop_lime',  name:'Lime Crop',       kind:'crop', color:0x9be22d, price:12,  cur:'gem'},
  ],
  bottom: [
    {id:'jeans',          name:'Denim Shorts',       kind:'jeans',                                  price:0,   cur:'coin'},
    {id:'shorts_teal',    name:'Teal Shorts',        kind:'shorts', color:0x2fb5a8, band:0x1f8a80, price:150, cur:'coin'},
    {id:'shorts_red',     name:'Lifeguard Red',      kind:'shorts', color:0xe5483b, band:0xb8352a, price:150, cur:'coin'},
    {id:'shorts_black',   name:'Black Shorts',       kind:'shorts', color:0x26262c, band:0x111114, price:180, cur:'coin'},
    {id:'leggings_black', name:'Black Leggings',     kind:'leggings', tex:'black',                  price:250, cur:'coin'},
    {id:'leggings_pink',  name:'Neon Pink Leggings', kind:'leggings', tex:'pink',                   price:15,  cur:'gem'},
  ],
  hair: [
    {id:'curls',      name:'Curly Fade',   kind:'curls', color:0x2b1c14, cap:0x4a3428, price:0,   cur:'coin'},
    {id:'buzz',       name:'Buzz Cut',     kind:'buzz',  color:0x2b1c14, cap:0x3a2a20, price:120, cur:'coin'},
    {id:'long',       name:'Long Curls',   kind:'long',  color:0x3a271c, cap:0x4a3428, price:200, cur:'coin'},
    {id:'blonde',     name:'Long Blonde',  kind:'long',  color:0xe8c872, cap:0xc9a85a, price:15,  cur:'gem'},
    {id:'pink_curls', name:'Pink Curls',   kind:'curls', color:0xff6fb5, cap:0xc94f8e, price:20,  cur:'gem'},
    {id:'silver',     name:'Silver Waves', kind:'long',  color:0xd9dce3, cap:0xaab0bd, price:25,  cur:'gem'},
  ],
  shoes: [
    {id:'sandals', name:'Sandals',        kind:'sandal',  up:0x4a2f22, sole:0x2e1d15, price:0,   cur:'coin'},
    {id:'white',   name:'White Sneakers', kind:'sneaker', up:0xffffff, sole:0xdddddd, price:150, cur:'coin'},
    {id:'black',   name:'Black Sneakers', kind:'sneaker', up:0x26262c, sole:0xffffff, price:180, cur:'coin'},
    {id:'neon',    name:'Neon Runners',   kind:'sneaker', up:0xff2e93, sole:0x9be22d, price:10,  cur:'gem'},
    {id:'gold',    name:'Gold Runners',   kind:'sneaker', up:0xf6c445, sole:0x26262c, price:30,  cur:'gem'},
  ],
  powers: [
    {id:'startShield', name:"David's Magnet", desc:'Every run starts protected', kind:'shield', price:25, cur:'gem'},
    {id:'longMagnet',  name:'Long Magnet',  desc:'Magnet lasts 12s',              kind:'magnet', price:15, cur:'gem'},
    {id:'bigHafuch',   name:'Hot Chilli',   desc:'Boost lasts 8s',                kind:'boost',  price:15, cur:'gem'},
    {id:'lucky',       name:'Lucky Finder', desc:'Twice as many diamonds',        kind:'lucky',  price:30, cur:'gem'},
    {id:'double',      name:'Double Coins', desc:'Every coin counts twice',       kind:'double', price:40, cur:'gem'},
  ],
};
const CATS = ['top', 'bottom', 'hair', 'shoes'];
const hex = n => '#' + n.toString(16).padStart(6, '0');
/* product art: small glossy SVG illustrations */
const SHADE = 'rgba(43,23,101,.28)';
const PXC = new Map(); let pxN = 0;
function pxArt(svg, n){
  n = n || 22; const key = n + svg; let e = PXC.get(key);
  if(!e){
    e = {id:'px' + (pxN++), src:null}; PXC.set(key, e);
    const src = svg.includes('xmlns') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, n, n);
      const d = g.getImageData(0, 0, n, n); for(let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; g.putImageData(d, 0, 0);
      e.src = c.toDataURL(); document.querySelectorAll('img[data-px="' + e.id + '"]').forEach(x => x.src = e.src); };
    im.src = 'data:image/svg+xml,' + encodeURIComponent(src);
  }
  return `<img class="pxart" data-px="${e.id}" alt=""${e.src ? ` src="${e.src}"` : ''}>`;
}
function productSVG(cat, it){
  const hl = '<ellipse cx="24" cy="16" rx="9" ry="3.5" fill="#fff" opacity=".5"/>';
  if(cat === 'top'){
    const c = hex(it.color);
    if(it.kind === 'tee')  return `<svg viewBox="0 0 64 64"><path d="M20 12 L27 9 Q32 14 37 9 L44 12 L56 22 L48 30 L44 26 L44 54 L20 54 L20 26 L16 30 L8 22 Z" fill="${c}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/>${hl}</svg>`;
    if(it.kind === 'tank') return `<svg viewBox="0 0 64 64"><path d="M22 8 L27 8 Q32 18 37 8 L42 8 Q42 20 46 24 L46 56 L18 56 L18 24 Q22 20 22 8 Z" fill="${c}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/>${hl}</svg>`;
    return `<svg viewBox="0 0 64 64"><path d="M20 16 L26 14 Q32 20 38 14 L44 16 Q46 26 48 40 L16 40 Q18 26 20 16 Z" fill="${c}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/>${hl}</svg>`;
  }
  if(cat === 'bottom'){
    if(it.kind === 'leggings'){
      const c = it.tex === 'black' ? '#1d1d22' : '#ff2e93', st = it.tex === 'black' ? '#9be22d' : '#ffb3d9';
      return `<svg viewBox="0 0 64 64"><path d="M20 6 L44 6 L46 60 L35 60 L32 22 L29 60 L18 60 Z" fill="${c}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/><path d="M21 12 L20 58 M43 12 L44 58" stroke="${st}" stroke-width="2.5"/>${hl}</svg>`;
    }
    const c = it.kind === 'jeans' ? '#5a7ea6' : hex(it.color), b = it.kind === 'jeans' ? '#45668c' : hex(it.band);
    return `<svg viewBox="0 0 64 64"><path d="M14 16 L50 16 L54 48 L36 48 L32 30 L28 48 L10 48 Z" fill="${c}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/><rect x="14" y="14" width="36" height="7" rx="2" fill="${b}"/>${it.kind === 'jeans' ? '<circle cx="32" cy="17.5" r="2" fill="#c9a24a"/>' : ''}${hl}</svg>`;
  }
  if(cat === 'hair'){
    const col = hex(it.color);
    let hair = '';
    if(it.kind === 'curls') hair = [[22,18],[30,14],[38,15],[44,20],[26,22],[34,20],[18,24],[46,26]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${col}"/>`).join('');
    if(it.kind === 'buzz') hair = `<path d="M16 30 Q16 12 32 12 Q48 12 48 30 Q44 22 32 21 Q20 22 16 30 Z" fill="${col}"/>`;
    if(it.kind === 'long') hair = `<path d="M14 30 Q12 10 32 10 Q52 10 50 30 L52 54 Q46 50 44 40 L44 30 Q40 22 32 22 Q24 22 20 30 L20 40 Q18 50 12 54 Z" fill="${col}"/>` + [[22,16],[32,13],[42,16]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${col}"/>`).join('');
    return `<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="15" fill="#c98a5e" stroke="${SHADE}" stroke-width="2"/><rect x="20" y="31" width="24" height="6" rx="3" fill="#2a2a35"/>${hair}${hl}</svg>`;
  }
  if(cat === 'shoes'){
    const up = hex(it.up), so = hex(it.sole);
    if(it.kind === 'sandal') return `<svg viewBox="0 0 64 64"><rect x="7" y="38" width="50" height="9" rx="4.5" fill="${so}"/><path d="M15 38 Q24 22 34 38 M30 38 Q40 24 49 38" stroke="${up}" stroke-width="6" fill="none" stroke-linecap="round"/>${hl}</svg>`;
    return `<svg viewBox="0 0 64 64"><path d="M8 42 L10 22 Q18 18 26 24 L34 28 Q50 30 56 40 L56 44 L8 44 Z" fill="${up}" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/><rect x="6" y="42" width="52" height="9" rx="4.5" fill="${so}" stroke="${SHADE}" stroke-width="2"/><path d="M24 26 L22 34 M30 28 L28 36 M36 30 L34 37" stroke="${SHADE}" stroke-width="2"/>${hl}</svg>`;
  }
  if(it.kind === 'shield') return `<svg viewBox="0 0 64 64"><path d="M32 6 L56 47 H8 Z M32 58 L8 17 H56 Z" fill="none" stroke="#1f6fe0" stroke-width="6" stroke-linejoin="miter"/></svg>`;
  if(it.kind === 'magnet') return `<svg viewBox="0 0 64 64"><rect x="12" y="10" width="40" height="8" fill="#c41f72"/><path d="M12 18 H52 L54 50 H36 L32 30 L28 50 H10 Z" fill="#ff2e93"/><rect x="14" y="20" width="3" height="28" fill="#fff"/><rect x="47" y="20" width="3" height="28" fill="#fff"/></svg>`;
  if(it.kind === 'boost') return `<svg viewBox="0 0 64 64"><rect x="24" y="6" width="6" height="8" fill="#3fa84a"/><rect x="18" y="12" width="18" height="6" fill="#3fa84a"/><path d="M18 18 H36 L38 34 L34 46 L26 54 L14 58 L12 54 L20 46 L22 34 Z" fill="#e8261e"/><rect x="22" y="22" width="4" height="12" fill="#ff8a80"/></svg>`;
  if(it.kind === 'lucky') return `<svg viewBox="0 0 64 64"><g transform="translate(0 2)"><path d="M32 58 L6 24 L17 10 L47 10 L58 24 Z" fill="#2a9df0" stroke="${SHADE}" stroke-width="2" stroke-linejoin="round"/><path d="M17 10 L47 10 L58 24 L6 24 Z" fill="#8fe9ff"/><path d="M18 24 L32 58 L46 24 Z" fill="#46b6f7"/></g>${hl}</svg>`;
  return `<svg viewBox="0 0 64 64"><circle cx="26" cy="34" r="16" fill="#ffcc3d" stroke="#d48a12" stroke-width="3"/><circle cx="38" cy="28" r="16" fill="#ffd95c" stroke="#d48a12" stroke-width="3"/><text x="38" y="35" text-anchor="middle" font-size="18" font-weight="700" fill="#9a5f08" font-family="Press Start 2P, Arial">x2</text>${hl}</svg>`;
}
let owned = new Set(['tee_white', 'jeans', 'curls', 'sandals']), equip = {top:'tee_white', bottom:'jeans', hair:'curls', shoes:'sandals'};
try {
  const o = JSON.parse(localStorage.getItem('yalla-owned') || 'null'); if(Array.isArray(o)) o.forEach(x => owned.add(x));
  const e = JSON.parse(localStorage.getItem('yalla-equip') || 'null'); if(e) equip = {...equip, ...e};
} catch(e){}
// older saves used one 'outfit' slot
if(owned.has('tank')) owned.add('shorts_teal');
if(owned.has('pink')){ owned.add('crop_pink'); owned.add('leggings_pink'); }
if(equip.outfit){
  if(equip.outfit === 'tank'){ equip.top = 'tee_white'; equip.bottom = 'shorts_teal'; }
  if(equip.outfit === 'pink'){ equip.top = 'crop_pink'; equip.bottom = 'leggings_pink'; }
  delete equip.outfit;
}
for(const c of CATS) if(!SHOP[c].some(x => x.id === equip[c]) || !owned.has(equip[c])) equip[c] = SHOP[c][0].id;
const styleOf = e => ({top: SHOP.top.find(x => x.id === e.top), bottom: SHOP.bottom.find(x => x.id === e.bottom), hair: SHOP.hair.find(x => x.id === e.hair), shoes: SHOP.shoes.find(x => x.id === e.shoes)});
function saveShop(){ try { localStorage.setItem('yalla-owned', JSON.stringify([...owned])); localStorage.setItem('yalla-equip', JSON.stringify(equip)); } catch(e){} }
function applyUpgrades(){ G.MAGNET_TIME = owned.has('longMagnet') ? 12 : 8; G.BOOST_TIME = owned.has('bigHafuch') ? 8 : 5; }

export { SHOP, CATS, hex, pxArt, productSVG, owned, equip, styleOf, saveShop, applyUpgrades };
