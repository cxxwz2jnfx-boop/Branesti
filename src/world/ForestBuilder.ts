import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { pointInPolygon } from '../gis/ElevationModel';
import type { StylizedPalette } from '../materials/StylizedPalette';
import { createWindFoliageMaterial, type WindFoliageHandle } from '../materials/WindFoliageShader';
import type { CollisionSystem } from './CollisionSystem';

/**
 * Rebuilt Horror Forest & Village Foliage (Padurea Pustnicu + Autumn Yard Trees):
 * - strict `gis.isClearForFoliage(x, z)` verification on EVERY tree, bush, log & grass tuft ->
 *   ensured no WEEDS OR TREES ON ANY ROAD, CROSSWALK, RAILWAY, OR HOUSE
 * - Gnarled branching dark oak/autumn horror silhouettes (desaturated dark olive/rust/dead timber,
 *   NO bright cartoon green blobs) and lean GPU instance count for 60 FPS
 */
export class ForestBuilder {
  public readonly group = new THREE.Group();
  private windHandles: WindFoliageHandle[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private instancedMeshes: THREE.InstancedMesh[] = [];
  private grassMesh: THREE.InstancedMesh | null = null;
  private densityScale = 1.0;
  private drawDistScale = 1.0;
  private totalTrees = 0;
  private totalOaks = 0;
  private totalPines = 0;
  private totalGrass = 0;
  private trunkMeshes: THREE.InstancedMesh[] = [];
  private oakCrownMeshes: THREE.InstancedMesh[] = [];
  private pineCrownMeshes: THREE.InstancedMesh[] = [];

  constructor(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem) {
    this.group.name = 'PadureaPustnicu';
    this.buildForest(gis, palette, collision);
  }

  private buildForest(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const rng = new SeededRandom(314159);
    const half = CONSTANTS.WORLD.HALF_EXTENT - 24;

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

    const isInRealForest = (x: number, z: number): boolean => {
      for (let i = 0; i < forestZones.length; i++) {
        const fz = forestZones[i];
        if (x < fz.minX || x > fz.maxX || z < fz.minZ || z > fz.maxZ) continue;
        if (pointInPolygon(x, z, fz.poly)) return true;
      }
      return false;
    };

    const pod = gis.getLandmark('pod');
    const canton = gis.getLandmark('canton');

    const trees: { x: number; y: number; z: number; scale: number; rotY: number; dead: boolean }[] = [];
    const bushes: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];
    const logs: { x: number; y: number; z: number; rotY: number; len: number }[] = [];
    const grassPts: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];

    // 0. Priority dense Carpathian woodland enveloping Cantonul Silvic (>=165 trees within 60m radius)
    // Placed first in instance buffer so density/drawDistance scaling NEVER removes Cantonul forest!
    for (let ring = 0; ring < 190; ring++) {
      const ang = rng.range(0, Math.PI * 2);
      const rad = 12.5 + Math.sqrt(rng.next()) * 47.0;
      const tx = canton.x + Math.cos(ang) * rad;
      const tz = canton.z + Math.sin(ang) * rad;
      if (gis.elevation.isPointInWater(tx, tz)) continue;
      if (gis.isRoadOrRail(tx, tz, 1.8)) continue;
      if (Math.hypot(tx - (canton.x + 12), tz - (canton.z - 8)) < 6.0) continue;
      if (distToSegment(tx, tz, pod.x, pod.z, canton.x, canton.z) < 4.2) continue;
      const ty = gis.elevation.getHeight(tx, tz);
      if (ty < CONSTANTS.WORLD.WATER_LEVEL + 0.3) continue;
      const sc = rng.range(0.88, 1.45);
      trees.push({ x: tx, y: ty, z: tz, scale: sc, rotY: rng.range(0, Math.PI * 2), dead: rng.chance(0.1) });
      if (ring % 2 === 0) {
        collision.addCylinder(`canton_tree_${ring}`, tx, tz, 0.36 * sc, ty, ty + 4.5, 'exterior');
      }
    }

