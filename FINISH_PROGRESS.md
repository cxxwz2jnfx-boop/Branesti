# FINISH v3 — Live Execution Progress

## Baseline
- **Start Tag**: `pre-finish-v3` (`72e27cc`)
- **Baseline Checks**: `npx tsc --noEmit` exit 0; `npm test` 10/10 passed; `npm run build` exit 0 (`1.85 MB` dist); `17` baseline screenshots copied to `qa/baseline/`.
- **Rule**: All P0 across Phases 0–7 first, then P1, then P2. Every task verified in build + tests + running browser before commit (`phaseN: task`).

---

## Phase 0 — Baseline, QA Hooks, Removals, Defects (P0)
- [x] **[P0] 0.1** VERIFIED (`95fe0cb`) — Created `pre-finish-v3` tag (`72e27cc`), copied 17 baseline screenshots to `qa/baseline/`, verified green baseline (`tsc`, `vitest`, `build`)
- [x] **[P0] 0.2** VERIFIED (`a7ea769`) — Built `window.__QA__` (14 hooks, gated by `?qa=1` or dev server; stripped in prod) + documented in `docs/QA_HOOKS.md`
- [x] **[P0] 0.3** VERIFIED — Removed Day 8 Ruptura & Campaign mode completely (`RupturaSequence`, `RupturaShatterOverlay`, `ruptura_shatter`, strings, UI), added weekly `cordonEscalated` event + Campaign→Infinite save migration + anti-leftover unit test (12/12 pass, 0 browser errors)
- [x] **[P0] 0.4a** VERIFIED — Fixed PostProcessing multi-pass pipeline (`RenderPass -> HDR Bloom -> LensFilters/ToneMapping/IR -> isolated SMAA/FXAA pass`), made SMAA default, verified all 4 lens filters + IR pass under `off`/`smaa`/`fxaa`/`msaa` in Chromium (0 errors)
- [x] **[P0] 0.4b** VERIFIED — Fixed `drawDistance` (`camera.far`, dynamic sky dome/moon radius, fog density, terrain chunk culling, forest count), wired `rest` (`KeyT`) + `phoneCalls` (`KeyU`), non-destructive quality presets w/ preserved `Personalizat` snapshot, real `NormalPass` + `SSAOEffect` at High+, viewfinder-only DoF bokeh, zero-dead-settings/keybinds unit tests (14/14 pass, 0 browser errors)
- [x] **[P0] 0.4c** VERIFIED — Replaced permanent night with 4-phase Eclipse Cycle (`TOTALITATE`/`ZORI ROSII`/`PENUMBRA`/`INTUNECARE`, `eclipseFactor 0.35..1.0`, measured 8.48x luminance ratio 13:00 vs 23:00), migrated default day length to 24m (`12/18/24/36/48`) w/ pace-scaled battery/vitals, wired `06:30 Schimbul de Dimineata` shift event (16/16 tests pass, 0 browser errors)
- [x] **[P0] 0.5** VERIFIED — Produced `docs/AUDIT_V3.md` (<=600 words) with live Penumbra/Totalitate FPS/DC/tris/heap across DN3/Parc/Pod/Canton/Halta, OSM density audit (285 of 1,941 buildings rendered), 5/5 monster spawn check, 0 console errors, and 27 concrete visual/world defects

## Phase 1 — World (Branesti Condensat, Landmarks, Houses, Nature, Eclipse Sky) (P0)
- [x] **[P0] 1.1** VERIFIED — Implemented Branesti Condensat radial warp (`src/gis/Districts.ts`: 0.23 km2 core, max bearing err 10.7 deg, 2.42 min cross-town walk), unlocked >=650 real OSM + street-frontage infill buildings (91.1% DN3 frontage, <=12m median gap), defined 11 districts in `ZoneDetector`, added `scripts/measure-density.mjs` + NavGrid connectivity tests (17/17 pass, 0 browser errors)
- [x] **[P0] 1.2** VERIFIED — Rebuilt all 6 priority landmarks (`Halta CFR` canopy/timetable/semaphore, `Cantonul Silvic` + climbable 11m Fire-Watch Tower + 190 dense surround trees, `Pod & Lac` truss gantry bridge/pontoon/rowboat + animated dark-teal `WaterShader` + shoreline cattails, `Zona Liceelor` 2 campus wings + marked basketball court/hoops/bleachers, `Parcul Branesti` heritage lamps + legible safe/generator off benches, `Primaria` planters/kiosk & `Magazin Mixt` bracketed neon sign); fixed floating tree crowns & bridge-step radius (17/17 pass, 0 browser errors)
- [x] **[P0] 1.3** VERIFIED — Upgraded `BranestiArchitecture` to 10 district-biased Romanian house archetypes (balconies, pridvor verandas, dormers, rural blocks, side sheds, boarded quarantine houses), built `YardPropDressing` (14 instanced prop families / 40+ yard & quarantine variations across 8 slots/house), upgraded 26 Safe Houses with multi-room dividers, kitchenette/fridge/radiator/wall-art, switchable room lamp, functional Wardrobe hiding spot & 26 unique Romanian micro-stories (`InteriorStories.ts`), plus amber proximity rim highlight on interactables within 3.2m (17/17 pass, 0 browser errors)
- [x] **[P0] 1.4** VERIFIED — Rebuilt `ForestBuilder` with 5 distinct Carpathian tree silhouettes (Oak, Hornbeam, Pine, White-Barked Birch w/ autumn-gold crown, Dead tree), dense woodland around Cantonul (>=380 trees), swaying fern rosettes, mossy boulders, red-cap mushrooms & crossed wind-swaying grass blades; replaced lollipop street trees in `StreetFurniture`; upgraded `ProceduralTextures` (512x512 organic grass blades) & `TerrainBuilder` (5 biome tones) (17/17 pass, 0 browser errors)
- [x] **[P0] 1.5** VERIFIED — Built Black Eclipsed Sun disc + crimson-gold diamond-ring corona + animated radial volumetric god rays (High+) in `SkyAndFog.ts`, fixed asphalt to matte damp (`roughness: 0.56`), toned down Penumbra dust motes in `AtmosphereFX.ts`, verified 3.12x luminance ratio 13:00 vs 23:00 & iconic eclipse sky over Parcul Branesti (17/17 pass, 0 browser errors)

