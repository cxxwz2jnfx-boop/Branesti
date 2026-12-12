import type { LensProfileId, QualityPresetId } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { InputManager } from '../core/InputManager';
import type { ActionName, SettingsManager } from '../core/SettingsManager';
import { getDesktopAPI } from './PhotoFullscreenModal';

export type SettingsTabId = 'video' | 'lens' | 'audio' | 'gameplay' | 'hud' | 'controls' | 'accessibility';

const ACTION_LABELS_RO: Record<ActionName, string> = {
  moveForward: 'Înainte',
  moveBackward: 'Înapoi',
  moveLeft: 'Stânga',
  moveRight: 'Dreapta',
  sprint: 'Sprint',
  crouch: 'Ghemuire',
  jump: 'Săritură / Frână de mână',
  interact: 'Interacțiune / Urcă în mașină',
  flashlight: 'Lanternă',
  cameraToggle: 'Ridică / Coboară Cameră DSLR',
  nightVision: 'Viziune Nocturnă IR',
  reloadBattery: 'Schimbă Bateria (AA)',
  throwItem: 'Aruncă obiect (Momeală / Fumigenă)',
  phone: 'Telefon (Hartă GPS & Dosar)',
  phoneCalls: 'Apeluri 112 & Contacte',
  map: 'Hartă GPS Brănești',
  dossier: 'Dosarul Pustnicu',
  inventory: 'Rucsac & Atelier',
  gallery: 'Galerie Foto',
  rest: 'Odihnă / Așteptare',
  horn: 'Claxon (Mașină)',
  headlights: 'Faruri (Mașină)',
  carCamera: 'Cameră Capotă / Urmărire',
  carRadio: 'Radio Mașină',
};

/**
 * 7-Tab PC Settings Modal (Phase 5.3):
 * Video, Lentilă, Audio, Gameplay, HUD, Controale, Accesibilitate
 * with instant cross-tab search filtering and live telemetry preview bar.
 */
