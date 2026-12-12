import type { DayPhase, WeatherState } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { ActiveDialogue } from '../gameplay/NpcSystem';
import type { ActiveSpecialEventHud } from '../gameplay/WorldEventSystem';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { ActivePrompt } from '../player/InteractionSystem';
import { getItemSvgIcon } from './ItemIcons';
import { uiIcon } from './UiIcons';

export interface ScreenWaypointMarker {
  xPct: number;
  yPct: number;
  distM: number;
  label: string;
  color: string;
  onScreen: boolean;
}

export interface HudRenderState {
  visible: boolean;
  yaw: number;
  zoneName: string;
  nearestLandmarkHint: string;
  objectiveText: string;
  day: number;
  timeStr: string;
  phase: DayPhase;
  weather: WeatherState;
  cordonLevel: number;
  nightsSurvived: number;
  health: number;
  sanity: number;
  hunger: number;
  stamina: number;
  flashlightOn: boolean;
  flashlightBattery: number;
  alertValue: number;
  alertTier: number;
  strikes: number;
  wardIntegrity: number | null;
  prompt: ActivePrompt | null;
  inVehicle: boolean;
  carFuel: number;
  carSpeedKmh: number;
  carEngineOn: boolean;
  carLightsOn: boolean;
  carStalled: boolean;
  carCamMode: 'cockpit' | 'chase';
  quickSlots: (ItemId | null)[];
  selectedQuickIndex: number;
  itemCounts: (id: ItemId) => number;
  showFps: boolean;
  fps: number;
  frameMs: number;
  showDebug: boolean;
  debugText: string;
  hideReticle: boolean;
  dialogue: ActiveDialogue | null;
  dangerLevel: number;
  specialEvent?: ActiveSpecialEventHud | null;
  playerX?: number;
  playerZ?: number;
  activeBuffs?: { icon: string; label: string; color: string }[];
  weaponName?: string;
  weaponMag?: number;
  weaponReserve?: number;
  weaponReloading?: boolean;
  consumableHint?: string;
  isBlackoutNight?: boolean;
  wantedDaysLeft?: number;
  targetCombatBar?: { name: string; hp: number; maxHp: number } | null;
  lei?: number;
  screenWaypoint?: ScreenWaypointMarker | null;
  customPinMarker?: ScreenWaypointMarker | null;
  hudMode?: 'minimal' | 'standard' | 'complet' | 'hidden';
  hudScale?: number;
  hudOpacity?: number;
  hudShowObjective?: boolean;
  hudShowVitals?: boolean;
  hudShowCompass?: boolean;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 12;

/**
 * Clean Minimalist Survival-Horror HUD:
 * - Zero cluttered keybind spam on screen
 * - Bottom-center Minecraft-style 9-slot customizable hotbar with fading active item caption
 * - Sleek compact bottom-left vital lines, Lei wallet & conditional Wanted/Flashlight status
 * - On-screen projected 3D waypoint beacons so mission targets & GPS pins are always crystal clear
 */
export class HUD {
  private root: HTMLDivElement;
  private zoneEl: HTMLDivElement;
  private objectiveEl: HTMLDivElement;
  private clockEl: HTMLDivElement;
  private vitalsWrap: HTMLDivElement;
  private healthFill: HTMLDivElement;
  private sanityFill: HTMLDivElement;
  private hungerFill: HTMLDivElement;
  private staminaRow: HTMLDivElement;
  private staminaFill: HTMLDivElement;
  private dangerOverlay: HTMLDivElement;
  private bloodSplashOverlay: HTMLDivElement;
  private leiPill: HTMLDivElement;
  private flashPill: HTMLDivElement;
  private wardRow: HTMLDivElement;
  private quickbarEl: HTMLDivElement;
  private heldCaptionEl: HTMLDivElement;
  private reticleEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private promptRingWrap: HTMLElement;
  private promptRingArc: SVGCircleElement;
  private promptLabelEl: HTMLSpanElement;
  private carBarEl: HTMLDivElement;
  private fpsEl: HTMLDivElement;
  private debugEl: HTMLDivElement;
  private dialogueEl: HTMLDivElement;
  private specialEventEl: HTMLDivElement;
  private statusBannersEl: HTMLDivElement;
  private targetBarEl: HTMLDivElement;
  private hitmarkerEl: HTMLDivElement;
  private waypointEl: HTMLDivElement;
  private customPinEl: HTMLDivElement;
  private dmgArcEl: HTMLDivElement;
  private compassEl: HTMLDivElement;
  private hitmarkerTimer = 0;
  private bloodSplashTimer = 0;
  private dmgArcTimer = 0;
  private dmgArcAngleDeg = 0;
  private objectiveRevealTimer = 0;
  private buffsEl: HTMLDivElement;
  private lastQuickSignature = '';
  private lastBuffSignature = '';
  private lastObjective = '';
  private lastDialogueSig = '';

