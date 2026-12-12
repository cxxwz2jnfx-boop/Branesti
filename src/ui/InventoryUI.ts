import { RO } from '../config/Strings_RO';
import { UPGRADE_DEFS, type UpgradeKey, type UpgradeSystem } from '../gameplay/UpgradeSystem';
import type { MilestoneEntry } from '../gameplay/WorldEventSystem';
import { CraftingSystem } from '../items/CraftingSystem';
import { ITEM_DB, type ItemCategory, type ItemId } from '../items/ItemDatabase';
import { HOTBAR_SIZE, type InventorySystem } from '../player/InventorySystem';
import { getItemSvgIcon } from './ItemIcons';

function getCategoryAccent(cat: ItemCategory, id: ItemId): string {
  if (id === 'talisman_anca') return '#e64980';
  if (id === 'ochi_chioara') return '#62e6ff';
  if (id === 'permis_comisar') return '#f5c842';
  switch (cat) {
    case 'medical':
      return '#e05252';
    case 'food':
      return '#e0a444';
    case 'power':
      return '#f0cc4e';
    case 'ward':
      return '#5ad895';
    case 'defense':
      return '#ff7b4a';
    case 'tool':
    case 'vehicle':
      return '#8fa8c8';
    default:
      return '#708094';
  }
}

