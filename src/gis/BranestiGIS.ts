import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import bakedOsmRaw from './data/branesti.baked.json';
import bakedElevationRaw from './data/elevation.baked.json';
import { ElevationModel, type BakedElevationData } from './ElevationModel';
import { generateFallbackBranesti } from './fallbackBranesti';

export interface OsmRoad {
  id: number;
  cls: string;
  pts: [number, number][];
  name?: string;
  ref?: string;
  oneway?: boolean;
  lanes?: number;
  maxspeed?: number;
  surface?: string;
  bridge?: boolean;
  tunnel?: boolean;
}

export interface OsmRailway {
  id: number;
  cls: string;
  pts: [number, number][];
  name?: string;
  bridge?: boolean;
}

export interface OsmBuilding {
  id: number;
  outer: [number, number][];
  holes?: [number, number][][];
  levels?: number;
  height?: number;
  roofShape?: string;
  name?: string;
  kind?: string;
}

export interface OsmPolygon {
  id: number;
  outer: [number, number][];
  holes?: [number, number][][];
  name?: string;
  kind?: string;
}

export interface OsmPoi {
  id: number;
  x: number;
  z: number;
  category: string;
  kind: string;
  name?: string;
}

export interface OsmStreetNode {
  id: number;
  x: number;
  z: number;
  kind: string;
  name?: string;
}

export interface BakedBranestiData {
  meta: {
    source: string;
    bakedAt: string;
    origin: { lat: number; lon: number; anchoredOn: string };
    bbox: { south: number; west: number; north: number; east: number };
    halfExtentMeters: number;
    counts: Record<string, number>;
    sampleStreets: string[];
  };
  roads: OsmRoad[];
  railways: OsmRailway[];
  buildings: OsmBuilding[];
  water: OsmPolygon[];
  waterways: { id: number; cls: string; pts: [number, number][]; name?: string }[];
  forests: OsmPolygon[];
  landuses: OsmPolygon[];
  pois: OsmPoi[];
  streetNodes: OsmStreetNode[];
  barriers: { id: number; kind: string; pts: [number, number][] }[];
  powerLines: { id: number; kind: string; pts: [number, number][] }[];
}

export type LandmarkId =
  | 'parc'
  | 'licee'
  | 'primarie'
  | 'magazin'
  | 'halta'
  | 'pod'
  | 'canton'
  | 'politie'
  | 'biserica'
  | 'cordon_vest'
  | 'cordon_est'
  | 'gura_evacuare';

export interface ResolvedLandmark {
  id: LandmarkId;
  nameRo: string;
  x: number;
  z: number;
  rotY: number;
  clearanceRadius: number;
  source: 'osm' | 'nearest-plausible';
  auditNote: string;
}

export interface StreetIntersection {
  x: number;
  z: number;
  streetA: string;
  streetB: string;
  angle: number;
}

export interface CleanedBuilding extends OsmBuilding {
  cx: number;
  cz: number;
  radius: number;
  computedHeight: number;
  obbW: number;
  obbD: number;
  obbAngle: number;
}

const OCC_ROAD = 1;
const OCC_RAIL = 2;
const OCC_WATER = 4;
const OCC_LANDMARK = 8;
const OCC_BUILDING = 16;

function stripDiacritics(input?: string): string | undefined {
  if (!input) return input;
  return input
    .replace(/[\u0103\u00e2]/g, 'a')
    .replace(/[\u0102\u00c2]/g, 'A')
    .replace(/\u00ee/g, 'i')
    .replace(/\u00ce/g, 'I')
    .replace(/[\u0219\u015f]/g, 's')
    .replace(/[\u0218\u015e]/g, 'S')
    .replace(/[\u021b\u0163]/g, 't')
    .replace(/[\u021a\u0162]/g, 'T');
}

export class BranestiGIS {
  public readonly raw: BakedBranestiData;
  public readonly usingFallback: boolean;
  public readonly elevation: ElevationModel;
  public readonly roads: OsmRoad[];
  public readonly railways: OsmRailway[];
  public readonly buildings: CleanedBuilding[];
  public readonly water: OsmPolygon[];
  public readonly forests: OsmPolygon[];
  public readonly landuses: OsmPolygon[];
  public readonly pois: OsmPoi[];
  public readonly streetNodes: OsmStreetNode[];
  public readonly landmarks: Map<LandmarkId, ResolvedLandmark> = new Map();
  public readonly intersections: StreetIntersection[] = [];

