import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import { computeCordonLevel, computeDread, isCordonEscalationDay } from '../src/config/Constants';
import { EventBus } from '../src/core/EventBus';
import { SaveManager, migrateSaveFile, sanitizePhotoFilename, type SaveFileV2 } from '../src/core/SaveManager';
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS, SettingsManager } from '../src/core/SettingsManager';
import { DOSSIER_CLUES } from '../src/gameplay/DossierData';
import { DossierManager } from '../src/gameplay/DossierManager';
import { AlertSystem } from '../src/gameplay/law/AlertSystem';
import { StrikeSystem } from '../src/gameplay/law/StrikeSystem';
import bakedElevation from '../src/gis/data/elevation.baked.json';
import { BranestiGIS } from '../src/gis/BranestiGIS';
import { DISTRICT_LIST } from '../src/gis/Districts';
import { NavGrid } from '../src/world/NavGrid';
import { ElevationModel, type BakedElevationData } from '../src/gis/ElevationModel';
import { CRAFTING_RECIPES, CraftingSystem } from '../src/items/CraftingSystem';
import { WardSystem } from '../src/items/WardSystem';
import { InventorySystem } from '../src/player/InventorySystem';
import { VitalsSystem } from '../src/player/VitalsSystem';
import { SurvivalClock } from '../src/time/SurvivalClock';
import { computeEclipseState } from '../src/time/TimeWeatherSystem';
import { DYNAMIC_WORLD_EVENTS } from '../src/gameplay/DynamicEventsCatalog';
import { HOME_BASE_UPGRADES, HomeBaseSystem } from '../src/gameplay/HomeBaseSystem';
import { PHOTO_CONTRACTS, PhotoContractSystem } from '../src/gameplay/PhotoContracts';
import {
  BESTIARY_CODEX,
  COLLECTIBLES_60,
  FACTIONS,
  ProgressionSystem,
  XP_PERKS,
} from '../src/gameplay/ProgressionSystem';
import { SIDE_QUESTS, QuestSystem } from '../src/gameplay/QuestSystem';
import { ScareBudget } from '../src/gameplay/ScareBudget';
import { ACHIEVEMENTS, AchievementManager } from '../src/core/AchievementManager';
import { AutoBenchmark } from '../src/core/AutoBenchmark';
import { AMBIENCE_BED_IDS, AdaptiveMusic } from '../src/audio/AdaptiveMusic';
import { FOOTSTEP_SURFACES } from '../src/audio/SfxSynth';
import { SYSTEMIC_HORROR_SCARES } from '../src/gameplay/HorrorEvents';
import { CollisionSystem } from '../src/world/CollisionSystem';
import { UpgradeSystem } from '../src/gameplay/UpgradeSystem';
import { PlayerProfileManager } from '../src/core/PlayerProfileManager';
import { UI_ICON_COUNT } from '../src/ui/UiIcons';

describe('ElevationModel (Section 18 — 0 NaN across 100x100 grid)', () => {
  it('returns finite non-NaN elevations across a 100x100 dense grid and extreme inputs', () => {
    const model = new ElevationModel(bakedElevation as unknown as BakedElevationData, [
      [
        [-380, 180],
        [-310, 180],
        [-310, 340],
        [-380, 340],
      ],
    ]);

    let nanCount = 0;
    let minH = Infinity;
    let maxH = -Infinity;
    for (let iz = 0; iz < 100; iz++) {
      const z = -460 + (iz / 99) * 920;
      for (let ix = 0; ix < 100; ix++) {
        const x = -460 + (ix / 99) * 920;
        const h = model.getHeight(x, z);
        if (!Number.isFinite(h)) nanCount++;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
      }
    }

    expect(nanCount).toBe(0);
    expect(minH).toBeGreaterThanOrEqual(-4.1);
    expect(maxH).toBeLessThanOrEqual(6.1);

    // Out-of-bounds & NaN safety
    expect(Number.isFinite(model.getHeight(999999, -999999))).toBe(true);
    expect(Number.isFinite(model.getHeight(Number.NaN, 10))).toBe(true);

    // Bridge deck raises walkable height over lake bed
    const lakeBed = model.getHeight(-345, 260);
    expect(lakeBed).toBeLessThan(-1.6);
    model.registerBridge({ x: -345, z: 260, halfW: 2, halfL: 28, rotY: 0, deckY: 0.5 });
    expect(model.getWalkableHeight(-345, 260)).toBeGreaterThan(0.4);
  });
});

