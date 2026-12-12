import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import type { FootstepSurface } from '../audio/SfxSynth';
import type { EventBus } from '../core/EventBus';
import type { InputManager } from '../core/InputManager';
import type { SettingsManager } from '../core/SettingsManager';
import type { ElevationModel } from '../gis/ElevationModel';
import type { CollisionSystem } from '../world/CollisionSystem';
import type { SewerNetwork } from '../world/SewerNetwork';
import type { VitalsSystem } from './VitalsSystem';

/**
 * First-Person Character Controller:
 * Walk 3.4 m/s, Sprint 6.1 m/s, Crouch 1.8 m/s, Jump 4.8 m/s (gravity -15 m/s^2),
 * subtle sinusoidal head-bob (Settings 0-100%), landing dip, sprint FOV kick (+4 deg),
 * capsule slide collision, sewer tunnel constraints, and surface-aware noise emission.
 */
export class FirstPersonController {
  public readonly position = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public velocityY = 0;
  public grounded = true;
  public isCrouching = false;
  public isSprinting = false;
  public isMoving = false;
  public speedScalar = 0;
  public movementSlowMult = 1.0; // Iele trance or flooded sewer wading
  public perkSpeedMult = 1.0; // Character Creator Scout perk bonus

  public layer: 'exterior' | 'interior' | 'sewer' = 'exterior';
  public currentInteriorId: string | undefined = undefined;
  public floorYOverride: number | null = null;
  public cameraShake = 0;
  public cameraRoll = 0;
  public surfaceResolver: ((x: number, z: number, layer: 'exterior' | 'interior' | 'sewer') => FootstepSurface) | null = null;

  private eyeHeight = CONSTANTS.PLAYER.EYE_HEIGHT_STAND;
  private bobPhase = 0;
  private landingDip = 0;
  private footstepTimer = 0;
  private currentFovOffset = 0;
  private lastTurnDelta = 0;

  private camera: THREE.PerspectiveCamera;
  private elevation: ElevationModel;
  private collision: CollisionSystem;
  private sewer: SewerNetwork;
  private input: InputManager;
  private settings: SettingsManager;
  private vitals: VitalsSystem;
  private bus: EventBus;

  constructor(
    camera: THREE.PerspectiveCamera,
    elevation: ElevationModel,
    collision: CollisionSystem,
    sewer: SewerNetwork,
    input: InputManager,
    settings: SettingsManager,
    vitals: VitalsSystem,
    bus: EventBus
  ) {
    this.camera = camera;
    this.camera.rotation.order = 'YXZ';
    this.elevation = elevation;
    this.collision = collision;
    this.sewer = sewer;
    this.input = input;
    this.settings = settings;
    this.vitals = vitals;
    this.bus = bus;
  }

  public get lastYawDelta(): number {
    return this.lastTurnDelta;
  }

  public teleport(x: number, y: number, z: number, yaw?: number): void {
    this.position.set(x, y, z);
    if (yaw !== undefined) this.yaw = yaw;
    this.pitch = 0;
    this.velocityY = 0;
    this.grounded = true;
    this.syncCamera(0, 1.0);
  }

  public setLayer(layer: 'exterior' | 'interior' | 'sewer', interiorId?: string, floorY?: number): void {
    this.layer = layer;
    this.currentInteriorId = interiorId;
    if (floorY !== undefined) {
      this.floorYOverride = floorY;
    } else if (layer === 'interior') {
      this.floorYOverride = -1000;
    } else if (layer === 'sewer') {
      this.floorYOverride = CONSTANTS.WORLD.SEWER_Y;
    } else {
      this.floorYOverride = null;
    }
  }

  public addShake(amount: number): void {
    this.cameraShake = Math.min(1.0, this.cameraShake + amount);
  }

