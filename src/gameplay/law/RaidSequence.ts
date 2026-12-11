import type { EventBus } from '../../core/EventBus';
import type { AlertSystem } from './AlertSystem';

/**
 * Alert 4 (Full Raid) escalation coordinator: sirens & tactical squad interior/sewer sweep pressure.
 */
export class RaidSequence {
  private sirenTimer = 0;
  private alert: AlertSystem;
  private bus: EventBus;

  constructor(alert: AlertSystem, bus: EventBus) {
    this.alert = alert;
    this.bus = bus;
  }

  public update(dt: number, policeEnabled: boolean): void {
    if (!policeEnabled || this.alert.tier < 4) {
      this.sirenTimer = 0;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer <= 0) {
      this.sirenTimer = 7.5;
      this.bus.emit('sfxTrigger', { id: 'police_siren' });
    }
  }
}
