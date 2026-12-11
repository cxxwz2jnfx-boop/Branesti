import { CONSTANTS } from '../config/Constants';
import type { EventBus } from '../core/EventBus';

export interface WardStateSerialized {
  [interiorId: string]: number;
}

/**
 * Manages Safe House ward integrity (0-100%).
 * Wards block street creatures from entering, reduce sanity drain,
 * decay -12% per night (25% faster from CL5), and drop sharply during window sieges.
 */
export class WardSystem {
  private integrities = new Map<string, number>();
  private bus: EventBus;
  private decayScale = 1.0;

  constructor(bus: EventBus, safeHouseIds: string[]) {
    this.bus = bus;
    // Start Forest Ranger Cabin at 85% ward integrity so the ranger's cabin feels prepared; houses start 25-45%
    for (const id of safeHouseIds) {
      this.integrities.set(id, id === 'canton_silvic' ? 85 : 35);
    }
  }

  public setDecayScale(scale: number): void {
    this.decayScale = scale;
  }

  public getIntegrity(interiorId: string): number {
    return this.integrities.get(interiorId) ?? 0;
  }

  public getAllIntegrities(): Map<string, number> {
    return this.integrities;
  }

  public applyWard(interiorId: string, amount: number): number {
    const cur = this.getIntegrity(interiorId);
    const next = Math.min(100, cur + amount);
    this.integrities.set(interiorId, next);
    this.bus.emit('wardChanged', { interiorId, integrity: next });
    return next;
  }

  public applyNightlyDecay(cordonLevel: number): void {
    const clMult = cordonLevel >= 5 ? CONSTANTS.WARDS.CL5_DECAY_MULT : 1.0;
    const drop = CONSTANTS.WARDS.NIGHTLY_DECAY * clMult * this.decayScale;
    for (const [id, val] of this.integrities) {
      if (id === 'canton_silvic') {
        this.integrities.set(id, Math.max(40, val - drop * 0.5));
      } else {
        this.integrities.set(id, Math.max(0, val - drop));
      }
    }
  }

  public drainDuringSiege(interiorId: string, dt: number): number {
    const cur = this.getIntegrity(interiorId);
    const next = Math.max(0, cur - 5.5 * this.decayScale * dt);
    this.integrities.set(interiorId, next);
    if (cur > 0 && next <= 0) {
      this.bus.emit('siegeBreached', { interiorId });
    }
    return next;
  }

  public isBlockingCreatures(interiorId: string): boolean {
    return this.getIntegrity(interiorId) > 5;
  }

  public canSafeRest(interiorId: string): boolean {
    if (interiorId === 'canton_silvic') return true;
    return this.getIntegrity(interiorId) >= CONSTANTS.WARDS.SAFE_REST_MIN_INTEGRITY;
  }

  public serialize(): WardStateSerialized {
    const out: WardStateSerialized = {};
    for (const [k, v] of this.integrities) out[k] = Math.round(v);
    return out;
  }

  public deserialize(data: WardStateSerialized): void {
    for (const [k, v] of Object.entries(data)) {
      if (Number.isFinite(v)) this.integrities.set(k, Math.max(0, Math.min(100, v)));
    }
  }
}
