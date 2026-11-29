/* Rothschild "White City" Bauhaus apartment building, voxel model.
   Big flat walls, so it is built on the 0.2 m grid (style guide: buildings and tree canopies) with greedy
   meshing (one rectangle per evenly lit, same-coloured patch of wall; the ±3.5% jitter varies per 0.8 m
   plaster patch instead of per voxel). Each building keeps the size the original drew.
   Recognisable parts: rounded street corner with wrap-around balconies (solid white parapets), long horizontal
   strip windows set back into the wall, a tall narrow stairwell window ("thermometer"), pilotis or a shopfront
   on the ground floor, a flat roof with parapet, roof room, solar water heaters, a few AC units.
   look (0..3, the original material draw): 0 white, 1 white + pale blue, 2 cream, 3 cream + salmon.
   side: +1 = building on the right of the street (street facade faces -x), -1 = on the left.
   Origin: bottom centre; the building's near end faces +Z (the runner). */
import * as THREE from 'three';
import { VoxelModel, voxelLOD } from '../../core/voxel.js';
import { quality } from '../../core/lighting.js';
const LOD_K = quality === 'low' ? 0.7 : 1;                                  // phones switch to the lighter versions sooner

const BODY = [0xfbf7ef, 0xf8f4ec, 0xf4ead6, 0xf2e6d2], SHADE = [0xe9e1d2, 0xe6ded0, 0xe2d6bc, 0xdfd2b8];
const ACCENT = [null, 0xa9cfe0, null, 0xf0b9a6];
const GLASS = [0x4f6a80, 0x5a7a92], GLASS_HI = 0x8aa4b8, SHOP = 0x7d98ad, FRAME = 0xf0ebe2, SHUTTER = 0xcfc9bd, DARK = 0x5f5a52, PILOTI = 0x8c8a86;
const ROOF = 0xd9d2c4, PANEL = 0x2d4a6e, TANK = 0xe8e8e4, METAL = 0x9aa3ab, AC = 0xd6d6d0, AC_D = 0x6f7378;

