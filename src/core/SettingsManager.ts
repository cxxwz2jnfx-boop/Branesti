import type { LensProfileId, QualityPresetId } from '../config/Constants';
import type { EventBus } from './EventBus';

export type ActionName =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'interact'
  | 'flashlight'
  | 'cameraToggle'
  | 'nightVision'
  | 'reloadBattery'
  | 'throwItem'
  | 'phone'
  | 'map'
  | 'dossier'
  | 'inventory'
  | 'gallery'
  | 'rest'
  | 'horn'
  | 'headlights'
  | 'carCamera'
  | 'carRadio';

export interface GameSettings {
  // Tab 1: Video and graphics
  fullscreen: boolean;
  renderScale: 50 | 75 | 100 | 125 | 150;
  qualityPreset: QualityPresetId;
  antiAliasing: 'off' | 'smaa' | 'fxaa' | 'msaa';
  shadowQuality: 0 | 512 | 1024 | 2048 | 4096;
  drawDistance: 350 | 650 | 1100 | 1800;
  vegetationDensity: 'low' | 'medium' | 'high';
  volumetricFog: 'low' | 'medium' | 'high';
  ssao: boolean;
  bloom: 'off' | 'subtle' | 'intense';
  fov: number;
  showFps: boolean;

  // Tab 2: Visual style and lens
  lensProfile: LensProfileId;
  depthOfField: boolean;
  filmGrain: number; // 0-100
  chromaticAberration: number; // 0-100
  vignette: number; // 0-100
  headBob: number; // 0-100
  defaultExifStamp: boolean;

  // Tab 3: Audio, gameplay, and controls
  masterVolume: number; // 0-100
  sfxVolume: number; // 0-100
  ambienceVolume: number; // 0-100
  dayLengthMin: 5 | 6 | 7 | 10 | 20;
  pauseInQuickMenus: boolean;
  mouseSensitivity: number; // 0.2 - 3.0
  invertY: boolean;
  keybinds: Record<ActionName, string>;
}

export const DEFAULT_KEYBINDS: Record<ActionName, string> = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  jump: 'Space',
  interact: 'KeyE',
  flashlight: 'KeyF',
  cameraToggle: 'KeyB',
  nightVision: 'KeyN',
  reloadBattery: 'KeyR',
  throwItem: 'KeyG',
  phone: 'Tab',
  map: 'KeyM',
  dossier: 'KeyJ',
  inventory: 'KeyI',
  gallery: 'KeyP',
  rest: 'KeyT',
  horn: 'KeyH',
  headlights: 'KeyL',
  carCamera: 'KeyC',
  carRadio: 'KeyG',
};

export const DEFAULT_SETTINGS: GameSettings = {
  fullscreen: true,
  renderScale: 100,
  qualityPreset: 'high',
  antiAliasing: 'smaa',
  shadowQuality: 1024,
  drawDistance: 650,
  vegetationDensity: 'high',
  volumetricFog: 'medium',
  ssao: false,
  bloom: 'subtle',
  fov: 75,
  showFps: false,

  lensProfile: 'standard',
  depthOfField: false,
  filmGrain: 8,
  chromaticAberration: 2,
  vignette: 26,
  headBob: 55,
  defaultExifStamp: true,

  masterVolume: 80,
  sfxVolume: 85,
  ambienceVolume: 75,
  dayLengthMin: 6,
  pauseInQuickMenus: false,
  mouseSensitivity: 1.0,
  invertY: false,
  keybinds: { ...DEFAULT_KEYBINDS },
};

const STORAGE_KEY = 'branesti_settings_v3';

export class SettingsManager {
  private settings: GameSettings;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.settings = this.load();
  }

  public get(): GameSettings {
    return this.settings;
  }

  public update(patch: Partial<GameSettings>): void {
    this.settings = {
      ...this.settings,
      ...patch,
      keybinds: patch.keybinds
        ? { ...this.settings.keybinds, ...patch.keybinds }
        : this.settings.keybinds,
    };
    this.save();
    this.bus.emit('settingsChanged', {});
  }

  public applyQualityPreset(preset: QualityPresetId): void {
    if (preset === 'custom') {
      this.update({ qualityPreset: 'custom' });
      return;
    }
    const table: Record<Exclude<QualityPresetId, 'custom'>, Partial<GameSettings>> = {
      low: {
        qualityPreset: 'low',
        renderScale: 75,
        antiAliasing: 'off',
        shadowQuality: 512,
        drawDistance: 350,
        vegetationDensity: 'low',
        volumetricFog: 'low',
        ssao: false,
        bloom: 'off',
      },
      medium: {
        qualityPreset: 'medium',
        renderScale: 100,
        antiAliasing: 'smaa',
        shadowQuality: 1024,
        drawDistance: 650,
        vegetationDensity: 'medium',
        volumetricFog: 'medium',
        ssao: false,
        bloom: 'subtle',
      },
      high: {
        qualityPreset: 'high',
        renderScale: 100,
        antiAliasing: 'smaa',
        shadowQuality: 2048,
        drawDistance: 1100,
        vegetationDensity: 'high',
        volumetricFog: 'medium',
        ssao: false,
        bloom: 'subtle',
      },
      ultra: {
        qualityPreset: 'ultra',
        renderScale: 125,
        antiAliasing: 'msaa',
        shadowQuality: 4096,
        drawDistance: 1800,
        vegetationDensity: 'high',
        volumetricFog: 'high',
        ssao: true,
        bloom: 'intense',
      },
    };
    this.update(table[preset]);
  }

  public applyLensProfile(profile: LensProfileId): void {
    const table: Record<LensProfileId, Partial<GameSettings>> = {
      standard: {
        lensProfile: 'standard',
        depthOfField: false,
        filmGrain: 8,
        chromaticAberration: 4,
        vignette: 20,
      },
      dslr35: {
        lensProfile: 'dslr35',
        depthOfField: true,
        filmGrain: 18,
        chromaticAberration: 16,
        vignette: 34,
      },
      bodycam: {
        lensProfile: 'bodycam',
        depthOfField: false,
        filmGrain: 26,
        chromaticAberration: 28,
        vignette: 48,
      },
      vhs: {
        lensProfile: 'vhs',
        depthOfField: false,
        filmGrain: 42,
        chromaticAberration: 45,
        vignette: 40,
      },
    };
    this.update(table[profile]);
  }

  public resetDefaults(): void {
    this.settings = {
      ...DEFAULT_SETTINGS,
      keybinds: { ...DEFAULT_KEYBINDS },
    };
    this.save();
    this.bus.emit('settingsChanged', {});
  }

  public getStreetlightPoolCount(): number {
    switch (this.settings.qualityPreset) {
      case 'low':
        return 6;
      case 'medium':
        return 8;
      case 'high':
        return 10;
      case 'ultra':
        return 12;
      default:
        return this.settings.shadowQuality >= 2048 ? 10 : 8;
    }
  }

  private load(): GameSettings {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) },
      };
    } catch {
      return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }
}
