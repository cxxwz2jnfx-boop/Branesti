import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { createSignTexture, type StylizedPalette } from '../materials/StylizedPalette';
import type { CollisionSystem } from './CollisionSystem';
import { buildDaciaLoganSedan } from './DaciaLoganBuilder';

export interface CordonGate {
  id: 'cordon_vest' | 'cordon_est';
  x: number;
  y: number;
  z: number;
  barrierArm: THREE.Object3D;
  strobeRed: THREE.MeshBasicMaterial;
  strobeBlue: THREE.MeshBasicMaterial;
  strobeLight: THREE.PointLight;
  broken: boolean;
}

/**
 * Quarantine Cordon Checkpoints at DN3 West & East boundaries:
 * Jersey blocks, barrier arm, floodlight masts, stylized Police vans with strobes, tents, STOP - CARANTINA boards.
 */
export class CordonBuilder {
  public readonly group = new THREE.Group();
  public readonly gates: CordonGate[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem) {
    this.group.name = 'QuarantineCordon';
    this.buildCheckpoint('cordon_vest', gis, palette, collision);
    this.buildCheckpoint('cordon_est', gis, palette, collision);
  }

  private buildCheckpoint(
    id: 'cordon_vest' | 'cordon_est',
    gis: BranestiGIS,
    palette: StylizedPalette,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark(id);
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);

    // Concrete jersey blocks flanking the roadway
    const jerseyGeo = new THREE.BoxGeometry(2.4, 1.1, 0.75);
    this.geometries.push(jerseyGeo);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const j = new THREE.Mesh(jerseyGeo, palette.concreteFenceMat);
        j.position.set(side * (6.2 + k * 2.5), 0.55, 0);
        j.castShadow = true;
        g.add(j);
      }
    }

    // Center checkpoint barrier arm (breakable / bypassable with IF 07 BRN once all 7 Clues collected)
    const armPivot = new THREE.Group();
    armPivot.position.set(-5.2, 1.15, 0);
    const armGeo = new THREE.BoxGeometry(10.2, 0.16, 0.16);
    const armMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.6 });
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(5.1, 0, 0);
    armPivot.add(arm);
    g.add(armPivot);
    this.geometries.push(armGeo);
    this.materials.push(armMat);

    // Stylized Police van parked beside the cordon
    const van = this.buildPoliceVan(palette);
    van.root.position.set(8.2, 0, -4.5);
    van.root.rotation.y = 0.25;
    g.add(van.root);

    // Command tent
    const tentGeo = new THREE.BoxGeometry(4.5, 2.8, 3.6);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x2a394a, roughness: 0.92 });
    const tent = new THREE.Mesh(tentGeo, tentMat);
    tent.position.set(-9.5, 1.4, -3.8);
    tent.castShadow = true;
    g.add(tent);
    this.geometries.push(tentGeo);
    this.materials.push(tentMat);

    // STOP - CARANTINA warning board
    const signTex = createSignTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = '#c92a2a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 44px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText(RO.SIGNS.STOP_CARANTINA, w / 2, h * 0.42);
      ctx.font = '700 26px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText('ZONA BRĂNEȘTI — CONTROL OBLIGATORIU', w / 2, h * 0.76);
    });
    this.textures.push(signTex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signGeo = new THREE.BoxGeometry(4.2, 1.35, 0.12);
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(-7.6, 2.8, 1.2);
    g.add(sign);
    this.geometries.push(signGeo);
    this.materials.push(signMat);

    // Floodlight mast
    const mastGeo = new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6);
    const mast = new THREE.Mesh(mastGeo, palette.metalGateMat);
    mast.position.set(7.2, 3.6, 1.4);
    g.add(mast);
    this.geometries.push(mastGeo);

    collision.addBox(`cordon_tent_${id}`, lm.x - 12, lm.x - 6, gy, gy + 3, lm.z - 6, lm.z - 1, 'exterior');
    collision.addBox(`cordon_van_${id}`, lm.x + 6, lm.x + 11, gy, gy + 3, lm.z - 7, lm.z - 2, 'exterior');

    this.gates.push({
      id,
      x: lm.x,
      y: gy,
      z: lm.z,
      barrierArm: armPivot,
      strobeRed: van.strobeRed,
      strobeBlue: van.strobeBlue,
      strobeLight: van.strobeLight,
      broken: false,
    });
  }

  public buildPoliceVan(_palette: StylizedPalette): {
    root: THREE.Group;
    strobeRed: THREE.MeshBasicMaterial;
    strobeBlue: THREE.MeshBasicMaterial;
    strobeLight: THREE.PointLight;
  } {
    const built = buildDaciaLoganSedan({ police: true, plateText: 'MAI 42198', withPoliceLight: true });
    for (const d of built.disposables) {
      if (d instanceof THREE.BufferGeometry) this.geometries.push(d);
      else if (d instanceof THREE.Material) this.materials.push(d);
      else if (d instanceof THREE.Texture) this.textures.push(d);
    }
    return {
      root: built.root,
      strobeRed: built.strobeRed!,
      strobeBlue: built.strobeBlue!,
      strobeLight: built.strobeLight!,
    };
  }

  public update(timeSec: number, playerX: number, playerZ: number): void {
    const phase = Math.floor(timeSec * 6.0) % 2 === 0;
    for (const gate of this.gates) {
      gate.strobeRed.color.setHex(phase ? PALETTE.strobeRed : 0x36080c);
      gate.strobeBlue.color.setHex(!phase ? PALETTE.strobeBlue : 0x0b163b);

      const d = Math.hypot(playerX - gate.x, playerZ - gate.z);
      if (d < 120) {
        gate.strobeLight.color.setHex(phase ? PALETTE.strobeRed : PALETTE.strobeBlue);
        gate.strobeLight.intensity = 22;
      } else {
        gate.strobeLight.intensity = 0;
      }
      if (gate.broken) {
        gate.barrierArm.rotation.z += (1.1 - gate.barrierArm.rotation.z) * 0.1;
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries = [];
    this.materials = [];
    this.textures = [];
  }
}
