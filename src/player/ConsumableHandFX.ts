import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { createSignTexture } from '../materials/StylizedPalette';

export type ActiveConsumableKind = 'none' | 'cigarette' | 'joint' | 'beer';

interface SmokePuffParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
  active: boolean;
}

/**
 * First-person 3D hand viewmodel for smoking (cigarettes and joints) and drinking beer.
 * Includes lighter ignition flame, hold-to-inhale bring-to-mouth animation with glowing ember flare,
 * pooled volumetric exhale smoke clouds, idle ember wisps, and beer bottle tilt-to-drink motion.
 */
export class ConsumableHandFX {
  public readonly root = new THREE.Group();
  public activeKind: ActiveConsumableKind = 'none';
  public usesLeft = 0;
  public maxUses = 5;

  private sleeveMat = new THREE.MeshStandardMaterial({ color: 0x354836, roughness: 0.9 });
  private gloveMat = new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.78 });

  private smokeHandGroup: THREE.Group;
  private cigMeshGroup: THREE.Group;
  private jointMeshGroup: THREE.Group;
  private cigBodyMesh!: THREE.Mesh;
  private cigAshMesh!: THREE.Mesh;
  private cigEmberMesh!: THREE.Mesh;
  private jointBodyMesh!: THREE.Mesh;
  private jointAshMesh!: THREE.Mesh;
  private jointEmberMesh!: THREE.Mesh;
  private cigEmberMat!: THREE.MeshStandardMaterial;
  private jointEmberMat!: THREE.MeshStandardMaterial;
  private cigHaloMat!: THREE.SpriteMaterial;
  private jointHaloMat!: THREE.SpriteMaterial;
  private cigEmberTip!: THREE.Object3D;
  private jointEmberTip!: THREE.Object3D;

  private lighterGroup: THREE.Group;
  private lighterFlame!: THREE.Mesh;

  private beerHandGroup: THREE.Group;

  private smokeParticles: SmokePuffParticle[] = [];
  private smokeTex: THREE.CanvasTexture;

  private igniteTimer = 0;
  private inhaleProgress = 0;
  private inhaleHoldSec = 0;
  private wasHoldingInhale = false;
  private inhaleAudioCooldown = 0;
  private drinkAnimTimer = 0;
  private idleWispTimer = 0;
  private bobPhase = 0;

  private disposables: { dispose: () => void }[] = [];

  constructor(
    camera: THREE.PerspectiveCamera,
    private bus: EventBus,
    private callbacks: {
      onPuffCompleted: (kind: 'cigarette' | 'joint') => void;
      onBeerSipCompleted: () => void;
    }
  ) {
    this.smokeTex = this.createSoftSmokeTexture();
    this.disposables.push(this.smokeTex);

    this.smokeHandGroup = new THREE.Group();
    this.cigMeshGroup = new THREE.Group();
    this.jointMeshGroup = new THREE.Group();
    this.lighterGroup = new THREE.Group();
    this.beerHandGroup = new THREE.Group();

    this.buildSmokeHand();
    this.buildLighter();
    this.buildBeerHand();
    this.initSmokePool();

    this.root.add(this.smokeHandGroup, this.lighterGroup, this.beerHandGroup);
    this.syncVisibility(false);
    camera.add(this.root);
  }

  public get isActive(): boolean {
    return this.activeKind !== 'none';
  }

  public get isSmoking(): boolean {
    return this.activeKind === 'cigarette' || this.activeKind === 'joint';
  }

  public get isInhaling(): boolean {
    return this.isSmoking && this.inhaleProgress > 0.25;
  }

  public getHudHint(): string | undefined {
    if (this.activeKind === 'cigarette') {
      return `TIGARA APRINSA · ${this.usesLeft}/${this.maxUses} FUMURI · [Tine Click Stanga] Trage`;
    }
    if (this.activeKind === 'joint') {
      return `JOINT "AMSTERDAM" · ${this.usesLeft}/${this.maxUses} FUMURI · [Tine Click Stanga] Trage`;
    }
    if (this.activeKind === 'beer') {
      return `BERE BLONDA · ${this.usesLeft}/${this.maxUses} INGHITITURI · [Click Stanga] Bea`;
    }
    return undefined;
  }

  public applyCharacterColors(jacketHex: number, gloveHex: number): void {
    this.sleeveMat.color.setHex(jacketHex);
    this.gloveMat.color.setHex(gloveHex);
  }

  public equipCigarette(): void {
    this.activeKind = 'cigarette';
    this.maxUses = 5;
    this.usesLeft = 5;
    this.igniteTimer = 0.95;
    this.inhaleProgress = 0;
    this.inhaleHoldSec = 0;
    this.wasHoldingInhale = false;
    this.updateBurnLength('cigarette', 1.0);
    this.bus.emit('sfxTrigger', { id: 'lighter_flick', volume: 0.78 });
    this.syncVisibility(true);
  }

  public equipJoint(): void {
    this.activeKind = 'joint';
    this.maxUses = 5;
    this.usesLeft = 5;
    this.igniteTimer = 1.05;
    this.inhaleProgress = 0;
    this.inhaleHoldSec = 0;
    this.wasHoldingInhale = false;
    this.updateBurnLength('joint', 1.0);
    this.bus.emit('sfxTrigger', { id: 'lighter_flick', volume: 0.82 });
    this.syncVisibility(true);
  }

  private updateBurnLength(kind: 'cigarette' | 'joint', frac: number): void {
    const f = Math.max(0.32, Math.min(1.0, frac));
    if (kind === 'cigarette') {
      const len = 0.068 * f;
      this.cigBodyMesh.scale.y = f;
      this.cigBodyMesh.position.y = 0.001 + len * 0.5;
      this.cigAshMesh.position.y = 0.001 + len + 0.003;
      this.cigEmberMesh.position.y = 0.001 + len + 0.008;
      this.cigEmberTip.position.y = 0.001 + len + 0.011;
    } else {
      const len = 0.082 * f;
      this.jointBodyMesh.scale.y = f;
      this.jointBodyMesh.position.y = 0.001 + len * 0.5;
      this.jointAshMesh.position.y = 0.001 + len + 0.004;
      this.jointEmberMesh.position.y = 0.001 + len + 0.009;
      this.jointEmberTip.position.y = 0.001 + len + 0.013;
    }
  }

  public equipBeer(): void {
    this.activeKind = 'beer';
    this.maxUses = 3;
    this.usesLeft = 3;
    this.igniteTimer = 0;
    this.drinkAnimTimer = 1.05;
    this.bus.emit('sfxTrigger', { id: 'bottle_open', volume: 0.75 });
    this.takeBeerSip(true);
    this.syncVisibility(true);
  }

  public triggerBeerSip(): void {
    if (this.activeKind !== 'beer' || this.drinkAnimTimer > 0.15 || this.usesLeft <= 0) return;
    this.takeBeerSip(false);
  }

  private takeBeerSip(isFirst: boolean): void {
    this.drinkAnimTimer = 1.1;
    this.usesLeft = Math.max(0, this.usesLeft - 1);
    if (!isFirst) {
      this.bus.emit('sfxTrigger', { id: 'drink_beer', volume: 0.78 });
    } else {
      setTimeout(() => this.bus.emit('sfxTrigger', { id: 'drink_beer', volume: 0.75 }), 180);
    }
    this.callbacks.onBeerSipCompleted();
  }

  public forceDemoInhaleAndExhale(): void {
    if (!this.isSmoking) return;
    this.igniteTimer = 0;
    this.inhaleProgress = 0.85;
    this.spawnExhaleCloud(this.activeKind === 'joint' ? 9 : 7);
    this.callbacks.onPuffCompleted(this.activeKind === 'joint' ? 'joint' : 'cigarette');
  }

  public stow(): void {
    this.activeKind = 'none';
    this.usesLeft = 0;
    this.igniteTimer = 0;
    this.inhaleProgress = 0;
    this.inhaleHoldSec = 0;
    this.wasHoldingInhale = false;
    this.drinkAnimTimer = 0;
    this.syncVisibility(false);
  }

  public update(
    dt: number,
    timeSec: number,
    moveSpeed: number,
    canShow: boolean,
    isHoldingUse: boolean,
    reduceMotion = false
  ): void {
    this.updateSmokeParticles(dt);

    if (!canShow || this.activeKind === 'none') {
      this.syncVisibility(false);
      return;
    }

    this.syncVisibility(true);
    const motionScale = reduceMotion ? 0.25 : 1.0;
    this.bobPhase += dt * (moveSpeed > 0.25 ? 7.2 : 1.6);
    const swayX = Math.sin(this.bobPhase * 0.5) * (moveSpeed > 0.25 ? 0.01 : 0.003) * motionScale;
    const swayY = Math.abs(Math.cos(this.bobPhase)) * (moveSpeed > 0.25 ? 0.01 : 0.002) * motionScale;

    if (this.isSmoking) {
      // Lighter ignition intro animation
      if (this.igniteTimer > 0) {
        this.igniteTimer = Math.max(0, this.igniteTimer - dt);
        const t = 1 - this.igniteTimer / 1.0;
        this.lighterGroup.visible = true;
        const arc = Math.sin(t * Math.PI);
        this.lighterGroup.position.set(-0.08 + arc * 0.16, -0.22 + arc * 0.12, -0.34);
        this.lighterGroup.rotation.set(0.1, 0.2, -0.35 + arc * 0.25);
        this.lighterFlame.visible = t > 0.14 && t < 0.86;
        const flick = 0.85 + Math.sin(timeSec * 42) * 0.22;
        this.lighterFlame.scale.set(flick * 0.9, 0.9 + Math.sin(timeSec * 33) * 0.25, flick * 0.9);
      } else {
        this.lighterGroup.visible = false;
      }

      // Hold-to-inhale bring-to-mouth motion & ember flare
      const canPull = this.igniteTimer <= 0 && this.usesLeft > 0;
      const pulling = canPull && isHoldingUse;
      const targetInhale = pulling ? 1 : 0;
      this.inhaleProgress += (targetInhale - this.inhaleProgress) * Math.min(1, dt * (pulling ? 7.5 : 5.8));

      if (pulling) {
        this.inhaleHoldSec += dt;
        this.inhaleAudioCooldown -= dt;
        if (this.inhaleAudioCooldown <= 0) {
          this.inhaleAudioCooldown = 0.9;
          this.bus.emit('sfxTrigger', { id: 'smoke_inhale', volume: 0.65 });
        }
      } else if (this.wasHoldingInhale && this.inhaleHoldSec >= 0.16) {
        // Release after taking a drag -> exhale realistic smoke cloud (+ occasional smoker cough)
        const deepDrag = this.inhaleHoldSec >= 0.45;
        this.inhaleHoldSec = 0;
        this.inhaleAudioCooldown = 0;
        const smokedKind = this.activeKind === 'joint' ? 'joint' : 'cigarette';
        this.usesLeft = Math.max(0, this.usesLeft - 1);
        this.bus.emit('sfxTrigger', { id: 'smoke_exhale', volume: 0.72 });
        if (deepDrag && Math.random() < 0.22) {
          setTimeout(() => this.bus.emit('sfxTrigger', { id: 'smoke_cough', volume: 0.55 }), 240);
        }
        this.spawnExhaleCloud(smokedKind === 'joint' ? 9 : 7);
        this.callbacks.onPuffCompleted(smokedKind);

        const frac = Math.max(0.32, this.usesLeft / Math.max(1, this.maxUses));
        this.updateBurnLength(smokedKind, frac);

        if (this.usesLeft <= 0) {
          setTimeout(() => {
            if (this.usesLeft <= 0 && this.isSmoking) this.stow();
          }, 550);
        }
      } else if (!pulling) {
        this.inhaleHoldSec = 0;
      }
      this.wasHoldingInhale = pulling;

      // Interpolate hand smoothly from casual lower-right rest up toward the mouth/camera
      const p = this.inhaleProgress;
      this.smokeHandGroup.position.set(
        THREE.MathUtils.lerp(0.21, 0.045, p) + swayX * (1 - p * 0.7),
        THREE.MathUtils.lerp(-0.175, -0.068, p) - swayY * (1 - p * 0.7),
        THREE.MathUtils.lerp(-0.36, -0.21, p)
      );
      this.smokeHandGroup.rotation.set(
        THREE.MathUtils.lerp(0.08, 0.34, p),
        THREE.MathUtils.lerp(-0.18, 0.42, p),
        THREE.MathUtils.lerp(0.05, 0.24, p)
      );

      // Ember flares hot orange-red while inhaling or igniting
      const burnHeat = Math.max(p, this.igniteTimer > 0.15 ? 0.85 : 0);
      const pulse = 0.85 + Math.sin(timeSec * (pulling ? 26 : 6)) * 0.15;
      const emberIntensity = (0.95 + burnHeat * 3.4) * pulse;
      const emberHex = burnHeat > 0.35 ? 0xff4500 : 0xd93814;
      const haloOpacity = 0.24 + burnHeat * 0.62;
      const haloScale = 0.032 + burnHeat * 0.048;

      if (this.activeKind === 'cigarette') {
        this.cigEmberMat.emissive.setHex(emberHex);
        this.cigEmberMat.emissiveIntensity = emberIntensity;
        this.cigHaloMat.opacity = haloOpacity;
        this.cigEmberTip.scale.setScalar(haloScale);
      } else {
        this.jointEmberMat.emissive.setHex(emberHex);
        this.jointEmberMat.emissiveIntensity = emberIntensity;
        this.jointHaloMat.opacity = haloOpacity;
        this.jointEmberTip.scale.setScalar(haloScale * 1.15);
      }

      // Lazy thin idle smoke wisps curling upward off the ember tip
      this.idleWispTimer -= dt;
      if (this.idleWispTimer <= 0) {
        this.idleWispTimer = pulling ? 0.07 : 0.19;
        this.spawnTipWisp(pulling);
      }
    } else if (this.activeKind === 'beer') {
      this.lighterGroup.visible = false;
      if (this.drinkAnimTimer > 0) {
        this.drinkAnimTimer = Math.max(0, this.drinkAnimTimer - dt);
        if (this.drinkAnimTimer <= 0 && this.usesLeft <= 0) {
          this.stow();
          return;
        }
      }
      // Smooth bell curve lifting and tilting the beer bottle toward the mouth
      const drinkT = this.drinkAnimTimer > 0 ? Math.sin((this.drinkAnimTimer / 1.1) * Math.PI) : 0;
      this.beerHandGroup.position.set(
        THREE.MathUtils.lerp(0.23, 0.09, drinkT) + swayX * (1 - drinkT * 0.8),
        THREE.MathUtils.lerp(-0.22, -0.12, drinkT) - swayY * (1 - drinkT * 0.8),
        THREE.MathUtils.lerp(-0.44, -0.31, drinkT)
      );
      this.beerHandGroup.rotation.set(
        THREE.MathUtils.lerp(0.05, 0.58, drinkT),
        THREE.MathUtils.lerp(-0.12, 0.2, drinkT),
        THREE.MathUtils.lerp(0.04, 0.24, drinkT)
      );
    }
  }

  private syncVisibility(canShow: boolean): void {
    this.smokeHandGroup.visible = canShow && this.isSmoking;
    this.cigMeshGroup.visible = canShow && this.activeKind === 'cigarette';
    this.jointMeshGroup.visible = canShow && this.activeKind === 'joint';
    this.beerHandGroup.visible = canShow && this.activeKind === 'beer';
    if (!canShow || !this.isSmoking) {
      this.lighterGroup.visible = false;
    }
  }

  private buildSmokeHand(): void {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // Sculpted forearm sleeve & smooth cylindrical gloved fingers pinching the cigarette/joint
    const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 12)), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.022, -0.072, 0.14);
    const palm = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 10, 8)), this.gloveMat);
    palm.scale.set(0.95, 0.72, 1.25);
    palm.position.set(0.008, -0.028, 0.015);
    const fingerGeo = track(new THREE.CylinderGeometry(0.0068, 0.0082, 0.062, 8));
    fingerGeo.rotateX(Math.PI / 2);
    const indexFinger = new THREE.Mesh(fingerGeo, this.gloveMat);
    indexFinger.position.set(-0.012, 0.006, -0.032);
    indexFinger.rotation.x = -0.15;
    const midFinger = new THREE.Mesh(fingerGeo, this.gloveMat);
    midFinger.position.set(0.007, 0.004, -0.034);
    midFinger.rotation.x = -0.14;
    const curledFingers = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 8, 6)), this.gloveMat);
    curledFingers.scale.set(1.1, 0.85, 1.15);
    curledFingers.position.set(0.02, -0.022, -0.022);
    this.smokeHandGroup.add(arm, palm, indexFinger, midFinger, curledFingers);

    // 1. Classic cigarette (orange cork filter + white paper + dark ash + bright glowing tip anchored tightly)
    const filterMat = track(new THREE.MeshStandardMaterial({ color: 0xd98a3c, roughness: 0.85 }));
    const paperMat = track(new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.9 }));
    const ashMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.95 }));
    this.cigEmberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff5a1f,
        emissive: 0xff4500,
        emissiveIntensity: 1.4,
        roughness: 0.6,
      })
    );
    const filter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0044, 0.0044, 0.026, 8)), filterMat);
    filter.position.set(0, -0.012, 0);
    this.cigBodyMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0044, 0.0044, 0.068, 8)), paperMat);
    this.cigAshMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0042, 0.0044, 0.008, 8)), ashMat);
    this.cigEmberMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.0042, 0.006, 8)), this.cigEmberMat);

    this.cigHaloMat = track(
      new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xff6a1a,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.cigEmberTip = new THREE.Sprite(this.cigHaloMat);
    this.cigEmberTip.scale.setScalar(0.038);
    this.updateBurnLength('cigarette', 1.0);

    this.cigMeshGroup.add(filter, this.cigBodyMesh, this.cigAshMesh, this.cigEmberMesh, this.cigEmberTip);
    this.cigMeshGroup.position.set(-0.003, 0.012, -0.056);
    this.cigMeshGroup.rotation.set(-1.18, 0.14, 0.25);

    // 2. Rolled Amsterdam joint (cardboard roach + conical raw cream paper + anchored ash & hot cherry ember)
    const roachMat = track(new THREE.MeshStandardMaterial({ color: 0xb89660, roughness: 0.88 }));
    const rawPaperMat = track(new THREE.MeshStandardMaterial({ color: 0xe6d9bc, roughness: 0.92 }));
    this.jointEmberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff6a1a,
        emissive: 0xff4500,
        emissiveIntensity: 1.5,
        roughness: 0.6,
      })
    );
    const roach = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0042, 0.0038, 0.024, 8)), roachMat);
    roach.position.set(0, -0.012, 0);
    this.jointBodyMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0068, 0.0042, 0.082, 8)), rawPaperMat);
    this.jointAshMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.0066, 0.009, 8)), ashMat);
    this.jointEmberMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0052, 0.006, 0.008, 8)), this.jointEmberMat);

    this.jointHaloMat = track(
      new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xff7b24,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.jointEmberTip = new THREE.Sprite(this.jointHaloMat);
    this.jointEmberTip.scale.setScalar(0.044);
    this.updateBurnLength('joint', 1.0);

    this.jointMeshGroup.add(roach, this.jointBodyMesh, this.jointAshMesh, this.jointEmberMesh, this.jointEmberTip);
    this.jointMeshGroup.position.set(-0.003, 0.012, -0.056);
    this.jointMeshGroup.rotation.set(-1.18, 0.14, 0.25);

    this.smokeHandGroup.add(this.cigMeshGroup, this.jointMeshGroup);
  }

  private buildLighter(): void {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };
    const bodyMat = track(new THREE.MeshStandardMaterial({ color: 0xb82828, roughness: 0.35, metalness: 0.25 }));
    const steelMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }));
    const flameMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffb833,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.068, 0.014)), bodyMat);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.018, 0.014)), steelMat);
    cap.position.y = 0.042;
    this.lighterFlame = new THREE.Mesh(track(new THREE.ConeGeometry(0.009, 0.036, 7)), flameMat);
    this.lighterFlame.position.set(0, 0.068, 0);
    this.lighterGroup.add(body, cap, this.lighterFlame);
    this.lighterGroup.visible = false;
  }

  private buildBeerHand(): void {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };
    const glassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c3110,
        roughness: 0.16,
        metalness: 0.22,
      })
    );
    const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.28, metalness: 0.78 }));
    const labelTex = track(
      createSignTexture(128, 96, (ctx, w, h) => {
        ctx.fillStyle = '#e8d7a8';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#8c1d18';
        ctx.fillRect(0, 12, w, 24);
        ctx.fillStyle = '#f5e6c4';
        ctx.font = '800 16px Bahnschrift, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BRANESTI', w / 2, 29);
        ctx.fillStyle = '#241b12';
        ctx.font = '800 18px Bahnschrift, Arial, sans-serif';
        ctx.fillText('BERE 5%', w / 2, 62);
      })
    );
    const labelMat = track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.7 }));

    // Right arm & hand gripping the glass beer bottle
    const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.042, 0.24, 10)), this.sleeveMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.03, -0.08, 0.14);
    const gripHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.068, 0.072)), this.gloveMat);
    gripHand.position.set(0.008, -0.02, 0.005);

    // Sculpted 0.5L brown beer bottle
    const bottle = new THREE.Group();
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.034, 0.14, 14)), glassMat);
    base.position.y = 0;
    const label = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0345, 0.0345, 0.068, 14, 1, true)), labelMat);
    label.position.y = 0.005;
    label.rotation.y = Math.PI * 0.85;
    const shoulder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.033, 0.055, 14)), glassMat);
    shoulder.position.y = 0.095;
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.015, 0.068, 12)), glassMat);
    neck.position.y = 0.155;
    const foil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0142, 0.0152, 0.032, 12)), goldMat);
    foil.position.y = 0.165;
    const lip = new THREE.Mesh(track(new THREE.TorusGeometry(0.0135, 0.003, 6, 12)), glassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.189;
    bottle.add(base, label, shoulder, neck, foil, lip);
    bottle.position.set(-0.01, -0.01, -0.02);

    this.beerHandGroup.add(arm, gripHand, bottle);
  }

  private createSoftSmokeTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
    g.addColorStop(0, 'rgba(235, 240, 246, 0.78)');
    g.addColorStop(0.45, 'rgba(200, 210, 222, 0.36)');
    g.addColorStop(1, 'rgba(180, 192, 206, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private initSmokePool(): void {
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xd8e1eb,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);
      this.smokeParticles.push({
        sprite,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        baseScale: 0.1,
        active: false,
      });
    }
  }

  private spawnExhaleCloud(count: number): void {
    let spawned = 0;
    const isWeed = this.activeKind === 'joint';
    for (let i = 0; i < this.smokeParticles.length && spawned < count; i++) {
      const p = this.smokeParticles[i];
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.maxAge = 1.55 + Math.random() * 0.75;
      p.baseScale = 0.052 + Math.random() * 0.036;
      const spreadAngle = (spawned / Math.max(1, count) - 0.5) * 1.1;
      p.vx = Math.sin(spreadAngle) * 0.24 + (Math.random() - 0.35) * 0.14;
      p.vy = 0.075 + Math.random() * 0.11;
      p.vz = -0.38 - Math.random() * 0.22;
      p.mat.color.setHex(isWeed ? 0xa9c9b4 : 0xa3b0bf);
      p.sprite.position.set(
        0.02 + (Math.random() - 0.5) * 0.1,
        -0.065 + (Math.random() - 0.5) * 0.04,
        -0.28 - Math.random() * 0.08
      );
      p.sprite.scale.setScalar(p.baseScale);
      p.sprite.visible = true;
      spawned++;
    }
  }

  private spawnTipWisp(hot: boolean): void {
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const p = this.smokeParticles[i];
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.maxAge = hot ? 0.85 : 1.1;
      p.baseScale = hot ? 0.035 : 0.026;
      p.vx = (Math.random() - 0.5) * 0.04;
      p.vy = 0.1 + Math.random() * 0.06;
      p.vz = -0.02;
      p.mat.color.setHex(0xd4dce6);
      const hp = this.smokeHandGroup.position;
      p.sprite.position.set(hp.x - 0.02, hp.y + 0.04, hp.z - 0.11);
      p.sprite.scale.setScalar(p.baseScale);
      p.sprite.visible = true;
      return;
    }
  }

  private updateSmokeParticles(dt: number): void {
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const p = this.smokeParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vz *= Math.max(0, 1 - dt * 1.4);
      const grow = p.baseScale * (1 + t * 2.15);
      p.sprite.scale.setScalar(grow);
      p.mat.opacity = Math.sin(t * Math.PI) * 0.14;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
