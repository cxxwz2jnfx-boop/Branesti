import * as THREE from 'three';
import { CONSTANTS, type DayPhase } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { EventBus, PhotoCapturedEvent } from '../core/EventBus';
import type { InputManager } from '../core/InputManager';
import type { InventorySystem } from './InventorySystem';

export interface SubjectRecognitionCandidate {
  kind:
    | 'pandar'
    | 'smiler'
    | 'revenant'
    | 'iele'
    | 'pricolici'
    | 'muma_padurii'
    | 'corbii'
    | 'dublura'
    | 'doamna_alba'
    | 'sobolanii'
    | 'capcaunul'
    | 'police'
    | 'ghost_train'
    | 'clue'
    | 'landmark';
  id: string;
  labelRo: string;
  position: THREE.Vector3;
  requiresIR?: boolean;
  maxDist?: number;
}

/**
 * First-Person 3D Handheld DSLR Camera & Outlast-Style Viewfinder Controller.
 * - Press B: raises detailed procedural 3D matte-black DSLR held in two stylized gloved hands
 * - Ribbed cylindrical zoom lens barrel physically extends along local -Z as zoom increases (24-120 mm)
 * - Glowing rear LCD canvas showing live telemetry, battery, zoom & blinking red status LED
 * - Right Mouse Button: brings DSLR to the eye (hides 3D viewmodel, opens viewfinder overlay, dims flashlight)
 * - N key: Night Vision IR + short-range IR illuminator light (1% battery / 4.5 s)
 * - Left Mouse Button (while aiming): fires 120 ms xenon SpotLight flash (8 s recharge), stuns entities, captures full-res PNG
 */
export class HandheldCameraSystem {
  public readonly viewmodelGroup = new THREE.Group();
  public isEquipped = false;
  public isAiming = false;
  public nightVisionOn = false;
  public zoomLevel = 1.0; // 1.0x (24 mm) .. 4.5x (120 mm)
  public battery = 100;
  public unlimitedBattery = false;
  public flashCooldown = 0; // 0 = ready; 8.0 -> 0 = charging
  public flashBurstTimer = 0; // 0.12 -> 0
  public autofocusLocked = false;
  public lockedSubjectLabel = '';
  public photos: PhotoCapturedEvent[] = [];
  private nightPhotoCount = 0;

  private equipLerp = 0; // 0 = lowered, 1 = raised
  private lensBarrelGroup: THREE.Group;
  private statusLedMat: THREE.MeshBasicMaterial;
  private lcdCanvas: HTMLCanvasElement;
  private lcdCtx: CanvasRenderingContext2D;
  private lcdTexture: THREE.CanvasTexture;
  private lcdRefreshTimer = 0;
  private xenonSpot: THREE.SpotLight;
  private xenonTarget = new THREE.Object3D();
  private irIlluminator: THREE.PointLight;
  private swayPhase = 0;
  private turnLagX = 0;
  private disposables: { dispose: () => void }[] = [];

  private camera: THREE.PerspectiveCamera;
  private input: InputManager;
  private inventory: InventorySystem;
  private bus: EventBus;
  private captureFrameFn: () => string;

