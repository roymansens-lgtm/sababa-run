/* Shared e-scooter (Tel Aviv rental style: white body, lime-green accents), voxel model on the
   character grid (0.05 m). Built standing, facing +Z; origin on the ground under the deck centre.
   One merged mesh, built once and shared. */
import { VoxelModel, voxelMesh } from '../../core/voxel.js';

const S = 0.05;
const WHITE = 0xf7f7f4, WHITE_D = 0xe2e2dc, LIME = 0x9be22d, LIME_D = 0x7cbf1d, TIRE = 0x232326, DARK = 0x2a2a30, GREY = 0x9aa3ab;

/* fallen: the handlebar has swung round in line with the stem (as it does when a scooter falls over),
   so the scooter lying on its side stays low (jump obstacle, clearance 0.5 m) */
function buildScooter(fallen){
  const m = new VoxelModel(S);
  // wheels (small, solid) with lime hubs
  for (const cz of [-12, 11]){
    for (let a = 0; a < 48; a++){ const t = a / 48 * Math.PI * 2; for (const x of [-1, 0, 1]) m.set(x, 2.4 + Math.sin(t) * 2.2, cz + Math.cos(t) * 2.2, TIRE); }
    for (let y = 2; y <= 3; y++) for (let z = cz - 1; z <= cz; z++) m.set(0, y, z, LIME);
  }
  // deck: white shell, lime grip tape with a dark edge line
  for (let z = -10; z <= 9; z++) for (let x = -2; x <= 2; x++){
    m.set(x, 2, z, WHITE_D); m.set(x, 3, z, WHITE);
    m.set(x, 4, z, Math.abs(x) === 2 ? WHITE : z === -10 || z === 9 ? DARK : LIME);
  }
  for (let z = -13; z <= -10; z++) for (let x = -1; x <= 1; x++) m.set(x, 5, z, WHITE);   // rear mudguard / brake
  // stem rising from the front, slight rake, lime stripe and a display
  for (let y = 3; y <= 21; y++){
    const z = 10 + Math.round((y - 3) * 0.12);
    for (const x of [-1, 0]) m.set(x, y, z, y >= 8 && y <= 10 ? LIME : WHITE);
    m.set(-1, y, z + 1, WHITE_D); m.set(0, y, z + 1, WHITE_D);
  }
  if (fallen) for (let dz = -6; dz <= 5; dz++) m.set(-1, 22, 12 + dz, dz <= -5 || dz >= 4 ? DARK : GREY);
  else for (let x = -6; x <= 5; x++) m.set(x, 22, 12, x <= -5 || x >= 4 ? DARK : GREY);        // handlebar, grips
  m.box(-1, 22, 13, 0, 22, 13, LIME_D);                                                      // display
  m.box(-1, 18, 13, 0, 19, 13, 0xfff3c4);                                                    // front light
  m.line([1, 2, -3], [3, 0, -5], DARK);                                                      // kickstand
  return m.build();
}
const GEO = {};
function voxelScooter(fallen = false){ return voxelMesh(GEO[fallen] ??= buildScooter(fallen)); }

export { voxelScooter };
