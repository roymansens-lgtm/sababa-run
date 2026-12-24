# Sababa Run: Tel Aviv

A voxel-style 3D endless runner along the Tel Aviv seafront, built with Three.js and Vite.
Run through the Tayelet, Rothschild and Jaffa; dodge e-bikes, joggers and matkot rallies; collect shekels and diamonds.

**Play it:** https://roymansens-lgtm.github.io/sababa-run/ (published by `.github/workflows/pages.yml` on every push to `main`)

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
| `src/core/lighting.js` | Per-district lighting looks, blended as you run between districts: Tayelet golden late afternoon, Rothschild shadier afternoon under the ficus, Jaffa sunset over the sea (low gold sun ahead-left, glowing stone fronts, long shadows, peach-pink horizon). Soft shadows, sky gradient, warm haze, colour grading, ambient occlusion on high quality. Quality tier is picked automatically; force it with `?q=high` or `?q=low`. |
| `src/core/helpers.js` | Shared material cache `M()`, `box()`, `put()`, `grp()`, canvas textures, the seeded `rnd()`. |
| `src/world/chunks.js` | Lanes, ground strips, recycling of scenery (`recycle`, `movers`), districts and `districtAt()`. |
| `src/world/tayelet.js`, `rothschild.js`, `jaffa.js` | Each district's scenery models and their placement. |
| `src/world/beach.js`, `people.js`, `traffic.js`, `sky.js`, `gate.js`, `anims.js` | Beach-goers, shared people models, road traffic, the sun, the district gateway, per-frame scenery animations. |
| `src/player/runner.js` | The voxel runner (0.05 m grid, one voxel mesh per joint, per the style guide), its poses (idle, run, air, slide, dead) and shop outfits (parts rebuilt and cached per outfit). |
| `src/player/player.js` | The runner instance, its shadow blob and shield bubble. |
| `src/obstacles/factories.js` | Every obstacle model (`low` = jump, `high` = slide, `block` = change lane). |
| `src/obstacles/spawn.js` | Row spawning per district and lane. |
| `src/pickups/pickups.js` | Coins, diamonds, power-ups, the power meter and HUD bar. |
| `src/shop/catalog.js` | Shop items, owned/equipped outfit (saved in localStorage). |
| `src/ui/` | DOM helpers, banners, and the shop screen. `icons.js` renders each shop icon from the game's own 3D models (the item on the voxel runner, or the power's pickup), once, into a cached image. |
| `src/game/` | Shared state `G`, game flow (start, die, pause, menu), input, and the main loop. |
| `src/styles/main.css` | All UI styles (moved over unchanged from the original file). |
| `src/sound.js`, `src/audio.js` | The chiptune soundtrack and every sound effect, generated in code; mute and the first-tap start. See **Sound** below. |
| `src/core/warmup.js` | Load-time warm-up before PLAY turns on (buildings, cached people, shaders, GPU uploads); see the style guide's budget section. |
| `src/core/voxel.js` | Voxel model builder: merged mesh per model, baked corner shading, coarser far versions (LOD). |
| `src/world/models/` | Voxel models: palm, lifeguard tower, city bike and delivery e-bike (`bike.js`), shared e-scooter, matkot paddle, shop podium (a piece of Tayelet paving with blown sand), and `npc.js` (looks and poses for joggers, cyclists, couriers, scooter riders, beach-goers and pétanque players, built with the runner's builder and rig; people who never move are baked into one mesh). |
| `viewer.html`, `src/dev/` | Dev-only model viewer: `npm run dev`, then open `/viewer.html?model=palm` (or `crown` for a close-up, `lifeguard`, `runner&view=front|side|back|face|run|wide`, `outfits`, `npc&view=joggers|faces|cyclists|heads|clubs|ebike|scooters|matkot|rally|beach|petanque`; add `&turn=1` to spin). |
| `docs/MODELS.md` | Which models are built in code and which to make in MagicaVoxel, with format and scale. |
| `reference/original/` | The original single-file version, kept for side-by-side comparison. |
| `tools/split-original.py` | The script that split the original file into these modules. |

## Style guide (every model follows this)

The palm and the lifeguard tower are the reference. Every new or rebuilt model uses the same rules, so
the whole game reads as one set.

### 1. Grid
| | Voxel edge | Voxels per metre | Why |
| --- | --- | --- | --- |
| Scenery, props, vehicles | **0.1 m** | 10 | palm, lifeguard tower, kiosk, ficus trunk and limbs |
| Big structures: buildings, tree canopies | **0.2 m** | 5 | Bauhaus buildings, ficus leaf masses. Exactly twice the scenery grid. At 0.1 m a 9 m canopy or a 12 × 15 m facade costs 30–40k triangles; window bands, parapets and floor slabs are all multiples of 20 cm anyway. |
| Characters (runner, people) and what they ride or hold (bikes, scooters, paddles) | **0.05 m** | 20 | exactly half the scenery grid: a 2×2×2 block of character voxels = 1 scenery voxel. Characters are always close to the camera and are only ~1.8 m tall; at 0.1 m a head would be 3–4 voxels wide, too few for eyes, beard and smile. On screen, a character voxel near the camera is about the size of a scenery voxel a few metres further away. |

- Only whole voxels on the grid: no scaled, rotated or stretched cubes inside a model. Detail comes from more voxels, never from odd-sized boxes.
- Smooth curves (fronds, the ramp, the lifebuoy) are drawn as voxel lines that follow the curve.
- A model may be leaned or rotated **as a whole** (the palm trunk is sheared as one piece, so a lean is a clean line).
- Minimum feature: 1 voxel. Thin parts (stalks, rails, flag pole, fingers of a frond) are 1 voxel thick.

### 2. One mesh, baked shading
- Built with `src/core/voxel.js` (`VoxelModel`): faces between two voxels are removed and the rest is merged into **one mesh per model** (for animated characters, one mesh per body part), so each one is a single draw call.
- **One shared material** for everything: `MeshStandardMaterial`, vertex colours, roughness 0.86, metalness 0. No textures, no emissive, no transparency.
- **Ambient occlusion is baked** into the vertex colours: every face corner is darkened by how many neighbouring voxels touch it, in 4 levels (100% / 84% / 68% / 50%). Creases, corners and undersides go soft and dark for free. Quads are split along the diagonal that hides the seam.
- **Per-voxel colour variation**: every voxel's brightness is varied by up to **±3.5%** (`jitter: 0.035`) with a fixed hash of its position, so flat areas never look like plastic and the pattern is the same every run.
- **Greedy merging (big flat models)**: `build({ greedy: true, jitterBlock: 8 })` merges runs of faces with the same colour into one rectangle, along any axis where their corner shading doesn't change, so the shading is exactly the same. The jitter then varies per plaster patch (`jitterBlock` voxels) instead of per voxel. Used for buildings (29k → 14k triangles); every other model builds exactly as before.
- Sun, shadows, fog and grading come from the scene lighting (`src/core/lighting.js`). Models do not bake in sunlight or highlights, only AO.

### 3. Colour and pattern
- Each material is a small **tonal set of 2–4 close colours** (wood, leaf, trunk, denim...), not one flat colour. Patterns come from the structure: trunk rings every 3 voxels, deck planks every 2, leaf rows, flag ripple.
- No random noise beyond the ±3.5% jitter. Variation is deliberate (bands, alternating tones, tips lighter, older parts more olive or worn).
- Bright, warm, clean summer palette. Shadows come from AO and lighting, so base colours stay light; avoid pure black (darkest is about `0x1d2230`).

| Group | Colours |
| --- | --- |
| Palm trunk | `8a7058` `7c634d` `95795e`, foot `6b543f` |
| Dry fronds | `8f6b40` `7a5a36` `a47d4c` `6b4e2e` |
| Leaves | `3f7d3c` `4a8a44` `3a7338` `52924a`, old `6f8a3e` `7f9444`, tips `6ea24e` `7cad55`, stalk `7d8f45` |
| Wood | `8a6a4c` `6f5238`, planks `b8875a` `a9794f` |
| White paint | `fbf5ea`, shade `e9e1d2` |
| Accents | lifeguard red `e2553b`, roof orange `f3a33a` `e58e28` `d9792a`, glass `22313f` `5a7a92`, metal `9aa3ab`, dark `2a2a30` |
| Skin (runner) | `d9965f`, shade `b7764a`, lip/mouth `6b1e1e` |
| Hair / beard | `2b1c14` `3a271c` `24170f` |
| Denim | `7fa6d6` `6d93c4` `8db3e0`, frayed cuff `a9c6ea` |
| Tattoo ink | `1d2230` |

### 4. Shape and silhouette
- Readable from the game camera first: strong silhouette, gaps where light should come through (palm crown), no mushy blobs.
- Proportions are real-world (lane 2.2 m, runner about 1.9 m to the top of the head), with slightly larger heads and hands on characters for readability.
- Origin at the **bottom centre** (where it stands), +Y up, front facing **+Z**.

### 5. Detail levels and budget
- Far versions are made automatically with `downsample(2)` or `downsample(3)` (each block takes its most common colour) and switch in with `THREE.LOD`: palms at 24 m, the tower at 30 m.
- Triangle budget (near version): big hero props ≤ ~15k (tower 14.6k, kiosk 14.8k, Bauhaus ~14k, palm ~10k), the ficus ~24k (only the 3–4 nearest trees use it), vehicles ≤ ~8k, characters ≤ ~6k, small props ≤ ~2k. Far versions about a third; long streets get a very-far silhouette level too (ficus, Bauhaus). Phones switch levels 30% sooner.
- Unique models that are slow to build (each Bauhaus building has its own size, ~0.1 s each on a desktop, 0.3-0.4 s on a phone) are built in Web Workers (`bauhaus.worker.js`) while the rest of the page loads, never on the main thread.
- Nothing is built, compiled or uploaded for the first time during a run: `src/core/warmup.js` runs before PLAY turns on (it shows LOADING until then). It waits for the buildings, builds a sample of every obstacle and pickup, replays the first run's spawn rows (same seeded draws, then rewinds the sequence) so every person's parts are cached, and does one render with everything forced visible so every shader is compiled and every geometry and texture is on the GPU.
- Shared geometry for repeats (5 palm variants for the whole street), ready for instancing.

### 6. Faces (runner and every NPC)
Heads are 8 × 8 voxels on the character grid. From top to bottom the front of the head is always:
hair (row 4 and up, headbands sit here too), **one row of bare forehead**, brows, two rows of eyes, nose,
then the mouth rows.
- **Eyes**: 2 × 2 dark voxels with **one white highlight in the top-left corner** of both eyes.
- **Brows**: one row, never touching the hair (the bare forehead row keeps them apart). Warmer and lighter than
  dark hair (runner `5c3a24` on `2b1c14` hair), a little darker than blonde or grey hair.
- **Nose**: one protruding row. NPC noses are plain skin colour, shaped only by the baked AO.
- **Mouth**: dark brown (`3d2418`), **never red**. The runner has the open grin (one row of white teeth
  between two mouth lines); NPCs have a closed smile.
- **Beards** start **below the nose**: at least two rows of clean skin under the eyes on both cheeks,
  sideburns 1 voxel wide. Stubble is a neutral mix of skin and hair colour, never a darker or redder skin tone.
- Only the runner has the grin and the tattoo sleeve, so he never looks cloned.

### 7. How to check a model
`npm run dev`, then `/viewer.html?model=<name>`: original vs new under the game's lighting. A model is done when it sits next to the palm and the tower without looking flatter, smoother or noisier than they do.

## Sound

Cheerful chiptune / arcade sound, all generated in code with the Web Audio API (`src/sound.js`). The game ships no
sound files: nothing to download on a phone, nothing third-party to license.

- **Soundtrack**: one track for the whole game, C major at 130 bpm, 28 bars (about 52 s) before it repeats.
  A 25% pulse lead with little grace-note turns (the Mediterranean flavour), a triangle bass bouncing 3+3+2,
  a thin 12.5% pulse arpeggio from the second section on, noise drums (kick, snare, hats, a roll into each
  new section). Sections A, B (the 3+3+2 hook), A again with a harmony line, and C (a flat-seven turn and a run
  back up). Rendered once with `OfflineAudioContext` (off the main thread) after the first tap; the tail is
  cross-faded into the start so it loops without a seam.
- **Jaffa variation**: in Jaffa the music cross-fades (about 2.5 s) into a Middle Eastern take on the theme: same
  130 bpm and 28 bars, D Hijaz over D / Gm / Cm, a plucked oud-like lead with trill turns, an oud bass line, a darbuka
  playing maqsum with a riq jingle. The two loops run in step, so the cross-fade lands on the beat; leaving Jaffa fades
  back to the main theme.
- **Effects** in the same style, all rendered in one quick offline pass: coin (climbs a semitone per quick
  pickup, up to an octave), diamond sparkle, jump boing, slide whoosh, landing thud, lane change, hit crunch,
  smash (chilli through an obstacle), shield block, a jingle for each power-up (shield, magnet, chilli),
  a fanfare when you enter a new district, the game-over jingle, menu and shop clicks, buy, can't afford.
- The music sits well below the effects, dips under the district fanfare and game-over jingle, and is lower
  while paused or in the shop.
- Sound starts on the first tap or key press (browsers only allow it after one). **Mute**: the speaker button
  on the HUD (above pause) and the toggle on the pause screen; the choice is saved (`localStorage['sababa-sound']`).
- `node tools/sound-preview.cjs <dir>` (with `npm run dev` running) writes the soundtrack, an effects demo,
  every effect on its own and a 30 s in-game mix as WAV files.

**Credits**: all music and sound effects are original, generated by this project's code; no samples or recordings.

## Regression check

`tools/compare.cjs` plays the same scripted run in several versions (fixed randomness, fake clock, same key presses) and screenshots them; `tools/diff.py` compares the screenshots pixel by pixel. See the header of `tools/compare.cjs` for usage.

The `powers` scenario (dev build only; it uses the `window.__game` test hook) picks up each power-up in a real run and checks it does its own job and nothing else: the Star of David shield absorbs exactly one hit and pulls no coins, the pink leggings pull a coin in from the next lane (and don't save you from a crash), the chilli runs 1.6× as fast and smashes through an obstacle without pulling coins; a run with no power-up is the control. Results are printed as PASS / FAIL per power and saved to `powers-v<n>.json`.

The `music` scenario (dev build only) starts the sound, then takes the run through the Tayelet, Rothschild, Jaffa and back to the Tayelet and checks which track is playing at each stop: the main theme everywhere but Jaffa, the Jaffa variation in Jaffa.

## Health checks

- `node tools/soak.cjs <port> low 3600 1` (dev build): a 3.6 km run through every district plus a crash-and-restart, reporting frame times, JS heap and GPU memory along the way. GPU geometry should level off (about 1,000–1,450 on a phone profile); a steady climb means something is not being freed.
- `node tools/flows.cjs <port>` (dev build): clicks through every screen (shop, buying, pause, sound, game over, restart, menu, reload, broken or blocked saves, phone held sideways) and prints PASS / FAIL per check.

## Photo mode (case-study captures)

Dev build only: open `http://localhost:5173/?photo=1`. It is never in the production build (the build output is identical with or without it).

| Key | Does |
| --- | --- |
| `1` | gameplay camera, as in the game |
| `2` | low hero angle behind and beside the runner |
| `3` | isometric 3/4 overview of the street |
| `4` | side-on orthographic (diorama) |
| `5` | top-down |
| `F` or `0` | freeze or unfreeze (1–5 freeze too; the HUD hides while frozen) |
| `P` | save a PNG at 2× device resolution |
| `T` | the same with a transparent background (sky, fog and ground cleared) |
| `[` `]` | previous or next district (Tayelet, Rothschild, Jaffa) |
| `U` | show or hide the HUD and menus |
| `Shift+A` | autopilot on or off (you can't crash in photo mode) |

Drag to orbit a frozen view and use the wheel to zoom. In Rothschild, views 3 and 4 cut away the building row nearest the camera, like a diorama cross-section.

`node tools/case-study-capture.cjs <port> [sections]` drives photo mode headless and writes everything to `case-study-assets/` (git-ignored). That covers world shots, the character turnaround and poses, every shop look, every obstacle and pickup, UI screens on desktop and phone, panoramic side strips, big pixel-edged action cutouts, gameplay loops and `palette.json`. It also writes `index.html`, a contact sheet of every file, and `report.json` with the size and automatic checks for each file.