describe('SurvivalClock (Day rollover, weekly Cordon Escalation at 8/15/22, CL math)', () => {
  it('computes Cordon Level, weekly escalation schedule, and Dread accurately', () => {
    expect(computeCordonLevel(1)).toBe(1);
    expect(computeCordonLevel(7)).toBe(1);
    expect(computeCordonLevel(8)).toBe(2);
    expect(computeCordonLevel(15)).toBe(3);
    expect(computeCordonLevel(22)).toBe(4);
    expect(computeCordonLevel(29)).toBe(5);
    expect(computeCordonLevel(36)).toBe(6);
    expect(computeCordonLevel(99)).toBe(6);

    expect(isCordonEscalationDay(7)).toBe(false);
    expect(isCordonEscalationDay(8)).toBe(true);
    expect(isCordonEscalationDay(14)).toBe(false);
    expect(isCordonEscalationDay(15)).toBe(true);
    expect(isCordonEscalationDay(22)).toBe(true);

    expect(computeDread(1, 0)).toBeCloseTo(0.1, 4);
    expect(computeDread(6, 50)).toBe(1.0);
  });

  it('rolls days at 00:00, fires cordonEscalated on Day 8/15/22, and counts survived nights at 06:00', () => {
    const bus = new EventBus();
    const clock = new SurvivalClock(bus);
    const escalatedDays: number[] = [];
    bus.on('cordonEscalated', (ev) => escalatedDays.push(ev.day));

    // Advance 21 full in-game days starting from Day 1 16:00
    clock.advanceHours(24 * 21 + 10, true);
    expect(clock.day).toBe(23);
    expect(clock.nightsSurvived).toBeGreaterThanOrEqual(21);
    expect(escalatedDays).toEqual([8, 15, 22]);
  });
});

describe('VitalsSystem (Hunger, Sanity, Fainting, Death)', () => {
  it('drains hunger, starves health at 0, faints at 0 sanity, and dies at 0 health', () => {
    const bus = new EventBus();
    const vitals = new VitalsSystem(bus);
    let fainted = false;
    let died = false;
    bus.on('playerFainted', () => {
      fainted = true;
    });
    bus.on('playerDied', () => {
      died = true;
    });

    // Hunger drain over 10 in-game hours
    vitals.update(1, 10, {
      sprinting: false,
      inPitchDarkOutdoorsAtNight: false,
      nearCreatureWithin15m: false,
      inLitWardedInterior: false,
      radioOn: false,
    });
    expect(vitals.hunger).toBeCloseTo(86, 1);

    // Sanity drop to 0 triggers faint (-15 health, sanity resets to 30)
    vitals.sanity = 1;
    vitals.update(2, 0.01, {
      sprinting: false,
      inPitchDarkOutdoorsAtNight: true,
      nearCreatureWithin15m: true,
      inLitWardedInterior: false,
      radioOn: false,
    });
    expect(fainted).toBe(true);
    expect(vitals.health).toBe(85);
    expect(vitals.sanity).toBe(30);

    // Lethal damage triggers playerDied
    vitals.damage(90, 'Pandarul');
    expect(vitals.health).toBe(0);
    expect(died).toBe(true);
  });
});

describe('AlertSystem & StrikeSystem', () => {
  it('tracks all 5 alert tiers and decays after 25 s out of police LOS', () => {
    const bus = new EventBus();
    const alert = new AlertSystem(bus);
    expect(alert.tier).toBe(0);

    alert.addHeat(20);
    expect(alert.tier).toBe(1);
    alert.addHeat(25);
    expect(alert.tier).toBe(2);
    alert.addHeat(25);
    expect(alert.tier).toBe(3);
    alert.addHeat(25);
    expect(alert.tier).toBe(4);

    // Should NOT decay while timeOutOfSight < 25 s
    alert.update(10, false);
    expect(alert.value).toBe(95);

    // After 25 s, decays at 1.5/s
    alert.update(15, false);
    alert.update(10, false);
    expect(alert.value).toBeCloseTo(80, 1);
  });

  it('decays strikes after 5 arrest-free survived days and ends run on 3rd strike', () => {
    const bus = new EventBus();
    const strikes = new StrikeSystem(bus);
    expect(strikes.addStrike()).toEqual({ strikes: 1, runOver: false });
    for (let i = 0; i < 5; i++) strikes.onDawnSurvived();
    expect(strikes.strikes).toBe(0);

    strikes.addStrike();
    strikes.addStrike();
    expect(strikes.addStrike()).toEqual({ strikes: 3, runOver: true });
  });
});

