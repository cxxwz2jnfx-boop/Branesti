import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import type { ItemId } from '../items/ItemDatabase';

/**
 * Refined First-Person 3D Hands, Tactical LED Flashlight & Natural Held-Item Viewmodel.
 * - Left gloved hand holds a detailed cylindrical machined-aluminum tactical LED flashlight
 *   (knurled grip, cooling fins, chrome bezel ring, recessed parabolic reflector, glowing LED lens & red thumb switch)
 * - Right gloved hand + subtle wristwatch rests naturally at lower-right (empty by default, holding compact realistic
 *   props when quick-slots 1-6 are equipped)
 * - Smoothly lowers whenever the 3D DSLR camera [B] is raised or while driving hatchback IF 07 BRN.
 */
export class FirstPersonHands {
  public readonly root = new THREE.Group();

  private leftArmGroup = new THREE.Group();
  private rightArmGroup = new THREE.Group();
  private jacketMat!: THREE.MeshStandardMaterial;
  private gloveMat!: THREE.MeshStandardMaterial;
  private flashLensMat: THREE.MeshBasicMaterial;
  private flashButtonMat: THREE.MeshBasicMaterial;
  private heldItemGroup = new THREE.Group();
  private currentHeldId: ItemId | null = null;
  private swayPhase = 0;
  private turnLag = 0;
  private equipAlpha = 1;
  private clickRecoil = 0;
  private disposables: { dispose: () => void }[] = [];
  private heldDisposables: { dispose: () => void }[] = [];

