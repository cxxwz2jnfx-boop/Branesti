import { CONSTANTS } from '../config/Constants';
import type { ElevationModel } from '../gis/ElevationModel';

export interface BoxCollider {
  kind: 'aabb';
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  layer: 'exterior' | 'interior' | 'sewer';
  interiorId?: string;
}

export interface CylinderCollider {
  kind: 'cylinder';
  id: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  layer: 'exterior' | 'interior' | 'sewer';
  interiorId?: string;
}

export interface PolygonCollider {
  kind: 'polygon';
  id: string;
  pts: [number, number][];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  layer: 'exterior' | 'interior' | 'sewer';
  interiorId?: string;
}

export type Collider = BoxCollider | CylinderCollider | PolygonCollider;

const CELL_SIZE = 16;

/**
 * Custom capsule-vs-polygon/AABB/cylinder collision system with 16 m spatial hash.
 * No physics engine: iterative slide resolution (max 3 iterations), step-up 0.35 m, deep-water block at y < -2.1 m.
 */
export class CollisionSystem {
  private cells = new Map<string, Collider[]>();
  private dynamicIds = new Map<string, Collider>();
  private elevation: ElevationModel;

  constructor(elevation: ElevationModel) {
    this.elevation = elevation;
  }

  public addBox(
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    layer: 'exterior' | 'interior' | 'sewer' = 'exterior',
    interiorId?: string
  ): void {
    const col: BoxCollider = {
      kind: 'aabb',
      id,
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      layer,
      interiorId,
    };
    this.insert(col, col.minX, col.maxX, col.minZ, col.maxZ);
  }

  public addCylinder(
    id: string,
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number,
    layer: 'exterior' | 'interior' | 'sewer' = 'exterior',
    interiorId?: string
  ): void {
    const col: CylinderCollider = { kind: 'cylinder', id, x, z, radius, minY, maxY, layer, interiorId };
    this.insert(col, x - radius, x + radius, z - radius, z + radius);
  }