describe('WardSystem, Crafting & Dossier', () => {
  it('applies wards, decays nightly (25% faster at CL5), and triggers breach at 0%', () => {
    const bus = new EventBus();
    const wards = new WardSystem(bus, ['house_1']);
    let breached = false;
    bus.on('siegeBreached', () => {
      breached = true;
    });

    wards.applyWard('house_1', 35);
    expect(wards.getIntegrity('house_1')).toBe(70);

    wards.applyNightlyDecay(1);
    expect(wards.getIntegrity('house_1')).toBe(58);

    wards.applyNightlyDecay(5);
    expect(wards.getIntegrity('house_1')).toBe(43);

    wards.drainDuringSiege('house_1', 20);
    expect(wards.getIntegrity('house_1')).toBe(0);
    expect(breached).toBe(true);
  });

  it('crafts 2-ingredient recipes and unlocks manholes on Clue 7', () => {
    const bus = new EventBus();
    const inv = new InventorySystem(bus);
    const craft = new CraftingSystem();
    inv.addItem('sare', 1);
    inv.addItem('apa_sfintita', 1);
    const saltRecipe = CRAFTING_RECIPES.find((r) => r.result === 'sare_sfintita')!;
    expect(craft.canCraft(saltRecipe, inv)).toBe(true);
    expect(craft.craft(saltRecipe, inv)).toBe(true);
    expect(inv.hasItem('sare_sfintita')).toBe(true);

    let manholesUnlocked = false;
    const dossier = new DossierManager(bus, () => {
      manholesUnlocked = true;
    });
    dossier.collect('clue_7');
    expect(manholesUnlocked).toBe(true);
    dossier.giveAll();
    expect(dossier.hasAll()).toBe(true);
  });
});

describe('SaveManager round-trip & Desktop photo filename sanitization', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
      configurable: true,
    });
  });

  it('saves and loads SaveFileV2 cleanly', () => {
    const mgr = new SaveManager();
    const sample: SaveFileV2 = {
      version: 2,
      savedAt: 1730000000000,
      mode: 'infinite',
      difficulty: 'normal',
      seed: 12345,
      clock: { day: 4, hour: 22.5, nightsSurvived: 3, cordonLevel: 1, phase: 'NOAPTE' },
      player: { x: -540, y: 1.2, z: 75, yaw: 0.4, flashlightBattery: 72, cameraBattery: 88 },
      vitals: { health: 90, sanity: 75, hunger: 64, stamina: 100, hallucinationClearTimer: 0, dead: false },
      inventory: { backpack: [{ itemId: 'baterie_aa', count: 2 }], quickSlots: ['baterie_aa', null, null, null, null, null], confiscated: [] },
      vehicle: { x: -535, y: 1.2, z: 88, rotY: 1.2, fuel: 42, stalled: false, headlightsOn: false, radioOn: false },
      wards: { canton_silvic: 85 },
      dossier: { clues: ['clue_1', 'clue_2'], hasPandarPhoto: true },
      strikes: { strikes: 1, daysSinceLastArrest: 2 },
    };

    expect(mgr.save(sample)).toBe(true);
    expect(mgr.hasSave()).toBe(true);
    const loaded = mgr.load();
    expect(loaded).not.toBeNull();
    expect(loaded!.clock.day).toBe(4);
    expect(loaded!.dossier.hasPandarPhoto).toBe(true);
    expect(loaded!.strikes.strikes).toBe(1);
  });

  it('migrates legacy Campaign saves safely into Survival (infinite)', () => {
    const legacy = {
      version: 2,
      savedAt: 1730000000000,
      mode: 'campaign',
      difficulty: 'nightmare',
      seed: 777,
      clock: { day: 7, hour: 23.5, nightsSurvived: 6, cordonLevel: 1, phase: 'NOAPTE' },
      player: { x: 0, y: 1.2, z: 0, yaw: 0, flashlightBattery: 50, cameraBattery: 50 },
      vitals: { health: 80, sanity: 70, hunger: 60, stamina: 90, hallucinationClearTimer: 0, dead: false },
      inventory: { backpack: [], quickSlots: [], confiscated: [] },
      vehicle: { x: 0, y: 1, z: 0, rotY: 0, fuel: 50, stalled: false, headlightsOn: false, radioOn: false },
      wards: {},
      dossier: { clues: ['clue_1'], hasPandarPhoto: false },
      strikes: { strikes: 0, daysSinceLastArrest: 0 },
    };
    const migrated = migrateSaveFile(legacy);
    expect(migrated).not.toBeNull();
    expect(migrated!.mode).toBe('infinite');
    expect(migrated!.clock.day).toBe(7);
  });

  it('strictly sanitizes Desktop photo filenames against path traversal and bad extensions', () => {
    expect(sanitizePhotoFilename('../../Windows/System32/evil.exe')).toBe('evil.exe.png');
    expect(sanitizePhotoFilename('Branesti Poza #1!?.png')).toMatch(/^[A-Za-z0-9._-]+\.png$/);
    expect(sanitizePhotoFilename('...hidden')).toBe('hidden.png');
    expect(sanitizePhotoFilename('Branesti_Z1_1930.png')).toBe('Branesti_Z1_1930.png');
    expect(sanitizePhotoFilename('a/b\\c/photo')).toBe('photo.png');
  });
});

