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
  private shotgunMesh: THREE.Group;
  private shotgunPump!: THREE.Mesh;
  private arMesh: THREE.Group;
  private pistolFlash: THREE.Mesh;
  private shotgunFlash: THREE.Mesh;
  private arFlash: THREE.Mesh;
  private sleeveMat = new THREE.MeshStandardMaterial({ color: 0x354836, roughness: 0.9 });
  private gloveMat = new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.78 });

  private fireCooldown = 0;
  private reloadTimer = 0;
  private recoilKick = 0;
  private pumpCycle = 0;
  private flashTimer = 0;
  private bobPhase = 0;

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
      this.bus.emit('toast', { text: 'Nu ai încă această armă în rucsac!', kind: 'warn' });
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
        text: 'Nu ai arme încă! Caută Pistolul 9 mm (Halta), Pușca 12G (Cantonul Silvic) sau Rastelul Postului de Poliție!',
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
      this.bus.emit('toast', { text: 'Fără muniție în rucsac pentru arma activă!', kind: 'warn' });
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
      this.recoilKick = Math.min(1.0, this.recoilKick + Math.max(0.45, 0.78 - (lv - 1) * 0.08));
      this.flashTimer = 0.055;
      this.bus.emit('sfxTrigger', { id: 'gun_pistol', volume: 0.78 });
      return {
        fired: true,
        weapon: 'pistol_9mm',
        damage: Math.round(32 * (1 + (lv - 1) * 0.22) * this.damagePerkMult),
        range: 62,
        spreadRad: 0.028,
        noiseRange: 52,
      };
    }

    if (this.equipped === 'pusca_pompa') {
      this.shotgunMag--;
      const lv = this.upgrades.levels.shotgun;
      this.fireCooldown = Math.max(0.58, 0.78 - (lv - 1) * 0.045);
      this.recoilKick = 1.0;
      this.pumpCycle = 0.52;
      this.flashTimer = 0.075;
      this.bus.emit('sfxTrigger', { id: 'gun_shotgun', volume: 0.88 });
      return {
        fired: true,
        weapon: 'pusca_pompa',
        damage: Math.round(84 * (1 + (lv - 1) * 0.2) * this.damagePerkMult),
        range: 32,
        spreadRad: 0.095,
        noiseRange: 74,
      };
    }

    this.arMag--;
    const lv = this.upgrades.levels.ar;
    this.fireCooldown = Math.max(0.085, 0.12 - (lv - 1) * 0.008);
    this.recoilKick = Math.min(1.0, this.recoilKick + Math.max(0.32, 0.54 - (lv - 1) * 0.05));
    this.flashTimer = 0.05;
    this.bus.emit('sfxTrigger', { id: 'gun_ar', volume: 0.8 });
    return {
      fired: true,
      weapon: 'pusca_ar',
      damage: Math.round(28 * (1 + (lv - 1) * 0.2) * this.damagePerkMult),
      range: 85,
      spreadRad: 0.036,
      noiseRange: 68,
    };
  }

  public update(dt: number, moveSpeed: number, canShow: boolean): void {
    if (this.equipped !== 'none' && !this.inventory.hasItem(this.equipped)) {
      this.equipped = 'none';
    }
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.reloadTimer = Math.max(0, this.reloadTimer - dt);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 4.8);
    this.pumpCycle = Math.max(0, this.pumpCycle - dt);
    this.flashTimer = Math.max(0, this.flashTimer - dt);

    this.syncVisibility(canShow);
    if (!canShow || this.equipped === 'none') return;

    this.bobPhase += dt * (moveSpeed > 0.25 ? 7.8 : 1.7);
    const swayX = Math.sin(this.bobPhase * 0.5) * (moveSpeed > 0.25 ? 0.011 : 0.003);
    const swayY = Math.abs(Math.cos(this.bobPhase)) * (moveSpeed > 0.25 ? 0.011 : 0.002);
    const reloadDip = this.reloadTimer > 0 ? Math.sin(this.reloadTimer * 3.1) * 0.12 : 0;

    if (this.equipped === 'pistol_9mm') {
      this.pistolMesh.position.set(
        0.19 + swayX,
        -0.145 - swayY - reloadDip,
        -0.34 + this.recoilKick * 0.065
      );
      this.pistolMesh.rotation.set(
        this.recoilKick * 0.28 - reloadDip * 1.4,
        -0.06,
        reloadDip * 0.8
      );
      this.pistolFlash.visible = this.flashTimer > 0;
      if (this.pistolFlash.visible) this.pistolFlash.rotation.z += 1.7;
    } else if (this.equipped === 'pusca_pompa') {
      const pumpPull = this.pumpCycle > 0 && this.pumpCycle < 0.28 ? Math.sin((this.pumpCycle / 0.28) * Math.PI) * 0.095 : 0;
      this.shotgunPump.position.z = -0.34 + pumpPull;
      this.shotgunMesh.position.set(
        0.21 + swayX,
        -0.165 - swayY - reloadDip,
        -0.41 + this.recoilKick * 0.095
      );
      this.shotgunMesh.rotation.set(
        this.recoilKick * 0.26 - reloadDip * 1.15,
        -0.04,
        reloadDip * 0.55
      );
      this.shotgunFlash.visible = this.flashTimer > 0;
      if (this.shotgunFlash.visible) this.shotgunFlash.rotation.z += 2.3;
    } else if (this.equipped === 'pusca_ar') {
      this.arMesh.position.set(
        0.2 + swayX,
        -0.155 - swayY - reloadDip,
        -0.4 + this.recoilKick * 0.055
      );
      this.arMesh.rotation.set(
        this.recoilKick * 0.16 - reloadDip * 1.2,
        -0.05,
        reloadDip * 0.65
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
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.36, metalness: 0.78 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.85, metalness: 0.12 });
    const sightMat = new THREE.MeshBasicMaterial({ color: 0xff922b });

    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.22), metal);
    slide.position.set(0, 0.04, -0.05);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.19), gripMat);
    frame.position.set(0, 0.012, -0.04);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.042, -0.17);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.115, 0.052), gripMat);
    grip.position.set(0, -0.045, 0.025);
    grip.rotation.x = 0.22;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.046), gripMat);
    guard.position.set(0, -0.012, -0.025);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.008, 0.008), sightMat);
    frontSight.position.set(0, 0.066, -0.145);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.075, 0.068), this.gloveMat);
    hand.position.set(0.004, -0.042, 0.028);
    hand.rotation.x = 0.22;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.22, 10), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.015, -0.078, 0.145);
    g.add(slide, frame, barrel, grip, guard, frontSight, hand, arm);
    return g;
  }

  private buildShotgun3D(): THREE.Group {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.34, metalness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x623b22, roughness: 0.68, metalness: 0.06 });
    const brassMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    // Matte steel receiver & long barrel + tubular underbarrel magazine
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.068, 0.24), steelMat);
    receiver.position.set(0, 0.025, -0.06);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.56, 10), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.044, -0.44);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.44, 10), steelMat);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.014, -0.38);

    // Sliding walnut pump forend
    this.shotgunPump = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 10), woodMat);
    this.shotgunPump.rotation.x = Math.PI / 2;
    this.shotgunPump.position.set(0, 0.012, -0.34);

    // Classic sloped walnut stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.095, 0.24), woodMat);
    stock.position.set(0, -0.022, 0.14);
    stock.rotation.x = 0.14;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), brassMat);
    bead.position.set(0, 0.062, -0.7);

    // Gloved grip hand & sleeve
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.072, 0.068), this.gloveMat);
    hand.position.set(0.004, -0.036, 0.055);
    hand.rotation.x = 0.24;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.24, 10), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.02, -0.085, 0.175);

    g.add(receiver, barrel, magTube, this.shotgunPump, stock, bead, hand, arm);
    return g;
  }

  private buildAr3D(): THREE.Group {
    const g = new THREE.Group();
    const gunmetal = new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.38, metalness: 0.72 });
    const polyMat = new THREE.MeshStandardMaterial({ color: 0x161a21, roughness: 0.82, metalness: 0.18 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1d2129, roughness: 0.3, metalness: 0.88 });
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x52ff9a });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.072, 0.28), gunmetal);
    receiver.position.set(0, 0.02, -0.08);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.056, 0.26), polyMat);
    handguard.position.set(0, 0.024, -0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.24, 10), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.52);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.058), polyMat);
    mag.position.set(0, -0.075, -0.15);
    mag.rotation.x = -0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.048), polyMat);
    grip.position.set(0, -0.06, 0.02);
    grip.rotation.x = 0.28;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.085, 0.18), polyMat);
    stock.position.set(0, 0.005, 0.14);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.075), gunmetal);
    optic.position.set(0, 0.075, -0.11);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), dotMat);
    dot.position.set(0, 0.076, -0.11);

    const arHand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.068), this.gloveMat);
    arHand.position.set(0.004, -0.055, 0.025);
    arHand.rotation.x = 0.28;
    const arArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.24, 10), this.sleeveMat);
    arArm.rotation.x = Math.PI / 2;
    arArm.position.set(0.022, -0.095, 0.155);
    g.add(receiver, handguard, barrel, mag, grip, stock, optic, dot, arHand, arArm);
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
