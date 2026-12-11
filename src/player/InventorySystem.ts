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

export const HOTBAR_SIZE = 9;

/**
 * Expandable 20-32 slot Minecraft-style backpack + 9 customizable hotbar slots (1-9)
 * with drag-and-drop reordering, auto-assignment of new gear, and police evidence storage.
 */
export class InventorySystem {
  public maxSlots = 20;
  public backpack: (InventorySlot | null)[] = new Array(20).fill(null);
  public quickSlots: (ItemId | null)[] = [
    'baterie_aa',
    'bandaj',
    'conserva',
    'fumigena',
    'sare',
    null,
    null,
    null,
    null,
  ];
  public confiscatedBag: InventorySlot[] = [];
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.giveStarterLoadout();
  }

  public giveStarterLoadout(): void {
    this.maxSlots = 20;
    this.backpack = new Array(this.maxSlots).fill(null);
    this.confiscatedBag = [];
    this.quickSlots = ['baterie_aa', 'bandaj', 'conserva', 'fumigena', 'sare', null, null, null, null];
    this.addItem('baterie_aa', 3);
    this.addItem('conserva', 2);
    this.addItem('bandaj', 2);
    this.addItem('sare', 2);
    this.addItem('fumigena', 2);
    this.addItem('piese_upgrade', 2);
  }

  public setMaxSlots(targetSlots: number): void {
    const next = Math.max(20, Math.min(32, Math.round(targetSlots)));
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

    const added = remaining < count;
    // Minecraft convenience: if this is an active usable/weapon/consumable item not yet on the 1-9 hotbar, place into first empty slot
    if (added && def.usable && !this.quickSlots.includes(itemId)) {
      const emptyHot = this.quickSlots.findIndex((q) => q === null);
      if (emptyHot >= 0) {
        this.quickSlots[emptyHot] = itemId;
      }
    }

    this.bus.emit('inventoryChanged', {});
    return added;
  }

  public swapBackpackSlots(idxA: number, idxB: number): void {
    if (idxA < 0 || idxB < 0 || idxA >= this.maxSlots || idxB >= this.maxSlots || idxA === idxB) return;
    const a = this.backpack[idxA];
    const b = this.backpack[idxB];
    // Merge stacks if same item
    if (a && b && a.itemId === b.itemId) {
      const maxS = ITEM_DB[a.itemId].maxStack;
      const space = maxS - b.count;
      if (space > 0) {
        const move = Math.min(space, a.count);
        b.count += move;
        a.count -= move;
        if (a.count <= 0) this.backpack[idxA] = null;
        this.bus.emit('inventoryChanged', {});
        return;
      }
    }
    this.backpack[idxA] = b;
    this.backpack[idxB] = a;
    this.bus.emit('inventoryChanged', {});
  }

  public swapQuickSlots(idxA: number, idxB: number): void {
    if (idxA < 0 || idxB < 0 || idxA >= HOTBAR_SIZE || idxB >= HOTBAR_SIZE || idxA === idxB) return;
    const tmp = this.quickSlots[idxA];
    this.quickSlots[idxA] = this.quickSlots[idxB];
    this.quickSlots[idxB] = tmp;
    this.bus.emit('inventoryChanged', {});
  }

  public dropSlot(slotIdx: number, all = false): boolean {
    if (slotIdx < 0 || slotIdx >= this.maxSlots) return false;
    const slot = this.backpack[slotIdx];
    if (!slot || !ITEM_DB[slot.itemId].droppable) return false;
    if (all || slot.count <= 1) {
      this.backpack[slotIdx] = null;
    } else {
      slot.count--;
    }
    this.bus.emit('inventoryChanged', {});
    return true;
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
    if (index < 0 || index >= HOTBAR_SIZE) return;
    // If item was already in another hotbar slot, swap it cleanly so there are no awkward duplicates
    if (itemId !== null) {
      const prevIdx = this.quickSlots.indexOf(itemId);
      if (prevIdx >= 0 && prevIdx !== index) {
        this.quickSlots[prevIdx] = this.quickSlots[index];
      }
    }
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
    this.maxSlots = Math.max(20, Math.min(32, data.maxSlots ?? data.backpack?.length ?? 20));
    if (Array.isArray(data.backpack)) {
      this.backpack = new Array(this.maxSlots).fill(null);
      for (let i = 0; i < Math.min(this.maxSlots, data.backpack.length); i++) {
        this.backpack[i] = data.backpack[i] ? { ...data.backpack[i]! } : null;
      }
    }
    if (Array.isArray(data.quickSlots) && data.quickSlots.length > 0) {
      this.quickSlots = new Array(HOTBAR_SIZE).fill(null);
      for (let i = 0; i < Math.min(HOTBAR_SIZE, data.quickSlots.length); i++) {
        this.quickSlots[i] = data.quickSlots[i];
      }
    }
    if (Array.isArray(data.confiscated)) {
      this.confiscatedBag = data.confiscated.map((s) => ({ ...s }));
    }
    this.bus.emit('inventoryChanged', {});
  }
}
