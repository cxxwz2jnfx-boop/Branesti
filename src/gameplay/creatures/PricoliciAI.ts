import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { ElevationModel } from '../../gis/ElevationModel';
import { createHoundRig } from '../../world/HumanoidRig';
import type { Perception } from '../Perception';
import type { CreatureContext } from './PandarAI';
import { PathFollower } from './PathFollower';

export interface PricoliciUnit {
  id: string;
  rig: ReturnType<typeof createHoundRig>;
  position: THREE.Vector3;
  target: THREE.Vector3;
  pathFollower: PathFollower;
  yaw: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  scaredUntil: number;
  attackCooldown: number;
  active: boolean;
}

/**
 * Pricolicii - Fast nocturnal hound packs (2-4) patrolling open roads & fields.
 * Unlock at CL3 (Day 15+), active 21:00-05:00. Cannot open doors; a thrown flare scares the pack for 12 s
 */
export class PricoliciAI {
  public readonly group = new THREE.Group();
  public readonly units: PricoliciUnit[] = [];
  private elevation: ElevationModel;
  private perception: Perception;
  private bus: EventBus;

  constructor(elevation: ElevationModel, perception: Perception, bus: EventBus, maxUnits = 4) {
    this.elevation = elevation;
    this.perception = perception;
    this.bus = bus;

    for (let i = 0; i < maxUnits; i++) {
      const rig = createHoundRig();
      rig.root.visible = false;
      this.group.add(rig.root);
      this.units.push({
        id: `pricolici_${i + 1}`,
        rig,
        position: new THREE.Vector3(),
        target: new THREE.Vector3(),
        pathFollower: new PathFollower(),
        yaw: 0,
        hp: 55,
        maxHp: 55,
        hitFlash: 0,
        scaredUntil: 0,
        attackCooldown: 0,
        active: false,
      });
    }
  }

  public spawnPack(cx: number, cz: number, count = 3, hpScale = 1.0): void {
    let spawned = 0;
    for (const u of this.units) {
      if (u.active) continue;
      if (spawned >= count) break;
      const ox = (spawned - 1) * 3.5;
      const oz = (spawned % 2) * 3.2;
      const y = this.elevation.getWalkableHeight(cx + ox, cz + oz);
      u.position.set(cx + ox, y, cz + oz);
      u.target.copy(u.position);
      u.maxHp = Math.round(55 * hpScale);
      u.hp = u.maxHp;
      u.hitFlash = 0;
      u.active = true;
      u.pathFollower.reset();
      u.rig.root.visible = true;
      u.rig.root.scale.set(1, 1, 1);
      u.rig.root.position.copy(u.position);
      spawned++;
    }
  }

  public damageUnit(u: PricoliciUnit, amount: number): boolean {
    if (!u.active) return false;
    u.hp = Math.max(0, u.hp - amount);
    u.hitFlash = 0.14;
    if (u.hp <= 0) {
      u.active = false;
      u.rig.root.visible = false;
      return true;
    }
    return false;
  }

  public scareWithFlare(x: number, z: number, radius = 32): number {
    const now = performance.now() / 1000;
    let scared = 0;
    for (const u of this.units) {
      if (!u.active) continue;
      if (Math.hypot(u.position.x - x, u.position.z - z) <= radius) {
        u.scaredUntil = now + 12.0;
        // Flee directly away from flare
        const dx = u.position.x - x;
        const dz = u.position.z - z;
        const len = Math.hypot(dx, dz) || 1;
        u.target.set(u.position.x + (dx / len) * 65, 0, u.position.z + (dz / len) * 65);
        scared++;
      }
    }
    return scared;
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
        const s = u.hitFlash > 0 ? 1.1 : 1.0;
        u.rig.root.scale.set(s, s, s);
      }

      const scared = nowWall < u.scaredUntil;
      let speed = scared ? 7.6 : 4.2;

      if (!scared && ctx.playerLayer === 'exterior') {
        const sees = this.perception.canSeeTarget(u.position.x, u.position.z, u.yaw, ctx.playerPos.x, ctx.playerPos.z, {
          isNight: ctx.isNight,
          isFoggy: ctx.isFoggy,
          targetFlashlightOn: ctx.playerFlashlightOn,
          targetHidden: ctx.playerHidden,
          rangeScale: ctx.rangeScale * 1.15,
        });
        if (sees) {
          u.target.copy(ctx.playerPos);
          speed = 6.5;
        } else {
          const noise = this.perception.getLoudestHeardNoise(u.position.x, u.position.z, 1.15);
          if (noise) {
            u.target.set(noise.x, noise.y, noise.z);
            speed = 5.4;
          }
        }

        const dist = Math.hypot(u.position.x - ctx.playerPos.x, u.position.z - ctx.playerPos.z);
        if (dist < 1.8 && !ctx.playerHidden && u.attackCooldown <= 0) {
          u.attackCooldown = 1.9;
          ctx.damagePlayer(12, 'Pricolicii');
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
        0.95
      );
      const dx = sx - u.position.x;
      const dz = sz - u.position.z;
      const d = Math.hypot(dx, dz);
      let moved = 0;
      if (d > 0.55) {
        u.yaw = Math.atan2(dx, dz);
        const step = Math.min(d, speed * ctx.dt);
        const nx = u.position.x + (dx / d) * step;
        const nz = u.position.z + (dz / d) * step;
        const ny = this.elevation.getWalkableHeight(nx, nz);
        if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
          u.position.set(nx, ny, nz);
          moved = speed;
        }
      }

      u.rig.root.position.copy(u.position);
      u.rig.root.rotation.y = u.yaw;
      u.rig.animate(ctx.timeSec + i, moved);
    }
  }

  public dispose(): void {
    for (const u of this.units) u.rig.dispose();
  }
}
