import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS, LandmarkId } from '../gis/BranestiGIS';

export interface ZoneInfo {
  id: string;
  nameRo: string;
  isForestOrLake: boolean;
}

/**
 * Determines the player's live Branesti zone label for HUD, EXIF photo metadata,
 * and context-aware Ruptura Day 8 branch selection (Police Raid in town vs. Pandar Ambush in Pustnicu forest/lake/halt).
 */
export class ZoneDetector {
  public current: ZoneInfo = { id: 'parc', nameRo: RO.ZONES.PARC, isForestOrLake: false };
  private gis: BranestiGIS;
  private bus: EventBus;

  constructor(gis: BranestiGIS, bus: EventBus) {
    this.gis = gis;
    this.bus = bus;
  }

  public update(x: number, z: number, layer: 'exterior' | 'interior' | 'sewer', interiorTitle?: string): ZoneInfo {
    const next = this.detect(x, z, layer, interiorTitle);
    if (next.nameRo !== this.current.nameRo) {
      this.current = next;
      this.bus.emit('zoneChanged', { zoneId: next.id, zoneName: next.nameRo });
    }
    return this.current;
  }

  public detect(x: number, z: number, layer: 'exterior' | 'interior' | 'sewer', interiorTitle?: string): ZoneInfo {
    if (layer === 'sewer') {
      return { id: 'sewer', nameRo: RO.ZONES.CANALIZARE, isForestOrLake: false };
    }
    if (layer === 'interior' && interiorTitle) {
      const forestInt = interiorTitle.includes('CANTON');
      return { id: 'interior', nameRo: interiorTitle, isForestOrLake: forestInt };
    }

    const landmarkChecks: { id: LandmarkId; radius: number; forest: boolean }[] = [
      { id: 'canton', radius: 42, forest: true },
      { id: 'pod', radius: 54, forest: true },
      { id: 'halta', radius: 56, forest: true },
      { id: 'parc', radius: 34, forest: false },
      { id: 'magazin', radius: 28, forest: false },
      { id: 'licee', radius: 48, forest: false },
      { id: 'primarie', radius: 42, forest: false },
      { id: 'politie', radius: 32, forest: false },
      { id: 'biserica', radius: 42, forest: false },
      { id: 'cordon_vest', radius: 40, forest: false },
      { id: 'cordon_est', radius: 40, forest: false },
    ];

    for (const chk of landmarkChecks) {
      const lm = this.gis.getLandmark(chk.id);
      if (Math.hypot(x - lm.x, z - lm.z) <= chk.radius) {
        return { id: chk.id, nameRo: lm.nameRo, isForestOrLake: chk.forest };
      }
    }

    // Western Padurea Pustnicu & Lake Pustnicu belt
    if (x < -310) {
      return {
        id: 'padure',
        nameRo: z > 95 && z < 420 && x > -410 ? RO.ZONES.LAC : RO.ZONES.PADURE,
        isForestOrLake: true,
      };
    }

    // Northern Padurea Branesti edge
    if (z < -260) {
      return { id: 'padure', nameRo: RO.ZONES.PADURE, isForestOrLake: true };
    }

    // Nearest real OSM street name
    const street = this.gis.getNearestStreetName(x, z, 28);
    if (street) {
      return { id: 'street', nameRo: street.toUpperCase(), isForestOrLake: false };
    }

    return { id: 'comuna', nameRo: RO.ZONES.COMUNA, isForestOrLake: false };
  }
}
