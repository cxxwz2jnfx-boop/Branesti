export type DistrictId =
  | 'centru_dn3'
  | 'parcul_branesti'
  | 'zona_liceelor'
  | 'cartier_vest'
  | 'cartier_est'
  | 'zona_halta'
  | 'malul_lacului'
  | 'padurea_pustnicu'
  | 'cartier_biserica'
  | 'zona_industriala'
  | 'subteran';

export interface DistrictDef {
  id: DistrictId;
  nameRo: string;
  ambienceKey: string;
  stuccoBias: number[]; // Preferred stucco material indices
  isForestOrLake: boolean;
  reverbMix: number;
}

export const BRANESTI_DISTRICTS: Record<DistrictId, DistrictDef> = {
  centru_dn3: {
    id: 'centru_dn3',
    nameRo: 'CENTRUL CIVIC · DN3',
    ambienceKey: 'town_dn3',
    stuccoBias: [0, 1, 2],
    isForestOrLake: false,
    reverbMix: 0.24,
  },
  parcul_branesti: {
    id: 'parcul_branesti',
    nameRo: 'PARCUL BRANESTI',
    ambienceKey: 'park_wind',
    stuccoBias: [0, 2, 3],
    isForestOrLake: false,
    reverbMix: 0.18,
  },
  zona_liceelor: {
    id: 'zona_liceelor',
    nameRo: 'ZONA LICEELOR & CAMPUS',
    ambienceKey: 'campus_courtyard',
    stuccoBias: [1, 2, 4],
    isForestOrLake: false,
    reverbMix: 0.28,
  },
  cartier_vest: {
    id: 'cartier_vest',
    nameRo: 'CARTIERUL DE VEST',
    ambienceKey: 'village_suburb',
    stuccoBias: [0, 3, 5],
    isForestOrLake: false,
    reverbMix: 0.16,
  },
  cartier_est: {
    id: 'cartier_est',
    nameRo: 'CARTIERUL DE EST · LIVADA',
    ambienceKey: 'village_orchard',
    stuccoBias: [2, 3, 4],
    isForestOrLake: false,
    reverbMix: 0.15,
  },
  zona_halta: {
    id: 'zona_halta',
    nameRo: 'ZONA HALTEI CFR BRANESTI-SAT',
    ambienceKey: 'railway_halt',
    stuccoBias: [1, 4, 5],
    isForestOrLake: true,
    reverbMix: 0.22,
  },
  malul_lacului: {
    id: 'malul_lacului',
    nameRo: 'MALUL LACULUI PUSTNICU',
    ambienceKey: 'lake_shore',
    stuccoBias: [3, 4, 5],
    isForestOrLake: true,
    reverbMix: 0.32,
  },
  padurea_pustnicu: {
    id: 'padurea_pustnicu',
    nameRo: 'PADUREA PUSTNICU',
    ambienceKey: 'deep_forest',
    stuccoBias: [4, 5],
    isForestOrLake: true,
    reverbMix: 0.26,
  },
  cartier_biserica: {
    id: 'cartier_biserica',
    nameRo: 'CARTIERUL BISERICII',
    ambienceKey: 'church_cemetery',
    stuccoBias: [0, 2, 5],
    isForestOrLake: false,
    reverbMix: 0.3,
  },
  zona_industriala: {
    id: 'zona_industriala',
    nameRo: 'BAZA DE APROVIZIONARE · EST',
    ambienceKey: 'industrial_cordon',
    stuccoBias: [1, 4],
    isForestOrLake: false,
    reverbMix: 0.34,
  },
  subteran: {
    id: 'subteran',
    nameRo: 'CANALIZAREA BRANESTI',
    ambienceKey: 'sewer_tunnel',
    stuccoBias: [4],
    isForestOrLake: false,
    reverbMix: 0.62,
  },
};

export const DISTRICT_LIST: DistrictDef[] = Object.values(BRANESTI_DISTRICTS);

/**
 * Smooth radial Branesti Condensat warp centered on OSM origin (Primaria Branesti).
 * Keeps inner core crisp (~0.39x) while smoothly compressing distant outliers into <= 0.56 km^2
 * so every major landmark lies 110-285m apart and compass bearings remain within <= 12 deg.
 */
export function warpBranestiPoint(rawX: number, rawZ: number): [number, number] {
  const r = Math.hypot(rawX, rawZ);
  if (r < 1e-4) return [0, 0];
  const innerLimit = 720;
  const innerScale = 0.39;
  let rOut: number;
  if (r <= innerLimit) {
    rOut = r * innerScale;
  } else {
    const excess = r - innerLimit;
    rOut = innerLimit * innerScale + 240 * Math.tanh(excess / 860);
  }
  const factor = rOut / r;
  return [rawX * factor, rawZ * factor];
}

/**
 * Classifies any warped world coordinate into one of the 11 Branesti districts.
 */
export function classifyDistrict(
  x: number,
  z: number,
  layer: 'exterior' | 'interior' | 'sewer',
  anchors?: {
    parc?: { x: number; z: number };
    licee?: { x: number; z: number };
    halta?: { x: number; z: number };
    pod?: { x: number; z: number };
    canton?: { x: number; z: number };
    biserica?: { x: number; z: number };
    cordonEst?: { x: number; z: number };
  }
): DistrictId {
  if (layer === 'sewer') return 'subteran';
  if (anchors?.canton && Math.hypot(x - anchors.canton.x, z - anchors.canton.z) < 92) return 'padurea_pustnicu';
  if (anchors?.pod && Math.hypot(x - anchors.pod.x, z - anchors.pod.z) < 88) return 'malul_lacului';
  if (anchors?.parc && Math.hypot(x - anchors.parc.x, z - anchors.parc.z) < 58) return 'parcul_branesti';
  if (anchors?.licee && Math.hypot(x - anchors.licee.x, z - anchors.licee.z) < 76) return 'zona_liceelor';
  if (anchors?.halta && Math.hypot(x - anchors.halta.x, z - anchors.halta.z) < 84) return 'zona_halta';
  if (anchors?.biserica && Math.hypot(x - anchors.biserica.x, z - anchors.biserica.z) < 88) return 'cartier_biserica';
  if (anchors?.cordonEst && Math.hypot(x - anchors.cordonEst.x, z - anchors.cordonEst.z) < 92) return 'zona_industriala';

  if (x < -275 && z > 60) return 'padurea_pustnicu';
  if (x < -210 && z > 95) return 'malul_lacului';
  if (z < -230) return 'padurea_pustnicu';
  if (Math.abs(z + x * 0.14) < 56 && x > -235 && x < 200) return 'centru_dn3';
  if (x > 165 && z < 45) return 'zona_industriala';
  if (x < -120) return 'cartier_vest';
  if (z > 140) return 'cartier_biserica';
  return 'cartier_est';
}