export class SettingsUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private previewEl: HTMLDivElement;
  private searchInput: HTMLInputElement;
  private tabButtons: NodeListOf<HTMLButtonElement>;
  private activeTab: SettingsTabId = 'video';
  private searchQuery = '';
  private onCloseCb: (() => void) | null = null;

  constructor(uiRoot: HTMLElement, private settings: SettingsManager, private input: InputManager) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card settings-card" style="width:min(860px,95vw);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">${RO.SETTINGS.TITLE}</div>
          <div style="display:flex;align-items:center;gap:8px;">
            <input type="text" data-settings-search placeholder="Caută setare..." style="background:rgba(12,18,28,0.9);border:1px solid rgba(180,198,220,0.25);color:#eef4fa;padding:6px 10px;border-radius:6px;font-size:12.5px;width:190px;outline:none;" />
            <button class="btn" data-reset-btn>${RO.SETTINGS.RESET_DEFAULTS}</button>
          </div>
        </div>

        <div class="settings-preview-strip" data-settings-preview></div>

        <div class="settings-tabs" style="flex-wrap:wrap;gap:6px;">
          <button class="btn settings-tab-btn active" data-tab="video">Video</button>
          <button class="btn settings-tab-btn" data-tab="lens">Lentilă</button>
          <button class="btn settings-tab-btn" data-tab="audio">Audio</button>
          <button class="btn settings-tab-btn" data-tab="gameplay">Gameplay</button>
          <button class="btn settings-tab-btn" data-tab="hud">HUD</button>
          <button class="btn settings-tab-btn" data-tab="controls">Controale</button>
          <button class="btn settings-tab-btn" data-tab="accessibility">Accesibilitate</button>
        </div>

        <div class="settings-body" data-settings-body></div>

        <div style="display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" data-close-settings>${RO.SETTINGS.CLOSE}</button>
        </div>
      </div>
    `;

    this.bodyEl = this.root.querySelector('[data-settings-body]')!;
    this.previewEl = this.root.querySelector('[data-settings-preview]')!;
    this.searchInput = this.root.querySelector('[data-settings-search]')!;
    this.tabButtons = this.root.querySelectorAll('[data-tab]');

    this.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as SettingsTabId;
        this.searchQuery = '';
        this.searchInput.value = '';
        this.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderTab();
      });
    });

    this.searchInput.addEventListener('input', () => {
      this.searchQuery = this.searchInput.value.trim().toLowerCase();
      this.renderTab();
    });

    this.root.querySelector('[data-reset-btn]')!.addEventListener('click', () => {
      this.settings.resetDefaults();
      this.renderTab();
    });

    this.root.querySelector('[data-close-settings]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public open(onClose: () => void, tab: SettingsTabId | 'dslr' = 'video'): void {
    this.onCloseCb = onClose;
    this.activeTab = tab === 'dslr' ? 'lens' : tab;
    this.searchQuery = '';
    this.searchInput.value = '';
    this.tabButtons.forEach((b) => b.classList.toggle('active', b.dataset.tab === this.activeTab));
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

  private updatePreview(): void {
    const s = this.settings.get();
    const rw = Math.round((window.innerWidth * s.renderScale) / 100);
    const rh = Math.round((window.innerHeight * s.renderScale) / 100);
    this.previewEl.innerHTML = `
      <span>PREVIEW LIVE: <strong>${RO.SETTINGS.PRESETS[s.qualityPreset].toUpperCase()}</strong></span>
      <span>${rw}×${rh} px (${s.renderScale}%) · AA: ${s.antiAliasing.toUpperCase()}</span>
      <span>HUD: <strong>${s.hudMode.toUpperCase()}</strong> (${s.hudScale}%)</span>
      <span>Zi: ${s.dayLengthMin}m · Lentilă: ${s.lensProfile.toUpperCase()}</span>
    `;
  }

  private renderTab(): void {
    const s = this.settings.get();
    this.updatePreview();
    this.bodyEl.innerHTML = '';
    const q = this.searchQuery;
    const searchingAll = q.length >= 2;
    const match = (label: string) => !searchingAll || label.toLowerCase().includes(q);

    const addSelect = (
      label: string,
      value: string,
      options: [string, string][],
      onChange: (val: string) => void
    ) => {
      if (!match(label)) return;
      const row = document.createElement('div');
      row.className = 'setting-row';
      const opts = options
        .map(([v, text]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${text}</option>`)
        .join('');
      row.innerHTML = `<span>${label}</span><select>${opts}</select>`;
      row.querySelector('select')!.addEventListener('change', (e) => {
        onChange((e.target as HTMLSelectElement).value);
        this.updatePreview();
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
      if (!match(label)) return;
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.innerHTML = `<span>${label}: <strong data-rv>${value}${suffix}</strong></span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="width:220px;" />`;
      const rv = row.querySelector('[data-rv]')!;
      row.querySelector('input')!.addEventListener('input', (e) => {
        const v = Number((e.target as HTMLInputElement).value);
        rv.textContent = `${v}${suffix}`;
        onChange(v);
        this.updatePreview();
      });
      this.bodyEl.appendChild(row);
    };

    const addToggle = (label: string, value: boolean, onChange: (v: boolean) => void) => {
      if (!match(label)) return;
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.innerHTML = `<span>${label}</span><button class="btn" style="min-width:96px;">${value ? RO.SETTINGS.ON : RO.SETTINGS.OFF}</button>`;
      const btn = row.querySelector('button')!;
      btn.addEventListener('click', () => {
        const next = !value;
        value = next;
        btn.textContent = next ? RO.SETTINGS.ON : RO.SETTINGS.OFF;
        onChange(next);
        this.updatePreview();
      });
      this.bodyEl.appendChild(row);
    };

    if (searchingAll || this.activeTab === 'video') {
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
    }

    if (searchingAll || this.activeTab === 'lens') {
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
    }

    if (searchingAll || this.activeTab === 'audio') {
      addRange(RO.SETTINGS.MASTER_VOL, s.masterVolume, 0, 100, 5, '%', (v) => this.settings.update({ masterVolume: v }));
      addRange('Volum Muzică Adaptivă', s.musicVolume, 0, 100, 5, '%', (v) => this.settings.update({ musicVolume: v }));
      addRange(RO.SETTINGS.SFX_VOL, s.sfxVolume, 0, 100, 5, '%', (v) => this.settings.update({ sfxVolume: v }));
      addRange('Volum Voci & Dialoguri', s.voiceVolume, 0, 100, 5, '%', (v) => this.settings.update({ voiceVolume: v }));
      addRange('Volum Interfață UI', s.uiVolume, 0, 100, 5, '%', (v) => this.settings.update({ uiVolume: v }));
      addRange(RO.SETTINGS.AMBIENCE_VOL, s.ambienceVolume, 0, 100, 5, '%', (v) =>
        this.settings.update({ ambienceVolume: v })
      );
    }

    if (searchingAll || this.activeTab === 'gameplay') {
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
    }

    if (searchingAll || this.activeTab === 'hud') {
      addSelect(
        'Mod Interfață HUD',
        s.hudMode,
        [
          ['minimal', 'Minimal (Implicit · ≤4 elemente)'],
          ['standard', 'Standard (Echilibrat + Minimapa)'],
          ['complet', 'Complet (Toate elementele & telemetrie)'],
        ],
        (v) => this.settings.update({ hudMode: v as 'minimal' | 'standard' | 'complet' })
      );
      addRange('Scalare HUD', s.hudScale, 75, 150, 5, '%', (v) => this.settings.update({ hudScale: v }));
      addRange('Opacitate HUD', s.hudOpacity, 40, 100, 5, '%', (v) => this.settings.update({ hudOpacity: v }));
      addToggle('Afișează Minimapă (Standard/Complet)', s.hudShowMinimap, (v) =>
        this.settings.update({ hudShowMinimap: v })
      );
      addToggle('Afișează Obiectiv Activ', s.hudShowObjective, (v) =>
        this.settings.update({ hudShowObjective: v })
      );
      addToggle('Afișează Bare Vitale', s.hudShowVitals, (v) => this.settings.update({ hudShowVitals: v }));
      addToggle('Afișează Busolă & Repere', s.hudShowCompass, (v) =>
        this.settings.update({ hudShowCompass: v })
      );
    }

    if (searchingAll || this.activeTab === 'controls') {
      (Object.keys(ACTION_LABELS_RO) as ActionName[]).forEach((action) => {
        const label = ACTION_LABELS_RO[action];
        if (!match(label)) return;
        const row = document.createElement('div');
        row.className = 'setting-row';
        row.innerHTML = `<span>${label}</span><button class="btn" style="min-width:120px;font-family:var(--font-mono);">${s.keybinds[action]}</button>`;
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

    if (searchingAll || this.activeTab === 'accessibility') {
      addToggle('Reduce Mișcarea Camerei (Reduce Motion)', s.reduceMotion, (v) =>
        this.settings.update({ reduceMotion: v })
      );
      addToggle('Reduce Efectele Stroboscopice (Reduce Flashing)', s.reduceFlashing, (v) =>
        this.settings.update({ reduceFlashing: v })
      );
      addToggle('Fără Jumpscare-uri Bruște (No-Jumpscare)', s.noJumpscare, (v) =>
        this.settings.update({ noJumpscare: v })
      );
      addSelect(
        'Filtru Daltonism (Colorblind)',
        s.colorblindMode,
        [
          ['off', 'Oprit'],
          ['protanopia', 'Protanopie (Roșu-Verde)'],
          ['deuteranopia', 'Deuteranopie (Verde-Roșu)'],
          ['tritanopia', 'Tritanopie (Albastru-Galben)'],
        ],
        (v) =>
          this.settings.update({
            colorblindMode: v as 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia',
          })
      );
      addSelect(
        'Mărime Subtitrări',
        s.subtitleSize,
        [
          ['small', 'Mică (13 px)'],
          ['medium', 'Medie (16 px)'],
          ['large', 'Mare (20 px)'],
        ],
        (v) => this.settings.update({ subtitleSize: v as 'small' | 'medium' | 'large' })
      );
    }

    if (this.bodyEl.children.length === 0) {
      this.bodyEl.innerHTML = `<div style="padding:20px;text-align:center;color:#93a6bc;">Nicio setare găsită pentru „${this.searchQuery}”.</div>`;
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