  constructor(
    camera: THREE.PerspectiveCamera,
    input: InputManager,
    inventory: InventorySystem,
    bus: EventBus,
    captureFrameFn: () => string
  ) {
    this.camera = camera;
    this.input = input;
    this.inventory = inventory;
    this.bus = bus;
    this.captureFrameFn = captureFrameFn;

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // Build detailed procedural 3D matte-black DSLR camera in two gloved hands
    this.viewmodelGroup.name = 'DSLRViewmodel';
    this.viewmodelGroup.visible = false;

    const matteBlack = track(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.78, metalness: 0.18 }));
    const rubberGrip = track(new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.96, metalness: 0.04 }));
    const metalAccent = track(new THREE.MeshStandardMaterial({ color: 0x7b838f, roughness: 0.35, metalness: 0.78 }));
    const lensGlass = track(new THREE.MeshStandardMaterial({ color: 0x122638, roughness: 0.08, metalness: 0.85 }));
    const gloveMat = track(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.92 }));
    this.statusLedMat = track(new THREE.MeshBasicMaterial({ color: 0xff2b38 }));

    // Main DSLR magnesium body
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.165, 0.115, 0.082)), matteBlack);
    this.viewmodelGroup.add(body);

    // Ergonomic right-hand grip
    const grip = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.112, 0.098)), rubberGrip);
    grip.position.set(0.072, -0.004, -0.015);
    this.viewmodelGroup.add(grip);

    // Pentaprism viewfinder hump & top xenon flash hot-shoe
    const prism = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.036, 0.078)), matteBlack);
    prism.position.set(0, 0.072, -0.002);
    const hotShoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.008, 0.034)), metalAccent);
    hotShoe.position.set(0, 0.094, 0.002);
    const xenonGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.044, 0.014, 0.008)),
      track(new THREE.MeshBasicMaterial({ color: 0xe6edf5 }))
    );
    xenonGlass.position.set(0, 0.076, -0.042);
    this.viewmodelGroup.add(prism, hotShoe, xenonGlass);

    // Metallic mode dial & shutter release button
    const dial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12)), metalAccent);
    dial.position.set(-0.052, 0.064, 0.005);
    const shutterBtn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.009, 10)), metalAccent);
    shutterBtn.position.set(0.068, 0.062, -0.028);
    this.viewmodelGroup.add(dial, shutterBtn);

    // Blinking red status LED on rear top right
    const led = new THREE.Mesh(track(new THREE.SphereGeometry(0.0045, 6, 6)), this.statusLedMat);
    led.position.set(0.062, 0.042, 0.043);
    this.viewmodelGroup.add(led);

    // Glowing rear LCD screen with live mini frame & battery indicator
    this.lcdCanvas = document.createElement('canvas');
    this.lcdCanvas.width = 256;
    this.lcdCanvas.height = 160;
    this.lcdCtx = this.lcdCanvas.getContext('2d')!;
    this.lcdTexture = track(new THREE.CanvasTexture(this.lcdCanvas));
    this.lcdTexture.colorSpace = THREE.SRGBColorSpace;
    const lcdMat = track(new THREE.MeshBasicMaterial({ map: this.lcdTexture }));
    const lcd = new THREE.Mesh(track(new THREE.PlaneGeometry(0.095, 0.064)), lcdMat);
    lcd.position.set(-0.012, -0.008, 0.0425);
    this.viewmodelGroup.add(lcd);

    // Cylindrical ribbed zoom lens barrel (physically extends along local -Z with zoom)
    const mountRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.041, 0.043, 0.045, 16)), matteBlack);
    mountRing.rotation.x = Math.PI / 2;
    mountRing.position.set(0, -0.004, -0.062);
    this.viewmodelGroup.add(mountRing);

    this.lensBarrelGroup = new THREE.Group();
    this.lensBarrelGroup.position.set(0, -0.004, -0.082);
    const innerBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.038, 0.075, 16)), rubberGrip);
    innerBarrel.rotation.x = Math.PI / 2;
    innerBarrel.position.z = -0.03;
    const redRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.037, 0.0022, 6, 20)),
      track(new THREE.MeshBasicMaterial({ color: 0xd62828 }))
    );
    redRing.position.z = -0.058;
    const frontGlass = new THREE.Mesh(track(new THREE.CircleGeometry(0.032, 16)), lensGlass);
    frontGlass.rotation.y = Math.PI;
    frontGlass.position.z = -0.069;
    this.lensBarrelGroup.add(innerBarrel, redRing, frontGlass);
    this.viewmodelGroup.add(this.lensBarrelGroup);

    // Two stylized gloved hands gripping the right grip and left lens barrel
    const rightPalm = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.088, 0.075)), gloveMat);
    rightPalm.position.set(0.105, -0.038, 0.015);
    const rightForearm = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.068, 0.16)), gloveMat);
    rightForearm.position.set(0.135, -0.095, 0.11);
    rightForearm.rotation.set(0.32, -0.22, 0);

    const leftPalm = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.055, 0.078)), gloveMat);
    leftPalm.position.set(-0.058, -0.048, -0.058);
    const leftForearm = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.066, 0.18)), gloveMat);
    leftForearm.position.set(-0.11, -0.105, 0.055);
    leftForearm.rotation.set(0.28, 0.34, 0);
    this.viewmodelGroup.add(rightPalm, rightForearm, leftPalm, leftForearm);

    this.camera.add(this.viewmodelGroup);

    // High-intensity white Xenon Flash SpotLight (120 ms burst)
    this.xenonSpot = new THREE.SpotLight(0xf6fbff, 0, 48, 0.95, 0.35, 1.1);
    this.xenonSpot.position.set(0, 0.08, -0.15);
    this.xenonTarget.position.set(0, 0, -14);
    this.xenonSpot.target = this.xenonTarget;
    this.camera.add(this.xenonSpot, this.xenonTarget);

    // Short-range Night Vision IR illuminator light (cuts through Padurea Pustnicu fog)
    this.irIlluminator = new THREE.PointLight(PALETTE.irGreen, 0, 28, 1.4);
    this.irIlluminator.position.set(0, 0, -0.4);
    this.camera.add(this.irIlluminator);

    this.redrawLcd(0, 1, '16:00', RO.ZONES.PARC);
  }

  public get focalMm(): number {
    const t = (this.zoomLevel - CONSTANTS.CAMERA_DSLR.MIN_ZOOM) / (CONSTANTS.CAMERA_DSLR.MAX_ZOOM - CONSTANTS.CAMERA_DSLR.MIN_ZOOM);
    return Math.round(CONSTANTS.CAMERA_DSLR.MIN_MM + t * (CONSTANTS.CAMERA_DSLR.MAX_MM - CONSTANTS.CAMERA_DSLR.MIN_MM));
  }

  public getZoomFovOverride(baseFov: number): number | null {
    if (!this.isEquipped || !this.isAiming) return null;
    return Math.max(16, baseFov / this.zoomLevel);
  }

  public toggleEquip(): void {
    this.isEquipped = !this.isEquipped;
    if (!this.isEquipped) {
      this.isAiming = false;
      this.nightVisionOn = false;
      this.bus.emit('cameraAimChanged', { aiming: false, nightVision: false, focalMm: this.focalMm });
    }
    this.bus.emit('cameraToggled', { equipped: this.isEquipped });
    this.bus.emit('sfxTrigger', { id: 'camera_equip' });
  }

  public setAiming(aiming: boolean): void {
    if (!this.isEquipped) return;
    if (this.isAiming === aiming) return;
    this.isAiming = aiming;
    if (!aiming) {
      this.nightVisionOn = false;
    }
    this.bus.emit('cameraAimChanged', {
      aiming: this.isAiming,
      nightVision: this.nightVisionOn,
      focalMm: this.focalMm,
    });
  }

  public toggleNightVision(): void {
    if (!this.isEquipped) return;
    if (!this.nightVisionOn && this.battery <= 0 && !this.unlimitedBattery) {
      if (!this.tryReloadBattery()) {
        this.bus.emit('toast', { text: RO.CAMERA.NO_BATTERY, kind: 'warn' });
        return;
      }
    }
    this.nightVisionOn = !this.nightVisionOn;
    this.bus.emit('sfxTrigger', { id: this.nightVisionOn ? 'ir_on' : 'ir_off' });
    this.bus.emit('cameraAimChanged', {
      aiming: this.isAiming,
      nightVision: this.nightVisionOn,
      focalMm: this.focalMm,
    });
  }

  public tryReloadBattery(): boolean {
    if (this.battery >= 99) return false;
    if (this.inventory.consumeItem('baterie_aa', 1)) {
      this.battery = 100;
      this.bus.emit('sfxTrigger', { id: 'battery_swap' });
      this.bus.emit('toast', { text: `Camera DSLR: 100% (${RO.ITEMS.baterie_aa.name})`, kind: 'success' });
      return true;
    }
    return false;
  }

  public update(
    dt: number,
    timeSec: number,
    ctx: {
      gameplayActive: boolean;
      inVehicle: boolean;
      playerSpeed: number;
      yawDelta: number;
      day: number;
      timeStr: string;
      phase: DayPhase;
      zoneName: string;
      candidates: SubjectRecognitionCandidate[];
    }
  ): void {
    // Cooldowns tick even when lowered
    if (this.flashCooldown > 0) {
      this.flashCooldown = Math.max(0, this.flashCooldown - dt);
    }
    if (this.flashBurstTimer > 0) {
      this.flashBurstTimer = Math.max(0, this.flashBurstTimer - dt);
      this.xenonSpot.intensity = this.flashBurstTimer > 0 ? 185 : 0;
    } else {
      this.xenonSpot.intensity = 0;
    }

    if (ctx.inVehicle && this.isEquipped) {
      this.toggleEquip();
    }

    if (ctx.gameplayActive && !ctx.inVehicle) {
      if (this.input.wasActionPressed('cameraToggle')) {
        this.toggleEquip();
      }

      if (this.isEquipped) {
        // Right Mouse Button toggles/holds viewfinder aiming cleanly
        if (this.input.wasMousePressed(2)) {
          this.setAiming(!this.isAiming);
        }

        // Optical Zoom with Mouse Wheel (24-120 mm)
        const wheel = this.input.consumeWheelDelta();
        if (Math.abs(wheel) > 1) {
          const prev = this.zoomLevel;
          const step = wheel < 0 ? 0.35 : -0.35;
          this.zoomLevel = Math.max(
            CONSTANTS.CAMERA_DSLR.MIN_ZOOM,
            Math.min(CONSTANTS.CAMERA_DSLR.MAX_ZOOM, this.zoomLevel + step)
          );
          if (Math.abs(this.zoomLevel - prev) > 0.01) {
            this.bus.emit('sfxTrigger', { id: 'camera_zoom' });
            this.bus.emit('cameraAimChanged', {
              aiming: this.isAiming,
              nightVision: this.nightVisionOn,
              focalMm: this.focalMm,
            });
          }
        }

        // N key Night Vision IR
        if (this.input.wasActionPressed('nightVision')) {
          this.toggleNightVision();
        }

        // R key swap AA battery
        if (this.input.wasActionPressed('reloadBattery')) {
          this.tryReloadBattery();
        }

        // Left Mouse Button shutter (while aiming at eye)
        if (this.isAiming && this.input.wasMousePressed(0)) {
          this.capturePhoto(ctx.day, ctx.timeStr, ctx.phase, ctx.zoneName, ctx.candidates);
        }
      }
    }

    // Drain camera battery while Night Vision IR is active (1% / 4.5 s)
    if (this.isEquipped && this.nightVisionOn) {
      if (!this.unlimitedBattery) {
        this.battery = Math.max(0, this.battery - CONSTANTS.CAMERA_DSLR.IR_DRAIN_PER_SEC * dt);
        if (this.battery <= 0) {
          this.nightVisionOn = false;
          this.bus.emit('sfxTrigger', { id: 'ir_off' });
          this.bus.emit('cameraAimChanged', {
            aiming: this.isAiming,
            nightVision: false,
            focalMm: this.focalMm,
          });
        }
      }
      this.irIlluminator.intensity = 16;
    } else {
      this.irIlluminator.intensity = 0;
    }

    // Autofocus lock check against visible entities / clues / landmarks
    if (this.isEquipped && this.isAiming) {
      const hit = this.recognizeSubject(ctx.candidates);
      const nowLocked = hit !== null;
      if (nowLocked && !this.autofocusLocked) {
        this.bus.emit('sfxTrigger', { id: 'camera_af_chirp' });
      }
      this.autofocusLocked = nowLocked;
      this.lockedSubjectLabel = hit ? hit.labelRo : '';
    } else {
      this.autofocusLocked = false;
      this.lockedSubjectLabel = '';
    }

    // Animate 3D DSLR viewmodel (equip lerp 0.28 s, breathing sway, walk bob, turn lag, extending zoom lens barrel)
    const targetEquip = this.isEquipped && !this.isAiming ? 1 : 0;
    const rate = 1 / CONSTANTS.CAMERA_DSLR.EQUIP_LERP_TIME;
    if (this.equipLerp < targetEquip) {
      this.equipLerp = Math.min(targetEquip, this.equipLerp + dt * rate);
    } else if (this.equipLerp > targetEquip) {
      this.equipLerp = Math.max(targetEquip, this.equipLerp - dt * rate * 1.4);
    }

    this.viewmodelGroup.visible = this.equipLerp > 0.02;
    if (this.viewmodelGroup.visible) {
      this.swayPhase += dt * (1.8 + ctx.playerSpeed * 1.15);
      this.turnLagX += (Math.max(-0.04, Math.min(0.04, ctx.yawDelta * 0.45)) - this.turnLagX) * Math.min(1, dt * 10);

      const ease = 1 - Math.pow(1 - this.equipLerp, 3);
      const bobX = Math.cos(this.swayPhase * 0.5) * (0.004 + ctx.playerSpeed * 0.0022);
      const bobY = Math.sin(this.swayPhase) * (0.003 + ctx.playerSpeed * 0.0024);

      this.viewmodelGroup.position.set(
        0.13 + bobX + this.turnLagX,
        -0.36 + ease * 0.21 + bobY,
        -0.34
      );
      this.viewmodelGroup.rotation.set(
        (1 - ease) * 0.45 + Math.sin(this.swayPhase * 0.5) * 0.015,
        -0.14 - this.turnLagX * 2.2,
        0.03
      );

      // Physically extend cylindrical zoom lens barrel along local -Z
      const zoomT = (this.zoomLevel - 1.0) / (CONSTANTS.CAMERA_DSLR.MAX_ZOOM - 1.0);
      this.lensBarrelGroup.position.z = -0.075 - zoomT * 0.042;

      // Blinking red LED
      const blink = Math.floor(timeSec * 2.5) % 2 === 0;
      this.statusLedMat.color.setHex(blink ? 0xff2b38 : 0x3b090d);

      // Refresh glowing rear LCD at ~5 Hz
      this.lcdRefreshTimer -= dt;
      if (this.lcdRefreshTimer <= 0) {
        this.lcdRefreshTimer = 0.2;
        this.redrawLcd(timeSec, ctx.day, ctx.timeStr, ctx.zoneName);
      }
    }
  }

  public capturePhoto(
    day: number,
    timeStr: string,
    phase: DayPhase,
    zoneName: string,
    candidates: SubjectRecognitionCandidate[]
  ): PhotoCapturedEvent {
    // 1. Fire xenon flash if charged
    const flashFired = this.flashCooldown <= 0.01;
    if (flashFired) {
      this.flashBurstTimer = CONSTANTS.CAMERA_DSLR.FLASH_DURATION_SEC;
      this.flashCooldown = CONSTANTS.CAMERA_DSLR.FLASH_COOLDOWN_SEC;
      this.xenonSpot.intensity = 185;
      const worldPos = new THREE.Vector3();
      const worldDir = new THREE.Vector3();
      this.camera.getWorldPosition(worldPos);
      this.camera.getWorldDirection(worldDir);
      this.bus.emit('cameraFlashFired', {
        x: worldPos.x,
        y: worldPos.y,
        z: worldPos.z,
        dirX: worldDir.x,
        dirY: worldDir.y,
        dirZ: worldDir.z,
        nightVision: this.nightVisionOn,
      });
      this.bus.emit('sfxTrigger', { id: 'camera_flash_recharge' });
    }
    this.bus.emit('sfxTrigger', { id: 'camera_shutter' });

    // 2. Capture crisp full-resolution WebGL frame (+ 1-in-12 Totalitate Phantom Photo Layer!)
    let dataUrl = this.captureFrameFn();
    let phantomEmbedded = false;
    if (phase === 'NOAPTE') {
      this.nightPhotoCount++;
      if (this.nightPhotoCount % 12 === 0) {
        phantomEmbedded = true;
      }
    }

    // 3. Auto subject recognition
    const hit = this.recognizeSubject(candidates);
    const defaultTag =
      phase === 'NOAPTE'
        ? RO.CAMERA.SUBJECTS.DEFAULT_NIGHT
        : phase === 'AMURG'
        ? RO.CAMERA.SUBJECTS.DEFAULT_DUSK
        : RO.CAMERA.SUBJECTS.DEFAULT_DAY;

    const entityKinds = [
      'pandar',
      'smiler',
      'revenant',
      'iele',
      'pricolici',
      'muma_padurii',
      'corbii',
      'dublura',
      'doamna_alba',
      'sobolanii',
      'capcaunul',
      'police',
      'ghost_train',
    ];
    const baseTag = hit ? hit.labelRo : defaultTag;

    const photo: PhotoCapturedEvent = {
      id: `photo_${Date.now()}_${this.photos.length + 1}`,
      dataUrl,
      subjectTag: phantomEmbedded ? `${baseTag} · [SILUETĂ FANTOMĂ ÎN CADRU]` : baseTag,
      zoneName,
      day,
      timeStr,
      focalMm: this.focalMm,
      iso: this.nightVisionOn || phase === 'NOAPTE' ? 3200 : 400,
      nightVision: this.nightVisionOn,
      detectedEntity: hit && entityKinds.includes(hit.kind) ? hit.kind : undefined,
      detectedClueId: hit && hit.kind === 'clue' ? hit.id : undefined,
      detectedLandmarkId: hit && hit.kind === 'landmark' ? hit.id : undefined,
      timestamp: Date.now(),
    };

    if (phantomEmbedded && dataUrl.startsWith('data:image/')) {
      this.compositePhantomLayerOntoPhoto(photo);
    }

    this.photos.unshift(photo);
    this.bus.emit('photoCaptured', photo);
    return photo;
  }

  /**
   * 1-in-12 Night Phantom Photo Layer (Phase 6.3):
   * Subtly composites a translucent spectral figure with faint pale eyes into the background edge of the captured PNG.
   */
  private compositePhantomLayerOntoPhoto(photo: PhotoCapturedEvent): void {
    try {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width || 1280;
        c.height = img.height || 720;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const px = c.width * (0.22 + (this.nightPhotoCount % 3) * 0.28);
        const py = c.height * 0.54;
        const h = c.height * 0.34;
        ctx.save();
        ctx.globalAlpha = 0.24;
        const grad = ctx.createRadialGradient(px, py, h * 0.08, px, py, h * 0.65);
        grad.addColorStop(0, 'rgba(6, 10, 16, 0.95)');
        grad.addColorStop(0.7, 'rgba(12, 18, 26, 0.45)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(px, py + h * 0.12, h * 0.26, h * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py - h * 0.36, h * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.52;
        ctx.fillStyle = '#d4f6ff';
        ctx.beginPath();
        ctx.arc(px - h * 0.045, py - h * 0.37, Math.max(2, h * 0.015), 0, Math.PI * 2);
        ctx.arc(px + h * 0.045, py - h * 0.37, Math.max(2, h * 0.015), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        photo.dataUrl = c.toDataURL('image/png');
      };
      img.src = photo.dataUrl;
    } catch {
      // Safe fallback in headless/non-canvas environments
    }
  }

  private recognizeSubject(candidates: SubjectRecognitionCandidate[]): SubjectRecognitionCandidate | null {
    const camPos = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    this.camera.getWorldPosition(camPos);
    this.camera.getWorldDirection(camDir);

    const priority: Record<SubjectRecognitionCandidate['kind'], number> = {
      pandar: 100,
      ghost_train: 95,
      clue: 90,
      capcaunul: 89,
      muma_padurii: 88,
      doamna_alba: 87,
      dublura: 86,
      iele: 85,
      corbii: 82,
      sobolanii: 81,
      smiler: 80,
      revenant: 78,
      pricolici: 76,
      police: 60,
      landmark: 35,
    };

    const fovHalfRad = ((this.camera.fov * 0.5) * Math.PI) / 180;
    const minCos = Math.cos(Math.min(0.45, fovHalfRad * 0.85));

    let best: SubjectRecognitionCandidate | null = null;
    let bestScore = -1;

    for (const c of candidates) {
      if (c.requiresIR && !this.nightVisionOn) continue;
      const to = c.position.clone().sub(camPos);
      const dist = to.length();
      const maxD = c.maxDist ?? (c.kind === 'landmark' ? 95 : 58);
      if (dist > maxD || dist < 0.8) continue;
      to.divideScalar(dist);
      const dot = camDir.dot(to);
      if (dot < minCos) continue;
      const score = priority[c.kind] + dot * 25 - dist * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private redrawLcd(timeSec: number, day: number, timeStr: string, zoneName: string): void {
    const ctx = this.lcdCtx;
    const w = this.lcdCanvas.width;
    const h = this.lcdCanvas.height;
    ctx.fillStyle = this.nightVisionOn ? '#0c2419' : '#101620';
    ctx.fillRect(0, 0, w, h);

    // Subtle viewfinder frame on rear LCD
    ctx.strokeStyle = this.nightVisionOn ? '#7dffb0' : '#89a0b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Crosshair brackets
    ctx.beginPath();
    ctx.moveTo(w / 2 - 22, h / 2 - 14);
    ctx.lineTo(w / 2 - 22, h / 2 + 14);
    ctx.moveTo(w / 2 + 22, h / 2 - 14);
    ctx.lineTo(w / 2 + 22, h / 2 + 14);
    ctx.stroke();

    ctx.fillStyle = this.nightVisionOn ? '#7dffb0' : '#e6eef7';
    ctx.font = '700 16px Bahnschrift, Consolas, monospace';
    ctx.fillText(`${this.focalMm}mm  f/1.8  ISO 3200`, 18, 34);
    ctx.fillText(`ZIUA ${day} · ${timeStr}`, 18, h - 22);

    // Battery bar on LCD
    const bx = w - 68;
    ctx.strokeRect(bx, 18, 44, 18);
    ctx.fillStyle = this.battery < 20 ? '#ff4a4a' : '#7dffb0';
    ctx.fillRect(bx + 3, 21, Math.round((38 * this.battery) / 100), 12);

    // Zone short label
    ctx.fillStyle = '#9bb0c7';
    ctx.font = '600 13px Bahnschrift, sans-serif';
    ctx.fillText(zoneName.slice(0, 22), 18, 56);

    if (Math.floor(timeSec * 2) % 2 === 0) {
      ctx.fillStyle = '#ff3845';
      ctx.beginPath();
      ctx.arc(w - 28, h - 28, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    this.lcdTexture.needsUpdate = true;
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
