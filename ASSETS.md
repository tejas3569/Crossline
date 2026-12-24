# Assets & Licensing (`ASSETS.md`)

All external assets bundled under `public/assets/` are verified on disk and listed below with their exact download source, format, size, and license status.

## 1. Active Downloaded Assets

### Sky HDRI (`public/assets/hdri/`)
| File | Asset ID / Name | Source | License | Size | Status |
| --- | --- | --- | --- | --- | --- |
| `public/assets/hdri/sky_1k.hdr` | `kloofendal_48d_partly_cloudy_puresky` (1K HDR) | [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) (`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr`) | **CC0 1.0** | ~1.4 MB | Active (`RGBELoader` + `PMREMGenerator`; disabled in Low Graphics mode) |

### 1K PBR Map Textures (`public/assets/textures/`)
All 5 Poly Haven sets include **albedo/color + normal + roughness** maps (re-encoded with `ffmpeg` for fast free-tier loading):

| Files | Asset ID | Source | License | Total Size | Used For |
| --- | --- | --- | --- | --- | --- |
| `concrete_diff_1k.jpg`, `concrete_nor_1k.jpg`, `concrete_rough_1k.jpg` | `concrete_wall_008` (1K JPG) | [Poly Haven](https://polyhaven.com/a/concrete_wall_008) (`dl.polyhaven.org`) | **CC0 1.0** | ~71 KB | Arena walls, decks, parapets, jersey barriers |
| `floor_diff_1k.jpg`, `floor_nor_1k.jpg`, `floor_rough_1k.jpg` | `concrete_floor_worn_001` (1K JPG) | [Poly Haven](https://polyhaven.com/a/concrete_floor_worn_001) (`dl.polyhaven.org`) | **CC0 1.0** | ~108 KB | **Foundry** map floor |
| `sand_diff_1k.jpg`, `sand_nor_1k.jpg`, `sand_rough_1k.jpg` | `aerial_sand` (1K JPG) | [Poly Haven](https://polyhaven.com/a/aerial_sand) (`dl.polyhaven.org`) | **CC0 1.0** | ~333 KB | **Outpost** desert ground |
| `iron_diff_1k.jpg`, `iron_nor_1k.jpg`, `iron_rough_1k.jpg` | `corrugated_iron` (1K JPG) | [Poly Haven](https://polyhaven.com/a/corrugated_iron) (`dl.polyhaven.org`) | **CC0 1.0** | ~161 KB | Shipping containers, ramps, structural metal beams |
| `wood_diff_1k.jpg`, `wood_nor_1k.jpg`, `wood_rough_1k.jpg` | `wood_planks` (1K JPG) | [Poly Haven](https://polyhaven.com/a/wood_planks) (`dl.polyhaven.org`) | **CC0 1.0** | ~118 KB | Tactical cover crates |

### Rigged Character Model (`public/assets/models/`)
| File | Source | License | Size | Animations Inside GLB | Status |
| --- | --- | --- | --- | --- | --- |
| `public/assets/models/soldier.glb` | Three.js official examples repository (`https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb`) | MIT repo (`mrdoob/three.js`; originally sourced from Mixamo example assets) | ~402 KB (Meshopt + WebP 512px) | Native: `Idle`, `Walk`, `Run`, `TPose` (49-bone Mixamo rig) | Active for lobby hero, remote players & bots. Weapons are attached directly to the **`mixamorig:RightHand`** bone. Locomotion `timeScale` syncs to horizontal velocity to prevent foot sliding. Upper-body aim pitch (`Spine2`/`Head`), strafe lean, jump leg tuck, crouch knee/hip drop, shoot recoil, reload tilt, hit flinch, and death collapse are layered procedurally since those clips aren't inside this GLB. |

---

## 2. Failed / Unavailable Direct Downloads (Honest Log)

- **kenney.nl** (`https://kenney.nl/assets/blaster-kit`): Returned **HTTP 403** when fetched via `curl` during build. We did not bypass the block; instead, first-person weapon models and arena cover geometry use procedural Three.js models with real Poly Haven PBR textures.
- **quaternius.com** (`Toon Shooter Game Kit`, `Ultimate Guns Pack`, `Animated Guns Pack`): Pages responded HTTP 200 and list CC0 1.0 license, **but** downloads are gated behind an interactive itch.io modal / Google Drive folder link rather than a direct `.glb`/`.zip` URL:
  - Toon Shooter Game Kit: `https://quaternius.com/packs/toonshootergamekit.html`
  - Ultimate Guns Pack: `https://quaternius.com/packs/ultimategun.html`
  - Animated Guns Pack: `https://quaternius.com/packs/animatedguns.html`
  - Because direct unauthenticated download links were unavailable without scraping Google Drive JS, we used `soldier.glb` (verified GLB v2) for rigged characters and clean procedural first-person weapon models for `VEX-47` and `KESTREL-9`. You can drop any Quaternius GLB soldier (with `idle`/`run`/`shoot`/`death` clips) into `public/assets/models/soldier.glb` and the loader will automatically map those clip names.

---

## 3. Procedural In-Code Assets

- **First-person weapons & gloved hands (all 5 classes: `VIPER-40` SMG, `VEX-47` rifle, `KESTREL-3` sniper, `BREACHER-2` shotgun, `MARKSMAN-8` semi-auto sniper):** Distinct high-detail Three.js geometry with procedural canvas PBR textures (brushed gunmetal, knurled polymer, olive chassis, walnut wood grain, brass alloy, rubber recoil pads, chrome chambers, picatinny rails, optic glass glare), gloved hands with knuckle padding, wrist cuffs, and forearms. Offscreen 3D preview cards (`SELECT CLASS` & Death Screen) are rendered directly from these exact same models (`src/game/viewmodel.js`).
- **Night-time `NEON ALLEY` props:** Original canvas-painted neon signs (`NOODLE LAB`, `NIGHT ARCADE`, `CYBER MART`, `RAMEN 24H`, `CROSSLINE`, `EXIT 04`), glowing paper lanterns, corrugated shop shutters, glowing vending machines, parked bicycles, AC units, overhead cables, and traffic cones — all procedural in `src/game/mapBuilder.js` (zero copied external assets).
- **Procedural fallback soldier:** Articulated box-rig soldier used automatically if `soldier.glb` fails to load (`src/game/playerModel.js`).
- **Fallback canvas textures:** Deterministic noise/panel textures shown immediately on boot and upgraded smoothly as soon as Poly Haven 1K maps finish loading (`src/game/materials.js`).
- **Positional Web Audio sound effects:** Synthesized in real time via Web Audio API (`src/game/audio.js`) — stereo-panned distance-muffled shots for all 5 weapon classes, subtle brass casing clink, bolt cycle, reload clicks, footsteps, landing thud, hit marker ticks, headshot ping, kill chime, damage thump, and empty-mag click. No external audio files required.
- **Combat VFX:** Pooled additive tracers, starburst muzzle flash + dynamic point light (High graphics), spinning bouncing brass shell casings (High graphics), surface-aware sparks/concrete dust/wood splinters/hit particles, and capped ring-buffer crater bullet-hole decals (`src/game/fx.js`).
