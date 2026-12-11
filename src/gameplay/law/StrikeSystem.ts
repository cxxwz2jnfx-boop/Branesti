import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';

/**
 * 3-Strike Non-Lethal Arrest System.
 * Each arrest adds +1 Strike (strike); 3rd Strike = INCHIS (Run Over).
 * Strikes decay by 1 per 5 survived days without an arrest.
 */
export class StrikeSystem {
  public strikes = 0;
  public daysSinceLastArrest = 0;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  public reset(): void {
    this.strikes = 0;
    this.daysSinceLastArrest = 0;
    this.bus.emit('strikeChanged', { strikes: 0 });
  }

  public addStrike(): { strikes: number; runOver: boolean } {
    this.strikes = Math.min(CONSTANTS.ALERT.MAX_STRIKES, this.strikes + 1);
    this.daysSinceLastArrest = 0;
    this.bus.emit('strikeChanged', { strikes: this.strikes });
    return { strikes: this.strikes, runOver: this.strikes >= CONSTANTS.ALERT.MAX_STRIKES };
  }

  public onDawnSurvived(): void {
    if (this.strikes <= 0) return;
    this.daysSinceLastArrest += 1;
    if (this.daysSinceLastArrest >= CONSTANTS.ALERT.STRIKE_DECAY_DAYS) {
      this.daysSinceLastArrest = 0;
      this.strikes = Math.max(0, this.strikes - 1);
      this.bus.emit('strikeChanged', { strikes: this.strikes });
    }
  }

  public serialize(): { strikes: number; daysSinceLastArrest: number } {
    return { strikes: this.strikes, daysSinceLastArrest: this.daysSinceLastArrest };
  }

  public deserialize(data: { strikes?: number; daysSinceLastArrest?: number }): void {
    this.strikes = Math.max(0, Math.min(CONSTANTS.ALERT.MAX_STRIKES, data.strikes ?? 0));
    this.daysSinceLastArrest = Math.max(0, data.daysSinceLastArrest ?? 0);
    this.bus.emit('strikeChanged', { strikes: this.strikes });
  }
}
