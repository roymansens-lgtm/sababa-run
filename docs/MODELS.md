# Models: who builds what

Everything is voxel art. Models built in code use the voxel builder (`src/core/voxel.js`): one merged
mesh per model, baked corner shading (ambient occlusion), and a coarser far version (LOD).
Models you make in MagicaVoxel go through the same builder, so they get the same shading and LODs.

## Built in code (by me)

| Model | Used as | Notes |
| --- | --- | --- |
| Fan palm | scenery (beach row + street median) | **done**: 9 arching fronds, 5 height variants 7–11 m, upright or gently leaning, LOD |
| Lifeguard tower | scenery on the sand | **done**: white lifeguard flag, ramp, lifebuoy, LOD |
| Beach umbrellas + loungers | scenery; lounger is also a jump obstacle | striped canopies, several colourways |
| Lamp posts | sea wall | |
| Sitting stairs, wooden deck, sea wall, curbs | ground | chunkier edges and plank detail |
| Hotels / apartment blocks | skyline on the city side | procedural: balconies, windows, AC units, rooftops, a few heights |
| City bus, cars, taxi | road traffic | generic, no real operator branding |
| E-scooter, delivery e-bike, city bike | obstacles | done (with voxel riders) |
| Matkot paddles + ball | part of the matkot obstacle | paddle done (`paddle.js`, 0.05 m) |
| Coin, diamond, power-up icons | pickups | already voxel-style; gets the shading pass |
| Breakwater rocks | sea | |

### Rothschild
| Model | Used as | Notes |
| --- | --- | --- |
| Ficus | boulevard rows | **done** (`ficus.js`): fused trunk, buttress and air roots, wide dome canopy (0.2 m leaf blocks) with gaps; 4 variants, 4 LOD levels; 18 m apart per side, rows staggered |
| Bauhaus apartment building | both sides of the street | **done** (`bauhaus.js`, 0.2 m, greedy): rounded corner, wrap-around balconies, strip windows, shutters, stairwell window, pilotis or shopfront, roof room, solar heaters, AC; 4 looks, neighbours never repeat, every other one mirrored |
| Kiosk | centre-lane obstacle | **done** (`kiosk.js`): green pitched roof, serving window, menu board, coffee machine, fridge, café set |
| Skyline towers | backdrop | **done** (in `rothschild.js`): glass, round, triangular and white towers, hazy, merged per 48 m |
| Bench + sitter, worksite, low branch, café table | scenery / obstacles | still the original models |

### Jaffa
| Model | Used as | Notes |
| --- | --- | --- |
| Sandstone house | the road-side row and the hill | **done** (`jaffahouse-build.js`, 0.2 m, greedy, built in the workers): coursed sandstone, dressed quoins and frames, arched doors, shop arch, pointed windows with shutters, triple arch over an iron balcony, cornices, parapet, domed roof room, bougainvillea; 4 looks, neighbours differ, every other one mirrored; hill houses only build their far levels |
| Clock tower | landmark across the road | **done** (`clocktower.js`, 0.1 m, greedy, built once in a worker and shared): four storeys, pointed doorway, clock dials, merlons, lantern |
| Flea-market stall | the market strip | **done** (`stall.js`): awning, voxel kilims, lanterns, antiques, a baked vendor; rugs / lamps / antiques variants |
| Spice stall | the market strip | **done** (`stall.js` variant 3): burlap sacks with spice cones, a kilim, the vendor |
| Bakery, shisha bar, bell tower, minaret, fishing boats, sea-wall rocks, street lamp | scenery | **done** (`jaffaprops.js`): bakery and bell tower/minaret at 0.2 m greedy; shisha bar with seated cast members; boats in 4 colourways; each has a 2x-coarser far level |
| Palms | promenade and hill | **done**: the voxel palm, height drawn as before |
| Obstacles | crates, café set, kilim line, produce cart + vendor, smokers, shesh-besh, motorbike + rider | **done** (`obstacles/jaffa-obstacles.js`, 0.05 m): same `rnd()` draws as the old ones; people come from a cached cast of six locals; props switch to a 0.1 m far level; smokers have soft transparent puffs |

## Better made by you in MagicaVoxel

| Model | Why | Size |
| --- | --- | --- |
| **The runner** (hero) | **Now built in code** (in review) from the cover art. A hand-made MagicaVoxel version can still replace it later, using the part split below. | about 40 voxels tall at 0.05 m |
| People: joggers, beach-goers, riders, matkot players (optional) | Now built in code with the runner's builder (joggers, cyclists, riders done; beach-goers and pétanque players done: swimwear, bare feet, bald / kova tembel, static ones baked into one mesh); hand-made ones can still replace them. | about 40 voxels tall at 0.05 m |

### Runner: how to split it so it can still animate
The runner is animated by rotating body parts, so make **one `.vox` file per part** (or one file with
each part as a separate named model in the scene):

`head`, `torso`, `hips`, `upper_arm_L`, `upper_arm_R`, `forearm_L`, `forearm_R` (fist included),
`thigh_L`, `thigh_R`, `shin_L`, `shin_R` (foot included), plus one file per hair style.

- Put each part's **pivot** (shoulder, elbow, hip, knee, neck) at the part's top-centre.
- Shop recolouring: use fixed palette slots so I can recolour without new files:
  slots **1–8 top**, **9–16 bottoms**, **17–24 hair**, **25–32 shoes**, everything else free.
  (For example, the shop's "Sunny Tee" just repaints slots 1–8.)

## Kenney packs
Kenney's free (CC0) 3D packs are mostly **smooth low-poly**, not voxel. Mixed into this game they'd
clash with the voxel look, so I don't recommend them for the Tayelet. If you find a pack you like
anyway, send it as `.glb` and I'll check how it sits next to the voxel models first.

## File format and scale (for anything you make)

| | MagicaVoxel | Kenney / other |
| --- | --- | --- |
| Format | `.vox` (keeps the palette; I load it with three.js's VOX loader) | `.glb` (binary glTF) |
| Scale | props: **1 voxel = 0.1 m**; characters: **1 voxel = 0.05 m** | real metres (1 unit = 1 m) |
| Up / front | as MagicaVoxel saves it (Z-up); model's **front facing MagicaVoxel's front view (−Y)**; I convert axes | +Y up, facing +Z |
| Origin | bottom-centre of the model (where it stands) | same |
| Size limit | 256 voxels per side (MagicaVoxel's limit) | keep under ~5k triangles |
| Materials | colours only: glass/metal/emission settings are ignored | single texture atlas or vertex colours |

Reference sizes in the game: runner 1.8 m, lane width 2.2 m, palm 7–11 m, lifeguard tower 6 m to the flag,
bus 12 m long, car 4 m.

Drop files in `src/assets/models/` with clear names (`runner_head.vox`, `jogger_01.vox` and so on).
