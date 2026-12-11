import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';

/**
 * Police alert and heat system (0-100 across 5 tiers).
 * 0 Calm (<15), 1 Suspect (15+), 2 Wanted (40+), 3 Tactical Squad (65+), 4 Full Raid (85+).
 * Decays -1.5/s after 25 s out of police line of sight.
 */
export class AlertSystem {
  public value = 0;
  public timeOutOfSight = 99;
  public gainScale = 1.0;

  private lastTier = 0;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  public get tier(): number {
    if (this.value >= CONSTANTS.ALERT.TIER_RAID) return 4;
    if (this.value >= CONSTANTS.ALERT.TIER_MASCATI) return 3;
    if (this.value >= CONSTANTS.ALERT.TIER_WANTED) return 2;
    if (this.value >= CONSTANTS.ALERT.TIER_SUSPECT) return 1;
    return 0;
  }

  public reset(): void {
    this.value = 0;
    this.timeOutOfSight = 99;
    this.lastTier = 0;
    this.bus.emit('alertChanged', { value: 0, tier: 0 });
  }

  public setAlert(val: number): void {
    this.value = Math.max(0, Math.min(CONSTANTS.ALERT.MAX, val));
    if (this.value > 0) this.timeOutOfSight = 0;
    this.emitIfChanged(true);
  }

  public addHeat(amount: number): void {
    if (amount <= 0) return;
    this.value = Math.min(CONSTANTS.ALERT.MAX, this.value + amount * this.gainScale);
    this.timeOutOfSight = 0;
    this.emitIfChanged(true);
  }

  public reportPoliceSight(): void {
    this.timeOutOfSight = 0;
  }

  public update(dt: number, inPoliceSight: boolean): void {
    if (inPoliceSight) {
      this.timeOutOfSight = 0;
    } else {
      const prev = this.timeOutOfSight;
      this.timeOutOfSight += dt;
      if (this.value > 0 && this.timeOutOfSight > CONSTANTS.ALERT.DECAY_DELAY_SEC) {
        const decayDt = this.timeOutOfSight - Math.max(prev, CONSTANTS.ALERT.DECAY_DELAY_SEC);
        this.value = Math.max(0, this.value - CONSTANTS.ALERT.DECAY_PER_SEC * decayDt);
        this.emitIfChanged(false);
      }
    }
  }

  private emitIfChanged(force: boolean): void {
    const t = this.tier;
    if (force || t !== this.lastTier) {
      this.lastTier = t;
      this.bus.emit('alertChanged', { value: this.value, tier: t });
    }
  }
}
