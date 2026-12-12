import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS, CleanedBuilding } from '../gis/BranestiGIS';
import { BRANESTI_DISTRICTS } from '../gis/Districts';
import { createSignTexture, type StylizedPalette } from '../materials/StylizedPalette';
import type { CollisionSystem } from './CollisionSystem';
import { YardPropDressing } from './YardPropDressing';

export interface EnterableHouseSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  doorX: number;
  doorZ: number;
  facadeDoorX: number;
  facadeDoorZ: number;
  facingAngle: number;
  archetype: 'casa_a' | 'casa_b' | 'garaj';
  isSafeHouse: boolean;
  wardOpenings: number;
}

interface ChunkBuckets {
  walls: THREE.BufferGeometry[][];
  plinths: THREE.BufferGeometry[];
  roofSlate: THREE.BufferGeometry[];
  roofTile: THREE.BufferGeometry[];
  trimWood: THREE.BufferGeometry[];
  darkWins: THREE.BufferGeometry[];
  litWins: THREE.BufferGeometry[];
  tvWins: THREE.BufferGeometry[];
  doors: THREE.BufferGeometry[];
  posters: THREE.BufferGeometry[];
}

/**
 * Spatial-chunked procedural architecture builder for Branesti (220 m x 220 m frustum-culled sectors).
 * Generates masonry plinths, stucco walls, pitched roofs with overhang, framed windows, chimneys,
 * and concrete panel fences aligned to cleaned OSM building footprints.
 */
export class BranestiArchitecture {
  public readonly group = new THREE.Group();
  public readonly enterableHouses: EnterableHouseSpot[] = [];
  public yardDressing!: YardPropDressing;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private instancedMeshes: THREE.InstancedMesh[] = [];

  constructor(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem) {
    this.group.name = 'BranestiArchitecture';
    this.buildAll(gis, palette, collision);
  }

