import type { EventBus } from '../core/EventBus';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { InventorySlot, InventorySystem } from '../player/InventorySystem';

export type HomeUpgradeId =
  | 'obloane_intarite'
  | 'proiector_curte'
  | 'generator_baza'
  | 'plita_bucatarie'
  | 'masa_medicala'
  | 'banc_atelier'
  | 'amplificator_radio'
  | 'alarma_perimetru'
  | 'sant_sare'
  | 'dulap_extins'
  | 'filtru_ploaie'
  | 'tunel_evadare';

export interface HomeUpgradeDef {
  id: HomeUpgradeId;
  titleRo: string;
  descRo: string;
  leiCost: number;
  partsCost: number;
  category: 'aparare' | 'statii' | 'utilitati';
}

export const HOME_BASE_UPGRADES: HomeUpgradeDef[] = [
  { id: 'obloane_intarite', titleRo: 'Obloane Intarite', descRo: '+30% rezistenta la asediu in noptile critice.', leiCost: 110, partsCost: 2, category: 'aparare' },
  { id: 'proiector_curte', titleRo: 'Proiector Curte', descRo: 'Ilumineaza intrarea si reduce scaderea Luciditatii langa casa.', leiCost: 130, partsCost: 2, category: 'aparare' },
  { id: 'generator_baza', titleRo: 'Generator Propriu', descRo: 'Permite odihna si semnal GSM in baza chiar si in Pana de Curent.', leiCost: 180, partsCost: 3, category: 'utilitati' },
  { id: 'plita_bucatarie', titleRo: 'Plita Bucatarie', descRo: 'Deblocheaza retetele de gatit (+20% eficienta hrana).', leiCost: 95, partsCost: 1, category: 'statii' },
  { id: 'masa_medicala', titleRo: 'Masa Medicala', descRo: 'Deblocheaza crafting medical avansat (+25% vindecare).', leiCost: 120, partsCost: 2, category: 'statii' },
  { id: 'banc_atelier', titleRo: 'Banc de Atelier', descRo: 'Deblocheaza munitie artizanala si kituri de reparatii.', leiCost: 140, partsCost: 2, category: 'statii' },
  { id: 'amplificator_radio', titleRo: 'Amplificator Radio 104.7', descRo: 'Reduce la jumatate timpul de asteptare al apelurilor 112.', leiCost: 150, partsCost: 2, category: 'utilitati' },
  { id: 'alarma_perimetru', titleRo: 'Alarma Perimetru', descRo: 'Avertizeaza sonor din timp cand incepe un Asediu de Noapte.', leiCost: 100, partsCost: 1, category: 'aparare' },
  { id: 'sant_sare', titleRo: 'Sant de Sare Sfintita', descRo: 'Absoarbe 40% din daunele asediilor asupra Casei Sigure.', leiCost: 160, partsCost: 2, category: 'aparare' },
  { id: 'dulap_extins', titleRo: 'Extindere Seif (+10 Sloturi)', descRo: 'Mareste capacitatea Seifului Personal de la 40 la 50 sloturi.', leiCost: 140, partsCost: 2, category: 'utilitati' },
  { id: 'filtru_ploaie', titleRo: 'Filtru Apa de Ploaie', descRo: 'Ofera automat 1x Apa Minerala in fiecare dimineata la 06:00.', leiCost: 85, partsCost: 1, category: 'utilitati' },
  { id: 'tunel_evadare', titleRo: 'Trapa de Evadare Canal', descRo: 'Deschide o iesire rapida spre canalizare in caz de asediu critic.', leiCost: 210, partsCost: 4, category: 'aparare' },
];

export interface SerializedHomeBase {
  homeInteriorId: string | null;
  homeLabelRo: string;
  homeX: number;
  homeZ: number;
  vault: (InventorySlot | null)[];
  armoryLooted: boolean;
  installedUpgrades?: HomeUpgradeId[];
  siegesSurvived?: number;
}

/**
 * Home Base ("ACASA"), 40-50 Slot Personal Vault, 12 Craftable Base Upgrades & Siege Nights (Phase 4.3).
 */
export class HomeBaseSystem {
  public maxVaultSlots = 40;
  public homeInteriorId: string | null = null;
  public homeLabelRo = '';
  public homeCoords: { x: number; z: number } | null = null;
  public vault: (InventorySlot | null)[] = new Array(40).fill(null);
  public armoryLooted = false;
  public installedUpgrades = new Set<HomeUpgradeId>();
  public siegesSurvived = 0;

  constructor(private bus: EventBus) {}

  public reset(): void {
    this.maxVaultSlots = 40;
    this.homeInteriorId = null;
    this.homeLabelRo = '';
    this.homeCoords = null;
    this.vault = new Array(this.maxVaultSlots).fill(null);
    this.armoryLooted = false;
    this.installedUpgrades.clear();
    this.siegesSurvived = 0;
  }

