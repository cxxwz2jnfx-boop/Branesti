import * as THREE from 'three';
import { PALETTE } from '../config/Palette';

export interface LampSocket {
  id: number;
  x: number;
  y: number;
  z: number;
  baseIntensity: number;
  color: number;
  distance: number;
  flickerPhase: number;
  disabledUntil: number; // Blackout from Oliver Varga Leonard or grid outage
  sectorDisabled?: boolean; // Persistent tactical blackout from flipping a street Breaker Box
  isParkLamp?: boolean;
  isDn3?: boolean;
  bulbMeshIndex?: number;
}

/**
 * Dynamic PointLight Pool for sodium streetlamps.
 * Only the nearest 6-12 active lamps receive real Three.js PointLights as the player moves.
 */
export class StreetlightPool {
  private lights: THREE.PointLight[] = [];
  private sockets: LampSocket[] = [];
  private parent: THREE.Object3D;
  private maxLights: number;
  private globalBlackout = false;
  private nightFactor = 0;

  constructor(parent: THREE.Object3D, maxLights = 6) {
    this.parent = parent;
    this.maxLights = maxLights;
    this.allocate(maxLights);
  }

  public setPoolSize(count: number): void {
    const clamped = Math.max(4, Math.min(12, Math.floor(count)));
    if (clamped === this.maxLights) return;
    this.maxLights = clamped;
    for (const l of this.lights) {
      this.parent.remove(l);
    }
    this.lights = [];
    this.allocate(clamped);
  }

  private allocate(count: number): void {
    for (let i = 0; i < count; i++) {
      // always keep light.visible = true (modulate intensity to 0 when unused)
      // so Three.js never changes NUM_POINT_LIGHTS or triggers WebGL2/D3D11 shader recompile spikes
      const light = new THREE.PointLight(PALETTE.sodiumLamp, 0, 42, 1.38);
      light.castShadow = false;
      light.visible = true;
      this.parent.add(light);
      this.lights.push(light);
    }
  }

  public registerLamp(socket: Omit<LampSocket, 'id' | 'disabledUntil'>): LampSocket {
    const s: LampSocket = {
      ...socket,
      id: this.sockets.length,
      disabledUntil: 0,
    };
    this.sockets.push(s);
    return s;
  }

  public getSockets(): readonly LampSocket[] {
    return this.sockets;
  }

  public setGlobalBlackout(active: boolean): void {
    this.globalBlackout = active;
  }

  public setNightFactor(factor: number): void {
    this.nightFactor = Math.max(0, Math.min(1, factor));
  }

  public setSectorPower(x: number, z: number, radius: number, powered: boolean): number {
    const r2 = radius * radius;
    let affected = 0;
    for (const s of this.sockets) {
      const dx = s.x - x;
      const dz = s.z - z;
      if (dx * dx + dz * dz <= r2) {
        s.sectorDisabled = !powered;
        affected++;
      }
    }
    return affected;
  }

  public disableNear(x: number, z: number, radius: number, nowSec: number, durationSec: number): number {
    const r2 = radius * radius;
    let affected = 0;
    for (const s of this.sockets) {
      const dx = s.x - x;
      const dz = s.z - z;
      if (dx * dx + dz * dz <= r2) {
        if (s.disabledUntil < nowSec + 0.5) {
          affected++;
        }
        s.disabledUntil = Math.max(s.disabledUntil, nowSec + durationSec);
      }
    }
    return affected;
  }

  public update(playerX: number, playerZ: number, nowSec: number, dread: number): void {
    if (this.globalBlackout || this.nightFactor <= 0.02 || this.sockets.length === 0) {
      for (const l of this.lights) {
        l.intensity = 0;
      }
      return;
    }

    // Pick nearest active sockets (partial selection without allocating huge arrays)
    const maxDist2 = 95 * 95;
    const best: { socket: LampSocket; d2: number }[] = [];

    for (let i = 0; i < this.sockets.length; i++) {
      const s = this.sockets[i];
      if (s.sectorDisabled || s.disabledUntil > nowSec) continue;
      const dx = s.x - playerX;
      const dz = s.z - playerZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > maxDist2) continue;

      if (best.length < this.maxLights) {
        best.push({ socket: s, d2 });
        if (best.length === this.maxLights) {
          best.sort((a, b) => a.d2 - b.d2);
        }
      } else if (d2 < best[best.length - 1].d2) {
        best[best.length - 1] = { socket: s, d2 };
        best.sort((a, b) => a.d2 - b.d2);
      }
    }

    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i];
      if (i < best.length) {
        const s = best[i].socket;
        light.position.set(s.x, s.y, s.z);
        light.color.setHex(s.color);
        light.distance = s.distance;
        const flickerWave = Math.sin(nowSec * (9.5 + dread * 18) + s.flickerPhase) * Math.sin(nowSec * 4.1 + s.id);
        const flickerDip = s.id % 4 === 0 && flickerWave > 0.85 ? 0.16 : dread > 0.28 && flickerWave > 0.88 ? 0.24 : 1.0;
        light.intensity = s.baseIntensity * 1.24 * this.nightFactor * flickerDip;
      } else {
        light.intensity = 0;
      }
    }
  }

  public dispose(): void {
    for (const l of this.lights) {
      this.parent.remove(l);
    }
    this.lights = [];
    this.sockets = [];
  }
}
