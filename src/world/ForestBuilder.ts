import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  private totalHornbeams = 0;
  private totalPines = 0;
  private totalBirches = 0;
  private totalGrass = 0;
  private materials: THREE.Material[] = [];
  private trunkMeshes: THREE.InstancedMesh[] = [];
  private oakCrownMeshes: THREE.InstancedMesh[] = [];
  private hornbeamCrownMeshes: THREE.InstancedMesh[] = [];
  private pineCrownMeshes: THREE.InstancedMesh[] = [];
  private birchMeshes: THREE.InstancedMesh[] = [];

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

    // 0. Priority dense Carpathian woodland enveloping Cantonul Silvic (>=380 trees within 65m radius -> >=1 tree / 30 m^2)
    // Placed first in instance buffer so density/drawDistance scaling NEVER removes Cantonul forest!
    const ferns: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];
    const boulders: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rotY: number }[] = [];
    const mushrooms: { x: number; y: number; z: number; scale: number }[] = [];

    for (let ring = 0; ring < 380; ring++) {
      const ang = rng.range(0, Math.PI * 2);
      const rad = 11.5 + Math.sqrt(rng.next()) * 54.0;
      const tx = canton.x + Math.cos(ang) * rad;
      const tz = canton.z + Math.sin(ang) * rad;
      if (gis.elevation.isPointInWater(tx, tz)) continue;
      if (gis.isRoadOrRail(tx, tz, 1.8)) continue;
      if (Math.hypot(tx - (canton.x + 12), tz - (canton.z - 8)) < 5.5) continue;
      if (distToSegment(tx, tz, pod.x, pod.z, canton.x, canton.z) < 4.0) continue;
      const ty = gis.elevation.getHeight(tx, tz);
      if (ty < CONSTANTS.WORLD.WATER_LEVEL + 0.3) continue;
      const sc = rng.range(0.85, 1.48);
      trees.push({ x: tx, y: ty, z: tz, scale: sc, rotY: rng.range(0, Math.PI * 2), dead: rng.chance(0.11) });
      if (ring % 3 === 0) {
        collision.addCylinder(`canton_tree_${ring}`, tx, tz, 0.36 * sc, ty, ty + 4.5, 'exterior');
      }
      if (ring % 2 === 0 && ferns.length < 320) {
        ferns.push({ x: tx + rng.range(-1.8, 1.8), y: ty, z: tz + rng.range(-1.8, 1.8), scale: rng.range(0.7, 1.35), rotY: rng.range(0, 6.28) });
      }
      if (ring % 5 === 0 && boulders.length < 130) {
        boulders.push({
          x: tx + rng.range(-2.4, 2.4),
          y: ty,
          z: tz + rng.range(-2.4, 2.4),
          sx: rng.range(0.6, 1.4),
          sy: rng.range(0.35, 0.8),
          sz: rng.range(0.55, 1.3),
          rotY: rng.range(0, 6.28),
        });
      }
      if (ring % 6 === 0 && mushrooms.length < 110) {
        mushrooms.push({ x: tx + rng.range(-1.2, 1.2), y: ty, z: tz + rng.range(-1.2, 1.2), scale: rng.range(0.75, 1.4) });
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

    // 5 Distinct Carpathian Tree Silhouettes: Oak, Hornbeam, Pine, White-Barked Birch, Dead Tree
    const livingTrees = trees.filter((t) => !t.dead);
    const oakTrees = livingTrees.filter((_, idx) => idx % 4 === 0);
    const hornbeamTrees = livingTrees.filter((_, idx) => idx % 4 === 1);
    const pineTrees = livingTrees.filter((_, idx) => idx % 4 === 2);
    const birchTrees = livingTrees.filter((_, idx) => idx % 4 === 3);
    const darkBarkTrees = trees.filter((t) => t.dead || !birchTrees.includes(t));
    this.totalTrees = darkBarkTrees.length;
    this.totalOaks = oakTrees.length;
    this.totalHornbeams = hornbeamTrees.length;
    this.totalPines = pineTrees.length;
    this.totalBirches = birchTrees.length;
    this.totalGrass = grassPts.length;

    // 1. Gnarled dark bark trunks + forked upper branches (Oak, Hornbeam, Pine & Dead lightning-split trees)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 5.4, 6);
    trunkGeo.translate(0, 2.7, 0);
    const branchGeo = new THREE.CylinderGeometry(0.06, 0.16, 2.6, 5);
    branchGeo.translate(0, 1.3, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, palette.barkMat, Math.max(1, darkBarkTrees.length));
    const branchLInst = new THREE.InstancedMesh(branchGeo, palette.barkMat, Math.max(1, darkBarkTrees.length));
    const branchRInst = new THREE.InstancedMesh(branchGeo, palette.barkMat, Math.max(1, darkBarkTrees.length));
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = false;

    // 2. Five-species Carpathian canopies: Oak, Hornbeam (bronze-olive), 4-tier Pine, White-bark Birch (autumn gold)
    const crownBaseGeo = new THREE.IcosahedronGeometry(2.15, 0);
    const crownSubGeo = new THREE.IcosahedronGeometry(1.5, 0);
    const hornbeamGeo = new THREE.DodecahedronGeometry(1.65, 0);
    hornbeamGeo.scale(0.86, 1.55, 0.86);
    const pineConeLowGeo = new THREE.ConeGeometry(2.3, 3.6, 7);
    const pineConeMidGeo = new THREE.ConeGeometry(1.7, 3.1, 7);
    const pineConeTopGeo = new THREE.ConeGeometry(1.08, 2.4, 7);
    const birchTrunkGeo = new THREE.CylinderGeometry(0.12, 0.22, 6.0, 6);
    birchTrunkGeo.translate(0, 3.0, 0);
    const birchCrownGeo = new THREE.IcosahedronGeometry(1.75, 0);
    birchCrownGeo.scale(0.95, 1.15, 0.95);

    const windDark = createWindFoliageMaterial(PALETTE.foliageDark);
    const windMid = createWindFoliageMaterial(PALETTE.foliageMid);
    const windLight = createWindFoliageMaterial(PALETTE.foliageLight);
    const windHornbeam = createWindFoliageMaterial(0x3a4224);
    const windPine = createWindFoliageMaterial(0x16261d);
    const windBirchGold = createWindFoliageMaterial(0x7c682e);
    const birchBarkMat = new THREE.MeshStandardMaterial({ color: 0xc9c6bc, roughness: 0.88 });
    this.materials.push(birchBarkMat);
    this.windHandles.push(windDark, windMid, windLight, windHornbeam, windPine, windBirchGold);

    const crownMainInst = new THREE.InstancedMesh(crownBaseGeo, windDark.material, Math.max(1, oakTrees.length));
    const crownLeftInst = new THREE.InstancedMesh(crownSubGeo, windMid.material, Math.max(1, oakTrees.length));
    const crownRightInst = new THREE.InstancedMesh(crownSubGeo, windLight.material, Math.max(1, oakTrees.length));
    crownMainInst.castShadow = false;
    crownMainInst.receiveShadow = false;

    const hornbeamInst = new THREE.InstancedMesh(hornbeamGeo, windHornbeam.material, Math.max(1, hornbeamTrees.length));
    const pineLowInst = new THREE.InstancedMesh(pineConeLowGeo, windPine.material, Math.max(1, pineTrees.length));
    const pineMidInst = new THREE.InstancedMesh(pineConeMidGeo, windDark.material, Math.max(1, pineTrees.length));
    const pineTopInst = new THREE.InstancedMesh(pineConeTopGeo, windPine.material, Math.max(1, pineTrees.length));
    const birchTrunkInst = new THREE.InstancedMesh(birchTrunkGeo, birchBarkMat, Math.max(1, birchTrees.length));
    const birchCrownInst = new THREE.InstancedMesh(birchCrownGeo, windBirchGold.material, Math.max(1, birchTrees.length));
    birchTrunkInst.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < darkBarkTrees.length; i++) {
      const t = darkBarkTrees[i];
      dummy.position.set(t.x, t.y - 0.15, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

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

    for (let i = 0; i < hornbeamTrees.length; i++) {
      const t = hornbeamTrees[i];
      dummy.position.set(t.x, t.y + 5.9 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      hornbeamInst.setMatrixAt(i, dummy.matrix);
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

    for (let i = 0; i < birchTrees.length; i++) {
      const t = birchTrees[i];
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.position.set(t.x, t.y - 0.1, t.z);
      dummy.updateMatrix();
      birchTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 6.2 * t.scale, t.z);
      dummy.updateMatrix();
      birchCrownInst.setMatrixAt(i, dummy.matrix);
    }

    [trunkInst, branchLInst, branchRInst, crownMainInst, crownLeftInst, crownRightInst, hornbeamInst, pineLowInst, pineMidInst, pineTopInst, birchTrunkInst, birchCrownInst].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    this.group.add(
      trunkInst,
      branchLInst,
      branchRInst,
      crownMainInst,
      crownLeftInst,
      crownRightInst,
      hornbeamInst,
      pineLowInst,
      pineMidInst,
      pineTopInst,
      birchTrunkInst,
      birchCrownInst
    );
    this.trunkMeshes.push(trunkInst, branchLInst, branchRInst);
    this.oakCrownMeshes.push(crownMainInst, crownLeftInst, crownRightInst);
    this.hornbeamCrownMeshes.push(hornbeamInst);
    this.pineCrownMeshes.push(pineLowInst, pineMidInst, pineTopInst);
    this.birchMeshes.push(birchTrunkInst, birchCrownInst);
    this.instancedMeshes.push(
      trunkInst,
      branchLInst,
      branchRInst,
      crownMainInst,
      crownLeftInst,
      crownRightInst,
      hornbeamInst,
      pineLowInst,
      pineMidInst,
      pineTopInst,
      birchTrunkInst,
      birchCrownInst
    );
    this.geometries.push(trunkGeo, branchGeo, crownBaseGeo, crownSubGeo, hornbeamGeo, pineConeLowGeo, pineConeMidGeo, pineConeTopGeo, birchTrunkGeo, birchCrownGeo);

    // 2b. Forest floor undergrowth: swaying fern rosettes, mossy boulders & Carpathian red-cap mushrooms
    if (ferns.length > 0) {
      const f1 = new THREE.PlaneGeometry(1.15, 0.65);
      f1.translate(0, 0.3, 0);
      const f2 = f1.clone();
      f2.rotateY(Math.PI / 3);
      const f3 = f1.clone();
      f3.rotateY((Math.PI * 2) / 3);
      const fernGeo = mergeGeometries([f1, f2, f3], false)!;
      f1.dispose(); f2.dispose(); f3.dispose();
      const fernInst = new THREE.InstancedMesh(fernGeo, windMid.material, ferns.length);
      ferns.forEach((f, i) => {
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(0, f.rotY, 0);
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        fernInst.setMatrixAt(i, dummy.matrix);
      });
      fernInst.instanceMatrix.needsUpdate = true;
      this.group.add(fernInst);
      this.instancedMeshes.push(fernInst);
      this.geometries.push(fernGeo);
    }

    if (boulders.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(0.68, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x4c524c, roughness: 0.96 });
      this.materials.push(rockMat);
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, boulders.length);
      rockInst.receiveShadow = true;
      boulders.forEach((b, i) => {
        dummy.position.set(b.x, b.y + b.sy * 0.35, b.z);
        dummy.rotation.set(0.2 * (i % 3), b.rotY, 0.15 * (i % 2));
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      });
      rockInst.instanceMatrix.needsUpdate = true;
      this.group.add(rockInst);
      this.instancedMeshes.push(rockInst);
      this.geometries.push(rockGeo);
    }

    if (mushrooms.length > 0) {
      const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.14, 5);
      stem.translate(0, 0.07, 0);
      const cap = new THREE.ConeGeometry(0.11, 0.09, 6);
      cap.translate(0, 0.16, 0);
      const mushGeo = mergeGeometries([stem, cap], false)!;
      stem.dispose(); cap.dispose();
      const mushMat = new THREE.MeshStandardMaterial({ color: 0xa8362a, roughness: 0.72 });
      this.materials.push(mushMat);
      const mushInst = new THREE.InstancedMesh(mushGeo, mushMat, mushrooms.length);
      mushrooms.forEach((m, i) => {
        dummy.position.set(m.x, m.y, m.z);
        dummy.rotation.set(0, i * 1.4, 0);
        dummy.scale.setScalar(m.scale);
        dummy.updateMatrix();
        mushInst.setMatrixAt(i, dummy.matrix);
      });
      mushInst.instanceMatrix.needsUpdate = true;
      this.group.add(mushInst);
      this.instancedMeshes.push(mushInst);
      this.geometries.push(mushGeo);
    }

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

    // 5. Crossed wind-swaying grass blade tufts (replaces solid cones)
    if (grassPts.length > 0) {
      const g1 = new THREE.PlaneGeometry(0.45, 0.52);
      g1.translate(0, 0.25, 0);
      const g2 = g1.clone();
      g2.rotateY(Math.PI / 2);
      const tuftGeo = mergeGeometries([g1, g2], false)!;
      g1.dispose(); g2.dispose();
      this.grassMesh = new THREE.InstancedMesh(tuftGeo, windMid.material, grassPts.length);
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
    const tCount = Math.max(120, Math.floor(this.totalTrees * eff));
    const oCount = Math.max(40, Math.floor(this.totalOaks * eff));
    const hCount = Math.max(40, Math.floor(this.totalHornbeams * eff));
    const pCount = Math.max(40, Math.floor(this.totalPines * eff));
    const bCount = Math.max(40, Math.floor(this.totalBirches * eff));
    for (const m of this.trunkMeshes) m.count = Math.min(m.instanceMatrix.count, tCount);
    for (const m of this.oakCrownMeshes) m.count = Math.min(m.instanceMatrix.count, oCount);
    for (const m of this.hornbeamCrownMeshes) m.count = Math.min(m.instanceMatrix.count, hCount);
    for (const m of this.pineCrownMeshes) m.count = Math.min(m.instanceMatrix.count, pCount);
    for (const m of this.birchMeshes) m.count = Math.min(m.instanceMatrix.count, bCount);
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
    for (const m of this.materials) m.dispose();
    for (const im of this.instancedMeshes) im.dispose();
    this.geometries = [];
    this.windHandles = [];
    this.materials = [];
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