  public setHome(interiorId: string, labelRo: string, exteriorX: number, exteriorZ: number): void {
    this.homeInteriorId = interiorId;
    this.homeLabelRo = labelRo;
    this.homeCoords = { x: exteriorX, z: exteriorZ };
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.55 });
    this.bus.emit('toast', {
      text: `${labelRo} a fost setata ca ACASA (HOME)! Marcata cu verde pe Minimapa & GPS.`,
      kind: 'success',
    });
  }

  public isHome(interiorId: string | null): boolean {
    return interiorId !== null && this.homeInteriorId === interiorId;
  }

  public hasUpgrade(id: HomeUpgradeId): boolean {
    return this.installedUpgrades.has(id);
  }

  public getInstalledCount(): number {
    return this.installedUpgrades.size;
  }

  /**
   * Siege Night triggers every 3-4 nights (Days 3, 6, 9, 10, 12, 15, ...) once a Home Base is established.
   */
  public isSiegeNight(day: number): boolean {
    return this.homeInteriorId !== null && day >= 3 && (day % 3 === 0 || day % 7 === 0);
  }

  public getSiegeDefenseMultiplier(): number {
    let mult = 1.0;
    if (this.hasUpgrade('obloane_intarite')) mult *= 0.7;
    if (this.hasUpgrade('sant_sare')) mult *= 0.6;
    if (this.hasUpgrade('proiector_curte')) mult *= 0.88;
    return Math.max(0.28, mult);
  }

  public installUpgrade(
    id: HomeUpgradeId,
    availableLei: number,
    inventory: InventorySystem
  ): { ok: boolean; leiSpent: number; reason?: string } {
    if (this.installedUpgrades.has(id)) return { ok: false, leiSpent: 0, reason: 'Deja instalat' };
    const def = HOME_BASE_UPGRADES.find((u) => u.id === id);
    if (!def) return { ok: false, leiSpent: 0, reason: 'Upgrade necunoscut' };
    if (availableLei < def.leiCost) return { ok: false, leiSpent: 0, reason: `Necesita ${def.leiCost} Lei` };
    if (inventory.countItem('piese_upgrade') < def.partsCost) {
      return { ok: false, leiSpent: 0, reason: `Necesita ${def.partsCost}x Piese Upgrade` };
    }
    inventory.consumeItem('piese_upgrade', def.partsCost);
    this.installedUpgrades.add(id);
    if (id === 'dulap_extins' && this.maxVaultSlots < 50) {
      this.maxVaultSlots = 50;
      while (this.vault.length < 50) this.vault.push(null);
    }
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.65 });
    this.bus.emit('toast', {
      text: `Upgrade Baza ACASA instalat (${this.installedUpgrades.size}/12): ${def.titleRo}!`,
      kind: 'success',
    });
    return { ok: true, leiSpent: def.leiCost };
  }

  public addToVault(itemId: ItemId, count: number): boolean {
    const def = ITEM_DB[itemId];
    if (!def || count <= 0) return false;
    const vaultStackMax = Math.max(def.maxStack * 2, 10);
    let rem = count;

    for (let i = 0; i < this.maxVaultSlots && rem > 0; i++) {
      const slot = this.vault[i];
      if (slot && slot.itemId === itemId && slot.count < vaultStackMax) {
        const take = Math.min(rem, vaultStackMax - slot.count);
        slot.count += take;
        rem -= take;
      }
    }
    for (let i = 0; i < this.maxVaultSlots && rem > 0; i++) {
      if (!this.vault[i]) {
        const take = Math.min(rem, vaultStackMax);
        this.vault[i] = { itemId, count: take };
        rem -= take;
      }
    }
    return rem < count;
  }

  public depositFromBackpack(backpackIdx: number, inventory: InventorySystem): boolean {
    const slot = inventory.backpack[backpackIdx];
    if (!slot) return false;
    if (this.addToVault(slot.itemId, slot.count)) {
      inventory.backpack[backpackIdx] = null;
      this.bus.emit('inventoryChanged', {});
      this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.45 });
      return true;
    }
    this.bus.emit('toast', { text: `Seiful personal ACASA este plin (${this.maxVaultSlots}/${this.maxVaultSlots})!`, kind: 'warn' });
    return false;
  }

  public withdrawToBackpack(vaultIdx: number, inventory: InventorySystem): boolean {
    const slot = this.vault[vaultIdx];
    if (!slot) return false;
    const def = ITEM_DB[slot.itemId];
    const moveQty = Math.min(slot.count, def.maxStack);
    if (inventory.addItem(slot.itemId, moveQty)) {
      slot.count -= moveQty;
      if (slot.count <= 0) this.vault[vaultIdx] = null;
      this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.45 });
      return true;
    }
    this.bus.emit('toast', { text: 'Rucsacul este plin! Elibereaza un slot sau upgradeaza Rucsacul.', kind: 'warn' });
    return false;
  }

  public serialize(): SerializedHomeBase {
    return {
      homeInteriorId: this.homeInteriorId,
      homeLabelRo: this.homeLabelRo,
      homeX: this.homeCoords?.x ?? 0,
      homeZ: this.homeCoords?.z ?? 0,
      vault: this.vault.map((s) => (s ? { ...s } : null)),
      armoryLooted: this.armoryLooted,
      installedUpgrades: Array.from(this.installedUpgrades),
      siegesSurvived: this.siegesSurvived,
    };
  }

  public deserialize(data?: Partial<SerializedHomeBase>): void {
    this.reset();
    if (!data) return;
    this.homeInteriorId = data.homeInteriorId ?? null;
    this.homeLabelRo = data.homeLabelRo ?? '';
    this.homeCoords = data.homeInteriorId ? { x: data.homeX ?? 0, z: data.homeZ ?? 0 } : null;
    this.armoryLooted = Boolean(data.armoryLooted);
    this.siegesSurvived = data.siegesSurvived ?? 0;
    for (const u of data.installedUpgrades ?? []) this.installedUpgrades.add(u);
    if (this.installedUpgrades.has('dulap_extins')) {
      this.maxVaultSlots = 50;
      this.vault = new Array(50).fill(null);
    }
    if (Array.isArray(data.vault)) {
      for (let i = 0; i < Math.min(this.maxVaultSlots, data.vault.length); i++) {
        this.vault[i] = data.vault[i] ? { ...data.vault[i]! } : null;
      }
    }
  }
}