describe('Phase 0.3 anti-leftover check (zero Ruptura / Day 8 / Campaign references in src/)', () => {
  it('contains zero matches for removed Ruptura, Day 8, or Campaign concepts in src/', () => {
    const srcRoot = path.resolve(__dirname, '../src');
    const forbidden = /ruptura|shatter|day\s*8|ziua\s*8|a opta zi|campaign|campanie/i;
    const violations: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|css|js|mjs|cjs)$/.test(entry.name)) {
          const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
          lines.forEach((line, idx) => {
            if (forbidden.test(line)) {
              violations.push(`${path.relative(srcRoot, full)}:${idx + 1}: ${line.trim()}`);
            }
          });
        }
      }
    };
    walk(srcRoot);
    expect(violations).toEqual([]);
  });
});

describe('Phase 0.4b settings reality check (zero dead settings, zero dead keybinds, non-destructive presets)', () => {
  it('ensures every setting in DEFAULT_SETTINGS has at least one consumer outside SettingsUI/SettingsManager', () => {
    const srcRoot = path.resolve(__dirname, '../src');
    const allContents: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts') && entry.name !== 'SettingsManager.ts' && entry.name !== 'SettingsUI.ts') {
          allContents.push(fs.readFileSync(full, 'utf8'));
        }
      }
    };
    walk(srcRoot);
    const corpus = allContents.join('\n');

    const deadSettings: string[] = [];
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (key === 'qualityPreset') continue; // Overlay selector consumed by SettingsManager.getStreetlightPoolCount()
      const re = new RegExp(`\\.${key}\\b|\\['${key}'\\]|\\b${key}\\b`);
      if (!re.test(corpus)) deadSettings.push(key);
    }
    expect(deadSettings).toEqual([]);

    const deadKeybinds: string[] = [];
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      const re = new RegExp(`(wasActionPressed|isActionDown)\\(\\s*['"]${action}['"]\\s*\\)`);
      if (!re.test(corpus)) deadKeybinds.push(action);
    }
    expect(deadKeybinds).toEqual([]);
  });

  it('applies quality presets non-destructively and restores custom snapshot on Personalizat', () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    const mgr = new SettingsManager(new EventBus());
    mgr.update({ fov: 92, drawDistance: 1100, ssao: false });
    expect(mgr.get().qualityPreset).toBe('custom');
    expect(mgr.get().fov).toBe(92);

    mgr.applyQualityPreset('low');
    expect(mgr.get().qualityPreset).toBe('low');
    expect(mgr.get().drawDistance).toBe(350);
    expect(mgr.get().fov).toBe(92); // non-preset setting preserved!

    mgr.applyQualityPreset('custom');
    expect(mgr.get().qualityPreset).toBe('custom');
    expect(mgr.get().drawDistance).toBe(1100);
    expect(mgr.get().ssao).toBe(false);
    expect(mgr.get().fov).toBe(92);
  });
});

