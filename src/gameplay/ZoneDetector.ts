import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS, LandmarkId } from '../gis/BranestiGIS';
import { BRANESTI_DISTRICTS, classifyDistrict, type DistrictId } from '../gis/Districts';

export interface ZoneInfo {
  id: string;
  districtId: DistrictId;
  nameRo: string;
  isForestOrLake: boolean;
}

/**
 * Determines the player's live Branesti district & zone label (11 named districts + landmarks + OSM streets)
 * for HUD, EXIF photo metadata, spatial audio reverb/ambience, and forest/lake context checks.
 */
export class ZoneDetector {
  public current: ZoneInfo = {
    id: 'parc',
    districtId: 'parcul_branesti',
    nameRo: RO.ZONES.PARC,
    isForestOrLake: false,
  };
  private gis: BranestiGIS;
  private bus: EventBus;

  constructor(gis: BranestiGIS, bus: EventBus) {
    this.gis = gis;
    this.bus = bus;
  }

  public update(x: number, z: number, layer: 'exterior' | 'interior' | 'sewer', interiorTitle?: string): ZoneInfo {
    const next = this.detect(x, z, layer, interiorTitle);
    if (next.nameRo !== this.current.nameRo || next.districtId !== this.current.districtId) {
      this.current = next;
      this.bus.emit('zoneChanged', { zoneId: next.districtId, zoneName: next.nameRo });
    }
    return this.current;
  }

  public detect(x: number, z: number, layer: 'exterior' | 'interior' | 'sewer', interiorTitle?: string): ZoneInfo {
    if (layer === 'sewer') {
      return { id: 'sewer', districtId: 'subteran', nameRo: RO.ZONES.CANALIZARE, isForestOrLake: false };
    }

    const districtId = classifyDistrict(x, z, layer, {
      parc: this.gis.getLandmark('parc'),
      licee: this.gis.getLandmark('licee'),
      halta: this.gis.getLandmark('halta'),
      pod: this.gis.getLandmark('pod'),
      canton: this.gis.getLandmark('canton'),
      biserica: this.gis.getLandmark('biserica'),
      cordonEst: this.gis.getLandmark('cordon_est'),
    });
    const distDef = BRANESTI_DISTRICTS[districtId];

    if (layer === 'interior' && interiorTitle) {
      const forestInt = interiorTitle.includes('CANTON');
      return { id: 'interior', districtId, nameRo: interiorTitle, isForestOrLake: forestInt };
    }

    const landmarkChecks: { id: LandmarkId; radius: number; forest: boolean }[] = [
      { id: 'canton', radius: 42, forest: true },
      { id: 'pod', radius: 54, forest: true },
      { id: 'halta', radius: 52, forest: true },
      { id: 'parc', radius: 34, forest: false },
      { id: 'magazin', radius: 28, forest: false },
      { id: 'licee', radius: 46, forest: false },
      { id: 'primarie', radius: 40, forest: false },
      { id: 'politie', radius: 32, forest: false },
      { id: 'biserica', radius: 42, forest: false },
      { id: 'cordon_vest', radius: 38, forest: false },
      { id: 'cordon_est', radius: 38, forest: false },
    ];

    for (const chk of landmarkChecks) {
      const lm = this.gis.getLandmark(chk.id);
      if (Math.hypot(x - lm.x, z - lm.z) <= chk.radius) {
        return { id: chk.id, districtId, nameRo: lm.nameRo, isForestOrLake: chk.forest };
      }
    }

    const street = this.gis.getNearestStreetName(x, z, 26);
    if (street) {
      return { id: 'street', districtId, nameRo: `${street.toUpperCase()} · ${distDef.nameRo}`, isForestOrLake: distDef.isForestOrLake };
    }

    return { id: districtId, districtId, nameRo: distDef.nameRo, isForestOrLake: distDef.isForestOrLake };
  }
}
