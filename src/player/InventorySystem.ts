import type { EventBus } from '../core/EventBus';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';

export interface InventorySlot {
  itemId: ItemId;
  count: number;
}

export interface SerializedInventory {
  maxSlots?: number;
  backpack: (InventorySlot | null)[];
  quickSlots: (ItemId | null)[];
  confiscated: InventorySlot[];
}

/**
 * Expandable 16-32 slot backpack + 6 quick-slots (1-6) + non-droppable weapons/key items + police evidence storage.
 */
export class InventorySystem {
  public maxSlots = 16;
  public backpack: (InventorySlot | null)[] = new Array(16).fill(null);
  public quickSlots: (ItemId | null)[] = [
    'baterie_aa',
    'conserva',
    'bandaj',
    'calmante',
    'sare',
    'fumigena',
  ];
  public confiscatedBag: InventorySlot[] = [];
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.giveStarterLoadout();
  }

  public giveStarterLoadout(): void {
    this.maxSlots = 16;
    this.backpack = new Array(this.maxSlots).fill(null);
    this.confiscatedBag = [];
    this.addItem('baterie_aa', 2);
    this.addItem('apa_minerala', 2);
    this.addItem('biscuiti', 1);
    this.addItem('bandaj', 1);
    this.addItem('sare', 2);
    this.addItem('fumigena', 1);
    this.addItem('piese_upgrade', 2);
  }

  public setMaxSlots(targetSlots: number): void {
    const next = Math.max(16, Math.min(32, Math.round(targetSlots)));
    if (next === this.maxSlots) return;
    if (next > this.maxSlots) {
      while (this.backpack.length < next) this.backpack.push(null);
    } else {
      this.backpack.length = next;
    }
    this.maxSlots = next;
    this.bus.emit('inventoryChanged', {});
  }

  public addItem(itemId: ItemId, count = 1): boolean {
    const def = ITEM_DB[itemId];
    if (!def || count <= 0) return false;
    let remaining = count;

    // 1. Fill existing partial stacks
    for (let i = 0; i < this.maxSlots && remaining > 0; i++) {
      const slot = this.backpack[i];
      if (slot && slot.itemId === itemId && slot.count < def.maxStack) {
        const take = Math.min(remaining, def.maxStack - slot.count);
        slot.count += take;
        remaining -= take;
      }
    }

    // 2. Use empty slots
    for (let i = 0; i < this.maxSlots && remaining > 0; i++) {
      if (!this.backpack[i]) {
        const take = Math.min(remaining, def.maxStack);
        this.backpack[i] = { itemId, count: take };
        remaining -= take;
      }
    }

    this.bus.emit('inventoryChanged', {});
    return remaining < count;
  }

  public countItem(itemId: ItemId): number {
    let total = 0;
    for (const slot of this.backpack) {
      if (slot && slot.itemId === itemId) total += slot.count;
    }
    return total;
  }

  public hasItem(itemId: ItemId): boolean {
    return this.countItem(itemId) > 0;
  }

  public consumeItem(itemId: ItemId, amount = 1): boolean {
    if (this.countItem(itemId) < amount) return false;
    let rem = amount;
    for (let i = this.maxSlots - 1; i >= 0 && rem > 0; i--) {
      const slot = this.backpack[i];
      if (slot && slot.itemId === itemId) {
        const take = Math.min(rem, slot.count);
        slot.count -= take;
        rem -= take;
        if (slot.count <= 0) this.backpack[i] = null;
      }
    }
    this.bus.emit('inventoryChanged', {});
    return true;
  }

  public findBestWardItem(): ItemId | null {
    const order: ItemId[] = ['sare_sfintita', 'tamaie', 'lumanare', 'sare'];
    for (const id of order) {
      if (this.hasItem(id)) return id;
    }
    return null;
  }

  public findBestThrowable(): ItemId | null {
    const order: ItemId[] = ['momeala_sonora', 'fumigena', 'apa_sfintita'];
    for (const id of order) {
      if (this.hasItem(id)) return id;
    }
    return null;
  }

  public setQuickSlot(index: number, itemId: ItemId | null): void {
    if (index < 0 || index >= 6) return;
    this.quickSlots[index] = itemId;
    this.bus.emit('inventoryChanged', {});
  }

  /**
   * Non-lethal arrest confiscation: moves non-key carried loot into Postul de Police - Evidence Room
   */
  public confiscateNonKeyItems(): number {
    let moved = 0;
    for (let i = 0; i < this.maxSlots; i++) {
      const slot = this.backpack[i];
      if (!slot) continue;
      if (!ITEM_DB[slot.itemId].droppable) continue;
      this.confiscatedBag.push({ itemId: slot.itemId, count: slot.count });
      moved += slot.count;
      this.backpack[i] = null;
    }
    // Always leave the player 1 AA battery after dawn release so they aren't softlocked
    this.addItem('baterie_aa', 1);
    this.bus.emit('inventoryChanged', {});
    return moved;
  }

  public recoverConfiscatedItems(): number {
    let recovered = 0;
    const leftover: InventorySlot[] = [];
    for (const entry of this.confiscatedBag) {
      if (this.addItem(entry.itemId, entry.count)) {
        recovered += entry.count;
      } else {
        leftover.push(entry);
      }
    }
    this.confiscatedBag = leftover;
    this.bus.emit('inventoryChanged', {});
    return recovered;
  }

  public serialize(): SerializedInventory {
    return {
      maxSlots: this.maxSlots,
      backpack: this.backpack.map((s) => (s ? { ...s } : null)),
      quickSlots: [...this.quickSlots],
      confiscated: this.confiscatedBag.map((s) => ({ ...s })),
    };
  }

  public deserialize(data: SerializedInventory): void {
    this.maxSlots = Math.max(16, Math.min(32, data.maxSlots ?? data.backpack?.length ?? 16));
    if (Array.isArray(data.backpack)) {
      this.backpack = new Array(this.maxSlots).fill(null);
      for (let i = 0; i < Math.min(this.maxSlots, data.backpack.length); i++) {
        this.backpack[i] = data.backpack[i] ? { ...data.backpack[i]! } : null;
      }
    }
    if (Array.isArray(data.quickSlots) && data.quickSlots.length === 6) {
      this.quickSlots = [...data.quickSlots];
    }
    if (Array.isArray(data.confiscated)) {
      this.confiscatedBag = data.confiscated.map((s) => ({ ...s }));
    }
    this.bus.emit('inventoryChanged', {});
  }
}
