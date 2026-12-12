import * as THREE from 'three';
import type { AchievementId, AchievementManager } from '../core/AchievementManager';
import {
  CHARACTER_PRESETS,
  type MainCharacterProfile,
  type PlayerAccessory,
  type PlayerBodyBuild,
  type PlayerHairStyle,
  type PlayerOutfitStyle,
  type PlayerPerkId,
  type PlayerProfileManager,
} from '../core/PlayerProfileManager';
import { createHumanoidRig, type AnimatedHumanoid, type GarmentStyleType } from '../world/HumanoidRig';

/**
 * Full-Screen Live-3D Main Character Creator + Achievement Unlocks Showcase:
 * - Customize ONE persistent survivor profile shared across all save worlds
 * - Unlock exclusive Muscular build, Hunter Trenchcoat, Detective Hat, NVG Visor, Police Uniform & SAS Gear via Achievements
 */
export class CharacterCreatorUI {
  private root: HTMLDivElement;
  private draft: MainCharacterProfile;
  private activeTab: 'customize' | 'achievements' = 'customize';
  private lockHintText = '';
  private onSaveCb: ((profile: MainCharacterProfile) => void) | null = null;
  private onCancelCb: (() => void) | null = null;
  private allowCancel = true;

  private previewCanvas: HTMLCanvasElement | null = null;
  private previewRenderer: THREE.WebGLRenderer | null = null;
  private previewScene: THREE.Scene | null = null;
  private previewCamera: THREE.PerspectiveCamera | null = null;
  private previewRig: AnimatedHumanoid | null = null;
  private previewRaf = 0;
  private previewYaw = 0.25;
  private previewTime = 0;
  private isDraggingPreview = false;
  private lastDragX = 0;
  private onWindowMouseUpBound = () => {
    this.isDraggingPreview = false;
  };