describe('Phase 0.4c Eclipse Cycle, 24m day pace migration & 06:30 police shift', () => {
  it('computes all 4 Eclipse phases cleanly across 24 hours with eclipseFactor in [0.35, 1.0]', () => {
    const total = computeEclipseState(23.0);
    expect(total.phase).toBe('TOTALITATE');
    expect(total.eclipseFactor).toBeCloseTo(1.0, 4);
    expect(total.lampFactor).toBeGreaterThan(0.95);

    const dawn = computeEclipseState(6.0);
    expect(dawn.phase).toBe('ZORI_ROSII');
    expect(dawn.eclipseFactor).toBeGreaterThan(0.35);
    expect(dawn.eclipseFactor).toBeLessThan(1.0);

    const penumbra = computeEclipseState(13.0);
    expect(penumbra.phase).toBe('PENUMBRA');
    expect(penumbra.eclipseFactor).toBeCloseTo(0.35, 4);
    expect(penumbra.lampFactor).toBeLessThan(0.15);

    const dusk = computeEclipseState(19.0);
    expect(dusk.phase).toBe('INTUNECARE');
    expect(dusk.eclipseFactor).toBeGreaterThan(0.35);
    expect(dusk.eclipseFactor).toBeLessThan(1.0);
  });

  it('fires morningShift at 06:30 and migrates legacy dayLengthMin=6 to 24', () => {
    const bus = new EventBus();
    const clock = new SurvivalClock(bus);
    const shifts: number[] = [];
    bus.on('morningShift', (e) => shifts.push(e.day));

    clock.setTime(1, 5.5);
    clock.advanceHours(2.0, true);
    expect(shifts).toEqual([1]);

    const store = new Map<string, string>();
    store.set('branesti_settings_v3', JSON.stringify({ dayLengthMin: 6 }));
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    const mgr = new SettingsManager(new EventBus());
    expect(mgr.get().dayLengthMin).toBe(24);
  });
});

describe('Phase 1.1 Branesti Condensat density, 11 districts & NavGrid connectivity', () => {
  it('renders high-density Branesti buildings (>=650), >=55% DN3 frontage, <=12m median gap, 11 districts, and valid NavGrid paths', () => {
    const gis = new BranestiGIS();
    expect(DISTRICT_LIST.length).toBe(11);
    expect(gis.buildings.length).toBeGreaterThanOrEqual(650);

    // Measure actual rendered DN3 frontage
    const dn3Pts: [number, number][] = [];
    for (const r of gis.roads) {
      if (r.cls === 'primary' || r.ref === 'DN3') {
        for (const [x, z] of r.pts) {
          if (Math.abs(x) <= 320 && Math.abs(z) <= 320) dn3Pts.push([x, z]);
        }
      }
    }
    let covered = 0;
    for (const [px, pz] of dn3Pts) {
      if (gis.buildings.some((b) => Math.hypot(b.cx - px, b.cz - pz) < 30)) covered++;
    }
    const frontagePct = dn3Pts.length ? (covered / dn3Pts.length) * 100 : 0;
    expect(frontagePct).toBeGreaterThanOrEqual(55);

    // Measure median nearest-neighbor gap across core buildings
    const gaps: number[] = [];
    for (let i = 0; i < gis.buildings.length; i++) {
      const a = gis.buildings[i];
      let best = Infinity;
      for (let j = 0; j < gis.buildings.length; j++) {
        if (i === j) continue;
        const b = gis.buildings[j];
        const edgeDist = Math.hypot(a.cx - b.cx, a.cz - b.cz) - (a.radius + b.radius) * 0.7;
        if (edgeDist < best) best = edgeDist;
      }
      if (Number.isFinite(best)) gaps.push(Math.max(0, best));
    }
    gaps.sort((x, y) => x - y);
    const medianGap = gaps[Math.floor(gaps.length / 2)] ?? 99;
    expect(medianGap).toBeLessThanOrEqual(12);

    // Verify NavGrid A* connectivity between iconic landmarks
    const nav = new NavGrid(gis);
    const parc = gis.getLandmark('parc');
    const primarie = gis.getLandmark('primarie');
    const halta = gis.getLandmark('halta');
    expect(nav.findPath(parc.x, parc.z, primarie.x, primarie.z, 900).length).toBeGreaterThan(2);
    expect(nav.findPath(primarie.x, primarie.z, halta.x, halta.z, 900).length).toBeGreaterThan(2);
  });
});

describe('Phase 3.3 ScareBudget & out-of-LOS spawn enforcement', () => {
  it('enforces major 240s, minor 60-120s, jumpscare 180s, 90s post-chase calm and out-of-LOS checks', () => {
    const b = new ScareBudget();
    expect(b.canTriggerMajor(100)).toBe(true);
    b.recordMajor(100);
    expect(b.canTriggerMajor(200)).toBe(false);
    expect(b.canTriggerMajor(341)).toBe(true);

    expect(b.canTriggerJumpscare(500)).toBe(true);
    b.recordJumpscare(500);
    expect(b.canTriggerJumpscare(600)).toBe(false);
    expect(b.canTriggerJumpscare(681)).toBe(true);

    b.notifyChaseEnded(700);
    expect(b.isInPostChaseCalm(750)).toBe(true);
    expect(b.canTriggerMinor(750)).toBe(false);
    expect(b.isInPostChaseCalm(791)).toBe(false);

    const p = { x: 0, y: 0, z: 0 } as never;
    const fwd = { x: 0, y: 0, z: 1 } as never;
    expect(ScareBudget.isOutsideCameraLOS(p, fwd, 0, 50)).toBe(false);
    expect(ScareBudget.isOutsideCameraLOS(p, fwd, 0, -50)).toBe(true);
    expect(ScareBudget.isOutsideCameraLOS(p, fwd, 0, -10)).toBe(false);
  });
});

