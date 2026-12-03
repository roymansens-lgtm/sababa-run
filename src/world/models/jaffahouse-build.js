/* Old Jaffa sandstone house, voxel model, 0.2 m grid (style guide: buildings), greedy meshing.
   Honey-coloured kurkar sandstone laid in courses (0.4 m high, 0.8 m blocks, every other course offset by half a
   block, each block one of four close tones), lighter dressed-stone quoins at the corners and frames round every
   opening. Ground floor: arched doorways and a shop arch; upper floors: tall pointed-arch windows with wooden
   shutters (closed, open against the wall, or half open), and on the first floor a triple-arched window over a
   small iron balcony. Stone cornices between floors, a parapet round the flat roof, sometimes a little domed
   roof room, sometimes bougainvillea spilling down the front.
   look (0..3): stone tone and shutter colour. side: +1 = right of the street (street facade faces -x), -1 = left.
   flip: mirror front to back. Origin: bottom centre; the near end faces +Z (the runner).
   Pure geometry (no renderer or DOM), so it can run in a build worker. */
import { VoxelModel } from '../../core/voxel.js';

// four stone looks: [4 block tones], plinth, dressed stone (quoins, frames, cornices)
const STONE = [
  { t: [0xe3c48f, 0xdcbb84, 0xe8cc9a, 0xd8b47c], plinth: 0xc9a46e, dressed: 0xf0dcb4 },   // honey
  { t: [0xead8b2, 0xe3cfa6, 0xefdfbc, 0xdecaa0], plinth: 0xcdb48a, dressed: 0xf6ead0 },   // pale limestone
  { t: [0xd9ab70, 0xd2a266, 0xdfb47c, 0xcc9c62], plinth: 0xb88c56, dressed: 0xeacb9c },   // ochre
  { t: [0xe2b896, 0xdbae8a, 0xe8c2a2, 0xd5a782], plinth: 0xc0967a, dressed: 0xf0d6be },   // rosy
];
const SHUT = [[0x2f7fc1, 0x26699f], [0x2f9e98, 0x26807b], [0x4aa3c8, 0x3c88a8], [0x3f8656, 0x336d46]];   // blue, teal, sky, green (+ slat shadow)
const GLASS = 0x2b3440, GLASS_HI = 0x51606e, DOOR = [0x7a5034, 0x6a4530], IRON = 0x3a3a42, ROOF = 0xd6c3a0, DOME = 0xf1e4c8;
const BOUG = [0xd8398a, 0xe4519c, 0xbf2f76], LEAF = [0x3f7d3c, 0x4a8a44];
const h3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };

function buildJaffaHouse(w, d, h, side, look, flip = false, lite = false){   // lite: far-off houses skip the full near model
  const S = 0.2, m = new VoxelModel(S), L = STONE[look % 4], SH = SHUT[look % 4];
  const W = Math.round(w / S), D = Math.round(d / S), FH = 18, floors = Math.max(2, Math.floor(h / 3.6)), H = floors * FH;
  const hw = Math.floor(W / 2), hd = Math.floor(D / 2);
  const set = (x, y, z, c) => m.set(side > 0 ? x : -x, y, flip ? -z : z, c);
  const del = (x, y, z) => m.remove(side > 0 ? x : -x, y, flip ? -z : z);
  const seed = w * 13.1 + d * 7.7 + h * 3.3 + look;

  // walls: a 1-voxel shell of coursed stone
  const stoneAt = (u, y, face) => {
    if (y <= 1) return L.plinth;
    const course = Math.floor(y / 2), off = course & 1 ? 2 : 0, block = Math.floor((u + off) / 4);
    return L.t[Math.floor(h3(block, course, face + seed) * 4)];
  };
  for (let y = 0; y < H; y++){
    for (let z = -hd; z <= hd; z++){ set(-hw, y, z, stoneAt(z, y, 1)); set(hw, y, z, stoneAt(z, y, 2)); }
    for (let x = -hw; x <= hw; x++){ set(x, y, hd, stoneAt(x, y, 3)); set(x, y, -hd, stoneAt(x, y, 4)); }
    // quoins: long and short dressed blocks alternating up each corner
    if (y > 1) for (const [cx, cz] of [[-hw, hd], [-hw, -hd], [hw, hd]]){
      const long = Math.floor(y / 2) & 1, n = long ? 3 : 1;
      for (let k = 0; k <= n; k++){ set(cx, y, cz - Math.sign(cz) * k, L.dressed); set(cx - Math.sign(cx) * k, y, cz, L.dressed); }
    }
  }

  // an opening in the street facade (x = -hw) or the near end (z = hd): u along the wall, y up.
  // shape: rows from the bottom; the top is a pointed (or round) arch. Recessed one voxel; frame of dressed stone.
  // faces: 's' street (x = -hw), 'n' near end (z = hd), 'b' far end (z = -hd; it faces the runner on mirrored houses)
  const wallSet = (face, u, y, c) => face === 's' ? set(-hw, y, u, c) : face === 'n' ? set(u, y, hd, c) : set(u, y, -hd, c);
  const wallDel = (face, u, y) => face === 's' ? del(-hw, y, u) : face === 'n' ? del(u, y, hd) : del(u, y, -hd);
  const inSet = (face, u, y, c) => face === 's' ? set(-hw + 1, y, u, c) : face === 'n' ? set(u, y, hd - 1, c) : set(u, y, -hd + 1, c);
  const outSet = (face, u, y, c, k = 1) => face === 's' ? set(-hw - k, y, u, c) : face === 'n' ? set(u, y, hd + k, c) : set(u, y, -hd - k, c);
  function archCells(u0, ww, y0, hh, pointed){
    const cells = [];
    for (let y = y0; y < y0 + hh; y++) for (let u = u0; u < u0 + ww; u++) cells.push([u, y]);
    const steps = pointed ? Math.ceil(ww / 2) : Math.max(1, Math.floor(ww / 3));
    for (let k = 1; k <= steps; k++){
      const inset = pointed ? k : Math.round((1 - Math.sqrt(Math.max(0, 1 - (k / (steps + 0.6)) ** 2))) * ww / 2) + (k === steps ? 1 : 0);
      for (let u = u0 + inset; u < u0 + ww - inset; u++) cells.push([u, y0 + hh + k - 1]);
    }
    return cells;
  }
  function opening(face, u0, ww, y0, hh, kind, pointed = true){
    const cells = archCells(u0, ww, y0, hh, pointed), key = new Set(cells.map(([u, y]) => u + ',' + y));
    // frame: every wall cell touching the opening
    for (const [u, y] of cells) for (const [du, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]){
      const k = (u + du) + ',' + (y + dy); if (!key.has(k) && y + dy > 1) wallSet(face, u + du, y + dy, L.dressed);
    }
    const top = Math.max(...cells.map(c => c[1]));
    for (const [u, y] of cells){
      wallDel(face, u, y);
      let c = GLASS;
      const r = y - y0, arch = r >= hh;
      if (kind === 'door') c = arch ? GLASS : (u === u0 || u === u0 + ww - 1 || r === hh - 1) ? DOOR[1] : (r % 4 === 3 ? DOOR[1] : DOOR[0]);
      else if (kind === 'shop') c = arch ? GLASS_HI : r <= 6 ? 0x3a3028 : (r & 1 ? 0x9aa3ab : 0x8a929a);   // roller shutter half down over a dark shop
      else if (kind === 'closed') c = arch ? GLASS : (r & 1 ? SH[1] : SH[0]);                              // shutters with slats
      else c = y === top ? GLASS_HI : GLASS;                                                                    // open: dark glass
      inSet(face, u, y, c);
    }
    if (kind === 'open' || kind === 'half'){                                // leaves folded back against the wall
      const leaves = kind === 'open' ? [u0 - 2, u0 + ww] : [u0 + ww];
      for (const lu of leaves) for (let y = y0; y < y0 + hh; y++) for (let k = 0; k < 2; k++) outSet(face, lu + k, y, (y - y0) & 1 ? SH[1] : SH[0]);
      if (kind === 'half') for (const [u, y] of cells) if (u < u0 + Math.ceil(ww / 2) && y - y0 < hh) inSet(face, u, y, (y - y0) & 1 ? SH[1] : SH[0]);
    }
    // window sill: a dressed stone ledge under the opening
    if (kind !== 'door' && kind !== 'shop') for (let u = u0 - 1; u <= u0 + ww; u++) outSet(face, u, y0 - 1, L.dressed);
  }
  const kinds = ['closed', 'open', 'half', 'closed', 'open'];
  const pick = (a, b) => kinds[Math.floor(h3(a, b, seed) * kinds.length)];

  // street facade: bays of 1.8 m
  const BAY = 9, nb = Math.max(1, Math.floor((D - 4) / BAY)), z0 = -Math.floor(nb * BAY / 2);
  const mid = Math.floor(nb / 2);
  for (let b = 0; b < nb; b++){
    const u = z0 + b * BAY + 2;
    // ground floor
    const g = h3(b, 0, seed);
    if (b === mid) opening('s', u - 1, 7, 2, 11, 'door', false);
    else if (g < 0.45) opening('s', u - 2, 9, 2, 9, 'shop', false);
    else opening('s', u, 5, 4, 7, pick(b, 0));
    // upper floors
    for (let f = 1; f < floors; f++){
      const y0 = f * FH + 3;
      if (f === 1 && nb >= 3 && b === mid){                                // the triple-arched window over the balcony
        for (const k of [-1, 0, 1]) opening('s', u + k * 6, 5, y0, 9, k === 0 ? 'open' : 'closed');
        for (let z = u - 8; z <= u + 12; z++) for (let k = 1; k <= 3; k++){
          set(-hw - k, y0 - 1, z, L.dressed);                               // stone balcony slab
          if (k === 3 || z === u - 8 || z === u + 12) for (let y = 0; y <= 4; y++) if (y === 4 || (z & 1) === 0) set(-hw - k, y0 + y, z, IRON);
        }
        for (const z of [u - 6, u + 10]) set(-hw - 1, y0 - 2, z, L.dressed);  // brackets
      } else if (!(f === 1 && nb >= 3 && Math.abs(b - mid) === 1 && false)) opening('s', u, 5, y0, 9, pick(b, f));
    }
  }
  // near end (+z): one window per floor, a small door on the ground floor
  opening('n', -2, 5, 2, 10, 'door', false);
  for (let f = 1; f < floors; f++) opening('n', -2, 5, f * FH + 3, 9, pick(99, f));
  for (let f = 1; f < floors; f++) opening('b', -2, 5, f * FH + 3, 9, pick(98, f));     // the far end too
  opening('b', -2, 5, 4, 7, pick(98, 0));

  // cornice between floors and at the roof: a dressed band standing out one voxel, on the two seen faces
  for (let f = 1; f <= floors; f++){
    const y = f * FH - (f === floors ? 0 : 0);
    for (let z = -hd - 1; z <= hd + 1; z++) set(-hw - 1, y, z, L.dressed);
    for (let x = -hw - 1; x <= hw; x++){ set(x, y, hd + 1, L.dressed); set(x, y, -hd - 1, L.dressed); }
  }
  // flat roof, parapet (two courses, a dressed coping) with little drain spouts
  for (let x = -hw; x <= hw; x++) for (let z = -hd; z <= hd; z++){
    const edge = x === -hw || x === hw || z === -hd || z === hd;
    set(x, H, z, edge ? L.dressed : ROOF);
    if (edge){ set(x, H + 1, z, stoneAt(x + z, H + 1, 5)); set(x, H + 2, z, stoneAt(x - z, H + 2, 5)); set(x, H + 3, z, L.dressed); }
  }
  for (let z = -hd + 6; z <= hd - 6; z += 12){ set(-hw - 1, H + 1, z, L.plinth); set(-hw - 2, H + 1, z, L.plinth); }
  // a domed roof room on some houses
  if (h3(seed, 1, 2) < 0.5){
    const rx = Math.round(W * 0.1), rz = Math.round(-D * 0.1), R = 6;
    for (let x = rx - R; x <= rx + R; x++) for (let z = rz - R; z <= rz + R; z++) for (let y = H + 1; y <= H + 10; y++){
      if (x === rx - R || x === rx + R || z === rz - R || z === rz + R) set(x, y, z, y === H + 10 ? L.dressed : (x === rx - R && Math.abs(z - rz) <= 1 && y <= H + 7) ? GLASS : stoneAt(x + z, y, 6));
    }
    for (let k = 0; k <= R; k++){                                          // stepped dome
      const r = Math.round(Math.sqrt(Math.max(0, R * R - k * k)));
      for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (x * x + z * z <= r * r) set(rx + x, H + 11 + k, rz + z, DOME);
    }
  }
  // bougainvillea spilling down the street facade from the roof
  if (h3(seed, 3, 4) < 0.55){
    const zc = z0 + Math.floor(h3(seed, 5, 6) * nb) * BAY + 4, spread = 3 + Math.floor(h3(seed, 7, 8) * 4);   // a modest spray, not a curtain
    for (let z = zc - spread; z <= zc + spread; z++){
      const drop = Math.round((1 - Math.abs(z - zc) / (spread + 1)) * (FH * 0.8) * (0.5 + h3(z, 1, seed) * 0.5));
      for (let y = H + 2; y >= H + 2 - drop; y--){
        const k = h3(z, y, seed);
        if (k < 0.3) continue;                                                // gaps: stone shows through
        set(-hw - 1 - (k > 0.85 ? 1 : 0), y, z, k < 0.55 ? LEAF[(z + y) & 1] : BOUG[Math.floor(k * 3) % 3]);
      }
    }
  }
  const far = m.downsample(2).build({ greedy: true, jitter: 0.02, jitterBlock: 4 });
  return { near: lite ? far : m.build({ greedy: true, jitter: 0.02, jitterBlock: 8 }),   // jitter per 1.6 m patch, as on the Bauhaus
           far,
           vfar: m.downsample(4).build({ greedy: true, jitter: 0.02 }) };
}
export { buildJaffaHouse };