## Phase 2 — People, Animation, Vehicles (P0)
- [x] **[P0] 2.1** VERIFIED — Rebuilt `HumanoidRig.ts` as 7.5-head stylized Character Kit v2 (articulated upper/lower limbs, blinking eyelids, expressive brows, speech-animated mouth, 12 hair/hat styles, 16 garments, 6 skin tones, 4 body builds, 30m LOD detail culling slashing Pod draw calls to 281 DC & Parc to 648 DC); differentiated all 22 named NPCs unmistakably at 15m; updated Character Creator (6 skins, 12 hairs, 12 garments); redesigned FP gloved hand & copper-top AA battery/props (17/17 pass, 0 browser errors)
- [x] **[P0] 2.2** VERIFIED — Wired 21-state NPC skeletal animation machine into `NpcSystem.ts` & `PoliceAI.ts` (smoking drags, phone check, hobo campfire warm hands, shopkeeper tending, wave/point/talk gestures, police aim/patrol/shield), eclipse-clock routines (Penumbra strolls vs Totalitate retreat), >=2.0m personal spacing separation, 8m smooth look-at, DSLR flash flinch + gunshot flee/witness alert + monster threat panic, and 4-register procedural formant syllable voice blips in `SfxSynth.ts` (17/17 pass, 0 browser errors)
- [x] **[P0] 2.3** VERIFIED — Implemented 17+ blended first-person animations across `FirstPersonHands.ts` (drink, eat, bandage, battery_swap, throw_item, crowbar_swing, door_open, pickup, phone_raise, lighter_flick, ladder_climb, wardrobe_peek, land_bounce, flashlight_click), `ConsumableHandFX.ts` (lighter flame, smoking drag/exhale + occasional smoker cough, beer drink), `WeaponSystem.ts` (recoil/reload), and `VehicleController.ts` (0.8s car enter/exit door swing & gloved driver hands on steering wheel), all respecting `reduceMotion` (17/17 pass, 0 browser errors)
- [x] **[P0] 2.4** VERIFIED — Upgraded Dacia Logan IF 07 BRN with hull damage states (<70% scuff/dent, <35% hood smoke + dashboard CHECK lamp), reflective rearview mirror, 16-slot persistent Trunk Storage via `VaultUI`, continuous engine hum + tyre skid SFX, created 3-station `RadioBranesti.ts` (104.7 FM, 98.2 FM, 107.9 FM Cordon Info w/ live weekly bulletins), added 2 Gendarme/SAS Intervention Vans (`buildGendarmeVan`) & 10 lootable abandoned car trunks across Branesti (17/17 pass, 0 browser errors)

## Phase 3 — Threats & AI Ecology (P0)
- [x] **[P0] 3.1** VERIFIED — Created `PathFollower.ts` (throttled `NavGrid.findPath()` A* steering) and wired it across `PandarAI`, `SmilerAI`, `RevenantAI`, `PricoliciAI` & `PoliceAI`; redesigned all 5 existing creature silhouettes (sculpted Carpathian bone-ridge wolf `createHoundRig`, jagged-teeth `Smiler`, tattered wide-brim `Oliver Varga Leonard`, luminous orbital-halo `Iele`, decayed `Revenant`); authored `docs/BESTIARY.md` (17/17 pass, 0 browser errors)
- [ ] **[P0] 3.2** Add 6 new entities with unique models, >=3 behaviors, audio+visual tells, counterplay, spawn rules & Bestiary unlocks: `Muma Padurii`, `Corbii`, `Dublura`, `Doamna Alba`, `Sobolanii`, `Capcaunul`
- [ ] **[P0] 3.3** Ecology & Hunting Director: scaled vision/hearing perception, territories/dens, entity-vs-police conflict, scare budget (1 major/4m, minor/60–120s, 90s calm, no double jumpscare/3m, never spawn in LOS), <=12 full-rate AI cap + F3 AI debug overlay
- [ ] **[P0] 3.4** Weekly Cordon Level escalation without Ruptura cinematic (radio bulletin + toast every 7 days) + Law upgrades (shield team, checkpoint guards, interrogation choices, evidence heist, sewer chase, 06:30 shift)

