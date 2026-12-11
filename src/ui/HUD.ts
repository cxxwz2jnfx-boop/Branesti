import type { DayPhase, WeatherState } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { ActiveDialogue } from '../gameplay/NpcSystem';
import type { ActiveSpecialEventHud } from '../gameplay/WorldEventSystem';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { ActivePrompt } from '../player/InteractionSystem';
import { getItemSvgIcon } from './ItemIcons';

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
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 12;

// Clean monochrome tactical inline SVGs
const SVG_HEART = `<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor"><path d="M8 14s-6-3.7-6-8.2C2 3.4 3.8 2 5.7 2c1.1 0 2 .6 2.3 1.4C8.3 2.6 9.2 2 10.3 2 12.2 2 14 3.4 14 5.8 14 10.3 8 14 8 14z"/></svg>`;
const SVG_EYE = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8s-2.6 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>`;
const SVG_RATION = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="10" height="10" rx="1"/><line x1="3" y1="6.5" x2="13" y2="6.5"/></svg>`;
const SVG_FLASH = `<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M9.5 1L3 9h4.5L6.5 15 13 7H8.5z"/></svg>`;

/**
 * Gritty Analog Tactical Survival-Horror HUD:
 * - Razor-thin hairline tactical strips, subtle corner reticles, segmented ECG vital bars
 * - Resident-Evil / Tarkov-inspired 1-6 SVG Item Tile Hotbar
 * - Clean non-intrusive Special Hour event strip & active Talisman buff tags
 */
export class HUD {
  private root: HTMLDivElement;
  private compassEl: HTMLDivElement;
  private zoneEl: HTMLDivElement;
  private objectiveEl: HTMLDivElement;
  private clockEl: HTMLDivElement;
  private subMetaEl: HTMLDivElement;
  private vitalsWrap: HTMLDivElement;
  private hpValEl: HTMLElement;
  private sanValEl: HTMLElement;
  private hunValEl: HTMLElement;
  private healthFill: HTMLDivElement;
  private sanityFill: HTMLDivElement;
  private hungerFill: HTMLDivElement;
  private staminaRow: HTMLDivElement;
  private staminaFill: HTMLDivElement;
  private dangerOverlay: HTMLDivElement;
  private alertPill: HTMLDivElement;
  private leiPill: HTMLDivElement;
  private wardRow: HTMLDivElement;
  private quickbarEl: HTMLDivElement;
  private flashEl: HTMLDivElement;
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
  private weaponChipEl: HTMLDivElement;
  private hitmarkerEl: HTMLDivElement;
  private hitmarkerTimer = 0;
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
      <div class="hud-fps-box hidden" data-fps>60 FPS · 16.6 ms</div>
      <div class="hud-objective-box" data-obj></div>
      <div class="hud-debug-box hidden" data-debug></div>

      <div class="hud-top-center">
        <div class="hud-compass" data-compass>N · 0°</div>
        <div class="hud-zone-label" data-zone>${RO.ZONES.PARC}</div>
        <div data-status-banners></div>
        <div class="hud-special-event hidden" data-special-event></div>
        <div class="hud-special-event hidden" data-target-bar style="border-left-color:#ff4d4d;min-width:250px;"></div>
      </div>

      <div class="hud-top-right">
        <div class="hud-clock-badge" data-clock></div>
        <div class="hud-sub-meta" data-submeta></div>
      </div>