  private readonly occCell = 2.0;
  private readonly occHalf: number;
  private readonly occDim: number;
  private readonly occGrid: Uint8Array;

  constructor() {
    const candidate = bakedOsmRaw as unknown as BakedBranestiData;
    if (candidate && Array.isArray(candidate.roads) && candidate.roads.length > 5 && Array.isArray(candidate.buildings)) {
      this.raw = candidate;
      this.usingFallback = false;
    } else {
      this.raw = generateFallbackBranesti();
      this.usingFallback = true;
    }

    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const scale = CONSTANTS.WORLD.MAP_SCALE;
    const scalePts = (pts: [number, number][]): [number, number][] =>
      pts.map(([x, z]) => [x * scale, z * scale]);

    this.occHalf = half;
    this.occDim = Math.ceil((half * 2) / this.occCell);
    this.occGrid = new Uint8Array(this.occDim * this.occDim);

    // 1. Scale, clean & clip water, forests, POIs
    this.water = this.raw.water
      .map((w) => ({ ...w, name: stripDiacritics(w.name), outer: cleanRing(scalePts(w.outer)) }))
      .filter((w) => w.outer.length >= 3 && ringTouchesWindow(w.outer, half + 160));

    this.forests = this.raw.forests
      .map((f) => ({ ...f, name: stripDiacritics(f.name), outer: cleanRing(scalePts(f.outer)) }))
      .filter((f) => f.outer.length >= 3 && ringTouchesWindow(f.outer, half + 160));

    this.landuses = this.raw.landuses
      .map((l) => ({ ...l, name: stripDiacritics(l.name), outer: cleanRing(scalePts(l.outer)) }))
      .filter((l) => l.outer.length >= 3);

    this.pois = this.raw.pois
      .map((p) => ({ ...p, name: stripDiacritics(p.name), x: p.x * scale, z: p.z * scale }))
      .filter((p) => Math.abs(p.x) <= half && Math.abs(p.z) <= half);
    this.streetNodes = this.raw.streetNodes
      .map((n) => ({ ...n, name: stripDiacritics(n.name), x: n.x * scale, z: n.z * scale }))
      .filter((n) => Math.abs(n.x) <= half && Math.abs(n.z) <= half);

    // 2. Build ElevationModel from real Open-Meteo DEM + real scaled water polygons
    const elevData = bakedElevationRaw as unknown as BakedElevationData;
    this.elevation = new ElevationModel(
      elevData,
      this.water.map((w) => w.outer)
    );

    // 3. Scale & clip roads & railways to playable window
    this.roads = this.raw.roads
      .map((r) => ({ ...r, name: stripDiacritics(r.name), pts: clipPolyline(scalePts(r.pts), half) }))
      .filter((r) => r.pts.length >= 2);

    this.railways = this.raw.railways
      .map((r) => ({ ...r, name: stripDiacritics(r.name), pts: clipPolyline(scalePts(r.pts), half) }))
      .filter((r) => r.pts.length >= 2);

    // 4. Resolve all iconic Branesti landmarks from real OSM POIs/geometry
    this.resolveLandmarks();

    // 5. Rasterize exact road corridors, railway, landmarks & water into fast 2 m OccupancyGrid
    // Guarantees no weeds/bushes/trees/buildings ever appear on ANY road, track, or crosswalk
    for (const r of this.roads) {
      const halfW = this.getRoadWidth(r.cls) * 0.5 + 2.6;
      this.rasterizePolyline(r.pts, halfW, OCC_ROAD);
    }
    for (const rail of this.railways) {
      this.rasterizePolyline(rail.pts, 5.2, OCC_RAIL);
    }
    for (const lm of this.landmarks.values()) {
      this.rasterizeCircle(lm.x, lm.z, lm.clearanceRadius, OCC_LANDMARK);
    }

    // 6. Clean, de-overlap & OBB-align core village buildings (~280 crisp houses in +/-355 m core -> locked 60 FPS)
    const cleanedBuildings: CleanedBuilding[] = [];
    const bldgFootprintScale = 0.44; // Matches compact 0.44x street spacing cleanly

    // Spatial hash (28 m cells) for instant pairwise building clearance check
    const placedGrid = new Map<string, { cx: number; cz: number; r: number }[]>();
    const hasOverlap = (cx: number, cz: number, r: number): boolean => {
      const gx = Math.floor(cx / 28);
      const gz = Math.floor(cz / 28);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bucket = placedGrid.get(`${gx + dx}:${gz + dz}`);
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const other = bucket[k];
            if (Math.hypot(cx - other.cx, cz - other.cz) < r + other.r + 2.4) return true;
          }
        }
      }
      return false;
    };
    const registerPlaced = (cx: number, cz: number, r: number) => {
      const key = `${Math.floor(cx / 28)}:${Math.floor(cz / 28)}`;
      let b = placedGrid.get(key);
      if (!b) {
        b = [];
        placedGrid.set(key, b);
      }
      b.push({ cx, cz, r });
    };

    // Sort larger buildings first so main homes take priority over tiny sheds
    const rawCandidates = this.raw.buildings
      .map((b) => {
        const rawRing = cleanRing(b.outer);
        const area = rawRing.length >= 3 ? Math.abs(signedPolygonArea(rawRing)) : 0;
        return { b, rawRing, area };
      })
      .filter((c) => c.rawRing.length >= 3 && c.area >= 48 && c.area <= 1800)
      .sort((a, b) => b.area - a.area);

    for (const cand of rawCandidates) {
      if (cleanedBuildings.length >= 285) break;
      const { b, rawRing } = cand;

      let rcx = 0;
      let rcz = 0;
      for (const [px, pz] of rawRing) {
        rcx += px;
        rcz += pz;
      }
      rcx /= rawRing.length;
      rcz /= rawRing.length;

      const cx = rcx * scale;
      const cz = rcz * scale;
      if (Math.abs(cx) > 365 || Math.abs(cz) > 365) continue;

      // Reject buildings touching roads, rails, landmarks, or water
      if (this.getOccAt(cx, cz) !== 0) continue;
      if (this.elevation.isPointInWater(cx, cz)) continue;

      const scaledRing: [number, number][] = rawRing.map(([px, pz]) => [
        cx + (px - rcx) * bldgFootprintScale,
        cz + (pz - rcz) * bldgFootprintScale,
      ]);

      const obb = computeObb(scaledRing, cx, cz);
      const obbW = Math.max(5.2, Math.min(18.0, obb.w));
      const obbD = Math.max(4.6, Math.min(14.5, obb.d));
      const boundR = Math.hypot(obbW * 0.5, obbD * 0.5);

      // Verify all 4 corners stay completely off roads, rails, landmarks & water
      const cos = Math.cos(obb.angle);
      const sin = Math.sin(obb.angle);
      const hw = obbW * 0.5;
      const hd = obbD * 0.5;
      const corners: [number, number][] = [
        [cx + (-hw) * cos - (-hd) * sin, cz + (-hw) * sin + (-hd) * cos],
        [cx + hw * cos - (-hd) * sin, cz + hw * sin + (-hd) * cos],
        [cx + hw * cos - hd * sin, cz + hw * sin + hd * cos],
        [cx + (-hw) * cos - hd * sin, cz + (-hw) * sin + hd * cos],
      ];

      let hitsBlocked = false;
      for (const [px, pz] of corners) {
        if (this.getOccAt(px, pz) !== 0 || this.elevation.isPointInWater(px, pz)) {
          hitsBlocked = true;
          break;
        }
      }
      if (hitsBlocked) continue;

      // Reject ANY overlap with previously placed buildings
      if (hasOverlap(cx, cz, boundR)) continue;

      registerPlaced(cx, cz, boundR);
      this.rasterizeCircle(cx, cz, boundR + 1.4, OCC_BUILDING);

      const seedHash = Math.abs(Math.sin(b.id * 12.9898) * 43758.5453) % 1;
      const computedHeight = b.height
        ? Math.max(3.6, Math.min(9.5, b.height * 0.85))
        : b.levels
        ? Math.max(3.6, Math.min(9.5, b.levels * 2.95))
        : seedHash > 0.72
        ? 6.4 + (seedHash - 0.72) * 3.5
        : 3.9 + seedHash * 1.4;

      cleanedBuildings.push({
        ...b,
        name: stripDiacritics(b.name),
        outer: ensureCCW(corners),
        cx,
        cz,
        radius: boundR,
        computedHeight,
        obbW,
        obbD,
        obbAngle: obb.angle,
      });
    }
    this.buildings = cleanedBuildings;

    // 7. Find named street intersections for blue-and-white Romanian street name plates
    this.computeStreetIntersections();
  }

  public getOccAt(x: number, z: number): number {
    const ix = Math.floor((x + this.occHalf) / this.occCell);
    const iz = Math.floor((z + this.occHalf) / this.occCell);
    if (ix < 0 || ix >= this.occDim || iz < 0 || iz >= this.occDim) return OCC_WATER;
    return this.occGrid[iz * this.occDim + ix];
  }

  public isRoadOrRail(x: number, z: number, extraMargin = 0): boolean {
    if (extraMargin <= 0.5) {
      return (this.getOccAt(x, z) & (OCC_ROAD | OCC_RAIL)) !== 0;
    }
    const r = extraMargin;
    return (
      (this.getOccAt(x, z) & (OCC_ROAD | OCC_RAIL)) !== 0 ||
      (this.getOccAt(x + r, z) & (OCC_ROAD | OCC_RAIL)) !== 0 ||
      (this.getOccAt(x - r, z) & (OCC_ROAD | OCC_RAIL)) !== 0 ||
      (this.getOccAt(x, z + r) & (OCC_ROAD | OCC_RAIL)) !== 0 ||
      (this.getOccAt(x, z - r) & (OCC_ROAD | OCC_RAIL)) !== 0
    );
  }

  /**
   * Mathematically pushes any road sign, utility pole, breaker box, crate, or barricade
   * cleanly OFF every asphalt road & railway onto the nearest dry sidewalk/verge
   */
  public pushOffRoad(
    x: number,
    z: number,
    extraMargin = 1.6,
    maxRadius = 22,
    avoidBuildings = true
  ): [number, number] | null {
    const mask = OCC_ROAD | OCC_RAIL | OCC_WATER | (avoidBuildings ? OCC_BUILDING : 0);
    const isClean = (cx: number, cz: number): boolean => {
      if (this.elevation.isPointInWater(cx, cz)) return false;
      if (this.elevation.getHeight(cx, cz) < -0.9) return false;
      if ((this.getOccAt(cx, cz) & mask) !== 0) return false;
      if (extraMargin > 0.5) {
        const r = extraMargin;
        if ((this.getOccAt(cx + r, cz) & mask) !== 0) return false;
        if ((this.getOccAt(cx - r, cz) & mask) !== 0) return false;
        if ((this.getOccAt(cx, cz + r) & mask) !== 0) return false;
        if ((this.getOccAt(cx, cz - r) & mask) !== 0) return false;
      }
      return true;
    };

    if (isClean(x, z)) return [x, z];
    for (let rad = 1.5; rad <= maxRadius; rad += 1.5) {
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const cx = x + Math.cos(ang) * rad;
        const cz = z + Math.sin(ang) * rad;
        if (isClean(cx, cz)) return [cx, cz];
      }
    }
    return null;
  }

  public isClearForFoliage(x: number, z: number, extraMargin = 1.5): boolean {
    if (this.elevation.isPointInWater(x, z)) return false;
    const mask = OCC_ROAD | OCC_RAIL | OCC_WATER | OCC_LANDMARK | OCC_BUILDING;
    if ((this.getOccAt(x, z) & mask) !== 0) return false;
    if (extraMargin > 0.5) {
      if ((this.getOccAt(x + extraMargin, z) & mask) !== 0) return false;
      if ((this.getOccAt(x - extraMargin, z) & mask) !== 0) return false;
      if ((this.getOccAt(x, z + extraMargin) & mask) !== 0) return false;
      if ((this.getOccAt(x, z - extraMargin) & mask) !== 0) return false;
    }
    return true;
  }

  private rasterizeCircle(cx: number, cz: number, radius: number, bit: number): void {
    const ix0 = Math.max(0, Math.floor((cx - radius + this.occHalf) / this.occCell));
    const ix1 = Math.min(this.occDim - 1, Math.floor((cx + radius + this.occHalf) / this.occCell));
    const iz0 = Math.max(0, Math.floor((cz - radius + this.occHalf) / this.occCell));
    const iz1 = Math.min(this.occDim - 1, Math.floor((cz + radius + this.occHalf) / this.occCell));
    const r2 = radius * radius;
    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = -this.occHalf + (iz + 0.5) * this.occCell;
      const dz = wz - cz;
      const row = iz * this.occDim;
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = -this.occHalf + (ix + 0.5) * this.occCell;
        const dx = wx - cx;
        if (dx * dx + dz * dz <= r2) {
          this.occGrid[row + ix] |= bit;
        }
      }
    }
  }

  private rasterizePolyline(pts: [number, number][], halfW: number, bit: number): void {
    const step = Math.max(1.4, halfW * 0.45);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(len / step));
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        this.rasterizeCircle(ax + (bx - ax) * t, az + (bz - az) * t, halfW, bit);
      }
    }
  }

  public getLandmark(id: LandmarkId): ResolvedLandmark {
    return this.landmarks.get(id)!;
  }

  public getRoadWidth(cls: string): number {
    switch (cls) {
      case 'primary':
      case 'primary_link':
      case 'trunk':
        return 10.6;
      case 'secondary':
      case 'secondary_link':
        return 7.8;
      case 'tertiary':
      case 'tertiary_link':
      case 'unclassified':
        return 6.4;
      case 'residential':
      case 'living_street':
        return 5.4;
      case 'service':
        return 3.8;
      case 'track':
        return 2.8;
      default:
        return 1.8;
    }
  }

  public getNearestStreetName(x: number, z: number, maxDist = 32): string | null {
    let bestName: string | null = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < this.roads.length; i++) {
      const r = this.roads[i];
      if (!r.name && !r.ref) continue;
      for (let j = 0; j < r.pts.length - 1; j++) {
        const d2 = distToSegmentSq(x, z, r.pts[j][0], r.pts[j][1], r.pts[j + 1][0], r.pts[j + 1][1]);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestName = r.name ? (r.ref ? `${r.name} (${r.ref})` : r.name) : r.ref || null;
        }
      }
    }
    return bestName;
  }

  public projectToLatLon(x: number, z: number): { lat: number; lon: number } {
    const { lat: lat0, lon: lon0 } = this.raw.meta.origin;
    const cosLat = Math.cos((lat0 * Math.PI) / 180);
    const inv = 1 / CONSTANTS.WORLD.MAP_SCALE;
    return {
      lat: lat0 - (z * inv) / 110574,
      lon: lon0 + (x * inv) / (cosLat * 111320),
    };
  }

  private resolveLandmarks(): void {
    const findPoi = (pred: (p: OsmPoi) => boolean) => this.pois.find(pred);
    const s = CONSTANTS.WORLD.MAP_SCALE;

    // 1. Primaria Branesti (real OSM townhall - origin 0, 0)
    const primariePoi = findPoi(
      (p) => p.kind === 'townhall' || (p.name?.toLowerCase().includes('primaria') ?? false)
    );
    this.landmarks.set('primarie', {
      id: 'primarie',
      nameRo: RO.ZONES.PRIMARIE,
      x: primariePoi ? primariePoi.x : 0,
      z: primariePoi ? primariePoi.z : 0,
      rotY: 0.14,
      clearanceRadius: 27,
      source: primariePoi ? 'osm' : 'nearest-plausible',
      auditNote: primariePoi
        ? `Anchored on OSM townhall "${primariePoi.name || 'Primaria Branesti'}" at (${primariePoi.x.toFixed(1)}, ${primariePoi.z.toFixed(1)}).`
        : 'Placed at settlement center (0, 0) along DN3.',
    });

    // 2. Postul de Police Branesti
    const policePoi = findPoi((p) => p.kind === 'police');
    this.landmarks.set('politie', {
      id: 'politie',
      nameRo: RO.ZONES.POLITIE,
      x: policePoi ? policePoi.x : 162 * s,
      z: policePoi ? policePoi.z : -24 * s,
      rotY: 0.14,
      clearanceRadius: 21,
      source: policePoi ? 'osm' : 'nearest-plausible',
      auditNote: policePoi
        ? `Anchored on OSM amenity=police "${policePoi.name || 'Politia Locala Branesti'}" at (${policePoi.x.toFixed(1)}, ${policePoi.z.toFixed(1)}).`
        : 'Placed beside Primaria along DN3.',
    });

    // 3. Zona Liceelor (Colegiul Silvic "Theodor Pietraru")
    const silvicPoi = findPoi(
      (p) =>
        (p.name?.toLowerCase().includes('silvic') ?? false) ||
        (p.name?.toLowerCase().includes('liceu') ?? false)
    );
    const schoolPoi = silvicPoi || findPoi((p) => p.kind === 'school');
    this.landmarks.set('licee', {
      id: 'licee',
      nameRo: RO.ZONES.LICEU,
      x: silvicPoi ? silvicPoi.x + 10 : schoolPoi ? schoolPoi.x : -595 * s,
      z: silvicPoi ? silvicPoi.z + 20 : schoolPoi ? schoolPoi.z : 185 * s,
      rotY: -0.18,
      clearanceRadius: 28,
      source: silvicPoi ? 'osm' : 'nearest-plausible',
      auditNote: silvicPoi
        ? `Anchored at real OSM "${silvicPoi.name}" campus (${silvicPoi.x.toFixed(1)}, ${silvicPoi.z.toFixed(1)}).`
        : 'Placed at OSM school cluster near central Branesti.',
    });

    // 4. Parcul Branesti (starting hub + IF 07 BRN)
    const centralPlay = findPoi(
      (p) => (p.kind === 'playground' || p.kind === 'park') && p.x < -120 && p.x > -340 && Math.abs(p.z) < 100
    );
    const anyPark = centralPlay || findPoi((p) => p.kind === 'park');
    this.landmarks.set('parc', {
      id: 'parc',
      nameRo: RO.ZONES.PARC,
      x: centralPlay ? centralPlay.x : anyPark ? anyPark.x : -548 * s,
      z: centralPlay ? centralPlay.z : anyPark ? anyPark.z : 72 * s,
      rotY: 0.14,
      clearanceRadius: 28,
      source: centralPlay ? 'osm' : 'nearest-plausible',
      auditNote: centralPlay
        ? `Anchored on central OSM park/playground beside DN3 at (${centralPlay.x.toFixed(1)}, ${centralPlay.z.toFixed(1)}).`
        : 'Placed in central green area beside DN3.',
    });

    // 5. General Store "Non-Stop" & Statia Branesti Centru
    const shopPoi =
      findPoi((p) => (p.name?.toLowerCase().includes('magazin mixt') ?? false) && p.x < -110) ||
      findPoi((p) => p.name?.toLowerCase().includes('magazin mixt') ?? false) ||
      findPoi((p) => p.kind === 'convenience');
    this.landmarks.set('magazin', {
      id: 'magazin',
      nameRo: RO.ZONES.MAGAZIN,
      x: shopPoi ? shopPoi.x : -514 * s,
      z: shopPoi ? shopPoi.z : 141 * s,
      rotY: -0.14,
      clearanceRadius: 19,
      source: shopPoi ? 'osm' : 'nearest-plausible',
      auditNote: shopPoi
        ? `Anchored on real OSM "${shopPoi.name || 'Magazin mixt'}" at (${shopPoi.x.toFixed(1)}, ${shopPoi.z.toFixed(1)}) along DN3.`
        : 'Placed roadside along DN3.',
    });

    // 6. station Branesti-Sat & Trecere CFR
    const haltaPoi = findPoi(
      (p) => p.kind === 'halt' || p.kind === 'station' || (p.name?.toLowerCase().includes('branesti sat') ?? false)
    );
    const crossingPoi = findPoi(
      (p) =>
        p.kind === 'level_crossing' &&
        (haltaPoi ? Math.hypot(p.x - haltaPoi.x, p.z - haltaPoi.z) < 60 : true)
    );
    this.landmarks.set('halta', {
      id: 'halta',
      nameRo: RO.ZONES.HALTA,
      x: haltaPoi ? haltaPoi.x : 2.6 * s,
      z: haltaPoi ? haltaPoi.z : 435.2 * s,
      rotY: 0.06,
      clearanceRadius: 24,
      source: haltaPoi ? 'osm' : 'nearest-plausible',
      auditNote: haltaPoi
        ? `Anchored on exact OSM railway=halt "${haltaPoi.name || 'Branesti Sat'}" at (${haltaPoi.x.toFixed(1)}, ${haltaPoi.z.toFixed(1)})${crossingPoi ? ` beside CFR crossing (${crossingPoi.x.toFixed(1)}, ${crossingPoi.z.toFixed(1)})` : ''}.`
        : 'Placed on CFR line crossing.',
    });

    // 7. Pedestrian bridge over Lake Pustnicu
    const lakeWater = this.water.find((w) => {
      let sx = 0;
      let sz = 0;
      for (const [px, pz] of w.outer) {
        sx += px;
        sz += pz;
      }
      const cx = sx / w.outer.length;
      const cz = sz / w.outer.length;
      return cx > -440 && cx < -220 && cz > 120 && cz < 420;
    });
    let podX = Math.round(-818 * s);
    let podZ = Math.round(560 * s);
    if (lakeWater) {
      let sx = 0;
      let sz = 0;
      for (const [px, pz] of lakeWater.outer) {
        sx += px;
        sz += pz;
      }
      podX = Math.round(sx / lakeWater.outer.length);
      podZ = Math.round(sz / lakeWater.outer.length);
    }
    this.landmarks.set('pod', {
      id: 'pod',
      nameRo: RO.ZONES.POD,
      x: podX,
      z: podZ,
      rotY: Math.PI / 2,
      clearanceRadius: 20,
      source: 'nearest-plausible',
      auditNote: `Footbridge spanning Lacul Pustnicu channel at (${podX}, ${podZ}) toward Padurea Pustnicu.`,
    });

    // 8. Forest Ranger Cabin abandonat
    const cantonX = Math.max(-425, podX - 74);
    const cantonZ = podZ - 12;
    this.landmarks.set('canton', {
      id: 'canton',
      nameRo: RO.ZONES.CANTON,
      x: cantonX,
      z: cantonZ,
      rotY: 1.4,
      clearanceRadius: 20,
      source: 'nearest-plausible',
      auditNote: `Abandoned forestry outpost inside Padurea Pustnicu at (${cantonX}, ${cantonZ}).`,
    });

    // 9. Church & cemetery
    const churchPoi = findPoi((p) => p.kind === 'place_of_worship' && p.x > -100);
    this.landmarks.set('biserica', {
      id: 'biserica',
      nameRo: RO.ZONES.BISERICA,
      x: churchPoi ? churchPoi.x : 207.5 * s,
      z: churchPoi ? churchPoi.z : 804.4 * s,
      rotY: 0,
      clearanceRadius: 21,
      source: churchPoi ? 'osm' : 'nearest-plausible',
      auditNote: churchPoi
        ? `Anchored on real OSM "${churchPoi.name || 'Biserica'}" at (${churchPoi.x.toFixed(1)}, ${churchPoi.z.toFixed(1)}).`
        : 'Placed in southern village core.',
    });

    // 10 & 11. Cordon DN3 Vest & Est
    const dn3Points: [number, number][] = [];
    for (const r of this.roads) {
      if (r.cls === 'primary' || r.ref === 'DN3' || r.name?.includes('Bratianu')) {
        for (const p of r.pts) dn3Points.push(p);
      }
    }
    const targetCordon = 365;
    const westPt = dn3Points
      .filter(([x]) => x < -310 && x > -425)
      .sort((a, b) => Math.abs(a[0] + targetCordon) - Math.abs(b[0] + targetCordon))[0] || [-365, 86];
    const eastPt = dn3Points
      .filter(([x]) => x > 310 && x < 425)
      .sort((a, b) => Math.abs(a[0] - targetCordon) - Math.abs(b[0] - targetCordon))[0] || [365, -52];

    this.landmarks.set('cordon_vest', {
      id: 'cordon_vest',
      nameRo: RO.ZONES.CORDON_VEST,
      x: westPt[0],
      z: westPt[1],
      rotY: -0.15,
      clearanceRadius: 19,
      source: 'osm',
      auditNote: `Western quarantine cordon checkpoint placed directly on DN3 at (${westPt[0].toFixed(1)}, ${westPt[1].toFixed(1)}).`,
    });

    this.landmarks.set('cordon_est', {
      id: 'cordon_est',
      nameRo: RO.ZONES.CORDON_EST,
      x: eastPt[0],
      z: eastPt[1],
      rotY: -0.15,
      clearanceRadius: 19,
      source: 'osm',
      auditNote: `Eastern quarantine cordon checkpoint placed directly on DN3 at (${eastPt[0].toFixed(1)}, ${eastPt[1].toFixed(1)}).`,
    });

    // 12. sewer outfall
    this.landmarks.set('gura_evacuare', {
      id: 'gura_evacuare',
      nameRo: RO.SIGNS.GURA_EVACUARE,
      x: podX - 12,
      z: Math.min(410, podZ + 125),
      rotY: 0,
      clearanceRadius: 14,
      source: 'nearest-plausible',
      auditNote: `Sewer outfall escape grate positioned on the southern lake shore (${podX - 12}, ${Math.min(410, podZ + 125)}).`,
    });
  }

  private computeStreetIntersections(): void {
    const grid = new Map<string, Set<{ name: string; angle: number; x: number; z: number }>>();
    for (const r of this.roads) {
      if (!r.name) continue;
      for (let i = 0; i < r.pts.length; i++) {
        const [x, z] = r.pts[i];
        if (Math.abs(x) > 390 || Math.abs(z) > 390) continue;
        const key = `${Math.round(x / 5)}:${Math.round(z / 5)}`;
        let set = grid.get(key);
        if (!set) {
          set = new Set();
          grid.set(key, set);
        }
        const next = r.pts[Math.min(r.pts.length - 1, i + 1)];
        const prev = r.pts[Math.max(0, i - 1)];
        const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
        set.add({ name: r.name, angle, x, z });
      }
    }

    const usedCoords: [number, number][] = [];
    for (const entries of grid.values()) {
      const uniqueNames = new Map<string, { angle: number; x: number; z: number }>();
      for (const e of entries) {
        if (!uniqueNames.has(e.name)) uniqueNames.set(e.name, e);
      }
      if (uniqueNames.size < 2) continue;
      const arr = Array.from(uniqueNames.entries());
      const [streetA, infoA] = arr[0];
      const [streetB] = arr[1];
      if (usedCoords.some(([ux, uz]) => Math.hypot(ux - infoA.x, uz - infoA.z) < 32)) continue;
      usedCoords.push([infoA.x, infoA.z]);
      this.intersections.push({
        x: infoA.x,
        z: infoA.z,
        streetA,
        streetB,
        angle: infoA.angle,
      });
      if (this.intersections.length >= 55) break;
    }
  }
}

