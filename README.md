# CROSSLINE

An original browser multiplayer first-person shooter built from scratch with **Three.js**, **Vite**, and a **Node.js WebSocket (`ws`) server**.

Features fast tactical arena combat with a rifle (`VEX-47`) and bolt-action sniper (`KESTREL-9`), smart patrolling bots, shareable room links (`?room=CODE`), server-authoritative hits/damage/health/score, 1K CC0 PBR textures and sky HDRI from Poly Haven, rigged GLB soldiers, soft shadows, synthesized Web Audio SFX, and a full HUD & settings menu targeting 60 FPS on average laptops.

---

## How to Run

### Requirements
- **Node.js 18+** (tested on Node v22.23.4)
- Modern browser with WebGL and Pointer Lock support (Chrome, Edge, Firefox)

### Install Dependencies
```bash
cd crossline
npm install
```

### Development Mode (Vite + WebSocket server together)
```bash
npm run dev
```
- Client: `http://localhost:5173`
- WebSocket + API server: `http://localhost:3001` (proxied automatically via Vite on `/ws` and `/api`)
- Share a room by clicking **COPY LINK** in the menu/pause screen or opening `http://localhost:5173/?room=MYROOM` in multiple tabs/devices on the same network.

### Production Build & Single-Server Start
```bash
npm run build
npm start
```
Open `http://localhost:3001`.

### Automated Tests
```bash
npm run test:sim   # Shared movement, crouch, jump, ramp climbing, wall collision & headshot raycast tests
npm run test:mp    # Live Node.js WebSocket server test with 2 clients, sniper headshot kill, scoring & bots
```

---

## Controls

| Key / Action | Effect |
| --- | --- |
| `WASD` / Arrow Keys | Move |
| Mouse | Look (Pointer Lock) |
| `Shift` | Sprint |
| `C` or `Left Ctrl` | Crouch |
| `Space` | Jump |
| `Left Click` | Shoot (auto for rifle, semi-auto for sniper) |
| `Right Click` | Aim Down Sights (ADS) / Sniper Scope |
| `R` | Reload |
| `1` / `2` / `Q` / Scroll | Switch between `VEX-47` rifle and `KESTREL-9` sniper |
| `Tab` | Hold to view Scoreboard |
| `Esc` | Pause menu / release mouse |

---

## Project Structure

- `shared/` — Single source of truth imported by **both** client and server:
  - `constants.js` — Player dimensions, movement tuning, match limits, WS message types
  - `weapons.js` — `VEX-47` rifle & `KESTREL-9` sniper stats
  - `mapData.js` — Two original arenas (**Outpost** & **Foundry**) with simple AABBs, ramps, spawns, and bot waypoints
  - `physics.js` — Deterministic movement, step-up/ramp climbing, axis-separated collision, map/head/body raycasting
  - `botAI.js` — Shared bot patrol, LOS targeting, strafing, shooting, and stuck-recovery AI
- `server/` — Node.js HTTP + WebSocket authoritative server:
  - `index.js` — Room registry, `/ws`, `/api/health`, `/api/rooms`, static `dist/` serving
  - `room.js` — Per-room simulation, bot manager, server-authoritative ammo/cooldown/hitscan/damage/headshot/kill/score/respawn loop
  - `dev.js` — Launches both server and Vite dev server
- `src/` — Three.js client:
  - `game/` — `engine.js`, `materials.js`, `mapBuilder.js`, `assetLoader.js`, `playerModel.js`, `viewmodel.js`, `fx.js`, `audio.js`, `input.js`, `network.js`, `settings.js`
  - `ui/` — `hud.js`, `styles.css`
- `public/assets/` — Verified CC0 Poly Haven 1K HDRI + 1K PBR textures + rigged `soldier.glb` (see [`ASSETS.md`](./ASSETS.md))
- `tests/` — `sim.test.js`, `multiplayer.test.js`

---

## Honest Status

