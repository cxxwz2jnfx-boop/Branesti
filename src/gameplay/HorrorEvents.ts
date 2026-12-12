import type * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { StreetlightPool } from '../core/Pools';
import type { BranestiGIS } from '../gis/BranestiGIS';

/**
 * Location-aware scripted atmospheric micro-horror beats:
 * - Park lamps dying sequentially toward IF 07 BRN at 00:00
 * - Evacuated school bell ringing at 00:00
 * - Wet footsteps behind player on Bridge Pustnicu at night
 * - Sharp glass knocking inside empty General Store
 * - Self-ringing CFR crossing bell at night
 */
export class HorrorEvents {
  private firedToday = new Set<string>();
  private lastDay = 1;
  private gis: BranestiGIS;
  private lightPool: StreetlightPool;
  private bus: EventBus;

  constructor(gis: BranestiGIS, lightPool: StreetlightPool, bus: EventBus) {
    this.gis = gis;
    this.lightPool = lightPool;
    this.bus = bus;
  }

  public update(
    timeSec: number,
    day: number,
    hour: number,
    playerPos: THREE.Vector3,
    isNight: boolean,
    creaturesEnabled: boolean,
    onSanityDrop: (drop: number) => void
  ): void {
    if (!creaturesEnabled) return;
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.firedToday.clear();
    }

    // 1. Midnight beat: Park lamps die in sequence & evacuated school bell rings
    if (hour >= 0 && hour < 0.25 && !this.firedToday.has('midnight_beats')) {
      this.firedToday.add('midnight_beats');
      const parc = this.gis.getLandmark('parc');
      const licee = this.gis.getLandmark('licee');
      if (Math.hypot(playerPos.x - parc.x, playerPos.z - parc.z) < 95) {
        this.lightPool.disableNear(parc.x, parc.z, 35, timeSec, 22);
        this.bus.emit('sfxTrigger', { id: 'lamp_pop' });
        this.bus.emit('subtitle', { text: RO.HORROR_BEATS.PARK_BLACKOUT, duration: 4.5 });
      } else if (Math.hypot(playerPos.x - licee.x, playerPos.z - licee.z) < 120) {
        this.bus.emit('sfxTrigger', { id: 'crossing_bell' });
        this.bus.emit('subtitle', { text: RO.HORROR_BEATS.SCHOOL_BELL, duration: 4.5 });
      }
    }

    // 2. Wet footsteps behind player on Bridge Pustnicu at night (strictly ON the bridge deck)
    if (isNight && !this.firedToday.has('bridge_steps')) {
      const pod = this.gis.getLandmark('pod');
      if (Math.hypot(playerPos.x - pod.x, playerPos.z - pod.z) < 18) {
        this.firedToday.add('bridge_steps');
        this.bus.emit('sfxTrigger', { id: 'footstep_sewer' });
        this.bus.emit('subtitle', { text: RO.HORROR_BEATS.BRIDGE_STEPS, duration: 4.5 });
        onSanityDrop(8);
      }
    }

    // 3. Sharp knocking inside General Store at night (only when walking close to the storefront & after intro)
    if (isNight && timeSec > 35 && !this.firedToday.has('shop_knock')) {
      const mag = this.gis.getLandmark('magazin');
      if (Math.hypot(playerPos.x - mag.x, playerPos.z - mag.z) < 13) {
        this.firedToday.add('shop_knock');
        this.bus.emit('sfxTrigger', { id: 'glass_knock' });
        this.bus.emit('subtitle', { text: RO.HORROR_BEATS.SHOP_KNOCK, duration: 4.5 });
        onSanityDrop(8);
      }
    }
  }
}