  constructor(
    uiRoot: HTMLElement,
    private actions?: {
      onOpenInventory?: () => void;
      onOpenPhone?: () => void;
      onOpenFullMap?: () => void;
      onOpenCalls?: () => void;
      onOpenGuide?: () => void;
      onOpenPause?: () => void;
      onCloseDialogue?: () => void;
      onChooseDialogueOption?: (idx: number) => void;
      onSelectQuickSlot?: (index: number) => void;
    }
  ) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root hidden';
    this.root.innerHTML = `
      <div class="hud-danger-vignette" data-danger></div>
      <div class="hud-blood-splash" data-blood-splash></div>
      <div class="hud-dmg-arc hidden" data-dmg-arc>
        <svg viewBox="0 0 220 220" width="220" height="220">
          <path d="M 65 24 A 92 92 0 0 1 155 24" fill="none" stroke="#ff2a3c" stroke-width="9" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="hud-3d-wp hidden" data-wp-mission></div>
      <div class="hud-3d-wp hidden" data-wp-pin></div>

      <div class="hud-fps-box hidden" data-fps>60 FPS</div>
      <div class="hud-objective-clean" data-obj></div>
      <div class="hud-debug-box hidden" data-debug></div>

      <div class="hud-top-center">
        <div class="hud-compass-ribbon hidden" data-compass></div>
        <div class="hud-zone-clean" data-zone>${RO.ZONES.PARC}</div>
        <div data-status-banners></div>
        <div class="hud-special-event hidden" data-special-event></div>
        <div class="hud-special-event hidden" data-target-bar style="border-left-color:#ff4d4d;min-width:220px;"></div>
      </div>

      <div class="hud-top-right-clean">
        <div class="hud-clock-clean" data-clock></div>
      </div>

      <div class="hud-bottom-left-clean" data-vitals>
        <div class="hud-slim-bar"><span class="hud-sb-dot" style="background:#e05252;"></span><div class="hud-sb-track"><div class="hud-sb-fill" data-hp-fill style="background:#e05252;width:100%"></div></div></div>
        <div class="hud-slim-bar"><span class="hud-sb-dot" style="background:#66b8eb;"></span><div class="hud-sb-track"><div class="hud-sb-fill" data-san-fill style="background:#66b8eb;width:100%"></div></div></div>
        <div class="hud-slim-bar"><span class="hud-sb-dot" style="background:#e0a444;"></span><div class="hud-sb-track"><div class="hud-sb-fill" data-hun-fill style="background:#e0a444;width:100%"></div></div></div>
        <div class="hud-slim-bar hidden" data-stam-row><span class="hud-sb-dot" style="background:#5ad895;"></span><div class="hud-sb-track"><div class="hud-sb-fill" data-stam-fill style="background:#5ad895;width:100%"></div></div></div>
        <div class="hud-slim-bar hidden" data-ward-row></div>
        <div class="hud-meta-chips">
          <span class="hud-chip-lei" data-lei>120 LEI</span>
          <span class="hud-chip-flash" data-flash>F 100%</span>
        </div>
        <div class="hud-buffs-row" data-buffs></div>
      </div>

      <div class="hud-bottom-center-mc">
        <div class="hud-held-caption hidden" data-held-caption></div>
        <div class="hud-mc-hotbar" data-quickbar></div>
      </div>

      <div class="hud-reticle" data-reticle></div>
      <div class="hud-hitmarker" data-hitmarker>
        <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <line x1="4" y1="4" x2="9" y2="9"/><line x1="20" y1="4" x2="15" y2="9"/>
          <line x1="4" y1="20" x2="9" y2="15"/><line x1="20" y1="20" x2="15" y2="15"/>
        </svg>
      </div>
      <div class="hud-prompt hidden" data-prompt>
        <div class="hud-svg-ring-wrap hidden" data-ring-wrap>
          <svg width="28" height="28" viewBox="0 0 30 30">
            <circle cx="15" cy="15" r="12" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2.6"></circle>
            <circle data-ring-arc cx="15" cy="15" r="12" fill="none" stroke="#f0b84c" stroke-width="2.8"
              stroke-linecap="round"
              stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(2)}"
              stroke-dashoffset="${RING_CIRCUMFERENCE.toFixed(2)}"
              transform="rotate(-90 15 15)"></circle>
          </svg>
          <span class="hud-ring-key">E</span>
        </div>
        <span data-prompt-label></span>
      </div>
      <div class="hud-car-bar hidden" data-carbar></div>
      <div class="npc-dialogue-box hidden" data-dialogue></div>
    `;

