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
  | 'phoneCalls'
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
  musicVolume: number; // 0-100
  sfxVolume: number; // 0-100
  voiceVolume: number; // 0-100
  uiVolume: number; // 0-100
  ambienceVolume: number; // 0-100
  dayLengthMin: 12 | 18 | 24 | 36 | 48;
  pauseInQuickMenus: boolean;
  mouseSensitivity: number; // 0.2 - 3.0
  invertY: boolean;
  reduceMotion: boolean;
  // Tab 5: HUD customization
  hudMode: 'minimal' | 'standard' | 'complet';
  hudScale: number; // 75 - 150
  hudOpacity: number; // 40 - 100
  hudShowMinimap: boolean;
  hudShowObjective: boolean;
  hudShowVitals: boolean;
  hudShowCompass: boolean;
  // Tab 7: Accessibility
  reduceFlashing: boolean;
  noJumpscare: boolean;
  colorblindMode: 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  subtitleSize: 'small' | 'medium' | 'large';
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
  phoneCalls: 'KeyU',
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
  ssao: true,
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
  musicVolume: 75,
  sfxVolume: 85,
  voiceVolume: 85,
  uiVolume: 80,
  ambienceVolume: 75,
  dayLengthMin: 24,
  pauseInQuickMenus: false,
  mouseSensitivity: 1.0,
  invertY: false,
  reduceMotion: false,
  hudMode: 'minimal',
  hudScale: 100,
  hudOpacity: 92,
  hudShowMinimap: true,
  hudShowObjective: true,
  hudShowVitals: true,
  hudShowCompass: true,
  reduceFlashing: false,
  noJumpscare: false,
  colorblindMode: 'off',
  subtitleSize: 'medium',
  keybinds: { ...DEFAULT_KEYBINDS },
};

const STORAGE_KEY = 'branesti_settings_v3';
const CUSTOM_SNAPSHOT_KEY = 'branesti_settings_custom_v1';

type QualityOverlay = Pick<
  GameSettings,
  'renderScale' | 'antiAliasing' | 'shadowQuality' | 'drawDistance' | 'vegetationDensity' | 'volumetricFog' | 'ssao' | 'bloom'
>;

const QUALITY_OVERLAY_KEYS: (keyof QualityOverlay)[] = [
  'renderScale',
  'antiAliasing',
  'shadowQuality',
  'drawDistance',
  'vegetationDensity',
  'volumetricFog',
  'ssao',
  'bloom',
];

const QUALITY_PRESETS: Record<Exclude<QualityPresetId, 'custom'>, QualityOverlay> = {
  low: {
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
    renderScale: 100,
    antiAliasing: 'smaa',
    shadowQuality: 2048,
    drawDistance: 1100,
    vegetationDensity: 'high',
    volumetricFog: 'medium',
    ssao: true,
    bloom: 'subtle',
  },
  ultra: {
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

export class SettingsManager {
  private settings: GameSettings;
  private customQuality: QualityOverlay;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.settings = this.load();
    this.customQuality = this.loadCustomQuality();
  }

  public get(): GameSettings {
    return this.settings;
  }

  public getCustomSnapshot(): QualityOverlay {
    return { ...this.customQuality };
  }

  public update(patch: Partial<GameSettings>): void {
    const touchedQuality = QUALITY_OVERLAY_KEYS.some((k) => patch[k] !== undefined);
    const nextPreset: QualityPresetId =
      patch.qualityPreset !== undefined
        ? patch.qualityPreset
        : touchedQuality
        ? 'custom'
        : this.settings.qualityPreset;

    this.settings = {
      ...this.settings,
      ...patch,
      qualityPreset: nextPreset,
      keybinds: patch.keybinds
        ? { ...this.settings.keybinds, ...patch.keybinds }
        : this.settings.keybinds,
    };

    if (touchedQuality && nextPreset === 'custom') {
      this.customQuality = this.extractQuality(this.settings);
      this.saveCustomQuality();
    }

    this.save();
    this.bus.emit('settingsChanged', {});
  }

  public applyQualityPreset(preset: QualityPresetId): void {
    if (preset === 'custom') {
      this.settings = {
        ...this.settings,
        ...this.customQuality,
        qualityPreset: 'custom',
      };
      this.save();
      this.bus.emit('settingsChanged', {});
      return;
    }
    this.settings = {
      ...this.settings,
      ...QUALITY_PRESETS[preset],
      qualityPreset: preset,
    };
    this.save();
    this.bus.emit('settingsChanged', {});
  }

  private extractQuality(s: GameSettings): QualityOverlay {
    return {
      renderScale: s.renderScale,
      antiAliasing: s.antiAliasing,
      shadowQuality: s.shadowQuality,
      drawDistance: s.drawDistance,
      vegetationDensity: s.vegetationDensity,
      volumetricFog: s.volumetricFog,
      ssao: s.ssao,
      bloom: s.bloom,
    };
  }

  private loadCustomQuality(): QualityOverlay {
    try {
      const raw = window.localStorage.getItem(CUSTOM_SNAPSHOT_KEY);
      if (raw) {
        return { ...QUALITY_PRESETS.high, ...(JSON.parse(raw) as Partial<QualityOverlay>) };
      }
    } catch {
      // Ignore
    }
    return this.extractQuality(this.settings);
  }

  private saveCustomQuality(): void {
    try {
      window.localStorage.setItem(CUSTOM_SNAPSHOT_KEY, JSON.stringify(this.customQuality));
    } catch {
      // Ignore
    }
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
      const validLengths = [12, 18, 24, 36, 48] as const;
      let migratedDayLength: 12 | 18 | 24 | 36 | 48 = DEFAULT_SETTINGS.dayLengthMin;
      const rawLen = (parsed as Record<string, unknown>).dayLengthMin;
      if (typeof rawLen === 'number') {
        if ((validLengths as readonly number[]).includes(rawLen)) {
          migratedDayLength = rawLen as 12 | 18 | 24 | 36 | 48;
        } else if (rawLen === 6 || rawLen === 20) {
          migratedDayLength = 24;
        } else if (rawLen <= 5) {
          migratedDayLength = 12;
        } else if (rawLen <= 10) {
          migratedDayLength = 18;
        }
      }
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        dayLengthMin: migratedDayLength,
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
