import type { EventBus } from '../core/EventBus';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { InventorySystem } from '../player/InventorySystem';
import { getItemSvgIcon } from './ItemIcons';

export type ShopVendorId = 'mircea' | 'connect_r' | 'contraband';

export interface ShopCatalogEntry {
  itemId: ItemId;
  qty: number;
  priceLei: number;
  noteRo: string;
}

const CONTRABAND_CATALOG: ShopCatalogEntry[] = [
  { itemId: 'pistol_9mm', qty: 1, priceLei: 340, noteRo: 'Contrabanda fără serie (+55% suprataxa strada)' },
  { itemId: 'pusca_pompa', qty: 1, priceLei: 520, noteRo: 'Pușca 12G adusa pe sub mână (suprataxa)' },
  { itemId: 'pusca_ar', qty: 1, priceLei: 720, noteRo: 'Pușca AR militară de contrabanda (suprataxa)' },
  { itemId: 'munitie_9mm', qty: 18, priceLei: 110, noteRo: '18 cartușe 9mm — preț de carantina' },
  { itemId: 'munitie_12g', qty: 10, priceLei: 145, noteRo: '10 cartușe 12G — marfa rara' },
  { itemId: 'munitie_ar', qty: 30, priceLei: 190, noteRo: '30 cartușe 5.56 — pe sub mână' },
  { itemId: 'joint_amsterdam', qty: 2, priceLei: 120, noteRo: '2x Joint Amsterdam (suprataxa de colț de strada)' },
  { itemId: 'pachet_tigari', qty: 2, priceLei: 70, noteRo: '2x Pachet țigări de contrabanda fără timbru' },
  { itemId: 'bere_blonda', qty: 2, priceLei: 55, noteRo: '2x Bere rece scoasă din lada' },
  { itemId: 'fumigena', qty: 2, priceLei: 150, noteRo: '2x Fumigena tactică — scapi rapid de poliție' },
  { itemId: 'trusa_prim_ajutor', qty: 1, priceLei: 155, noteRo: 'Trusa medicală de urgență (suprataxa)' },
  { itemId: 'piese_upgrade', qty: 3, priceLei: 210, noteRo: '3x Piese Upgrade furate din depozit' },
  { itemId: 'canistra_benzina', qty: 1, priceLei: 115, noteRo: 'Benzina trasa la furtun pentru Dacia Logan' },
  { itemId: 'ranga', qty: 1, priceLei: 140, noteRo: 'Ranga de oțel pentru spart uși încuiate' },
];

const MIRCEA_CATALOG: ShopCatalogEntry[] = [
  { itemId: 'pachet_tigari', qty: 1, priceLei: 25, noteRo: 'Țigări clasice — aprinzi în mână, ții [Click] sa tragi & sufli fum!' },
  { itemId: 'bere_blonda', qty: 1, priceLei: 18, noteRo: 'Bere rece 5% — 3 înghițituri, te calmează și te poate îmbăta!' },
  { itemId: 'baterie_aa', qty: 2, priceLei: 30, noteRo: '2x Baterii AA pentru Lanterna / DSLR' },
  { itemId: 'conserva', qty: 1, priceLei: 28, noteRo: '+45 Hrana, +15 Sănătate' },
  { itemId: 'bandaj', qty: 1, priceLei: 35, noteRo: '+35 Sănătate instant' },
  { itemId: 'calmante', qty: 1, priceLei: 50, noteRo: '+45 Luciditate · Imunitate 90s' },
  { itemId: 'trusa_prim_ajutor', qty: 1, priceLei: 95, noteRo: '+75 Sănătate · +15 Luciditate' },
  { itemId: 'canistra_benzina', qty: 1, priceLei: 70, noteRo: '+50% combustibil Dacia Logan' },
  { itemId: 'sare_sfintita', qty: 1, priceLei: 55, noteRo: 'Cerc anti-fantome / +40% protecție casa' },
  { itemId: 'apa_sfintita', qty: 1, priceLei: 65, noteRo: 'Paralizeaza Strigoii și pe Oliver Varga' },
  { itemId: 'fumigena', qty: 1, priceLei: 60, noteRo: 'Perdea de fum anti-Pricolici & Poliție' },
  { itemId: 'munitie_9mm', qty: 12, priceLei: 55, noteRo: '12 cartușe 9 mm pentru Pistol' },
  { itemId: 'munitie_12g', qty: 6, priceLei: 75, noteRo: '6 cartușe cal. 12 pentru Pușcă cu Alică' },
  { itemId: 'munitie_ar', qty: 20, priceLei: 105, noteRo: '20 cartușe 5.56 pentru Pușca AR' },
  { itemId: 'piese_upgrade', qty: 2, priceLei: 110, noteRo: '2x Piese pentru Upgrade-uri Lv. 1–5' },
  { itemId: 'rucsac_militar', qty: 1, priceLei: 240, noteRo: 'Extinde rucsacul cu +8 sloturi' },
  { itemId: 'pistol_9mm', qty: 1, priceLei: 220, noteRo: 'Arma 9 mm precisa (upgradabila Lv. 5)' },
  { itemId: 'pusca_pompa', qty: 1, priceLei: 340, noteRo: 'Pușcă cu Alică 12G · impact uriaș' },
  { itemId: 'pusca_ar', qty: 1, priceLei: 480, noteRo: 'Pușcă Automată AR cu luneta holografică' },
];