function computeObb(ring: [number, number][], cx: number, cz: number): { w: number; d: number; angle: number } {
  // Align house cleanly to its longest OSM facade edge
  let longestLen = 0;
  let angle = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l > longestLen) {
      longestLen = l;
      angle = Math.atan2(bz - az, bx - ax);
    }
  }
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const [px, pz] of ring) {
    const dx = px - cx;
    const dz = pz - cz;
    const u = dx * cos - dz * sin;
    const v = dx * sin + dz * cos;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return {
    w: Math.max(4.5, maxU - minU),
    d: Math.max(4.2, maxV - minV),
    angle,
  };
}

function cleanRing(pts: [number, number][]): [number, number][] {
  if (!pts || pts.length < 3) return [];
  const out: [number, number][] = [];
  for (const [x, z] of pts) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.25) {
      out.push([x, z]);
    }
  }
  if (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.25) {
      out.pop();
    }
  }
  return out;
}

function signedPolygonArea(pts: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return a * 0.5;
}

function ensureCCW(pts: [number, number][]): [number, number][] {
  return signedPolygonArea(pts) < 0 ? pts.slice().reverse() : pts;
}

function ringTouchesWindow(pts: [number, number][], limit: number): boolean {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return maxX >= -limit && minX <= limit && maxZ >= -limit && minZ <= limit;
}

function clipPolyline(pts: [number, number][], limit: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [x, z] of pts) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    if (Math.abs(x) <= limit + 80 && Math.abs(z) <= limit + 80) {
      out.push([
        Math.max(-limit, Math.min(limit, x)),
        Math.max(-limit, Math.min(limit, z)),
      ]);
    }
  }
  return out;
}

export function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  let t = 0;
  if (len2 > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  }
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}
