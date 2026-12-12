# QA Hooks Reference (`window.__QA__`)

## Activation
`window.__QA__` (and legacy `window.__BRANESTI_QA__`) are installed **only** when:
- running on the Vite dev server (`import.meta.env.DEV === true`), OR
- opening the app with `?qa=1` in the URL query string (e.g. `http://localhost:4173/?qa=1` or `dist/index.html?qa=1`).

In normal production builds without `?qa=1`, `window.__QA__` is undefined and zero debug globals are exposed.

## API Methods

| Method | Signature | Description |
|---|---|---|
| `tp` | `tp(target: string \| number, z?: number, yaw?: number, pitch?: number): boolean` | Teleports to a landmark ID (`parc`, `licee`, `primarie`, `magazin`, `halta`, `pod`, `canton`, `politie`, `biserica`, `cordon_vest`, `cordon_est`, `gura_evacuare`, `dn3`) or world `(x, z)` coordinates. |
| `time` | `time(hh: number, day?: number): void` | Sets the in-game hour (`0..24`) and optional day (`>= 1`). |
| `eclipse` | `eclipse(phase: 'TOTALITATE' \| 'ZORI_ROSII' \| 'PENUMBRA' \| 'INTUNECARE'): void` | Jumps clock to the target eclipse phase (`23:00`, `06:00`, `13:00`, `19:30`). |
| `weather` | `weather(name: WeatherState): void` | Sets weather (`senin`, `innorat`, `ceata`, `ploaie`, `furtuna`, `ceata_rosie`). |
| `spawn` | `spawn(entityId: string, distance?: number): boolean` | Spawns an entity (`pandar`, `smiler`, `revenant`, `iele`, `pricolici`, etc.) at `distance` m ahead of player (default `14`). |
| `clearEntities` | `clearEntities(): void` | Despawns all active horror entities cleanly. |
| `wanted` | `wanted(level: number): void` | Sets police alert tier `0..4` and updates wanted days (`0` clears wanted). |
| `give` | `give(itemId: string, n?: number): boolean` | Adds `n` (default `1`) of `itemId` to the player backpack. |
| `god` | `god(on: boolean): boolean` | Enables/disables god mode (infinite vitals, no damage, no death, no arrest). |
| `quest` | `quest(id: string, state: 'active' \| 'done' \| 'reset'): boolean` | Marks a clue (`clue_1`..`clue_7`, `all_clues`) or quest active/done/reset. |
| `event` | `event(id: string): boolean` | Triggers a world event (`anca_balloons`, `fa_i_poza_chioarei`, `supply_drop`, `postolache_surge`, `train`, `ghost_train`, `blackout`). |
| `hud` | `hud(mode: 'minimal' \| 'standard' \| 'complet' \| 'hidden'): void` | Switches HUD visibility/density mode. |
| `stats` | `stats(): QAStats` | Returns live `{ fps, frameMs, drawCalls, triangles, memoryMB, entityCounts, policeActive, npcCount, godMode, hudMode, zone, day, hour, playerPos, ... }`. |
| `perfSweep` | `perfSweep(): Promise<QAPerfSweepResult>` | Visits 10 fixed points across Branesti, measures average/minimum FPS, draw calls and triangles per point, logs a table, and returns the report. |

## Console Examples
```js
window.__QA__.god(true);
window.__QA__.eclipse('PENUMBRA');
window.__QA__.tp('halta');
window.__QA__.spawn('pandar', 14);
window.__QA__.give('pistol_9mm', 1);
window.__QA__.give('munitie_9mm', 36);
window.__QA__.stats();
await window.__QA__.perfSweep();
```
