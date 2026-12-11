# Technical Architecture

## Module Overview (`src/`)

- **`src/config/`**
  - `Constants.ts`: Shared tuning parameters for time scale, movement speeds, noise radii, vitals, alert tiers, and world bounds.
  - `GameRules.ts`: Mode (`infinite`, `campaign`, `explore`) and difficulty (`story`, `normal`, `nightmare`) rule modifiers.
  - `Strings_RO.ts`: Complete Romanian UI text dictionary checked at build time by `scripts/check-strings.mjs`.
  - `Palette.ts`: Shared material and sky color definitions.
- **`src/core/`**
  - `Engine.ts`: Main loop with clamped `dt`, WebGL context-loss handling, startup GPU warmup, and system coordination.
  - `EventBus.ts`: Typed pub/sub bus for audio triggers, noise perception, clock transitions, captures, and run outcomes.
  - `UIStateMachine.ts`: Centralized Pointer Lock and modal/pause state owner.
  - `PostProcessing.ts`: `pmndrs/postprocessing` `EffectComposer` (ACES filmic tone mapping, selective bloom, FXAA/MSAA, lens filter profiles, night-vision IR).
  - `Pools.ts`: Dynamic `THREE.PointLight` pool for the nearest active sodium streetlamps.
  - `AchievementManager.ts`, `PlayerProfileManager.ts`, `SaveManager.ts`, `SettingsManager.ts`, `InputManager.ts`, `Random.ts`.
- **`src/gis/`**
  - `BranestiGIS.ts`: Static ES imports of `branesti.baked.json` and `elevation.baked.json` (works offline under `file://`), building occupancy filtering, and landmark resolution.
  - `ElevationModel.ts`: Bilinear DEM sampler with lakebed carving and pedestrian bridge deck overrides.
  - `fallbackBranesti.ts`: Procedural fallback map used if baked data is absent.
- **`src/world/`**
  - `TerrainBuilder.ts`, `RoadAndRailwayBuilder.ts`, `BranestiArchitecture.ts`, `StreetFurniture.ts`, `ForestBuilder.ts`, `LandmarksBuilder.ts`, `CordonBuilder.ts`, `DaciaLoganBuilder.ts`, `HumanoidRig.ts`, `AtmosphereFX.ts`, `WorldInteractables.ts`.
  - `InteriorKit.ts` & `InteriorManager.ts`: Portal interiors placed at `y = -1000` (6 landmarks and 26 enterable houses across 8 distinct interior themes).
  - `SewerNetwork.ts`: Underground sewer grid at `y = -300` aligned with surface streets, with 28 manholes and the eastern outfall.
  - `CollisionSystem.ts` & `NavGrid.ts`: Custom spatial-hash capsule collision and bounded A* navigation grid.
- **`src/player/` & `src/items/`**
  - `FirstPersonController.ts`, `FirstPersonHands.ts`, `FlashlightSystem.ts`, `WeaponSystem.ts` (9mm Pistol, 12G Shotgun, 5.56 AR), `VehicleController.ts` (drivable Dacia Logan `IF 07 BRN`), `HandheldCameraSystem.ts` (3D DSLR + IR + xenon flash), `VitalsSystem.ts`, `InventorySystem.ts`, `InteractionSystem.ts`, `ItemDatabase.ts`, `LootSystem.ts`, `WardSystem.ts`, `CraftingSystem.ts`.
- **`src/time/`, `src/gameplay/`, `src/audio/`, `src/ui/`**
  - `SurvivalClock.ts`, `TimeWeatherSystem.ts`, `ZoneDetector.ts`, `Perception.ts`, `HidingSystem.ts`, `HorrorDirector.ts`, creatures (`PandarAI`, `SmilerAI`, `RevenantAI`, `IeleSystem`, `PricoliciAI`), `WorldEventSystem.ts`, `JumpscareSystem.ts`, `TrainEvent.ts`, `HorrorEvents.ts`, `UpgradeSystem.ts`, `HomeBaseSystem.ts`, `NpcSystem.ts`, `MissionDirector.ts`, law systems (`AlertSystem`, `StrikeSystem`, `PoliceAI`, `CheckpointSystem`, `ArrestSequence`, `RaidSequence`), `DossierManager.ts`, `EndingManager.ts`, `RupturaSequence.ts`, `CinematicDirector.ts`, procedural Web Audio (`SpatialAudioEngine`, `SfxSynth`, `AdaptiveMusic`), and DOM/Canvas UI (`src/ui/*`).
- **`electron/`**
  - `main.cjs` & `preload.cjs`: Fullscreen desktop shell loading `dist/index.html`, exposing `window.desktopAPI` for safe Desktop PNG exports (`Desktop/Branesti_Poze/`) and JSON save mirroring.