function getItemQuickGuide(id: ItemId): { badge: string; badgeColor: string; howTo: string } {
  switch (id) {
    case 'baterie_aa':
      return {
        badge: '+100% BATERIE LANTERNA / DSLR',
        badgeColor: '#f0cc4e',
        howTo: 'Pune bateria pe bara 1-9, selecteaz-o și apasă [Click Stânga] (sau apasă [R] direct) ca să reincarci Lanterna [F] sau Cameră DSLR [B] la 100%.',
      };
    case 'bandaj':
      return {
        badge: '+35 SĂNĂTATE',
        badgeColor: '#e05858',
        howTo: 'Selecteaza pe bara 1-9 și apasă [Click Stânga] pentru vindecare rapidă.',
      };
    case 'trusa_prim_ajutor':
      return {
        badge: '+75 SĂNĂTATE · +15 LUCIDITATE',
        badgeColor: '#ff5252',
        howTo: 'Vindecare mare de urgență! Selecteaza pe bara 1-9 și apasă [Click Stânga].',
      };
    case 'conserva':
      return {
        badge: '+45 HRANA · +15 VIATA',
        badgeColor: '#e0a444',
        howTo: 'Mănâncă cu [Click Stânga] din mana ca să refaci energia, viata și rezistență de sprint.',
      };
    case 'apa_minerala':
      return {
        badge: '+25 HRANA · +10 VIATA',
        badgeColor: '#66c7eb',
        howTo: 'Bea cu [Click Stânga] din mana pentru hidratare și Stamina instant.',
      };
    case 'biscuiti':
      return {
        badge: '+25 HRANA · +8 LUCIDITATE',
        badgeColor: '#e0b072',
        howTo: 'Gustare rapidă cu [Click Stânga] din mana.',
      };
    case 'calmante':
      return {
        badge: '+45 LUCIDITATE · IMUNITATE 90s',
        badgeColor: '#74c0fc',
        howTo: 'Oprește halucinatiile și tremurul de frica 90 de secunde ([Click Stânga] din mana).',
      };
    case 'sare':
    case 'sare_sfintita':
      return {
        badge: 'CERC ANTI-FANTOME / CASA',
        badgeColor: '#5ad895',
        howTo: 'Afară: [Click Stânga] din mana deseneaza un Cerc de Sare care respinge fantomele 45s. În Case Sigure: [Ține E] pe ferestre.',
      };
    case 'lumanare':
      return {
        badge: '+22 LUCIDITATE / PROTECȚIE',
        badgeColor: '#f2d080',
        howTo: '[Click Stânga] din mana pentru +22 Luciditate, sau [Ține E] pe ferestrele Caselor Sigure.',
      };
    case 'tamaie':
      return {
        badge: 'CAMUFLAJ ANTI-FANTOME 45s',
        badgeColor: '#e8bc66',
        howTo: '[Click Stânga] din mana pentru 45s de aura protectoare și camuflaj fata de fantome.',
      };
    case 'fumigena':
      return {
        badge: 'NOR DE FUM · CLICK STÂNGA',
        badgeColor: '#ff7043',
        howTo: 'Selecteaza pe bara 1-9 și apasă [Click Stânga] (sau [G]) ca să o arunci! Orbește poliția și sperie Pricolicii 15s.',
      };
    case 'apa_sfintita':
      return {
        badge: 'STUN FANTOME · CLICK STÂNGA',
        badgeColor: '#62e6ff',
        howTo: 'Selecteaza pe bara 1-9 și apasă [Click Stânga] ca să arunci — paralizeaza Strigoii și pe Oliver Varga Leonard!',
      };
    case 'momeala_sonora':
      return {
        badge: 'DISTRAGERE 55m · CLICK STÂNGA',
        badgeColor: '#e6c24c',
        howTo: 'Selecteaza pe bara 1-9 și apasă [Click Stânga] ca să o arunci — atrage poliția și monștrii departe de ține.',
      };
    case 'permis_comisar':
      return {
        badge: 'PERMIS VIP POLIȚIE (3 MIN)',
        badgeColor: '#f5c842',
        howTo: 'Activează cu [Click Stânga] din mana — anuleaza Alerta și ai liberă trecere 3 minute pe lângă poliție!',
      };
    case 'talisman_anca':
      return {
        badge: 'RELICVA PERMANENTĂ · ANCA',
        badgeColor: '#f06595',
        howTo: 'Activează PERMANENT: -38% consum baterii, +38% Stamina, +10% viteza și HP/Luciditate 100%!',
      };
    case 'ochi_chioara':
      return {
        badge: 'RELICVA PERMANENTĂ · CHIOARA',
        badgeColor: '#62e6ff',
        howTo: 'Activează PERMANENT: radar fantome la 115 m pe minimapa, -35% pierdere Luciditate și bliț DSLR mai puternic!',
      };
    case 'ranga':
      return {
        badge: 'UNEALTA · UȘI ÎNCUIATE',
        badgeColor: '#a8b6c8',
        howTo: 'Pastreaz-o în rucsac pentru a forta [Ține E] ușile încuiate și grilajul de la Gura de Evacuare.',
      };
    case 'canistra_benzina':
      return {
        badge: '+50% BENZINA DACIA LOGAN',
        badgeColor: '#d94848',
        howTo: 'Apropie-te de Dacia Logan IF 07 BRN și ține apăsat [E] ca să alimentezi rezervorul.',
      };
    case 'pistol_9mm':
      return {
        badge: 'PISTOL 9 MM · CLICK TRAGE',
        badgeColor: '#ff922b',
        howTo: 'Pune pe bara 1-9 și selecteaza slotul ca să scoti Pistolul automat. [Click Stânga] trage, [R] încarcă.',
      };
    case 'pusca_pompa':
      return {
        badge: 'PUȘCA 12G · IMPACT URIAȘ',
        badgeColor: '#e85d3f',
        howTo: 'Pune pe bara 1-9 și selecteaza slotul ca să scoti Pușca 12G. [Click Stânga] trage, [R] încarcă.',
      };
    case 'pusca_ar':
      return {
        badge: 'PUȘCĂ AUTOMATĂ AR 5.56',
        badgeColor: '#ff6b6b',
        howTo: 'Pune pe bara 1-9 și selecteaza slotul. Ține [Click Stânga] pentru foc automat, [R] încarcă.',
      };
    case 'munitie_9mm':
      return {
        badge: 'MUNIȚIE PISTOL 9 MM',
        badgeColor: '#e6c24c',
        howTo: 'Rămâne în rucsac — se încarcă automat când apesi [R] cu Pistolul 9 mm în mână.',
      };
    case 'munitie_12g':
      return {
        badge: 'CARTUȘE 12G (ALICA)',
        badgeColor: '#e85d3f',
        howTo: 'Rămâne în rucsac — se încarcă automat când apesi [R] cu Pușca 12G în mână.',
      };
    case 'munitie_ar':
      return {
        badge: 'MUNIȚIE AR 5.56',
        badgeColor: '#e6c24c',
        howTo: 'Rămâne în rucsac — se încarcă automat când apesi [R] cu Pușca AR în mână.',
      };
    case 'piese_upgrade':
      return {
        badge: 'PIESE UPGRADE (LV. 1-5)',
        badgeColor: '#62b4d9',
        howTo: 'Deschide tab-ul "Upgrade-uri" de sus ca să imbunatatesti Lanterna, Armele și Rucsacul!',
      };
    case 'rucsac_militar':
      return {
        badge: '+8 SLOTURI RUCSAC',
        badgeColor: '#5ad895',
        howTo: 'Folosește acum ca să maresti permanent rucsacul cu +8 sloturi (până la 32).',
      };
    case 'joint_amsterdam':
      return {
        badge: 'JOINT AMSTERDAM · 5 FUMURI',
        badgeColor: '#69db7c',
        howTo: 'Pune pe bara 1-9 și apasă [Click Stânga] ca să-l aprinzi, apoi ȚINE [Click Stânga] sa tragi și eliberează pentru fum!',
      };
    case 'pachet_tigari':
      return {
        badge: 'ȚIGĂRI CARPATI · 5 FUMURI',
        badgeColor: '#e8a85a',
        howTo: 'Pune pe bara 1-9 și apasă [Click Stânga] sa aprinzi o tigara, apoi ȚINE [Click Stânga] sa tragi și să sufli fum.',
      };
    case 'bere_blonda':
      return {
        badge: 'BERE 5% · 3 ÎNGHIȚITURI',
        badgeColor: '#e6b84c',
        howTo: 'Pune pe bara 1-9 și apasă [Click Stânga] sa desfaci sticla și să bei — mai multe beri te îmbăta!',
      };
    default:
      return {
        badge: 'COMPONENTĂ / MATERIAL',
        badgeColor: '#9aa8b8',
        howTo: 'Folosește in tab-ul "Atelier" sau vinde pe Lei la Magazinul lui Mircea.',
      };
  }
}

