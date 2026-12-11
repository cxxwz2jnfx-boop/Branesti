import type { EventBus } from '../core/EventBus';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { InventorySlot, InventorySystem } from '../player/InventorySystem';

export interface SerializedHomeBase {
  homeInteriorId: string | null;
  homeLabelRo: string;
  homeX: number;
  homeZ: number;
  vault: (InventorySlot | null)[];
  armoryLooted: boolean;
}

/**
 * Home Base ("Home Base") & 40-Slot Personal Home Vault ("personal vault"):
 * - Designate ANY Safe House in Branesti as your permanent HOME (marked with emerald HOME badge on Minimap & GPS).
 * - Store extra weapons, ammo, medkits, upgrade parts & supplies safely across 40 slots
 * - Tracks whether the Police Station Armory has been raided (respawns every 7 days or stays claimed).
 */
export class HomeBaseSystem {
  public readonly maxVaultSlots = 40;
  public homeInteriorId: string | null = null;
  public homeLabelRo = '';
  public homeCoords: { x: number; z: number } | null = null;
  public vault: (InventorySlot | null)[] = new Array(40).fill(null);
  public armoryLooted = false;

  constructor(private bus: EventBus) {}

  public reset(): void {
    this.homeInteriorId = null;
    this.homeLabelRo = '';
    this.homeCoords = null;
    this.vault = new Array(this.maxVaultSlots).fill(null);
    this.armoryLooted = false;
  }

  public setHome(interiorId: string, labelRo: string, exteriorX: number, exteriorZ: number): void {
    this.homeInteriorId = interiorId;
    this.homeLabelRo = labelRo;
    this.homeCoords = { x: exteriorX, z: exteriorZ };
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.55 });
    this.bus.emit('toast', {
      text: `⌂ ${labelRo} a fost setata ca ACASA (HOME)! Marcata cu verde pe Minimapa & GPS.`,
      kind: 'success',
    });
  }

  public isHome(interiorId: string | null): boolean {
    return interiorId !== null && this.homeInteriorId === interiorId;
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
    this.bus.emit('toast', { text: 'Seiful personal ACASA este plin (40/40)!', kind: 'warn' });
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
    };
  }

  public deserialize(data?: Partial<SerializedHomeBase>): void {
    this.reset();
    if (!data) return;
    this.homeInteriorId = data.homeInteriorId ?? null;
    this.homeLabelRo = data.homeLabelRo ?? '';
    this.homeCoords = data.homeInteriorId ? { x: data.homeX ?? 0, z: data.homeZ ?? 0 } : null;
    this.armoryLooted = Boolean(data.armoryLooted);
    if (Array.isArray(data.vault)) {
      for (let i = 0; i < Math.min(this.maxVaultSlots, data.vault.length); i++) {
        this.vault[i] = data.vault[i] ? { ...data.vault[i]! } : null;
      }
    }
  }
}