  constructor(
    uiRoot: HTMLElement,
    private profileManager: PlayerProfileManager,
    private achievements: AchievementManager
  ) {
    this.draft = this.profileManager.get();
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '55';
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public setTab(tab: 'customize' | 'achievements'): void {
    this.activeTab = tab;
    if (this.isOpen) this.refreshUiAndPreview();
  }

  public open(
    onSave: (profile: MainCharacterProfile) => void,
    onCancel?: () => void,
    allowCancel = true
  ): void {
    this.draft = this.profileManager.get();
    this.activeTab = 'customize';
    this.lockHintText = '';
    this.onSaveCb = onSave;
    this.onCancelCb = onCancel ?? null;
    this.allowCancel = allowCancel;
    this.render();
    this.root.classList.remove('hidden');
    this.startPreview();
  }

  public close(): void {
    this.stopPreview();
    this.root.classList.add('hidden');
  }

  private isOptionUnlocked(achId?: AchievementId): boolean {
    if (!achId) return true;
    return this.achievements.isUnlocked(achId);
  }

  private getLockTooltip(achId?: AchievementId): string {
    if (!achId) return '';
    const def = this.achievements.getDef(achId);
    return def ? `Blocat — Realizarea "${def.titleRo}": ${def.descRo}` : 'Blocat';
  }

  private render(): void {
    const d = this.draft;
    const unlockedCount = this.achievements.getUnlockedCount();
    const totalAch = this.achievements.getAllStatus().length;

    const swatchRow = (
      list: { label: string; hex: number; unlockAchievement?: AchievementId }[],
      selected: number,
      attr: string
    ) =>
      list
        .map((item) => {
          const unlocked = this.isOptionUnlocked(item.unlockAchievement);
          const tip = unlocked ? item.label : this.getLockTooltip(item.unlockAchievement);
          return `<button class="cc-swatch ${item.hex === selected ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-${attr}="${item.hex}" data-lock="${item.unlockAchievement ?? ''}" title="${tip}" style="background:#${item.hex.toString(16).padStart(6, '0')};${!unlocked ? 'opacity:0.42;position:relative;' : ''}">${!unlocked ? '×' : ''}</button>`;
        })
        .join('');

    const optionButtons = <T extends string>(
      opts: { id: T; label: string; unlockAchievement?: AchievementId }[],
      selected: T,
      attr: string
    ) =>
      opts
        .map((o) => {
          const unlocked = this.isOptionUnlocked(o.unlockAchievement);
          const tip = unlocked ? o.label : this.getLockTooltip(o.unlockAchievement);
          const goldBorder = unlocked && o.unlockAchievement ? 'border-color:#e6c24c;' : '';
          return `<button class="btn ${selected === o.id ? 'btn-primary' : ''}" data-${attr}="${o.id}" data-lock="${o.unlockAchievement ?? ''}" title="${tip}" style="${goldBorder}${!unlocked ? 'opacity:0.5;' : ''}">${!unlocked ? '[B] ' : ''}${o.label}</button>`;
        })
        .join('');

    const achBody = this.achievements
      .getAllStatus()
      .map((entry) => {
        const pct = Math.round((entry.progress / Math.max(1, entry.def.target)) * 100);
        return `
          <div class="upgrade-card" style="border-left:3px solid ${entry.unlocked ? '#52ff9a' : '#c99848'};padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:13.5px;color:${entry.unlocked ? '#7dffb0' : '#eef2f7'};">${entry.def.icon} ${entry.def.titleRo}</strong>
              <span style="font-family:var(--font-mono);font-size:10.5px;font-weight:800;color:${entry.unlocked ? '#52ff9a' : '#e6c24c'};">
                ${entry.unlocked ? '✓ DEBLOCAT' : `${entry.progress} / ${entry.def.target} (${pct}%)`}
              </span>
            </div>
            <div style="font-size:11.5px;color:#a8b6c8;">${entry.def.descRo}</div>
            <div style="font-family:var(--font-mono);font-size:10.5px;color:#ffd43b;">${entry.def.rewardRo}</div>
          </div>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="panel-card cc-shell">
        <div class="inv-header" style="margin-bottom:8px;padding-bottom:8px;">
          <div>
            <div class="inv-title">CREARE PERSONAJ PRINCIPAL · BRĂNEȘTI</div>
            <div class="inv-sub">ACELASI PERSONAJ PE TOATE LUMILE · REALIZĂRI DEBLOCATE: ${unlockedCount}/${totalAch}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn ${this.activeTab === 'customize' ? 'btn-primary' : ''}" data-cc-tab="customize">Personalizare 3D</button>
            <button class="btn ${this.activeTab === 'achievements' ? 'btn-primary' : ''}" data-cc-tab="achievements">Realizări (${unlockedCount}/${totalAch})</button>
            ${this.activeTab === 'customize' ? `<button class="btn" data-cc-random>Aleatoriu</button>` : ''}
            ${this.allowCancel ? `<button class="btn" data-cc-cancel>Inapoi</button>` : ''}
          </div>
        </div>

        ${
          this.activeTab === 'achievements'
            ? `
          <div style="font-size:12.5px;color:#c2d0e2;margin-bottom:10px;">
            Fiecare Realizare deblocata in Branesti adauga permanent haine, palarii, vizoare sau constitutia <strong>Musculos</strong> in Creatorul de Personaj!
          </div>
          <div class="upgrade-grid" style="max-height:66vh;overflow-y:auto;padding-right:4px;">${achBody}</div>
        `
            : `
        <div class="cc-grid">
          <div class="cc-preview-col">
            <canvas class="cc-preview-canvas" width="290" height="360"></canvas>
            <div class="cc-preview-hint">PREVIZUALIZARE LIVE 3D · TRAGE CU MOUSE-UL PENTRU ROTIRE</div>
            ${
              this.lockHintText
                ? `<div style="padding:7px 9px;border-radius:3px;background:rgba(201,152,72,0.16);border:1px solid #c99848;color:#ffe6b8;font-size:11px;line-height:1.35;text-align:center;">${this.lockHintText}</div>`
                : ''
            }
          </div>

          <div class="cc-controls-col">
            <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:10px;">
              <div class="cc-field">
                <label>NUMELE SUPRAVIETUITORULUI</label>
                <input class="cc-input" type="text" maxlength="22" data-cc-name value="${d.name.replace(/"/g, '&quot;')}" placeholder="Ex: Tudor..." style="padding:7px 10px;font-size:13.5px;" />
              </div>
              <div class="cc-field">
                <label>CONSTITUTIE (★ = REALIZARE)</label>
                <div class="cc-btn-row">${optionButtons(CHARACTER_PRESETS.builds, d.bodyBuild, 'cc-build')}</div>
              </div>
            </div>

            <div class="cc-field">
              <label>TINUTA / UNIFORMA SPECIALA</label>
              <div class="cc-btn-row">${optionButtons(CHARACTER_PRESETS.outfits, d.outfitStyle, 'cc-outfit')}</div>
            </div>

            <div class="cc-field">
              <label>STIL PAR / PALARIE / CAGULA</label>
              <div class="cc-btn-row">${optionButtons(CHARACTER_PRESETS.hairs, d.hairStyle, 'cc-hair')}</div>
            </div>

            <div class="cc-field">
              <label>ACCESORIU / VIZOR</label>
              <div class="cc-btn-row">${optionButtons(CHARACTER_PRESETS.accessories, d.accessory, 'cc-acc')}</div>
            </div>

            <div class="cc-swatch-grid">
              <div class="cc-field"><label>TON PIELE</label><div class="cc-swatches">${swatchRow(CHARACTER_PRESETS.skins, d.skinColor, 'skin')}</div></div>
              <div class="cc-field"><label>CULOARE PAR / PALARIE</label><div class="cc-swatches">${swatchRow(CHARACTER_PRESETS.hairColors, d.hairColor, 'haircol')}</div></div>
              <div class="cc-field"><label>GEACA (SI MANECI 3D)</label><div class="cc-swatches">${swatchRow(CHARACTER_PRESETS.jackets, d.jacketColor, 'jacket')}</div></div>
              <div class="cc-field"><label>MANUSI TACTICE 3D</label><div class="cc-swatches">${swatchRow(CHARACTER_PRESETS.gloves, d.gloveColor, 'glove')}</div></div>
            </div>

            <div class="cc-field">
              <label>SPECIALIZARE DE START</label>
              <div class="cc-perks">
                ${CHARACTER_PRESETS.perks
                  .map(
                    (p) => `
                  <button class="cc-perk-card ${d.perk === p.id ? 'active' : ''}" data-cc-perk="${p.id}" style="padding:7px 9px;">
                    <strong>${p.name}</strong>
                    <span>${p.desc}</span>
                  </button>`
                  )
                  .join('')}
              </div>
            </div>

            <button class="btn btn-primary" data-cc-save style="margin-top:4px;padding:10px 16px;font-size:14.5px;">
              SALVEAZA PERSONAJUL PRINCIPAL &amp; CONTINUA
            </button>
          </div>
        </div>
        `
        }
      </div>
    `;

    this.root.querySelectorAll('[data-cc-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.activeTab = (b as HTMLElement).dataset.ccTab as 'customize' | 'achievements';
        this.refreshUiAndPreview();
      })
    );

