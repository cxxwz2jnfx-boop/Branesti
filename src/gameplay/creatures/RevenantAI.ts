import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { ElevationModel } from '../../gis/ElevationModel';
import { createHumanoidRig, type AnimatedHumanoid } from '../../world/HumanoidRig';
import type { Perception } from '../Perception';
import type { CreatureContext } from './PandarAI';
import { PathFollower } from './PathFollower';

export interface RevenantUnit {
  id: string;
  rig: AnimatedHumanoid;
  position: THREE.Vector3;
  target: THREE.Vector3;
  pathFollower: PathFollower;
  yaw: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  staggeredUntil: number;
  attackCooldown: number;
  active: boolean;
}

/**
 * Revenant enemy AI (slow hearing-based stalkers).
 * Unlocks at CL2 (Week 2+), active 21:00-05:00 near the church, cemetery, and side streets.
 * Blind (hearing-only, 1.4x sensitivity). Blocked by wards; Apa Sfintita staggers for 4 s.
 */
export class RevenantAI {
  public readonly group = new THREE.Group();
  public readonly units: RevenantUnit[] = [];
  private elevation: ElevationModel;
  private perception: Perception;
  private bus: EventBus;

  constructor(elevation: ElevationModel, perception: Perception, bus: EventBus, maxUnits = 6) {
    this.elevation = elevation;
    this.perception = perception;
    this.bus = bus;

    for (let i = 0; i < maxUnits; i++) {
      const rig = createHumanoidRig('revenant');
      rig.root.visible = false;
      this.group.add(rig.root);
      this.units.push({
        id: `strigoi_${i + 1}`,
        rig,
        position: new THREE.Vector3(),
        target: new THREE.Vector3(),
        pathFollower: new PathFollower(),
        yaw: 0,
        hp: 85,
        maxHp: 85,
        hitFlash: 0,
        staggeredUntil: 0,
        attackCooldown: 0,
        active: false,
      });
    }
  }

  public spawnUnit(x: number, z: number, hpScale = 1.0): RevenantUnit | null {
    const slot = this.units.find((u) => !u.active);
    if (!slot) return null;
    const y = this.elevation.getWalkableHeight(x, z);
    slot.position.set(x, y, z);
    slot.target.set(x, y, z);
    slot.maxHp = Math.round(85 * hpScale);
    slot.hp = slot.maxHp;
    slot.hitFlash = 0;
    slot.active = true;
    slot.pathFollower.reset();
    slot.rig.root.visible = true;
    slot.rig.root.scale.set(1, 1, 1);
    slot.rig.root.position.copy(slot.position);
    return slot;
  }

  public damageUnit(u: RevenantUnit, amount: number): boolean {
    if (!u.active) return false;
    u.hp = Math.max(0, u.hp - amount);
    u.hitFlash = 0.14;
    u.staggeredUntil = Math.max(u.staggeredUntil, performance.now() / 1000 + 0.35);
    if (u.hp <= 0) {
      u.active = false;
      u.rig.root.visible = false;
      return true;
    }
    return false;
  }

  public staggerNear(x: number, z: number, radius = 10): number {
    const now = performance.now() / 1000;
    let count = 0;
    for (const u of this.units) {
      if (!u.active) continue;
      if (Math.hypot(u.position.x - x, u.position.z - z) <= radius) {
        u.staggeredUntil = now + 4.0;
        count++;
      }
    }
    return count;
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

      if (nowWall < u.staggeredUntil) {
        u.rig.animate(ctx.timeSec, 0, true);
        continue;
      }

      // Strictly blind: reacts only to 1.4x hearing sensitivity
      let speed = 2.05;
      const noise = this.perception.getLoudestHeardNoise(u.position.x, u.position.z, 1.4);
      if (noise) {
        u.target.set(noise.x, noise.y, noise.z);
        speed = 2.95;
      } else if (Math.hypot(u.target.x - u.position.x, u.target.z - u.position.z) < 3) {
        const a = ctx.timeSec * 0.2 + i * 1.7;
        u.target.set(u.position.x + Math.cos(a) * 28, 0, u.position.z + Math.sin(a) * 28);
      }

      const dist = Math.hypot(u.position.x - ctx.playerPos.x, u.position.z - ctx.playerPos.z);
      if (ctx.playerLayer === 'exterior' && dist < 1.85 && !ctx.playerHidden && u.attackCooldown <= 0) {
        u.attackCooldown = 2.6;
        ctx.damagePlayer(18, 'Strigoii');
        this.bus.emit('sfxTrigger', { id: 'horror_sting' });
      }

      const [sx, sz] = u.pathFollower.getSteeringTarget(
        ctx.dt,
        u.position.x,
        u.position.z,
        u.target.x,
        u.target.z,
        ctx.navGrid,
        1.25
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
      u.rig.animate(ctx.timeSec + i, moved, false);
    }
  }

  public dispose(): void {
    for (const u of this.units) u.rig.dispose();
  }
}
