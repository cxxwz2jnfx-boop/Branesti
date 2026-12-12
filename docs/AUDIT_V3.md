# BRĂNEȘTI — AUDIT V3 (Phase 0.5 Baseline)

**Commit**: `5e981f1` (`window.__QA__`, Day 8/Campaign removed, SMAA pass fix, real SSAO/`drawDistance`/`rest`, 4-phase Eclipse + 24m pace + 06:30 shift).
**Checks**: `tsc` 0 · `vitest` 16/16 · `build` 0 · **Console errors: 0**.

## 1. Live Perf (1280×720, High / SMAA + SSAO)
| Site | Penumbra / Totalitate FPS (avg/min) | Draw Calls | Tris | Heap MB |
|---|---:|---:|---:|---:|
| DN3 (`-105, 22`) | 89/50 · 91/50 | 1,246 / 1,247 | 227k | 75–81 |
| Parcul Brănești | 100/98 · 100/99 | 410 / 411 | 187k | 81–82 |
| Pod & Lac Pustnicu | **50/50 · 47/25** | **2,698 / 2,702** | 272k | 84–86 |
| Cantonul Silvic | 83/50 · 80/50 | **1,584 / 1,584** | 227k | 81–82 |
| Halta Brănești-Sat | 74/50 · 74/50 | **1,852 / 1,855** | 238k | 76–85 |

- **DC bottleneck**: 4/5 sites exceed 1,200 DC; Pod hits **2,702 DC / 25 FPS min**.
- **Eclipse luminance (13:00 vs 23:00)**: `90.8` vs `10.7` (**8.48×**, passes `>=2.5×`).

## 2. Density, Monsters & Settings
- **OSM loss**: `branesti.baked.json` holds **2,634** buildings (**1,941** core, 89% DN3 frontage, 3m median gap), yet live `BranestiGIS` culls ~85% down to **285** rendered buildings (`363` roads, `79` streets, `26` enterable houses, `28` manholes, `22` NPCs, `3` police), leaving barren voids (~30–40% rendered frontage).
- **Monsters (5/5 spawn, 0 errors)**: `pandar` (1), `smiler` (1), `revenant` (1), `iele` (3), `pricolici` (2).
- **Settings**: 4/4 AA modes preserve filters + IR; `drawDistance` 350 vs 1800 saves 61 DC / 13k tris; `KeyT` (`rest`) & `KeyU` (`phoneCalls`) active; 0 dead toggles.

## 3. Top 27 Visual & World Defects
1. Pod/Lac: 2,702 DC bottleneck (25 FPS min).
2. Pod/Lac: milky-grey flat water with jagged bank clipping.
3. Pod/Lac: spiky green cones sticking vertically out of lake.
4. Pod/Lac: default spawn misses bridge; bare hillside without trees/rails.
5. Cantonul: dark featureless box on bald plain (no forest, no watch tower).
6. Cantonul: sideways wall sign; flat colored loot squares on ground.
7. Parc: detached black bush/tree polygon floating over park sign.
8. Parc: pitch-black cubes with red dots beside gazebo benches.
9. Parc: grey stick lamp posts with floating balls/slabs.
10. Halta: detached tree crown floating midair beside skinny green box house.
11. Halta: missing shelter canopy, bench, timetable, full crossing gates.
12. Town: 85% of OSM buildings culled, creating empty fields along DN3.
13. Houses: repetitive boxy shells; missing fences, gates, mailboxes, woodpiles, porches.
14. Trees: lollipop spheres + single-cone pines; sparse woodland.
15. Terrain: pixelated low-res grass tiling; flat uniform green.
16. Roads: glossy/reflective asphalt under Penumbra sky glare.
17. Sky: missing black eclipsed sun disc, crimson-gold corona, god rays.
18. Atmosphere: bright white dust motes visible during Penumbra daylight.
19. NPCs: flat block torsos, stick legs, rigid pose (`Tănăsescu David`).
20. `pandar` (Oliver Varga Leonard): black cone skirt + rectangular cloak + dot eyes.
21. `smiler`: flat skeleton rectangle with white chest stripes.
22. `revenant`: olive-tinted clone of default box humanoid.
23. `iele`: invisible during Penumbra; weak silhouette.
24. `pricolici`: tiny black rectangular blocks on 4 pegs with 2 yellow square eyes.
25. FP hands: floating bright yellow battery brick + blocky cuff.
26. Audio/Events: bridge creak subtitle fires far away at Cantonul/Halta.
27. UI/Copy: zero Romanian diacritics; redundant `AF BLOCAT: REPER:` viewfinder text.
