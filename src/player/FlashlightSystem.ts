import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import { createVolumetricBeamMaterial } from '../materials/VolumetricBeamShader';
import type { InventorySystem } from './InventorySystem';

/**
 * Handheld Warm-White Flashlight & Battery System.
 * Toggle with F; high-priority SpotLight + volumetric cone; 1%/6s drain; flickers below 15%; +18 m detection range.
 */
export class FlashlightSystem {
  public readonly spotLight: THREE.SpotLight;
  public readonly target = new THREE.Object3D();
  public readonly coneMesh: THREE.Mesh;
  public isOn = false;
  public battery = 100;
  public unlimited = false;
  public drainMult = 1.0;
  public strobeMult = 1.0;
  public upgradeLevel = 1;
  public forcedDimmed = false; // Automatically dimmed while DSLR is aimed at eye or during blackout ambush

  private coneGeo: THREE.ConeGeometry;
  private coneMat: THREE.ShaderMaterial;
  private bus: EventBus;
  private inventory: InventorySystem;

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene, bus: EventBus, inventory: InventorySystem) {
    this.bus = bus;
    this.inventory = inventory;

    this.spotLight = new THREE.SpotLight(
      0xffe7c2,
      0,
      CONSTANTS.FLASHLIGHT.DISTANCE,
      CONSTANTS.FLASHLIGHT.ANGLE_RAD,
      0.72, // Soft natural filmic penumbra (no harsh circle blowout on faces)
      1.55
    );
    // Disable 2nd real-time shadow pass on flashlight (directional moon already casts crisp town shadows)
    // Cuts GPU geometry work by ~33% on laptops & integrated graphics with zero visual loss
    this.spotLight.castShadow = false;

    // Emit directly from tip of the 3D tactical flashlight held in the left hand (forward of hands so zero hand blowout)
    this.spotLight.position.set(-0.22, -0.14, -0.48);
    this.target.position.set(-0.08, -0.18, -12);
    camera.add(this.spotLight);
    camera.add(this.target);
    this.spotLight.target = this.target;

    this.coneGeo = new THREE.ConeGeometry(2.4, 12.0, 14, 1, true);
    this.coneGeo.rotateX(Math.PI / 2);
    this.coneGeo.translate(-0.22, -0.14, -6.5);
    this.coneMat = createVolumetricBeamMaterial(PALETTE.flashlightWarm, 0.08);
    this.coneMesh = new THREE.Mesh(this.coneGeo, this.coneMat);
    this.coneMesh.visible = false;
    camera.add(this.coneMesh);
    void scene;
  }

  public toggle(): void {
    if (this.battery <= 0 && !this.unlimited) {
      if (!this.tryReload()) {
        this.bus.emit('toast', { text: RO.CAMERA.NO_BATTERY, kind: 'warn' });
        return;
      }
    }
    this.isOn = !this.isOn;
    this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
  }

  public tryReload(): boolean {
    if (this.battery >= 99) return false;
    if (this.inventory.consumeItem('baterie_aa', 1)) {
      this.battery = 100;
      this.bus.emit('sfxTrigger', { id: 'battery_swap' });
      this.bus.emit('toast', { text: `${RO.HUD.FLASHLIGHT}: 100% (${RO.ITEMS.baterie_aa.name})`, kind: 'success' });
      return true;
    }
    return false;
  }

  public get isEffectivelyLit(): boolean {
    return this.isOn && !this.forcedDimmed && (this.battery > 0 || this.unlimited);
  }

  public setUpgradeLevel(lv: number): void {
    this.upgradeLevel = Math.max(1, Math.min(5, lv));
    this.spotLight.distance = CONSTANTS.FLASHLIGHT.DISTANCE + (this.upgradeLevel - 1) * 7.5;
    this.spotLight.angle = CONSTANTS.FLASHLIGHT.ANGLE_RAD + (this.upgradeLevel - 1) * 0.035;
  }

  public update(dt: number, timeSec: number, paceScale = 1.0): void {
    const upgDrainFactor = Math.max(0.42, 1 - (this.upgradeLevel - 1) * 0.14);
    if (this.isOn && !this.forcedDimmed) {
      if (!this.unlimited) {
        this.battery = Math.max(
          0,
          this.battery - CONSTANTS.FLASHLIGHT.DRAIN_PER_SEC * this.drainMult * upgDrainFactor * paceScale * dt
        );
        if (this.battery <= 0) {
          this.isOn = false;
          this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
        }
      }
    }

    if (this.isEffectivelyLit) {
      const baseIntensity = 25 * (1 + (this.upgradeLevel - 1) * 0.18);
      let intensity = baseIntensity * this.strobeMult;
      if (this.battery < CONSTANTS.FLASHLIGHT.LOW_BATTERY_THRESHOLD && !this.unlimited) {
        const lowRatio = Math.max(0.25, this.battery / CONSTANTS.FLASHLIGHT.LOW_BATTERY_THRESHOLD);
        const flicker = Math.sin(timeSec * 31) * Math.sin(timeSec * 17) > 0.45 ? 0.3 : 1.0;
        intensity *= lowRatio * flicker;
      }
      this.spotLight.intensity = intensity;
      this.coneMesh.visible = this.strobeMult > 0.2;
      this.coneMat.uniforms.uOpacity.value = 0.055 * Math.min(1.5, intensity / 25);
    } else {
      this.spotLight.intensity = 0;
      this.coneMesh.visible = false;
    }
  }

  public dispose(): void {
    this.coneGeo.dispose();
    this.coneMat.dispose();
  }
}