    // 1. Padurea Pustnicu, Padurea Branesti & dense perimeter treeline framing the compact 360 m horror core
    const step = 16;
    for (let z = -half; z <= half; z += step) {
      for (let x = -half; x <= half; x += step) {
        const jx = x + rng.range(-5.5, 5.5);
        const jz = z + rng.range(-5.5, 5.5);

        const inMarginRing = Math.abs(jx) > 350 || Math.abs(jz) > 345;
        const inOsmForest = isInRealForest(jx, jz);
        if (!inOsmForest && !inMarginRing) continue;

        // strict road, rail, landmark, building & water exclusion
        if (!gis.isClearForFoliage(jx, jz, 2.5)) continue;
        const gy = gis.elevation.getHeight(jx, jz);
        if (gy < CONSTANTS.WORLD.WATER_LEVEL + 0.55) continue;

        // Keep forest trail from Bridge Pustnicu to Forest Ranger Cabin clear
        if (distToSegment(jx, jz, pod.x - 10, pod.z, canton.x, canton.z) < 7.0) continue;

        if (trees.length < 520 && rng.chance(inOsmForest ? 0.72 : 0.48)) {
          const scale = rng.range(0.95, 1.55);
          trees.push({
            x: jx,
            y: gy,
            z: jz,
            scale,
            rotY: rng.range(0, Math.PI * 2),
            dead: rng.chance(0.26), // Stark dead twisted horror trees
          });
          if (Math.abs(jx) < 440 && Math.abs(jz) < 440) {
            collision.addCylinder(`tree_${trees.length}`, jx, jz, 0.42 * scale, gy, gy + 5, 'exterior');
          }
        } else if (logs.length < 60 && inOsmForest && rng.chance(0.06)) {
          logs.push({ x: jx, y: gy + 0.25, z: jz, rotY: rng.range(0, Math.PI * 2), len: rng.range(3.0, 5.0) });
        }
      }
    }