      <div class="hud-bottom-left" data-vitals>
        <div class="hud-vital-row">
          <div class="hud-vital-head"><span class="hud-v-lbl" style="color:#d66b6b;">${SVG_HEART} ${RO.HUD.VITALS.HEALTH}</span><span class="hud-v-num" data-hp-val>100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill" data-hp-fill style="background:linear-gradient(90deg,#8c262a,#d94848);width:100%"></div></div>
        </div>
        <div class="hud-vital-row">
          <div class="hud-vital-head"><span class="hud-v-lbl" style="color:#7ab8dc;">${SVG_EYE} ${RO.HUD.VITALS.SANITY}</span><span class="hud-v-num" data-san-val>100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill" data-san-fill style="background:linear-gradient(90deg,#2c5a7a,#74c0fc);width:100%"></div></div>
        </div>
        <div class="hud-vital-row">
          <div class="hud-vital-head"><span class="hud-v-lbl" style="color:#cfa054;">${SVG_RATION} ${RO.HUD.VITALS.HUNGER}</span><span class="hud-v-num" data-hun-val>100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill" data-hun-fill style="background:linear-gradient(90deg,#8f621d,#d9a043);width:100%"></div></div>
        </div>
        <div class="hud-vital-row hidden" data-stam-row>
          <div class="hud-vital-head"><span class="hud-v-lbl" style="color:#78c89c;">${RO.HUD.VITALS.STAMINA}</span><span class="hud-v-num" data-stam-val>100</span></div>
          <div class="hud-bar-track"><div class="hud-bar-fill" data-stam-fill style="background:#6ad49a;width:100%"></div></div>
        </div>
        <div class="hud-vital-row hidden" data-ward-row></div>
        <div class="hud-lei-strip" data-lei>120 LEI</div>
        <div class="hud-alert-pill" data-alert></div>
        <div class="hud-buffs-row" data-buffs></div>
      </div>

      <div class="hud-bottom-right">
        <div class="hud-weapon-chip hidden" data-weapon-chip></div>
        <div class="hud-keystrip">
          <button class="hud-mini-btn" data-open-guide><kbd>H</kbd> GHID</button>
          <button class="hud-mini-btn" data-open-inv><kbd>I</kbd> RUCSAC</button>
          <button class="hud-mini-btn" data-open-calls><kbd>T</kbd> 112</button>
          <button class="hud-mini-btn" data-open-fullmap><kbd>M</kbd> HARTĂ</button>
          <button class="hud-mini-btn" data-open-phone><kbd>TAB</kbd> DOSAR</button>
          <button class="hud-mini-btn" data-open-pause><kbd>ESC</kbd> MENIU</button>
        </div>
        <div class="hud-gear-line" data-flash></div>
        <div class="hud-quickbar" data-quickbar></div>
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
          <svg width="30" height="30" viewBox="0 0 30 30">
            <circle cx="15" cy="15" r="12" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2.6"></circle>
            <circle data-ring-arc cx="15" cy="15" r="12" fill="none" stroke="#d9a043" stroke-width="2.8"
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

    this.compassEl = this.root.querySelector('[data-compass]')!;
    this.zoneEl = this.root.querySelector('[data-zone]')!;
    this.objectiveEl = this.root.querySelector('[data-obj]')!;
    this.clockEl = this.root.querySelector('[data-clock]')!;
    this.subMetaEl = this.root.querySelector('[data-submeta]')!;
    this.vitalsWrap = this.root.querySelector('[data-vitals]')!;
    this.hpValEl = this.root.querySelector('[data-hp-val]')!;
    this.sanValEl = this.root.querySelector('[data-san-val]')!;
    this.hunValEl = this.root.querySelector('[data-hun-val]')!;
    this.healthFill = this.root.querySelector('[data-hp-fill]')!;
    this.sanityFill = this.root.querySelector('[data-san-fill]')!;
    this.hungerFill = this.root.querySelector('[data-hun-fill]')!;
    this.staminaRow = this.root.querySelector('[data-stam-row]')!;
    this.staminaFill = this.root.querySelector('[data-stam-fill]')!;
    this.dangerOverlay = this.root.querySelector('[data-danger]')!;
    this.alertPill = this.root.querySelector('[data-alert]')!;
    this.leiPill = this.root.querySelector('[data-lei]')!;
    this.wardRow = this.root.querySelector('[data-ward-row]')!;
    this.quickbarEl = this.root.querySelector('[data-quickbar]')!;
    this.flashEl = this.root.querySelector('[data-flash]')!;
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
    this.weaponChipEl = this.root.querySelector('[data-weapon-chip]')!;
    this.hitmarkerEl = this.root.querySelector('[data-hitmarker]')!;
    this.buffsEl = this.root.querySelector('[data-buffs]')!;

    this.root.querySelector('[data-open-guide]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenGuide?.();
    });
    this.root.querySelector('[data-open-inv]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenInventory?.();
    });
    this.root.querySelector('[data-open-calls]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenCalls?.();
    });
    this.root.querySelector('[data-open-fullmap]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenFullMap?.();
    });
    this.root.querySelector('[data-open-phone]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenPhone?.();
    });
    this.root.querySelector('[data-open-pause]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions?.onOpenPause?.();
    });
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

  public update(s: HudRenderState): void {
    this.root.classList.toggle('hidden', !s.visible);
    if (!s.visible) return;

    const deg = (((-s.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = [
      RO.HUD.COMPASS.N,
      RO.HUD.COMPASS.NE,
      RO.HUD.COMPASS.E,
      RO.HUD.COMPASS.SE,
      RO.HUD.COMPASS.S,
      RO.HUD.COMPASS.SV,
      RO.HUD.COMPASS.V,
      RO.HUD.COMPASS.NV,
    ];
    const dirLabel = dirs[Math.round(deg / 45) % 8];
    this.compassEl.textContent = s.nearestLandmarkHint
      ? `${dirLabel} ${String(Math.round(deg)).padStart(3, '0')}°  //  ${s.nearestLandmarkHint}`
      : `${dirLabel} ${String(Math.round(deg)).padStart(3, '0')}°`;
    this.zoneEl.textContent = s.zoneName;

    if (s.objectiveText !== this.lastObjective) {
      this.lastObjective = s.objectiveText;
      this.objectiveEl.innerHTML = `<div class="hud-obj-kicker">${RO.MISSIONS.HEADER}</div><div class="hud-obj-text">${s.objectiveText}</div><div class="hud-obj-foot">${RO.INTERACTABLES.RADIO_HINT}</div>`;
    }
    this.objectiveEl.style.top = s.showFps ? '52px' : '16px';

    this.clockEl.innerHTML = `<span class="hud-rec-dot"></span><span>${RO.HUD.DAY_PREFIX} ${String(s.day).padStart(2, '0')} · ${s.timeStr}</span><span class="hud-cl-pill">${RO.HUD.CORDON_LEVEL}${s.cordonLevel}</span>`;
    this.subMetaEl.textContent = `${RO.HUD.PHASES[s.phase]} / ${RO.HUD.WEATHER[s.weather].toUpperCase()} / ${RO.HUD.DAYS_SURVIVED}: ${s.nightsSurvived}`;

    const hp = Math.round(s.health);
    const san = Math.round(s.sanity);
    const hun = Math.round(s.hunger);
    this.hpValEl.textContent = String(hp);
    this.sanValEl.textContent = String(san);
    this.hunValEl.textContent = String(hun);
    this.healthFill.style.width = `${hp}%`;
    this.sanityFill.style.width = `${san}%`;
    this.hungerFill.style.width = `${hun}%`;

    const stam = Math.round(s.stamina);
    this.staminaRow.classList.toggle('hidden', stam >= 98);
    if (stam < 98) {
      this.staminaFill.style.width = `${stam}%`;
      const sv = this.staminaRow.querySelector('[data-stam-val]');
      if (sv) sv.textContent = String(stam);
    }

    this.dangerOverlay.style.opacity = Math.max(0, Math.min(0.85, s.dangerLevel)).toFixed(2);
    const allHigh = hp > 80 && san > 80 && hun > 80 && s.alertTier === 0 && s.wardIntegrity === null;
    this.vitalsWrap.style.opacity = allHigh ? '0.78' : '1.0';

    if (s.wardIntegrity !== null) {
      this.wardRow.classList.remove('hidden');
      this.wardRow.innerHTML = `<div class="hud-vital-head"><span class="hud-v-lbl" style="color:#78c89c;">${RO.HUD.WARD_INTEGRITY}</span><span class="hud-v-num">${Math.round(s.wardIntegrity)}%</span></div>
        <div class="hud-bar-track"><div class="hud-bar-fill" style="background:#6ad49a;width:${Math.round(s.wardIntegrity)}%"></div></div>`;
    } else {
      this.wardRow.classList.add('hidden');
    }

    const tierLabel = RO.HUD.ALERT_TIERS[Math.min(4, Math.max(0, s.alertTier))];
    this.alertPill.classList.toggle('alert-high', s.alertTier >= 2);
    this.alertPill.innerHTML = `<span>${tierLabel}</span><span style="opacity:0.78;">${RO.HUD.STRIKES} ${s.strikes}/3</span>`;
    if (typeof s.lei === 'number') {
      this.leiPill.textContent = `PORTOFEL: ${Math.max(0, Math.round(s.lei))} LEI`;
    }

    // Active Talisman / Pass Buff Tags
    const buffs = s.activeBuffs ?? [];
    const buffSig = buffs.map((b) => `${b.icon}:${b.label}`).join('|');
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
          <span class="se-title">${RO.SPECIAL_EVENTS.BANNER_PREFIX}: ${ev.titleRo}</span>
          <span class="se-timer">${tStr} · ${dist}m</span>
        </div>
        <div class="se-sub">${ev.zoneRo} // <strong>${ev.progressText}</strong></div>
      `;
    } else {
      this.specialEventEl.classList.add('hidden');
    }

    // Blackout Night & 3-Day Wanted Tactical Status Banners
    let bannersHtml = '';
    if (s.isBlackoutNight) {
      bannersHtml += `<div class="hud-status-banner blackout">⚡ PANĂ DE CURENT · FĂRĂ SEMNAL 112 · NU POȚI DORMI PÂNĂ LA 06:00</div>`;
    }
    if ((s.wantedDaysLeft ?? 0) > 0) {
      bannersHtml += `<div class="hud-status-banner wanted">🚨 CĂUTAT DE POLIȚIE · ${s.wantedDaysLeft} ${s.wantedDaysLeft === 1 ? 'ZI RĂMASĂ' : 'ZILE RĂMASE'}</div>`;
    }
    if (this.statusBannersEl.innerHTML !== bannersHtml) {
      this.statusBannersEl.innerHTML = bannersHtml;
    }

    // Active Monster Combat HP Bar (appears cleanly when damaging a monster)
    if (s.targetCombatBar && s.targetCombatBar.hp > 0) {
      const pct = Math.max(0, Math.min(100, Math.round((s.targetCombatBar.hp / Math.max(1, s.targetCombatBar.maxHp)) * 100)));
      this.targetBarEl.classList.remove('hidden');
      this.targetBarEl.innerHTML = `
        <div class="se-top"><span class="se-title" style="color:#ff8080;">${s.targetCombatBar.name}</span><span class="se-timer" style="color:#ffd0d0;">${s.targetCombatBar.hp} / ${s.targetCombatBar.maxHp} HP</span></div>
        <div class="hud-bar-track" style="margin-top:4px;height:6px;"><div class="hud-bar-fill" style="background:#e03131;width:${pct}%"></div></div>
      `;
    } else {
      this.targetBarEl.classList.add('hidden');
    }

    // Active Weapon & Magazine Chip
    if (s.weaponName) {
      this.weaponChipEl.classList.remove('hidden');
      this.weaponChipEl.innerHTML = `
        <span><strong>${s.weaponName}</strong> · [Q] Schimbă · [R] Încarcă</span>
        <span class="hud-weapon-ammo">${s.weaponReloading ? 'ÎNCĂRCARE...' : `${s.weaponMag ?? 0} / ${s.weaponReserve ?? 0}`}</span>
      `;
    } else if (s.consumableHint) {
      this.weaponChipEl.classList.remove('hidden');
      this.weaponChipEl.innerHTML = `<span style="color:#ffd866;"><strong>${s.consumableHint}</strong></span>`;
    } else {
      this.weaponChipEl.classList.add('hidden');
    }

    // Fade hitmarker smoothly
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - 0.016);
      if (this.hitmarkerTimer <= 0) this.hitmarkerEl.classList.remove('show');
    }

    // Flashlight & DSLR compact analog status
    this.flashEl.innerHTML = `${SVG_FLASH} <span>[F] ${s.flashlightOn ? 'ACTIVĂ' : 'OPRITĂ'} <strong>${Math.round(s.flashlightBattery)}%</strong></span><span class="hud-gear-sep">|</span><span>[Q] ARMĂ</span><span class="hud-gear-sep">|</span><span>[B] DSLR</span><span class="hud-gear-sep">|</span><span>[G] ARUNCĂ</span>`;

    // Resident-Evil / Tarkov-style SVG Tile Quickbar (rebuilt only on count/selection change)
    const sig = s.quickSlots.map((id, i) => `${i}:${id ?? ''}:${id ? s.itemCounts(id) : 0}`).join('|') + `|sel:${s.selectedQuickIndex}`;
    if (sig !== this.lastQuickSignature) {
      this.lastQuickSignature = sig;
      this.quickbarEl.innerHTML = '';
      s.quickSlots.forEach((id, idx) => {
        const slotEl = document.createElement('div');
        slotEl.className = `hud-quick-slot ${idx === s.selectedQuickIndex ? 'selected' : ''}`;
        if (!id) {
          slotEl.innerHTML = `<span class="qs-key">${idx + 1}</span><span class="qs-empty">—</span>`;
          slotEl.style.opacity = '0.38';
        } else {
          const cnt = s.itemCounts(id);
          const def = ITEM_DB[id];
          const short = def.nameRo.split(' ')[0].slice(0, 8);
          slotEl.innerHTML = `
            <span class="qs-key">${idx + 1}</span>
            <div class="qs-ico">${getItemSvgIcon(id, def.meshColor, 22)}</div>
            <div class="qs-lbl">${short}</div>
            <span class="qs-cnt">${cnt}</span>
          `;
          slotEl.style.opacity = cnt > 0 ? '1' : '0.35';
        }
        slotEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.actions?.onSelectQuickSlot?.(idx);
        });
        this.quickbarEl.appendChild(slotEl);
      });
    }

    this.reticleEl.classList.toggle('hidden', s.hideReticle || s.inVehicle);
    if (s.prompt && !s.inVehicle) {
      this.promptEl.classList.remove('hidden');
      this.promptLabelEl.textContent = s.prompt.label;
      if (s.prompt.holdDuration > 0) {
        this.promptRingWrap.classList.remove('hidden');
        const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, s.prompt.holdProgress)));
        this.promptRingArc.style.strokeDashoffset = offset.toFixed(2);
      } else {
        this.promptRingWrap.classList.add('hidden');
      }
    } else {
      this.promptEl.classList.add('hidden');
    }

    if (s.inVehicle) {
      this.carBarEl.classList.remove('hidden');
      const status = s.carStalled
        ? RO.HUD.CAR_HUD.STALLED
        : s.carEngineOn
        ? RO.HUD.CAR_HUD.ENGINE_ON
        : RO.HUD.CAR_HUD.ENGINE_OFF;
      const camLabel = s.carCamMode === 'cockpit' ? 'INTERIOR' : 'EXTERIOR';
      this.carBarEl.innerHTML = `
        <div style="font-weight:800;letter-spacing:0.12em;color:#d9a043;">${RO.HUD.CAR_HUD.PLATE} · ${Math.round(s.carSpeedKmh)} KM/H · ${RO.HUD.FUEL}: ${Math.round(s.carFuel)}% · ${status} · CAM: ${camLabel}</div>
        <div style="font-size:11px;color:#9da8b8;margin-top:4px;">${RO.HUD.CAR_HUD.CONTROLS}</div>
      `;
    } else {
      this.carBarEl.classList.add('hidden');
    }

    this.fpsEl.classList.toggle('hidden', !s.showFps);
    if (s.showFps) {
      this.fpsEl.textContent = `${Math.round(s.fps)} FPS · ${s.frameMs.toFixed(1)} ms`;
    }
    this.debugEl.classList.toggle('hidden', !s.showDebug);
    if (s.showDebug) {
      this.debugEl.textContent = s.debugText;
    }

    if (s.dialogue) {
      const dlgSig = `${s.dialogue.npcId}|${s.dialogue.lineNumber}|${s.dialogue.text}|${s.dialogue.choices?.length ?? 0}`;
      this.dialogueEl.classList.remove('hidden');
      if (dlgSig !== this.lastDialogueSig) {
        this.lastDialogueSig = dlgSig;
        const stepHint = s.dialogue.choices
          ? 'Alege cu [1] / [2] sau click pe opțiune!'
          : s.dialogue.isLastLine
          ? RO.NPCS.HINT_CLOSE
          : RO.NPCS.HINT_CONTINUE;
        const choiceHtml = s.dialogue.choices
          ? `<div class="npc-choice-row">${s.dialogue.choices
              .map((c, idx) => `<button class="npc-choice-btn" data-choice-idx="${idx}">${c.labelRo}</button>`)
              .join('')}</div>`
          : '';
        this.dialogueEl.innerHTML = `
          <div class="npc-dlg-head">
            <span class="npc-dlg-name">${s.dialogue.npcName}</span>
            <span class="npc-dlg-role">${s.dialogue.npcRole} · (${s.dialogue.lineNumber}/${s.dialogue.totalLines})</span>
          </div>
          <div class="npc-dlg-text">„${s.dialogue.text}”</div>
          ${choiceHtml}
          <div class="npc-dlg-foot" style="margin-top:6px;">
            <span class="npc-dlg-hint">${stepHint}</span>
            <button class="npc-dlg-close" data-close-dlg>× Închide</button>
          </div>
        `;
      }
    } else {
      this.lastDialogueSig = '';
      this.dialogueEl.classList.add('hidden');
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
