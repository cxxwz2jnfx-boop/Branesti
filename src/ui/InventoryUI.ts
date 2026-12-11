import { RO } from '../config/Strings_RO';
import { UPGRADE_DEFS, type UpgradeKey, type UpgradeSystem } from '../gameplay/UpgradeSystem';
import type { MilestoneEntry } from '../gameplay/WorldEventSystem';
import { CraftingSystem } from '../items/CraftingSystem';
import { ITEM_DB, type ItemCategory, type ItemId } from '../items/ItemDatabase';
import type { InventorySystem } from '../player/InventorySystem';
import { getItemSvgIcon } from './ItemIcons';

function getCategoryAccent(cat: ItemCategory, id: ItemId): string {
  if (id === 'talisman_anca') return '#e64980';
  if (id === 'ochi_chioara') return '#62e6ff';
  if (id === 'permis_comisar') return '#f5c842';
  switch (cat) {
    case 'medical':
      return '#d94848';
    case 'food':
      return '#d9a043';
    case 'power':
      return '#e6c24c';
    case 'ward':
      return '#6ad49a';
    case 'defense':
      return '#ff7849';
    case 'tool':
    case 'vehicle':
      return '#8fa3bc';
    default:
      return '#6c7a8d';
  }
}

function getItemQuickGuide(id: ItemId): { badge: string; badgeColor: string; howTo: string } {
  switch (id) {
    case 'baterie_aa':
      return { badge: '+100% BATERIE', badgeColor: '#e6c24c', howTo: 'Apasă „Folosește” sau [R] pentru a reîncărca Lanterna [F] sau Camera DSLR [B].' };
    case 'bandaj':
      return { badge: '+35 SĂNĂTATE', badgeColor: '#e05858', howTo: 'Apasă „Folosește” din Rucsac sau tasta rapidă (1–6) pentru vindecare imediată.' };
    case 'trusa_prim_ajutor':
      return { badge: '+75 SĂNĂTATE · +15 LUCIDITATE', badgeColor: '#ff5252', howTo: 'Vindecare completă de urgență! Ține-o pe bara 1–6.' };
    case 'conserva':
      return { badge: '+45 HRANĂ · +15 SĂNĂTATE', badgeColor: '#d9a043', howTo: 'Reface energia, viața și îți dă Stamina de sprint.' };
    case 'apa_minerala':
      return { badge: '+25 HRANĂ · +10 SĂNĂTATE', badgeColor: '#66c7eb', howTo: 'Hidratare rapidă + bonus de rezistență la alergat.' };
    case 'biscuiti':
      return { badge: '+25 HRANĂ · +8 LUCIDITATE', badgeColor: '#e0b072', howTo: 'Gustare rapidă care reface Stamina și calmul.' };
    case 'calmante':
      return { badge: '+45 LUCIDITATE · IMUNITATE 90s', badgeColor: '#74c0fc', howTo: 'Oprește halucinațiile și tremurul de frică timp de 90 de secunde.' };
    case 'sare':
    case 'sare_sfintita':
      return { badge: 'CERC DE SARE / CASĂ SIGURĂ', badgeColor: '#6ad49a', howTo: 'În Case Sigure [Ține E] pe ferestre; afară apasă „Folosește” ca să desenezi un Cerc de Sare anti-fantome 45 s!' };
    case 'lumanare':
      return { badge: '+22 LUCIDITATE / PROTECȚIE', badgeColor: '#f2d080', howTo: 'Fortifică Case Sigure [Ține E] sau aprinde-o din Rucsac pentru +22 Luciditate.' };
    case 'tamaie':
      return { badge: 'AURĂ CAMUFLAJ 45s', badgeColor: '#e8bc66', howTo: 'Aprinde din Rucsac pentru 45 s de camuflaj anti-fantome și regenerare Luciditate.' };
    case 'fumigena':
      return { badge: 'PERDEA FUM · POLIȚIE & PRICOLICI', badgeColor: '#ff7043', howTo: 'Aruncă cu [G] sau apasă „Folosește” — orbește Echipajul Dur și alungă Pricolicii 15 s!' };
    case 'apa_sfintita':
      return { badge: 'STUN STRIGOI & OLIVER VARGA', badgeColor: '#62e6ff', howTo: 'Aruncă cu [G] — paralizează Strigoii (6 s) și îl oprește chiar și pe Oliver Varga Leonard (5 s)!' };
    case 'momeala_sonora':
      return { badge: 'DISTRAGERE 55m', badgeColor: '#e6c24c', howTo: 'Aruncă cu [G] pentru a atrage patrulele și creaturile în altă direcție.' };
    case 'permis_comisar':
      return { badge: 'PERMIS VIP POLIȚIE (3 MIN)', badgeColor: '#f5c842', howTo: 'Activează din Rucsac — anulează instant Alerta și îți dă liberă trecere 3 minute chiar și pe lângă Echipajul Dur!' };
    case 'talisman_anca':
      return { badge: 'RELICVĂ PERMANENTĂ · ANCA', badgeColor: '#f06595', howTo: 'Activează PERMANENT: -38% consum baterii, +38% regenerare Stamina, +10% viteză și HP/Luciditate 100%!' };
    case 'ochi_chioara':
      return { badge: 'RELICVĂ PERMANENTĂ · CHIOARA', badgeColor: '#62e6ff', howTo: 'Activează PERMANENT: radar fantome la 110 m pe minimapă, -35% pierdere Luciditate și bliț DSLR +45% mai puternic!' };
    case 'ranga':
      return { badge: 'UNEALTĂ · UȘI & EVACUARE', badgeColor: '#a8b6c8', howTo: 'Păstreaz-o în Rucsac pentru a forța [Ține E] uși încuiate și Gura de Evacuare.' };
    case 'canistra_benzina':
      return { badge: '+50% COMBUSTIBIL IF 07 BRN', badgeColor: '#d94848', howTo: 'Apropie-te de mașina IF 07 BRN și ține apăsat [E] ca să alimentezi.' };
    case 'pistol_9mm':
      return { badge: 'ARMĂ 9 MM · [Q] ECHIPEAZĂ', badgeColor: '#ff922b', howTo: 'Apasă „Folosește” sau [Q] ca să scoți Pistolul 9mm. [Click Stânga] trage, [R] încarcă. Upgradează-l în fila „Upgrade-uri”!' };
    case 'pusca_pompa':
      return { badge: 'PUȘCĂ CU ALICĂ 12G · [Q]', badgeColor: '#e85d3f', howTo: '6 alice de aproape cu impact uriaș! Apasă „Folosește” sau [Q], [Click Stânga] trage, [R] încarcă.' };
    case 'pusca_ar':
      return { badge: 'PUȘCĂ AUTOMATĂ AR · [Q]', badgeColor: '#ff6b6b', howTo: 'Apasă „Folosește” sau [Q] ca să scoți Pușca Automată AR. Ține [Click Stânga] pentru foc automat contra lui Oliver Varga Leonard!' };
    case 'munitie_9mm':
      return { badge: 'MUNIȚIE PISTOL 9 MM', badgeColor: '#e6c24c', howTo: 'Se încarcă automat când apeși [R] cu Pistolul 9 mm în mână.' };
    case 'munitie_12g':
      return { badge: 'CARTUȘE 12G (ALICĂ)', badgeColor: '#e85d3f', howTo: 'Se încarcă automat când apeși [R] cu Pușca cu Alică 12G în mână.' };
    case 'munitie_ar':
      return { badge: 'MUNIȚIE PUȘCĂ AR 5.56', badgeColor: '#e6c24c', howTo: 'Se încarcă automat când apeși [R] cu Pușca Automată AR în mână.' };
    case 'piese_upgrade':
      return { badge: 'UPGRADE-URI (LV. 1–5)', badgeColor: '#62b4d9', howTo: 'Deschide fila „Upgrade-uri” din meniul de sus ca să îmbunătățești Lanterna, Pistolul, Pușca AR și Rucsacul!' };
    case 'rucsac_militar':
      return { badge: '+8 SLOTURI RUCSAC', badgeColor: '#6ad49a', howTo: 'Apasă „Folosește” ca să mărești permanent capacitatea rucsacului până la 32 de sloturi!' };
    case 'joint_amsterdam':
      return { badge: 'MOD AMSTERDAM · 5 FUMURI', badgeColor: '#69db7c', howTo: 'Aprinde-l în mână! Ține apăsat [Click Stânga] ca să tragi și eliberează ca să sufli fum (+Luciditate, imunitate frică și efect High)!' };
    case 'pachet_tigari':
      return { badge: 'ȚIGĂRI · 5 FUMURI (+50 LUCIDITATE)', badgeColor: '#e8a85a', howTo: 'Aprinde o țigară în mână! Ține apăsat [Click Stânga] ca să tragi și eliberează ca să sufli fum — calmează stresul noaptea!' };
    case 'bere_blonda':
      return { badge: 'BERE 5% · 3 ÎNGHIȚITURI (AMEȚEALĂ)', badgeColor: '#e6b84c', howTo: 'Desface sticla în mână! Apasă [Click Stânga] să bei (+Luciditate, +Hrană, +Sănătate) — mai multe beri te îmbată!' };
    default:
      return { badge: 'MATERIAL / COMPONENTĂ', badgeColor: '#9aa8b8', howTo: 'Combină în fila „Atelier Improvizat” sau păstrează pentru reparații.' };
  }
}

