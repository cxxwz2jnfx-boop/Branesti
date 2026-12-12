import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { PhotoCapturedEvent } from '../core/EventBus';
import { DOSSIER_CLUES } from '../gameplay/DossierData';
import type { DossierManager } from '../gameplay/DossierManager';
import type { PhotoContractDef } from '../gameplay/PhotoContracts';
import {
  BESTIARY_CODEX,
  COLLECTIBLES_60,
  FACTIONS,
  getFactionTierRo,
  XP_PERKS,
  xpNeededForLevel,
  type LifetimeStats,
  type PerkId,
  type FactionId,
} from '../gameplay/ProgressionSystem';
import type { SideQuestDef } from '../gameplay/QuestSystem';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { EnterableHouseSpot } from '../world/BranestiArchitecture';
import type { ManholeNode } from '../world/SewerNetwork';
import { uiIcon } from './UiIcons';

export type PhoneCallTarget = 'police_112' | 'postolache' | 'david' | 'anton' | 'mircea';

export interface SmartphoneRenderData {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  gpsScrambled: boolean;
  isBlackoutNight?: boolean;
  isWanted?: boolean;
  wantedDaysLeft?: number;
  callCooldownSec?: number;
  trust?: { police: number; friends: number; ritual: number };
  homeCoords?: { x: number; z: number; label: string } | null;
  showAllLandmarks: boolean;
  manholes: ManholeNode[];
  safeHouses: EnterableHouseSpot[];
  photos: PhotoCapturedEvent[];
  npcs: { x: number; z: number; name: string }[];
  officers: { x: number; z: number; isMascati: boolean }[];
  waypoint?: { x: number; z: number; label?: string };
  specialEvent?: { x: number; z: number; title: string; color: string; icon: string } | null;
  onCallContact?: (target: PhoneCallTarget) => void;
  onTriggerEnding?: (ending: 'police' | 'friends' | 'ritual') => void;
  activeQuests?: { def: SideQuestDef; current: number }[];
  completedQuestCount?: number;
  photoContracts?: { def: PhotoContractDef; done: boolean }[];
  pressRankTitle?: string;
  pressCredibility?: number;
  anomaliesCaptured?: number;
  anomaliesTotal?: number;
  discoveredCells?: string[];
  progression?: {
    level: number;
    xp: number;
    perkPoints: number;
    unlockedPerks: PerkId[];
    reputations: Record<FactionId, number>;
    discoveredCreatures: string[];
    collectibles: string[];
    stats: LifetimeStats;
    achievementsUnlocked: number;
    achievementsTotal: number;
    onUnlockPerk: (id: PerkId) => void;
  };
}

/**
 * High-Clarity Offline Smartphone GPS Hub (Tab key):
 * - Pre-renders Branesti topography, village building blocks, cased DN3 amber boulevard with route shields,
 *   Lake Pustnicu with glowing shoreline & CFR railway once onto an offscreen canvas (zero lag).
 * - Clearly shows Golden Safe Houses ( with bed and save), Named Friends (Tanasescu David, Neagu Andrei, etc.),
 *   Active Mission with dashed guidance line, Police Guard Posts, Car IF 07 BRN, and Sewer Manholes.
 */
