# Branesti: Zile Supravietuite (Dosarul Pustnicu)

First-person 3D survival-horror game set in a quarantined nocturnal version of Branesti, Ilfov County, Romania. Built with TypeScript, Three.js (WebGL2), Web Audio synthesis, Vite, and Electron.

## Download (Windows)

Download the latest Windows installer (`Instaleaza_Branesti_Setup.exe`) from **[GitHub Releases](https://github.com/cxxwz2jnfx-boop/Branesti/releases/latest)**.

1. Run `Instaleaza_Branesti_Setup.exe` (if Windows SmartScreen prompts, click *More info* → *Run anyway*).
2. Launch from the Desktop or Start Menu shortcut.

## Highlights

- **Real Branesti map geometry (offline)** — Streets, DN3 boulevard, CFR railway, Lake Pustnicu, Padurea Pustnicu forest, and 285 village houses generated from baked OpenStreetMap and Copernicus DEM elevation data.
- **Endless nocturnal survival & story** — 6-minute in-game days, weather transitions (mist, rain, lightning storms, red fog), neighborhood power blackouts (`Pana de Curent`), and randomized loot, events, and weather per new run.
- **Drivable Dacia Logan (`IF 07 BRN`)** — First-person animated cockpit with live RPM/km/h needles, rotating steering wheel, FM radio console, rain wipers, headlights, and third-person chase camera. Police patrols and parked town vehicles also use Dacia Logan models.
- **Firearms, upgrades & gear** — 9mm Pistol, 12G Pump Shotgun, and 5.56 AR rifle (upgradeable Lv. 1–5 alongside flashlight and expandable 16–32 slot backpack), field crafting, salt wards, smoke bombs, holy water, and a 3D handheld DSLR camera with night-vision IR, xenon flash stun, and real PNG export to `Desktop/Branesti_Poze/`.
- **Safe Houses, Home Base & 40-slot Vault** — 26 enterable houses across 8 distinct interior themes; claim any Safe House as your permanent Home Base, fortify windows, sleep to heal/save, and store extra gear in your personal vault.
- **Allied Police & 112 Phone** — Call 112 for friendly Romanian Police backup or raid the Police Station armory rack at the risk of a 3-day Wanted status.
- **NPC storylines, Lei shop economy & 5 endings** — Earn Lei from encounters, safes, crates, and milestones to buy/sell gear at Mircea Cimpoeas's shop, branch through survivor dialogues around Branesti, discover Special Hour events (Anca's balloon challenge, photographing Chioara, Postolache's relay, supply drops), and unlock 5 playable endings.
- **Persistent 3D Character Creator & 19 Achievements** — One customizable survivor profile shared across 3 save worlds, with unlockable body builds (including Muscular), outfits, hats, NVG visor, and tactical color schemes.
- **Full-screen interactive map (`M`)** — Zoomable, pannable cartographic map with layer filters, landmark shortcuts, and custom GPS pins synced to the corner minimap.

## Controls Overview

| Action | Key |
| --- | --- |
| Move / Sprint / Crouch / Jump | `W A S D` / `Shift` / `C` or `Ctrl` / `Space` |
| Interact / Hold interact | `E` / Hold `E` |
| Flashlight | `F` |
| Cycle Firearm / Shoot / Reload | `Q` / `Left Click` / `R` |
| DSLR Camera / Aim / IR / Shutter | `B` / `Right Click` / `N` / `Left Click` |
| Quick slots / Throw item | `1`–`6` / `G` |
| Backpack, Upgrades & Crafting | `I` |
| Full-Screen Map | `M` |
| Smartphone (112 Calls, GPS, Dossier) | `T` or `Tab` |
| Photo Gallery / Survival Guide | `P` / `H` |
| Pause & Settings / Fullscreen | `Esc` / `F11` |

See [docs/CONTROLS_RO.md](docs/CONTROLS_RO.md) for the full Romanian control list.

## Running Locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, or launch the desktop Electron window:

```bash
npm run app
```

## Building & Testing

```bash
# Validate Romanian UI strings, typecheck, and build web bundle
npm run build

# Run unit tests (Vitest)
npm test

# Build Windows NSIS installer & unpacked desktop app (output in release/)
npm run build:desktop

# Optional: refresh baked OpenStreetMap and elevation JSON data
npm run bake
```

## Project Layout

```text
src/
  audio/        Procedural Web Audio SFX, spatial low-pass filter, adaptive music
  config/       Constants, difficulty/mode rules, color palette, Romanian UI strings
  core/         Game loop, EventBus, save slots, profile, 17 achievements, post-processing
  gameplay/     Creatures, police/law AI, NPCs, missions, Special Hour events, upgrades, endings
  gis/          Baked Branesti OSM + DEM loader and bilinear elevation model
  items/        Item definitions, seeded loot spawner, field crafting, Safe House wards
  materials/    Procedural PBR canvas textures, water/wind/sky/lens shaders
  player/       FPS controller, firearms, DSLR camera, Dacia Logan vehicle, inventory, vitals
  time/         Survival clock, lighting, weather, rain, and lightning
  ui/           HUD, Main Menu, Character Creator, Full Map, Smartphone, Inventory, Settings
  world/        Terrain, roads/rail, chunked houses, 8 interior themes, sewers, Dacia Logan models
electron/       Electron main process, preload bridge, Desktop PNG export IPC
scripts/        OSM/DEM baking scripts, UI string validator, Electron launcher
tests/          Vitest unit tests
docs/           Architecture overview and Romanian controls reference
```

## License

MIT