  constructor(camera: THREE.PerspectiveCamera) {
    this.root.name = 'FirstPersonHands';

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const jacketMat = track(new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.9, metalness: 0.04 }));
    const cuffMat = track(new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.92 }));
    const gloveMat = track(new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.78, metalness: 0.08 }));
    this.jacketMat = jacketMat;
    this.gloveMat = gloveMat;
    const leatherMat = track(new THREE.MeshStandardMaterial({ color: 0x302b28, roughness: 0.72, metalness: 0.08 }));
    const bodyMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.36, metalness: 0.78 }));
    const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0x8e99a8, roughness: 0.22, metalness: 0.92 }));
    const watchFaceMat = track(new THREE.MeshBasicMaterial({ color: 0x7dffb0 }));
    this.flashLensMat = track(new THREE.MeshBasicMaterial({ color: 0x2a313b }));
    this.flashButtonMat = track(new THREE.MeshBasicMaterial({ color: 0xc93535 }));

    // LEFT ARM & GLOVED HAND GRIPPING SLEEK TACTICAL LED FLASHLIGHT
    const leftForearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.044, 0.26, 10)), jacketMat);
    leftForearm.rotation.x = Math.PI / 2;
    leftForearm.position.set(-0.01, -0.025, 0.14);

    const leftCuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.036, 0.032, 10)), cuffMat);
    leftCuff.rotation.x = Math.PI / 2;
    leftCuff.position.set(-0.005, -0.02, 0.015);

    // Sculpted gloved palm gripping around the underside of the flashlight barrel
    const leftPalm = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 10, 8)), gloveMat);
    leftPalm.scale.set(0.95, 0.78, 1.25);
    leftPalm.position.set(-0.006, -0.014, -0.036);

    // 4 curled fingers wrapping snugly beneath the flashlight grip
    const fingerGeo = track(new THREE.CylinderGeometry(0.0085, 0.0075, 0.046, 6));
    for (let f = 0; f < 4; f++) {
      const fMesh = new THREE.Mesh(fingerGeo, leatherMat);
      fMesh.position.set(0.014, -0.012, -0.018 - f * 0.016);
      fMesh.rotation.z = 1.25;
      this.leftArmGroup.add(fMesh);
    }

    // Thumb resting on the red power button
    const leftThumb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.008, 0.044, 6)), leatherMat);
    leftThumb.position.set(0.012, 0.02, -0.048);
    leftThumb.rotation.set(1.2, 0.2, 0.35);

    // Multi-stage Machined-Aluminum Tactical LED Flashlight
    const torch = new THREE.Group();
    torch.position.set(0.0, 0.008, -0.06);

    // Tail cap
    const tailCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.015, 0.022, 14)), chromeMat);
    tailCap.rotation.x = Math.PI / 2;
    tailCap.position.z = 0.075;

    // Main tubular handle
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0155, 0.0155, 0.135, 16)), bodyMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.0;

    // 3 cooling grip rings near the head
    const finGeo = track(new THREE.CylinderGeometry(0.019, 0.019, 0.005, 16));
    finGeo.rotateX(Math.PI / 2);
    for (let k = 0; k < 3; k++) {
      const fin = new THREE.Mesh(finGeo, chromeMat);
      fin.position.z = -0.056 - k * 0.011;
      torch.add(fin);
    }

    // Tactile red power switch button on top
    const powerBtn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.006, 0.008, 8)), this.flashButtonMat);
    powerBtn.position.set(0, 0.017, -0.032);

    // Flared LED flashlight head & chrome crown bezel
    const headCone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.0175, 0.036, 16)), bodyMetalMat);
    headCone.rotation.x = Math.PI / 2;
    headCone.position.z = -0.095;

    const bezelRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.023, 0.003, 8, 16)), chromeMat);
    bezelRing.position.z = -0.114;

    // Recessed glowing lens
    const lensDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.021, 16)), this.flashLensMat);
    lensDisc.rotation.y = Math.PI;
    lensDisc.position.z = -0.112;

    torch.add(tailCap, barrel, powerBtn, headCone, bezelRing, lensDisc);

    this.leftArmGroup.add(leftForearm, leftCuff, leftPalm, leftThumb, torch);
    this.leftArmGroup.position.set(-0.24, -0.22, -0.27);
    this.leftArmGroup.rotation.set(0.05, 0.2, -0.06);
    // Flashlight acts as a sleek shoulder/clip-on headlamp toggled via [F] (keeps left screen completely clear!)
    this.leftArmGroup.visible = false;
    this.root.add(this.leftArmGroup);

    // RIGHT ARM, WRISTWATCH & NATURAL HELD ITEM SLOT
    const rightForearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.044, 0.26, 10)), jacketMat);
    rightForearm.rotation.x = Math.PI / 2;
    rightForearm.position.set(0.01, -0.025, 0.14);

    const rightCuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.036, 0.032, 10)), cuffMat);
    rightCuff.rotation.x = Math.PI / 2;
    rightCuff.position.set(0.005, -0.02, 0.018);

    const watchBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 12)), bodyMetalMat);
    watchBand.rotation.x = Math.PI / 2;
    watchBand.position.set(0.004, -0.016, 0.038);
    const watchDial = new THREE.Mesh(track(new THREE.CircleGeometry(0.013, 12)), watchFaceMat);
    watchDial.position.set(-0.008, 0.019, 0.038);
    watchDial.rotation.x = -Math.PI / 2;

    const rightPalm = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 10, 8)), gloveMat);
    rightPalm.scale.set(0.95, 0.72, 1.25);
    rightPalm.position.set(0.0, -0.014, -0.035);

    const rightThumb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0085, 0.0075, 0.042, 6)), leatherMat);
    rightThumb.position.set(-0.026, -0.004, -0.045);
    rightThumb.rotation.set(1.25, -0.35, -0.3);
    this.rightArmGroup.add(rightThumb);

    // Relaxed natural curled fingers
    for (let f = 0; f < 4; f++) {
      const fMesh = new THREE.Mesh(fingerGeo, leatherMat);
      fMesh.position.set(-0.018 + f * 0.013, -0.014, -0.075);
      fMesh.rotation.x = 1.15;
      this.rightArmGroup.add(fMesh);
    }

    this.heldItemGroup.position.set(-0.01, 0.008, -0.062);
    this.rightArmGroup.add(rightForearm, rightCuff, watchBand, watchDial, rightPalm, this.heldItemGroup);
    this.rightArmGroup.position.set(0.26, -0.24, -0.29);
    this.rightArmGroup.rotation.set(0.08, -0.2, 0.05);
    this.root.add(this.rightArmGroup);

    camera.add(this.root);
  }

  public pulseFlashlightClick(): void {
    this.clickRecoil = 1.0;
  }

  public applyCharacterColors(jacketHex: number, gloveHex: number): void {
    this.jacketMat.color.setHex(jacketHex);
    this.gloveMat.color.setHex(gloveHex);
  }

  public setHeldItem(itemId: ItemId | null): void {
    if (itemId === this.currentHeldId) return;
    this.currentHeldId = itemId;

    for (const d of this.heldDisposables) d.dispose();
    this.heldDisposables = [];
    while (this.heldItemGroup.children.length > 0) {
      this.heldItemGroup.remove(this.heldItemGroup.children[0]);
    }
    if (!itemId) return;

    const tr = <T extends { dispose: () => void }>(d: T): T => {
      this.heldDisposables.push(d);
      return d;
    };

    if (itemId === 'ranga') {
      const shaft = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.018, 0.018, 0.28)),
        tr(new THREE.MeshStandardMaterial({ color: 0x6d7785, roughness: 0.36, metalness: 0.8 }))
      );
      shaft.position.set(0, 0.04, -0.06);
      shaft.rotation.x = -0.68;
      const hook = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.02, 0.055, 0.048)),
        tr(new THREE.MeshStandardMaterial({ color: 0xb8352e, roughness: 0.45 }))
      );
      hook.position.set(0, 0.14, -0.16);
      this.heldItemGroup.add(shaft, hook);
    } else if (itemId === 'fumigena') {
      const tube = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.015, 0.015, 0.125, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0xd63636, roughness: 0.5 }))
      );
      tube.rotation.set(0.35, 0, 0.2);
      const cap = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 10)),
        tr(new THREE.MeshBasicMaterial({ color: 0xff7043 }))
      );
      cap.position.set(-0.01, 0.06, 0.02);
      this.heldItemGroup.add(tube, cap);
    } else if (itemId === 'apa_sfintita' || itemId === 'apa_minerala') {
      const bottle = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.022, 0.024, 0.12, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0x7fd8f0, roughness: 0.16, transparent: true, opacity: 0.85 }))
      );
      bottle.position.y = 0.02;
      this.heldItemGroup.add(bottle);
    } else if (itemId === 'momeala_sonora' || itemId === 'conserva') {
      const can = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 10)),
        tr(new THREE.MeshStandardMaterial({ color: itemId === 'momeala_sonora' ? 0xe0b248 : 0xc2493b, roughness: 0.42, metalness: 0.3 }))
      );
      can.position.y = 0.015;
      this.heldItemGroup.add(can);
    } else if (itemId === 'sare' || itemId === 'sare_sfintita' || itemId === 'bandaj' || itemId === 'trusa_prim_ajutor') {
      const pack = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.068, 0.044, 0.052)),
        tr(new THREE.MeshStandardMaterial({ color: itemId === 'trusa_prim_ajutor' ? 0xd63636 : 0xe8edf2, roughness: 0.7 }))
      );
      pack.position.y = 0.012;
      this.heldItemGroup.add(pack);
    } else if (itemId === 'baterie_aa') {
      // Compact realistic AA battery held horizontally inside palm
      const bat = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.009, 0.009, 0.048, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0xe6b830, roughness: 0.32, metalness: 0.65 }))
      );
      bat.rotation.z = Math.PI / 2;
      bat.position.set(0, 0.006, 0);
      this.heldItemGroup.add(bat);
    } else if (itemId === 'pachet_tigari' || itemId === 'joint_amsterdam') {
      const pack = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.054, 0.078, 0.024)),
        tr(new THREE.MeshStandardMaterial({ color: itemId === 'joint_amsterdam' ? 0x3b8c4c : 0xc97b32, roughness: 0.65 }))
      );
      pack.position.set(0, 0.02, 0);
      this.heldItemGroup.add(pack);
    } else if (itemId === 'bere_blonda') {
      const bBody = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.022, 0.024, 0.11, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0x5c3614, roughness: 0.2, metalness: 0.15 }))
      );
      bBody.position.y = 0.015;
      const bNeck = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.009, 0.018, 0.06, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0x5c3614, roughness: 0.2 }))
      );
      bNeck.position.y = 0.095;
      this.heldItemGroup.add(bBody, bNeck);
    } else if (itemId === 'calmante' || itemId === 'biscuiti' || itemId === 'tamaie' || itemId === 'lumanare') {
      const col =
        itemId === 'calmante'
          ? 0x62b4e8
          : itemId === 'biscuiti'
          ? 0xd9a864
          : itemId === 'tamaie'
          ? 0xb8863c
          : 0xffe49e;
      const itemMesh = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.052, 0.058, 0.036)),
        tr(new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }))
      );
      itemMesh.position.y = 0.015;
      this.heldItemGroup.add(itemMesh);
    } else if (itemId === 'canistra_benzina') {
      const can = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.08, 0.11, 0.055)),
        tr(new THREE.MeshStandardMaterial({ color: 0xb82824, roughness: 0.5 }))
      );
      can.position.y = 0.02;
      this.heldItemGroup.add(can);
    }
  }

  public update(
    dt: number,
    ctx: {
      visible: boolean;
      flashlightOn: boolean;
      playerSpeed: number;
      sprinting: boolean;
      yawDelta: number;
      hideRightHand?: boolean;
    }
  ): void {
    const target = ctx.visible ? 1 : 0;
    this.equipAlpha += (target - this.equipAlpha) * Math.min(1, dt * 11);
    this.root.visible = this.equipAlpha > 0.03;
    if (!this.root.visible) return;

    this.clickRecoil = Math.max(0, this.clickRecoil - dt * 6);
    this.flashLensMat.color.setHex(ctx.flashlightOn ? PALETTE.flashlightWarm : 0x262d36);
    this.flashButtonMat.color.setHex(ctx.flashlightOn ? 0x52ff9a : 0xc93535);

    this.swayPhase += dt * (1.7 + ctx.playerSpeed * 1.45);
    this.turnLag += (Math.max(-0.04, Math.min(0.04, ctx.yawDelta * 0.5)) - this.turnLag) * Math.min(1, dt * 10);

    const walkAmp = 0.0035 + ctx.playerSpeed * (ctx.sprinting ? 0.0038 : 0.0024);
    const bobX = Math.cos(this.swayPhase * 0.5) * walkAmp;
    const bobY = Math.sin(this.swayPhase) * walkAmp;
    const lowerOffset = (1 - this.equipAlpha) * 0.24;

    // Left-hand flashlight remains hidden (headlamp/shoulder clip beam via [F]); right hand only shows when holding an item
    this.leftArmGroup.visible = false;
    this.rightArmGroup.visible = !ctx.hideRightHand && this.currentHeldId !== null;
    this.rightArmGroup.position.set(
      0.24 - bobX + this.turnLag,
      -0.22 - bobY * 0.85 - lowerOffset,
      -0.31
    );
    this.rightArmGroup.rotation.set(
      0.08 - Math.sin(this.swayPhase * 0.5) * 0.02,
      -0.18 - this.turnLag * 1.6,
      0.05 - (ctx.sprinting ? 0.12 : 0)
    );
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    for (const d of this.heldDisposables) d.dispose();
    this.disposables = [];
    this.heldDisposables = [];
  }
}