### What Works
- **Movement & Collision:** WASD, mouse look (Pointer Lock), jump, sprint, smooth crouch with ceiling check, axis-separated sliding collision against walls/crates/containers, smooth ramp climbing onto central decks/balconies, and perimeter containment (verified by `tests/sim.test.js`).
- **Combat & Audio:** `VEX-47` automatic rifle and `KESTREL-9` bolt-action sniper with ADS FOV zoom + sniper scope overlay, magazine/reserve ammo, reload animation + auto-reload on empty, recoil kick/recovery, spread, headshots (sphere hitbox at head height), health, respawn timer, and real-time Web Audio SFX.
- **Bots:** Patrol waypoints, line-of-sight detection through shared map raycasts, strafing, aiming with human-like spread, reloading, shooting, and automatic stuck recovery. Works both server-side in multiplayer rooms and locally in offline solo mode.
- **Multiplayer:** Joinable rooms via `?room=CODE` shareable URL, live ping counter, server-decided hit validation (with wall occlusion), headshot detection, damage, health, kills, deaths, headshots, score, kill feed events, match win reset at 25 kills, and instant map switching / restart (verified by `tests/multiplayer.test.js`).
- **Graphics & Performance:** Real Poly Haven 1K sky HDRI + 12 real 1K PBR maps (concrete, worn floor, desert sand, corrugated iron, wood planks), rigged `soldier.glb` with `Idle`/`Run`/`Walk` animations, procedural first-person weapon models, single directional sun with `PCFSoftShadowMap`, muzzle flash, tracers, pooled bullet decals & impact particles, live FPS counter, and **Low Graphics** toggle (caps pixel ratio to 1, disables shadows & HDRI environment, reduces particle counts).
- **Interface:** Live-orbiting main menu, callsign/map/room/bot selector, dynamic crosshair (size & color settings), sniper scope reticle, health bar, stance indicator, ammo/weapon slot display, hit markers (normal, headshot red, kill gold), damage vignette, kill feed, Tab scoreboard, pause menu, copy-link button, and persistent `localStorage` settings.

### What Is Untested (Environment Limitations)
- **Live Pointer Lock mouse aiming & real human-vs-human playtesting across separate browsers/networks:** Verified at the WebSocket protocol level with 2 real Node.js clients and visually in headless Chrome, but not manually playtested by two humans on separate laptops over Wi-Fi/internet.
- **Sustained 60 FPS on physical mid-range laptop hardware:** Architecture follows the 60 FPS rules (1K textures, simple AABBs, pooled VFX, single shadow light, Low Graphics mode), but frame times were not benchmarked on a physical integrated-GPU laptop.
- **Web Audio playback:** Synthesized sounds are wired without errors, but audio output wasn't listened to interactively through speakers in this headless Linux environment.

### What Is Still Missing / Could Be Improved
- **True `Shoot` and `Death` skeletal animation clips in `soldier.glb`:** The downloaded `soldier.glb` only contains `Idle`, `Run`, `TPose`, and `Walk`; shooting kick and death collapse are currently procedural. Replace with a Quaternius CC0 soldier GLB (linked in `ASSETS.md`) for full native clips.
- **External CC0 GLB gun viewmodels:** Kenney returned HTTP 403 to `curl` and Quaternius downloads sit behind interactive Drive/itch modals, so `VEX-47` and `KESTREL-9` use procedural Three.js models.
- **Server-side movement anti-cheat & lag compensation (rewind):** The server currently clamps player position steps per packet to `<8m` and keeps players inside arena bounds, and validates all shots/hits/ammo/cooldowns server-side, but does **not** run full authoritative server movement reconciliation or historical hitbox rewind for high-ping players.
- **Touch/mobile controls:** Designed for desktop keyboard + mouse (Pointer Lock).
- **Additional game modes (Team Deathmatch / Capture / Killcam):** Currently Free-For-All first to 25 kills.
