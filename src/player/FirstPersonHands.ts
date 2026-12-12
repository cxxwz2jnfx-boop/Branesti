import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import type { ItemId } from '../items/ItemDatabase';

export type FpActionKind =
  | 'drink'
  | 'eat'
  | 'bandage'
  | 'battery_swap'
  | 'throw_item'
  | 'crowbar_swing'
  | 'door_open'
  | 'pickup'
  | 'phone_raise'
  | 'lighter_flick'
  | 'ladder_climb'
  | 'wardrobe_peek'
  | 'land_bounce'
  | 'flashlight_click';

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
  private activeAction: FpActionKind | null = null;
  private actionElapsed = 0;
  private actionDuration = 0.45;
  private wardrobePeek = false;
  private landBounce = 0;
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

    const rightPalm = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.032, 0.074)), gloveMat);
    rightPalm.position.set(0.0, -0.014, -0.036);
    const knuckleGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.066, 0.012, 0.022)), bodyMetalMat);
    knuckleGuard.position.set(0.0, 0.004, -0.062);
    const wristStrap = new THREE.Mesh(track(new THREE.BoxGeometry(0.064, 0.012, 0.018)), leatherMat);
    wristStrap.position.set(0.0, 0.002, 0.002);

    const rightThumb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0088, 0.0076, 0.044, 7)), leatherMat);
    rightThumb.position.set(-0.032, -0.004, -0.048);
    rightThumb.rotation.set(1.22, -0.38, -0.28);
    this.rightArmGroup.add(knuckleGuard, wristStrap, rightThumb);

    // 4 anatomical articulated two-segment curled gloved fingers
    const fingerProxGeo = track(new THREE.CylinderGeometry(0.008, 0.0072, 0.032, 7));
    const fingerDistGeo = track(new THREE.CylinderGeometry(0.007, 0.006, 0.026, 7));
    for (let f = 0; f < 4; f++) {
      const fx = -0.021 + f * 0.014;
      const prox = new THREE.Mesh(fingerProxGeo, gloveMat);
      prox.position.set(fx, -0.012, -0.076);
      prox.rotation.x = 1.25;
      const distSeg = new THREE.Mesh(fingerDistGeo, leatherMat);
      distSeg.position.set(fx, -0.022, -0.095);
      distSeg.rotation.x = 0.55;
      this.rightArmGroup.add(prox, distSeg);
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
    this.playAction('flashlight_click', 0.28);
  }

  public playAction(kind: FpActionKind, durationSec?: number): void {
    const defaults: Record<FpActionKind, number> = {
      drink: 0.95,
      eat: 0.95,
      bandage: 1.05,
      battery_swap: 0.85,
      throw_item: 0.55,
      crowbar_swing: 0.48,
      door_open: 0.44,
      pickup: 0.36,
      phone_raise: 0.52,
      lighter_flick: 0.62,
      ladder_climb: 0.9,
      wardrobe_peek: 0.6,
      land_bounce: 0.34,
      flashlight_click: 0.28,
    };
    this.activeAction = kind;
    this.actionElapsed = 0;
    this.actionDuration = durationSec ?? defaults[kind];
  }

  public setWardrobePeek(active: boolean): void {
    this.wardrobePeek = active;
  }

  public triggerLandBounce(strength = 1.0): void {
    this.landBounce = Math.max(this.landBounce, Math.min(1.5, strength));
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
      // Realistic machined AA cell: matte black cylinder + copper-top positive band + chrome contact nub
      const cellGroup = new THREE.Group();
      const bodyCell = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.0085, 0.0085, 0.036, 12)),
        tr(new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.34, metalness: 0.55 }))
      );
      bodyCell.position.y = -0.008;
      const copperTop = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.0086, 0.0086, 0.015, 12)),
        tr(new THREE.MeshStandardMaterial({ color: 0xc97b38, roughness: 0.25, metalness: 0.85 }))
      );
      copperTop.position.y = 0.0175;
      const posNub = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.0036, 0.0036, 0.004, 8)),
        tr(new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.2, metalness: 0.92 }))
      );
      posNub.position.y = 0.027;
      cellGroup.add(bodyCell, copperTop, posNub);
      cellGroup.rotation.set(0.22, 0.1, Math.PI * 0.44);
      cellGroup.position.set(0, 0.008, -0.006);
      this.heldItemGroup.add(cellGroup);
    } else if (itemId === 'pachet_tigari' || itemId === 'joint_amsterdam') {
      const pack = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.052, 0.078, 0.022)),
        tr(new THREE.MeshStandardMaterial({ color: itemId === 'joint_amsterdam' ? 0x2d6e3e : 0xb86d28, roughness: 0.62 }))
      );
      const band = new THREE.Mesh(
        tr(new THREE.BoxGeometry(0.053, 0.02, 0.023)),
        tr(new THREE.MeshStandardMaterial({ color: 0xebe6da, roughness: 0.72 }))
      );
      band.position.y = 0.018;
      pack.position.set(0, 0.02, 0);
      band.position.set(0, 0.036, 0);
      this.heldItemGroup.add(pack, band);
    } else if (itemId === 'bere_blonda') {
      const glassMat = tr(
        new THREE.MeshStandardMaterial({ color: 0x5c3614, roughness: 0.16, metalness: 0.12, transparent: true, opacity: 0.92 })
      );
      const bBody = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.023, 0.024, 0.11, 12)), glassMat);
      bBody.position.y = 0.015;
      const bLabel = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.0236, 0.0236, 0.048, 12)),
        tr(new THREE.MeshStandardMaterial({ color: 0xe6d49c, roughness: 0.65 }))
      );
      bLabel.position.y = 0.018;
      const bNeck = new THREE.Mesh(tr(new THREE.CylinderGeometry(0.009, 0.02, 0.065, 12)), glassMat);
      bNeck.position.y = 0.098;
      const cap = new THREE.Mesh(
        tr(new THREE.CylinderGeometry(0.0105, 0.0105, 0.01, 10)),
        tr(new THREE.MeshStandardMaterial({ color: 0xd9a832, roughness: 0.28, metalness: 0.8 }))
      );
      cap.position.y = 0.132;
      this.heldItemGroup.add(bBody, bLabel, bNeck, cap);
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
      reduceMotion?: boolean;
    }
  ): void {
    const target = ctx.visible ? 1 : 0;
    this.equipAlpha += (target - this.equipAlpha) * Math.min(1, dt * 11);
    this.root.visible = this.equipAlpha > 0.03;
    if (!this.root.visible) return;

    const motionScale = ctx.reduceMotion ? 0.25 : 1.0;
    this.clickRecoil = Math.max(0, this.clickRecoil - dt * 6);
    this.landBounce = Math.max(0, this.landBounce - dt * 4.5);
    this.flashLensMat.color.setHex(ctx.flashlightOn ? PALETTE.flashlightWarm : 0x262d36);
    this.flashButtonMat.color.setHex(ctx.flashlightOn ? 0x52ff9a : 0xc93535);

    this.swayPhase += dt * (1.7 + ctx.playerSpeed * 1.45);
    this.turnLag += (Math.max(-0.04, Math.min(0.04, ctx.yawDelta * 0.5)) - this.turnLag) * Math.min(1, dt * 10);

    const walkAmp = (0.0035 + ctx.playerSpeed * (ctx.sprinting ? 0.0038 : 0.0024)) * motionScale;
    const bobX = Math.cos(this.swayPhase * 0.5) * walkAmp;
    const bobY = Math.sin(this.swayPhase) * walkAmp;
    const lowerOffset = (1 - this.equipAlpha) * 0.24;
    const landDip = Math.sin(Math.min(1, this.landBounce) * Math.PI) * 0.055 * motionScale;

    // Advance blended one-shot action animation if active
    let rOffX = 0;
    let rOffY = -landDip;
    let rOffZ = 0;
    let rRotX = 0;
    let rRotY = 0;
    let rRotZ = 0;
    let showLeftForAction = false;
    let lOffX = 0;
    let lOffY = -landDip;
    let lOffZ = 0;
    let lRotX = 0;
    let lRotY = 0;
    let lRotZ = 0;

    if (this.activeAction) {
      this.actionElapsed += dt;
      const p = Math.min(1, this.actionElapsed / Math.max(0.05, this.actionDuration));
      const bell = Math.sin(p * Math.PI);
      const m = motionScale;

      switch (this.activeAction) {
        case 'drink':
          rOffX = -0.14 * bell * m;
          rOffY += 0.11 * bell * m;
          rOffZ = 0.08 * bell * m;
          rRotX = 0.65 * bell * m;
          rRotZ = 0.32 * bell * m;
          break;
        case 'eat': {
          const chew = Math.abs(Math.sin(p * Math.PI * 2));
          rOffX = -0.13 * bell * m;
          rOffY += (0.09 * bell + 0.025 * chew) * m;
          rOffZ = 0.06 * bell * m;
          rRotX = 0.42 * bell * m;
          break;
        }
        case 'bandage': {
          showLeftForAction = true;
          const wrap = Math.sin(p * Math.PI * 3);
          lOffX = 0.14 * bell * m;
          lOffY += 0.06 * bell * m;
          lRotZ = -0.55 * bell * m;
          rOffX = (-0.16 + wrap * 0.05) * bell * m;
          rOffY += (0.05 + Math.abs(wrap) * 0.04) * bell * m;
          rRotZ = (0.45 + wrap * 0.35) * bell * m;
          break;
        }
        case 'battery_swap':
          showLeftForAction = true;
          lOffX = 0.06 * bell * m;
          lOffY += 0.05 * bell * m;
          lRotX = 0.25 * bell * m;
          rOffX = -0.18 * bell * m;
          rOffY += 0.06 * bell * m;
          rOffZ = 0.04 * bell * m;
          rRotY = 0.5 * bell * m;
          break;
        case 'throw_item': {
          const wind = p < 0.35 ? -p / 0.35 : Math.sin(((p - 0.35) / 0.65) * Math.PI);
          rOffY += (p < 0.35 ? 0.08 * -wind : 0.05 * wind) * m;
          rOffZ = (p < 0.35 ? 0.1 * -wind : -0.16 * wind) * m;
          rRotX = (p < 0.35 ? 0.65 * -wind : -0.85 * wind) * m;
          break;
        }
        case 'crowbar_swing': {
          const swing = p < 0.28 ? -p / 0.28 : Math.sin(((p - 0.28) / 0.72) * Math.PI);
          rOffX = (p < 0.28 ? 0.08 * -swing : -0.22 * swing) * m;
          rOffY += (p < 0.28 ? 0.1 * -swing : -0.04 * swing) * m;
          rOffZ = -0.14 * Math.max(0, swing) * m;
          rRotX = -0.95 * Math.max(0, swing) * m;
          rRotZ = 0.65 * Math.max(0, swing) * m;
          break;
        }
        case 'door_open':
          rOffX = -0.08 * bell * m;
          rOffZ = -0.13 * bell * m;
          rRotZ = -0.58 * bell * m;
          break;
        case 'pickup':
          rOffX = -0.09 * bell * m;
          rOffY += -0.1 * bell * m;
          rOffZ = -0.11 * bell * m;
          rRotX = -0.45 * bell * m;
          break;
        case 'phone_raise':
          rOffX = -0.14 * bell * m;
          rOffY += 0.1 * bell * m;
          rOffZ = 0.05 * bell * m;
          rRotX = 0.28 * bell * m;
          rRotY = 0.36 * bell * m;
          break;
        case 'lighter_flick':
          rOffX = -0.11 * bell * m;
          rOffY += 0.09 * bell * m;
          rRotX = 0.32 * bell * m;
          break;
        case 'ladder_climb': {
          showLeftForAction = true;
          const rung = Math.sin(p * Math.PI * 4);
          lOffY += (0.08 + rung * 0.07) * m;
          lOffZ = -0.09 * m;
          rOffY += (0.08 - rung * 0.07) * m;
          rOffZ = -0.09 * m;
          break;
        }
        case 'flashlight_click':
          showLeftForAction = true;
          lOffY += 0.03 * bell * m;
          lRotX = 0.14 * bell * m;
          break;
        default:
          break;
      }

      if (p >= 1) {
        this.activeAction = null;
      }
    }

    if (this.wardrobePeek) {
      showLeftForAction = true;
      lOffX += 0.05 * motionScale;
      lOffY += 0.07 * motionScale;
      lOffZ -= 0.08 * motionScale;
      rOffX -= 0.05 * motionScale;
      rOffY += 0.07 * motionScale;
      rOffZ -= 0.08 * motionScale;
    }

    this.leftArmGroup.visible = showLeftForAction;
    if (showLeftForAction) {
      this.leftArmGroup.position.set(
        -0.24 + bobX + this.turnLag + lOffX,
        -0.22 - bobY * 0.85 - lowerOffset + lOffY,
        -0.27 + lOffZ
      );
      this.leftArmGroup.rotation.set(0.05 + lRotX, 0.2 + lRotY, -0.06 + lRotZ);
    }

    const showRight =
      !ctx.hideRightHand && (this.currentHeldId !== null || this.activeAction !== null || this.wardrobePeek);
    this.rightArmGroup.visible = showRight;
    this.rightArmGroup.position.set(
      0.24 - bobX + this.turnLag + rOffX,
      -0.22 - bobY * 0.85 - lowerOffset + rOffY,
      -0.31 + rOffZ
    );
    this.rightArmGroup.rotation.set(
      0.08 - Math.sin(this.swayPhase * 0.5) * 0.02 * motionScale + rRotX,
      -0.18 - this.turnLag * 1.6 + rRotY,
      0.05 - (ctx.sprinting ? 0.12 * motionScale : 0) + rRotZ
    );
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    for (const d of this.heldDisposables) d.dispose();
    this.disposables = [];
    this.heldDisposables = [];
  }
}
