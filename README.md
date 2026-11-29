# Sababa Run: Tel Aviv

A voxel-style 3D endless runner along the Tel Aviv seafront, built with Three.js and Vite.
Run through the Tayelet, Rothschild and Jaffa; dodge e-bikes, joggers and matkot rallies; collect shekels and diamonds.

## Run it

```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # production build into dist/ (relative paths, works from any folder)
npm run preview    # serve the built dist/ locally
```

Controls: arrow keys / WASD, Space to jump, P or Esc to pause, Enter to start. On touch screens, swipe.

## Project layout

| Path | What it holds |
| --- | --- |
| `src/main.js` | Entry point. Builds the world in a fixed order (the layout comes from one seeded random sequence) and starts the loop. |
| `src/core/scene.js` | Renderer, scene, camera, lights, resize handling. |
| `src/core/voxelize.js` | The voxel pass: every non-box mesh added to the scene is replaced by a box of the same footprint. This is what gives the game its blocky look. |
| `src/core/lighting.js` | Per-district lighting looks (Tayelet: golden-hour sun, soft shadows, sky gradient, warm haze, colour grading, ambient occlusion on high quality). Quality tier is picked automatically; force it with `?q=high` or `?q=low`. |
| `src/core/helpers.js` | Shared material cache `M()`, `box()`, `put()`, `grp()`, canvas textures, the seeded `rnd()`. |
| `src/world/chunks.js` | Lanes, ground strips, recycling of scenery (`recycle`, `movers`), districts and `districtAt()`. |
| `src/world/tayelet.js`, `rothschild.js`, `jaffa.js` | Each district's scenery models and their placement. |
| `src/world/beach.js`, `people.js`, `traffic.js`, `sky.js`, `gate.js`, `anims.js` | Beach-goers, shared people models, road traffic, the sun, the district gateway, per-frame scenery animations. |
| `src/player/runner.js` | The voxel runner model, its poses (idle, run, air, slide, dead) and outfit styling. |
| `src/player/player.js` | The runner instance, its shadow blob and shield bubble. |
| `src/obstacles/factories.js` | Every obstacle model (`low` = jump, `high` = slide, `block` = change lane). |
| `src/obstacles/spawn.js` | Row spawning per district and lane. |
| `src/pickups/pickups.js` | Coins, diamonds, power-ups, the power meter and HUD bar. |
| `src/shop/catalog.js` | Shop items, owned/equipped outfit (saved in localStorage), product art. |
| `src/ui/` | DOM helpers, banners, and the shop screen. |
| `src/game/` | Shared state `G`, game flow (start, die, pause, menu), input, and the main loop. |
| `src/styles/main.css` | All UI styles (moved over unchanged from the original file). |
| `src/core/voxel.js` | Voxel model builder: merged mesh per model, baked corner shading, coarser far versions (LOD). |
| `src/world/models/` | New voxel models (palm, lifeguard tower). |
| `viewer.html`, `src/dev/` | Dev-only model viewer: `npm run dev`, then open `/viewer.html?model=palm` (or `crown` for a close-up, `lifeguard`; add `&turn=1` to spin). |
| `docs/MODELS.md` | Which models are built in code and which to make in MagicaVoxel, with format and scale. |
| `reference/original/` | The original single-file version, kept for side-by-side comparison. |
| `tools/split-original.py` | The script that split the original file into these modules. |

## Regression check

`tools/compare.cjs` plays the same scripted run in several versions (fixed randomness, fake clock, same key presses) and screenshots them; `tools/diff.py` compares the screenshots pixel by pixel. See the header of `tools/compare.cjs` for usage.
