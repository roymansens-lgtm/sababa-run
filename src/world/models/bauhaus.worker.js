/* Builds one unique building off the main thread (see bauhaus.js): a Bauhaus building, an old Jaffa house or the clock tower.
   Sends back its three detail levels as plain attribute arrays (transferred, not copied). */
import { buildBauhaus } from './bauhaus-build.js';
import { buildJaffaHouse } from './jaffahouse-build.js';
import { buildClockTower } from './clocktower.js';
const BUILDERS = { bauhaus: buildBauhaus, jaffa: buildJaffaHouse, tower: buildClockTower };

const pack = g => ({ position: g.attributes.position.array, normal: g.attributes.normal.array,
  color: g.attributes.color.array, index: g.index.array });
self.onmessage = e => {
  const G = BUILDERS[e.data.kind](...e.data.args), out = { near: G.near === G.far ? null : pack(G.near), far: pack(G.far), vfar: pack(G.vfar) };
  const bufs = [];
  for (const k in out) if (out[k]) for (const a in out[k]) bufs.push(out[k][a].buffer);
  self.postMessage(out, bufs);
};
