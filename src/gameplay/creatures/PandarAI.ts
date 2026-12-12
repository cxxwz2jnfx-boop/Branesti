import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import { RO } from '../../config/Strings_RO';
import type { EventBus } from '../../core/EventBus';
import type { StreetlightPool } from '../../core/Pools';
import type { ElevationModel } from '../../gis/ElevationModel';
import { createHumanoidRig, type AnimatedHumanoid } from '../../world/HumanoidRig';
import type { NavGrid } from '../../world/NavGrid';
import type { Perception } from '../Perception';
import { PathFollower } from './PathFollower';

export interface CreatureContext {
  dt: number;
  timeSec: number;
  hour: number;
  cordonLevel: number;
  isNight: boolean;
  isFoggy: boolean;
  eclipseFactor?: number;
  navGrid?: NavGrid;
  playerPos: THREE.Vector3;
  playerLayer: 'exterior' | 'interior' | 'sewer';
  playerHidden: boolean;
  playerFlashlightOn: boolean;
  rangeScale: number;
  damagePlayer: (amount: number, source: string) => void;
  cinematicFreeze?: boolean;
}

/**
 * Pandar - Apex 2.45 m Stalker carrying a dim amber lantern.
 * Active 20:30-05:30. Within 45 m: streetlamps die sequentially, GPS scrambles, heartbeat rises.
 * Never enters buildings or sewers, but camps the manhole the player descended for 90 s.
 * Camera Xenon Flash within 22 m stuns for 3.5 s.
 */
export class PandarAI {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public active = false;
  public hp = 240;
  public maxHp = 240;
  public banishedUntil = 0;
  public hitFlash = 0;
  public stunnedUntil = 0;
  public campingManholeUntil = 0;
  public readonly pathFollower = new PathFollower();

  private rig: AnimatedHumanoid;
  private yaw = 0;
  private targetPos = new THREE.Vector3();
  private attackCooldown = 0;
  private blackoutPulseTimer = 0;
  private campPos = new THREE.Vector3();

  private elevation: ElevationModel;
  private perception: Perception;
  private lightPool: StreetlightPool;
  private bus: EventBus;