  public addPolygon(
    id: string,
    pts: [number, number][],
    minY: number,
    maxY: number,
    layer: 'exterior' | 'interior' | 'sewer' = 'exterior',
    interiorId?: string
  ): void {
    if (pts.length < 3) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [px, pz] of pts) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    const col: PolygonCollider = { kind: 'polygon', id, pts, minX, maxX, minZ, maxZ, minY, maxY, layer, interiorId };
    this.insert(col, minX, maxX, minZ, maxZ);
  }

  public removeById(id: string): void {
    const existing = this.dynamicIds.get(id);
    if (!existing) return;
    this.dynamicIds.delete(id);
    for (const list of this.cells.values()) {
      const idx = list.indexOf(existing);
      if (idx !== -1) list.splice(idx, 1);
    }
  }

  private insert(col: Collider, minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.dynamicIds.set(col.id, col);
    const ix0 = Math.floor(minX / CELL_SIZE);
    const ix1 = Math.floor(maxX / CELL_SIZE);
    const iz0 = Math.floor(minZ / CELL_SIZE);
    const iz1 = Math.floor(maxZ / CELL_SIZE);
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const key = `${ix}:${iz}`;
        let list = this.cells.get(key);
        if (!list) {
          list = [];
          this.cells.set(key, list);
        }
        list.push(col);
      }
    }
  }

  public queryNear(x: number, z: number, radius: number): Collider[] {
    const ix0 = Math.floor((x - radius) / CELL_SIZE);
    const ix1 = Math.floor((x + radius) / CELL_SIZE);
    const iz0 = Math.floor((z - radius) / CELL_SIZE);
    const iz1 = Math.floor((z + radius) / CELL_SIZE);
    const seen = new Set<Collider>();
    const out: Collider[] = [];
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const list = this.cells.get(`${ix}:${iz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (!seen.has(c)) {
            seen.add(c);
            out.push(c);
          }
        }
      }
    }
    return out;
  }

  /**
   * Resolves a horizontal capsule move with iterative slide resolution (max 3 iterations),
   * playable world cordon clamping, and deep-water block (y < -2.1 m).
   */
  public resolveCapsuleMove(
    prevX: number,
    prevZ: number,
    targetX: number,
    targetZ: number,
    footY: number,
    height: number,
    radius: number,
    layer: 'exterior' | 'interior' | 'sewer',
    interiorId?: string
  ): { x: number; z: number; collided: boolean } {
    let x = targetX;
    let z = targetZ;
    let collided = false;

    // World cordon boundary (exterior only)
    if (layer === 'exterior') {
      const bound = CONSTANTS.WORLD.HALF_EXTENT - 45;
      if (x < -bound) {
        x = -bound;
        collided = true;
      } else if (x > bound) {
        x = bound;
        collided = true;
      }
      if (z < -bound) {
        z = -bound;
        collided = true;
      } else if (z > bound) {
        z = bound;
        collided = true;
      }

      // Deep-water block
      const walkableY = this.elevation.getWalkableHeight(x, z);
      if (walkableY < CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
        // Slide along shore by trying individual axes
        const tryX = this.elevation.getWalkableHeight(x, prevZ) >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y;
        const tryZ = this.elevation.getWalkableHeight(prevX, z) >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y;
        if (tryX && !tryZ) {
          z = prevZ;
        } else if (tryZ && !tryX) {
          x = prevX;
        } else {
          x = prevX;
          z = prevZ;
        }
        collided = true;
      }
    }

    const candidates = this.queryNear(x, z, radius + 2.5);
    const stepTop = footY + CONSTANTS.PLAYER.STEP_HEIGHT;
    const headY = footY + height;

    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (c.layer !== layer) continue;
        if (layer === 'interior' && c.interiorId !== interiorId) continue;
        if (c.maxY <= stepTop || c.minY >= headY) continue;

        if (c.kind === 'aabb') {
          const cx = Math.max(c.minX, Math.min(x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
          const dx = x - cx;
          const dz = z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < radius * radius) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              const overlap = radius - d;
              x += (dx / d) * overlap;
              z += (dz / d) * overlap;
            } else {
              // Inside box: push out toward nearest face
              const dl = Math.abs(x - c.minX);
              const dr = Math.abs(c.maxX - x);
              const db = Math.abs(z - c.minZ);
              const dt = Math.abs(c.maxZ - z);
              const m = Math.min(dl, dr, db, dt);
              if (m === dl) x = c.minX - radius;
              else if (m === dr) x = c.maxX + radius;
              else if (m === db) z = c.minZ - radius;
              else z = c.maxZ + radius;
            }
            collided = true;
            pushed = true;
          }
        } else if (c.kind === 'cylinder') {
          const dx = x - c.x;
          const dz = z - c.z;
          const minR = radius + c.radius;
          const d2 = dx * dx + dz * dz;
          if (d2 < minR * minR) {
            const d = Math.sqrt(d2) || 0.0001;
            const overlap = minR - d;
            x += (dx / d) * overlap;
            z += (dz / d) * overlap;
            collided = true;
            pushed = true;
          }
        } else if (c.kind === 'polygon') {
          if (x + radius < c.minX || x - radius > c.maxX || z + radius < c.minZ || z - radius > c.maxZ) {
            continue;
          }
          const push = resolveCircleVsPolygon(x, z, radius, c.pts);
          if (push) {
            x += push.px;
            z += push.pz;
            collided = true;
            pushed = true;
          }
        }
      }
      if (!pushed) break;
    }

    return { x, z, collided };
  }

  /**
   * 2D Line-of-Sight raycast against exterior buildings & walls for Perception.ts.
   */
  public hasLineOfSight2D(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    layer: 'exterior' | 'interior' | 'sewer' = 'exterior'
  ): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.5) return true;
    const steps = Math.min(24, Math.max(2, Math.ceil(dist / 3.5)));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      const near = this.queryNear(px, pz, 1.0);
      for (let i = 0; i < near.length; i++) {
        const c = near[i];
        if (c.layer !== layer) continue;
        if (c.maxY - c.minY < 1.5) continue; // Low fences don't fully block standing sight
        if (c.kind === 'aabb') {
          if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) return false;
        } else if (c.kind === 'polygon') {
          if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ && isPointInPoly2D(px, pz, c.pts)) {
            return false;
          }
        }
      }
    }
    return true;
  }
}

function isPointInPoly2D(x: number, z: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function resolveCircleVsPolygon(
  cx: number,
  cz: number,
  radius: number,
  pts: [number, number][]
): { px: number; pz: number } | null {
  const n = pts.length;
  let bestDist2 = Infinity;
  let closestX = cx;
  let closestZ = cz;

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const abx = b[0] - a[0];
    const abz = b[1] - a[1];
    const len2 = abx * abx + abz * abz;
    let t = 0;
    if (len2 > 1e-6) {
      t = Math.max(0, Math.min(1, ((cx - a[0]) * abx + (cz - a[1]) * abz) / len2));
    }
    const qx = a[0] + t * abx;
    const qz = a[1] + t * abz;
    const d2 = (cx - qx) * (cx - qx) + (cz - qz) * (cz - qz);
    if (d2 < bestDist2) {
      bestDist2 = d2;
      closestX = qx;
      closestZ = qz;
    }
  }

  const inside = isPointInPoly2D(cx, cz, pts);
  const d = Math.sqrt(bestDist2);

  if (!inside && d >= radius) return null;

  if (inside) {
    // Push outward past closest edge
    const nx = d > 1e-5 ? (closestX - cx) / d : 1;
    const nz = d > 1e-5 ? (closestZ - cz) / d : 0;
    const mag = d + radius + 0.02;
    return { px: nx * mag, pz: nz * mag };
  }

  const nx = d > 1e-5 ? (cx - closestX) / d : 1;
  const nz = d > 1e-5 ? (cz - closestZ) / d : 0;
  const overlap = radius - d;
  return { px: nx * overlap, pz: nz * overlap };
}
