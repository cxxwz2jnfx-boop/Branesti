import type { LensProfileId, QualityPresetId } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { InputManager } from '../core/InputManager';
import type { ActionName, SettingsManager } from '../core/SettingsManager';
import { getDesktopAPI } from './PhotoFullscreenModal';

const ACTION_LABELS_RO: Record<ActionName, string> = {
  moveForward: 'Inainte',
  moveBackward: 'Inapoi',
  moveLeft: 'Stanga',
  moveRight: 'Dreapta',
  sprint: 'Sprint',
  crouch: 'Ghemuire',
  jump: 'Saritura / Frana de mana',
  interact: 'Interactiune / Urca in masina',
  flashlight: 'Lanterna',
  cameraToggle: 'Ridica / Coboara Camera DSLR',
  nightVision: 'Viziune Nocturna IR',
  reloadBattery: 'Schimba Bateria (AA)',
  throwItem: 'Arunca obiect (Momeala / Fumigena)',
  phone: 'Telefon (Harta GPS & Dosar)',
  phoneCalls: 'Apeluri 112 & Contacte',
  map: 'Harta GPS Branesti',
  dossier: 'Dosarul Pustnicu',
  inventory: 'Rucsac & Atelier',
  gallery: 'Galerie Foto',
  rest: 'Odihna / Asteptare',
  horn: 'Claxon (Masina)',
  headlights: 'Faruri (Masina)',
  carCamera: 'Camera Capota / Urmarire',
  carRadio: 'Radio Masina',
};

/**
 * Complete Complex PC Settings UI:
 * - Tab 1: Video & Grafica (Display Mode, Render Scale + live pixel readout, Quality Preset, AA, Shadows, Draw Distance, Vegetation, Volumetric Fog, SSAO, Bloom, FOV, FPS counter)
 * - Tab 2: Stil Vizual & Lentila DSLR (Standard / DSLR 35mm / Bodycam / VHS, DoF, Film Grain, Chromatic Aberration, Vignette, Head-Bob, Default EXIF)
 * - Tab 3: Audio, Gameplay & Controale (Master / SFX / Ambience volumes, Day Length, Pause in Quick Menus, Mouse Sensitivity, Invert Y, Keybind rebinding)
 */
