import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { hash2D } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { pointInPolygon } from '../gis/ElevationModel';
import type { StylizedPalette } from '../materials/StylizedPalette';

/**
 * Chunked heightfield terrain (128 m chunks) with vertex-color splatting
 * (grass, gravel, forest dirt, wet mud near Lake Pustnicu) and a horizon skirt.
 */
export class TerrainBuilder {
  public readonly group = new THREE.Group();
  private chunkMeshes: THREE.Mesh[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private skirtMat: THREE.MeshStandardMaterial | null = null;

  constructor(gis: BranestiGIS, palette: StylizedPalette) {
    this.group.name = 'BranestiTerrain';
    this.buildChunks(gis, palette);
    this.buildHorizonSkirt(palette);
  }

  private buildChunks(gis: BranestiGIS, palette: StylizedPalette): void {
    const half = CONSTANTS.WORLD.HALF_EXTENT;
    const chunkSize = CONSTANTS.WORLD.CHUNK_SIZE;
    const grassColor = new THREE.Color(PALETTE.grassCL1);
    const mudColor = new THREE.Color(PALETTE.mudBank);
    const dirtColor = new THREE.Color(PALETTE.forestDirt);
    const gravelColor = new THREE.Color(PALETTE.gravel);
    const tmpColor = new THREE.Color();

    // Precompute forest AABBs for fast vertex splatting
    const forestZones = gis.forests.map((f) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [px, pz] of f.outer) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      return { minX, maxX, minZ, maxZ, poly: f.outer };
    });

    const isForest = (x: number, z: number): boolean => {
      for (let i = 0; i < forestZones.length; i++) {
        const fz = forestZones[i];
        if (x < fz.minX || x > fz.maxX || z < fz.minZ || z > fz.maxZ) continue;
        if (pointInPolygon(x, z, fz.poly)) return true;
      }
      return false;
    };

    const chunksPerSide = Math.ceil((half * 2) / chunkSize);
    const startCoord = -Math.floor(chunksPerSide / 2) * chunkSize;

    // Group chunks into a modest number of merged terrain sections (4x4 macro tiles = 16 draw calls total)
    // so we stay WAY under the < 250 draw call budget while still keeping great frustum culling
    const macroStep = 5;
    for (let mz = 0; mz < chunksPerSide; mz += macroStep) {
      for (let mx = 0; mx < chunksPerSide; mx += macroStep) {
        const x0 = startCoord + mx * chunkSize;
        const z0 = startCoord + mz * chunkSize;
        const x1 = Math.min(half, x0 + macroStep * chunkSize);
        const z1 = Math.min(half, z0 + macroStep * chunkSize);
        if (x1 <= x0 || z1 <= z0) continue;

        const width = x1 - x0;
        const depth = z1 - z0;
        const distCenter = Math.hypot((x0 + x1) * 0.5, (z0 + z1) * 0.5);
        // Lean chunked terrain grid tuned strictly within <450k town / <600k forest triangle budget
        // Lean chunked terrain grid for locked 60 FPS
        const cellStep = distCenter < 420 ? 9 : 16;
        const segX = Math.max(2, Math.round(width / cellStep));
        const segZ = Math.max(2, Math.round(depth / cellStep));

        const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position as THREE.BufferAttribute;
        const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;

        const dryAutumnColor = new THREE.Color(0x5d573d);
        const pineFloorColor = new THREE.Color(0x362d23);
        for (let i = 0; i < pos.count; i++) {
          const wx = pos.getX(i) + cx;
          const wz = pos.getZ(i) + cz;
          const wy = gis.elevation.getHeight(wx, wz);
          pos.setY(i, wy);
          uvAttr.setXY(i, wx / 9.5, wz / 9.5);

          // Rich 5-tone biome vertex splatting (meadow grass, dry autumn ochre, pine forest humus, gravel verge, wet mud)
          tmpColor.copy(grassColor);
          const n = (hash2D(wx * 0.06, wz * 0.06, 77) - 0.5) * 0.08;
          const macroPatch = hash2D(wx * 0.015, wz * 0.015, 19);
          tmpColor.lerp(dryAutumnColor, macroPatch * 0.42);
          if (wy < CONSTANTS.WORLD.WATER_LEVEL + 0.55) {
            const mudT = Math.min(1, Math.max(0, (CONSTANTS.WORLD.WATER_LEVEL + 0.55 - wy) / 1.5));
            tmpColor.lerp(mudColor, mudT * 0.88);
          } else if (isForest(wx, wz) || (wx < -220 && wz > 80)) {
            tmpColor.lerp(dirtColor, 0.36 + n).lerp(pineFloorColor, 0.38);
          } else if (Math.abs(wz + wx * 0.14) < 26 && Math.abs(wx) < 540) {
            tmpColor.lerp(gravelColor, 0.24);
          }
          tmpColor.offsetHSL(0, 0, n);
          colors[i * 3] = tmpColor.r;
          colors[i * 3 + 1] = tmpColor.g;
          colors[i * 3 + 2] = tmpColor.b;
        }

        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        geo.computeBoundingSphere();

        const mesh = new THREE.Mesh(geo, palette.terrainMat);
        mesh.position.set(cx, 0, cz);
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        this.group.add(mesh);
        this.chunkMeshes.push(mesh);
        this.geometries.push(geo);
      }
    }
  }

  private buildHorizonSkirt(palette: StylizedPalette): void {
    const innerR = CONSTANTS.WORLD.HALF_EXTENT - 35;
    const outerR = 2400;
    const geo = new THREE.RingGeometry(innerR, outerR, 48, 2);
    geo.rotateX(-Math.PI / 2);
    this.skirtMat = new THREE.MeshStandardMaterial({
      color: PALETTE.foliageDark,
      roughness: 1.0,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geo, this.skirtMat);
    mesh.position.y = -0.5;
    mesh.receiveShadow = false;
    this.group.add(mesh);
    this.geometries.push(geo);
    void palette;
  }

  public updateCulling(playerPos: THREE.Vector3, drawDistance: number): void {
    const maxDist = Math.max(240, drawDistance);
    for (let i = 0; i < this.chunkMeshes.length; i++) {
      const m = this.chunkMeshes[i];
      const sphere = m.geometry.boundingSphere;
      const radius = sphere ? sphere.radius : 180;
      const dx = m.position.x - playerPos.x;
      const dz = m.position.z - playerPos.z;
      m.visible = dx * dx + dz * dz <= (maxDist + radius) * (maxDist + radius);
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.skirtMat?.dispose();
    this.geometries = [];
    this.chunkMeshes = [];
  }
}