const CONNECT_R_CATALOG: ShopCatalogEntry[] = [
  { itemId: 'joint_amsterdam', qty: 1, priceLei: 45, noteRo: 'Aprinzi în mână, ții [Click] sa tragi — mod vizual "Amsterdam"!' },
  { itemId: 'joint_amsterdam', qty: 3, priceLei: 120, noteRo: 'Pachet "Bilet Dus-Întors Amsterdam" (3x Joint)' },
  { itemId: 'bere_blonda', qty: 2, priceLei: 34, noteRo: '2x Bere Blondă rece de peron (pentru combo Crossfaded)' },
  { itemId: 'pachet_tigari', qty: 1, priceLei: 26, noteRo: 'Țigări "Carpati" pentru așteptat trenul' },
  { itemId: 'biscuiti', qty: 2, priceLei: 35, noteRo: 'Gustare rapidă de peron (pentru pofta de după)' },
  { itemId: 'apa_minerala', qty: 2, priceLei: 30, noteRo: 'Apa rece de drum lung spre Olanda' },
];

export function getItemSellValue(id: ItemId): number {
  switch (id) {
    case 'piese_upgrade':
      return 35;
    case 'trusa_prim_ajutor':
      return 45;
    case 'canistra_benzina':
      return 35;
    case 'apa_sfintita':
    case 'sare_sfintita':
    case 'fumigena':
      return 28;
    case 'calmante':
    case 'joint_amsterdam':
      return 22;
    case 'bandaj':
    case 'conserva':
    case 'baterie_aa':
    case 'lumanare':
    case 'tamaie':
      return 15;
    case 'munitie_ar':
      return 3;
    case 'munitie_12g':
      return 6;
    case 'munitie_9mm':
      return 3;
    case 'rucsac_militar':
      return 90;
    default:
      return 10;
  }
}

export interface ShopCallbacks {
  getLei: () => number;
  addLei: (delta: number) => void;
  getBuyMultiplier?: (vendor: ShopVendorId) => number;
  getSellMultiplier?: () => number;
  onTradeComplete: (vendor: ShopVendorId, boughtItem?: ItemId, leiAmount?: number) => void;
  onTalkVendor: (vendor: ShopVendorId) => void;
}

/**
 * Interactive buy/sell storefront modal for Mircea Cimpoeas (General Store)
 * and Connect-R's platform stand at station Branesti-Sat CFR.
 */
export class ShopUI {
  private root: HTMLDivElement;
  private vendor: ShopVendorId = 'mircea';
  private customTitle: string | null = null;
  private activeTab: 'buy' | 'sell' = 'buy';
  private onCloseCb: (() => void) | null = null;

