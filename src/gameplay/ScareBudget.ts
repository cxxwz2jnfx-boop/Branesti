import * as THREE from 'three';

export interface ScareBudgetSnapshot {
  majorCooldownLeft: number;
  minorCooldownLeft: number;
  jumpscareCooldownLeft: number;
  postChaseCalmLeft: number;
  majorCount: number;
  minorCount: number;
  jumpscareCount: number;
}

/**
 * Horror Pacing & Scare Budget Enforcer (Phase 3.3):
 * - At most 1 major scare every 4 minutes (240 s)
 * - At most 1 minor scare every 60-120 s
 * - Mandatory 90 s calm breather after a chase ends
 * - Zero double jumpscares within 3 minutes (180 s)
 * - Strict out-of-LOS spawn check so creatures never materialize in front of the camera
 */
export class ScareBudget {
  private lastMajorSec = -999;
  private lastMinorSec = -999;
  private nextMinorInterval = 75;
  private lastJumpscareSec = -999;
  private chaseCalmUntilSec = -999;

  private majorCount = 0;
  private minorCount = 0;
  private jumpscareCount = 0;

  public reset(): void {
    this.lastMajorSec = -999;
    this.lastMinorSec = -999;
    this.nextMinorInterval = 75;
    this.lastJumpscareSec = -999;
    this.chaseCalmUntilSec = -999;
    this.majorCount = 0;
    this.minorCount = 0;
    this.jumpscareCount = 0;
  }

  public notifyChaseEnded(nowSec: number): void {
    this.chaseCalmUntilSec = Math.max(this.chaseCalmUntilSec, nowSec + 90);
  }

  public isInPostChaseCalm(nowSec: number): boolean {
    return nowSec < this.chaseCalmUntilSec;
  }

  public canTriggerMajor(nowSec: number): boolean {
    return !this.isInPostChaseCalm(nowSec) && nowSec - this.lastMajorSec >= 240;
  }

  public recordMajor(nowSec: number): void {
    this.lastMajorSec = nowSec;
    this.majorCount++;
  }

  public canTriggerMinor(nowSec: number): boolean {
    return !this.isInPostChaseCalm(nowSec) && nowSec - this.lastMinorSec >= this.nextMinorInterval;
  }

  public recordMinor(nowSec: number): void {
    this.lastMinorSec = nowSec;
    this.nextMinorInterval = 60 + Math.random() * 60; // 60-120 s
    this.minorCount++;
  }

  public canTriggerJumpscare(nowSec: number): boolean {
    return !this.isInPostChaseCalm(nowSec) && nowSec - this.lastJumpscareSec >= 180;
  }

  public recordJumpscare(nowSec: number): void {
    this.lastJumpscareSec = nowSec;
    this.lastMajorSec = Math.max(this.lastMajorSec, nowSec - 120);
    this.jumpscareCount++;
  }

  /**
   * Ensures spawn candidate (x, z) is safely behind/outside the camera's forward cone and >= minDist away.
   */
  public static isOutsideCameraLOS(
    playerPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    targetX: number,
    targetZ: number,
    minDist = 36
  ): boolean {
    const dx = targetX - playerPos.x;
    const dz = targetZ - playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist) return false;
    const fLen = Math.hypot(cameraDir.x, cameraDir.z) || 1;
    const dot = (dx * (cameraDir.x / fLen) + dz * (cameraDir.z / fLen)) / dist;
    return dot < 0.35;
  }

  public getSnapshot(nowSec: number): ScareBudgetSnapshot {
    return {
      majorCooldownLeft: Math.max(0, 240 - (nowSec - this.lastMajorSec)),
      minorCooldownLeft: Math.max(0, this.nextMinorInterval - (nowSec - this.lastMinorSec)),
      jumpscareCooldownLeft: Math.max(0, 180 - (nowSec - this.lastJumpscareSec)),
      postChaseCalmLeft: Math.max(0, this.chaseCalmUntilSec - nowSec),
      majorCount: this.majorCount,
      minorCount: this.minorCount,
      jumpscareCount: this.jumpscareCount,
    };
  }
}