/**
 * Gritty Field-Pack Inventory, Active Relics/Talismans & Special Hour Milestones Console (I key).
 */
export class InventoryUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private tabBtns: NodeListOf<HTMLButtonElement>;
  private activeTab: 'backpack' | 'upgrades' | 'crafting' | 'milestones' = 'backpack';
  private selectedSlotIdx = 0;
  private crafting = new CraftingSystem();
  private onCloseCb: (() => void) | null = null;
  private onUseItemCb: ((itemId: ItemId) => void) | null = null;
  private onEquipHandCb: ((itemId: ItemId) => void) | null = null;
  private milestonesProvider: (() => MilestoneEntry[]) | null = null;
  private unlockedRelicsProvider: (() => { anca: boolean; chioara: boolean; vipActive: boolean }) | null = null;
  private upgradeSystem: UpgradeSystem | null = null;
  private onUpgradeApplied: (() => void) | null = null;

  constructor(uiRoot: HTMLElement, private inventory: InventorySystem) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.innerHTML = `
      <div class="panel-card inv-shell">
        <div class="inv-header">
          <div>
            <div class="inv-title">${RO.INVENTORY.TITLE}</div>
            <div class="inv-sub">ECHIPAMENT DE TEREN · TALISMANE &amp; ATELIER</div>
          </div>
          <button class="btn" data-inv-close>${RO.MENU.BACK} [I / Esc]</button>
        </div>

        <div class="settings-tabs" style="margin-bottom:12px;">
          <button class="btn settings-tab-btn active" data-itab="backpack" data-backpack-tab>${RO.INVENTORY.TAB_BACKPACK}</button>
          <button class="btn settings-tab-btn" data-itab="upgrades">Upgrade-uri (Lv. 1–5)</button>
          <button class="btn settings-tab-btn" data-itab="crafting">${RO.INVENTORY.TAB_CRAFTING}</button>
          <button class="btn settings-tab-btn" data-itab="milestones">Talismane &amp; Milestones</button>
        </div>

        <div data-inv-body style="min-height:430px;"></div>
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
    onEquipHand?: (id: ItemId) => void
  ): void {
    this.onUseItemCb = onUseItem;
    this.onCloseCb = onClose;
    this.onEquipHandCb = onEquipHand ?? null;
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
    if (bpTab) bpTab.textContent = `Rucsac (${this.inventory.maxSlots} sloturi)`;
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
              ${lv >= 5 ? 'NIVEL MAXIM (LV. 5)' : `Îmbunătățește (${cost} Piese Upgrade)`}
            </button>
          </div>
        `;
      }).join('');

      this.bodyEl.innerHTML = `
        <div class="inv-relic-strip">
          <div><strong style="color:#62b4d9;">PIESE DE UPGRADE DISPONIBILE: ${parts}</strong> · Obține piese eliminând monștri, din Seifuri și din Evenimentele Speciale!</div>
          <div style="font-family:var(--font-mono);font-size:11px;color:#e6c24c;">[Q] SCHIMBĂ ARMA · [R] ÎNCARCĂ</div>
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

      const slotsHtml = this.inventory.backpack
        .map((slot, idx) => {
          const isSel = idx === this.selectedSlotIdx;
          if (!slot) {
            return `<div class="inv-slot ${isSel ? 'selected' : ''}" data-slot-idx="${idx}"><span class="inv-empty-idx">${String(idx + 1).padStart(2, '0')}</span></div>`;
          }
          const def = ITEM_DB[slot.itemId];
          const guide = getItemQuickGuide(slot.itemId);
          const accent = getCategoryAccent(def.category, slot.itemId);
          return `
            <div class="inv-slot filled ${isSel ? 'selected' : ''}" data-slot-idx="${idx}" style="border-left:3px solid ${accent};cursor:pointer;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                ${getItemSvgIcon(slot.itemId, def.meshColor, 26)}
                <span class="inv-qty">×${slot.count}</span>
              </div>
              <div class="inv-item-name">${def.nameRo}</div>
              <div class="inv-item-tag" style="color:${guide.badgeColor};">${guide.badge}</div>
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
              <div style="font-size:17px;font-weight:800;letter-spacing:0.03em;">${selectedDef.nameRo}</div>
              <div style="font-size:11px;font-family:var(--font-mono);color:${selectedGuide.badgeColor};margin-top:2px;">${selectedGuide.badge} // ${selectedSlot.count}/${selectedDef.maxStack}</div>
            </div>
          </div>
          <div style="font-size:13px;line-height:1.5;color:#cbd6e4;margin-bottom:12px;">${selectedDef.descRo}</div>
          <div class="inv-tip-box">
            <div style="font-size:10px;letter-spacing:0.14em;color:#d9a043;font-weight:800;margin-bottom:3px;">MOD DE UTILIZARE</div>
            ${selectedGuide.howTo}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${selectedDef.usable ? `<button class="btn btn-primary" data-insp-use>${RO.INVENTORY.USE_BTN}</button>` : ''}
            <button class="btn" data-insp-hold>Ține în mâna dreaptă</button>
            <div style="font-size:11px;letter-spacing:0.08em;color:#8e9db0;margin-top:6px;">ALOCĂ PE BARA RAPIDĂ (1–6):</div>
            <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px;">
              ${[0, 1, 2, 3, 4, 5]
                .map(
                  (q) =>
                    `<button class="btn ${this.inventory.quickSlots[q] === selectedSlot.itemId ? 'btn-primary' : ''}" style="padding:6px 0;font-size:12px;" data-assign-q="${q}">${q + 1}</button>`
                )
                .join('')}
            </div>
          </div>
        `
          : `<div style="color:#7e8b9c;font-size:13px;padding:30px 6px;">Selectează un obiect din rucsac pentru a vedea detaliile, efectele sau alocarea rapidă pe tastele 1–6.</div>`;

      this.bodyEl.innerHTML = `
        <div class="inv-relic-strip">
          <div><span style="color:#8f9db0;">ESENȚIALE:</span> <strong>DSLR [B]</strong> · <strong>TELEFON [TAB]</strong> · <strong>LANTERNĂ [F]</strong></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="inv-relic-chip ${relics.anca ? 'on' : ''}" style="--rc:#f06595;">TALISMAN ANCA</span>
            <span class="inv-relic-chip ${relics.chioara ? 'on' : ''}" style="--rc:#62e6ff;">OCHI CHIOARA</span>
            <span class="inv-relic-chip ${relics.vipActive ? 'on' : ''}" style="--rc:#f5c842;">PERMIS VIP</span>
            <span style="font-family:var(--font-mono);font-size:11px;color:#a8b6c8;">MILESTONES: ${doneMs}/4</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1.38fr 1fr;gap:14px;">
          <div class="inv-grid">${slotsHtml}</div>
          <div class="inv-inspector">${inspectorHtml}</div>
        </div>
      `;

      this.bodyEl.querySelectorAll('[data-slot-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          this.selectedSlotIdx = Number((el as HTMLElement).dataset.slotIdx);
          this.render();
        });
      });

      if (selectedSlot) {
        this.bodyEl.querySelector('[data-insp-use]')?.addEventListener('click', () => {
          this.onUseItemCb?.(selectedSlot.itemId);
          this.render();
        });
        this.bodyEl.querySelector('[data-insp-hold]')?.addEventListener('click', () => {
          this.onEquipHandCb?.(selectedSlot.itemId);
          this.close();
        });
        this.bodyEl.querySelectorAll('[data-assign-q]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const q = Number((btn as HTMLElement).dataset.assignQ);
            this.inventory.setQuickSlot(q, selectedSlot.itemId);
            this.onEquipHandCb?.(selectedSlot.itemId);
            this.render();
          });
        });
      }
    } else if (this.activeTab === 'milestones') {
      const cards = milestones
        .map(
          (m) => `
          <div class="setting-row" style="margin-bottom:10px;padding:13px 16px;border-left:3px solid ${m.completed ? '#6ad49a' : '#d9a043'};">
            <div>
              <div style="font-weight:800;font-size:15px;color:${m.completed ? '#86efac' : '#edf1f7'};">${m.titleRo}</div>
              <div style="font-size:12.5px;color:#9daab8;margin-top:3px;">Recompensă: ${m.rewardRo}</div>
            </div>
            <span style="font-family:var(--font-mono);font-size:11px;font-weight:800;letter-spacing:0.1em;color:${m.completed ? '#6ad49a' : '#d9a043'};">
              ${m.completed ? 'COMPLETAT' : 'ÎN AȘTEPTARE'}
            </span>
          </div>
        `
        )
        .join('');
      this.bodyEl.innerHTML = `
        <div style="margin-bottom:12px;font-size:13px;color:#b8c5d6;line-height:1.5;">
          Urmărește fasciculele luminoase de pe cer și simbolurile de pe hartă în timpul <strong>Orei Speciale</strong>.
          Finalizează toate cele 4 Milestone-uri din Brănești (${doneMs}/4) pentru pachetul bonus „Legenda Brăneștiului”!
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
              <button class="btn ${can ? 'btn-primary' : ''}" data-craft="${i}" ${can ? '' : 'disabled'}>${RO.INVENTORY.CRAFT_BTN}</button>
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
    this.root.remove();
  }
}