  public update(dt: number, isRaining: boolean, zoomFovOverride: number | null): void {
    const cfg = this.settings.get();

    // 1. Mouse look with sensitivity & Y-invert
    const { dx, dy } = this.input.consumeMouseDelta();
    const zoomSensScale = zoomFovOverride ? Math.max(0.25, zoomFovOverride / cfg.fov) : 1.0;
    const sens = 0.0022 * cfg.mouseSensitivity * zoomSensScale;
    this.lastTurnDelta = -dx * sens;
    this.yaw += this.lastTurnDelta;
    const ySign = cfg.invertY ? 1 : -1;
    this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch + dy * sens * ySign));

    // 2. Movement vector in XZ
    let moveF = 0;
    let moveR = 0;
    if (this.input.isActionDown('moveForward')) moveF += 1;
    if (this.input.isActionDown('moveBackward')) moveF -= 1;
    if (this.input.isActionDown('moveRight')) moveR += 1;
    if (this.input.isActionDown('moveLeft')) moveR -= 1;

    const len = Math.hypot(moveF, moveR);
    if (len > 0) {
      moveF /= len;
      moveR /= len;
    }

    this.isCrouching = this.input.isActionDown('crouch');
    const wantsSprint = this.input.isActionDown('sprint') && moveF > 0.2 && !this.isCrouching && this.vitals.stamina > 3;
    this.isSprinting = wantsSprint && len > 0;
    this.isMoving = len > 0.01;

    const baseSpeed = this.isCrouching
      ? CONSTANTS.PLAYER.CROUCH_SPEED
      : this.isSprinting
      ? CONSTANTS.PLAYER.SPRINT_SPEED
      : CONSTANTS.PLAYER.WALK_SPEED;

    const speed = baseSpeed * this.movementSlowMult * (this.isSprinting ? this.perkSpeedMult : 1.0);
    this.speedScalar = this.isMoving ? speed : 0;

    // Forward along (-sin(yaw), -cos(yaw)), right along (cos(yaw), -sin(yaw))
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const dirX = -sinY * moveF + cosY * moveR;
    const dirZ = -cosY * moveF - sinY * moveR;

    const prevX = this.position.x;
    const prevZ = this.position.z;
    const targetX = prevX + dirX * speed * dt;
    const targetZ = prevZ + dirZ * speed * dt;

    // 3. Resolve collisions depending on current layer
    if (this.layer === 'sewer') {
      const res = this.sewer.constrainPlayerInSewer(prevX, prevZ, targetX, targetZ);
      this.position.x = res.x;
      this.position.z = res.z;
      this.movementSlowMult = res.inFloodedWater ? 0.62 : 1.0;
    } else {
      const capH = this.isCrouching
        ? CONSTANTS.PLAYER.CAPSULE_HEIGHT_CROUCH
        : CONSTANTS.PLAYER.CAPSULE_HEIGHT_STAND;
      const res = this.collision.resolveCapsuleMove(
        prevX,
        prevZ,
        targetX,
        targetZ,
        this.position.y,
        capH,
        CONSTANTS.PLAYER.CAPSULE_RADIUS,
        this.layer,
        this.currentInteriorId
      );
      this.position.x = res.x;
      this.position.z = res.z;
    }

    // 4. Gravity, jump & ground snapping
    const groundY =
      this.floorYOverride !== null
        ? this.floorYOverride
        : this.elevation.getWalkableHeight(this.position.x, this.position.z);

    if (this.grounded && this.input.wasActionPressed('jump') && !this.isCrouching) {
      this.velocityY = CONSTANTS.PLAYER.JUMP_IMPULSE;
      this.grounded = false;
    }

    const wasGrounded = this.grounded;
    this.velocityY += CONSTANTS.PLAYER.GRAVITY * dt;
    this.position.y += this.velocityY * dt;

    if (this.position.y <= groundY) {
      if (!wasGrounded && this.velocityY < -2.5) {
        this.landingDip = Math.min(0.24, Math.abs(this.velocityY) * 0.025);
        const rainMult = isRaining && this.layer === 'exterior' ? CONSTANTS.PLAYER.RAIN_NOISE_MULT : 1.0;
        this.bus.emit('noiseEmitted', {
          x: this.position.x,
          y: this.position.y,
          z: this.position.z,
          radius: CONSTANTS.PLAYER.NOISE_LANDING * rainMult,
          source: 'player',
          isInterior: this.layer !== 'exterior',
        });
        this.bus.emit('sfxTrigger', { id: 'footstep_land' });
      }
      this.position.y = groundY;
      this.velocityY = 0;
      this.grounded = true;
    } else if (this.position.y > groundY + 0.15) {
      this.grounded = false;
    }

    // 5. Footstep rhythm & noise emission
    if (this.isMoving && this.grounded) {
      const cadence = this.isSprinting ? 0.34 : this.isCrouching ? 0.65 : 0.48;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = cadence;
        const baseNoise = this.isCrouching
          ? CONSTANTS.PLAYER.NOISE_CROUCH
          : this.isSprinting
          ? CONSTANTS.PLAYER.NOISE_SPRINT
          : CONSTANTS.PLAYER.NOISE_WALK;
        const rainMult = isRaining && this.layer === 'exterior' ? CONSTANTS.PLAYER.RAIN_NOISE_MULT : 1.0;
        this.bus.emit('noiseEmitted', {
          x: this.position.x,
          y: this.position.y,
          z: this.position.z,
          radius: baseNoise * rainMult,
          source: 'player',
          isInterior: this.layer !== 'exterior',
        });
        const surface: FootstepSurface = this.surfaceResolver
          ? this.surfaceResolver(this.position.x, this.position.z, this.layer)
          : this.layer === 'sewer'
          ? 'water'
          : this.layer === 'interior'
          ? 'wood'
          : 'asphalt';
        this.bus.emit('sfxTrigger', { id: `footstep_${surface}` });
      }
      this.bobPhase += dt * (this.isSprinting ? 12.5 : this.isCrouching ? 5.5 : 8.5);
    }

    // 6. Smooth crouch eye-height lerp, landing dip recovery, sprint FOV kick
    const targetEye = this.isCrouching ? CONSTANTS.PLAYER.EYE_HEIGHT_CROUCH : CONSTANTS.PLAYER.EYE_HEIGHT_STAND;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 11);
    this.landingDip += (0 - this.landingDip) * Math.min(1, dt * 10);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);

    const targetFovBonus = this.isSprinting ? CONSTANTS.PLAYER.SPRINT_FOV_BONUS : 0;
    this.currentFovOffset += (targetFovBonus - this.currentFovOffset) * Math.min(1, dt * 7);

    const targetFov = zoomFovOverride ?? cfg.fov + this.currentFovOffset;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }

    this.syncCamera(dt, cfg.headBob / 100);
  }

  public syncCamera(_dt: number, bobScale: number): void {
    const bobAmp = this.isMoving && this.grounded ? (this.isSprinting ? 0.065 : 0.036) * bobScale : 0;
    const bobY = Math.sin(this.bobPhase) * bobAmp;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp * 0.6;

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.14 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.14 : 0;

    this.camera.position.set(
      this.position.x + Math.cos(this.yaw) * bobX + shakeX,
      this.position.y + this.eyeHeight + bobY - this.landingDip + shakeY,
      this.position.z - Math.sin(this.yaw) * bobX
    );

    const euler = new THREE.Euler(this.pitch, this.yaw, this.cameraRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  public getForwardDirection(out = new THREE.Vector3()): THREE.Vector3 {
    return this.camera.getWorldDirection(out);
  }
}