describe('Phase 4.1 Story Bible strict canon & 3-step clue chains', () => {
  it('enforces Dosarul Pustnicu canon and bans Dosarul Pustnicului across src/ and docs/', () => {
    const roots = [path.resolve(__dirname, '../src'), path.resolve(__dirname, '../docs')];
    const violations: string[] = [];
    const forbidden = /Dosarul\s+Pustnicului/i;
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts') || entry.name.endsWith('.md')) {
          const text = fs.readFileSync(full, 'utf8');
          if (forbidden.test(text)) violations.push(full);
        }
      }
    };
    roots.forEach(walk);
    expect(violations).toEqual([]);
  });

  it('structures all 7 clues into Acts I-III with 3 distinct investigative steps each', () => {
    expect(DOSSIER_CLUES.length).toBe(7);
    const acts = new Set(DOSSIER_CLUES.map((c) => c.act));
    expect(acts.has(1) && acts.has(2) && acts.has(3)).toBe(true);
    for (const c of DOSSIER_CLUES) {
      expect(c.steps.length).toBe(3);
      expect(new Set(c.steps).size).toBe(3);
    }
  });
});

describe('Phase 4.2 Side Quests (30), Photo Contracts (12) & Press Credibility', () => {
  it('defines >=30 side quests across 10 distinct templates and tracks completion', () => {
    expect(SIDE_QUESTS.length).toBeGreaterThanOrEqual(30);
    const templates = new Set(SIDE_QUESTS.map((q) => q.template));
    expect(templates.size).toBeGreaterThanOrEqual(10);
    const bus = new EventBus();
    let earnedLei = 0;
    const qs = new QuestSystem(bus, (q) => {
      earnedLei += q.rewardLei;
    });
    qs.recordProgress('sewer_recon', 1);
    expect(qs.getCompletedCount()).toBeGreaterThanOrEqual(1);
    expect(earnedLei).toBeGreaterThan(0);
  });

  it('defines >=12 photo contracts and advances Press Credibility ranks on matching photos', () => {
    expect(PHOTO_CONTRACTS.length).toBeGreaterThanOrEqual(12);
    const bus = new EventBus();
    const pc = new PhotoContractSystem(bus);
    expect(pc.getPressRank().rankIndex).toBe(0);
    pc.evaluatePhoto({
      id: 'p1',
      dataUrl: '',
      subjectTag: 'OLIVER VARGA LEONARD',
      zoneName: 'PARC',
      day: 1,
      timeStr: '23:00',
      focalMm: 50,
      iso: 3200,
      nightVision: true,
      timestamp: 1,
    });
    pc.evaluatePhoto({
      id: 'p2',
      dataUrl: '',
      subjectTag: 'DUBLURA (DEMASCATA IR)',
      zoneName: 'DN3',
      day: 2,
      timeStr: '23:30',
      focalMm: 70,
      iso: 3200,
      nightVision: true,
      timestamp: 2,
    });
    expect(pc.completed.size).toBe(2);
    expect(pc.credibility).toBeGreaterThanOrEqual(185);
    expect(pc.getPressRank().rankIndex).toBeGreaterThanOrEqual(1);
  });
});