  private buildAll(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const rng = new SeededRandom(70319);
    const chunkSize = 420; // Clean 3x3 / 4x4 frustum-culled spatial sectors (< 165 total draw calls)
    const chunks = new Map<string, ChunkBuckets>();

    const getChunk = (x: number, z: number): ChunkBuckets => {
      const key = `${Math.floor(x / chunkSize)}:${Math.floor(z / chunkSize)}`;
      let c = chunks.get(key);
      if (!c) {
        c = {
          walls: palette.stuccoMats.map(() => []),
          plinths: [],
          roofSlate: [],
          roofTile: [],
          trimWood: [],
          darkWins: [],
          litWins: [],
          tvWins: [],
          doors: [],
          posters: [],
        };
        chunks.set(key, c);
      }
      return c;
    };

    const chimneyTransforms: { x: number; y: number; z: number; rotY: number }[] = [];
    const fenceTransforms: { x: number; y: number; z: number; rotY: number }[] = [];
    const porchLampTransforms: { x: number; y: number; z: number }[] = [];
    const selectedHouses: CleanedBuilding[] = [];

    for (let bi = 0; bi < gis.buildings.length; bi++) {
      const b = gis.buildings[bi];
      const groundY = gis.elevation.getHeight(b.cx, b.cz);
      const h = b.computedHeight;
      const plinthH = 0.62;
      const wallH = Math.max(2.9, h - plinthH);
      const eaveY = groundY + plinthH + wallH;
      const chunk = getChunk(b.cx, b.cz);

      // Register polygon collider in CollisionSystem spatial hash
      collision.addPolygon(`osm_bldg_${b.id}`, b.outer, groundY - 1.5, groundY + h + 2.5, 'exterior');

      // Pick 24+ well-spaced enterable Safe Houses / garages across the compact horror core
      if (
        selectedHouses.length < 26 &&
        Math.abs(b.cx) < 340 &&
        Math.abs(b.cz) < 330 &&
        b.obbW >= 5.2 &&
        b.obbD >= 4.6 &&
        !selectedHouses.some((sh) => Math.hypot(sh.cx - b.cx, sh.cz - b.cz) < 42)
      ) {
        selectedHouses.push(b);
      }

      const cos = Math.cos(b.obbAngle);
      const sin = Math.sin(b.obbAngle);
      const rotY = -b.obbAngle;

      // Helper to transform a local box/mesh into world space
      const placeBox = (
        w: number,
        bh: number,
        d: number,
        lx: number,
        ly: number,
        lz: number,
        target: THREE.BufferGeometry[],
        uvScale = 4.0
      ) => {
        const g = new THREE.BoxGeometry(w, bh, d);
        scaleBoxUvs(g, w, bh, d, uvScale);
        g.rotateY(rotY);
        const wx = b.cx + lx * cos - lz * sin;
        const wz = b.cz + lx * sin + lz * cos;
        g.translate(wx, ly, wz);
        target.push(g);
      };

      // 1. Dark weathered masonry foundation plinth (slightly wider than walls -> authentic shadow lip)
      const distBias = BRANESTI_DISTRICTS[b.districtId]?.stuccoBias ?? [0, 1, 2, 3];
      const archetype = bi % 10; // 10 distinct Romanian exterior house archetypes
      const effectiveWallH =
        archetype === 2
          ? Math.max(wallH, 6.2) // Communist rural small block
          : archetype === 8
          ? Math.min(wallH, 3.2) // Low garage / workshop
          : wallH;
      const effectiveEaveY = groundY + plinthH + effectiveWallH;

      placeBox(b.obbW + 0.16, plinthH + 0.9, b.obbD + 0.16, 0, groundY + (plinthH - 0.9) * 0.5, 0, chunk.plinths, 3.2);

      // 2. Main textured weathered stucco house body (district-biased palette)
      const stuccoIdx = distBias[Math.floor(rng.next() * distBias.length)] % chunk.walls.length;
      placeBox(b.obbW, effectiveWallH, b.obbD, 0, groundY + plinthH + effectiveWallH * 0.5, 0, chunk.walls[stuccoIdx], 4.2);

      // 3. 10 Distinct Romanian Roof & Facade Silhouettes
      const isFlatBlock = archetype === 2 || archetype === 8;
      const isGable = archetype === 0 || archetype === 3 || archetype === 5 || archetype === 6 || archetype === 9;
      const roofH = isFlatBlock ? 0.55 : Math.min(3.4, Math.max(1.55, Math.min(b.obbW, b.obbD) * 0.34));
      const useTile = archetype === 0 || archetype === 1 || archetype === 3 || archetype === 7;
      const roofTarget = useTile ? chunk.roofTile : chunk.roofSlate;

      if (isFlatBlock) {
        // Parapet wall & tarred flat roof (rural bloc or garage workshop)
        placeBox(b.obbW + 0.32, 0.55, b.obbD + 0.32, 0, effectiveEaveY + 0.25, 0, chunk.roofSlate, 3.5);
        if (archetype === 2) {
          placeBox(b.obbW * 0.35, 1.35, b.obbD * 0.35, 0, effectiveEaveY + 1.0, 0, chunk.plinths, 3.0);
        }
      } else if (isGable) {
        const gableWalls = createGableEndTriangles(b.obbW, b.obbD, roofH, b.cx, effectiveEaveY, b.cz, rotY);
        chunk.walls[stuccoIdx].push(gableWalls);
        const gableRoof = createGableRoofPlanes(b.obbW + 0.72, b.obbD + 0.86, roofH, b.cx, effectiveEaveY - 0.08, b.cz, rotY);
        roofTarget.push(gableRoof);
        // Archetype 5 (Casa Mansarda): centered attic dormer window
        if (archetype === 5) {
          placeBox(2.2, 1.4, 1.8, 0, effectiveEaveY + roofH * 0.45, b.obbD * 0.24, chunk.walls[stuccoIdx], 3.0);
          placeBox(2.5, 0.22, 2.0, 0, effectiveEaveY + roofH * 0.45 + 0.76, b.obbD * 0.24, roofTarget, 2.5);
        }
      } else {
        const hipRoof = createHipRoof(b.obbW + 0.84, b.obbD + 0.84, roofH, b.cx, effectiveEaveY - 0.06, b.cz, rotY);
        roofTarget.push(hipRoof);
      }

      // Archetype-specific architectural silhouette additions:
      // - Archetype 1 (Vila cu etaj): cantilevered front balcony slab & balustrade
      if (archetype === 1 && effectiveWallH >= 4.5) {
        placeBox(b.obbW * 0.52, 0.2, 1.25, 0, groundY + plinthH + 3.05, b.obbD * 0.5 + 0.62, chunk.plinths, 2.5);
        placeBox(b.obbW * 0.52, 0.85, 0.12, 0, groundY + plinthH + 3.52, b.obbD * 0.5 + 1.2, chunk.trimWood, 2.5);
      }
      // - Archetype 3 (Casa cu pridvor): full-width columned timber veranda
      if (archetype === 3) {
        placeBox(b.obbW * 0.85, 0.22, 1.45, 0, groundY + plinthH + 0.1, b.obbD * 0.5 + 0.72, chunk.plinths, 2.5);
        placeBox(b.obbW * 0.88, 0.16, 1.65, 0, groundY + plinthH + 2.55, b.obbD * 0.5 + 0.8, roofTarget, 2.5);
        for (const px of [-b.obbW * 0.38, -b.obbW * 0.12, b.obbW * 0.12, b.obbW * 0.38]) {
          placeBox(0.16, 2.45, 0.16, px, groundY + plinthH + 1.32, b.obbD * 0.5 + 1.32, chunk.trimWood, 2.0);
        }
      }
      // - Archetype 4 (Magazin de cartier): storefront metal canopy
      if (archetype === 4) {
        placeBox(b.obbW * 0.88, 0.18, 1.5, 0, groundY + plinthH + 2.65, b.obbD * 0.5 + 0.72, chunk.roofSlate, 2.5);
      }
      // - Archetype 6 (Gospodarie cu anexa): lower attached wooden storage shed wing on side
      if (archetype === 6) {
        placeBox(2.4, 2.4, b.obbD * 0.62, b.obbW * 0.5 + 1.15, groundY + plinthH + 1.2, -b.obbD * 0.1, chunk.trimWood, 3.0);
        placeBox(2.7, 0.2, b.obbD * 0.68, b.obbW * 0.5 + 1.15, groundY + plinthH + 2.46, -b.obbD * 0.1, chunk.roofSlate, 3.0);
      }
      // - Archetype 9 (Casa parasita): nailed wooden quarantine boarding planks across front facade
      if (archetype === 9) {
        placeBox(b.obbW * 0.72, 0.16, 0.1, 0, groundY + plinthH + 1.45, b.obbD * 0.5 + 0.08, chunk.trimWood, 2.0);
        placeBox(b.obbW * 0.64, 0.16, 0.1, 0, groundY + plinthH + 1.85, b.obbD * 0.5 + 0.09, chunk.trimWood, 2.0);
      }

      // Dark timber eaves fascia & roof ridge cap
      placeBox(b.obbW + 0.24, 0.18, b.obbD + 0.24, 0, effectiveEaveY - 0.08, 0, chunk.trimWood, 3.5);
      if (!isFlatBlock) {
        placeBox(isGable ? b.obbW + 0.78 : Math.max(1.2, b.obbW - b.obbD * 0.45), 0.16, 0.2, 0, effectiveEaveY + roofH, 0, chunk.trimWood, 3.0);
      }

      // 4. Brick chimney on ~45% of houses (twin chimneys on archetype 7)
      if ((rng.chance(0.45) || archetype === 7) && chimneyTransforms.length < 520) {
        const clx = rng.range(-b.obbW * 0.22, b.obbW * 0.22);
        const clz = rng.range(-b.obbD * 0.18, b.obbD * 0.18);
        chimneyTransforms.push({
          x: b.cx + clx * cos - clz * sin,
          y: effectiveEaveY + roofH * 0.65,
          z: b.cz + clx * sin + clz * cos,
          rotY,
        });
      }

      // 5. Recessed framed windows + protruding sills + front door + porch awning
      const inhabited = archetype !== 9 && archetype !== 8 && rng.chance(0.44);
      const hasTv = inhabited && rng.chance(0.28);
      const winTarget = hasTv ? chunk.tvWins : inhabited ? chunk.litWins : chunk.darkWins;
      const floors = effectiveWallH >= 5.5 ? 2 : 1;

      // Front (+Z) & Back (-Z) facades
      const frontWinCount = Math.min(4, Math.max(2, Math.floor(b.obbW / 3.2)));
      for (const side of [1, -1]) {
        const fz = side * (b.obbD * 0.5 + 0.04);
        for (let fl = 0; fl < floors; fl++) {
          for (let wi = 0; wi < frontWinCount; wi++) {
            const t = (wi + 0.5) / frontWinCount - 0.5;
            const lx = t * (b.obbW - 1.4);
            // Front door + wooden porch awning & steps on +Z side, center-left slot
            if (side === 1 && fl === 0 && wi === Math.floor(frontWinCount / 2)) {
              const wx = b.cx + lx * cos - fz * sin;
              const wz = b.cz + lx * sin + fz * cos;
              const dx = cos;
              const dz = sin;
              const nx = -sin;
              const nz = cos;
              chunk.doors.push(createOrientedQuad(wx, groundY + plinthH + 1.06, wz, dx, dz, nx, nz, 1.06, 2.12));
              // Sloped wooden porch awning & concrete doorstep
              placeBox(1.85, 0.14, 1.05, lx, groundY + plinthH + 2.38, side * (b.obbD * 0.5 + 0.5), chunk.trimWood, 2.0);
              placeBox(1.6, 0.36, 0.85, lx, groundY + 0.22, side * (b.obbD * 0.5 + 0.42), chunk.plinths, 2.0);
              if (inhabited && porchLampTransforms.length < 180) {
                porchLampTransforms.push({
                  x: wx + nx * 0.35,
                  y: groundY + plinthH + 2.25,
                  z: wz + nz * 0.35,
                });
              }
              continue;
            }
            const wy = groundY + plinthH + 1.55 + fl * 2.85;
            if (wy + 0.72 < eaveY - 0.2) {
              const wx = b.cx + lx * cos - fz * sin;
              const wz = b.cz + lx * sin + fz * cos;
              const nx = side === 1 ? -sin : sin;
              const nz = side === 1 ? cos : -cos;
              const dx = side === 1 ? cos : -cos;
              const dz = side === 1 ? sin : -sin;
              winTarget.push(createOrientedQuad(wx, wy, wz, dx, dz, nx, nz, 1.26, 1.44));
              // Protruding concrete windowsill + traditional Romanian wooden shutters on street-facing front facade
              if (side === 1) {
                placeBox(1.38, 0.12, 0.18, lx, wy - 0.74, side * (b.obbD * 0.5 + 0.08), chunk.plinths, 2.0);
                if (fl === 0 && wi % 2 === 0) {
                  placeBox(0.32, 1.38, 0.07, lx - 0.78, wy, side * (b.obbD * 0.5 + 0.06), chunk.trimWood, 2.0);
                  placeBox(0.32, 1.38, 0.07, lx + 0.78, wy, side * (b.obbD * 0.5 + 0.06), chunk.trimWood, 2.0);
                }
              }
            }
          }
        }
      }

      // Side facades (+X / -X) windows
      const sideWinCount = Math.min(3, Math.max(1, Math.floor(b.obbD / 3.8)));
      for (const side of [1, -1]) {
        const lx = side * (b.obbW * 0.5 + 0.04);
        for (let fl = 0; fl < floors; fl++) {
          const wy = groundY + plinthH + 1.55 + fl * 2.85;
          if (wy + 0.72 >= eaveY - 0.2) continue;
          for (let wi = 0; wi < sideWinCount; wi++) {
            const t = (wi + 0.5) / sideWinCount - 0.5;
            const lz = t * (b.obbD - 1.5);
            const wx = b.cx + lx * cos - lz * sin;
            const wz = b.cz + lx * sin + lz * cos;
            const nx = side * cos;
            const nz = side * sin;
            const dx = -side * sin;
            const dz = side * cos;
            winTarget.push(createOrientedQuad(wx, wy, wz, dx, dz, nx, nz, 1.2, 1.4));
          }
        }
      }

      // Weathered Quarantine Poster on ~22% of street-facing houses
      if (rng.chance(0.22)) {
        const px = b.cx + (b.obbW * 0.25) * cos - (b.obbD * 0.5 + 0.06) * sin;
        const pz = b.cz + (b.obbW * 0.25) * sin + (b.obbD * 0.5 + 0.06) * cos;
        chunk.posters.push(createOrientedQuad(px, groundY + plinthH + 1.35, pz, cos, sin, -sin, cos, 0.72, 0.96));
      }

      // Strictly off-road concrete panel yard fence in front of ~35% of houses
      if (rng.chance(0.35) && fenceTransforms.length < 280) {
        const fz = b.obbD * 0.5 + 2.4;
        const fx = b.cx - fz * sin;
        const fzW = b.cz + fz * cos;
        if (!gis.isRoadOrRail(fx, fzW, 1.8) && !gis.elevation.isPointInWater(fx, fzW)) {
          const fy = gis.elevation.getHeight(fx, fzW);
          fenceTransforms.push({ x: fx, y: fy + 0.82, z: fzW, rotY });
        }
      }
    }

    // Export 24+ enterable house doors aligned 1:1 with the exact front facade door slot
    selectedHouses.forEach((b, idx) => {
      const cos = Math.cos(b.obbAngle);
      const sin = Math.sin(b.obbAngle);
      const frontWinCount = Math.min(4, Math.max(2, Math.floor(b.obbW / 3.2)));
      const doorIdx = Math.floor(frontWinCount / 2);
      const doorLx = ((doorIdx + 0.5) / frontWinCount - 0.5) * (b.obbW - 1.4);
      const facadeDist = b.obbD * 0.5 + 0.08;
      const facadeDoorX = b.cx + doorLx * cos - facadeDist * sin;
      const facadeDoorZ = b.cz + doorLx * sin + facadeDist * cos;
      const doorDist = b.obbD * 0.5 + 1.25;
      const doorX = b.cx + doorLx * cos - doorDist * sin;
      const doorZ = b.cz + doorLx * sin + doorDist * cos;
      const isGarage = idx >= 21;
      this.enterableHouses.push({
        id: `house_${idx + 1}`,
        x: b.cx,
        y: gis.elevation.getHeight(doorX, doorZ),
        z: b.cz,
        doorX,
        doorZ,
        facadeDoorX,
        facadeDoorZ,
        facingAngle: Math.atan2(-sin, cos),
        archetype: isGarage ? 'garaj' : idx % 2 === 0 ? 'casa_a' : 'casa_b',
        isSafeHouse: !isGarage,
        wardOpenings: isGarage ? 2 : 3 + (idx % 4),
      });
    });

    // Quarantine warning poster material
    const posterTex = createSignTexture(192, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ddd4bc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9e1c1c';
      ctx.fillRect(10, 12, w - 20, 48);
      ctx.fillStyle = '#f5f2ea';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 24px Bahnschrift, sans-serif';
      ctx.fillText('CARANTINA', w / 2, 36);
      ctx.fillStyle = '#1b1d22';
      ctx.font = '700 18px Bahnschrift, sans-serif';
      ctx.fillText('BRANESTI · ILFOV', w / 2, 92);
      ctx.font = '600 16px Bahnschrift, sans-serif';
      ctx.fillText('RAMANETI IN', w / 2, 134);
      ctx.fillText('LOCUINTE DUPA', w / 2, 160);
      ctx.fillStyle = '#9e1c1c';
      ctx.font = '800 22px Bahnschrift, sans-serif';
      ctx.fillText('ORA 22:00', w / 2, 196);
      ctx.fillStyle = 'rgba(40,34,26,0.22)';
      ctx.fillRect(0, h - 28, w, 28);
    });
    this.textures.push(posterTex);
    const posterMat = new THREE.MeshStandardMaterial({
      map: posterTex,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    this.materials.push(posterMat);

    // Emit spatially chunked meshes -> Three.js frustum-culls every chunk behind the player
    // Shadow optimization: walls cast crisp building shadows; skipping castShadow on roofs cuts shadow-pass tris ~35%
    for (const chunk of chunks.values()) {
      chunk.walls.forEach((geos, idx) => this.addMerged(geos, palette.stuccoMats[idx], true, true));
      this.addMerged(chunk.plinths, palette.plinthMat, false, true);
      this.addMerged(chunk.roofSlate, palette.roofSlateMat, false, true);
      this.addMerged(chunk.roofTile, palette.roofTileMat, false, true);
      this.addMerged(chunk.trimWood, palette.woodMat, false, true);
      this.addMerged(chunk.darkWins, palette.windowDarkMat, false, false);
      this.addMerged(chunk.litWins, palette.windowLitMat, false, false);
      this.addMerged(chunk.tvWins, palette.windowTvMat, false, false);
      this.addMerged(chunk.doors, palette.woodMat, false, false);
      this.addMerged(chunk.posters, posterMat, false, false);
    }

    // Instanced brick chimneys
    if (chimneyTransforms.length > 0) {
      const geo = new THREE.BoxGeometry(0.62, 1.5, 0.62);
      const inst = new THREE.InstancedMesh(geo, palette.roofTileMat, chimneyTransforms.length);
      const dummy = new THREE.Object3D();
      chimneyTransforms.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.geometries.push(geo);
    }

    // Instanced eerie porch lanterns
    if (porchLampTransforms.length > 0) {
      const geo = new THREE.SphereGeometry(0.14, 6, 6);
      const inst = new THREE.InstancedMesh(geo, palette.sodiumBulbMat, porchLampTransforms.length);
      const dummy = new THREE.Object3D();
      porchLampTransforms.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.geometries.push(geo);
    }

    // Instanced off-road concrete panel fences
    if (fenceTransforms.length > 0) {
      const geo = new THREE.BoxGeometry(5.2, 1.65, 0.18);
      const inst = new THREE.InstancedMesh(geo, palette.concreteFenceMat, fenceTransforms.length);
      const dummy = new THREE.Object3D();
      fenceTransforms.forEach((f, i) => {
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(0, f.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.geometries.push(geo);
    }

    // Instanced yard & quarantine prop dressing around every Branesti residential lot
    this.yardDressing = new YardPropDressing(gis, gis.buildings, palette);
    this.group.add(this.yardDressing.group);
  }

  private addMerged(
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean
  ): void {
    if (geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) return;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    this.group.add(mesh);
    this.geometries.push(merged);
  }

  public dispose(): void {
    this.yardDressing?.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    for (const im of this.instancedMeshes) im.dispose();
    this.geometries = [];
    this.materials = [];
    this.textures = [];
    this.instancedMeshes = [];
  }
}

function scaleBoxUvs(geo: THREE.BoxGeometry, w: number, h: number, d: number, tileSize: number): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry has 6 faces x 4 verts = 24 verts: +X, -X, +Y, -Y, +Z, -Z
  const faceScales: [number, number][] = [
    [d / tileSize, h / tileSize],
    [d / tileSize, h / tileSize],
    [w / tileSize, d / tileSize],
    [w / tileSize, d / tileSize],
    [w / tileSize, h / tileSize],
    [w / tileSize, h / tileSize],
  ];
  for (let f = 0; f < 6; f++) {
    const [sx, sy] = faceScales[f];
    for (let v = 0; v < 4; v++) {
      const idx = f * 4 + v;
      uv.setXY(idx, uv.getX(idx) * sx, uv.getY(idx) * sy);
    }
  }
  uv.needsUpdate = true;
}

function createGableEndTriangles(
  w: number,
  d: number,
  roofH: number,
  cx: number,
  eaveY: number,
  cz: number,
  rotY: number
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const positions = new Float32Array([
    // +X gable triangle
    hw, 0, hd, hw, 0, -hd, hw, roofH, 0,
    // -X gable triangle
    -hw, 0, -hd, -hw, 0, hd, -hw, roofH, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, d / 4, 0, d / 8, roofH / 4,
    0, 0, d / 4, 0, d / 8, roofH / 4,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 3, 4, 5]);
  geo.computeVertexNormals();
  geo.rotateY(rotY);
  geo.translate(cx, eaveY, cz);
  return geo;
}

function createGableRoofPlanes(
  w: number,
  d: number,
  roofH: number,
  cx: number,
  eaveY: number,
  cz: number,
  rotY: number
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const slope = Math.hypot(hd, roofH);
  const positions = new Float32Array([
    // Front slope (+Z)
    -hw, 0, hd, hw, 0, hd, hw, roofH, 0, -hw, roofH, 0,
    // Back slope (-Z)
    hw, 0, -hd, -hw, 0, -hd, -hw, roofH, 0, hw, roofH, 0,
  ]);
  const uMax = w / 3.0;
  const vMax = slope / 2.8;
  const uvs = new Float32Array([
    0, 0, uMax, 0, uMax, vMax, 0, vMax,
    0, 0, uMax, 0, uMax, vMax, 0, vMax,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  geo.computeVertexNormals();
  geo.rotateY(rotY);
  geo.translate(cx, eaveY, cz);
  return geo;
}

function createHipRoof(
  w: number,
  d: number,
  roofH: number,
  cx: number,
  eaveY: number,
  cz: number,
  rotY: number
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const ridgeHalf = Math.max(0.2, hw - hd * 0.65);
  const slopeZ = Math.hypot(hd, roofH) / 2.8;
  const slopeX = Math.hypot(hw - ridgeHalf, roofH) / 2.8;

  const positions = new Float32Array([
    // Front (+Z) trapezoid
    -hw, 0, hd, hw, 0, hd, ridgeHalf, roofH, 0, -ridgeHalf, roofH, 0,
    // Back (-Z) trapezoid
    hw, 0, -hd, -hw, 0, -hd, -ridgeHalf, roofH, 0, ridgeHalf, roofH, 0,
    // Right (+X) hip triangle
    hw, 0, hd, hw, 0, -hd, ridgeHalf, roofH, 0,
    // Left (-X) hip triangle
    -hw, 0, -hd, -hw, 0, hd, -ridgeHalf, roofH, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, w / 3, 0, (hw + ridgeHalf) / 3, slopeZ, (hw - ridgeHalf) / 3, slopeZ,
    0, 0, w / 3, 0, (hw + ridgeHalf) / 3, slopeZ, (hw - ridgeHalf) / 3, slopeZ,
    0, 0, d / 3, 0, d / 6, slopeX,
    0, 0, d / 3, 0, d / 6, slopeX,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10,
    11, 12, 13,
  ]);
  geo.computeVertexNormals();
  geo.rotateY(rotY);
  geo.translate(cx, eaveY, cz);
  return geo;
}

function createOrientedQuad(
  cx: number,
  cy: number,
  cz: number,
  dx: number,
  dz: number,
  nx: number,
  nz: number,
  w: number,
  h: number
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const positions = new Float32Array([
    cx - dx * hw, cy - hh, cz - dz * hw,
    cx + dx * hw, cy - hh, cz + dz * hw,
    cx + dx * hw, cy + hh, cz + dz * hw,
    cx - dx * hw, cy + hh, cz - dz * hw,
  ]);
  const normals = new Float32Array([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}
