import type { HomeBaseSystem } from '../gameplay/HomeBaseSystem';
import { ITEM_DB } from '../items/ItemDatabase';
import type { InventorySlot, InventorySystem } from '../player/InventorySystem';
import { getItemSvgIcon } from './ItemIcons';

interface CustomTrunkAdapter {
  title: string;
  slots: (InventorySlot | null)[];
  depositFromBackpack: (bpIdx: number) => boolean;
  withdrawToBackpack: (trunkIdx: number) => boolean;
}

/**
 * Clean 2-Column Home Base (40-Slot Vault) & Dacia Logan Trunk (16-Slot) Transfer Modal:
 * - One-click transfer between Backpack and Vault / Car Trunk
 * - One-click "Seteaza ACASA (HOME)" button when inside a Safe House
 */
export class VaultUI {
  private root: HTMLDivElement;
  private onCloseCb: (() => void) | null = null;
  private currentCellId = '';
  private currentCellTitle = '';
  private onSetHomeCb: (() => void) | null = null;
  private customTrunk: CustomTrunkAdapter | null = null;

  constructor(
    uiRoot: HTMLElement,
    private inventory: InventorySystem,
    private homeBase: HomeBaseSystem
  ) {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop hidden';
    this.root.style.zIndex = '52';
    uiRoot.appendChild(this.root);
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(
    cellId: string,
    cellTitle: string,
    onSetHome: () => void,
    onClose: () => void
  ): void {
    this.customTrunk = null;
    this.currentCellId = cellId;
    this.currentCellTitle = cellTitle;
    this.onSetHomeCb = onSetHome;
    this.onCloseCb = onClose;
    this.render();
    this.root.classList.remove('hidden');
  }

  public openTrunk(adapter: CustomTrunkAdapter, onClose: () => void): void {
    this.customTrunk = adapter;
    this.currentCellId = '';
    this.currentCellTitle = adapter.title;
    this.onSetHomeCb = null;
    this.onCloseCb = onClose;
    this.render();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    if (this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    this.customTrunk = null;
    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.();
  }

  private render(): void {
    const isTrunk = this.customTrunk !== null;
    const targetSlots = isTrunk ? this.customTrunk!.slots : this.homeBase.vault;
    const maxTarget = isTrunk ? this.customTrunk!.slots.length : this.homeBase.maxVaultSlots;
    const isThisHome = !isTrunk && this.homeBase.isHome(this.currentCellId);
    const usedVault = targetSlots.filter((x) => x !== null).length;
    const usedBp = this.inventory.backpack.filter((x) => x !== null).length;

    const bpSlots = this.inventory.backpack
      .map((s, idx) => {
        if (!s) {
          return `<div class="inv-slot" style="min-height:58px;opacity:0.4;"><span class="inv-empty-idx">${String(idx + 1).padStart(2, '0')}</span></div>`;
        }
        const def = ITEM_DB[s.itemId];
        return `
          <div class="inv-slot filled" data-dep-idx="${idx}" style="min-height:58px;cursor:pointer;" title="Click pentru a depozita in Seif">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              ${getItemSvgIcon(s.itemId, def.meshColor, 22)}
              <span class="inv-qty">×${s.count}</span>
            </div>
            <div class="inv-item-name" style="font-size:10.5px;">${def.nameRo}</div>
          </div>`;
      })
      .join('');

    const vaultSlots = targetSlots
      .map((s, idx) => {
        if (!s) {
          return `<div class="inv-slot" style="min-height:58px;opacity:0.32;"><span class="inv-empty-idx">${String(idx + 1).padStart(2, '0')}</span></div>`;
        }
        const def = ITEM_DB[s.itemId];
        return `
          <div class="inv-slot filled" data-wd-idx="${idx}" style="min-height:58px;cursor:pointer;border-left:2px solid #52ff9a;" title="Click pentru a lua in Rucsac">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              ${getItemSvgIcon(s.itemId, def.meshColor, 22)}
              <span class="inv-qty">×${s.count}</span>
            </div>
            <div class="inv-item-name" style="font-size:10.5px;">${def.nameRo}</div>
          </div>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="panel-card inv-shell" style="width:min(1040px,95vw);max-height:90vh;overflow-y:auto;">
        <div class="inv-header">
          <div>
            <div class="inv-title">${isTrunk ? 'PORTBAGAJ · ' : 'SEIF PERSONAL ACASA · '}${this.currentCellTitle.toUpperCase()}</div>
            <div class="inv-sub">CLICK PE ORICE OBIECT PENTRU TRANSFER INSTANT INTRE RUCSAC SI ${isTrunk ? `PORTBAGAJ (${maxTarget} SLOTURI)` : 'SEIF (40 SLOTURI SIGURE)'}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${
              isTrunk
                ? ''
                : isThisHome
                ? `<span style="padding:6px 12px;border-radius:3px;background:rgba(82,255,154,0.16);border:1px solid #52ff9a;color:#7dffb0;font-family:var(--font-mono);font-size:11px;font-weight:800;">✓ ACEASTA ESTE CASA TA (HOME)</span>`
                : `<button class="btn btn-primary" data-set-home>Seteaza aceasta casa ca ACASA (HOME)</button>`
            }
            <button class="btn" data-vault-close>Inchide [Esc]</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:16px;">
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#e6c24c;margin-bottom:8px;">
              RUCSACUL TAU (${usedBp}/${this.inventory.maxSlots}) · CLICK = DEPOZITEAZA →
            </div>
            <div class="inv-grid" style="max-height:56vh;overflow-y:auto;padding-right:4px;">${bpSlots}</div>
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:#6ad49a;margin-bottom:8px;">
              ← ${isTrunk ? 'PORTBAGAJ DACIA LOGAN' : 'SEIF PERSONAL ACASA'} (${usedVault}/${maxTarget}) · CLICK = IA IN RUCSAC
            </div>
            <div class="inv-grid" style="grid-template-columns:repeat(${isTrunk ? 4 : 5},1fr);max-height:56vh;overflow-y:auto;padding-right:4px;">${vaultSlots}</div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('[data-vault-close]')?.addEventListener('click', () => this.close());
    this.root.querySelector('[data-set-home]')?.addEventListener('click', () => {
      this.onSetHomeCb?.();
      this.render();
    });
    this.root.querySelectorAll('[data-dep-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.depIdx);
        const ok = this.customTrunk
          ? this.customTrunk.depositFromBackpack(idx)
          : this.homeBase.depositFromBackpack(idx, this.inventory);
        if (ok) this.render();
      });
    });
    this.root.querySelectorAll('[data-wd-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.wdIdx);
        const ok = this.customTrunk
          ? this.customTrunk.withdrawToBackpack(idx)
          : this.homeBase.withdrawToBackpack(idx, this.inventory);
        if (ok) this.render();
      });
    });
  }

  public dispose(): void {
    this.root.remove();
  }
}
