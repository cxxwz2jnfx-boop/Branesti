import type { EventBus } from '../core/EventBus';
import { DOSSIER_CLUES, type ClueId } from './DossierData';

/**
 * Tracks all 7 evidences of Dosarul Pustnicu, unlocks full sewer manhole map on Clue 7,
 * and tracks bonus Pandar evidence photo for Rank S
 */
export class DossierManager {
  public readonly collected = new Set<ClueId>();
  public hasPandarPhoto = false;
  private bus: EventBus;
  private onManholesUnlocked?: () => void;

  constructor(bus: EventBus, onManholesUnlocked?: () => void) {
    this.bus = bus;
    this.onManholesUnlocked = onManholesUnlocked;

    // Automatically log Clue 1/5/6 or Pandar bonus evidence when photographed
    this.bus.on('photoCaptured', (photo) => {
      if (photo.detectedEntity === 'pandar') {
        this.hasPandarPhoto = true;
      }
      if (photo.detectedEntity === 'ghost_train') {
        this.collect('clue_5');
      }
      if (photo.detectedClueId && isValidClueId(photo.detectedClueId)) {
        this.collect(photo.detectedClueId);
      }
    });
  }

  public collect(clueId: ClueId): boolean {
    if (this.collected.has(clueId)) return false;
    this.collected.add(clueId);
    const def = DOSSIER_CLUES.find((c) => c.id === clueId);
    if (def?.revealsManholes) {
      this.onManholesUnlocked?.();
    }
    this.bus.emit('clueCollected', { clueId, totalCollected: this.collected.size });
    if (def) {
      this.bus.emit('toast', {
        text: `Dovadă ${this.collected.size}/7: ${def.titleRo}`,
        kind: 'success',
      });
    }
    if (clueId === 'clue_3') {
      // General Store DVR triggers glass-knock horror beat
      this.bus.emit('sfxTrigger', { id: 'glass_knock' });
    }
    return true;
  }

  public giveAll(): void {
    for (const c of DOSSIER_CLUES) {
      this.collect(c.id);
    }
  }

  public hasAll(): boolean {
    return this.collected.size >= DOSSIER_CLUES.length;
  }

  public isCollected(clueId: string): boolean {
    return this.collected.has(clueId as ClueId);
  }

  public serialize(): { clues: ClueId[]; hasPandarPhoto: boolean } {
    return { clues: Array.from(this.collected), hasPandarPhoto: this.hasPandarPhoto };
  }

  public deserialize(data: { clues?: string[]; hasPandarPhoto?: boolean }): void {
    this.collected.clear();
    if (Array.isArray(data.clues)) {
      for (const c of data.clues) {
        if (isValidClueId(c)) this.collected.add(c);
      }
    }
    this.hasPandarPhoto = Boolean(data.hasPandarPhoto);
    if (this.collected.has('clue_7')) {
      this.onManholesUnlocked?.();
    }
  }
}

function isValidClueId(id: string): id is ClueId {
  return DOSSIER_CLUES.some((c) => c.id === id);
}
