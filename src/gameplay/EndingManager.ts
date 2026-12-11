import type { EventBus } from '../core/EventBus';
import type { DossierManager } from './DossierManager';

/**
 * Evaluates both Escape Endings & Rank S/A/B calculation.
 */
export class EndingManager {
  private bus: EventBus;
  private dossier: DossierManager;
  public finished = false;

  constructor(bus: EventBus, dossier: DossierManager) {
    this.bus = bus;
    this.dossier = dossier;
  }

  public triggerEscape(route: 'dn3' | 'outfall', strikes: number): void {
    if (this.finished) return;
    this.finished = true;
    this.bus.emit('escapeTriggered', { route });

    if (this.dossier.hasAll()) {
      const rank: 'S' | 'A' | 'B' =
        this.dossier.hasPandarPhoto && strikes === 0 ? 'S' : strikes <= 1 ? 'A' : 'B';
      this.bus.emit('gameEnded', { outcome: 'ending_truth', rank });
    } else {
      this.bus.emit('gameEnded', { outcome: 'ending_blind', rank: 'B' });
    }
  }

  public reset(): void {
    this.finished = false;
  }
}