  constructor(
    uiRoot: HTMLElement,
    private inventory: InventorySystem,
    private bus: EventBus,
    private cb: ShopCallbacks
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '84';
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(vendor: ShopVendorId, onClose: () => void, customDealerName?: string): void {
    this.vendor = vendor;
    this.customTitle = customDealerName ?? null;
    this.activeTab = 'buy';
    this.onCloseCb = onClose;
    this.render();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (!this.isOpen) return;
    this.root.classList.add('hidden');
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private render(): void {
    const lei = this.cb.getLei();
    const isConnectR = this.vendor === 'connect_r';
    const isContraband = this.vendor === 'contraband';
    const title = isConnectR
      ? 'CONNECT-R · PERONUL SPRE AMSTERDAM (GARA CFR)'
      : isContraband
      ? `${(this.customTitle ?? 'CONTRABANDIST').toUpperCase()} · CONTRABANDA LA SUPRATAXA`
      : 'MAGAZINUL LUI MIRCEA CIMPOEAȘ · BRĂNEȘTI';
    const subtitle = isConnectR
      ? '"N-am avion să iau să merg în Amsterdam, mergem cu trenu! AAAAAAAAA!"'
      : isContraband
      ? 'Marfa rara pe sub mână la preț piperat de carantina — fără bon fiscal, doar Lei cash!'
      : 'Cumpără provizii, arme, muniție și piese de upgrade sau vinde loot-ul din rucsac pe Lei.';

    const catalog = isConnectR ? CONNECT_R_CATALOG : isContraband ? CONTRABAND_CATALOG : MIRCEA_CATALOG;
    const buyMult = this.cb.getBuyMultiplier ? this.cb.getBuyMultiplier(this.vendor) : 1;
    const sellMult = this.cb.getSellMultiplier ? this.cb.getSellMultiplier() : 1;

    let bodyHtml = '';
    if (this.activeTab === 'buy') {
      const cards = catalog
        .map((entry, idx) => {
          const def = ITEM_DB[entry.itemId];
          const finalPrice = Math.max(5, Math.round(entry.priceLei * buyMult));
          const alreadyOwnedUnique =
            !def.droppable && this.inventory.hasItem(entry.itemId);
          const canAfford = lei >= finalPrice && !alreadyOwnedUnique;
          const btnLabel = alreadyOwnedUnique
            ? 'DETINUT'
            : `Cumpără · ${finalPrice} LEI`;
          return `
            <div class="shop-item-card">
              <div class="shop-item-top">
                <div class="shop-item-icon">${getItemSvgIcon(entry.itemId, def.meshColor, 30)}</div>
                <div style="flex:1;min-width:0;">
                  <div class="shop-item-name">${def.nameRo}${entry.qty > 1 ? ` ×${entry.qty}` : ''}</div>
                  <div class="shop-item-note">${entry.noteRo}</div>
                </div>
              </div>
              <button class="btn ${canAfford ? 'btn-primary' : ''}" data-buy-idx="${idx}" ${!canAfford ? 'disabled' : ''} style="width:100%;font-size:12px;padding:7px 8px;">
                ${btnLabel}
              </button>
            </div>
          `;
        })
        .join('');
      bodyHtml = `<div class="shop-grid">${cards}</div>`;
    } else {
      const sellRows: string[] = [];
      for (let i = 0; i < this.inventory.maxSlots; i++) {
        const slot = this.inventory.backpack[i];
        if (!slot) continue;
        const def = ITEM_DB[slot.itemId];
        if (!def.droppable) continue;
        const unitPrice = Math.max(2, Math.round(getItemSellValue(slot.itemId) * sellMult));
        const stackTotal = unitPrice * slot.count;
        sellRows.push(`
          <div class="shop-item-card">
            <div class="shop-item-top">
              <div class="shop-item-icon">${getItemSvgIcon(slot.itemId, def.meshColor, 28)}</div>
              <div style="flex:1;min-width:0;">
                <div class="shop-item-name">${def.nameRo} ×${slot.count}</div>
                <div class="shop-item-note">Preț vânzare: ${unitPrice} Lei / buc.</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-primary" data-sell-one="${i}" style="flex:1;font-size:11.5px;padding:6px;">Vinde 1 (+${unitPrice} Lei)</button>
              ${slot.count > 1 ? `<button class="btn" data-sell-all="${i}" style="flex:1;font-size:11.5px;padding:6px;">Tot (+${stackTotal} Lei)</button>` : ''}
            </div>
          </div>
        `);
      }
      bodyHtml =
        sellRows.length > 0
          ? `<div class="shop-grid">${sellRows.join('')}</div>`
          : `<div style="padding:28px;text-align:center;color:#93a2b6;font-size:13.5px;">Nu ai obiecte de vânzare în rucsac. Aduna loot din case, seifuri și canalizare!</div>`;
    }

    this.root.innerHTML = `
      <div class="panel-card shop-modal-card">
        <div class="shop-header">
          <div>
            <div class="shop-title">${title}</div>
            <div class="shop-sub">${subtitle}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="shop-lei-pill">${lei} LEI</div>
            <button class="btn" data-shop-talk>Vorbește (Poveste)</button>
            <button class="btn btn-primary" data-shop-close>Închide [Esc]</button>
          </div>
        </div>

        <div class="shop-tabs">
          <button class="btn ${this.activeTab === 'buy' ? 'btn-primary' : ''}" data-shop-tab="buy">Cumpără</button>
          <button class="btn ${this.activeTab === 'sell' ? 'btn-primary' : ''}" data-shop-tab="sell">Vinde din Rucsac</button>
        </div>

        <div class="shop-body">${bodyHtml}</div>
      </div>
    `;

    this.root.querySelector('[data-shop-close]')!.addEventListener('click', () => this.close());
    this.root.querySelector('[data-shop-talk]')!.addEventListener('click', () => {
      const v = this.vendor;
      this.close();
      this.cb.onTalkVendor(v);
    });
    this.root.querySelectorAll('[data-shop-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeTab = (b as HTMLElement).dataset.shopTab as 'buy' | 'sell';
        this.render();
      });
    });