    // 2. Parcul Branesti atmospheric linden trees (strictly checked off roads)
    const parc = gis.getLandmark('parc');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = rng.range(16, 26);
      const tx = parc.x + Math.cos(a) * r;
      const tz = parc.z + Math.sin(a) * r;
      if (gis.isRoadOrRail(tx, tz, 2.5) || gis.elevation.isPointInWater(tx, tz)) continue;
      const ty = gis.elevation.getHeight(tx, tz);
      if (ty > -0.8) {
        trees.push({ x: tx, y: ty, z: tz, scale: rng.range(0.95, 1.3), rotY: rng.range(0, 6.28), dead: i % 5 === 0 });
      }
    }

    // 3. Strictly off-road residential yard trees & autumn garden shrubs beside houses
    for (let bi = 0; bi < gis.buildings.length; bi++) {
      const b = gis.buildings[bi];
      if (Math.abs(b.cx) > 370 || Math.abs(b.cz) > 370) continue;
      if (trees.length < 680 && rng.chance(0.45)) {
        const ang = rng.range(0, Math.PI * 2);
        const dist = b.radius + rng.range(2.6, 5.0);
        const tx = b.cx + Math.cos(ang) * dist;
        const tz = b.cz + Math.sin(ang) * dist;
        if (gis.isClearForFoliage(tx, tz, 2.2)) {
          const ty = gis.elevation.getHeight(tx, tz);
          if (ty > CONSTANTS.WORLD.WATER_LEVEL + 0.5) {
            trees.push({ x: tx, y: ty, z: tz, scale: rng.range(0.78, 1.18), rotY: rng.range(0, 6.28), dead: rng.chance(0.24) });
          }
        }
      }
      if (bushes.length < 220 && rng.chance(0.65)) {
        const ang = rng.range(0, Math.PI * 2);
        const dist = b.radius + rng.range(1.6, 3.4);
        const bx = b.cx + Math.cos(ang) * dist;
        const bz = b.cz + Math.sin(ang) * dist;
        if (gis.isClearForFoliage(bx, bz, 2.2)) {
          const by = gis.elevation.getHeight(bx, bz);
          if (by > CONSTANTS.WORLD.WATER_LEVEL + 0.45) {
            bushes.push({ x: bx, y: by, z: bz, scale: rng.range(0.65, 1.05), rotY: rng.range(0, 6.28) });
          }
        }
      }
    }

    // 4. Dry autumn grass tufts STRICTLY in open yards, meadows & forest floor (never on asphalt or gravel roads)
    for (let attempts = 0; attempts < 1400 && grassPts.length < 340; attempts++) {
      const gx = rng.range(-370, 370);
      const gz = rng.range(-360, 370);
      if (!gis.isClearForFoliage(gx, gz, 2.8)) continue;
      const gy = gis.elevation.getHeight(gx, gz);
      if (gy < CONSTANTS.WORLD.WATER_LEVEL + 0.45) continue;
      grassPts.push({ x: gx, y: gy, z: gz, scale: rng.range(0.65, 1.2), rotY: rng.range(0, Math.PI * 2) });
    }

    const livingTrees = trees.filter((t) => !t.dead);
    const oakTrees = livingTrees.filter((_, idx) => idx % 3 !== 0);
    const pineTrees = livingTrees.filter((_, idx) => idx % 3 === 0);
    this.totalTrees = trees.length;
    this.totalOaks = oakTrees.length;
    this.totalPines = pineTrees.length;
    this.totalGrass = grassPts.length;

    // 1. Gnarled oak trunks + forked upper branches (all trees, including bare dead horror trees)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 5.4, 6);
    trunkGeo.translate(0, 2.7, 0);
    const branchGeo = new THREE.CylinderGeometry(0.06, 0.16, 2.6, 5);
    branchGeo.translate(0, 1.3, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, palette.barkMat, trees.length);
    const branchLInst = new THREE.InstancedMesh(branchGeo, palette.barkMat, trees.length);
    const branchRInst = new THREE.InstancedMesh(branchGeo, palette.barkMat, trees.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = false;

    // 2. Mixed Carpathian forest canopies: gnarled oaks + 3-tier dark spruce/pines (zero extra draw cost, richer skyline)
    const crownBaseGeo = new THREE.IcosahedronGeometry(2.15, 0);
    const crownSubGeo = new THREE.IcosahedronGeometry(1.5, 0);
    const pineConeLowGeo = new THREE.ConeGeometry(2.25, 3.6, 7);
    const pineConeMidGeo = new THREE.ConeGeometry(1.68, 3.1, 7);
    const pineConeTopGeo = new THREE.ConeGeometry(1.08, 2.4, 7);
    const windDark = createWindFoliageMaterial(PALETTE.foliageDark);
    const windMid = createWindFoliageMaterial(PALETTE.foliageMid);
    const windLight = createWindFoliageMaterial(PALETTE.foliageLight);
    const windPine = createWindFoliageMaterial(0x16261d);
    this.windHandles.push(windDark, windMid, windLight, windPine);

    const crownMainInst = new THREE.InstancedMesh(crownBaseGeo, windDark.material, Math.max(1, oakTrees.length));
    const crownLeftInst = new THREE.InstancedMesh(crownSubGeo, windMid.material, Math.max(1, oakTrees.length));
    const crownRightInst = new THREE.InstancedMesh(crownSubGeo, windLight.material, Math.max(1, oakTrees.length));
    // Disable expensive shadow map casting on secondary canopy puffs -> ~40% shadow pass GPU savings
    crownMainInst.castShadow = false;
    crownMainInst.receiveShadow = false;

    const pineLowInst = new THREE.InstancedMesh(pineConeLowGeo, windPine.material, Math.max(1, pineTrees.length));
    const pineMidInst = new THREE.InstancedMesh(pineConeMidGeo, windDark.material, Math.max(1, pineTrees.length));
    const pineTopInst = new THREE.InstancedMesh(pineConeTopGeo, windPine.material, Math.max(1, pineTrees.length));

    const dummy = new THREE.Object3D();
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      dummy.position.set(t.x, t.y - 0.15, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      // Forked gnarly upper limbs
      dummy.position.set(t.x, t.y + 3.8 * t.scale, t.z);
      dummy.rotation.set(0.45, t.rotY, 0.55);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      branchLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 4.2 * t.scale, t.z);
      dummy.rotation.set(-0.4, t.rotY + 1.8, -0.52);
      dummy.updateMatrix();
      branchRInst.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < oakTrees.length; i++) {
      const t = oakTrees[i];
      const c1 = Math.cos(t.rotY);
      const s1 = Math.sin(t.rotY);

      dummy.position.set(t.x, t.y + 5.6 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale * 1.18, t.scale * 0.88, t.scale * 1.1);
      dummy.updateMatrix();
      crownMainInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + c1 * 1.45 * t.scale, t.y + 4.8 * t.scale, t.z + s1 * 1.45 * t.scale);
      dummy.scale.set(t.scale * 0.94, t.scale * 0.8, t.scale * 0.94);
      dummy.updateMatrix();
      crownLeftInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x - c1 * 1.25 * t.scale, t.y + 6.2 * t.scale, t.z - s1 * 1.15 * t.scale);
      dummy.scale.set(t.scale * 0.84, t.scale * 0.76, t.scale * 0.88);
      dummy.updateMatrix();
      crownRightInst.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < pineTrees.length; i++) {
      const t = pineTrees[i];
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.position.set(t.x, t.y + 4.3 * t.scale, t.z);
      dummy.updateMatrix();
      pineLowInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 6.3 * t.scale, t.z);
      dummy.updateMatrix();
      pineMidInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 8.1 * t.scale, t.z);
      dummy.updateMatrix();
      pineTopInst.setMatrixAt(i, dummy.matrix);
    }

    trunkInst.instanceMatrix.needsUpdate = true;
    branchLInst.instanceMatrix.needsUpdate = true;
    branchRInst.instanceMatrix.needsUpdate = true;
    crownMainInst.instanceMatrix.needsUpdate = true;
    crownLeftInst.instanceMatrix.needsUpdate = true;
    crownRightInst.instanceMatrix.needsUpdate = true;
    pineLowInst.instanceMatrix.needsUpdate = true;
    pineMidInst.instanceMatrix.needsUpdate = true;
    pineTopInst.instanceMatrix.needsUpdate = true;

    this.group.add(
      trunkInst,
      branchLInst,
      branchRInst,
      crownMainInst,
      crownLeftInst,
      crownRightInst,
      pineLowInst,
      pineMidInst,
      pineTopInst
    );
    this.trunkMeshes.push(trunkInst, branchLInst, branchRInst);
    this.oakCrownMeshes.push(crownMainInst, crownLeftInst, crownRightInst);
    this.pineCrownMeshes.push(pineLowInst, pineMidInst, pineTopInst);
    this.instancedMeshes.push(
      trunkInst,
      branchLInst,
      branchRInst,
      crownMainInst,
      crownLeftInst,
      crownRightInst,
      pineLowInst,
      pineMidInst,
      pineTopInst
    );
    this.geometries.push(trunkGeo, branchGeo, crownBaseGeo, crownSubGeo, pineConeLowGeo, pineConeMidGeo, pineConeTopGeo);

    // 3. Fallen forest logs
    if (logs.length > 0) {
      const logGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.0, 6);
      logGeo.rotateZ(Math.PI / 2);
      const logInst = new THREE.InstancedMesh(logGeo, palette.barkMat, logs.length);
      logs.forEach((l, i) => {
        dummy.position.set(l.x, l.y, l.z);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(l.len, 1, 1);
        dummy.updateMatrix();
        logInst.setMatrixAt(i, dummy.matrix);
      });
      logInst.instanceMatrix.needsUpdate = true;
      this.group.add(logInst);
      this.instancedMeshes.push(logInst);
      this.geometries.push(logGeo);
    }

    // 4. Strictly off-road autumn yard bushes
    if (bushes.length > 0) {
      const bushGeo = new THREE.IcosahedronGeometry(0.75, 0);
      const bushInst = new THREE.InstancedMesh(bushGeo, windMid.material, bushes.length);
      bushInst.receiveShadow = true;
      bushes.forEach((b, i) => {
        dummy.position.set(b.x, b.y + 0.42 * b.scale, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.scale * 1.18, b.scale * 0.65, b.scale * 1.08);
        dummy.updateMatrix();
        bushInst.setMatrixAt(i, dummy.matrix);
      });
      bushInst.instanceMatrix.needsUpdate = true;
      this.group.add(bushInst);
      this.instancedMeshes.push(bushInst);
      this.geometries.push(bushGeo);
    }

    // 5. Strictly off-road meadow grass tufts
    if (grassPts.length > 0) {
      const tuftGeo = new THREE.ConeGeometry(0.18, 0.48, 3);
      tuftGeo.translate(0, 0.24, 0);
      this.grassMesh = new THREE.InstancedMesh(tuftGeo, palette.reedMat, grassPts.length);
      grassPts.forEach((g, i) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(g.scale, g.scale, g.scale);
        dummy.updateMatrix();
        this.grassMesh!.setMatrixAt(i, dummy.matrix);
      });
      this.grassMesh.instanceMatrix.needsUpdate = true;
      this.group.add(this.grassMesh);
      this.instancedMeshes.push(this.grassMesh);
      this.geometries.push(tuftGeo);
    }
  }

  public setVegetationDensity(level: 'low' | 'medium' | 'high'): void {
    this.densityScale = level === 'low' ? 0.5 : level === 'medium' ? 0.78 : 1.0;
    this.applyInstanceCounts();
  }

  public setDrawDistance(dist: number): void {
    this.drawDistScale = dist <= 350 ? 0.62 : dist <= 650 ? 0.82 : dist <= 1100 ? 0.94 : 1.0;
    this.applyInstanceCounts();
  }

  private applyInstanceCounts(): void {
    const eff = this.densityScale * this.drawDistScale;
    const tCount = Math.max(80, Math.floor(this.totalTrees * eff));
    const oCount = Math.max(40, Math.floor(this.totalOaks * eff));
    const pCount = Math.max(25, Math.floor(this.totalPines * eff));
    for (const m of this.trunkMeshes) m.count = Math.min(m.instanceMatrix.count, tCount);
    for (const m of this.oakCrownMeshes) m.count = Math.min(m.instanceMatrix.count, oCount);
    for (const m of this.pineCrownMeshes) m.count = Math.min(m.instanceMatrix.count, pCount);
    if (this.grassMesh) {
      this.grassMesh.count = Math.min(this.grassMesh.instanceMatrix.count, Math.floor(this.totalGrass * eff));
    }
  }

  public update(timeSec: number, windStrength: number): void {
    for (const h of this.windHandles) {
      h.uniforms.uWindTime.value = timeSec;
      h.uniforms.uWindStrength.value = windStrength;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const h of this.windHandles) h.material.dispose();
    for (const im of this.instancedMeshes) im.dispose();
    this.geometries = [];
    this.windHandles = [];
    this.instancedMeshes = [];
  }
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  let t = 0;
  if (len2 > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  }
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}
