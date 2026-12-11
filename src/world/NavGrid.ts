import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import type { BranestiGIS } from '../gis/BranestiGIS';

export const NAV_WALKABLE = 1;
export const NAV_ROAD = 2;
export const NAV_WATER = 4;
export const NAV_BLOCKED = 8;

/**
 * 3 m cell navigation grid over the Branesti playable window + fast bounded A*.
 * Supports per-entity masks (e.g. water blocks Smiler/Pandar/Police) and F3 debug visualization.
 */
export class NavGrid {
  public readonly cellSize = 3; // 3 m cells -> compact ~454 x 454 grid (crisp & fast A*)
  public readonly halfExtent = CONSTANTS.WORLD.HALF_EXTENT;
  public readonly width: number;
  public readonly grid: Uint8Array;
  public debugMesh: THREE.LineSegments | null = null;

  constructor(gis: BranestiGIS) {
    this.width = Math.ceil((this.halfExtent * 2) / this.cellSize);
    this.grid = new Uint8Array(this.width * this.width);
    this.grid.fill(NAV_WALKABLE);

    // 1. Mark deep water cells
    for (let iz = 0; iz < this.width; iz++) {
      const wz = this.cellToWorld(iz);
      for (let ix = 0; ix < this.width; ix++) {
        const wx = this.cellToWorld(ix);
        const h = gis.elevation.getWalkableHeight(wx, wz);
        if (h < CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
          this.grid[iz * this.width + ix] = NAV_WATER;
        }
      }
    }

    // 2. Mark building footprints as blocked
    for (const b of gis.buildings) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [px, pz] of b.outer) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      const ix0 = Math.max(0, this.worldToCell(minX));
      const ix1 = Math.min(this.width - 1, this.worldToCell(maxX));
      const iz0 = Math.max(0, this.worldToCell(minZ));
      const iz1 = Math.min(this.width - 1, this.worldToCell(maxZ));
      for (let iz = iz0; iz <= iz1; iz++) {
        for (let ix = ix0; ix <= ix1; ix++) {
          this.grid[iz * this.width + ix] = NAV_BLOCKED;
        }
      }
    }

    // 3. Mark roads as preferred low-cost navigable corridors
    for (const r of gis.roads) {
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.ceil(len / (this.cellSize * 0.6)));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const ix = this.worldToCell(ax + (bx - ax) * t);
          const iz = this.worldToCell(az + (bz - az) * t);
          if (ix >= 0 && ix < this.width && iz >= 0 && iz < this.width) {
            if (this.grid[iz * this.width + ix] !== NAV_WATER) {
              this.grid[iz * this.width + ix] = NAV_ROAD;
            }
          }
        }
      }
    }
  }

  public worldToCell(v: number): number {
    return Math.floor((v + this.halfExtent) / this.cellSize);
  }

  public cellToWorld(c: number): number {
    return -this.halfExtent + (c + 0.5) * this.cellSize;
  }

  public isWalkable(x: number, z: number, allowWater = false): boolean {
    const ix = this.worldToCell(x);
    const iz = this.worldToCell(z);
    if (ix < 0 || ix >= this.width || iz < 0 || iz >= this.width) return false;
    const v = this.grid[iz * this.width + ix];
    if (v === NAV_BLOCKED) return false;
    if (v === NAV_WATER && !allowWater) return false;
    return true;
  }

  /**
   * Bounded A* pathfinding (~200 m limit) with road preference and simple path thinning.
   */
  public findPath(
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    maxSteps = 450
  ): [number, number][] {
    const startX = Math.max(0, Math.min(this.width - 1, this.worldToCell(sx)));
    const startZ = Math.max(0, Math.min(this.width - 1, this.worldToCell(sz)));
    const goalX = Math.max(0, Math.min(this.width - 1, this.worldToCell(gx)));
    const goalZ = Math.max(0, Math.min(this.width - 1, this.worldToCell(gz)));

    if (startX === goalX && startZ === goalZ) {
      return [[gx, gz]];
    }

    const startKey = startZ * this.width + startX;
    const goalKey = goalZ * this.width + goalX;

    const gScore = new Map<number, number>();
    const cameFrom = new Map<number, number>();
    const open: { key: number; f: number }[] = [{ key: startKey, f: 0 }];
    const closed = new Set<number>();
    gScore.set(startKey, 0);

    let bestKey = startKey;
    let bestH = Math.hypot(goalX - startX, goalZ - startZ);

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iterations = 0;
    while (open.length > 0 && iterations < maxSteps) {
      iterations++;
      // Pop lowest f
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      if (cur.key === goalKey) {
        bestKey = goalKey;
        break;
      }
      if (closed.has(cur.key)) continue;
      closed.add(cur.key);

      const cx = cur.key % this.width;
      const cz = Math.floor(cur.key / this.width);
      const curG = gScore.get(cur.key) ?? 0;

      for (const [dx, dz, stepCost] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= this.width || nz < 0 || nz >= this.width) continue;
        const nKey = nz * this.width + nx;
        if (closed.has(nKey)) continue;
        const cell = this.grid[nKey];
        if (cell === NAV_BLOCKED || cell === NAV_WATER) continue;

        const terrainMult = cell === NAV_ROAD ? 0.8 : 1.15;
        const tentativeG = curG + stepCost * terrainMult;
        if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
          cameFrom.set(nKey, cur.key);
          gScore.set(nKey, tentativeG);
          const h = Math.hypot(goalX - nx, goalZ - nz);
          if (h < bestH) {
            bestH = h;
            bestKey = nKey;
          }
          open.push({ key: nKey, f: tentativeG + h * 1.1 });
        }
      }
    }

    const rev: [number, number][] = [];
    let k: number | undefined = bestKey;
    let safety = 0;
    while (k !== undefined && k !== startKey && safety < 180) {
      safety++;
      const cx = k % this.width;
      const cz = Math.floor(k / this.width);
      rev.push([this.cellToWorld(cx), this.cellToWorld(cz)]);
      k = cameFrom.get(k);
    }
    rev.reverse();
    if (bestKey === goalKey && rev.length > 0) {
      rev[rev.length - 1] = [gx, gz];
    }
    return rev.length > 0 ? rev : [[gx, gz]];
  }

  public createDebugOverlay(gis: BranestiGIS): THREE.LineSegments {
    const positions: number[] = [];
    const stride = 3;
    for (let iz = 0; iz < this.width; iz += stride) {
      for (let ix = 0; ix < this.width; ix += stride) {
        if (this.grid[iz * this.width + ix] === NAV_ROAD) {
          const x = this.cellToWorld(ix);
          const z = this.cellToWorld(iz);
          if (Math.abs(x) > 520 || Math.abs(z) > 520) continue;
          const y = gis.elevation.getWalkableHeight(x, z) + 0.35;
          positions.push(x - 1, y, z, x + 1, y, z);
          positions.push(x, y, z - 1, x, y, z + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0x38ff8c });
    this.debugMesh = new THREE.LineSegments(geo, mat);
    this.debugMesh.visible = false;
    return this.debugMesh;
  }

  public dispose(): void {
    if (this.debugMesh) {
      this.debugMesh.geometry.dispose();
      (this.debugMesh.material as THREE.Material).dispose();
      this.debugMesh = null;
    }
  }
}