    this.root.querySelectorAll('[data-buy-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number((btn as HTMLElement).dataset.buyIdx);
        const entry = catalog[idx];
        if (!entry) return;
        const finalPrice = Math.max(5, Math.round(entry.priceLei * buyMult));
        if (this.cb.getLei() < finalPrice) {
          this.bus.emit('toast', { text: 'Nu ai destui Lei pentru acest obiect!', kind: 'warn' });
          return;
        }
        const ok = this.inventory.addItem(entry.itemId, entry.qty);
        if (!ok) {
          this.bus.emit('toast', { text: 'Rucsacul este plin! Vinde ceva sau depune în Seiful de Acasă.', kind: 'warn' });
          return;
        }
        this.cb.addLei(-finalPrice);
        this.bus.emit('sfxTrigger', { id: 'cash_register', volume: 0.72 });
        const def = ITEM_DB[entry.itemId];
        this.bus.emit('toast', {
          text: `Ai cumpărat ${def.nameRo}${entry.qty > 1 ? ` ×${entry.qty}` : ''} (-${finalPrice} Lei)!`,
          kind: 'success',
        });
        this.cb.onTradeComplete(this.vendor, entry.itemId, -finalPrice);
        this.render();
      });
    });

    this.root.querySelectorAll('[data-sell-one]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number((btn as HTMLElement).dataset.sellOne);
        const slot = this.inventory.backpack[idx];
        if (!slot) return;
        const gain = Math.max(2, Math.round(getItemSellValue(slot.itemId) * sellMult));
        const name = ITEM_DB[slot.itemId].nameRo;
        if (this.inventory.consumeItem(slot.itemId, 1)) {
          this.cb.addLei(gain);
          this.bus.emit('sfxTrigger', { id: 'cash_register', volume: 0.65 });
          this.bus.emit('toast', { text: `Ai vândut ${name} (+${gain} Lei)!`, kind: 'success' });
          this.cb.onTradeComplete(this.vendor, undefined, gain);
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-sell-all]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number((btn as HTMLElement).dataset.sellAll);
        const slot = this.inventory.backpack[idx];
        if (!slot) return;
        const qty = slot.count;
        const gain = Math.max(2, Math.round(getItemSellValue(slot.itemId) * sellMult)) * qty;
        const name = ITEM_DB[slot.itemId].nameRo;
        if (this.inventory.consumeItem(slot.itemId, qty)) {
          this.cb.addLei(gain);
          this.bus.emit('sfxTrigger', { id: 'cash_register', volume: 0.72 });
          this.bus.emit('toast', { text: `Ai vândut ${name} ×${qty} (+${gain} Lei)!`, kind: 'success' });
          this.cb.onTradeComplete(this.vendor, undefined, gain);
          this.render();
        }
      });
    });
  }

  public dispose(): void {
    this.root.remove();
  }
}
