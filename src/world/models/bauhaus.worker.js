/* Builds one Bauhaus building off the main thread (see bauhaus.js) and sends back its three detail
   levels as plain attribute arrays (transferred, not copied). */
import { buildBauhaus } from './bauhaus-build.js';

const pack = g => ({ position: g.attributes.position.array, normal: g.attributes.normal.array,
  color: g.attributes.color.array, index: g.index.array });
self.onmessage = e => {
  const G = buildBauhaus(...e.data), out = { near: pack(G.near), far: pack(G.far), vfar: pack(G.vfar) };
  const bufs = [];
  for (const k in out) for (const a in out[k]) bufs.push(out[k][a].buffer);
  self.postMessage(out, bufs);
};