## Phase 4 — Content Depth & Story Bible (P0)
- [ ] **[P0] 4.1** Write `docs/STORY_BIBLE.md` (<=1,500 words, strict `Dosarul Pustnicu` canon + test banning `Dosarul Pustnicului`), rework 7 clues into 3-step distinct chains across Acts I–III, add 20–40s epilogues + `Continua sa supravietuiesti` to all 5 endings
- [ ] **[P0] 4.2** >=30 side quests across 10 templates tracked in phone Quest Log + >=12 Photo Contracts + >=20 IR/Flash Anomalies + Press Credibility rank
- [ ] **[P0] 4.3** Home Base >=12 upgrades + every 3–4 nights Siege waves + >=25 crafting/cooking/repair recipes (workbench, kitchen, medical table) + >=16 dynamic events (keep 4 existing + add 12 new)
- [ ] **[P0] 4.4** Economy balance for 2+h runs, >=12 XP perks, 4 reputation tracks (Localnici, Politie, Contrabandisti, Presa), 40 achievements (expand from 19), Stats screen, Codex, >=60 collectibles, post-ending endless loop

## Phase 5 — UI/UX Overhaul & Diacritics Restoration (P0)
- [ ] **[P0] 5.1** Design language + `@fontsource` Latin-ext condensed & mono fonts + 40+ inline SVG icons (no emoji) + restore proper comma-below Romanian diacritics (`ă â î ș ț`) everywhere + invert `scripts/check-strings.mjs` + fix awkward viewfinder labels
- [ ] **[P0] 5.2** HUD declutter: Minimal default (<=4 permanent elements), Standard, Complet modes; contextual fade bars; small interaction labels; directional damage indicators; HUD scale 75–150%, opacity & per-element toggles
- [ ] **[P0] 5.3** Main Menu cinematic redesign (black eclipse over park, letterboxed, `BRĂNEȘTI` lockup, reactive hover flicker, new-game flow w/ Moarte Permanentă, loading tips) + redesigned Pause, Settings (7 tabs w/ search & live preview), Inventory, Vector Map w/ fog-of-war & filters, Accessibility (Reduce Motion, Reduce Flashing, No-Jumpscare, colorblind, subtitle size)

## Phase 6 — Audio & Horror Direction (P0)
- [ ] **[P0] 6.1** Audio Engine v2: 6 buses (master/music/sfx/voice/ui/ambience) + limiter, real 3D HRTF `PannerNode` spatialization, per-district reverb sends, wall/indoor/underwater occlusion, voice cap pooling
- [ ] **[P0] 6.2** >=12 layered district/phase ambience beds + 8-surface footsteps + foley + heartbeat/breathing/tinnitus + formant creature voices (4 states per entity) + adaptive 4-state dark-ambient music + Home Base & ending themes
- [ ] **[P0] 6.3** >=20 systemic scares (lamp wave, window silhouette, self-opening door, phantom photo layer in 1/12 night photos, driverless car, crow tracking, etc.) respecting scare budget + Reduce Flashing / No-Jumpscare fallbacks + Sanity <40/<15 effects

## Phase 7 — Performance, QA, Docs & Release (P0)
- [ ] **[P0] 7.1** Performance optimization: >=60 avg / >=45 min FPS on DN3 Totalitate (8 entities + 20 NPCs), <=1,200 draw calls (aim <=800), stable memory (+/-10%), 5s first-run benchmark, instancing/LOD/disposal
- [ ] **[P0] 7.2** Automated QA: >=40 Vitest tests + 30-day x20 god-mode soak test + capture all Section 14.1 screenshots in `qa/screenshots/` + Electron smoke test (redirected workspace temp folder) + `npm run build:desktop`
- [ ] **[P0] 7.3** Complete docs (`README.md`, `ARCHITECTURE.md`, `CONTROLS_RO.md`, `BESTIARY.md`, `STORY_BIBLE.md`, `QA_HOOKS.md`, `QA_REPORT.md`, `KNOWN_ISSUES.md`, `EXTRAS.md`) + write `HANDOFF_V3.md` (<=700 words)

## Optional P1 / P2 Backlog (after all P0 done)
- [ ] **[P1]** Rescuable refugees assigned to Home Base (guard, cook, scout)
- [ ] **[P2]** Web Speech API `ro-RO` voice lines, K9 police unit, Vâlva Lacului, Nunta Fantomă set-piece, helicopter sweep, left-handed HUD, hardcore/no-HUD modifiers, up to 10 creative extras (`docs/EXTRAS.md`)
