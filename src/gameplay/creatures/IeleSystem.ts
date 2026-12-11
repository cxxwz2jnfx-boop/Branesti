import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { BranestiGIS } from '../../gis/BranestiGIS';
import { createHumanoidRig, type AnimatedHumanoid } from '../../world/HumanoidRig';

/**
 * Ielele - Translucent ice-blue lake spirits hovering along Lake Pustnicu & Bridge Pustnicu.
 * Active 23:00-04:00. Clearly visible only in Camera Night Vision IR or viewfinder.
 * Looking too long drains sanity and slows movement (trance). Camera Xenon flash breaks trance immediately
 */
export class IeleSystem {
  public readonly group = new THREE.Group();
  public readonly positions: THREE.Vector3[] = [];
  public tranceAmount = 0; // 0..1
  public active = false;

  private rigs: AnimatedHumanoid[] = [];
  private center = new THREE.Vector3();
  private dispersedUntil = 0;
  private bus: EventBus;

  constructor(gis: BranestiGIS, bus: EventBus) {
    this.bus = bus;
    const pod = gis.getLandmark('pod');
    this.center.set(pod.x, CONSTANTS.WORLD.WATER_LEVEL + 1.4, pod.z);

    for (let i = 0; i < 3; i++) {
      const rig = createHumanoidRig('iele');
      this.group.add(rig.root);
      this.rigs.push(rig);
      this.positions.push(this.center.clone());
    }
    this.group.visible = false;

    this.bus.on('cameraFlashFired', (ev) => {
      if (!this.active) return;
      const dist = Math.hypot(this.center.x - ev.x, this.center.z - ev.z);
      if (dist < 42) {
        this.tranceAmount = 0;
        this.dispersedUntil = performance.now() / 1000 + 25;
        this.bus.emit('toast', { text: 'Blițul a rupt vraja Ielelor!', kind: 'success' });
      }
    });
  }

  public update(
    dt: number,
    timeSec: number,
    hour: number,
    cameraPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    irOrViewfinderActive: boolean,
    creaturesEnabled: boolean,
    adjustSanity: (delta: number) => void
  ): number {
    const inHours = hour >= 23.0 || hour < 4.0;
    const nowWall = performance.now() / 1000;
    this.active = creaturesEnabled && inHours && nowWall > this.dispersedUntil;

    if (!this.active) {
      this.group.visible = false;
      this.tranceAmount = Math.max(0, this.tranceAmount - dt * 2);
      return 1.0;
    }

    // Clearly visible in Camera IR / viewfinder; ghostly faint to naked eye
    this.group.visible = irOrViewfinderActive || Math.hypot(cameraPos.x - this.center.x, cameraPos.z - this.center.z) < 28;

    let lookingAtIele = false;
    for (let i = 0; i < this.rigs.length; i++) {
      const angle = timeSec * 0.45 + (i * Math.PI * 2) / 3;
      const r = 14 + Math.sin(timeSec * 0.7 + i) * 4;
      const x = this.center.x + Math.cos(angle) * r;
      const z = this.center.z + Math.sin(angle) * r;
      const y = CONSTANTS.WORLD.WATER_LEVEL + 1.55 + Math.sin(timeSec * 1.9 + i * 2) * 0.35;
      this.positions[i].set(x, y, z);
      this.rigs[i].root.position.set(x, y, z);
      this.rigs[i].root.lookAt(cameraPos.x, y, cameraPos.z);
      this.rigs[i].animate(timeSec, 0.5, false);

      const to = this.positions[i].clone().sub(cameraPos);
      const d = to.length();
      if (d < 36) {
        const dot = to.divideScalar(d).dot(cameraDir);
        if (dot > 0.8) lookingAtIele = true;
      }
    }

    if (lookingAtIele) {
      this.tranceAmount = Math.min(1, this.tranceAmount + dt * 0.45);
      adjustSanity(-4.5 * dt);
    } else {
      this.tranceAmount = Math.max(0, this.tranceAmount - dt * 0.8);
    }

    // Returns movement speed multiplier (slows up to 48% under Iele trance)
    return 1.0 - this.tranceAmount * 0.48;
  }

  public dispose(): void {
    for (const r of this.rigs) r.dispose();
  }
}
