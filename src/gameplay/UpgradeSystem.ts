import type { EventBus } from '../core/EventBus';
import type { InventorySystem } from '../player/InventorySystem';

export type UpgradeKey = 'flashlight' | 'pistol' | 'shotgun' | 'ar' | 'backpack';

export interface UpgradeLevels {
  flashlight: number;
  pistol: number;
  shotgun: number;
  ar: number;
  backpack: number;
}

export interface UpgradeDef {
  key: UpgradeKey;
  nameRo: string;
  descRo: string;
  statSummary: (lv: number) => string;
}

const UPGRADE_COSTS = [0, 2, 3, 5, 7]; // Cost to upgrade FROM lv (1->2: 2, 2->3: 3, 3->4: 5, 4->5: 7)

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'flashlight',
    nameRo: 'Lanterna Tactica',
    descRo: 'Creste raza fasciculului luminos si reduce consumul bateriilor AA pe timp de noapte.',
    statSummary: (lv) => `Raza +${(lv - 1) * 18}% · Consum -${Math.min(56, (lv - 1) * 14)}%`,
  },
  {
    key: 'pistol',
    nameRo: 'Pistol Carpati 9 mm',
    descRo: 'Mareste daunele gloantelor 9 mm, mareste incarcatorul si stabilizeaza reculul.',
    statSummary: (lv) => `Daune ${Math.round(32 * (1 + (lv - 1) * 0.22))} · Incarcator ${12 + (lv - 1) * 2} gl.`,
  },
  {
    key: 'shotgun',
    nameRo: 'Pusca cu Alica 12G',
    descRo: 'Putere uriasa de aproape (6 alice), magazie extinsa si reincarcare rapida cu pompa.',
    statSummary: (lv) => `Daune ${Math.round(84 * (1 + (lv - 1) * 0.2))} · Tub ${6 + (lv - 1)} cart.`,
  },
  {
    key: 'ar',
    nameRo: 'Pusca Automata AR',
    descRo: 'Putere de foc crescuta, incarcator extins si cadenta rapida contra lui Oliver Varga Leonard.',
    statSummary: (lv) => `Daune ${Math.round(28 * (1 + (lv - 1) * 0.2))} · Incarcator ${24 + (lv - 1) * 4} gl.`,
  },
  {
    key: 'backpack',
    nameRo: 'Rucsac Tactic Extins',
    descRo: 'Adauga +3 sloturi suplimentare in rucsac per nivel (pana la 32 de sloturi de transport).',
    statSummary: (lv) => `Capacitate: ${20 + (lv - 1) * 3} sloturi`,
  },
];

/**
 * Intuitive Lv 1-5 Equipment Upgrade System using `piese_upgrade` (dropped by defeated monsters, safes & Special Events).
 */
export class UpgradeSystem {
  public levels: UpgradeLevels = {
    flashlight: 1,
    pistol: 1,
    shotgun: 1,
    ar: 1,
    backpack: 1,
  };

  constructor(private bus: EventBus) {}

  public reset(): void {
    this.levels = { flashlight: 1, pistol: 1, shotgun: 1, ar: 1, backpack: 1 };
  }

  public getCostForNext(key: UpgradeKey): number {
    const lv = this.levels[key];
    if (lv >= 5) return 0;
    return UPGRADE_COSTS[lv] ?? 7;
  }

  public canUpgrade(key: UpgradeKey, inventory: InventorySystem): boolean {
    const lv = this.levels[key];
    if (lv >= 5) return false;
    return inventory.countItem('piese_upgrade') >= this.getCostForNext(key);
  }

  public upgrade(key: UpgradeKey, inventory: InventorySystem, onApplied?: () => void): boolean {
    if (!this.canUpgrade(key, inventory)) return false;
    const cost = this.getCostForNext(key);
    if (!inventory.consumeItem('piese_upgrade', cost)) return false;
    this.levels[key] = Math.min(5, this.levels[key] + 1);
    const def = UPGRADE_DEFS.find((d) => d.key === key);
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.6 });
    this.bus.emit('toast', {
      text: `Upgrade reusit! ${def?.nameRo ?? key} a ajuns la Nivelul ${this.levels[key]}!`,
      kind: 'success',
    });
    onApplied?.();
    return true;
  }

  public getBackpackCapacity(bonusSlots = 0): number {
    return Math.min(32, 20 + (this.levels.backpack - 1) * 3 + bonusSlots);
  }

  public serialize(): UpgradeLevels {
    return { ...this.levels };
  }

  public deserialize(data?: Partial<UpgradeLevels>): void {
    this.levels = {
      flashlight: Math.max(1, Math.min(5, data?.flashlight ?? 1)),
      pistol: Math.max(1, Math.min(5, data?.pistol ?? 1)),
      shotgun: Math.max(1, Math.min(5, data?.shotgun ?? 1)),
      ar: Math.max(1, Math.min(5, data?.ar ?? 1)),
      backpack: Math.max(1, Math.min(5, data?.backpack ?? 1)),
    };
  }
}
