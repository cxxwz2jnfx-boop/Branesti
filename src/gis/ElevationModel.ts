import { CONSTANTS } from '../config/Constants';

export interface BakedElevationData {
  meta: {
    source: string;
    bakedAt: string;
    origin: { lat: number; lon: number };
    halfExtentMeters: number;
    gridSize: number;
    minMeters: number;
    maxMeters: number;
  };
  heights: number[];
}

export interface WaterZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  poly: [number, number][];
}

export interface BridgeZone {
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  rotY: number;
  deckY: number;
}

/**
 * Pure, continuous, cached, NaN-free elevation model for Branesti, Ilfov.
 * Combines bilinear-sampled real Open-Meteo DEM relative heights with authored overlays
 * (commune terrace 0..+2.2 m sloping into the Lake Pustnicu valley bed -3.8 m, water at -1.6 m).
 */
export class ElevationModel {
  private gridSize = 0;
  private halfExtent: number = CONSTANTS.WORLD.HALF_EXTENT;
  private grid: Float32Array = new Float32Array(0);
  private minRaw = 0;
  private waterZones: WaterZone[] = [];
  private bridges: BridgeZone[] = [];
  private hasBakedDem = false;

  constructor(baked?: BakedElevationData | null, waterPolygons?: [number, number][][]) {
    if (baked && baked.meta && baked.meta.gridSize >= 2 && baked.heights.length === baked.meta.gridSize * baked.meta.gridSize) {
      this.gridSize = baked.meta.gridSize;
      // Fit real Copernicus DEM cleanly onto the active playable window
      this.halfExtent = CONSTANTS.WORLD.HALF_EXTENT;
      this.minRaw = Number.isFinite(baked.meta.minMeters) ? baked.meta.minMeters : 0;
      this.grid = new Float32Array(baked.heights.length);
      for (let i = 0; i < baked.heights.length; i++) {
        const v = baked.heights[i];
        this.grid[i] = Number.isFinite(v) ? v : this.minRaw;
      }
      this.hasBakedDem = true;
    }

    if (waterPolygons && waterPolygons.length > 0) {
      this.setWaterPolygons(waterPolygons);
    }
  }

  public get isUsingRealDem(): boolean {
    return this.hasBakedDem;
  }

