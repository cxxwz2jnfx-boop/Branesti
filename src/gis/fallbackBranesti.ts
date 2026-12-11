import { SeededRandom } from '../core/Random';
import type { BakedBranestiData } from './BranestiGIS';

/**
 * Procedural fallback generator used only if branesti.baked.json is missing or corrupt.
 * never invents fake street names (only uses DN3 ref or leaves name undefined so unnamed street applies).
 */
export function generateFallbackBranesti(): BakedBranestiData {
  const rng = new SeededRandom(444573);

  const roads: BakedBranestiData['roads'] = [];
  // DN3 spine running roughly WSW -> ENE
  roads.push({
    id: 1001,
    cls: 'primary',
    ref: 'DN3',
    pts: [
      [-1150, 90],
      [-700, 45],
      [-280, 15],
      [0, 0],
      [350, -25],
      [750, -55],
      [1150, -85],
    ],
    lanes: 2,
    maxspeed: 50,
  });

  // Secondary road north toward station & Pasarea
  roads.push({
    id: 1002,
    cls: 'secondary',
    pts: [
      [-80, 10],
      [-95, -180],
      [-120, -420],
      [-140, -720],
      [-160, -1050],
    ],
  });

  // Road east/southeast toward Lake & Padurea Pustnicu
  roads.push({
    id: 1003,
    cls: 'secondary',
    pts: [
      [140, -8],
      [210, 120],
      [310, 260],
      [440, 380],
      [580, 470],
    ],
  });

  // Residential side streets (unnamed - never invent fake street names)
  let rid = 2000;
  for (let gx = -650; gx <= 650; gx += 110) {
    if (Math.abs(gx) < 40) continue;
    roads.push({
      id: rid++,
      cls: 'residential',
      pts: [
        [gx, -360],
        [gx + rng.range(-12, 12), -140],
        [gx, 5],
        [gx + rng.range(-10, 10), 220],
      ],
    });
  }
  for (let gz = -320; gz <= 220; gz += 120) {
    if (Math.abs(gz) < 40) continue;
    roads.push({
      id: rid++,
      cls: 'residential',
      pts: [
        [-680, gz],
        [-220, gz + 8],
        [260, gz - 8],
        [620, gz],
      ],
    });
  }

  // CFR railway line running WNW to ESE north of DN3
  const railways: BakedBranestiData['railways'] = [
    {
      id: 3001,
      cls: 'rail',
      pts: [
        [-1200, -490],
        [-600, -460],
        [-130, -430],
        [450, -395],
        [1200, -360],
      ],
    },
  ];

  // Lake Pustnicu polygon
  const water: BakedBranestiData['water'] = [
    {
      id: 4001,
      name: 'Lacul Pustnicu',
      outer: [
        [240, 290],
        [420, 230],
        [640, 290],
        [760, 440],
        [690, 620],
        [480, 690],
        [280, 610],
        [210, 450],
        [240, 290],
      ],
    },
  ];

  // Padurea Pustnicu forest blocks
  const forests: BakedBranestiData['forests'] = [
    {
      id: 5001,
      name: 'Padurea Pustnicu',
      outer: [
        [520, 140],
        [1260, 100],
        [1260, 1220],
        [180, 1220],
        [180, 680],
        [520, 680],
        [780, 440],
        [520, 140],
      ],
    },
    {
      id: 5002,
      name: 'Padurea Pustnicu',
      outer: [
        [-1260, -1260],
        [1260, -1260],
        [1260, -680],
        [-1260, -740],
        [-1260, -1260],
      ],
    },
  ];

  // 260 residential building footprints in neat plots
  const buildings: BakedBranestiData['buildings'] = [];
  let bid = 6000;
  for (let gx = -620; gx <= 560; gx += 46) {
    for (let gz = -340; gz <= 210; gz += 44) {
      if (Math.abs(gz) < 28) continue; // Keep DN3 clear
      if (Math.abs(gx) < 75 && Math.abs(gz) < 75) continue; // Keep center clear for landmarks
      if (gx > 170 && gz > 210) continue; // Keep lake clear
      if (rng.chance(0.24)) continue;
      const cx = gx + rng.range(-7, 7);
      const cz = gz + rng.range(-6, 6);
      const w = rng.range(7.5, 13.5);
      const d = rng.range(6.5, 11.0);
      buildings.push({
        id: bid++,
        outer: [
          [cx - w / 2, cz - d / 2],
          [cx + w / 2, cz - d / 2],
          [cx + w / 2, cz + d / 2],
          [cx - w / 2, cz + d / 2],
          [cx - w / 2, cz - d / 2],
        ],
        levels: rng.chance(0.25) ? 2 : 1,
        kind: 'house',
      });
    }
  }

  return {
    meta: {
      source: 'Procedural Fallback Generator (fallbackBranesti.ts)',
      bakedAt: new Date().toISOString(),
      origin: { lat: 44.4573, lon: 26.3394, anchoredOn: 'Fallback center' },
      bbox: { south: 44.445, west: 26.322, north: 44.469, east: 26.356 },
      halfExtentMeters: 1300,
      counts: {
        roads: roads.length,
        namedStreets: 0,
        railways: railways.length,
        buildings: buildings.length,
        water: water.length,
        waterways: 0,
        forests: forests.length,
        landuses: 0,
        pois: 0,
        streetNodes: 0,
        barriers: 0,
        powerLines: 0,
      },
      sampleStreets: [],
    },
    roads,
    railways,
    buildings,
    water,
    waterways: [],
    forests,
    landuses: [],
    pois: [
      { id: 7001, x: 0, z: -26, category: 'amenity', kind: 'townhall', name: 'Primaria Branesti' },
      { id: 7002, x: -128, z: -430, category: 'railway', kind: 'halt', name: 'Halta Branesti-Sat' },
      { id: 7003, x: -120, z: -430, category: 'railway', kind: 'level_crossing' },
      { id: 7004, x: 110, z: -120, category: 'amenity', kind: 'school', name: 'Colegiul Silvic "Theodor Pietraru"' },
      { id: 7005, x: -80, z: 75, category: 'leisure', kind: 'park', name: 'Parcul Branesti' },
      { id: 7006, x: 45, z: 22, category: 'shop', kind: 'convenience', name: 'Magazin Mixt' },
      { id: 7007, x: -42, z: -30, category: 'amenity', kind: 'police', name: 'Postul de Politie Branesti' },
    ],
    streetNodes: [],
    barriers: [],
    powerLines: [],
  };
}