    this.root.querySelector('[data-cc-cancel]')?.addEventListener('click', () => {
      this.close();
      this.onCancelCb?.();
    });

    if (this.activeTab !== 'customize') return;

    this.previewCanvas = this.root.querySelector('.cc-preview-canvas');

    const nameInput = this.root.querySelector('[data-cc-name]') as HTMLInputElement | null;
    nameInput?.addEventListener('input', () => {
      this.draft.name = nameInput.value;
    });

    const guardUnlock = (el: HTMLElement): boolean => {
      const lockId = el.dataset.lock as AchievementId | '';
      if (lockId && !this.achievements.isUnlocked(lockId)) {
        this.lockHintText = this.getLockTooltip(lockId);
        this.refreshUiAndPreview();
        return false;
      }
      this.lockHintText = '';
      return true;
    };

    this.root.querySelectorAll('[data-cc-build]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.bodyBuild = el.dataset.ccBuild as PlayerBodyBuild;
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-cc-outfit]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.outfitStyle = el.dataset.ccOutfit as PlayerOutfitStyle;
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-cc-hair]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.hairStyle = el.dataset.ccHair as PlayerHairStyle;
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-cc-acc]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.accessory = el.dataset.ccAcc as PlayerAccessory;
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-skin]').forEach((b) =>
      b.addEventListener('click', () => {
        this.draft.skinColor = Number((b as HTMLElement).dataset.skin);
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-haircol]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.hairColor = Number(el.dataset.haircol);
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-jacket]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.jacketColor = Number(el.dataset.jacket);
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-glove]').forEach((b) =>
      b.addEventListener('click', () => {
        const el = b as HTMLElement;
        if (!guardUnlock(el)) return;
        this.draft.gloveColor = Number(el.dataset.glove);
        this.refreshUiAndPreview();
      })
    );
    this.root.querySelectorAll('[data-cc-perk]').forEach((b) =>
      b.addEventListener('click', () => {
        this.draft.perk = (b as HTMLElement).dataset.ccPerk as PlayerPerkId;
        this.refreshUiAndPreview();
      })
    );

    this.root.querySelector('[data-cc-random]')?.addEventListener('click', () => {
      const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
      const availBuilds = CHARACTER_PRESETS.builds.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availOutfits = CHARACTER_PRESETS.outfits.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availHairs = CHARACTER_PRESETS.hairs.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availAccs = CHARACTER_PRESETS.accessories.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availJackets = CHARACTER_PRESETS.jackets.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availGloves = CHARACTER_PRESETS.gloves.filter((x) => this.isOptionUnlocked(x.unlockAchievement));
      const availHairCols = CHARACTER_PRESETS.hairColors.filter((x) => this.isOptionUnlocked(x.unlockAchievement));

      this.draft.bodyBuild = pick(availBuilds).id;
      this.draft.outfitStyle = pick(availOutfits).id;
      this.draft.hairStyle = pick(availHairs).id;
      this.draft.accessory = pick(availAccs).id;
      this.draft.skinColor = pick(CHARACTER_PRESETS.skins).hex;
      this.draft.jacketColor = pick(availJackets).hex;
      this.draft.gloveColor = pick(availGloves).hex;
      this.draft.hairColor = pick(availHairCols).hex;
      this.draft.perk = pick(CHARACTER_PRESETS.perks).id;
      this.lockHintText = '';
      this.refreshUiAndPreview();
    });

    this.root.querySelector('[data-cc-save]')?.addEventListener('click', () => {
      this.profileManager.save(this.draft);
      const saved = this.profileManager.get();
      this.close();
      this.onSaveCb?.(saved);
    });

    if (this.previewCanvas) {
      this.previewCanvas.addEventListener('mousedown', (e) => {
        this.isDraggingPreview = true;
        this.lastDragX = e.clientX;
      });
      window.removeEventListener('mouseup', this.onWindowMouseUpBound);
      window.addEventListener('mouseup', this.onWindowMouseUpBound);
      this.previewCanvas.addEventListener('mousemove', (e) => {
        if (!this.isDraggingPreview) return;
        this.previewYaw += (e.clientX - this.lastDragX) * 0.015;
        this.lastDragX = e.clientX;
      });
    }
  }

  private refreshUiAndPreview(): void {
    this.stopPreview();
    this.render();
    if (this.activeTab === 'customize') this.startPreview();
  }

  private startPreview(): void {
    if (!this.previewCanvas) return;
    try {
      this.previewRenderer = new THREE.WebGLRenderer({ canvas: this.previewCanvas, antialias: true, alpha: true });
      this.previewRenderer.setSize(290, 360, false);
      this.previewRenderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      this.previewRenderer.outputColorSpace = THREE.SRGBColorSpace;

      this.previewScene = new THREE.Scene();
      this.previewCamera = new THREE.PerspectiveCamera(34, 290 / 360, 0.1, 20);
      this.previewCamera.position.set(0, 1.18, 3.25);
      this.previewCamera.lookAt(0, 0.96, 0);

      const key = new THREE.DirectionalLight(0xffd7a6, 2.2);
      key.position.set(2.2, 3.0, 2.6);
      const rim = new THREE.DirectionalLight(0x6da8e6, 1.3);
      rim.position.set(-2.5, 2.2, -2.0);
      const hemi = new THREE.HemisphereLight(0x6d7f98, 0x1a1e26, 0.9);
      this.previewScene.add(key, rim, hemi);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.76, 0.1, 24),
        new THREE.MeshStandardMaterial({ color: 0x151b24, roughness: 0.7, metalness: 0.3 })
      );
      pedestal.position.y = -0.05;
      this.previewScene.add(pedestal);

      this.rebuildPreviewRig();

      const tick = () => {
        this.previewRaf = requestAnimationFrame(tick);
        this.previewTime += 0.016;
        this.previewYaw += 0.005;
        if (this.previewRig) {
          this.previewRig.root.rotation.y = this.previewYaw;
          this.previewRig.animate(this.previewTime, 0, false);
        }
        if (this.previewRenderer && this.previewScene && this.previewCamera) {
          this.previewRenderer.render(this.previewScene, this.previewCamera);
        }
      };
      this.previewRaf = requestAnimationFrame(tick);
    } catch {
      // Safe fallback
    }
  }

  private rebuildPreviewRig(): void {
    if (!this.previewScene) return;
    if (this.previewRig) {
      this.previewScene.remove(this.previewRig.root);
      this.previewRig.dispose();
    }
    const d = this.draft;
    const outfitToGarment: Record<PlayerOutfitStyle, GarmentStyleType> = {
      standard: 'field_jacket',
      puffer: 'puffer',
      leather_biker: 'leather_biker',
      denim: 'denim',
      hoodie: 'hoodie',
      flannel: 'flannel',
      parka: 'parka',
      bomber: 'bomber',
      tracksuit: 'tracksuit',
      trenchcoat: 'trenchcoat',
      police_tactical: 'police_patrol',
      sas_armor: 'sas_armor',
    };
    this.previewRig = createHumanoidRig('civilian', {
      skinColor: d.skinColor,
      jacketColor: d.jacketColor,
      shirtColor: d.shirtColor,
      pantsColor: d.pantsColor,
      hatColor: d.hairColor,
      hairStyle: d.hairStyle,
      garment: outfitToGarment[d.outfitStyle] ?? 'field_jacket',
      bodyBuild: d.bodyBuild,
      longCoat: d.outfitStyle === 'trenchcoat',
      policeUniform: d.outfitStyle === 'police_tactical',
      sasVest: d.outfitStyle === 'sas_armor',
      glasses: d.accessory === 'glasses',
      aviatorShades: d.accessory === 'aviator',
      nvgVisor: d.accessory === 'nvg_visor',
      scarfColor: d.accessory === 'scarf' ? d.scarfColor : undefined,
      hasBackpack: true,
      prop: 'lantern',
    });
    this.previewScene.add(this.previewRig.root);
  }

  private stopPreview(): void {
    cancelAnimationFrame(this.previewRaf);
    if (this.previewRig) {
      this.previewRig.dispose();
      this.previewRig = null;
    }
    if (this.previewRenderer) {
      this.previewRenderer.dispose();
      this.previewRenderer = null;
    }
    this.previewScene = null;
    this.previewCamera = null;
  }

  public dispose(): void {
    window.removeEventListener('mouseup', this.onWindowMouseUpBound);
    this.stopPreview();
    this.root.remove();
  }
}
