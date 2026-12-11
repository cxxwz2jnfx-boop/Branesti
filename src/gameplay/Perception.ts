import { CONSTANTS } from '../config/Constants';
import type { EventBus, NoiseEvent } from '../core/EventBus';
import type { CollisionSystem } from '../world/CollisionSystem';

export interface ActiveNoise {
  event: NoiseEvent;
  expiresAt: number;
}

/**
 * Shared Vision Cone + Hearing Perception System for Creatures & Police.
 */
export class Perception {
  public readonly recentNoises: ActiveNoise[] = [];
  private collision: CollisionSystem;
  private nowSec = 0;

  constructor(collision: CollisionSystem, bus: EventBus) {
    this.collision = collision;
    bus.on('noiseEmitted', (ev) => {
      this.recentNoises.push({ event: ev, expiresAt: this.nowSec + 4.5 });
      if (this.recentNoises.length > 32) this.recentNoises.shift();
    });
  }

  public update(nowSec: number): void {
    this.nowSec = nowSec;
    for (let i = this.recentNoises.length - 1; i >= 0; i--) {
      if (this.recentNoises[i].expiresAt <= nowSec) {
        this.recentNoises.splice(i, 1);
      }
    }
  }

  public canSeeTarget(
    observerX: number,
    observerZ: number,
    observerYaw: number,
    targetX: number,
    targetZ: number,
    ctx: {
      isNight: boolean;
      isFoggy: boolean;
      targetFlashlightOn: boolean;
      targetHidden: boolean;
      rangeScale: number;
      fovCos?: number;
    }
  ): boolean {
    if (ctx.targetHidden) return false;

    const dx = targetX - observerX;
    const dz = targetZ - observerZ;
    const dist = Math.hypot(dx, dz);

    let maxRange: number = ctx.isNight ? CONSTANTS.PERCEPTION.VISION_DARK : CONSTANTS.PERCEPTION.VISION_DAY;
    if (ctx.targetFlashlightOn) maxRange += CONSTANTS.PERCEPTION.VISION_FLASHLIGHT_BONUS;
    maxRange *= ctx.rangeScale;
    if (ctx.isFoggy) maxRange = Math.min(maxRange, CONSTANTS.PERCEPTION.VISION_FOG_CAP);

    if (dist > maxRange) return false;
    if (dist > 3.5) {
      const fwdX = Math.sin(observerYaw);
      const fwdZ = Math.cos(observerYaw);
      const dot = (dx * fwdX + dz * fwdZ) / (dist || 1);
      if (dot < (ctx.fovCos ?? 0.25)) return false;
    }

    return this.collision.hasLineOfSight2D(observerX, observerZ, targetX, targetZ, 'exterior');
  }

  public getLoudestHeardNoise(
    observerX: number,
    observerZ: number,
    sensitivityMult = 1.0,
    ignoreInterior = true
  ): NoiseEvent | null {
    let best: NoiseEvent | null = null;
    let bestPriority = -1;
    for (let i = 0; i < this.recentNoises.length; i++) {
      const ev = this.recentNoises[i].event;
      if (ignoreInterior && ev.isInterior) continue;
      const dist = Math.hypot(ev.x - observerX, ev.z - observerZ);
      const effectiveR = ev.radius * sensitivityMult;
      if (dist <= effectiveR) {
        const score = (ev.source === 'lure' ? 2.5 : 1.0) * (effectiveR - dist);
        if (score > bestPriority) {
          bestPriority = score;
          best = ev;
        }
      }
    }
    return best;
  }
}
