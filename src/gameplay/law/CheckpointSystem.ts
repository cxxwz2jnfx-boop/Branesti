import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { CordonBuilder } from '../../world/CordonBuilder';
import type { AlertSystem } from './AlertSystem';
import type { PoliceAI } from './PoliceAI';

/**
 * Monitors East/West DN3 quarantine checkpoints:
 * - Sprinting past a guarded checkpoint adds +40 Alert
 * - Driving IF 07 BRN past the barrier with all 7 Clues collected (or during creature distraction)
 *   rams the barrier and triggers Route A - DN3 Vehicle Breakthrough Escape
 */
export class CheckpointSystem {
  private cordon: CordonBuilder;
  private alert: AlertSystem;
  private police: PoliceAI;
  private bus: EventBus;
  private breachCooldown = 0;

  constructor(cordon: CordonBuilder, alert: AlertSystem, police: PoliceAI, bus: EventBus) {
    this.cordon = cordon;
    this.alert = alert;
    this.police = police;
    this.bus = bus;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    inVehicle: boolean,
    vehicleSpeed: number,
    hasAllClues: boolean,
    onRouteAEscape: () => void
  ): void {
    this.breachCooldown = Math.max(0, this.breachCooldown - dt);
    const nowWall = performance.now() / 1000;
    const distracted = nowWall < this.police.checkpointDistractedUntil;

    for (const gate of this.cordon.gates) {
      const dist = Math.hypot(playerX - gate.x, playerZ - gate.z);
      if (dist < 14) {
        if (inVehicle && (hasAllClues || distracted) && Math.abs(vehicleSpeed) > 6) {
          gate.broken = true;
          this.bus.emit('sfxTrigger', { id: 'crowbar_pry' });
          if (hasAllClues) {
            onRouteAEscape();
            return;
          }
        } else if (!distracted && this.breachCooldown <= 0 && this.police.policeEnabled) {
          this.breachCooldown = 8;
          this.alert.addHeat(CONSTANTS.ALERT.CHECKPOINT_BREACH_ADD);
          this.bus.emit('toast', {
            text: 'Ai forțat perimetrul cordonului DN3! (+40 Alertă)',
            kind: 'danger',
          });
        }
      }
    }
  }
}
