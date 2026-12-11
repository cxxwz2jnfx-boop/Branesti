# BRANESTI: ZILE SUPRAVIETUITE — AUDIT & HANDOFF

## 1. SNAPSHOT
- **Commands**: `npm run dev` (Vite), `npm run build` (`check:strings`+`tsc --noEmit`+`vite build`), `npm run preview`, `npm test` (Vitest 10/10), `npm run bake` (OSM+DEM), `npm run app` (Vite+Electron), `npm run build:desktop` (NSIS+dir in `release/`).
- **Versions**: Node `v24.10.0`, Vite `6.4.6`, TypeScript `5.9.3`, Three `0.170.0`, postprocessing `6.36.6`, Electron `33.4.11` (Vitest `2.1.9`, electron-builder `25.1.8`).
- **Build**: `npx tsc --noEmit` exit `0`; `npm run build` exit `0` (`check-strings OK: 121 files, 0 diacritics, 0 English leaks`, `1.75s`). **`dist/`**: 6 files, `1.85 MB` (`1,936,732 B`; main JS `1,291 KB`, three `521 KB`, post `69 KB`, CSS `44 KB`).
- **Codebase (131 files, 43,972 LOC)**:

|Folder|F/LOC|Folder|F/LOC|Folder|F/LOC|
|---|---:|---|---:|---|---:|
|(root)|4/141|src/core|12/5,816|src/player|10/4,365|
|electron|2/153|src/gameplay|29/5,934|src/time|2/476|
|qa|2/900|src/gis|3/1,399|src/ui|26/9,341|
|scripts|4/870|src/items|4/869|src/world|16/9,032|
|src/audio|3/899|src/materials|8/2,116|tests|1/268|
|src/config|4/1,356|src (main)|1/37|**TOTAL**|**131/43,972**|