export class SmartphoneUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private tabBtns: NodeListOf<HTMLButtonElement>;
  private activeTab: 'map' | 'calls' | 'quests' | 'codex' | 'dossier' | 'gallery' = 'map';
  private lastData: SmartphoneRenderData | null = null;
  private onCloseCb: (() => void) | null = null;
  private onOpenPhotoCb: ((photo: PhotoCapturedEvent) => void) | null = null;
  private baseCanvas: HTMLCanvasElement;

  constructor(
    uiRoot: HTMLElement,
    private gis: BranestiGIS,
    private dossier: DossierManager
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card phone-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:14px;">
            <div style="font-size:18px;font-weight:800;letter-spacing:0.12em;color:#ff9b3d;">TELEFON · BRĂNEȘTI</div>
            <div class="phone-signal-bar" data-phone-signal style="color:#6ad49a;">▂▄▆█ 4G BRĂNEȘTI</div>
          </div>
          <button class="btn" data-phone-close>${RO.MENU.BACK} [Tab/Esc]</button>
        </div>

        <div class="settings-tabs">
          <button class="btn settings-tab-btn active" data-ptab="map">${RO.SMARTPHONE.TAB_MAP}</button>
          <button class="btn settings-tab-btn" data-ptab="calls">Apeluri &amp; 112</button>
          <button class="btn settings-tab-btn" data-ptab="quests">Misiuni &amp; Foto</button>
          <button class="btn settings-tab-btn" data-ptab="codex">Progres &amp; Codex</button>
          <button class="btn settings-tab-btn" data-ptab="dossier">${RO.SMARTPHONE.TAB_DOSSIER}</button>
          <button class="btn settings-tab-btn" data-ptab="gallery">${RO.SMARTPHONE.TAB_GALLERY}</button>
        </div>

        <div data-phone-body style="min-height:420px;max-height:66vh;overflow-y:auto;padding-right:4px;"></div>
      </div>
    `;

    this.bodyEl = this.root.querySelector('[data-phone-body]')!;
    this.tabBtns = this.root.querySelectorAll('[data-ptab]');

    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = 860;
    this.baseCanvas.height = 480;
    this.bakeBaseMap();

    this.tabBtns.forEach((b) => {
      b.addEventListener('click', () => {
        this.activeTab = b.dataset.ptab as 'map' | 'calls' | 'quests' | 'codex' | 'dossier' | 'gallery';
        this.tabBtns.forEach((x) => x.classList.toggle('active', x === b));
        this.render();
      });
    });

    this.root.querySelector('[data-phone-close]')!.addEventListener('click', () => this.close());
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  private getMapTransform(w: number, h: number) {
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const scale = Math.min(w / (half * 2), h / (half * 2)) * 1.06;
    const toPx = (wx: number, wz: number): [number, number] => [w * 0.5 + wx * scale, h * 0.5 + wz * scale];
    return { scale, toPx };
  }

  private bakeBaseMap(): void {
    const ctx = this.baseCanvas.getContext('2d')!;
    const w = this.baseCanvas.width;
    const h = this.baseCanvas.height;
    const { scale, toPx } = this.getMapTransform(w, h);

    // Rich dark topographic base + faint grid
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(130, 160, 195, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 1. Forests (Padurea Pustnicu)
    ctx.fillStyle = 'rgba(26, 70, 44, 0.72)';
    ctx.strokeStyle = 'rgba(54, 120, 76, 0.45)';
    ctx.lineWidth = 1.5;
    for (const f of this.gis.forests) {
      ctx.beginPath();
      f.outer.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Water (Lake Pustnicu)
    ctx.fillStyle = '#175e78';
    ctx.strokeStyle = '#3cb0d4';
    ctx.lineWidth = 2;
    for (const wat of this.gis.water) {
      ctx.beginPath();
      wat.outer.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Village house blocks (clearly distinguishable town structure)
    ctx.fillStyle = 'rgba(105, 124, 148, 0.5)';
    for (const b of this.gis.buildings) {
      const [bx, by] = toPx(b.cx, b.cz);
      const sz = Math.max(3.5, Math.min(10, b.radius * scale * 1.6));
      ctx.fillRect(bx - sz * 0.5, by - sz * 0.5, sz, sz);
    }

    // 4. Cased Roads (clear hierarchy: glowing amber DN3, bright secondary, clean alleys)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of ['casing', 'core'] as const) {
      for (const r of this.gis.roads) {
        const isDn3 = r.cls === 'primary' || r.ref === 'DN3';
        const isSec = r.cls === 'secondary' || r.cls === 'tertiary';
        if (pass === 'casing') {
          ctx.strokeStyle = '#060a10';
          ctx.lineWidth = isDn3 ? 6.4 : isSec ? 4.2 : 2.4;
        } else {
          ctx.strokeStyle = isDn3 ? '#ff9f43' : isSec ? '#a8c0d8' : 'rgba(155, 176, 200, 0.55)';
          ctx.lineWidth = isDn3 ? 3.8 : isSec ? 2.2 : 1.1;
        }
        ctx.beginPath();
        r.pts.forEach(([x, z], idx) => {
          const [px, py] = toPx(x, z);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }

    // 5. CFR Railway
    ctx.strokeStyle = '#181b22';
    ctx.lineWidth = 4;
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      rail.pts.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.strokeStyle = '#e3b37a';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    for (const rail of this.gis.railways) {
      ctx.beginPath();
      rail.pts.forEach(([x, z], idx) => {
        const [px, py] = toPx(x, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // District watermarks for instant geographic orientation
    ctx.font = '800 11px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(130, 198, 152, 0.42)';
    ctx.fillText('PĂDUREA PUSTNICU', 32, h - 26);
    ctx.fillStyle = 'rgba(116, 206, 232, 0.52)';
    const [lx, ly] = toPx(-310, 200);
    ctx.fillText('LACUL PUSTNICU', Math.max(16, lx - 48), ly);
    ctx.fillStyle = 'rgba(255, 178, 92, 0.65)';
    const [dx, dy] = toPx(-90, 20);
    ctx.fillText('DN3 · BD. I. C. BRĂTIANU', dx - 40, dy - 14);
  }

  public open(
    tab: 'map' | 'calls' | 'quests' | 'codex' | 'dossier' | 'gallery',
    data: SmartphoneRenderData,
    onClose: () => void,
    onOpenPhoto: (p: PhotoCapturedEvent) => void
  ): void {
    this.activeTab = tab;
    this.lastData = data;
    this.onCloseCb = onClose;
    this.onOpenPhotoCb = onOpenPhoto;
    this.tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.ptab === tab));
    this.render();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  public updateLive(data: SmartphoneRenderData): void {
    if (!this.isOpen) return;
    this.lastData = data;
    if (this.activeTab === 'map') {
      const canvas = this.bodyEl.querySelector('canvas');
      if (canvas) this.drawMap(canvas, data);
    }
  }

  private render(): void {
    const data = this.lastData;
    if (!data) return;

    const sigEl = this.root.querySelector('[data-phone-signal]') as HTMLElement | null;
    if (sigEl) {
      if (data.isBlackoutNight) {
        sigEl.innerHTML = `${uiIcon('close', 13, '#ff5252')} FĂRĂ SEMNAL · PANĂ DE CURENT`;
        sigEl.style.color = '#ff5252';
      } else if (data.gpsScrambled) {
        sigEl.innerHTML = `${uiIcon('alert', 13, '#ffd43b')} INTERFERENȚĂ OLIVER VARGA`;
        sigEl.style.color = '#ffd43b';
      } else {
        sigEl.textContent = '▂▄▆█ 4G BRĂNEȘȚI · SEMNAL ACTIV';
        sigEl.style.color = '#6ad49a';
      }
    }

    if (this.activeTab === 'codex' && data.progression) {
      const p = data.progression;
      const nextXp = xpNeededForLevel(p.level);
      const xpPct = Math.min(100, Math.round((p.xp / Math.max(1, nextXp)) * 100));

      const perksHtml = XP_PERKS.map((pk) => {
        const owned = p.unlockedPerks.includes(pk.id);
        const canBuy = !owned && p.perkPoints > 0 && p.level >= pk.minLevel;
        return `
          <div style="padding:8px 10px;border-radius:4px;background:rgba(15,22,34,0.82);border-left:3px solid ${owned ? '#52ff9a' : canBuy ? '#f5c842' : '#4a5a70'};margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:12.5px;font-weight:700;color:${owned ? '#7dffb0' : '#eef4fa'};">${pk.nameRo} <span style="font-size:10px;color:#8ea4bc;">(Nv.${pk.minLevel})</span></div>
                <div style="font-size:11px;color:#9eb5cc;">${pk.descRo}</div>
              </div>
              ${
                owned
                  ? '<span style="font-family:var(--font-mono);font-size:10.5px;color:#52ff9a;font-weight:800;">ACTIV</span>'
                  : `<button class="btn ${canBuy ? 'btn-primary' : ''}" data-unlock-perk="${pk.id}" ${canBuy ? '' : 'disabled'} style="font-size:11px;padding:4px 8px;">Deblocheaza</button>`
              }
            </div>
          </div>`;
      }).join('');

      const factionsHtml = FACTIONS.map((f) => {
        const rep = p.reputations[f.id] ?? 0;
        const tier = getFactionTierRo(rep);
        return `
          <div style="padding:8px 10px;border-radius:4px;background:rgba(15,22,34,0.78);border-left:3px solid ${f.color};margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#eef4fa;">
              <span>${f.nameRo}</span>
              <span style="font-family:var(--font-mono);color:${f.color};">${rep}/100 · ${tier}</span>
            </div>
            <div style="height:4px;background:rgba(255,255,255,0.08);border-radius:2px;margin:4px 0;">
              <div style="height:100%;width:${rep}%;background:${f.color};border-radius:2px;"></div>
            </div>
            <div style="font-size:10.5px;color:#93a9c0;">${f.benefitRo}</div>
          </div>`;
      }).join('');

      const bestiaryHtml = BESTIARY_CODEX.map((b) => {
        const known = p.discoveredCreatures.includes(b.id);
        return `
          <div style="padding:7px 9px;border-radius:4px;background:rgba(14,20,30,0.78);border-left:3px solid ${known ? '#f97316' : '#334155'};margin-bottom:5px;">
            <div style="font-size:12px;font-weight:700;color:${known ? '#fed7aa' : '#64748b'};">${known ? b.nameRo : 'Entitate Necunoscuta (Fotografiaza sau infrunta)'}</div>
            <div style="font-size:10.5px;color:#94a3b8;">${known ? `${b.habitatRo} — ${b.counterplayRo}` : 'Documenteaza cu DSLR pentru fisa completa.'}</div>
          </div>`;
      }).join('');

      const foundCollectibles = COLLECTIBLES_60.filter((c) => p.collectibles.includes(c.id));
      const collHtml = foundCollectibles.length
        ? foundCollectibles
            .slice(-8)
            .reverse()
            .map(
              (c) =>
                `<div style="font-size:11px;color:#cbd5e1;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);"><strong>[${c.category.toUpperCase()}] ${c.titleRo}</strong> — ${c.snippetRo}</div>`
            )
            .join('')
        : '<div style="font-size:11px;color:#94a3b8;">Explorează Case Sigure, portbagaje abandonate, anomalii și misiuni pentru a completă Arhiva (60 piese).</div>';

      this.bodyEl.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px;">
          <div style="padding:9px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10px;color:#9eb5cc;">NIVEL SUPRAVIEȚUITOR</div>
            <div style="font-size:16px;font-weight:800;color:#f5c842;">Nv. ${p.level} (${p.perkPoints} pct)</div>
            <div style="font-family:var(--font-mono);font-size:10.5px;color:#7dd3fc;">XP ${p.xp}/${nextXp} (${xpPct}%)</div>
          </div>
          <div style="padding:9px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10px;color:#9eb5cc;">REALIZARI</div>
            <div style="font-size:16px;font-weight:800;color:#52ff9a;">${p.achievementsUnlocked} / ${p.achievementsTotal}</div>
            <div style="font-size:10.5px;color:#9eb5cc;">Finaluri: ${p.stats.endingsUnlocked.length}/5</div>
          </div>
          <div style="padding:9px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10px;color:#9eb5cc;">ARHIVA BRĂNEȘTI</div>
            <div style="font-size:16px;font-weight:800;color:#7dd3fc;">${p.collectibles.length} / 60</div>
            <div style="font-size:10.5px;color:#9eb5cc;">Bestiar: ${p.discoveredCreatures.length}/11</div>
          </div>
          <div style="padding:9px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10px;color:#9eb5cc;">STATISTICI RUN</div>
            <div style="font-size:12px;font-weight:700;color:#eef4fa;">Zile: ${p.stats.daysSurvived} · Poze: ${p.stats.photosTaken}</div>
            <div style="font-size:10.5px;color:#9eb5cc;">Eliminări: ${p.stats.monstersDefeated} · Asedii: ${p.stats.siegesSurvived}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#f5c842;margin-bottom:6px;">ABILITĂȚI XP (${p.unlockedPerks.length}/12 · ${p.perkPoints} pct disponibile)</div>
            ${perksHtml}
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#4ce8ff;margin-bottom:6px;">REPUTAȚIE FACȚIUNI (4)</div>
            ${factionsHtml}
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#f97316;margin:10px 0 6px;">CODEX BESTIAR (${p.discoveredCreatures.length}/11)</div>
            ${bestiaryHtml}
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#7dd3fc;margin:10px 0 6px;">ARHIVA COLLECTIBLES (${p.collectibles.length}/60)</div>
            ${collHtml}
          </div>
        </div>
      `;

      this.bodyEl.querySelectorAll('[data-unlock-perk]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = (btn as HTMLElement).dataset.unlockPerk as PerkId;
          p.onUnlockPerk(id);
          this.render();
        });
      });
      return;
    }

    if (this.activeTab === 'quests') {
      const quests = data.activeQuests ?? [];
      const contracts = data.photoContracts ?? [];
      const doneContracts = contracts.filter((c) => c.done).length;
      const anomCap = data.anomaliesCaptured ?? 0;
      const anomTot = data.anomaliesTotal ?? 20;

      const questHtml = quests
        .slice(0, 12)
        .map(
          ({ def, current }) => `
          <div style="padding:9px 11px;border-radius:4px;background:rgba(15,22,34,0.8);border-left:3px solid #f5c842;margin-bottom:7px;">
            <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:#f1f5f9;">
              <span>${def.titleRo}</span>
              <span style="font-family:var(--font-mono);color:#ffd166;">${current}/${def.targetCount}</span>
            </div>
            <div style="font-size:11.5px;color:#9eb5cc;margin-top:2px;">${def.giverRo} · ${def.descRo}</div>
            <div style="font-family:var(--font-mono);font-size:10.5px;color:#6ad49a;margin-top:3px;">+${def.rewardLei} Lei · +${def.rewardXp} XP</div>
          </div>`
        )
        .join('');

      const contractHtml = contracts
        .map(
          ({ def, done }) => `
          <div style="padding:8px 10px;border-radius:4px;background:rgba(15,22,34,0.75);border-left:3px solid ${done ? '#52ff9a' : '#38bdf8'};margin-bottom:6px;opacity:${done ? '0.68' : '1'};">
            <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;color:${done ? '#7dffb0' : '#e2ebf5'};">
              <span>${done ? '✓ ' : ''}${def.titleRo}${def.requireIR ? ' [IR]' : ''}</span>
              <span style="font-family:var(--font-mono);color:#7dd3fc;">+${def.rewardLei} Lei</span>
            </div>
            <div style="font-size:11px;color:#9eb5cc;">${def.clientRo} — ${def.descRo}</div>
          </div>`
        )
        .join('');

      this.bodyEl.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px;">
          <div style="padding:10px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10.5px;color:#9eb5cc;">RANG PRESA</div>
            <div style="font-size:14px;font-weight:800;color:#7dd3fc;">${data.pressRankTitle ?? 'Stagiar Local'}</div>
            <div style="font-family:var(--font-mono);font-size:11px;color:#6ad49a;">${data.pressCredibility ?? 0} pct credibilitate</div>
          </div>
          <div style="padding:10px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10.5px;color:#9eb5cc;">MISIUNI SECUNDARE</div>
            <div style="font-size:16px;font-weight:800;color:#f5c842;">${data.completedQuestCount ?? 0} / 30</div>
            <div style="font-size:11px;color:#9eb5cc;">Active: ${quests.length}</div>
          </div>
          <div style="padding:10px;border-radius:4px;background:rgba(20,28,42,0.85);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:10.5px;color:#9eb5cc;">ANOMALII IR &amp; BLIȚ</div>
            <div style="font-size:16px;font-weight:800;color:#52ff9a;">${anomCap} / ${anomTot}</div>
            <div style="font-size:11px;color:#9eb5cc;">Contracte Foto: ${doneContracts}/${contracts.length}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#f5c842;margin-bottom:6px;">JURNAL MISIUNI (${quests.length} rămase)</div>
            ${questHtml || '<div style="color:#6ad49a;">Toate cele 30 de misiuni secundare sunt complete!</div>'}
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#7dd3fc;margin-bottom:6px;">CONTRACTE FOTO DSLR (${doneContracts}/${contracts.length})</div>
            ${contractHtml}
          </div>
        </div>
      `;
      return;
    }

    if (this.activeTab === 'calls') {
      const noSig = Boolean(data.isBlackoutNight);
      const wanted = Boolean(data.isWanted);
      const cd = Math.ceil(data.callCooldownSec ?? 0);
      const tr = data.trust ?? { police: 0, friends: 0, ritual: 0 };

      this.bodyEl.innerHTML = `
        ${
          noSig
            ? `<div style="padding:12px 14px;border-radius:3px;background:rgba(165,24,32,0.28);border:1px solid #ff5252;color:#ffd0d0;font-size:13px;margin-bottom:12px;font-weight:700;">
                ${uiIcon('bolt', 14, '#ff5252')} PANĂ DE CURENT ÎN CARTIER! Releele GSM din Brănești sunt căzute — nu ai semnal să suni la 112 sau prieteni până la ora 06:00!
              </div>`
            : ''
        }
        ${
          wanted
            ? `<div style="padding:10px 14px;border-radius:3px;background:rgba(165,24,32,0.28);border:1px solid #ff5252;color:#ffd0d0;font-size:12.5px;margin-bottom:12px;">
                ${uiIcon('siren', 14, '#ff5252')} EȘTI CĂUTAT DE POLIȚIE (${data.wantedDaysLeft ?? 1} zile rămase)! Poliția nu mai răspunde la 112 cât timp ești urmărit pentru furtul de arme!
              </div>`
            : ''
        }
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="phone-contact-card" style="border-left:3px solid #3b82ff;">
            <div>
              <strong style="font-size:15px;color:#8cc2ff;">112 · POLIȚIA ROMÂNĂ (Alexandru Gogoașă &amp; Pitea Ariana)</strong>
              <div style="font-size:12px;color:#9eb0c4;margin-top:2px;">Cheamă un echipaj aliat chiar la poziția ta! Te apără de monștri cu foc de armă, aduce provizii și crește Încrederea Poliției (+15).</div>
            </div>
            <button class="btn btn-primary" data-call="police_112" ${noSig || wanted || cd > 0 ? 'disabled' : ''}>
              ${cd > 0 ? `Așteaptă ${cd}s` : `${uiIcon('phone', 13)} Sună 112`}
            </button>
          </div>

          <div class="phone-contact-card" style="border-left:3px solid #f5c842;">
            <div>
              <strong style="font-size:15px;color:#ffd43b;">Comisar-Șef Mihai Postolache · Încredere Poliție: ${tr.police}/60</strong>
              <div style="font-size:12px;color:#9eb0c4;margin-top:2px;">Raportează progresul sau cere Finalul Evacuării Oficiale cu Poliția (disponibil la 60 Încredere).</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn" data-call="postolache" ${noSig || wanted ? 'disabled' : ''}>${uiIcon('phone', 13)} Sună</button>
              ${tr.police >= 60 && !wanted ? `<button class="btn btn-primary" data-end="police" ${noSig ? 'disabled' : ''}>${uiIcon('star', 13)} Evacuare Poliție</button>` : ''}
            </div>
          </div>

          <div class="phone-contact-card" style="border-left:3px solid #4ce8ff;">
            <div>
              <strong style="font-size:15px;color:#74efff;">Tănăsescu David (104.7 FM) · Încredere Grup: ${tr.friends}/60</strong>
              <div style="font-size:12px;color:#9eb0c4;margin-top:2px;">Coordonează supraviețuitorii din Brăneșți și deblochează Finalul Evadării Grupului (la 60 Încredere).</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn" data-call="david" ${noSig ? 'disabled' : ''}>${uiIcon('phone', 13)} Sună</button>
              ${tr.friends >= 60 ? `<button class="btn btn-primary" data-end="friends" ${noSig ? 'disabled' : ''}>${uiIcon('star', 13)} Finalul Grupului</button>` : ''}
            </div>
          </div>

          <div class="phone-contact-card" style="border-left:3px solid #6ad49a;">
            <div>
              <strong style="font-size:15px;color:#86efac;">Anton Teodor (Biserica Brăneșți) · Ritual Pustnicu: ${tr.ritual}/60</strong>
              <div style="font-size:12px;color:#9eb0c4;margin-top:2px;">Sfaturi contra Chioarei și Strigoilor. La 60 Încredere poți declanșa Finalul Curățării Pădurii!</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn" data-call="anton" ${noSig ? 'disabled' : ''}>${uiIcon('phone', 13)} Sună</button>
              ${tr.ritual >= 60 ? `<button class="btn btn-primary" data-end="ritual" ${noSig ? 'disabled' : ''}>${uiIcon('star', 13)} Finalul Ritualului</button>` : ''}
            </div>
          </div>

          <div class="phone-contact-card" style="border-left:3px solid #f06595;">
            <div>
              <strong style="font-size:15px;color:#ff85b3;">Mircea Cimpoeaș · Ponturi &amp; Evenimente Speciale</strong>
              <div style="font-size:12px;color:#9eb0c4;margin-top:2px;">Îți spune unde găseșți provizii, arme ascunse și când apar Anca și Chioara!</div>
            </div>
            <button class="btn" data-call="mircea" ${noSig ? 'disabled' : ''}>${uiIcon('phone', 13)} Sună</button>
          </div>
        </div>
        <div style="margin-top:12px;font-size:12px;color:#9aa7b8;line-height:1.45;">
          Sfat: Nu ești obligat să alegi un Final — poți continuă supravietuirea la nesfârșit (până la Ziua 100+) sau poți declanșa unul dintre cele 3 Finaluri din Telefon oricând doresti!
        </div>
      `;

      this.bodyEl.querySelectorAll('[data-call]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = (btn as HTMLElement).dataset.call as PhoneCallTarget;
          this.close();
          data.onCallContact?.(target);
        });
      });
      this.bodyEl.querySelectorAll('[data-end]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const end = (btn as HTMLElement).dataset.end as 'police' | 'friends' | 'ritual';
          this.close();
          data.onTriggerEnding?.(end);
        });
      });
      return;
    }

    if (this.activeTab === 'map') {
      this.bodyEl.innerHTML = `
        <canvas class="gps-canvas" width="860" height="480" style="height:450px;"></canvas>
        <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#c2d0e2;margin-top:8px;align-items:center;">
          <span>▲ <strong style="color:#7dffb0;">${RO.SMARTPHONE.LEGEND_PLAYER}</strong></span>
          <span>★ <strong style="color:#ffd43b;">Obiectiv Activ</strong></span>
          <span>⌂ <strong style="color:#ffd43b;">Casă Sigură (Pat & Salvare)</strong></span>
          <span>● <strong style="color:#4ce8ff;">Prieteni / NPC</strong></span>
          <span>■ <strong style="color:#ff9b3d;">${RO.SMARTPHONE.LEGEND_CAR}</strong></span>
          <span>● <strong style="color:#4c8bff;">Post Poliție</strong></span>
          <span>○ <strong style="color:#c8d4e0;">${RO.SMARTPHONE.LEGEND_MANHOLE} (${data.manholes.filter((m) => m.revealedOnMap).length}/${data.manholes.length})</strong></span>
        </div>
      `;
      const canvas = this.bodyEl.querySelector('canvas')!;
      this.drawMap(canvas, data);
    } else if (this.activeTab === 'dossier') {
      const count = this.dossier.collected.size;
      const cards = DOSSIER_CLUES.map((c) => {
        const found = this.dossier.isCollected(c.id);
        return `
          <div style="padding:10px 12px;border-radius:5px;border:1px solid ${found ? '#7dffb0' : 'var(--panel-border)'};background:rgba(16,22,32,0.82);margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:${found ? '#7dffb0' : '#edf1f7'};">#${c.number} ${c.titleRo}</strong>
              <span style="font-size:11px;letter-spacing:0.1em;color:${found ? '#7dffb0' : '#ff9b3d'};">
                ${found ? RO.SMARTPHONE.CLUE_FOUND : RO.SMARTPHONE.CLUE_MISSING}
              </span>
            </div>
            <div style="font-size:12px;color:#9aa7b8;margin-top:2px;">${c.locationRo}</div>
            <div style="font-size:13px;color:#d6e0ec;margin-top:6px;line-height:1.45;">
              ${found ? c.summaryRo : c.hintRo}
            </div>
          </div>
        `;
      }).join('');
      this.bodyEl.innerHTML = `
        <div style="font-size:14px;font-weight:700;margin-bottom:10px;color:#ff9b3d;">
          ${RO.SMARTPHONE.CLUES_PROGRESS}: ${count} / ${DOSSIER_CLUES.length}
        </div>
        <div style="max-height:440px;overflow-y:auto;padding-right:4px;">${cards}</div>
      `;
    } else {
      if (data.photos.length === 0) {
        this.bodyEl.innerHTML = `<div style="padding:48px;text-align:center;color:#9aa7b8;">${RO.CAMERA.GALLERY_EMPTY}</div>`;
        return;
      }
      this.bodyEl.innerHTML = `<div class="gallery-grid" style="max-height:440px;"></div>`;
      const grid = this.bodyEl.querySelector('.gallery-grid')!;
      for (const p of data.photos) {
        const item = document.createElement('div');
        item.className = 'gallery-item';
        item.innerHTML = `<img src="${p.dataUrl}" alt="${p.subjectTag}"/><div class="gallery-item-meta"><strong>${p.subjectTag}</strong><div>${RO.HUD.DAY_PREFIX} ${p.day} · ${p.timeStr}</div></div>`;
        item.addEventListener('click', () => {
          this.close();
          this.onOpenPhotoCb?.(p);
        });
        grid.appendChild(item);
      }
    }
  }

  private drawMap(canvas: HTMLCanvasElement, data: SmartphoneRenderData): void {
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width;
    const h = canvas.height;

    if (data.gpsScrambled) {
      ctx.fillStyle = '#0c131d';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,48,58,0.22)' : 'rgba(125,255,176,0.14)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 140, 3 + Math.random() * 6);
      }
      ctx.fillStyle = '#ff4d4d';
      ctx.font = '800 22px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(RO.SMARTPHONE.GPS_SCRAMBLED, w / 2, h / 2);
      return;
    }

    // 1. Instant blit of high-clarity baked Branesti base map
    ctx.drawImage(this.baseCanvas, 0, 0, w, h);
    const { toPx } = this.getMapTransform(w, h);

    // 2. Golden Safe Houses ( icon - unmistakable)
    for (const sh of data.safeHouses) {
      if (!sh.isSafeHouse) continue;
      const [px, py] = toPx(sh.x, sh.z);
      ctx.fillStyle = '#090e16';
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 5, py - 0.5);
      ctx.lineTo(px + 3.5, py - 0.5);
      ctx.lineTo(px + 3.5, py + 4);
      ctx.lineTo(px - 3.5, py + 4);
      ctx.lineTo(px - 3.5, py - 0.5);
      ctx.lineTo(px - 5, py - 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // 2b. Player's designated HOME Base (bright emerald house + HOME label)
    if (data.homeCoords) {
      const [hx, hy] = toPx(data.homeCoords.x, data.homeCoords.z);
      ctx.fillStyle = '#061a10';
      ctx.beginPath();
      ctx.arc(hx, hy, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#52ff9a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#52ff9a';
      ctx.font = '900 10px Bahnschrift, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ACASĂ', hx, hy - 11);
      ctx.textAlign = 'left';
    }

    // 3. Revealed Sewer Manholes
    ctx.strokeStyle = '#d4e0ee';
    ctx.lineWidth = 1.4;
    for (const m of data.manholes) {
      if (!m.revealedOnMap) continue;
      const [px, py] = toPx(m.x, m.z);
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Clean non-overlapping Landmark Labels
    const labelMeta: Record<string, { text: string; dx: number; dy: number; align: CanvasTextAlign }> = {
      parc: { text: 'PARCUL BRĂNEȘTI', dx: 8, dy: -8, align: 'left' },
      licee: { text: 'ZONA LICEELOR', dx: -8, dy: 14, align: 'right' },
      magazin: { text: 'MAGAZIN MIXT', dx: 8, dy: 13, align: 'left' },
      primarie: { text: 'PRIMARIA', dx: -8, dy: -8, align: 'right' },
      politie: { text: 'POST POLIȚIE', dx: 8, dy: -8, align: 'left' },
      halta: { text: 'HALTA CFR', dx: 8, dy: 4, align: 'left' },
      pod: { text: 'POD PUSTNICU', dx: 8, dy: 12, align: 'left' },
      canton: { text: 'CANTON SILVIC', dx: -8, dy: -7, align: 'right' },
      biserica: { text: 'BISERICA', dx: 8, dy: 4, align: 'left' },
      cordon_vest: { text: 'CORDON VEST', dx: -8, dy: 12, align: 'right' },
      cordon_est: { text: 'CORDON EST', dx: -8, dy: -8, align: 'right' },
      gura_evacuare: { text: 'EVACUARE', dx: 8, dy: 4, align: 'left' },
    };
    ctx.font = '700 10.5px Bahnschrift, "Segoe UI", sans-serif';
    for (const lm of this.gis.landmarks.values()) {
      const [px, py] = toPx(lm.x, lm.z);
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.arc(px, py, 4.0, 0, Math.PI * 2);
      ctx.fill();
      const meta = labelMeta[lm.id] ?? {
        text: lm.nameRo.split('·')[0].trim().slice(0, 14),
        dx: 8,
        dy: 4,
        align: 'left' as CanvasTextAlign,
      };
      ctx.textAlign = meta.align;
      ctx.fillStyle = 'rgba(6, 10, 16, 0.92)';
      ctx.fillText(meta.text, px + meta.dx + 1, py + meta.dy + 1);
      ctx.fillStyle = '#eaf2fc';
      ctx.fillText(meta.text, px + meta.dx, py + meta.dy);
    }

    // 5. Story Friend NPCs (glowing cyan dot + crisp non-overlapping dark pill badge)
    const npcOffsets: Record<string, { dx: number; dy: number }> = {
      'Tanasescu David': { dx: 4, dy: -17 },
      'Neagu Andrei': { dx: 26, dy: 22 },
      'Gherman David': { dx: -34, dy: 20 },
      'Abujohar Victor': { dx: 12, dy: -16 },
      'Manceriu Alex': { dx: -10, dy: 16 },
      'Chirea Radu': { dx: -16, dy: -13 },
      'Anton Teodor': { dx: 4, dy: -14 },
      'Comisar-Sef Mihai': { dx: 24, dy: 18 },
      'Mircea Cimpoeas': { dx: -52, dy: -2 },
    };
    ctx.font = '700 9.5px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const npc of data.npcs) {
      const [px, py] = toPx(npc.x, npc.z);
      ctx.fillStyle = '#08121c';
      ctx.beginPath();
      ctx.arc(px, py, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ce8ff';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
      const shortName = npc.name.startsWith('Comisar-Sef')
        ? 'Comisar-Șef Mihai'
        : npc.name.split(' ').slice(0, 2).join(' ');
      const off = npcOffsets[shortName] ?? { dx: 0, dy: -13 };
      const tx = px + off.dx;
      const ty = py + off.dy;
      const tw = ctx.measureText(shortName).width + 8;
      ctx.fillStyle = 'rgba(6, 12, 20, 0.88)';
      ctx.fillRect(tx - tw * 0.5, ty - 9, tw, 12);
      ctx.strokeStyle = 'rgba(76, 232, 255, 0.45)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(tx - tw * 0.5, ty - 9, tw, 12);
      ctx.fillStyle = '#a2f6ff';
      ctx.fillText(shortName, tx, ty);
    }
    ctx.textAlign = 'left';

    // 6. Guarded Police Posts
    for (const off of data.officers) {
      const [px, py] = toPx(off.x, off.z);
      ctx.fillStyle = off.isMascati ? '#ff4048' : '#3b82ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 7. Active Mission Waypoint (dashed golden route + star)
    const [plx, ply] = toPx(data.playerX, data.playerZ);
    if (data.waypoint) {
      const [wx, wy] = toPx(data.waypoint.x, data.waypoint.z);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(plx, ply);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.font = '800 14px Bahnschrift, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', wx, wy + 5);
      ctx.textAlign = 'left';
    }

    // 7b. Active Special Hour Event beacon on full GPS map
    if (data.specialEvent) {
      const [ex, ey] = toPx(data.specialEvent.x, data.specialEvent.z);
      ctx.strokeStyle = data.specialEvent.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ex, ey, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = data.specialEvent.color;
      ctx.beginPath();
      ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 10.5px Bahnschrift, "Segoe UI", sans-serif';
      const label = `${data.specialEvent.icon} ${data.specialEvent.title}`;
      const lw = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(10, 12, 22, 0.92)';
      ctx.fillRect(ex - lw * 0.5, ey - 30, lw, 15);
      ctx.strokeStyle = data.specialEvent.color;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ex - lw * 0.5, ey - 30, lw, 15);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(label, ex, ey - 19);
      ctx.textAlign = 'left';
    }

    // 8. Hatchback IF 07 BRN
    const [cx, cy] = toPx(data.carX, data.carZ);
    ctx.fillStyle = '#ff9b3d';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - 5.5, cy - 5.5, 11, 11);
    ctx.strokeRect(cx - 5.5, cy - 5.5, 11, 11);

    // 9. Player directional arrow
    ctx.save();
    ctx.translate(plx, ply);
    ctx.rotate(-data.playerYaw);
    ctx.fillStyle = '#7dffb0';
    ctx.strokeStyle = '#07140d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  public dispose(): void {
    this.root.remove();
  }
}