export class SettingsUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private tabButtons: NodeListOf<HTMLButtonElement>;
  private activeTab: 'video' | 'dslr' | 'audio' = 'video';
  private onCloseCb: (() => void) | null = null;

  constructor(uiRoot: HTMLElement, private settings: SettingsManager, private input: InputManager) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card settings-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">${RO.SETTINGS.TITLE}</div>
          <button class="btn" data-reset-btn>${RO.SETTINGS.RESET_DEFAULTS}</button>
        </div>

        <div class="settings-tabs">
          <button class="btn settings-tab-btn active" data-tab="video">${RO.SETTINGS.TAB_VIDEO}</button>
          <button class="btn settings-tab-btn" data-tab="dslr">${RO.SETTINGS.TAB_DSLR}</button>
          <button class="btn settings-tab-btn" data-tab="audio">${RO.SETTINGS.TAB_AUDIO}</button>
        </div>

        <div class="settings-body" data-settings-body></div>

        <div style="display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" data-close-settings>${RO.SETTINGS.CLOSE}</button>
        </div>
      </div>
    `;

    this.bodyEl = this.root.querySelector('[data-settings-body]')!;
    this.tabButtons = this.root.querySelectorAll('[data-tab]');

    this.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as 'video' | 'dslr' | 'audio';
        this.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderTab();
      });
    });

    this.root.querySelector('[data-reset-btn]')!.addEventListener('click', () => {
      this.settings.resetDefaults();
      this.renderTab();
    });

    this.root.querySelector('[data-close-settings]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public open(onClose: () => void, tab: 'video' | 'dslr' | 'audio' = 'video'): void {
    this.onCloseCb = onClose;
    this.activeTab = tab;
    this.tabButtons.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    this.renderTab();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.input.cancelRebind();
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private renderTab(): void {
    const s = this.settings.get();
    this.bodyEl.innerHTML = '';

    const addSelect = (
      label: string,
      value: string,
      options: [string, string][],
      onChange: (val: string) => void
    ) => {
      const row = document.createElement('div');
      row.className = 'setting-row';
      const opts = options
        .map(([v, text]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${text}</option>`)
        .join('');
      row.innerHTML = `<span>${label}</span><select>${opts}</select>`;
      row.querySelector('select')!.addEventListener('change', (e) => {
        onChange((e.target as HTMLSelectElement).value);
      });
      this.bodyEl.appendChild(row);
    };

    const addRange = (
      label: string,
      value: number,
      min: number,
      max: number,
      step: number,
      suffix: string,
      onChange: (val: number) => void
    ) => {
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.innerHTML = `<span>${label}: <strong data-rv>${value}${suffix}</strong></span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="width:220px;" />`;
      const rv = row.querySelector('[data-rv]')!;
      row.querySelector('input')!.addEventListener('input', (e) => {
        const v = Number((e.target as HTMLInputElement).value);
        rv.textContent = `${v}${suffix}`;
        onChange(v);
      });
      this.bodyEl.appendChild(row);
    };

    const addToggle = (label: string, value: boolean, onChange: (v: boolean) => void) => {
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.innerHTML = `<span>${label}</span><button class="btn" style="min-width:96px;">${value ? RO.SETTINGS.ON : RO.SETTINGS.OFF}</button>`;
      const btn = row.querySelector('button')!;
      btn.addEventListener('click', () => {
        const next = !value;
        value = next;
        btn.textContent = next ? RO.SETTINGS.ON : RO.SETTINGS.OFF;
        onChange(next);
      });
      this.bodyEl.appendChild(row);
    };

    if (this.activeTab === 'video') {
      const rw = Math.round((window.innerWidth * s.renderScale) / 100);
      const rh = Math.round((window.innerHeight * s.renderScale) / 100);

      addSelect(
        RO.SETTINGS.DISPLAY_MODE,
        s.fullscreen ? 'full' : 'win',
        [
          ['win', RO.SETTINGS.WINDOWED],
          ['full', RO.SETTINGS.FULLSCREEN],
        ],
        (v) => {
          const full = v === 'full';
          this.settings.update({ fullscreen: full });
          const api = getDesktopAPI();
          if (api?.isDesktop) {
            if (api.setFullscreen) api.setFullscreen(full);
            else api.toggleFullscreen();
          } else if (full && !document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
          } else if (!full && document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
        }
      );

      addSelect(
        `${RO.SETTINGS.RENDER_SCALE} (${rw}×${rh} px)`,
        String(s.renderScale),
        [
          ['50', '50%'],
          ['75', '75%'],
          ['100', '100%'],
          ['125', '125%'],
          ['150', '150%'],
        ],
        (v) => {
          this.settings.update({ renderScale: Number(v) as 50 | 75 | 100 | 125 | 150, qualityPreset: 'custom' });
          this.renderTab();
        }
      );

      addSelect(
        RO.SETTINGS.QUALITY_PRESET,
        s.qualityPreset,
        [
          ['low', RO.SETTINGS.PRESETS.low],
          ['medium', RO.SETTINGS.PRESETS.medium],
          ['high', RO.SETTINGS.PRESETS.high],
          ['ultra', RO.SETTINGS.PRESETS.ultra],
          ['custom', RO.SETTINGS.PRESETS.custom],
        ],
        (v) => {
          this.settings.applyQualityPreset(v as QualityPresetId);
          this.renderTab();
        }
      );

      addSelect(
        RO.SETTINGS.AA,
        s.antiAliasing,
        [
          ['off', RO.SETTINGS.AA_OFF],
          ['smaa', 'SMAA (Recomandat)'],
          ['fxaa', 'FXAA'],
          ['msaa', 'MSAA'],
        ],
        (v) => this.settings.update({ antiAliasing: v as 'off' | 'smaa' | 'fxaa' | 'msaa', qualityPreset: 'custom' })
      );

      addSelect(
        RO.SETTINGS.SHADOWS,
        String(s.shadowQuality),
        [
          ['0', RO.SETTINGS.OFF],
          ['512', '512'],
          ['1024', '1024'],
          ['2048', '2048'],
          ['4096', '4096'],
        ],
        (v) => this.settings.update({ shadowQuality: Number(v) as 0 | 512 | 1024 | 2048 | 4096, qualityPreset: 'custom' })
      );

      addSelect(
        RO.SETTINGS.DRAW_DISTANCE,
        String(s.drawDistance),
        [
          ['350', '350 m'],
          ['650', '650 m'],
          ['1100', '1100 m'],
          ['1800', '1800 m'],
        ],
        (v) => this.settings.update({ drawDistance: Number(v) as 350 | 650 | 1100 | 1800, qualityPreset: 'custom' })
      );

      addSelect(
        RO.SETTINGS.VEGETATION,
        s.vegetationDensity,
        [
          ['low', RO.SETTINGS.PRESETS.low],
          ['medium', RO.SETTINGS.PRESETS.medium],
          ['high', RO.SETTINGS.PRESETS.high],
        ],
        (v) => this.settings.update({ vegetationDensity: v as 'low' | 'medium' | 'high', qualityPreset: 'custom' })
      );

      addSelect(
        RO.SETTINGS.VOLUMETRIC_FOG,
        s.volumetricFog,
        [
          ['low', RO.SETTINGS.PRESETS.low],
          ['medium', RO.SETTINGS.PRESETS.medium],
          ['high', RO.SETTINGS.PRESETS.high],
        ],
        (v) => this.settings.update({ volumetricFog: v as 'low' | 'medium' | 'high', qualityPreset: 'custom' })
      );

      addToggle(RO.SETTINGS.SSAO, s.ssao, (v) => this.settings.update({ ssao: v, qualityPreset: 'custom' }));

      addSelect(
        RO.SETTINGS.BLOOM,
        s.bloom,
        [
          ['off', RO.SETTINGS.BLOOM_OFF],
          ['subtle', RO.SETTINGS.BLOOM_SUBTLE],
          ['intense', RO.SETTINGS.BLOOM_INTENSE],
        ],
        (v) => this.settings.update({ bloom: v as 'off' | 'subtle' | 'intense', qualityPreset: 'custom' })
      );

      addRange(RO.SETTINGS.FOV, s.fov, 60, 110, 1, '°', (v) => this.settings.update({ fov: v }));
      addToggle(RO.SETTINGS.SHOW_FPS, s.showFps, (v) => this.settings.update({ showFps: v }));
    } else if (this.activeTab === 'dslr') {
      addSelect(
        RO.SETTINGS.LENS_PROFILE,
        s.lensProfile,
        [
          ['standard', RO.SETTINGS.PROFILES.standard],
          ['dslr35', RO.SETTINGS.PROFILES.dslr35],
          ['bodycam', RO.SETTINGS.PROFILES.bodycam],
          ['vhs', RO.SETTINGS.PROFILES.vhs],
        ],
        (v) => {
          this.settings.applyLensProfile(v as LensProfileId);
          this.renderTab();
        }
      );

      addToggle(RO.SETTINGS.DOF, s.depthOfField, (v) => this.settings.update({ depthOfField: v }));
      addRange(RO.SETTINGS.FILM_GRAIN, s.filmGrain, 0, 100, 1, '%', (v) => this.settings.update({ filmGrain: v }));
      addRange(RO.SETTINGS.CHROMATIC, s.chromaticAberration, 0, 100, 1, '%', (v) =>
        this.settings.update({ chromaticAberration: v })
      );
      addRange(RO.SETTINGS.VIGNETTE, s.vignette, 0, 100, 1, '%', (v) => this.settings.update({ vignette: v }));
      addRange(RO.SETTINGS.HEAD_BOB, s.headBob, 0, 100, 5, '%', (v) => this.settings.update({ headBob: v }));
      addToggle(RO.SETTINGS.DEFAULT_EXIF, s.defaultExifStamp, (v) => this.settings.update({ defaultExifStamp: v }));
    } else {
      addRange(RO.SETTINGS.MASTER_VOL, s.masterVolume, 0, 100, 5, '%', (v) => this.settings.update({ masterVolume: v }));
      addRange(RO.SETTINGS.SFX_VOL, s.sfxVolume, 0, 100, 5, '%', (v) => this.settings.update({ sfxVolume: v }));
      addRange(RO.SETTINGS.AMBIENCE_VOL, s.ambienceVolume, 0, 100, 5, '%', (v) =>
        this.settings.update({ ambienceVolume: v })
      );

      addSelect(
        RO.SETTINGS.DAY_LENGTH,
        String(s.dayLengthMin),
        [
          ['12', '12 min'],
          ['18', '18 min'],
          ['24', '24 min (Recomandat)'],
          ['36', '36 min'],
          ['48', '48 min'],
        ],
        (v) => this.settings.update({ dayLengthMin: Number(v) as 12 | 18 | 24 | 36 | 48 })
      );

      addToggle(RO.SETTINGS.PAUSE_QUICK_MENUS, s.pauseInQuickMenus, (v) =>
        this.settings.update({ pauseInQuickMenus: v })
      );
      addRange(RO.SETTINGS.MOUSE_SENS, Math.round(s.mouseSensitivity * 100), 25, 250, 5, '%', (v) =>
        this.settings.update({ mouseSensitivity: v / 100 })
      );
      addToggle(RO.SETTINGS.INVERT_Y, s.invertY, (v) => this.settings.update({ invertY: v }));

      const kbHeader = document.createElement('div');
      kbHeader.style.cssText = 'font-weight:800;letter-spacing:0.1em;color:#ff9b3d;margin-top:8px;';
      kbHeader.textContent = RO.SETTINGS.KEYBINDS;
      this.bodyEl.appendChild(kbHeader);

      (Object.keys(ACTION_LABELS_RO) as ActionName[]).forEach((action) => {
        const row = document.createElement('div');
        row.className = 'setting-row';
        row.innerHTML = `<span>${ACTION_LABELS_RO[action]}</span><button class="btn" style="min-width:120px;font-family:var(--font-mono);">${s.keybinds[action]}</button>`;
        const btn = row.querySelector('button')!;
        btn.addEventListener('click', () => {
          btn.textContent = RO.SETTINGS.PRESS_KEY;
          this.input.startRebind((newCode) => {
            this.settings.update({ keybinds: { ...this.settings.get().keybinds, [action]: newCode } });
            btn.textContent = newCode;
          });
        });
        this.bodyEl.appendChild(row);
      });
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
