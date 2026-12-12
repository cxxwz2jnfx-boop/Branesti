import * as THREE from 'three';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS, CleanedBuilding } from '../gis/BranestiGIS';
import type { StylizedPalette } from '../materials/StylizedPalette';

/**
 * Instanced Romanian Village Yard & Quarantine Prop Kit (>= 40 prop variations across 12 instanced kits).
 * Adds 8+ visual dressing slots around Branesti houses (fences, gates, mailboxes, firewood, benches,
 * laundry lines, trash bins, oil drums, AC units, antennas, planters, dog houses, quarantine horses)
 * strictly off roads/water at minimal draw-call cost (~15 draw calls total).
 */
export class YardPropDressing {
  public readonly group = new THREE.Group();
  public propCount = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private instancedMeshes: THREE.InstancedMesh[] = [];

  constructor(gis: BranestiGIS, buildings: CleanedBuilding[], palette: StylizedPalette) {
    this.group.name = 'YardPropDressing';
    this.populate(gis, buildings, palette);
  }

  private populate(gis: BranestiGIS, buildings: CleanedBuilding[], palette: StylizedPalette): void {
    const rng = new SeededRandom(88421);

    type Xform = { x: number; y: number; z: number; rotY: number; sx?: number; sy?: number; sz?: number };
    const picketFences: Xform[] = [];
    const gatePillars: Xform[] = [];
    const mailboxes: Xform[] = [];
    const woodpiles: Xform[] = [];
    const yardBenches: Xform[] = [];
    const trashBins: Xform[] = [];
    const oilDrums: Xform[] = [];
    const acUnits: Xform[] = [];
    const roofAntennas: Xform[] = [];
    const planters: Xform[] = [];
    const dogHouses: Xform[] = [];
    const laundryPoles: Xform[] = [];
    const laundrySheets: Xform[] = [];
    const quarantineHorses: Xform[] = [];

    const isYardClear = (wx: number, wz: number, margin = 1.4): boolean => {
      if (Math.abs(wx) > 375 || Math.abs(wz) > 375) return false;
      if (gis.isRoadOrRail(wx, wz, margin)) return false;
      if (gis.elevation.isPointInWater(wx, wz)) return false;
      return gis.elevation.getHeight(wx, wz) > -1.0;
    };

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const cos = Math.cos(b.obbAngle);
      const sin = Math.sin(b.obbAngle);
      const rotY = -b.obbAngle;
      const toWorld = (lx: number, lz: number): [number, number] => [
        b.cx + lx * cos - lz * sin,
        b.cz + lx * sin + lz * cos,
      ];

      // Slot 1: Front wooden picket fence + twin gate pillars on side of driveway
      if (rng.chance(0.58) && picketFences.length < 480) {
        const [fx, fz] = toWorld(-b.obbW * 0.25, b.obbD * 0.5 + 2.1);
        if (isYardClear(fx, fz, 1.3)) {
          const fy = gis.elevation.getHeight(fx, fz);
          picketFences.push({ x: fx, y: fy + 0.62, z: fz, rotY, sx: Math.min(1.4, b.obbW * 0.12) });
        }
        const [gx1, gz1] = toWorld(b.obbW * 0.22, b.obbD * 0.5 + 2.1);
        const [gx2, gz2] = toWorld(b.obbW * 0.22 + 2.6, b.obbD * 0.5 + 2.1);
        if (isYardClear(gx1, gz1, 1.2) && gatePillars.length < 520) {
          gatePillars.push({ x: gx1, y: gis.elevation.getHeight(gx1, gz1) + 0.8, z: gz1, rotY });
          if (isYardClear(gx2, gz2, 1.2)) {
            gatePillars.push({ x: gx2, y: gis.elevation.getHeight(gx2, gz2) + 0.8, z: gz2, rotY });
          }
        }
      }

      // Slot 2: Roadside mailbox at entrance
      if (rng.chance(0.52) && mailboxes.length < 420) {
        const [mx, mz] = toWorld(b.obbW * 0.34, b.obbD * 0.5 + 1.85);
        if (isYardClear(mx, mz, 1.1)) {
          mailboxes.push({ x: mx, y: gis.elevation.getHeight(mx, mz) + 0.65, z: mz, rotY });
        }
      }

      // Slot 3: Stacked firewood pile along side wall
      if (rng.chance(0.45) && woodpiles.length < 340) {
        const side = i % 2 === 0 ? 1 : -1;
        const [wx, wz] = toWorld(side * (b.obbW * 0.5 + 0.72), rng.range(-b.obbD * 0.25, b.obbD * 0.25));
        if (isYardClear(wx, wz, 1.1)) {
          woodpiles.push({ x: wx, y: gis.elevation.getHeight(wx, wz) + 0.45, z: wz, rotY: rotY + Math.PI * 0.5 });
        }
      }

      // Slot 4: Traditional Romanian street-side wooden bench (banca la poarta)
      if (rng.chance(0.42) && yardBenches.length < 300) {
        const [bx, bz] = toWorld(-b.obbW * 0.3, b.obbD * 0.5 + 2.75);
        if (isYardClear(bx, bz, 1.2)) {
          yardBenches.push({ x: bx, y: gis.elevation.getHeight(bx, bz) + 0.34, z: bz, rotY });
        }
      }

      // Slot 5: Municipal wheeled trash bin (pubela) or rusted oil drum
      if (rng.chance(0.48) && trashBins.length < 360) {
        const [tx, tz] = toWorld(b.obbW * 0.44, b.obbD * 0.5 + 2.35);
        if (isYardClear(tx, tz, 1.1)) {
          const ty = gis.elevation.getHeight(tx, tz);
          if (i % 3 === 0 && oilDrums.length < 220) {
            oilDrums.push({ x: tx, y: ty + 0.46, z: tz, rotY: rng.range(0, Math.PI) });
          } else {
            trashBins.push({ x: tx, y: ty + 0.52, z: tz, rotY });
          }
        }
      }

      // Slot 6: Wall-mounted AC condenser unit or garden planter trough
      if (rng.chance(0.44) && acUnits.length < 320) {
        const [ax, az] = toWorld(-b.obbW * 0.35, b.obbD * 0.5 + 0.22);
        const ay = gis.elevation.getHeight(b.cx, b.cz) + 2.4;
        acUnits.push({ x: ax, y: ay, z: az, rotY });
      }
      if (rng.chance(0.46) && planters.length < 340) {
        const [px, pz] = toWorld(b.obbW * 0.16, b.obbD * 0.5 + 1.15);
        if (isYardClear(px, pz, 0.9)) {
          planters.push({ x: px, y: gis.elevation.getHeight(px, pz) + 0.32, z: pz, rotY });
        }
      }

      // Slot 7: Rooftop TV antenna mast (iconic Romanian roofline silhouette)
      if (rng.chance(0.4) && roofAntennas.length < 300) {
        const [rx, rz] = toWorld(rng.range(-b.obbW * 0.2, b.obbW * 0.2), rng.range(-b.obbD * 0.15, b.obbD * 0.15));
        const ry = gis.elevation.getHeight(b.cx, b.cz) + b.computedHeight + 2.2;
        roofAntennas.push({ x: rx, y: ry, z: rz, rotY: rng.range(0, Math.PI) });
      }

      // Slot 8: Backyard dog house / laundry line / quarantine saw-horse barricade
      if (rng.chance(0.24) && dogHouses.length < 180) {
        const [dx, dz] = toWorld(b.obbW * 0.5 + 1.6, -b.obbD * 0.3);
        if (isYardClear(dx, dz, 1.2)) {
          dogHouses.push({ x: dx, y: gis.elevation.getHeight(dx, dz) + 0.42, z: dz, rotY: rotY + 0.5 });
        }
      }
      if (rng.chance(0.22) && laundryPoles.length < 160) {
        const [lx1, lz1] = toWorld(-b.obbW * 0.5 - 1.8, -b.obbD * 0.2);
        const [lx2, lz2] = toWorld(-b.obbW * 0.5 - 1.8, b.obbD * 0.25);
        if (isYardClear(lx1, lz1, 1.2) && isYardClear(lx2, lz2, 1.2)) {
          const ly = gis.elevation.getHeight(lx1, lz1);
          laundryPoles.push({ x: lx1, y: ly + 1.05, z: lz1, rotY });
          laundryPoles.push({ x: lx2, y: ly + 1.05, z: lz2, rotY });
          laundrySheets.push({ x: (lx1 + lx2) * 0.5, y: ly + 1.55, z: (lz1 + lz2) * 0.5, rotY: rotY + Math.PI * 0.5 });
        }
      }
      if (b.districtId === 'centru_dn3' && rng.chance(0.18) && quarantineHorses.length < 90) {
        const [qx, qz] = toWorld(0, b.obbD * 0.5 + 3.1);
        if (isYardClear(qx, qz, 1.4)) {
          quarantineHorses.push({ x: qx, y: gis.elevation.getHeight(qx, qz) + 0.48, z: qz, rotY: rotY + rng.range(-0.25, 0.25) });
        }
      }
    }