## 2. THE GAME TODAY
Premise: You are trapped in quarantined Branesti, Ilfov during a permanent nocturnal eclipse after a RO-ALERT lockdown.
Flow: First boot opens 3D Character Creator, then Main Menu (`Infinite` default, `Campaign` 7-day hardcore, `Explore`). Start triggers GPU warmup, RO-ALERT modal, `ZIUA 1` card, and spawns you at `21:00` in Parcul Branesti beside Dacia Logan `IF 07 BRN` and NPC Tanasescu David.
Time: `6 min` real = `24h` in-game (`5/6/7/10/20m` setting); phases/CL/dread advance, but lighting stays locked in perpetual night (`nightFactor 0.86–1.00`, even at `13:00`).
Gameplay: Explore 0.44x OSM Branesti on foot or by Dacia Logan, scavenge/buy items (Lei), enter 26 Safe Houses + 5 landmarks + 28 sewer manholes, ward windows, sleep in beds to save, claim a Home Base (40-slot Vault), upgrade gear Lv.1–5, smoke/drink, run 4 timed Special Events, talk to 22 NPCs/contrabandists, shoot or ram enemies/police/NPCs (blood FX + Wanted), and evade 5 monster types + Romanian Police.
Win/Lose: Gather 7 *Dosarul Pustnicu* clues and escape via DN3 barrier or Sewer Outfall (*Truth*/*Blind*), OR hit 60 Trust for *Police*/*Friends*/*Ritual* phone endings. Lose on 0 HP, 3rd arrest strike, or Day 8 `00:00` lethal Ruptura in `Campaign` (`Infinite` survives via 90s storm).

## 3. FEATURE MATRIX

|System|Status|Files|Missing / Broken|
|---|---|---|---|
|Main Menu|DONE-VERIFIED|`ui/MainMenu.ts`|Live 3D cams, 3 slots, modes/diffs work.|
|Settings UI|PARTIAL|`ui/SettingsUI.ts`,`core/SettingsManager.ts`|Dead `drawDistance` & `rest` keybind; fake SSAO/DoF; FXAA breaks shaders (§5).|
|Quality Presets|PARTIAL|`core/SettingsManager.ts`,`core/PostProcessing.ts`|Mutates settings; `drawDistance` no-op; Med/High pick broken FXAA.|
|Lens Filters (4)|PARTIAL|`materials/LensFilters.ts`,`core/PostProcessing.ts`|Standard/DSLR35/Bodycam/VHS overwritten when `antiAliasing='fxaa'` (default); work on Off/MSAA.|
|HUD + Minimap|DONE-VERIFIED|`ui/HUD.ts`,`ui/MinimapHUD.ts`|Minimalist bars, 9-slot Minecraft hotbar, heading-up radar, 3D waypoints.|
|Day Clock|PARTIAL|`time/SurvivalClock.ts`,`time/TimeWeatherSystem.ts`|Phases/CL/dread work; `06:30` shift empty stub; daylight disabled (perpetual night).|
|Day Cards|DONE-VERIFIED|`ui/DayTransitionOverlay.ts`|`ZIUA N` & dawn cards fire on start/rollovers.|
|RO-ALERT|DONE-VERIFIED|`ui/RoAlertModal.ts`|Emergency modal + alarm tone on new run.|
|Day 8 Shatter|DONE-VERIFIED|`gameplay/RupturaSequence.ts`,`ui/RupturaShatterOverlay.ts`|42 shards + blackout work; held right-hand item stays visible (`15_day8_shatter`).|
|Police-Raid Cin.|DONE-VERIFIED|`gameplay/CinematicDirector.ts`|2 Dacia vans, strobes, megaphone, drop; held hand visible (`16_police_raid`).|
|Entity-Ambush Cin.|DONE-VERIFIED|`gameplay/CinematicDirector.ts`|Blackout, Pandar charge, shake, crack; held hand visible; mild crimson sky (`17_entity_ambush`).|
|Stalker AI (5)|PARTIAL|`gameplay/creatures/*.ts`,`gameplay/HorrorDirector.ts`|Stalk/blackout/flash-stun/camp/combat work; **zero A* pathfinding** (clips through walls).|
|Flashlight|DONE-VERIFIED|`player/FlashlightSystem.ts`|`[F]` beam/battery/upgrades work; left-hand mesh intentionally hidden.|
|DSLR Raise/Zoom|DONE-VERIFIED|`player/HandheldCameraSystem.ts`|`[B]` 3D DSLR+LCD+barrel; RMB aim; wheel 24–120mm (1–4.5x).|
|DSLR IR Vision|PARTIAL|`materials/NightVisionShader.ts`,`core/PostProcessing.ts`|`[N]` toggles HUD+PointLight, **green IR post-shader erased by FXAA** (`13_ir_mode`).|
|DSLR Flash Stun|DONE-VERIFIED|`player/HandheldCameraSystem.ts`,`creatures/PandarAI.ts`|120ms xenon flash stuns Pandar 3.5s, Smiler 1.5s, breaks Iele (`14_photo_review`).|
|DSLR Capture/Rev|DONE-VERIFIED|`ui/PhotoFullscreenModal.ts`|Full-res PNG, AF lock, EXIF strip toggle, `[S]` save.|
|DSLR Desktop Save|DONE-VERIFIED|`electron/main.cjs`,`ui/PhotoFullscreenModal.ts`|Electron writes `Desktop/Branesti_Poze/`; browser `<a download>` (label still says Desktop).|
|DSLR Gallery|DONE-VERIFIED|`ui/PhotoGalleryUI.ts`|`[P]` grid, batch save, open-folder; RAM-only (lost on reload).|
|Dossier / Clues|DONE-VERIFIED|`gameplay/DossierManager.ts`,`gameplay/DossierData.ts`|7 clues via interact/photo; Clue 7 reveals manholes; Canton corkboard.|
|Phone|DONE-VERIFIED|`ui/SmartphoneUI.ts`,`ui/FullMapUI.ts`|`[Tab]` GPS/112-calls/dossier/gallery; `[M]` full map + pin.|
|Car `IF 07 BRN`|DONE-VERIFIED|`player/VehicleController.ts`,`world/DaciaLoganBuilder.ts`|Physics, steering, cockpit/chase, ramming, swinging door dismount.|
|Free-Roam Mode|DONE-VERIFIED|`config/GameRules.ts`,`ui/MainMenu.ts`|Toggles creatures/police, infinite battery, all landmarks; no free time-slider.|
|LM1 Parcul Bran.|DONE-VERIFIED|`world/LandmarksBuilder.ts`|Gazebo, sign, lamps, benches, car, David, generator/safe.|
|LM2 Zona Liceelor|PARTIAL|`world/LandmarksBuilder.ts`|Campus/signs/interior OK; green court clips slope (`06_licee`).|
|LM3 Primaria|PARTIAL|`world/LandmarksBuilder.ts`|Facade/flags/Avizier/interior OK; **bush clips portico** (`07_primarie`).|
|LM4 Magazin Mixt|PARTIAL|`world/LandmarksBuilder.ts`,`world/InteriorKit.ts`|Storefront/cooler/ORAR R458/3-aisle interior OK; roof sign top line blank (`08_magazin`).|
|LM5 Halta CFR|PARTIAL|`world/LandmarksBuilder.ts`|Walkable platform, tracks, barriers, Connect-R; plain white shelter, nearby tent clips tree (`09_halta`).|
|LM6 Pod & Lac|PARTIAL|`world/LandmarksBuilder.ts`,`materials/WaterShader.ts`|Bridge, swaying lamps, IR Clue 6, Iele; dark lake blends into bank (`10_pod_lac`).|
|LM7 Canton Silvic|PARTIAL|`world/LandmarksBuilder.ts`|Cabin, sign, safe interior+corkboard+hatch; **sits in bare grass field** (`11_canton`).|
|Street Plates/Signs|DONE-VERIFIED|`world/StreetFurniture.ts`|55 OSM intersection plates, entry/exit, DN3 boards, CFR cross.|
|Train Event|DONE-VERIFIED|`gameplay/TrainEvent.ts`|4-car CFR day train + `00:00` green Ghost Train w/ silhouettes & barriers.|
|Weather|DONE-VERIFIED|`time/TimeWeatherSystem.ts`|6 states, rain streaks, lightning/thunder, rain noise dampening.|
|Audio Engine|PARTIAL|`audio/SpatialAudioEngine.ts`,`SfxSynth.ts`,`AdaptiveMusic.ts`|100% Web Audio synth + 850Hz indoor lowpass; gain distance only (**no 3D `PannerNode`**).|
|Electron Package|PARTIAL|`electron/main.cjs`,`preload.cjs`,`package.json`|Working 85MB NSIS `.exe`; `saveGameJson` write-only 1 file for 3 slots; no CSP.|

## 4. WORLD FIDELITY
- **Data source**: Offline baked JSON (`src/gis/data/branesti.baked.json`, Overpass+Nominatim `2026-12-11`; `elevation.baked.json`, Open-Meteo Copernicus DEM 30×30, 52–90m). Zero runtime Overpass calls; `usingFallbackOsm:false`, `usingRealDem:true`.
- **Origin & BBox**: `44.46358°N, 26.334827°E` (Primaria); bbox `[44.44517, 26.31298, 44.47683, 26.35704]` (`1300m` raw scaled `0.44x` → `460m` playable half-extent).
- **Counts**: Raw OSM `455` roads / `79` named streets / `2,634` buildings / `50` POIs. Runtime: **`363` roads**, **`79` named streets**, **`285` buildings** (capped), **`31` enterable interiors** (`26` houses + `5` landmarks), **`28` manholes**.
- **Street names**: All 79 real OSM Branesti names (*Bd. Ion C. Bratianu*, *Calea Bucuresti*, *Str. Garii*, *Drumul pe Malul Lacului*, *Str. Padurii*), ASCII-normalized; 0 invented.
- **Landmarks (exists / recognizability 1–5)**: Parc Yes **4/5**; Licee Yes **3.5/5**; Primaria Yes **4/5**; Magazin Yes **4/5**; Halta Yes **2.5/5**; Pod & Lac Yes **2.5/5**; Canton Yes **2/5**.
- **Geometry flaws**: Bush inside Primaria portico (`07_primarie`); Licee court clips sloped ground (`06_licee`); Magazin roof sign top title missing (`08_magazin`); Halta hobo tent clips tree (`09_halta`); flat `y=-0.5` horizon skirt creates pale fog band (`03_dn3_day`,`11_canton`).

## 5. SETTINGS REALITY CHECK
- **Works**: `fullscreen`, `renderScale` (0.5–1.5x DPR), `shadowQuality` (0–4096), `vegetationDensity` (50/78/100% forest instances), `volumetricFog` (fog+cone scale), `fov` (60–110°), `showFps`, `headBob`, `defaultExifStamp`, `masterVolume`/`sfxVolume`/`ambienceVolume`, `dayLengthMin`, `pauseInQuickMenus`, `mouseSensitivity`, `invertY`, 22/23 keybinds.
- **Partial / Fake**: `bloom`, `lensProfile`, `filmGrain`, `chromaticAberration`, `vignette` work ONLY when AA≠FXAA; `ssao` is gamma contrast (`pow(col,1.08)`), not SSAO; `depthOfField` is radial edge blur, not depth-based; `antiAliasing='fxaa'` overwrites preceding post-effects in same `EffectPass`.
- **Dead toggles**: (1) `drawDistance` — `Engine.ts:906` does `Math.max(s.drawDistance+600, 2600)` (always `2600m`); (2) `keybinds.rest` (`KeyT`) — never read (`KeyT` hardcoded to Phone Calls); (3) `qualityPreset` — only indirectly drives streetlight count (6–12) via preset apply.

## 6. PERFORMANCE AND STABILITY
Measured in Chromium (`1280×720`, `dist/` via HTTP, `high` preset, 100Hz):

|Scene|FPS Avg|FPS Min|P5 FPS|Draw Calls|Triangles|JS Heap|
|---|---:|---:|---:|---:|---:|---:|
|DN3 Day (`13:13`)|100.3|98.0|99.0|1,241|232,922|77.3 MB|
|Park Night (`21:43`)|100.2|93.5|99.0|480|203,221|78.2 MB|
|Forest Night (`23:01`)|100.2|98.0|99.0|131|176,081|70.7 MB|

- **5-min soak (301s, 10 zones+interiors)**: Used heap `75.19`→`70.61–76.24`→`75.58 MB` (`+0.39 MB`, **no leak**); total `90.3–92.1 MB`; FPS `95–100`; draw calls peaked **`1,457`** (non-instanced NPCs/cars/camps).
- **Stability**: `0` console errors, `0` crashes. **3 unique warnings**: `THREE.Material` undefined `map` & `bumpMap`; Electron dev CSP missing.
- **Pointer lock**: Fails without user gesture (`NotAllowedError`); `UIStateMachine` shows click-to-resume cleanly and maps Esc-unlock straight to Pause Menu.

## 7. ARCHITECTURE CONTRACTS
```ts
// src/core/Engine.ts
export class Engine { constructor(canvas:HTMLCanvasElement, uiRoot:HTMLElement); init(onProgress?:(pct:number,txt:string)=>void):Promise<void>; startNewGame(mode:GameModeId, diff:DifficultyId, exploreOpts?:{creaturesEnabled:boolean;policeEnabled:boolean}, skipIntro?:boolean, slot?:number):void; saveCurrentGame():void; dispose():void; }
// src/core/EventBus.ts (39 events)
export class EventBus { on<K extends keyof GameEventMap>(e:K, fn:(p:GameEventMap[K])=>void):()=>void; off<K extends keyof GameEventMap>(e:K, fn:(p:GameEventMap[K])=>void):void; emit<K extends keyof GameEventMap>(e:K, p:GameEventMap[K]):void; clear():void; }
// Events: dayStarted,duskStarted,nightStarted,dawnStarted,midnight,morning,phaseChanged,weatherChanged,rupturaDue,rupturaEnded,zoneChanged,interiorChanged,manholeUsed,noiseEmitted,sfxTrigger,subtitle,toast,playerDamaged,playerDied,playerFainted,vitalsChanged,inventoryChanged,wardChanged,siegeStarted,siegeBreached,cameraToggled,cameraAimChanged,cameraFlashFired,photoCaptured,alertChanged,strikeChanged,playerArrested,policeEngagedCreature,pandarProximity,clueCollected,escapeTriggered,gameEnded,settingsChanged,uiStateChanged.
// src/gis/ElevationModel.ts
export class ElevationModel { get isUsingRealDem():boolean; setWaterPolygons(p:[number,number][][]):void; registerBridge(b:BridgeZone):void; isPointInWater(x:number,z:number):boolean; getHeight(x:number,z:number):number; getWalkableHeight(x:number,z:number):number; getSlopeNormal(x:number,z:number):[number,number,number]; }
// src/world/CollisionSystem.ts (16m spatial hash)
export class CollisionSystem { addBox(id,minX,maxX,minY,maxY,minZ,maxZ,layer?,intId?):void; addCylinder(id,x,z,r,minY,maxY,layer?,intId?):void; addPolygon(id,pts,minY,maxY,layer?,intId?):void; removeById(id):void; queryNear(x,z,r):Collider[]; resolveCapsuleMove(px,pz,tx,tz,fy,h,r,layer,intId?):{x:number;z:number;collided:boolean}; hasLineOfSight2D(x0,z0,x1,z1,layer?):boolean; }
```
- **Constants**: `src/config/Constants.ts` (`CONSTANTS`, `computeCordonLevel`, `isRupturaDay`, `computeDread`), `GameRules.ts`, `Palette.ts`, `Strings_RO.ts`.
- **Extend**: *System* → instantiate in `Engine.init()`, mount `.group`, tick in `loop()`, dispose in `dispose()`. *Creature* → add `src/gameplay/creatures/`, wire into `HorrorDirector` (`shootRay`, `applyVehicleRamming`, `collectCameraCandidates`, spawns). *Item* → `ItemDatabase.ts`, `ItemIcons.ts`, `LootSystem.ts`/`ShopUI.ts`, `Engine.useItem()`.

## 8. TOP 25 BUGS AND TECH DEBT

|#|Sev|Issue, Repro & File|
|---|---|---|
|1|CRIT|FXAA erases IR Vision, Bloom & Lens Filters: default `fxaa` in same `EffectPass` overwrites boosted pixels w/ raw `inputBuffer` (`13_ir_mode`). `core/PostProcessing.ts:76-85`|
|2|CRIT|All AI ignores walls: `NavGrid.findPath()` never called; creatures/police walk through buildings. `world/NavGrid.ts`,`gameplay/creatures/*.ts`,`law/PoliceAI.ts`|
|3|HIGH|2/3 crafting recipes uncraftable: `carpa`,`baterie_uzata`,`conserva_goala` dropped `0` times in loot/crates. `items/CraftingSystem.ts:10-26`,`items/LootSystem.ts`|
|4|HIGH|Perpetual night breaks daytime: `dayAmount=rawDay*0.14` locks `13:00` to starry night (`03_dn3_day`). `time/TimeWeatherSystem.ts:150`|
|5|HIGH|Dead `drawDistance` setting: `Math.max(s.drawDistance+600,2600)` always `2600`. `core/Engine.ts:906`|
|6|HIGH|1,241–1,457 town draw calls: 22 multi-mesh NPCs, 26 Logans, 5 camps not instanced. `world/StreetFurniture.ts`,`HumanoidRig.ts`|
|7|HIGH|`Engine.ts` god-object (3,966 LOC) mixes loop, combat, UI, saves & QA. `core/Engine.ts`|
|8|MED|Dead `rest` keybind (`KeyT`): rebindable in UI, never read; `KeyT` hardcoded to Phone Calls. `core/Engine.ts:2111`|
|9|MED|Electron save write-only & single-file: overwrites 1 `branesti_save_v2.json` across 3 slots, never loaded. `core/SaveManager.ts:115`,`electron/main.cjs:115`|
|10|MED|Cantonul Silvic sits in bare field: 520-tree cap & 16m grid starve Padurea Pustnicu (`11_canton`). `world/ForestBuilder.ts:69-88`|
|11|MED|Bush clips inside Primaria portico (`07_primarie`). `world/StreetFurniture.ts`|
|12|MED|Magazin Mixt roof sign top title invisible (`08_magazin`). `world/LandmarksBuilder.ts:721`|
|13|MED|Held right hand visible during Day 8 cinematics (`15_day8_shatter`,`16_police_raid`). `core/Engine.ts:2592`|
|14|MED|Fake SSAO (gamma curve) & DoF (radial edge blur, no depth). `materials/LensFilters.ts:69-105`|
|15|MED|`HidingSystem` bus shelter coords stale vs rebuilt shelter. `gameplay/HidingSystem.ts:14`|
|16|MED|Alert-4 `RaidSequence` only loops siren audio; no interior/sewer sweep. `gameplay/law/RaidSequence.ts:17`|
|17|MED|No 3D stereo `PannerNode` audio (mono gain attenuation only). `audio/SpatialAudioEngine.ts:37`|
|18|LOW|Undefined `map`/`bumpMap` Three.js console warnings. `materials/StylizedPalette.ts`|
|19|LOW|Missing CSP meta triggers Electron dev security warning. `index.html`|
|20|LOW|Zona Liceelor court plane clips grass slope (`06_licee`). `world/LandmarksBuilder.ts:396`|
|21|LOW|Halta hobo tent overlaps roadside tree (`09_halta`). `world/StreetFurniture.ts`|
|22|LOW|DSLR gallery photos RAM-only (lost on reload). `player/HandheldCameraSystem.ts:39`|
|23|LOW|Browser photo review button still says "Salveaza pe Desktop". `ui/PhotoFullscreenModal.ts:57`|
|24|LOW|`06:30 Schimbul de Dimineata` is an empty no-op. `time/SurvivalClock.ts:138`|
|25|LOW|Romanian strings hardcoded outside `Strings_RO.ts`. `core/Engine.ts`,`src/ui/*.ts`|

## 9. DEVIATIONS
- **No diacritics**: Spec required `ă â î ș ț`; user requested plain ASCII (`a i s t`), enforced by `check-strings.mjs`.
- **Perpetual night & 6m days**: Replaced 16:00 sunlit cycle & 20m day with 21:00 start, eclipse lighting & 6m days.
- **0.44x compact scale**: Shrunk 2km map to 460m half-extent, capped 285/2,634 OSM buildings, dropped runtime Overpass & 2-LOD billboards for FPS.
- **Firearms, blood, substances & real names**: Spec forbade gore, guns & real names; user added 3 upgradeable guns, blood FX on shooting/ramming, 22 real-name NPCs/contrabandists, Connect-R weed/cigarettes/beer, hobo camps, 40-slot Vault, Character Creator & 19 Achievements.
- **Controls/cuts**: 9-slot Minecraft hotbar, hidden left-hand flashlight, `T`=112 calls; omitted 2nd Pandar, Alert-4 heli, planar water, true SSAO/DoF.

## 10. FILE MAP
- `electron/main.cjs` (140) window/IPC
- `electron/preload.cjs` (13) desktopAPI
- `index.html` (28) shell
- `package.json` (66) scripts/builder
- `tsconfig.json` (22) TS config
- `vite.config.ts` (25) Vite chunks
- `qa/run-qa.cjs` (593) QA suite
- `qa/playtest-e2e.cjs` (307) legacy E2E
- `scripts/bake-osm.mjs` (614) OSM baker
- `scripts/bake-elevation.mjs` (150) DEM baker
- `scripts/check-strings.mjs` (84) ASCII guard
- `scripts/launch-electron.mjs` (22) Electron launcher
- `tests/core.test.ts` (268) 10 unit tests
- `src/main.ts` (37) bootstrap
- `src/audio/AdaptiveMusic.ts` (326) drone/rain/heartbeat
- `src/audio/SfxSynth.ts` (456) 35+ SFX synths
- `src/audio/SpatialAudioEngine.ts` (117) WebAudio bus/lowpass
- `src/config/Constants.ts` (204) rules/formulas
- `src/config/GameRules.ts` (128) modes/difficulties
- `src/config/Palette.ts` (73) hex palette
- `src/config/Strings_RO.ts` (951) RO strings
- `src/core/AchievementManager.ts` (298) 19 achievements
- `src/core/Engine.ts` (3966) main orchestrator
- `src/core/EventBus.ts` (136) typed pub/sub
- `src/core/InputManager.ts` (163) input/rebind
- `src/core/PlayerProfileManager.ts` (187) avatar profile
- `src/core/Pools.ts` (168) lamp light pool
- `src/core/PostProcessing.ts` (115) EffectComposer
- `src/core/QAHooks.ts` (102) QA console API
- `src/core/Random.ts` (46) Mulberry32 PRNG
- `src/core/SaveManager.ts` (156) 3-slot saves
- `src/core/SettingsManager.ts` (286) PC settings
- `src/core/UIStateMachine.ts` (193) pointer lock/states
- `src/gameplay/BloodSplatterFX.ts` (174) blood FX
- `src/gameplay/CinematicDirector.ts` (201) Day8 finales
- `src/gameplay/DossierData.ts` (74) 7 clue defs
- `src/gameplay/DossierManager.ts` (88) clue tracker
- `src/gameplay/EndingManager.ts` (35) escape endings
- `src/gameplay/HidingSystem.ts` (58) stealth spots
- `src/gameplay/HomeBaseSystem.ts` (130) Home/40-slot vault
- `src/gameplay/HorrorDirector.ts` (525) pacing/spawns/combat
- `src/gameplay/HorrorEvents.ts` (81) micro-beats
- `src/gameplay/JumpscareSystem.ts` (180) jumpscares
- `src/gameplay/MissionDirector.ts` (136) story waypoints
- `src/gameplay/NpcSystem.ts` (967) 22 NPCs/contraband
- `src/gameplay/Perception.ts` (96) sight/hearing
- `src/gameplay/RupturaSequence.ts` (123) Day8 shatter
- `src/gameplay/TrainEvent.ts` (162) CFR/ghost train
- `src/gameplay/UpgradeSystem.ts` (119) Lv1-5 upgrades
- `src/gameplay/WorldEventSystem.ts` (869) 4 Special Events
- `src/gameplay/ZoneDetector.ts` (87) zone resolver
- `src/gameplay/creatures/IeleSystem.ts` (105) lake spirits
- `src/gameplay/creatures/PandarAI.ts` (245) apex stalker
- `src/gameplay/creatures/PricoliciAI.ts` (189) hound packs
- `src/gameplay/creatures/RevenantAI.ts` (173) hearing Strigoi
- `src/gameplay/creatures/SmilerAI.ts` (192) Cei de Afara
- `src/gameplay/law/AlertSystem.ts` (75) 0-100 heat
- `src/gameplay/law/ArrestSequence.ts` (88) arrest/release
- `src/gameplay/law/CheckpointSystem.ts` (62) DN3 cordon
- `src/gameplay/law/PoliceAI.ts` (620) patrols/112/Wanted
- `src/gameplay/law/RaidSequence.ts` (29) Alert4 siren stub
- `src/gameplay/law/StrikeSystem.ts` (51) 3-strike tracker
- `src/gis/BranestiGIS.ts` (919) OSM/0.44x/occGrid
- `src/gis/ElevationModel.ts` (260) DEM/bridges/water
- `src/gis/fallbackBranesti.ts` (220) fallback map
- `src/items/CraftingSystem.ts` (56) 3 recipes
- `src/items/ItemDatabase.ts` (435) item defs
- `src/items/LootSystem.ts` (289) world pickups
- `src/items/WardSystem.ts` (89) house wards
- `src/materials/LensFilters.ts` (196) lens/high/drunk
- `src/materials/NightVisionShader.ts` (67) IR shader
- `src/materials/ProceduralTextures.ts` (776) canvas textures
- `src/materials/SkyAndFog.ts` (151) sky dome
- `src/materials/StylizedPalette.ts` (590) shared materials
- `src/materials/VolumetricBeamShader.ts` (43) lamp cones
- `src/materials/WaterShader.ts` (242) lake Fresnel
- `src/materials/WindFoliageShader.ts` (51) wind sway
- `src/player/ConsumableHandFX.ts` (659) smoke/beer FX
- `src/player/FirstPersonController.ts` (282) FPS movement
- `src/player/FirstPersonHands.ts` (344) held items
- `src/player/FlashlightSystem.ts` (129) `[F]` beam
- `src/player/HandheldCameraSystem.ts` (566) 3D DSLR/IR/flash
- `src/player/InteractionSystem.ts` (485) `[E]` prompts
- `src/player/InventorySystem.ts` (269) backpack/9-bar
- `src/player/VehicleController.ts` (844) Logan physics
- `src/player/VitalsSystem.ts` (212) HP/sanity/hunger
- `src/player/WeaponSystem.ts` (575) 3 guns/recoil/ADS
- `src/time/SurvivalClock.ts` (206) clock/CL/Ruptura
- `src/time/TimeWeatherSystem.ts` (270) night/weather/rain
- `src/ui/CameraViewfinderUI.ts` (109) viewfinder HUD
- `src/ui/CharacterCreatorUI.ts` (494) 3D avatar UI
- `src/ui/DayTransitionOverlay.ts` (68) day/dawn cards
- `src/ui/DossierBoardUI.ts` (76) corkboard
- `src/ui/EndScreens.ts` (113) end screens
- `src/ui/FullMapUI.ts` (700) `[M]` full map
- `src/ui/GuideUI.ts` (101) `[H]` guide
- `src/ui/HUD.ts` (535) minimalist HUD
- `src/ui/InventoryUI.ts` (670) Minecraft UI
- `src/ui/ItemIcons.ts` (75) SVG icons
- `src/ui/KeypadUI.ts` (154) safe keypad
- `src/ui/MainMenu.ts` (392) title screen
- `src/ui/MinimapHUD.ts` (515) rotating radar
- `src/ui/NoteReaderUI.ts` (58) note reader
- `src/ui/PauseMenu.ts` (74) Esc pause
- `src/ui/PhotoFullscreenModal.ts` (207) photo review/export
- `src/ui/PhotoGalleryUI.ts` (109) `[P]` gallery
- `src/ui/RoAlertModal.ts` (48) RO-ALERT
- `src/ui/RupturaShatterOverlay.ts` (222) glass shards
- `src/ui/SettingsUI.ts` (373) 3-tab settings
- `src/ui/ShopUI.ts` (326) vendor shops
- `src/ui/SmartphoneUI.ts` (685) `[Tab]` phone
- `src/ui/styles.css` (3022) UI styles
- `src/ui/SubtitleSystem.ts` (38) subtitles
- `src/ui/Toasts.ts` (26) toasts
- `src/ui/VaultUI.ts` (151) Home Vault
- `src/world/AtmosphereFX.ts` (258) mist/fireflies
- `src/world/BranestiArchitecture.ts` (592) 285 houses
- `src/world/CollisionSystem.ts` (401) 16m hash collider
- `src/world/CordonBuilder.ts` (186) checkpoints/vans
- `src/world/DaciaLoganBuilder.ts` (385) Logan 3D mesh
- `src/world/ForestBuilder.ts` (388) instanced forest
- `src/world/HumanoidRig.ts` (1233) articulated rigs
- `src/world/InteriorKit.ts` (992) 8 house/5 LM cells
- `src/world/InteriorManager.ts` (318) portal fades
- `src/world/LandmarksBuilder.ts` (1297) 7 landmarks+extras
- `src/world/NavGrid.ts` (234) unused A* grid
- `src/world/RoadAndRailwayBuilder.ts` (594) OSM roads/rails
- `src/world/SewerNetwork.ts` (379) tunnels/28 manholes
- `src/world/StreetFurniture.ts` (1025) poles/signs/cars/camps
- `src/world/TerrainBuilder.ts` (155) heightfield/skirt
- `src/world/WorldInteractables.ts` (595) generators/safes/crates

## 11. QA HOOKS
No URL params. Console global `window.__BRANESTI_QA__` (`src/core/QAHooks.ts`):
- `startPlayableRun('infinite'|'campaign'|'explore')`, `setTime(day,hour)`, `setWeather('senin'|'innorat'|'ceata'|'ploaie'|'furtuna'|'ceata_rosie')`, `setBlackoutNightTest(bool)`
- `teleport(x,z,yaw?,pitch?)`, `teleportToLandmark(id,offX?,offZ?,lookAt?)`, `teleportToNpc(id)`, `teleportToOfficer(i?)`, `teleportToHoboCamp(i?)`, `teleportToHouseDoor(i?)`, `enterFirstSafeHouse()`, `enterSafeHouseByIndex(i)`, `enterMagazinMixt()`, `enterPoliceStationTest()`, `exitInterior()`
- `setCameraView(eq,aim,ir?,zoom?)`, `captureTestPhoto()`, `spawnPandarInFront(d?)`, `triggerRuptura('police'|'entity'|'infinite')`, `giveWeaponsTest(w?)`, `triggerWantedTest(d?)`, `triggerBloodBurstTest()`, `spawnSpecialEvent(k?)`, `teleportToSpecialEvent()`
- `openSettings(tab?)`, `openInventory()`, `openFullMapTest()`, `openShopTest(v,name?)`, `enterCar('cockpit'|'chase')`, `exitCar()`, `runFullInteractionStressTest()`, `getMetrics()`. Debug HUD: `F3`.

## 12. YOUR PRIORITIES
1. Move `FXAAEffect` to its own `EffectPass` (**0.5h**) — fixes IR Vision, Bloom & all 4 Lens Filters.
2. Wire `NavGrid.findPath()` into Pandar, creatures & PoliceAI (**4h**) — stops wall-clipping AI.
3. Restore crafting ingredients or update `CraftingSystem` recipes (**1h**).
4. Fix `drawDistance` clamp & dead `rest` keybind (**1h**).
5. Instance/merge parked Logans, hobo camps & distant NPCs (**4h**) — cuts draw calls from `1,457` to `<300`.
6. Densify forest around Cantonul Silvic + fix Primaria bush & Magazin roof sign (**2.5h**).
7. Hide held hand/weapon when `uiState === 'cinematic'` (**0.5h**).
8. Fix Electron per-slot disk save/load & add `index.html` CSP (**2h**).
9. Restore optional true daylight curve for 06:00–19:00 (**2h**).
10. Split `Engine.ts` (3,966 LOC) into focused controllers (**6h**).

## 13. SCREENSHOTS
All 17 captured live from `dist/` in Chromium (`1280×720`) in `qa/screenshots/`:
`01_menu.png`, `02_settings.png`, `03_dn3_day.png`, `04_dn3_night.png`, `05_park.png`, `06_licee.png`, `07_primarie.png`, `08_magazin.png`, `09_halta.png`, `10_pod_lac.png`, `11_canton.png`, `12_viewfinder.png`, `13_ir_mode.png`, `14_photo_review.png`, `15_day8_shatter.png`, `16_police_raid.png`, `17_entity_ambush.png`.