    this.zoneEl = this.root.querySelector('[data-zone]')!;
    this.objectiveEl = this.root.querySelector('[data-obj]')!;
    this.clockEl = this.root.querySelector('[data-clock]')!;
    this.vitalsWrap = this.root.querySelector('[data-vitals]')!;
    this.healthFill = this.root.querySelector('[data-hp-fill]')!;
    this.sanityFill = this.root.querySelector('[data-san-fill]')!;
    this.hungerFill = this.root.querySelector('[data-hun-fill]')!;
    this.staminaRow = this.root.querySelector('[data-stam-row]')!;
    this.staminaFill = this.root.querySelector('[data-stam-fill]')!;
    this.dangerOverlay = this.root.querySelector('[data-danger]')!;
    this.bloodSplashOverlay = this.root.querySelector('[data-blood-splash]')!;
    this.leiPill = this.root.querySelector('[data-lei]')!;
    this.flashPill = this.root.querySelector('[data-flash]')!;
    this.wardRow = this.root.querySelector('[data-ward-row]')!;
    this.quickbarEl = this.root.querySelector('[data-quickbar]')!;
    this.heldCaptionEl = this.root.querySelector('[data-held-caption]')!;
    this.reticleEl = this.root.querySelector('[data-reticle]')!;
    this.promptEl = this.root.querySelector('[data-prompt]')!;
    this.promptRingWrap = this.root.querySelector('[data-ring-wrap]')!;
    this.promptRingArc = this.root.querySelector('[data-ring-arc]') as SVGCircleElement;
    this.promptLabelEl = this.root.querySelector('[data-prompt-label]')!;
    this.carBarEl = this.root.querySelector('[data-carbar]')!;
    this.fpsEl = this.root.querySelector('[data-fps]')!;
    this.debugEl = this.root.querySelector('[data-debug]')!;
    this.dialogueEl = this.root.querySelector('[data-dialogue]')!;
    this.specialEventEl = this.root.querySelector('[data-special-event]')!;
    this.statusBannersEl = this.root.querySelector('[data-status-banners]')!;
    this.targetBarEl = this.root.querySelector('[data-target-bar]')!;
    this.hitmarkerEl = this.root.querySelector('[data-hitmarker]')!;
    this.waypointEl = this.root.querySelector('[data-wp-mission]')!;
    this.customPinEl = this.root.querySelector('[data-wp-pin]')!;
    this.dmgArcEl = this.root.querySelector('[data-dmg-arc]')!;
    this.compassEl = this.root.querySelector('[data-compass]')!;
    this.buffsEl = this.root.querySelector('[data-buffs]')!;