  public setWaterPolygons(polygons: [number, number][][]): void {
    this.waterZones = [];
    for (const poly of polygons) {
      if (poly.length < 3) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [px, pz] of poly) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      this.waterZones.push({ minX, maxX, minZ, maxZ, poly });
    }
  }

  public registerBridge(bridge: BridgeZone): void {
    this.bridges.push(bridge);
  }

  public isPointInWater(x: number, z: number): boolean {
    for (let i = 0; i < this.waterZones.length; i++) {
      const wz = this.waterZones[i];
      if (x < wz.minX || x > wz.maxX || z < wz.minZ || z > wz.maxZ) continue;
      if (pointInPolygon(x, z, wz.poly)) return true;
    }
    return false;
  }

  /**
   * Returns exact ground/terrain height at (x, z). Guaranteed finite (never NaN).
   */
  public getHeight(x: number, z: number): number {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;

    const cx = Math.max(-this.halfExtent, Math.min(this.halfExtent, x));
    const cz = Math.max(-this.halfExtent, Math.min(this.halfExtent, z));

    // 1. Real DEM relative height (exaggerated ~0.45x..1.5x depending on span, clamped -4..+6 m)
    let demOffset = 0;
    if (this.hasBakedDem && this.gridSize >= 2) {
      const u = ((cx + this.halfExtent) / (2 * this.halfExtent)) * (this.gridSize - 1);
      const v = ((cz + this.halfExtent) / (2 * this.halfExtent)) * (this.gridSize - 1);
      const ix = Math.min(this.gridSize - 2, Math.max(0, Math.floor(u)));
      const iz = Math.min(this.gridSize - 2, Math.max(0, Math.floor(v)));
      const fx = u - ix;
      const fz = v - iz;

      const idx00 = iz * this.gridSize + ix;
      const h00 = this.grid[idx00];
      const h10 = this.grid[idx00 + 1];
      const h01 = this.grid[idx00 + this.gridSize];
      const h11 = this.grid[idx00 + this.gridSize + 1];

      const top = h00 + (h10 - h00) * fx;
      const bot = h01 + (h11 - h01) * fx;
      const raw = top + (bot - top) * fz;
      // Normalize relative to commune median (~minRaw + 4m) and subtly accentuate rolling Ilfov relief
      demOffset = Math.max(-2.5, Math.min(4.2, (raw - this.minRaw - 4.0) * 0.45));
    }

    // 2. Authored commune terrace (0 .. +2.2 m) and gentle forest ridges
    const terrace =
      0.85 +
      0.55 * Math.sin(cx * 0.0021 + 0.4) * Math.cos(cz * 0.0024 - 0.3) +
      0.32 * Math.sin(cx * 0.0053 - cz * 0.0041);

    // Subtle forest elevation rise on far west/north edges (compact scale)
    const forestRidge =
      cx < -440 ? Math.min(2.2, (-440 - cx) * 0.01) : cz < -290 ? Math.min(1.6, (-290 - cz) * 0.006) : 0;

    let h = Math.max(-4.0, Math.min(6.0, terrace + demOffset * 0.5 + forestRidge));

    // 3. Carve Lake Pustnicu / Pasarea lake valley bed (-3.8 m inside water polygons, smooth shore slope)
    const distToWater = this.signedDistanceToWater(cx, cz);
    if (distToWater < 18) {
      if (distToWater <= 0) {
        const depthT = Math.min(1, -distToWater / 14);
        const bed = -1.85 - 1.95 * smoothstep(depthT);
        h = Math.min(h, bed);
      } else {
        const shoreT = smoothstep(distToWater / 18);
        const bankTarget = -1.45;
        h = bankTarget + (h - bankTarget) * shoreT;
      }
    }

    return Number.isFinite(h) ? h : 0;
  }

  /**
   * Returns surface height for walkable player/vehicle grounding (includes bridge decks).
   */
  public getWalkableHeight(x: number, z: number): number {
    let h = this.getHeight(x, z);
    for (let i = 0; i < this.bridges.length; i++) {
      const b = this.bridges[i];
      const dx = x - b.x;
      const dz = z - b.z;
      const cos = Math.cos(-b.rotY);
      const sin = Math.sin(-b.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= b.halfW + 0.6 && Math.abs(lz) <= b.halfL + 0.8) {
        // Smooth approach ramps at the two ends of the bridge
        const endDist = b.halfL - Math.abs(lz);
        if (endDist < 3.0) {
          const t = smoothstep(Math.max(0, endDist / 3.0));
          h = Math.max(h, h + (b.deckY - h) * t);
        } else {
          h = Math.max(h, b.deckY);
        }
      }
    }
    return h;
  }

  public getSlopeNormal(x: number, z: number): [number, number, number] {
    const eps = 1.0;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);
    const nx = hL - hR;
    const ny = 2 * eps;
    const nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  private signedDistanceToWater(x: number, z: number): number {
    if (this.waterZones.length === 0) return 999;
    let best = 999;
    for (let i = 0; i < this.waterZones.length; i++) {
      const wz = this.waterZones[i];
      // Quick AABB reject (> 32 m outside)
      const dxBox = Math.max(wz.minX - x, 0, x - wz.maxX);
      const dzBox = Math.max(wz.minZ - z, 0, z - wz.maxZ);
      const boxDist = Math.hypot(dxBox, dzBox);
      if (boxDist > 32 || boxDist >= best) continue;

      const inside = pointInPolygon(x, z, wz.poly);
      const edgeDist = distToPolygonEdges(x, z, wz.poly);
      const signed = inside ? -edgeDist : edgeDist;
      if (signed < best) best = signed;
    }
    return best;
  }
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function pointInPolygon(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolygonEdges(x: number, z: number, poly: [number, number][]): number {
  let minD2 = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const abx = b[0] - a[0];
    const abz = b[1] - a[1];
    const len2 = abx * abx + abz * abz;
    let t = 0;
    if (len2 > 1e-6) {
      t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (z - a[1]) * abz) / len2));
    }
    const px = a[0] + t * abx;
    const pz = a[1] + t * abz;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}
