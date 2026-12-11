import * as THREE from 'three';
import { RO } from '../../config/Strings_RO';
import type { EventBus } from '../../core/EventBus';
import type { BranestiGIS } from '../../gis/BranestiGIS';
import type { InventorySystem } from '../../player/InventorySystem';
import type { SurvivalClock } from '../../time/SurvivalClock';
import type { AlertSystem } from './AlertSystem';
import type { StrikeSystem } from './StrikeSystem';

/**
 * Non-Lethal Police Arrest Takedown & Dawn Release Sequence.
 * Adds +1 Strike (strike), confiscates carried non-key loot into Postul de Police - Evidence Room,
 * releases player at 06:00 outside the station, or triggers 3rd Strike = INCHIS (Run Over).
 */
export class ArrestSequence {
  public isActive = false;
  private timer = 0;
  private finishedCallback: (() => void) | null = null;

  private gis: BranestiGIS;
  private bus: EventBus;
  private strikes: StrikeSystem;
  private alert: AlertSystem;
  private inventory: InventorySystem;
  private clock: SurvivalClock;

  constructor(
    gis: BranestiGIS,
    bus: EventBus,
    strikes: StrikeSystem,
    alert: AlertSystem,
    inventory: InventorySystem,
    clock: SurvivalClock
  ) {
    this.gis = gis;
    this.bus = bus;
    this.strikes = strikes;
    this.alert = alert;
    this.inventory = inventory;
    this.clock = clock;
  }

  public trigger(onReleaseOutsideStation: (pos: THREE.Vector3) => void, officerName?: string): void {
    if (this.isActive) return;
    this.isActive = true;
    this.timer = 3.2;

    this.bus.emit('sfxTrigger', { id: 'police_siren' });
    this.bus.emit('sfxTrigger', { id: 'handcuff_click' });
    const msg = officerName
      ? `„${officerName}: STAI PE LOC! DIN ORDINUL COMISARULUI-ȘEF MIHAI POSTOLACHE EȘTI REȚINUT!”`
      : RO.LAW.ARREST_MEGAPHONE;
    this.bus.emit('subtitle', { text: msg, duration: 4.5 });

    const { strikes, runOver } = this.strikes.addStrike();
    const confiscated = this.inventory.confiscateNonKeyItems();
    this.bus.emit('playerArrested', { strikes, confiscatedCount: confiscated });

    this.finishedCallback = () => {
      this.isActive = false;
      if (runOver) {
        this.bus.emit('gameEnded', { outcome: 'arrest' });
        return;
      }
      this.alert.reset();
      // Skip to dawn 06:00 (does NOT award survived night since arrested)
      this.clock.skipToHour(6.05, false);
      const pol = this.gis.getLandmark('politie');
      const gy = this.gis.elevation.getWalkableHeight(pol.x, pol.z + 9);
      onReleaseOutsideStation(new THREE.Vector3(pol.x, gy, pol.z + 9));
      this.bus.emit('toast', { text: RO.LAW.RELEASED_TOAST, kind: 'warn' });
    };
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.isActive) return;
    this.timer -= dt;
    // Dramatic non-lethal camera drop toward asphalt
    camera.rotation.z = Math.min(0.45, camera.rotation.z + dt * 0.4);
    camera.position.y = Math.max(0.45, camera.position.y - dt * 0.45);
    if (this.timer <= 0) {
      const cb = this.finishedCallback;
      this.finishedCallback = null;
      cb?.();
    }
  }
}
