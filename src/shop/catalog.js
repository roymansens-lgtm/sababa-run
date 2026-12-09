import { G } from '../game/state.js';

/* ================= shop ================= */
const SHOP = {
  top: [
    {id:'tee_white',  name:'Classic Tee',     kind:'tee',  color:0xf4efe6, price:0,   cur:'coin'},
    {id:'tee_yellow', name:'Sunny Tee',       kind:'tee',  color:0xf6c445, price:500, cur:'coin'},
    {id:'tee_blue',   name:'Sea Blue Tee',    kind:'tee',  color:0x2a8fd8, price:550, cur:'coin'},
    {id:'tank_white', name:'White Tank',      kind:'tank', color:0xf4efe6, price:600, cur:'coin'},
    {id:'tank_black', name:'Black Tank',      kind:'tank', color:0x26262c, price:1500, cur:'coin'},
    {id:'crop_pink',  name:'Neon Pink Crop',  kind:'crop', color:0xff2e93, price:14,  cur:'gem'},
    {id:'crop_lime',  name:'Lime Crop',       kind:'crop', color:0x9be22d, price:14,  cur:'gem'},
  ],
  bottom: [
    {id:'jeans',          name:'Denim Shorts',       kind:'jeans',                                  price:0,   cur:'coin'},
    {id:'shorts_teal',    name:'Teal Shorts',        kind:'shorts', color:0x2fb5a8, band:0x1f8a80, price:550, cur:'coin'},
    {id:'shorts_red',     name:'Lifeguard Red',      kind:'shorts', color:0xe5483b, band:0xb8352a, price:550, cur:'coin'},
    {id:'shorts_black',   name:'Black Shorts',       kind:'shorts', color:0x26262c, band:0x111114, price:600, cur:'coin'},
    {id:'leggings_black', name:'Black Leggings',     kind:'leggings', tex:'black',                  price:1800, cur:'coin'},
    {id:'leggings_pink',  name:'Neon Pink Leggings', kind:'leggings', tex:'pink',                   price:16,  cur:'gem'},
  ],
  hair: [
    {id:'curls',      name:'Curly Fade',   kind:'curls', color:0x2b1c14, cap:0x4a3428, price:0,   cur:'coin'},
    {id:'buzz',       name:'Buzz Cut',     kind:'buzz',  color:0x2b1c14, cap:0x3a2a20, price:500, cur:'coin'},
    {id:'long',       name:'Long Curls',   kind:'long',  color:0x3a271c, cap:0x4a3428, price:1400, cur:'coin'},
    {id:'blonde',     name:'Long Blonde',  kind:'long',  color:0xe8c872, cap:0xc9a85a, price:16,  cur:'gem'},
    {id:'pink_curls', name:'Pink Curls',   kind:'curls', color:0xff6fb5, cap:0xc94f8e, price:20,  cur:'gem'},
    {id:'silver',     name:'Silver Waves', kind:'long',  color:0xd9dce3, cap:0xaab0bd, price:24,  cur:'gem'},
  ],
  shoes: [
    {id:'sandals', name:'Sandals',        kind:'sandal',  up:0x4a2f22, sole:0x2e1d15, price:0,   cur:'coin'},
    {id:'white',   name:'White Sneakers', kind:'sneaker', up:0xffffff, sole:0xdddddd, price:550, cur:'coin'},
    {id:'black',   name:'Black Sneakers', kind:'sneaker', up:0x26262c, sole:0xffffff, price:650, cur:'coin'},
    {id:'neon',    name:'Neon Runners',   kind:'sneaker', up:0xff2e93, sole:0x9be22d, price:12,  cur:'gem'},
    {id:'gold',    name:'Gold Runners',   kind:'sneaker', up:0xf6c445, sole:0x26262c, price:30,  cur:'gem'},
  ],
  powers: [
    {id:'starOften',   name:'Lucky Star',   desc:'Shield pickups twice as often', kind:'shield', price:24, cur:'gem'},
    {id:'longMagnet',  name:'Long Leggings', desc:'Coin magnet lasts 12s',              kind:'magnet', price:18, cur:'gem'},
    {id:'bigHafuch',   name:'Soref Batachat', desc:'Boost lasts 8s',                kind:'boost',  price:18, cur:'gem'},
    {id:'lucky',       name:'Lucky Finder', desc:'Twice as many diamonds',        kind:'lucky',  price:30, cur:'gem'},
    {id:'double',      name:'Double Coins', desc:'Every coin counts twice',       kind:'double', price:45, cur:'gem'},
  ],
};
const CATS = ['top', 'bottom', 'hair', 'shoes'];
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
// the old "every run starts with a shield" upgrade is gone (the shield only comes from a pickup now): take it out of
// saved games and give back the diamonds it cost
if(owned.has('startShield')){
  owned.delete('startShield'); G.gems += 25;
  try { localStorage.setItem('yalla-owned', JSON.stringify([...owned])); localStorage.setItem('yalla-gems', G.gems); } catch(e){}
}
const styleOf = e => ({top: SHOP.top.find(x => x.id === e.top), bottom: SHOP.bottom.find(x => x.id === e.bottom), hair: SHOP.hair.find(x => x.id === e.hair), shoes: SHOP.shoes.find(x => x.id === e.shoes)});
function saveShop(){ try { localStorage.setItem('yalla-owned', JSON.stringify([...owned])); localStorage.setItem('yalla-equip', JSON.stringify(equip)); } catch(e){} }
function applyUpgrades(){ G.MAGNET_TIME = owned.has('longMagnet') ? 12 : 8; G.BOOST_TIME = owned.has('bigHafuch') ? 8 : 5; }

export { SHOP, CATS, owned, equip, styleOf, saveShop, applyUpgrades };
