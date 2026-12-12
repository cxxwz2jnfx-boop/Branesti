import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { ElevationModel } from '../../gis/ElevationModel';
import { createHumanoidRig, type AnimatedHumanoid } from '../../world/HumanoidRig';
import type { Perception } from '../Perception';
import type { CreatureContext } from './PandarAI';
import { PathFollower } from './PathFollower';

export interface SmilerUnit {
  id: string;
  rig: AnimatedHumanoid;
  position: THREE.Vector3;
  target: THREE.Vector3;
  pathFollower: PathFollower;
  yaw: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  stunnedUntil: number;
  attackCooldown: number;
  active: boolean;
}

/**
 * Smiler enemy AI (pale nocturnal street roamers).
 * Active 19:30-05:30 (3 + 2 per CL above 1, up to 13 at CL6).
 * Patrol streets, tap on Safe House windows during sieges, blocked by wards & running sewer water, flash stuns 1.5 s.
 */
export class SmilerAI {
  public readonly group = new THREE.Group();
  public readonly units: SmilerUnit[] = [];
  private elevation: ElevationModel;
  private perception: Perception;
  private bus: EventBus;

  constructor(elevation: ElevationModel, perception: Perception, bus: EventBus, maxUnits = 8) {
    this.elevation = elevation;
    this.perception = perception;
    this.bus = bus;

    for (let i = 0; i < maxUnits; i++) {
      const rig = createHumanoidRig('smiler');
      rig.root.visible = false;
      this.group.add(rig.root);
      this.units.push({
        id: `smiler_${i + 1}`,
        rig,
        position: new THREE.Vector3(),
        target: new THREE.Vector3(),
        pathFollower: new PathFollower(),
        yaw: 0,
        hp: 65,
        maxHp: 65,
        hitFlash: 0,
        stunnedUntil: 0,
        attackCooldown: 0,
        active: false,
      });
    }

    this.bus.on('cameraFlashFired', (ev) => {
      const now = performance.now() / 1000;
      for (const u of this.units) {
        if (!u.active) continue;
        const dx = u.position.x - ev.x;
        const dz = u.position.z - ev.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= CONSTANTS.CAMERA_DSLR.FLASH_STUN_RANGE) {
          const dot = (dx * ev.dirX + dz * ev.dirZ) / (dist || 1);
          if (dot > 0.3 || dist < 6) {
            u.stunnedUntil = Math.max(u.stunnedUntil, now + CONSTANTS.CAMERA_DSLR.FLASH_STUN_SMILER_SEC);
          }
        }
      }
    });
  }

  public spawnUnit(x: number, z: number, hpScale = 1.0): SmilerUnit | null {
    const slot = this.units.find((u) => !u.active);
    if (!slot) return null;
    const y = this.elevation.getWalkableHeight(x, z);
    slot.position.set(x, y, z);
    slot.target.set(x, y, z);
    slot.maxHp = Math.round(65 * hpScale);
    slot.hp = slot.maxHp;
    slot.hitFlash = 0;
    slot.active = true;
    slot.pathFollower.reset();
    slot.rig.root.visible = true;
    slot.rig.root.scale.set(1, 1, 1);
    slot.rig.root.position.copy(slot.position);
    return slot;
  }

  public damageUnit(u: SmilerUnit, amount: number): boolean {
    if (!u.active) return false;
    u.hp = Math.max(0, u.hp - amount);
    u.hitFlash = 0.14;
    u.stunnedUntil = Math.max(u.stunnedUntil, performance.now() / 1000 + 0.28);
    if (u.hp <= 0) {
      u.active = false;
      u.rig.root.visible = false;
      return true;
    }
    return false;
  }

  public despawnAll(): void {
    for (const u of this.units) {
      u.active = false;
      u.rig.root.visible = false;
    }
  }

  public activeCount(): number {
    return this.units.filter((u) => u.active).length;
  }

  public update(ctx: CreatureContext): void {
    const nowWall = performance.now() / 1000;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.active) continue;
      u.attackCooldown = Math.max(0, u.attackCooldown - ctx.dt);
      if (u.hitFlash > 0) {
        u.hitFlash = Math.max(0, u.hitFlash - ctx.dt);
        const s = u.hitFlash > 0 ? 1.08 : 1.0;
        u.rig.root.scale.set(s, s, s);
      }

      if (nowWall < u.stunnedUntil) {
        u.rig.animate(ctx.timeSec, 0, true);
        continue;
      }

      const dist = Math.hypot(u.position.x - ctx.playerPos.x, u.position.z - ctx.playerPos.z);
      let speed = 2.8;

      if (ctx.playerLayer === 'exterior') {
        const sees = this.perception.canSeeTarget(u.position.x, u.position.z, u.yaw, ctx.playerPos.x, ctx.playerPos.z, {
          isNight: ctx.isNight,
          isFoggy: ctx.isFoggy,
          targetFlashlightOn: ctx.playerFlashlightOn,
          targetHidden: ctx.playerHidden,
          rangeScale: ctx.rangeScale,
        });

        if (sees) {
          u.target.copy(ctx.playerPos);
          speed = ctx.cordonLevel >= 6 ? 5.2 : 4.35;
        } else {
          const noise = this.perception.getLoudestHeardNoise(u.position.x, u.position.z, 1.0);
          if (noise) {
            u.target.set(noise.x, noise.y, noise.z);
            speed = 3.5;
          } else if (Math.hypot(u.target.x - u.position.x, u.target.z - u.position.z) < 3.5) {
            const a = ctx.timeSec * 0.4 + i * 2.1;
            u.target.set(ctx.playerPos.x + Math.cos(a) * 48, 0, ctx.playerPos.z + Math.sin(a) * 48);
          }
        }

        if (dist < 1.9 && !ctx.playerHidden && u.attackCooldown <= 0) {
          u.attackCooldown = 2.2;
          ctx.damagePlayer(14, 'Cei de Afara');
          this.bus.emit('sfxTrigger', { id: 'horror_sting' });
        }
      }

      const [sx, sz] = u.pathFollower.getSteeringTarget(
        ctx.dt,
        u.position.x,
        u.position.z,
        u.target.x,
        u.target.z,
        ctx.navGrid,
        1.1
      );
      const dx = sx - u.position.x;
      const dz = sz - u.position.z;
      const d = Math.hypot(dx, dz);
      let movedSpeed = 0;
      if (d > 0.55) {
        u.yaw = Math.atan2(dx, dz);
        const step = Math.min(d, speed * ctx.dt);
        const nx = u.position.x + (dx / d) * step;
        const nz = u.position.z + (dz / d) * step;
        const ny = this.elevation.getWalkableHeight(nx, nz);
        if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
          u.position.set(nx, ny, nz);
          movedSpeed = speed;
        }
      }

      u.rig.root.position.copy(u.position);
      u.rig.root.rotation.y = u.yaw;
      u.rig.animate(ctx.timeSec + i, movedSpeed, false);
    }
  }

  public dispose(): void {
    for (const u of this.units) u.rig.dispose();
  }
}