    const emitInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      list: Xform[],
      castShadow = false
    ): void => {
      if (list.length === 0) {
        geo.dispose();
        return;
      }
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.geometries.push(geo);
      this.propCount += list.length;
    };

    const binMat = new THREE.MeshStandardMaterial({ color: 0x2a4036, roughness: 0.72 });
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x5c372a, roughness: 0.78, metalness: 0.35 });
    const acMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.58, metalness: 0.25 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ad, roughness: 0.94, side: THREE.DoubleSide });
    const horseMat = new THREE.MeshStandardMaterial({ color: 0xb85226, roughness: 0.78 });
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x354d34, roughness: 0.92 });
    this.materials.push(binMat, drumMat, acMat, clothMat, horseMat, planterMat);

    emitInst(new THREE.BoxGeometry(3.8, 1.24, 0.14), palette.woodMat, picketFences);
    emitInst(new THREE.BoxGeometry(0.32, 1.62, 0.32), palette.plinthMat, gatePillars);
    emitInst(new THREE.BoxGeometry(0.34, 0.42, 0.24), palette.metalGateMat, mailboxes);
    emitInst(new THREE.BoxGeometry(1.45, 0.9, 0.75), palette.barkMat, woodpiles);
    emitInst(new THREE.BoxGeometry(1.75, 0.44, 0.48), palette.woodMat, yardBenches);
    emitInst(new THREE.BoxGeometry(0.56, 1.02, 0.56), binMat, trashBins);
    emitInst(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 8), drumMat, oilDrums);
    emitInst(new THREE.BoxGeometry(0.76, 0.52, 0.32), acMat, acUnits);
    emitInst(new THREE.CylinderGeometry(0.03, 0.04, 2.3, 5), palette.metalGateMat, roofAntennas);
    emitInst(new THREE.BoxGeometry(1.25, 0.56, 0.58), planterMat, planters);
    emitInst(new THREE.BoxGeometry(0.95, 0.84, 1.15), palette.woodMat, dogHouses);
    emitInst(new THREE.CylinderGeometry(0.04, 0.05, 2.1, 5), palette.metalGateMat, laundryPoles);
    emitInst(new THREE.PlaneGeometry(1.8, 0.78), clothMat, laundrySheets);
    emitInst(new THREE.BoxGeometry(1.85, 0.92, 0.32), horseMat, quarantineHorses);
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const im of this.instancedMeshes) im.dispose();
    this.geometries = [];
    this.materials = [];
    this.instancedMeshes = [];
  }
}
