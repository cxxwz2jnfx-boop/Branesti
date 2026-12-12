import type { DifficultyId, GameModeId } from '../config/Constants';
import type { ClueId } from '../gameplay/DossierData';
import type { SerializedHomeBase } from '../gameplay/HomeBaseSystem';
import type { SerializedProgression } from '../gameplay/ProgressionSystem';
import type { UpgradeLevels } from '../gameplay/UpgradeSystem';
import type { WardStateSerialized } from '../items/WardSystem';
import type { SerializedInventory } from '../player/InventorySystem';
import type { VehicleSaveState } from '../player/VehicleController';
import type { VitalsSnapshot } from '../player/VitalsSystem';
import type { SerializedWeapons } from '../player/WeaponSystem';
import type { ClockSnapshot } from '../time/SurvivalClock';

export interface SaveFileV2 {
  version: 2;
  savedAt: number;
  slotName?: string;
  zoneName?: string;
  mode: GameModeId;
  difficulty: DifficultyId;
  seed: number;
  clock: ClockSnapshot;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    flashlightBattery: number;
    cameraBattery: number;
    interiorId?: string | null;
  };
  vitals: VitalsSnapshot;
  inventory: SerializedInventory;
  vehicle: VehicleSaveState;
  wards: WardStateSerialized;
  dossier: { clues: ClueId[]; hasPandarPhoto: boolean };
  strikes: { strikes: number; daysSinceLastArrest: number };
  missions?: {
    talkedDavid: boolean;
    talkedAndrei: boolean;
    visitedPrimarie: boolean;
    visitedPustnicu: boolean;
    radioIndex: number;
  };
  interactables?: {
    runningGenerators: string[];
    unlockedSafes: string[];
    openedCrates: string[];
    readNotes: string[];
  };
  completedNpcs?: string[];
  upgrades?: UpgradeLevels;
  weapons?: SerializedWeapons;
  homeBase?: SerializedHomeBase;
  wantedUntilDay?: number;
  trust?: { police: number; friends: number; ritual: number };
  npcChoices?: Record<string, string>;
  isBlackoutNight?: boolean;
  lei?: number;
  permadeath?: boolean;
  discoveredCells?: string[];
  progression?: SerializedProgression;
}

export interface SaveSlotSummary {
  slot: number;
  exists: boolean;
  day: number;
  timeStr: string;
  zoneName: string;
  cluesCount: number;
  savedAt: number;
}

const SAVE_KEY = 'branesti_save_v2';
const SLOT_KEYS = [SAVE_KEY, 'branesti_save_v2_slot2', 'branesti_save_v2_slot3'];

/**
 * Multi-Slot Versioned JSON Save System (3 worlds) persisted in localStorage + mirrored in Electron userData.
 */
export class SaveManager {
  public activeSlot = 0;

  private keyFor(slot = this.activeSlot): string {
    return SLOT_KEYS[Math.max(0, Math.min(SLOT_KEYS.length - 1, slot))];
  }

  public hasSave(slot?: number): boolean {
    if (slot !== undefined) {
      return this.load(slot) !== null;
    }
    return SLOT_KEYS.some((_, i) => this.load(i) !== null);
  }

  public getSlotSummaries(): SaveSlotSummary[] {
    return SLOT_KEYS.map((_, idx) => {
      const s = this.load(idx);
      if (!s) {
        return { slot: idx, exists: false, day: 1, timeStr: '21:00', zoneName: 'Slot liber', cluesCount: 0, savedAt: 0 };
      }
      const h = Math.floor(s.clock.hour);
      const m = Math.floor((s.clock.hour - h) * 60);
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      return {
        slot: idx,
        exists: true,
        day: s.clock.day,
        timeStr,
        zoneName: s.zoneName || 'Brănești, Ilfov',
        cluesCount: s.dossier?.clues?.length ?? 0,
        savedAt: s.savedAt,
      };
    });
  }

  public save(data: SaveFileV2, slot = this.activeSlot): boolean {
    try {
      const json = JSON.stringify(data);
      window.localStorage.setItem(this.keyFor(slot), json);
      const api = (window as unknown as { desktopAPI?: { saveGameJson?: (j: string) => Promise<boolean> } }).desktopAPI;
      if (api?.saveGameJson) {
        api.saveGameJson(json).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  public load(slot = this.activeSlot): SaveFileV2 | null {
    try {
      const raw = window.localStorage.getItem(this.keyFor(slot));
      if (!raw) return null;
      return migrateSaveFile(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  public clear(slot = this.activeSlot): void {
    try {
      window.localStorage.removeItem(this.keyFor(slot));
    } catch {
      // Ignore
    }
  }
}

/**
 * Migrates legacy saves with deprecated mode strings safely into Survival ('infinite').
 */
export function migrateSaveFile(raw: unknown): SaveFileV2 | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Record<string, unknown>;
  if (parsed.version !== 2) return null;
  const rawMode = typeof parsed.mode === 'string' ? parsed.mode : 'infinite';
  const mode: GameModeId = rawMode === 'explore' ? 'explore' : 'infinite';
  return {
    ...(parsed as unknown as SaveFileV2),
    version: 2,
    mode,
  };
}

/**
 * Strict filename sanitizer for Desktop/Branesti_Poze/ photo export.
 * Shared between renderer & unit tests (mirrored in electron/main.cjs).
 */
export function sanitizePhotoFilename(raw: string): string {
  const base = raw.replace(/^.*[\\/]/, '').replace(/[^A-Za-z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '') || 'branesti_foto';
  const withExt = trimmed.toLowerCase().endsWith('.png') ? trimmed : `${trimmed}.png`;
  return withExt.slice(0, 96);
}