function buildBauhaus(w, d, h, side, look, flip = false){
  const S = 0.2, m = new VoxelModel(S);
  const W = Math.round(w / S), D = Math.round(d / S), FH = 16, floors = Math.max(2, Math.floor(h / 3.2)), H = floors * FH;
  const hw = Math.floor(W / 2), hd = Math.floor(D / 2), R = Math.round(Math.min(W, D) * 0.3), P = 6;   // corner radius, balcony depth
  const cx0 = -hw + R, cz0 = hd - R;                                         // centre of the rounded corner (street side, near end)
  const set = (x, y, z, c) => m.set(side > 0 ? x : -x, y, flip ? -z : z, c);  // build for street at -x, mirror for the other side; flip = corner at the far end
  const inside = (x, z) => {
    if (Math.abs(x) > hw || Math.abs(z) > hd) return false;
    if (x < cx0 && z > cz0) return (x - cx0) ** 2 + (z - cz0) ** 2 <= R * R;
    return true;
  };
  const body = BODY[look], shade = SHADE[look], accent = ACCENT[look], pilotis = look % 2 === 0;
  const stair = z => z >= -hd + 3 && z <= -hd + 5;                         // stairwell strip near the far end of the street facade
  const band = y => { const f = Math.floor(y / FH), r = y - f * FH; return f >= 1 && r >= 5 && r <= 10 ? r : -1; };   // strip-window rows
  // walls
  for (let x = -hw; x <= hw; x++) for (let z = -hd; z <= hd; z++){
    if (!inside(x, z)) continue;
    const edge = !inside(x - 1, z) || !inside(x + 1, z) || !inside(x, z - 1) || !inside(x, z + 1);
    if (!edge) continue;
    const street = !inside(x - 1, z) && x < 0, front = !inside(x, z + 1) && z > 0, arc = x < cx0 && z > cz0;
    const t = street ? z : x;                                                // position along the facade, for mullions
    for (let y = 0; y < H; y++){
      let c = (Math.floor(y / 4) + Math.floor(t / 4)) & 1 ? body : body;      // (jitter gives the patches)
      const r = band(y), f = Math.floor(y / FH);
      if (y === f * FH && f >= 1) c = shade;                                // floor line
      if (f === 0 && (street || front)){                                   // ground floor
        if (pilotis) c = (((t % 10) + 10) % 10) < 2 ? body : PILOTI;      // slim columns, cool shade under the building
        else c = y >= 13 ? (accent ?? SHUTTER) : y >= 3 ? ((((t % 6) + 6) % 6) === 0 ? FRAME : y === 12 ? GLASS_HI : SHOP) : shade;   // shopfront, awning band
      }
      if (street && !arc && stair(z) && y >= FH + 3 && y <= H - 4) c = y % 4 === 0 ? FRAME : GLASS[1];
      else if (r >= 0 && (street || front || arc) && !(street && Math.abs(z - (-hd + 4)) <= 2)){
        const mull = ((t % 7) + 7) % 7 === 0, shut = accent && ((Math.floor(t / 7) + f) % 3 === 0);
        if (mull) c = FRAME;
        else if (shut) c = r === 5 ? SHUTTER : accent;                      // trissim (roller shutters), a shadow line at the bottom
        else c = r === 10 ? GLASS_HI : GLASS[r >= 8 ? 1 : 0];             // sky reflection in the top of the pane
        // set the glass one voxel back into the wall on the flat faces
        if (!mull && !arc && (street || front)){ set(x + (street ? 1 : 0), y, z - (front ? 1 : 0), c); continue; }
      }
      set(x, y, z, c);
    }
  }
  // flat roof and parapet
  for (let x = -hw; x <= hw; x++) for (let z = -hd; z <= hd; z++) if (inside(x, z)){
    set(x, H, z, ROOF);
    const edge = !inside(x - 1, z) || !inside(x + 1, z) || !inside(x, z - 1) || !inside(x, z + 1);
    if (edge){ set(x, H, z, shade); set(x, H + 1, z, body); set(x, H + 2, z, shade); }
  }
  // wrap-around balconies on every upper floor: along the street facade, round the corner, part way along the front
  const frontLen = Math.round(W * 0.45), zA = -hd + 8;
  for (let f = 1; f < floors; f++){
    const y0 = f * FH;
    for (let x = -hw - P; x <= cx0 + frontLen; x++) for (let z = zA; z <= hd + P; z++){
      if (inside(x, z)) continue;
      let ok = false, outer = false;
      if (x < -hw && z <= cz0){ ok = x >= -hw - P; outer = x === -hw - P || z === zA; }
      else if (x < cx0 && z > cz0){ const dd = Math.hypot(x - cx0, z - cz0); ok = dd <= R + P; outer = dd > R + P - 1.2; }
      else if (z > hd && x >= cx0){ ok = z <= hd + P; outer = z === hd + P || x === cx0 + frontLen; }
      if (!ok) continue;
      set(x, y0, z, accent && f % 2 ? accent : shade);                       // slab (underside shows the accent)
      if (outer) for (let y = 1; y <= 4; y++) set(x, y0 + y, z, y === 4 ? shade : body);   // solid parapet, capped
    }
  }
  if (!pilotis) for (let z = -hd + 6; z <= hd - 2; z++) for (let k = 1; k <= 3; k++) set(-hw - k, 13, z, (z & 1) ? (accent ?? SHUTTER) : FRAME);   // striped awning
  // roof room, solar water heaters (white tank, tilted dark panel), AC units on the front wall
  const rx0 = Math.round(-W * 0.1), rx1 = Math.round(W * 0.25), rz0 = Math.round(-D * 0.25), rz1 = Math.round(D * 0.1);
  for (let x = rx0; x <= rx1; x++) for (let z = rz0; z <= rz1; z++) for (let y = H + 1; y <= H + 12; y++)
    if (x === rx0 || x === rx1 || z === rz0 || z === rz1 || y === H + 12) set(x, y, z, y === H + 12 ? shade : (x === rx0 && z > rz0 + 2 && z < rz0 + 6 && y < H + 10 ? DARK : body));
  for (let k = 0; k < 2; k++){
    const zx = rz1 + 4 + k * 8, xx = Math.round(W * 0.05);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) set(xx + i, H + 1 + Math.floor(j / 2) + (j % 2), zx + j, PANEL);   // panel, tilted toward the sun
    for (let i = 0; i < 6; i++) { set(xx + i, H + 4, zx - 1, TANK); set(xx + i, H + 5, zx - 1, TANK); }
    set(xx, H + 1, zx - 1, METAL); set(xx + 5, H + 1, zx - 1, METAL); set(xx, H + 2, zx - 1, METAL); set(xx + 5, H + 2, zx - 1, METAL);
  }
  for (const [ax, f] of [[Math.round(W * 0.15), 1], [Math.round(-W * 0.05), floors - 1]]){
    const y = f * FH + 2;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++){ set(ax + i, y + j, hd + 1, j === 1 && i > 0 && i < 3 ? AC_D : AC); set(ax + i, y + j, hd + 2, AC); }
  }
  return { near: m.build({ greedy: true, jitterBlock: 8 }), far: m.downsample(2).build({ greedy: true, jitterBlock: 4 }), vfar: m.downsample(4).build({ greedy: true, jitterBlock: 2 }) };
}

/* Buildings are unique (each keeps its own size), about 0.1 s each to build, so they are built in the background:
   voxelBauhaus returns the (empty) group at once and a queue fills it in ~8 ms slices with pauses between, starting
   at load (the game opens on the Tayelet, far from Rothschild). Shadows are switched on as each one lands. */
const queue = [];
function pump(){
  const t = performance.now();
  while (queue.length && performance.now() - t < 8) queue.shift()();
  if (queue.length) setTimeout(pump, 16);                                    // leave every other frame alone
}
function voxelBauhaus(w, d, h, side, look, flip = false){
  const g = new THREE.Group();
  queue.push(() => {
    const G = buildBauhaus(w, d, h, side, look, flip), lod = voxelLOD([[G.near, 0], [G.far, 24 * LOD_K], [G.vfar, 55 * LOD_K]]);   // they stand 14 m+ to the side: only the nearest few need full detail
    lod.traverse(o => { if (o.isMesh){ o.castShadow = quality !== 'low'; o.receiveShadow = true; } });   // phones: the trees' shadows matter, the buildings' fall off the lanes
    g.add(lod); g.userData.tris = G.near.index.count / 3;
  });
  if (queue.length === 1) setTimeout(pump, 50);
  return g;
}
export { voxelBauhaus };