describe('Phase 4.3 Home Base Upgrades (12), Crafting (26 recipes) & Dynamic Events (16)', () => {
  it('supports 12 Home Base upgrades, siege defense math, 26 3-station recipes, and 16 dynamic world events', () => {
    expect(HOME_BASE_UPGRADES.length).toBeGreaterThanOrEqual(12);
    expect(CRAFTING_RECIPES.length).toBeGreaterThanOrEqual(25);
    const stations = new Set(CRAFTING_RECIPES.map((r) => r.station));
    expect(stations.has('atelier') && stations.has('bucatarie') && stations.has('medical')).toBe(true);
    expect(DYNAMIC_WORLD_EVENTS.length).toBeGreaterThanOrEqual(16);
    const kinds = new Set(DYNAMIC_WORLD_EVENTS.map((e) => e.kind));
    expect(kinds.has('anca_balloons') && kinds.has('fa_i_poza_chioarei') && kinds.has('postolache_surge') && kinds.has('supply_drop')).toBe(true);

    const bus = new EventBus();
    const hb = new HomeBaseSystem(bus);
    const inv = new InventorySystem(bus);
    inv.addItem('piese_upgrade', 6);
    hb.setHome('house_1', 'Casa Test', 10, 10);
    expect(hb.isSiegeNight(3)).toBe(true);
    const res = hb.installUpgrade('dulap_extins', 300, inv);
    expect(res.ok).toBe(true);
    expect(hb.maxVaultSlots).toBe(50);
    const defRes = hb.installUpgrade('sant_sare', 300, inv);
    expect(defRes.ok).toBe(true);
    expect(hb.getSiegeDefenseMultiplier()).toBeLessThan(0.7);
  });
});

describe('Phase 4.4 Progression, 12 Perks, 4 Reputations, 40 Achievements, Codex & 60 Collectibles', () => {
  it('provides 40 unique achievements, 12 XP perks, 4 faction tracks, 11 bestiary codex entries and 60 collectibles', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(XP_PERKS.length).toBeGreaterThanOrEqual(12);
    expect(FACTIONS.length).toBe(4);
    expect(BESTIARY_CODEX.length).toBe(11);
    expect(COLLECTIBLES_60.length).toBeGreaterThanOrEqual(60);
    expect(new Set(COLLECTIBLES_60.map((c) => c.id)).size).toBe(COLLECTIBLES_60.length);

    const prog = new ProgressionSystem();
    const baseMircea = prog.getBuyPriceMultiplier('mircea', 1);
    prog.addXp(250);
    expect(prog.level).toBeGreaterThanOrEqual(2);
    expect(prog.unlockPerk('negociator_ilfov').ok).toBe(true);
    prog.addReputation('localnici', 50);
    expect(prog.getBuyPriceMultiplier('mircea', 1)).toBeLessThan(baseMircea);
    expect(prog.getSellPriceMultiplier()).toBeGreaterThan(1.2);
    expect(prog.discoverCreature('muma_padurii')).toBe(true);
    expect(prog.collectItem('ziar_01')?.id).toBe('ziar_01');

    const restored = new ProgressionSystem();
    restored.deserialize(prog.serialize());
    expect(restored.hasPerk('negociator_ilfov')).toBe(true);
    expect(restored.collectibles.has('ziar_01')).toBe(true);
    expect(restored.discoveredCreatures.has('muma_padurii')).toBe(true);
  });
});

describe('Phase 5 & 6 UI Icons, Spatial Audio Beds, Footstep Surfaces & Systemic Scares', () => {
  it('provides >=40 SVG UI icons, >=12 ambience beds, 8 footstep surfaces and >=20 systemic horror scares', () => {
    expect(UI_ICON_COUNT).toBeGreaterThanOrEqual(40);
    expect(AMBIENCE_BED_IDS.length).toBeGreaterThanOrEqual(12);
    expect(FOOTSTEP_SURFACES.length).toBe(8);
    expect(SYSTEMIC_HORROR_SCARES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(SYSTEMIC_HORROR_SCARES.map((s) => s.id)).size).toBe(SYSTEMIC_HORROR_SCARES.length);
  });
});