  constructor(
    elevation: ElevationModel,
    perception: Perception,
    lightPool: StreetlightPool,
    bus: EventBus
  ) {
    this.elevation = elevation;
    this.perception = perception;
    this.lightPool = lightPool;
    this.bus = bus;

    this.rig = createHumanoidRig('pandar');
    this.group.add(this.rig.root);
    this.group.visible = false;

    this.bus.on('manholeUsed', (ev) => {
      if (this.active && ev.enteringSewer) {
        const dist = Math.hypot(this.position.x - ev.x, this.position.z - ev.z);
        if (dist < 75) {
          this.campPos.set(ev.x, this.elevation.getWalkableHeight(ev.x, ev.z), ev.z);
          this.campingManholeUntil = performance.now() / 1000 + CONSTANTS.PANDAR.CAMP_MANHOLE_SEC;
          this.bus.emit('subtitle', { text: RO.HORROR_BEATS.PANDAR_CAMP, duration: 5.5 });
        }
      }
    });

    this.bus.on('cameraFlashFired', (ev) => {
      if (!this.active) return;
      const dx = this.position.x - ev.x;
      const dz = this.position.z - ev.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= CONSTANTS.CAMERA_DSLR.FLASH_STUN_RANGE) {
        const dot = (dx * ev.dirX + dz * ev.dirZ) / (dist || 1);
        if (dot > 0.35 || dist < 6) {
          this.stunnedUntil = Math.max(this.stunnedUntil, performance.now() / 1000 + CONSTANTS.CAMERA_DSLR.FLASH_STUN_PANDAR_SEC);
          this.bus.emit('toast', { text: 'Blitul xenon l-a orbit pe Oliver Varga Leonard (3.5 s)!', kind: 'success' });
        }
      }
    });
  }

  public spawnAt(x: number, z: number, hpScale = 1.0): void {
    const y = this.elevation.getWalkableHeight(x, z);
    this.position.set(x, y, z);
    this.targetPos.set(x, y, z);
    this.maxHp = Math.round(240 * hpScale);
    this.hp = this.maxHp;
    this.hitFlash = 0;
    this.active = true;
    this.pathFollower.reset();
    this.group.visible = true;
    this.group.scale.set(1, 1, 1);
    this.group.position.copy(this.position);
    this.bus.emit('subtitle', {
      text: 'O umbra inalta cu felinar apare in ceata... Oliver Varga Leonard te cauta!',
      duration: 5.0,
    });
  }

  public takeDamage(amount: number): boolean {
    if (!this.active) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.14;
    this.stunnedUntil = Math.max(this.stunnedUntil, performance.now() / 1000 + 0.3);
    if (this.hp <= 0) {
      this.active = false;
      this.group.visible = false;
      this.banishedUntil = performance.now() / 1000 + 130;
      return true;
    }
    return false;
  }

  public despawn(): void {
    this.active = false;
    this.group.visible = false;
  }

  public stun(seconds: number): boolean {
    if (!this.active) return false;
    this.stunnedUntil = Math.max(this.stunnedUntil, performance.now() / 1000 + seconds);
    return true;
  }

  public update(ctx: CreatureContext): void {
    if (!this.active || ctx.cinematicFreeze) return;

    const nowWall = performance.now() / 1000;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - ctx.dt);
      const s = this.hitFlash > 0 ? 1.06 : 1.0;
      this.group.scale.set(s, s, s);
    }
    const isStunned = nowWall < this.stunnedUntil;
    this.attackCooldown = Math.max(0, this.attackCooldown - ctx.dt);

    const distToPlayer = Math.hypot(this.position.x - ctx.playerPos.x, this.position.z - ctx.playerPos.z);

    // Within 45 m: sequentially extinguish streetlamps, scramble GPS & drive heartbeat
    if (distToPlayer <= CONSTANTS.PANDAR.BLACKOUT_RADIUS && ctx.playerLayer === 'exterior') {
      this.bus.emit('pandarProximity', { distance: distToPlayer, x: this.position.x, z: this.position.z });
      this.blackoutPulseTimer -= ctx.dt;
      if (this.blackoutPulseTimer <= 0) {
        this.blackoutPulseTimer = 0.65;
        const popped = this.lightPool.disableNear(this.position.x, this.position.z, 26, ctx.timeSec, 18);
        if (popped > 0) {
          this.bus.emit('sfxTrigger', { id: 'lamp_pop', x: this.position.x, y: this.position.y + 6, z: this.position.z });
        }
      }
    }

    if (isStunned) {
      this.rig.animate(ctx.timeSec, 0, true);
      return;
    }

    let speed: number = CONSTANTS.PANDAR.WALK_SPEED;

    // 1. Manhole camping behavior (90 s)
    if (nowWall < this.campingManholeUntil && ctx.playerLayer === 'sewer') {
      this.targetPos.copy(this.campPos);
      speed = CONSTANTS.PANDAR.WALK_SPEED;
    } else if (ctx.playerLayer === 'exterior') {
      const sees = this.perception.canSeeTarget(
        this.position.x,
        this.position.z,
        this.yaw,
        ctx.playerPos.x,
        ctx.playerPos.z,
        {
          isNight: ctx.isNight,
          isFoggy: ctx.isFoggy,
          targetFlashlightOn: ctx.playerFlashlightOn,
          targetHidden: ctx.playerHidden,
          rangeScale: ctx.rangeScale * 1.25,
          fovCos: -0.1,
        }
      );

      if (sees) {
        this.targetPos.copy(ctx.playerPos);
        speed = CONSTANTS.PANDAR.STALK_SPEED;
      } else {
        const heard = this.perception.getLoudestHeardNoise(this.position.x, this.position.z, 1.3);
        if (heard) {
          this.targetPos.set(heard.x, heard.y, heard.z);
          speed = CONSTANTS.PANDAR.WALK_SPEED * 1.15;
        } else if (Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z) < 4) {
          // Drift ominously in an intercept arc around the player (~50 m radius)
          const ang = Math.atan2(this.position.z - ctx.playerPos.z, this.position.x - ctx.playerPos.x) + 0.7;
          this.targetPos.set(ctx.playerPos.x + Math.cos(ang) * 42, 0, ctx.playerPos.z + Math.sin(ang) * 42);
        }
      }

      // Melee strike if catching player outdoors
      if (distToPlayer < 2.25 && !ctx.playerHidden && this.attackCooldown <= 0) {
        this.attackCooldown = 2.8;
        ctx.damagePlayer(24, 'Pandarul');
        this.bus.emit('sfxTrigger', { id: 'horror_sting' });
      }
    } else {
      // Never enters buildings or sewers - circles silently outside
      const ang = ctx.timeSec * 0.25;
      this.targetPos.set(ctx.playerPos.x + Math.cos(ang) * 30, 0, ctx.playerPos.z + Math.sin(ang) * 30);
    }

    const [steerX, steerZ] = this.pathFollower.getSteeringTarget(
      ctx.dt,
      this.position.x,
      this.position.z,
      this.targetPos.x,
      this.targetPos.z,
      ctx.navGrid,
      0.95
    );
    const dx = steerX - this.position.x;
    const dz = steerZ - this.position.z;
    const d = Math.hypot(dx, dz);
    let actualSpeed = 0;
    if (d > 0.6) {
      this.yaw = Math.atan2(dx, dz);
      const step = Math.min(d, speed * ctx.dt);
      const nx = this.position.x + (dx / d) * step;
      const nz = this.position.z + (dz / d) * step;
      const ny = this.elevation.getWalkableHeight(nx, nz);
      if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
        this.position.set(nx, ny, nz);
        actualSpeed = speed;
      }
    }

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
    this.rig.animate(ctx.timeSec, actualSpeed, false);
  }

  public dispose(): void {
    this.rig.dispose();
  }
}