    this.dialogueEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const choiceBtn = target.closest('[data-choice-idx]') as HTMLElement | null;
      if (choiceBtn) {
        e.stopPropagation();
        this.actions?.onChooseDialogueOption?.(Number(choiceBtn.dataset.choiceIdx));
        return;
      }
      if (target.dataset.closeDlg !== undefined) {
        e.stopPropagation();
        this.actions?.onCloseDialogue?.();
      }
    });

    uiRoot.appendChild(this.root);
  }

  public flashHitmarker(isKill = false): void {
    this.hitmarkerTimer = isKill ? 0.28 : 0.14;
    this.hitmarkerEl.style.color = isKill ? '#ff4d4d' : '#ffffff';
    this.hitmarkerEl.classList.add('show');
  }

  public flashBloodSplash(): void {
    this.bloodSplashTimer = 0.65;
    this.bloodSplashOverlay.style.opacity = '0.85';
  }

  public flashDamageFrom(relativeAngleRad: number): void {
    this.dmgArcAngleDeg = (relativeAngleRad * 180) / Math.PI;
    this.dmgArcTimer = 1.05;
    this.dmgArcEl.classList.remove('hidden');
    this.dmgArcEl.style.transform = `translate(-50%, -50%) rotate(${this.dmgArcAngleDeg.toFixed(1)}deg)`;
    this.dmgArcEl.style.opacity = '0.95';
  }

  public update(s: HudRenderState): void {
    this.root.classList.toggle('hidden', !s.visible);
    if (!s.visible) return;

    const mode = s.hudMode ?? 'minimal';
    const isMinimal = mode === 'minimal';
    const isComplet = mode === 'complet';
    const scale = Math.max(0.75, Math.min(1.5, (s.hudScale ?? 100) / 100));
    const opacity = Math.max(0.4, Math.min(1.0, (s.hudOpacity ?? 92) / 100));
    this.root.style.setProperty('--hud-scale', scale.toFixed(2));
    this.root.style.setProperty('--hud-opacity', opacity.toFixed(2));
    this.root.dataset.hudMode = mode;

    // Compass ribbon (Standard / Complet when toggled on; hidden in Minimal to stay <=4 elements)
    const showCompass = !isMinimal && (s.hudShowCompass ?? true);
    this.compassEl.classList.toggle('hidden', !showCompass);
    if (showCompass) {
      const deg = Math.round(((((-s.yaw * 180) / Math.PI) % 360) + 360) % 360);
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SV', 'V', 'NV'];
      const card = dirs[Math.round(deg / 45) % 8];
      const lm = s.nearestLandmarkHint ? ` · ${s.nearestLandmarkHint}` : '';
      this.compassEl.textContent = `${card} ${String(deg).padStart(3, '0')}°${lm}`;
    }

    this.zoneEl.classList.toggle('hidden', isMinimal);
    this.zoneEl.textContent = s.zoneName;

    // Compact single-line mission objective top-left (auto-hides in Minimal after 6s fade-in)
    const shortObj = s.objectiveText.split('—')[0].trim();
    if (shortObj !== this.lastObjective) {
      this.lastObjective = shortObj;
      this.objectiveRevealTimer = 6.0;
      this.objectiveEl.innerHTML = `<span class="hud-obj-star">★</span><span>${shortObj}</span>`;
    }
    if (this.objectiveRevealTimer > 0) {
      this.objectiveRevealTimer = Math.max(0, this.objectiveRevealTimer - 0.016);
    }
    const showObj = (s.hudShowObjective ?? true) && (!isMinimal || this.objectiveRevealTimer > 0);
    this.objectiveEl.classList.toggle('hidden', !showObj);
    this.objectiveEl.style.top = s.showFps ? '44px' : '14px';

    // Crisp minimal top-right clock (includes Cordon Level in Complet, zone hint in Minimal)
    this.clockEl.textContent = isComplet
      ? `ZIUA ${s.day} · ${s.timeStr} · CL${s.cordonLevel} · ${s.phase}`
      : isMinimal
      ? `Z${s.day} · ${s.timeStr} · ${s.zoneName}`
      : `ZIUA ${s.day} · ${s.timeStr}`;

    // Directional damage indicator decay
    if (this.dmgArcTimer > 0) {
      this.dmgArcTimer = Math.max(0, this.dmgArcTimer - 0.016);
      this.dmgArcEl.style.opacity = Math.min(0.95, (this.dmgArcTimer / 1.05) * 0.95).toFixed(2);
      if (this.dmgArcTimer <= 0) this.dmgArcEl.classList.add('hidden');
    }

    const hp = Math.round(s.health);
    const san = Math.round(s.sanity);
    const hun = Math.round(s.hunger);
    this.healthFill.style.width = `${hp}%`;
    this.sanityFill.style.width = `${san}%`;
    this.hungerFill.style.width = `${hun}%`;

    const stam = Math.round(s.stamina);
    this.staminaRow.classList.toggle('hidden', stam >= 98);
    if (stam < 98) {
      this.staminaFill.style.width = `${stam}%`;
    }

    this.dangerOverlay.style.opacity = Math.max(0, Math.min(0.85, s.dangerLevel)).toFixed(2);
    if (this.bloodSplashTimer > 0) {
      this.bloodSplashTimer = Math.max(0, this.bloodSplashTimer - 0.016);
      this.bloodSplashOverlay.style.opacity = (this.bloodSplashTimer / 0.65 * 0.85).toFixed(2);
    } else {
      this.bloodSplashOverlay.style.opacity = '0';
    }

    const showVitals = s.hudShowVitals ?? true;
    this.vitalsWrap.classList.toggle('hidden', !showVitals);
    const allHigh = hp > 85 && san > 85 && hun > 85 && s.wardIntegrity === null && stam >= 98;
    this.vitalsWrap.style.opacity = isComplet ? '1.0' : allHigh ? (isMinimal ? '0.18' : '0.68') : '1.0';

    if (s.wardIntegrity !== null) {
      this.wardRow.classList.remove('hidden');
      this.wardRow.innerHTML = `<span class="hud-sb-dot" style="background:#5ad895;"></span><div class="hud-sb-track"><div class="hud-sb-fill" style="background:#5ad895;width:${Math.round(s.wardIntegrity)}%"></div></div>`;
    } else {
      this.wardRow.classList.add('hidden');
    }

    if (typeof s.lei === 'number') {
      this.leiPill.textContent = `${Math.max(0, Math.round(s.lei))} LEI`;
    }
    this.flashPill.innerHTML = `${uiIcon('flashlight', 12, '#ffd43b')} ${Math.round(s.flashlightBattery)}%`;
    this.flashPill.classList.toggle('on', s.flashlightOn);

    // Active Buffs
    const buffs = s.activeBuffs ?? [];
    const buffSig = buffs.map((b) => b.label).join('|');
    if (buffSig !== this.lastBuffSignature) {
      this.lastBuffSignature = buffSig;
      this.buffsEl.innerHTML = buffs
        .map((b) => `<span class="hud-buff-pill" style="border-left-color:${b.color};color:${b.color};">${b.label}</span>`)
        .join('');
    }

    // Active Special Hour Event strip
    const ev = s.specialEvent;
    if (ev) {
      const dist =
        s.playerX !== undefined && s.playerZ !== undefined
          ? Math.round(Math.hypot(ev.x - s.playerX, ev.z - s.playerZ))
          : 0;
      const mins = Math.floor(ev.timeRemaining / 60);
      const secs = Math.floor(ev.timeRemaining % 60);
      const tStr = `${mins}:${String(secs).padStart(2, '0')}`;
      this.specialEventEl.classList.remove('hidden');
      this.specialEventEl.style.borderLeftColor = ev.accentColor;
      this.specialEventEl.innerHTML = `
        <div class="se-top">
          <span class="se-tag" style="background:${ev.accentColor};">${ev.icon}</span>
          <span class="se-title">${ev.titleRo}</span>
          <span class="se-timer">${tStr} · ${dist}m</span>
        </div>
      `;
    } else {
      this.specialEventEl.classList.add('hidden');
    }

    // Blackout Night & Wanted Status Banners (ONLY shown when active)
    let bannersHtml = '';
    if (s.isBlackoutNight) {
      bannersHtml += `<div class="hud-status-banner blackout">PANĂ DE CURENT · FĂRĂ SEMNAL 112</div>`;
    }
    if ((s.wantedDaysLeft ?? 0) > 0) {
      bannersHtml += `<div class="hud-status-banner wanted">CĂUTAT DE POLIȚIE · ${s.wantedDaysLeft} ${s.wantedDaysLeft === 1 ? 'ZI' : 'ZILE'}</div>`;
    }
    if (this.statusBannersEl.innerHTML !== bannersHtml) {
      this.statusBannersEl.innerHTML = bannersHtml;
    }

    // Combat HP bar (appears cleanly when shooting a monster/target)
    if (s.targetCombatBar && s.targetCombatBar.hp > 0) {
      const pct = Math.max(0, Math.min(100, Math.round((s.targetCombatBar.hp / Math.max(1, s.targetCombatBar.maxHp)) * 100)));
      this.targetBarEl.classList.remove('hidden');
      this.targetBarEl.innerHTML = `
        <div class="se-top"><span class="se-title" style="color:#ff8080;">${s.targetCombatBar.name}</span><span class="se-timer" style="color:#ffd0d0;">${s.targetCombatBar.hp}/${s.targetCombatBar.maxHp}</span></div>
        <div class="hud-bar-track" style="margin-top:4px;height:5px;"><div class="hud-bar-fill" style="background:#e03131;width:${pct}%"></div></div>
      `;
    } else {
      this.targetBarEl.classList.add('hidden');
    }

    // 3D Projected On-Screen Waypoints (Mission Star + Custom GPS Pin)
    this.updateScreenMarker(this.waypointEl, s.screenWaypoint ?? null, '★');
    this.updateScreenMarker(this.customPinEl, s.customPinMarker ?? null, '◆');

    // Fade hitmarker smoothly
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - 0.016);
      if (this.hitmarkerTimer <= 0) this.hitmarkerEl.classList.remove('show');
    }

    // Active Held Item Caption right above bottom-center Minecraft hotbar
    const activeSlotItem = s.quickSlots[s.selectedQuickIndex] ?? null;
    if (s.weaponName) {
      this.heldCaptionEl.classList.remove('hidden');
      this.heldCaptionEl.innerHTML = `<strong>${s.weaponName}</strong> <span class="hud-cap-ammo">${s.weaponReloading ? 'INCARCARE...' : `${s.weaponMag ?? 0} / ${s.weaponReserve ?? 0}`}</span>`;
    } else if (s.consumableHint) {
      this.heldCaptionEl.classList.remove('hidden');
      this.heldCaptionEl.innerHTML = `<span style="color:#ffd866;">${s.consumableHint}</span>`;
    } else if (activeSlotItem && s.itemCounts(activeSlotItem) > 0) {
      const def = ITEM_DB[activeSlotItem];
      const actionVerb = def.throwable
        ? '[Click Stânga] Aruncă'
        : activeSlotItem === 'baterie_aa'
        ? '[Click Stânga] Încarcă Lanterna/DSLR'
        : def.usable
        ? '[Click Stânga] Folosește'
        : '';
      this.heldCaptionEl.classList.remove('hidden');
      this.heldCaptionEl.innerHTML = `<strong>${def.nameRo}</strong>${actionVerb ? ` <span class="hud-cap-hint">${actionVerb}</span>` : ''}`;
    } else {
      this.heldCaptionEl.classList.add('hidden');
    }

    // Minecraft-style 9-slot bottom-center hotbar
    const sig =
      s.quickSlots.map((id, i) => `${i}:${id ?? '-'}:${id ? s.itemCounts(id) : 0}`).join('|') +
      `#${s.selectedQuickIndex}`;
    if (sig !== this.lastQuickSignature) {
      this.lastQuickSignature = sig;
      this.quickbarEl.innerHTML = s.quickSlots
        .map((id, i) => {
          const def = id ? ITEM_DB[id] : null;
          const cnt = id ? s.itemCounts(id) : 0;
          const sel = i === s.selectedQuickIndex;
          const emptyCls = !id || cnt <= 0 ? 'empty' : '';
          return `
            <div class="hud-mc-slot ${sel ? 'selected' : ''} ${emptyCls}" data-qslot="${i}" title="${def ? def.nameRo : `Slot ${i + 1}`}">
              <span class="hud-mc-num">${i + 1}</span>
              ${def && id ? getItemSvgIcon(id, def.meshColor, 26) : ''}
              ${id && cnt > 0 ? `<span class="hud-mc-cnt">${cnt}</span>` : ''}
            </div>
          `;
        })
        .join('');

      this.quickbarEl.querySelectorAll('[data-qslot]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.actions?.onSelectQuickSlot?.(Number((el as HTMLElement).dataset.qslot));
        });
      });
    }

    // Reticle & contextual prompt
    this.reticleEl.classList.toggle('hidden', s.hideReticle || s.inVehicle);
    this.reticleEl.classList.toggle('interact', s.prompt !== null);

    if (s.prompt) {
      this.promptEl.classList.remove('hidden');
      this.promptLabelEl.textContent = s.prompt.label;
      if (s.prompt.holdDuration > 0) {
        this.promptRingWrap.classList.remove('hidden');
        const p = Math.max(0, Math.min(1, s.prompt.holdProgress));
        this.promptRingArc.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - p)).toFixed(2);
      } else {
        this.promptRingWrap.classList.add('hidden');
      }
    } else {
      this.promptEl.classList.add('hidden');
    }

    // Vehicle bar (shown ONLY while driving Dacia Logan)
    if (s.inVehicle) {
      this.carBarEl.classList.remove('hidden');
      const kmh = Math.round(s.carSpeedKmh);
      const status = s.carStalled ? 'IMOBILIZATA' : s.carEngineOn ? 'MOTOR ON' : 'OPRIT';
      this.carBarEl.innerHTML = `
        <div class="hud-car-line">
          <span><strong>IF 07 BRN</strong></span>
          <span>${kmh} km/h</span>
          <span>Combustibil ${Math.round(s.carFuel)}%</span>
          <span>${status}</span>
          <span>[L] Faruri ${s.carLightsOn ? 'ON' : 'OFF'} · [C] Cam · [E] Ieși</span>
        </div>
      `;
    } else {
      this.carBarEl.classList.add('hidden');
    }

    // NPC Dialogue
    if (s.dialogue) {
      const choicesSig = s.dialogue.choices ? s.dialogue.choices.map((c) => c.id).join(',') : '';
      const dSig = `${s.dialogue.npcId}:${s.dialogue.lineNumber}:${s.dialogue.text}:${choicesSig}`;
      if (dSig !== this.lastDialogueSig) {
        this.lastDialogueSig = dSig;
        const choicesHtml = s.dialogue.choices
          ? `<div class="npc-choices-col">${s.dialogue.choices
              .map((c, idx) => `<button class="btn npc-choice-btn" data-choice-idx="${idx}">${c.labelRo}</button>`)
              .join('')}</div>`
          : '';
        this.dialogueEl.innerHTML = `
          <div class="npc-dlg-head">
            <span class="npc-dlg-name">${s.dialogue.npcName}</span>
            <span class="npc-dlg-role">${s.dialogue.npcRole}</span>
          </div>
          <div class="npc-dlg-text">"${s.dialogue.text}"</div>
          ${choicesHtml}
          <div class="npc-dlg-foot">
            <span>${s.dialogue.choices ? 'Apasa [1] sau [2] pentru alegere' : s.dialogue.isLastLine ? '[E] Inchide' : '[E] Continua · [Esc] Inchide'}</span>
            <button class="npc-dlg-close-btn" data-close-dlg="1">Închide</button>
          </div>
        `;
      }
      this.dialogueEl.classList.remove('hidden');
    } else {
      this.lastDialogueSig = '';
      this.dialogueEl.classList.add('hidden');
    }

    // FPS & Debug
    this.fpsEl.classList.toggle('hidden', !s.showFps);
    if (s.showFps) {
      this.fpsEl.textContent = `${Math.round(s.fps)} FPS · ${s.frameMs.toFixed(1)} ms`;
    }
    this.debugEl.classList.toggle('hidden', !s.showDebug);
    if (s.showDebug) {
      this.debugEl.textContent = s.debugText;
    }
  }

  private updateScreenMarker(el: HTMLDivElement, m: ScreenWaypointMarker | null, icon: string): void {
    if (!m || !m.onScreen || m.distM < 7) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.style.left = `${m.xPct.toFixed(1)}%`;
    el.style.top = `${m.yPct.toFixed(1)}%`;
    el.style.color = m.color;
    el.innerHTML = `<span class="wp-icon">${icon}</span><span class="wp-dist">${m.distM}m</span>`;
  }

  public dispose(): void {
    this.root.remove();
  }
}