/**
 * Minecraft-style Drag-and-Drop Backpack Grid + 9-Slot Customizable Hotbar,
 * Upgrades (Lv 1-5), Improvised Crafting, and Milestones console.
 */
export class InventoryUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private tabBtns: NodeListOf<HTMLButtonElement>;
  private activeTab: 'backpack' | 'upgrades' | 'crafting' | 'milestones' = 'backpack';
  private selectedSlotIdx = 0;
  private dragSource: { kind: 'bp'; idx: number } | { kind: 'hot'; idx: number } | null = null;
  private crafting = new CraftingSystem();
  private onCloseCb: (() => void) | null = null;
  private onUseItemCb: ((itemId: ItemId) => void) | null = null;
  private onHotbarChangedCb: ((hotbarIdx?: number) => void) | null = null;
  private milestonesProvider: (() => MilestoneEntry[]) | null = null;
  private unlockedRelicsProvider: (() => { anca: boolean; chioara: boolean; vipActive: boolean }) | null = null;
  private upgradeSystem: UpgradeSystem | null = null;
  private onUpgradeApplied: (() => void) | null = null;
  private onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(uiRoot: HTMLElement, private inventory: InventorySystem) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card inv-shell">
        <div class="inv-header">
          <div>
            <div class="inv-title">${RO.INVENTORY.TITLE}</div>
            <div class="inv-sub">TRAGE OBIECTELE PE BARA 1-9 (STIL MINECRAFT) · APASĂ 1-9 PENTRU ALOCARE RAPIDĂ</div>
          </div>
          <button class="btn" data-inv-close>Înapoi [I / Esc]</button>
        </div>

        <div class="settings-tabs" style="margin-bottom:12px;">
          <button class="btn settings-tab-btn active" data-itab="backpack" data-backpack-tab>Rucsac</button>
          <button class="btn settings-tab-btn" data-itab="upgrades">Upgrade-uri (Lv. 1-5)</button>
          <button class="btn settings-tab-btn" data-itab="crafting">Atelier</button>
          <button class="btn settings-tab-btn" data-itab="milestones">Talismane &amp; Milestones</button>
        </div>

        <div data-inv-body style="min-height:440px;"></div>
      </div>
    `;

    this.bodyEl = this.root.querySelector('[data-inv-body]')!;
    this.tabBtns = this.root.querySelectorAll('[data-itab]');

    this.tabBtns.forEach((b) => {
      b.addEventListener('click', () => {
        this.activeTab = b.dataset.itab as 'backpack' | 'upgrades' | 'crafting' | 'milestones';
        this.tabBtns.forEach((x) => x.classList.toggle('active', x === b));
        this.render();
      });
    });

    this.root.querySelector('[data-inv-close]')!.addEventListener('click', () => this.close());

    // Minecraft hotkey: pressing 1-9 while inventory is open binds the selected backpack item straight to hotbar slot 1-9
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (!this.isOpen || this.activeTab !== 'backpack') return;
      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 1 && num <= HOTBAR_SIZE) {
          const slot = this.inventory.backpack[this.selectedSlotIdx];
          if (slot) {
            this.inventory.setQuickSlot(num - 1, slot.itemId);
            this.onHotbarChangedCb?.(num - 1);
            this.render();
          }
        }
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public setProviders(
    milestones: () => MilestoneEntry[],
    relics: () => { anca: boolean; chioara: boolean; vipActive: boolean },
    upgrades?: UpgradeSystem,
    onUpgradeApplied?: () => void
  ): void {
    this.milestonesProvider = milestones;
    this.unlockedRelicsProvider = relics;
    this.upgradeSystem = upgrades ?? null;
    this.onUpgradeApplied = onUpgradeApplied ?? null;
  }

  public setActiveTab(tab: 'backpack' | 'upgrades' | 'crafting' | 'milestones'): void {
    this.activeTab = tab;
    this.tabBtns.forEach((x) => x.classList.toggle('active', x.dataset.itab === tab));
    if (this.isOpen) this.render();
  }

  public open(
    onUseItem: (id: ItemId) => void,
    onClose: () => void,
    onHotbarChanged?: (hotbarIdx?: number) => void
  ): void {
    this.onUseItemCb = onUseItem;
    this.onCloseCb = onClose;
    this.onHotbarChangedCb = onHotbarChanged ?? null;
    const firstFilled = this.inventory.backpack.findIndex((s) => s !== null);
    this.selectedSlotIdx = firstFilled >= 0 ? firstFilled : 0;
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

  private render(): void {
    const bpTab = this.root.querySelector('[data-backpack-tab]');
    const usedCount = this.inventory.backpack.filter((s) => s !== null).length;
    if (bpTab) bpTab.textContent = `Rucsac (${usedCount}/${this.inventory.maxSlots})`;
    const milestones = this.milestonesProvider?.() ?? [];
    const doneMs = milestones.filter((m) => m.completed).length;
    const relics = this.unlockedRelicsProvider?.() ?? { anca: false, chioara: false, vipActive: false };

    if (this.activeTab === 'upgrades' && this.upgradeSystem) {
      const parts = this.inventory.countItem('piese_upgrade');
      const cards = UPGRADE_DEFS.map((u) => {
        const lv = this.upgradeSystem!.levels[u.key];
        const cost = this.upgradeSystem!.getCostForNext(u.key);
        const can = this.upgradeSystem!.canUpgrade(u.key, this.inventory);
        const pips = [1, 2, 3, 4, 5].map((i) => `<div class="upgrade-pip ${i <= lv ? 'filled' : ''}"></div>`).join('');
        return `
          <div class="upgrade-card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <strong style="font-size:15px;color:#edf2f7;">${u.nameRo}</strong>
              <span style="font-family:var(--font-mono);font-size:12px;color:#e6c24c;font-weight:800;">LV. ${lv} / 5</span>
            </div>
            <div class="upgrade-pips">${pips}</div>
            <div style="font-size:12px;color:#a4b3c5;line-height:1.4;">${u.descRo}</div>
            <div style="font-family:var(--font-mono);font-size:11px;color:#6ad49a;">${u.statSummary(lv)}</div>
            <button class="btn ${can ? 'btn-primary' : ''}" data-upg-key="${u.key}" ${lv >= 5 || !can ? 'disabled' : ''}>
              ${lv >= 5 ? 'NIVEL MAXIM (LV. 5)' : `Imbunatateste (${cost} Piese Upgrade)`}
            </button>
          </div>
        `;
      }).join('');

      this.bodyEl.innerHTML = `
        <div class="inv-relic-strip">
          <div><strong style="color:#62b4d9;">PIESE UPGRADE: ${parts}</strong> · Găsești piese la monștri, seifuri, contrabandiști și Ora Specială</div>
          <div style="font-family:var(--font-mono);font-size:11px;color:#e6c24c;">[1-9 / ROTIȚĂ] SCHIMBA SLOT · [R] ÎNCARCĂ</div>
        </div>
        <div class="upgrade-grid">${cards}</div>
      `;

      this.bodyEl.querySelectorAll('[data-upg-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = (btn as HTMLElement).dataset.upgKey as UpgradeKey;
          if (this.upgradeSystem?.upgrade(k, this.inventory, this.onUpgradeApplied ?? undefined)) {
            this.render();
          }
        });
      });
      return;
    }

    if (this.activeTab === 'backpack') {
      const selectedSlot = this.inventory.backpack[this.selectedSlotIdx];
      const selectedDef = selectedSlot ? ITEM_DB[selectedSlot.itemId] : null;

      // Crisp Minecraft-style square tile backpack grid
      const slotsHtml = this.inventory.backpack
        .map((slot, idx) => {
          const isSel = idx === this.selectedSlotIdx;
          if (!slot) {
            return `<div class="mc-slot empty ${isSel ? 'selected' : ''}" data-bp-idx="${idx}"></div>`;
          }
          const def = ITEM_DB[slot.itemId];
          const accent = getCategoryAccent(def.category, slot.itemId);
          return `
            <div class="mc-slot filled ${isSel ? 'selected' : ''}" draggable="true" data-bp-idx="${idx}" title="${def.nameRo}" style="--slot-accent:${accent};">
              ${getItemSvgIcon(slot.itemId, def.meshColor, 30)}
              ${slot.count > 1 ? `<span class="mc-slot-qty">${slot.count}</span>` : ''}
            </div>
          `;
        })
        .join('');

      // Minecraft-style 9-slot customizable hotbar right beneath the backpack grid
      const hotbarHtml = this.inventory.quickSlots
        .map((itemId, idx) => {
          const def = itemId ? ITEM_DB[itemId] : null;
          const cnt = itemId ? this.inventory.countItem(itemId) : 0;
          const accent = def && itemId ? getCategoryAccent(def.category, itemId) : '#475569';
          return `
            <div class="mc-slot mc-hotbar-slot ${itemId ? 'filled' : 'empty'} ${itemId && cnt <= 0 ? 'depleted' : ''}"
                 ${itemId ? 'draggable="true"' : ''}
                 data-hot-idx="${idx}"
                 title="${def ? `${def.nameRo} (Click dreapta = goleste)` : `Slot rapid ${idx + 1} (Trage un item aici)`}"
                 style="--slot-accent:${accent};">
              <span class="mc-slot-num">${idx + 1}</span>
              ${def && itemId ? getItemSvgIcon(itemId, def.meshColor, 28) : ''}
              ${itemId && cnt > 0 ? `<span class="mc-slot-qty">${cnt}</span>` : ''}
            </div>
          `;
        })
        .join('');

      const selectedGuide = selectedSlot ? getItemQuickGuide(selectedSlot.itemId) : null;
      const inspectorHtml =
        selectedSlot && selectedDef && selectedGuide
          ? `
          <div class="inv-insp-head">
            <div class="inv-insp-icon" style="border-color:${getCategoryAccent(selectedDef.category, selectedSlot.itemId)};">
              ${getItemSvgIcon(selectedSlot.itemId, selectedDef.meshColor, 42)}
            </div>
            <div>
              <div style="font-size:17px;font-weight:800;letter-spacing:0.02em;">${selectedDef.nameRo}</div>
              <div style="font-size:11px;font-family:var(--font-mono);color:${selectedGuide.badgeColor};margin-top:2px;">${selectedGuide.badge} · ${selectedSlot.count}/${selectedDef.maxStack}</div>
            </div>
          </div>
          <div style="font-size:13px;line-height:1.5;color:#cbd6e4;margin-bottom:12px;">${selectedDef.descRo}</div>
          <div class="inv-tip-box">
            <div style="font-size:10px;letter-spacing:0.14em;color:#f0cc4e;font-weight:800;margin-bottom:4px;">CUM SE FOLOSEȘTE</div>
            ${selectedGuide.howTo}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            ${selectedDef.usable ? `<button class="btn btn-primary" data-insp-use>Foloseste acum</button>` : ''}
            <div style="font-size:10.5px;letter-spacing:0.08em;color:#8e9db0;margin-top:4px;">PUNE PE SLOTUL DE JOS (SAU TRAGE CU MOUSE-UL):</div>
            <div style="display:grid;grid-template-columns:repeat(9,1fr);gap:4px;">
              ${Array.from({ length: HOTBAR_SIZE }, (_, q) =>
                `<button class="btn ${this.inventory.quickSlots[q] === selectedSlot.itemId ? 'btn-primary' : ''}" style="padding:5px 0;font-size:11.5px;" data-assign-q="${q}">${q + 1}</button>`
              ).join('')}
            </div>
            ${selectedDef.droppable ? `
              <div style="display:flex;gap:6px;margin-top:6px;">
                <button class="btn" data-drop-one style="flex:1;font-size:11.5px;padding:6px;color:#f87171;">Arunca 1</button>
                ${selectedSlot.count > 1 ? `<button class="btn" data-drop-all style="flex:1;font-size:11.5px;padding:6px;color:#f87171;">Arunca tot (${selectedSlot.count})</button>` : ''}
              </div>
            ` : ''}
          </div>
        `
          : `<div style="color:#8694a6;font-size:13px;line-height:1.6;padding:24px 8px;">
              <strong style="color:#e2e8f0;display:block;margin-bottom:8px;">Ghid Rapid Rucsac</strong>
              • <strong>Trage</strong> orice item pe bara 1-9 de jos (sau apasă tastele 1-9).<br>
              • <strong>Click Dreapta</strong> pe un slot 1-9 ca să il golesti.<br>
              • In joc, roteste <strong>Rotiță Mouse</strong> sau apasă <strong>1-9</strong> si da <strong>Click Stânga</strong> ca să folosesti / arunci / tragi cu obiectul din mana!
            </div>`;

      this.bodyEl.innerHTML = `
        <div class="inv-relic-strip">
          <div><span style="color:#8f9db0;">TASTE RAPIDE:</span> <strong>[F] Lanterna</strong> · <strong>[B] Cameră DSLR</strong> · <strong>[M] Harta</strong> · <strong>[T] Telefon 112</strong></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="inv-relic-chip ${relics.anca ? 'on' : ''}" style="--rc:#f06595;">TALISMAN ANCA</span>
            <span class="inv-relic-chip ${relics.chioara ? 'on' : ''}" style="--rc:#62e6ff;">OCHI CHIOARA</span>
            <span class="inv-relic-chip ${relics.vipActive ? 'on' : ''}" style="--rc:#f5c842;">PERMIS VIP</span>
            <span style="font-family:var(--font-mono);font-size:11px;color:#a8b6c8;">MILESTONES: ${doneMs}/4</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:16px;align-items:start;">
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <div class="mc-section-lbl">RUCSAC (${usedCount} / ${this.inventory.maxSlots})</div>
              <div class="mc-grid">${slotsHtml}</div>
            </div>
            <div>
              <div class="mc-section-lbl">BARA RAPIDĂ (1-9) · TRAGE AICI · CLICK DREAPTA GOLESTE</div>
              <div class="mc-hotbar-grid">${hotbarHtml}</div>
            </div>
          </div>
          <div class="inv-inspector">${inspectorHtml}</div>
        </div>
      `;

      // Click & drag-drop listeners on Backpack tiles
      this.bodyEl.querySelectorAll('[data-bp-idx]').forEach((el) => {
        const idx = Number((el as HTMLElement).dataset.bpIdx);
        el.addEventListener('click', () => {
          this.selectedSlotIdx = idx;
          this.render();
        });
        el.addEventListener('dragstart', () => {
          this.dragSource = { kind: 'bp', idx };
          this.selectedSlotIdx = idx;
        });
        el.addEventListener('dragover', (e) => {
          e.preventDefault();
          el.classList.add('drag-over');
        });
        el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
        el.addEventListener('drop', (e) => {
          e.preventDefault();
          el.classList.remove('drag-over');
          if (!this.dragSource) return;
          if (this.dragSource.kind === 'bp') {
            this.inventory.swapBackpackSlots(this.dragSource.idx, idx);
            this.selectedSlotIdx = idx;
            this.onHotbarChangedCb?.();
            this.render();
          }
          this.dragSource = null;
        });
      });

      // Click, right-click clear, & drag-drop listeners on 1-9 Hotbar tiles
      this.bodyEl.querySelectorAll('[data-hot-idx]').forEach((el) => {
        const hIdx = Number((el as HTMLElement).dataset.hotIdx);
        el.addEventListener('click', () => {
          const itemId = this.inventory.quickSlots[hIdx];
          if (itemId) {
            const found = this.inventory.backpack.findIndex((s) => s?.itemId === itemId);
            if (found >= 0) {
              this.selectedSlotIdx = found;
              this.render();
            }
          } else if (this.inventory.backpack[this.selectedSlotIdx]) {
            this.inventory.setQuickSlot(hIdx, this.inventory.backpack[this.selectedSlotIdx]!.itemId);
            this.onHotbarChangedCb?.(hIdx);
            this.render();
          }
        });
        el.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this.inventory.setQuickSlot(hIdx, null);
          this.onHotbarChangedCb?.(hIdx);
          this.render();
        });
        el.addEventListener('dragstart', () => {
          this.dragSource = { kind: 'hot', idx: hIdx };
        });
        el.addEventListener('dragover', (e) => {
          e.preventDefault();
          el.classList.add('drag-over');
        });
        el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
        el.addEventListener('drop', (e) => {
          e.preventDefault();
          el.classList.remove('drag-over');
          if (!this.dragSource) return;
          if (this.dragSource.kind === 'bp') {
            const srcSlot = this.inventory.backpack[this.dragSource.idx];
            if (srcSlot) {
              this.inventory.setQuickSlot(hIdx, srcSlot.itemId);
              this.onHotbarChangedCb?.(hIdx);
            }
          } else if (this.dragSource.kind === 'hot') {
            this.inventory.swapQuickSlots(this.dragSource.idx, hIdx);
            this.onHotbarChangedCb?.(hIdx);
          }
          this.dragSource = null;
          this.render();
        });
      });

      if (selectedSlot) {
        this.bodyEl.querySelector('[data-insp-use]')?.addEventListener('click', () => {
          this.onUseItemCb?.(selectedSlot.itemId);
          this.render();
        });
        this.bodyEl.querySelectorAll('[data-assign-q]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const q = Number((btn as HTMLElement).dataset.assignQ);
            this.inventory.setQuickSlot(q, selectedSlot.itemId);
            this.onHotbarChangedCb?.(q);
            this.render();
          });
        });
        this.bodyEl.querySelector('[data-drop-one]')?.addEventListener('click', () => {
          this.inventory.dropSlot(this.selectedSlotIdx, false);
          this.onHotbarChangedCb?.();
          this.render();
        });
        this.bodyEl.querySelector('[data-drop-all]')?.addEventListener('click', () => {
          this.inventory.dropSlot(this.selectedSlotIdx, true);
          this.onHotbarChangedCb?.();
          this.render();
        });
      }
    } else if (this.activeTab === 'milestones') {
      const cards = milestones
        .map(
          (m) => `
          <div class="setting-row" style="margin-bottom:10px;padding:13px 16px;border-left:3px solid ${m.completed ? '#6ad49a' : '#d9a043'};">
            <div>
              <div style="font-weight:800;font-size:15px;color:${m.completed ? '#86efac' : '#edf1f7'};">${m.titleRo}</div>
              <div style="font-size:12.5px;color:#9daab8;margin-top:3px;">Recompensa: ${m.rewardRo}</div>
            </div>
            <span style="font-family:var(--font-mono);font-size:11px;font-weight:800;letter-spacing:0.1em;color:${m.completed ? '#6ad49a' : '#d9a043'};">
              ${m.completed ? 'COMPLETAT' : 'IN ASTEPTARE'}
            </span>
          </div>
        `
        )
        .join('');
      this.bodyEl.innerHTML = `
        <div style="margin-bottom:12px;font-size:13px;color:#b8c5d6;line-height:1.5;">
          Urmărește fasciculele luminoase de pe cer și simbolurile de pe harta în timpul <strong>Orei Speciale</strong>.
          Finalizează toate cele 4 Milestone-uri din Brănești (${doneMs}/4) pentru pachetul bonus "Legenda Brăneștiului"!
        </div>
        ${cards}
      `;
    } else {
      const list = this.crafting.getRecipes();
      this.bodyEl.innerHTML = list
        .map((r, i) => {
          const can = this.crafting.canCraft(r.recipe, this.inventory);
          const [ingA, ingB] = r.recipe.ingredients;
          const cntA = this.inventory.countItem(ingA);
          const cntB = this.inventory.countItem(ingB);
          const def = ITEM_DB[r.recipe.result];
          return `
            <div class="setting-row" style="margin-bottom:10px;padding:12px 14px;">
              <div style="display:flex;gap:12px;align-items:center;">
                ${getItemSvgIcon(r.recipe.result, def.meshColor, 30)}
                <div>
                  <div style="font-weight:800;font-size:15px;">${r.resultName}</div>
                  <div style="font-size:12.5px;color:#9aa7b8;">${r.desc}</div>
                  <div style="font-size:12px;margin-top:4px;">
                    <span style="color:${cntA > 0 ? '#6ad49a' : '#d9534f'};">${r.ingNames[0]} (${cntA}/1)</span>
                    &nbsp;+&nbsp;
                    <span style="color:${cntB > 0 ? '#6ad49a' : '#d9534f'};">${r.ingNames[1]} (${cntB}/1)</span>
                  </div>
                </div>
              </div>
              <button class="btn ${can ? 'btn-primary' : ''}" data-craft="${i}" ${can ? '' : 'disabled'}>Construiește</button>
            </div>
          `;
        })
        .join('');

      this.bodyEl.querySelectorAll('[data-craft]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number((btn as HTMLElement).dataset.craft);
          const rec = list[idx];
          if (this.crafting.craft(rec.recipe, this.inventory)) {
            this.render();
          }
        });
      });
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.root.remove();
  }
}