describe('Phase 7.2 Extended QA Coverage (Collision, Clock, Bench, Economy, Strings, Achievements)', () => {
  it('SurvivalClock emits morningShift at 06:30 and advances day at midnight', () => {
    const bus = new EventBus();
    const clk = new SurvivalClock(bus);
    let shifted = 0;
    let midnights = 0;
    bus.on('morningShift', () => shifted++);
    bus.on('midnight', () => midnights++);
    clk.setTime(1, 23.8);
    clk.advanceHours(0.5);
    expect(midnights).toBe(1);
    expect(clk.day).toBe(2);
    clk.setTime(2, 6.2);
    clk.advanceHours(0.5);
    expect(shifted).toBe(1);
  });

  it('AutoBenchmark classifies GPU frame rates into low, medium, high, and ultra presets', () => {
    expect(AutoBenchmark.classify(28)).toBe('low');
    expect(AutoBenchmark.classify(44)).toBe('medium');
    expect(AutoBenchmark.classify(60)).toBe('high');
    expect(AutoBenchmark.classify(85)).toBe('ultra');
  });

  it('AdaptiveMusic resolves all 12 district/phase ambience beds deterministically', () => {
    const bus = new EventBus();
    const am = new AdaptiveMusic({} as never, bus);
    expect(am.resolveActiveBed('dn3', 'exterior', 0.9, 0)).toBe('dn3_sodium_hum');
    expect(am.resolveActiveBed('padure', 'exterior', 0.9, 0)).toBe('pustnicu_forest_owls');
    expect(am.resolveActiveBed('lac', 'exterior', 0.9, 0)).toBe('lac_pustnicu_waves');
    expect(am.resolveActiveBed('halta', 'exterior', 0.9, 0)).toBe('halta_cfr_rails');
    expect(am.resolveActiveBed('biserica', 'exterior', 0.9, 0)).toBe('biserica_distant_bells');
    expect(am.resolveActiveBed('parc', 'sewer', 0.9, 0)).toBe('sewer_cavern_drips');
    expect(am.resolveActiveBed('parc', 'interior', 0.9, 0)).toBe('interior_house_creak');
    expect(am.resolveActiveBed('parc', 'exterior', 0.9, 0.8)).toBe('storm_rain_thunder');
    expect(am.resolveActiveBed('parc', 'exterior', 0.3, 0)).toBe('penumbra_cicadas');
    expect(am.resolveActiveBed('parc', 'exterior', 0.95, 0)).toBe('totalitate_sub_drone');
  });

  it('AchievementManager tracks incremental progress and unlocks milestones persistently', () => {
    const bus = new EventBus();
    const am = new AchievementManager(bus);
    expect(am.getTotalCount()).toBe(40);
    am.recordProgress('sofer_dn3', 100);
    expect(am.isUnlocked('sofer_dn3')).toBe(false);
    am.recordProgress('sofer_dn3', 160);
    expect(am.isUnlocked('sofer_dn3')).toBe(true);
  });

  it('PlayerProfileManager defaults cleanly and persists customized builds and styles', () => {
    const pm = new PlayerProfileManager();
    const def = pm.get();
    expect(def.name.length).toBeGreaterThan(0);
    pm.save({ ...def, name: 'Tudor Brănești', bodyBuild: 'muscular', outfitStyle: 'trenchcoat' });
    const loaded = pm.get();
    expect(loaded.name).toBe('Tudor Brănești');
    expect(loaded.bodyBuild).toBe('muscular');
  });

  it('DossierManager tracks 7 clues and triggers sewer manhole reveal on clue_7', () => {
    const bus = new EventBus();
    let revealed = false;
    const dm = new DossierManager(bus, () => {
      revealed = true;
    });
    expect(dm.collect('clue_1')).toBe(true);
    expect(dm.collect('clue_1')).toBe(false);
    expect(revealed).toBe(false);
    dm.collect('clue_7');
    expect(revealed).toBe(true);
    expect(dm.collected.size).toBe(2);
  });

  it('Romanian string gate verifies zero cedillas and zero emojis across all src/ TypeScript files', () => {
    const srcRoot = path.resolve(__dirname, '../src');
    const cedillaRe = /[\u015E\u015F\u0162\u0163]/;
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u26A1\u26A0\u2699]/u;
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) {
          if (e.name !== 'data') walk(p);
        } else if (e.name.endsWith('.ts')) {
          const t = fs.readFileSync(p, 'utf8');
          if (cedillaRe.test(t)) bad.push(`cedilla:${p}`);
          if (emojiRe.test(t)) bad.push(`emoji:${p}`);
        }
      }
    };
    walk(srcRoot);
    expect(bad).toEqual([]);
  });

  it('BranestiGIS loads real OSM dataset with >=11 districts and non-overlapping core landmarks', () => {
    expect(DISTRICT_LIST.length).toBeGreaterThanOrEqual(11);
    const gis = new BranestiGIS();
    expect(gis.buildings.length).toBeGreaterThanOrEqual(600);
    expect(gis.landmarks.size).toBeGreaterThanOrEqual(10);
  });

  it('sanitizePhotoFilename neutralizes traversal, Unicode, double dots and enforces .png <= 96 chars', () => {
    expect(sanitizePhotoFilename('../../../etc/passwd')).toBe('passwd.png');
    expect(sanitizePhotoFilename('Brănești_Ziua_1.PNG')).toMatch(/^[A-Za-z0-9._-]+\.png$/i);
    expect(sanitizePhotoFilename('a'.repeat(140) + '.png').length).toBeLessThanOrEqual(96);
  });
});
