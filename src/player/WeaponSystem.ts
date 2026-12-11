import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { UpgradeSystem } from '../gameplay/UpgradeSystem';
import type { InventorySystem } from './InventorySystem';

export type ActiveWeaponId = 'none' | 'pistol_9mm' | 'pusca_pompa' | 'pusca_ar';

export interface SerializedWeapons {
  equipped: ActiveWeaponId;
  pistolMag: number;
  shotgunMag?: number;
  arMag: number;
}

export interface ShotResult {
  fired: boolean;
  weapon: ActiveWeaponId;
  damage: number;
  range: number;
  spreadRad: number;
  noiseRange: number;
}

/**
 * First-person 3D firearms controller (9mm Pistol, 12G Pump Shotgun, and 5.56 AR).
 * Uses emissive muzzle-flash geometry with no extra dynamic point lights,
 * supports Lv 1-5 upgrades, and tints sleeves/gloves from the player profile.
 */
export class WeaponSystem {
  public readonly root = new THREE.Group();
  public equipped: ActiveWeaponId = 'none';
  public pistolMag = 12;
  public shotgunMag = 6;
  public arMag = 24;
  public damagePerkMult = 1.0;

  private pistolMesh: THREE.Group;
  private pistolSlide!: THREE.Mesh;
  private shotgunMesh: THREE.Group;
  private shotgunPump!: THREE.Group;
  private arMesh: THREE.Group;
  private pistolFlash: THREE.Mesh;
  private shotgunFlash: THREE.Mesh;
  private arFlash: THREE.Mesh;
  private sleeveMat = new THREE.MeshStandardMaterial({ color: 0x354836, roughness: 0.9 });
  private gloveMat = new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.78 });

  private fireCooldown = 0;
  private reloadTimer = 0;
  private recoilKick = 0;
  private recoilVel = 0;
  private recoilRoll = 0;
  private adsBlend = 0;
  private pumpCycle = 0;
  private flashTimer = 0;
  private bobPhase = 0;
  public pendingCameraPitchKick = 0;

  constructor(
    camera: THREE.PerspectiveCamera,
    private inventory: InventorySystem,
    private upgrades: UpgradeSystem,
    private bus: EventBus
  ) {
    this.pistolMesh = this.buildPistol3D();
    this.shotgunMesh = this.buildShotgun3D();
    this.arMesh = this.buildAr3D();

    const flashGeo = new THREE.OctahedronGeometry(0.065, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd26a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.pistolFlash = new THREE.Mesh(flashGeo, flashMat);
    this.pistolFlash.position.set(0, 0.045, -0.25);
    this.pistolFlash.visible = false;
    this.pistolMesh.add(this.pistolFlash);

    this.shotgunFlash = new THREE.Mesh(flashGeo, flashMat);
    this.shotgunFlash.position.set(0, 0.04, -0.68);
    this.shotgunFlash.scale.set(2.1, 2.1, 2.8);
    this.shotgunFlash.visible = false;
    this.shotgunMesh.add(this.shotgunFlash);

    this.arFlash = new THREE.Mesh(flashGeo, flashMat);
    this.arFlash.position.set(0, 0.03, -0.62);
    this.arFlash.scale.set(1.4, 1.4, 2.2);
    this.arFlash.visible = false;
    this.arMesh.add(this.arFlash);

    this.pistolMesh.visible = false;
    this.shotgunMesh.visible = false;
    this.arMesh.visible = false;
    this.root.add(this.pistolMesh, this.shotgunMesh, this.arMesh);
    camera.add(this.root);
  }

  public getMaxMag(w: ActiveWeaponId): number {
    if (w === 'pistol_9mm') return 12 + (this.upgrades.levels.pistol - 1) * 2;
    if (w === 'pusca_pompa') return 6 + (this.upgrades.levels.shotgun - 1);
    if (w === 'pusca_ar') return 24 + (this.upgrades.levels.ar - 1) * 4;
    return 0;
  }

  public getCurrentMag(): number {
    if (this.equipped === 'pistol_9mm') return this.pistolMag;
    if (this.equipped === 'pusca_pompa') return this.shotgunMag;
    if (this.equipped === 'pusca_ar') return this.arMag;
    return 0;
  }

  public getReserveAmmo(): number {
    if (this.equipped === 'pistol_9mm') return this.inventory.countItem('munitie_9mm');
    if (this.equipped === 'pusca_pompa') return this.inventory.countItem('munitie_12g');
    if (this.equipped === 'pusca_ar') return this.inventory.countItem('munitie_ar');
    return 0;
  }

  public get isReloading(): boolean {
    return this.reloadTimer > 0;
  }

  public reset(): void {
    this.equipped = 'none';
    this.pistolMag = 12;
    this.shotgunMag = 6;
    this.arMag = 24;
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.recoilKick = 0;
    this.pumpCycle = 0;
    this.flashTimer = 0;
    this.syncVisibility(true);
  }

  public applyCharacterColors(jacketHex: number, gloveHex: number): void {
    this.sleeveMat.color.setHex(jacketHex);
    this.gloveMat.color.setHex(gloveHex);
  }

  public equip(weapon: ActiveWeaponId, forceOn = false): void {
    if (weapon !== 'none' && !this.inventory.hasItem(weapon)) {
      this.bus.emit('toast', { text: 'Nu ai inca aceasta arma in rucsac!', kind: 'warn' });
      return;
    }
    if (this.equipped === weapon && !forceOn) {
      this.equipped = 'none';
    } else {
      this.equipped = weapon;
      this.reloadTimer = 0;
      this.bus.emit('sfxTrigger', { id: 'flashlight_click', volume: 0.45 });
    }
    this.syncVisibility(true);
  }

  public cycleWeapon(): void {
    const owned: ActiveWeaponId[] = ['none'];
    if (this.inventory.hasItem('pistol_9mm')) owned.push('pistol_9mm');
    if (this.inventory.hasItem('pusca_pompa')) owned.push('pusca_pompa');
    if (this.inventory.hasItem('pusca_ar')) owned.push('pusca_ar');
    if (owned.length === 1) {
      this.bus.emit('toast', {
        text: 'Nu ai arme inca! Cauta Pistolul 9 mm (Halta), Pusca 12G (Cantonul Silvic) sau Rastelul Postului de Politie!',
        kind: 'info',
      });
      return;
    }
    const idx = owned.indexOf(this.equipped);
    this.equipped = owned[(idx + 1) % owned.length];
    this.reloadTimer = 0;
    this.bus.emit('sfxTrigger', { id: 'flashlight_click', volume: 0.5 });
    this.syncVisibility(true);
  }

  public tryReload(): boolean {
    if (this.equipped === 'none' || this.reloadTimer > 0) return false;
    const maxMag = this.getMaxMag(this.equipped);
    const curMag = this.getCurrentMag();
    if (curMag >= maxMag) return false;

    const ammoItem =
      this.equipped === 'pistol_9mm'
        ? 'munitie_9mm'
        : this.equipped === 'pusca_pompa'
        ? 'munitie_12g'
        : 'munitie_ar';
    const available = this.inventory.countItem(ammoItem);
    if (available <= 0) {
      this.bus.emit('sfxTrigger', { id: 'gun_empty', volume: 0.55 });
      this.bus.emit('toast', { text: 'Fara munitie in rucsac pentru arma activa!', kind: 'warn' });
      return false;
    }

    const needed = Math.min(maxMag - curMag, available);
    if (this.inventory.consumeItem(ammoItem, needed)) {
      if (this.equipped === 'pistol_9mm') this.pistolMag += needed;
      else if (this.equipped === 'pusca_pompa') this.shotgunMag += needed;
      else this.arMag += needed;
      this.reloadTimer = this.equipped === 'pistol_9mm' ? 0.95 : this.equipped === 'pusca_pompa' ? 1.35 : 1.25;
      this.bus.emit('sfxTrigger', { id: 'gun_reload', volume: 0.72 });
      return true;
    }
    return false;
  }

  public tryFire(isAutoHeld: boolean): ShotResult {
    const emptyRes: ShotResult = { fired: false, weapon: this.equipped, damage: 0, range: 0, spreadRad: 0, noiseRange: 0 };
    if (this.equipped === 'none' || this.fireCooldown > 0 || this.reloadTimer > 0) return emptyRes;
    if ((this.equipped === 'pistol_9mm' || this.equipped === 'pusca_pompa') && isAutoHeld) return emptyRes;

    const cur = this.getCurrentMag();
    if (cur <= 0) {
      if (!isAutoHeld) {
        this.bus.emit('sfxTrigger', { id: 'gun_empty', volume: 0.55 });
        this.tryReload();
      }
      return emptyRes;
    }

    if (this.equipped === 'pistol_9mm') {
      this.pistolMag--;
      const lv = this.upgrades.levels.pistol;
      this.fireCooldown = Math.max(0.18, 0.28 - (lv - 1) * 0.02);
      const kick = Math.max(0.5, 0.85 - (lv - 1) * 0.07);
      this.recoilVel += kick * 9.5;
      this.recoilRoll = (Math.random() - 0.5) * 0.14;
      this.pendingCameraPitchKick += 0.024 * (1 - this.adsBlend * 0.35);
      this.flashTimer = 0.055;
      this.bus.emit('sfxTrigger', { id: 'gun_pistol', volume: 0.78 });
      return {
        fired: true,
        weapon: 'pistol_9mm',
        damage: Math.round(34 * (1 + (lv - 1) * 0.22) * this.damagePerkMult),
        range: 64,
        spreadRad: this.adsBlend > 0.5 ? 0.01 : 0.028,
        noiseRange: 52,
      };
    }

    if (this.equipped === 'pusca_pompa') {
      this.shotgunMag--;
      const lv = this.upgrades.levels.shotgun;
      this.fireCooldown = Math.max(0.58, 0.78 - (lv - 1) * 0.045);
      this.recoilVel += 15.5;
      this.recoilRoll = (Math.random() - 0.5) * 0.22;
      this.pendingCameraPitchKick += 0.058 * (1 - this.adsBlend * 0.3);
      this.pumpCycle = 0.52;
      this.flashTimer = 0.075;
      this.bus.emit('sfxTrigger', { id: 'gun_shotgun', volume: 0.88 });
      return {
        fired: true,
        weapon: 'pusca_pompa',
        damage: Math.round(90 * (1 + (lv - 1) * 0.2) * this.damagePerkMult),
        range: 34,
        spreadRad: 0.088,
        noiseRange: 74,
      };
    }

    this.arMag--;
    const lv = this.upgrades.levels.ar;
    this.fireCooldown = Math.max(0.085, 0.12 - (lv - 1) * 0.008);
    const arKick = Math.max(0.4, 0.62 - (lv - 1) * 0.05);
    this.recoilVel += arKick * 8.2;
    this.recoilRoll = (Math.random() - 0.5) * 0.11;
    this.pendingCameraPitchKick += 0.019 * (1 - this.adsBlend * 0.4);
    this.flashTimer = 0.05;
    this.bus.emit('sfxTrigger', { id: 'gun_ar', volume: 0.8 });
    return {
      fired: true,
      weapon: 'pusca_ar',
      damage: Math.round(30 * (1 + (lv - 1) * 0.2) * this.damagePerkMult),
      range: 88,
      spreadRad: this.adsBlend > 0.5 ? 0.012 : 0.034,
      noiseRange: 68,
    };
  }

  public update(dt: number, moveSpeed: number, canShow: boolean, isAiming = false): void {
    if (this.equipped !== 'none' && !this.inventory.hasItem(this.equipped)) {
      this.equipped = 'none';
    }
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.reloadTimer = Math.max(0, this.reloadTimer - dt);

    // Critically damped spring recoil for snappy punchy gun feel
    const springForce = -110 * this.recoilKick - 16 * this.recoilVel;
    this.recoilVel += springForce * dt;
    this.recoilKick = Math.max(0, Math.min(1.4, this.recoilKick + this.recoilVel * dt));
    this.recoilRoll *= Math.max(0, 1 - dt * 12);

    const targetAds = canShow && isAiming && this.reloadTimer <= 0 ? 1 : 0;
    this.adsBlend += (targetAds - this.adsBlend) * Math.min(1, dt * 13);

    this.pumpCycle = Math.max(0, this.pumpCycle - dt);
    this.flashTimer = Math.max(0, this.flashTimer - dt);

    this.syncVisibility(canShow);
    if (!canShow || this.equipped === 'none') return;

    this.bobPhase += dt * (moveSpeed > 0.25 ? 7.8 : 1.7);
    const swayMult = 1 - this.adsBlend * 0.72;
    const swayX = Math.sin(this.bobPhase * 0.5) * (moveSpeed > 0.25 ? 0.01 : 0.0025) * swayMult;
    const swayY = Math.abs(Math.cos(this.bobPhase)) * (moveSpeed > 0.25 ? 0.01 : 0.002) * swayMult;
    const reloadDip = this.reloadTimer > 0 ? Math.sin(this.reloadTimer * 3.1) * 0.14 : 0;

    if (this.equipped === 'pistol_9mm') {
      // Slide blowback during recoil
      this.pistolSlide.position.z = -0.05 + Math.min(0.055, this.recoilKick * 0.065);
      this.pistolMesh.position.set(
        THREE.MathUtils.lerp(0.18, 0.0, this.adsBlend) + swayX,
        THREE.MathUtils.lerp(-0.145, -0.082, this.adsBlend) - swayY - reloadDip + this.recoilKick * 0.018,
        THREE.MathUtils.lerp(-0.34, -0.28, this.adsBlend) + this.recoilKick * 0.068
      );
      this.pistolMesh.rotation.set(
        this.recoilKick * 0.34 - reloadDip * 1.4,
        THREE.MathUtils.lerp(-0.05, 0.0, this.adsBlend),
        reloadDip * 0.8 + this.recoilRoll
      );
      this.pistolFlash.visible = this.flashTimer > 0;
      if (this.pistolFlash.visible) this.pistolFlash.rotation.z += 1.7;
    } else if (this.equipped === 'pusca_pompa') {
      const pumpPull = this.pumpCycle > 0 && this.pumpCycle < 0.28 ? Math.sin((this.pumpCycle / 0.28) * Math.PI) * 0.1 : 0;
      this.shotgunPump.position.z = -0.34 + pumpPull;
      this.shotgunMesh.position.set(
        THREE.MathUtils.lerp(0.2, 0.0, this.adsBlend) + swayX,
        THREE.MathUtils.lerp(-0.16, -0.088, this.adsBlend) - swayY - reloadDip + this.recoilKick * 0.025,
        THREE.MathUtils.lerp(-0.4, -0.33, this.adsBlend) + this.recoilKick * 0.1
      );
      this.shotgunMesh.rotation.set(
        this.recoilKick * 0.3 - reloadDip * 1.15,
        THREE.MathUtils.lerp(-0.04, 0.0, this.adsBlend),
        reloadDip * 0.55 + this.recoilRoll
      );
      this.shotgunFlash.visible = this.flashTimer > 0;
      if (this.shotgunFlash.visible) this.shotgunFlash.rotation.z += 2.3;
    } else if (this.equipped === 'pusca_ar') {
      this.arMesh.position.set(
        THREE.MathUtils.lerp(0.19, 0.0, this.adsBlend) + swayX,
        THREE.MathUtils.lerp(-0.15, -0.095, this.adsBlend) - swayY - reloadDip + this.recoilKick * 0.015,
        THREE.MathUtils.lerp(-0.39, -0.31, this.adsBlend) + this.recoilKick * 0.06
      );
      this.arMesh.rotation.set(
        this.recoilKick * 0.2 - reloadDip * 1.2,
        THREE.MathUtils.lerp(-0.04, 0.0, this.adsBlend),
        reloadDip * 0.65 + this.recoilRoll
      );
      this.arFlash.visible = this.flashTimer > 0;
      if (this.arFlash.visible) this.arFlash.rotation.z += 2.1;
    }
  }

  private syncVisibility(canShow: boolean): void {
    this.root.visible = canShow && this.equipped !== 'none';
    this.pistolMesh.visible = canShow && this.equipped === 'pistol_9mm';
    this.shotgunMesh.visible = canShow && this.equipped === 'pusca_pompa';
    this.arMesh.visible = canShow && this.equipped === 'pusca_ar';
    if (!canShow) {
      this.pistolFlash.visible = false;
      this.shotgunFlash.visible = false;
      this.arFlash.visible = false;
    }
  }

  private buildPistol3D(): THREE.Group {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.3, metalness: 0.85 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0x8b98a8, roughness: 0.22, metalness: 0.92 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.88, metalness: 0.08 });
    const frontSightMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });
    const rearSightMat = new THREE.MeshBasicMaterial({ color: 0x52ff9a });

    this.pistolSlide = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.22), metal);
    this.pistolSlide.position.set(0, 0.042, -0.05);
    const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.046), chrome);
    ejectionPort.position.set(0.002, 0.048, -0.04);
    this.pistolSlide.add(ejectionPort);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.195), gripMat);
    frame.position.set(0, 0.015, -0.042);
    const railUnder = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, 0.075), metal);
    railUnder.position.set(0, 0.004, -0.11);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.055, 10), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.042, -0.168);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.115, 0.05), gripMat);
    grip.position.set(0, -0.044, 0.026);
    grip.rotation.x = 0.24;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.014, 0.054), metal);
    magBase.position.set(0, -0.1, 0.04);
    magBase.rotation.x = 0.24;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.028, 0.048), gripMat);
    guard.position.set(0, -0.012, -0.024);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.008, 0.008), frontSightMat);
    frontSight.position.set(0, 0.065, -0.148);
    const rearSightL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, 0.006), rearSightMat);
    rearSightL.position.set(-0.01, 0.064, 0.046);
    const rearSightR = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, 0.006), rearSightMat);
    rearSightR.position.set(0.01, 0.064, 0.046);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), this.gloveMat);
    hand.scale.set(0.85, 1.05, 1.1);
    hand.position.set(0.004, -0.042, 0.028);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.22, 10), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.018, -0.082, 0.145);
    g.add(this.pistolSlide, frame, railUnder, barrel, grip, magBase, guard, frontSight, rearSightL, rearSightR, hand, arm);
    return g;
  }

  private buildShotgun3D(): THREE.Group {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.28, metalness: 0.88 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b5, roughness: 0.22, metalness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.62, metalness: 0.06 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.92 });
    const sightMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });

    // Sculpted receiver with chrome ejection bolt & top picatinny strip
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.064, 0.25), steelMat);
    receiver.position.set(0, 0.024, -0.06);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.075), chromeMat);
    bolt.position.set(0.003, 0.034, -0.065);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.2), steelMat);
    topRail.position.set(0, 0.059, -0.06);

    // Long blued steel barrel + tubular underbarrel magazine + front clamp
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0145, 0.58, 12), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.044, -0.45);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.46, 12), steelMat);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.014, -0.39);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.048, 0.022), steelMat);
    clamp.position.set(0, 0.029, -0.59);

    // Ribbed sliding walnut pump forend + left support hand gripping it
    this.shotgunPump = new THREE.Group();
    this.shotgunPump.position.set(0, 0.012, -0.34);
    const pumpCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.19, 12), woodMat);
    pumpCore.rotation.x = Math.PI / 2;
    this.shotgunPump.add(pumpCore);
    for (let r = -3; r <= 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0022, 6, 12), padMat);
      rib.position.z = r * 0.022;
      this.shotgunPump.add(rib);
    }
    const leftSupportHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.gloveMat);
    leftSupportHand.scale.set(0.95, 0.85, 1.25);
    leftSupportHand.position.set(-0.012, -0.022, 0.01);
    const leftForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 10), this.sleeveMat);
    leftForearm.position.set(-0.085, -0.095, 0.12);
    leftForearm.rotation.set(1.15, 0.35, -0.2);
    this.shotgunPump.add(leftSupportHand, leftForearm);

    // Sculpted walnut stock + curved grip wrist + recoil buttpad
    const gripWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.12, 8), woodMat);
    gripWrist.position.set(0, -0.016, 0.08);
    gripWrist.rotation.x = 1.05;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.088, 0.22), woodMat);
    stock.position.set(0, -0.03, 0.18);
    stock.rotation.x = 0.12;
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.058), steelMat);
    triggerGuard.position.set(0, -0.018, 0.015);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), sightMat);
    bead.position.set(0, 0.062, -0.72);

    // Gloved trigger hand & sleeve
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), this.gloveMat);
    hand.scale.set(0.88, 1.0, 1.15);
    hand.position.set(0.006, -0.035, 0.06);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.24, 10), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.024, -0.085, 0.18);

    g.add(receiver, bolt, topRail, barrel, magTube, clamp, this.shotgunPump, gripWrist, stock, triggerGuard, bead, hand, arm);
    return g;
  }

  private buildAr3D(): THREE.Group {
    const g = new THREE.Group();
    const gunmetal = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.32, metalness: 0.8 });
    const polyMat = new THREE.MeshStandardMaterial({ color: 0x151920, roughness: 0.82, metalness: 0.18 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1c2129, roughness: 0.26, metalness: 0.9 });
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x52ff9a });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.068, 0.28), gunmetal);
    receiver.position.set(0, 0.02, -0.08);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.48), barrelMat);
    topRail.position.set(0, 0.057, -0.2);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.052, 0.26), polyMat);
    handguard.position.set(0, 0.024, -0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.011, 0.26, 12), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.54);
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.05, 10), gunmetal);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.028, -0.66);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.155, 0.056), polyMat);
    mag.position.set(0, -0.075, -0.15);
    mag.rotation.x = -0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.046), polyMat);
    grip.position.set(0, -0.06, 0.02);
    grip.rotation.x = 0.28;
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), gunmetal);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.026, 0.13);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.14), polyMat);
    stock.position.set(0, 0.005, 0.18);

    // Open-frame holographic red-dot reflex optic (see-through housing + glowing reticle dot)
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.072), gunmetal);
    opticBase.position.set(0, 0.066, -0.11);
    const opticWallL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.034, 0.064), gunmetal);
    opticWallL.position.set(-0.018, 0.086, -0.11);
    const opticWallR = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.034, 0.064), gunmetal);
    opticWallR.position.set(0.018, 0.086, -0.11);
    const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.005, 0.064), gunmetal);
    opticTop.position.set(0, 0.104, -0.11);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), dotMat);
    dot.position.set(0, 0.086, -0.11);

    // Gloved trigger hand + left support hand gripping handguard
    const arHand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), this.gloveMat);
    arHand.scale.set(0.88, 1.0, 1.15);
    arHand.position.set(0.004, -0.055, 0.025);
    const arArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.24, 10), this.sleeveMat);
    arArm.rotation.x = Math.PI / 2;
    arArm.position.set(0.022, -0.095, 0.155);
    const leftSupportHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.gloveMat);
    leftSupportHand.scale.set(0.95, 0.85, 1.25);
    leftSupportHand.position.set(-0.015, -0.006, -0.34);
    const leftForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 10), this.sleeveMat);
    leftForearm.position.set(-0.09, -0.082, -0.22);
    leftForearm.rotation.set(1.15, 0.35, -0.2);

    g.add(
      receiver, topRail, handguard, barrel, flashHider, mag, grip, bufferTube, stock,
      opticBase, opticWallL, opticWallR, opticTop, dot, arHand, arArm, leftSupportHand, leftForearm
    );
    return g;
  }

  public serialize(): SerializedWeapons {
    return {
      equipped: this.equipped,
      pistolMag: this.pistolMag,
      shotgunMag: this.shotgunMag,
      arMag: this.arMag,
    };
  }

  public deserialize(data?: Partial<SerializedWeapons>): void {
    this.equipped = data?.equipped ?? 'none';
    this.pistolMag = Math.max(0, data?.pistolMag ?? 12);
    this.shotgunMag = Math.max(0, data?.shotgunMag ?? 6);
    this.arMag = Math.max(0, data?.arMag ?? 24);
    this.syncVisibility(true);
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material.dispose();
      }
    });
  }
}
