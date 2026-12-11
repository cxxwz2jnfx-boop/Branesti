import type * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { StreetlightPool } from '../core/Pools';
import type { TimeWeatherSystem } from '../time/TimeWeatherSystem';
import type { RupturaShatterOverlay } from '../ui/RupturaShatterOverlay';
import type { CinematicDirector, RupturaBranch } from './CinematicDirector';

/**
 * Coordinates the iconic Shattering "Day 8" Ruptura Event:
 * - Phase 1 (0.0-2.8 s): Giant crimson Day 8 detaches center-screen, cracks spread, bursts at 1.8 s into 35+ shards while lamps snap out
 * - Infinite Mode: 90 s survivable blackout & cordon level escalation storm (CL + 1).
 * - Hardcore 7-Day Mode: hands off cleanly at 2.8 s into CinematicDirector Branch A (Police Raid) or Branch B (Pandar Ambush).
 */
export class RupturaSequence {
  public phase: 'idle' | 'shatter' | 'storm' | 'cinematic' = 'idle';
  public stormRemaining = 0;

  private phaseTimer = 0;
  private activeBranch: RupturaBranch = 'infinite';
  private shatterOverlay: RupturaShatterOverlay;
  private cinematic: CinematicDirector;
  private weather: TimeWeatherSystem;
  private lightPool: StreetlightPool;
  private bus: EventBus;
  private playerPosSnapshot = { x: 0, y: 0, z: 0 };
  private playerYawSnapshot = 0;
  private onEnterCinematic?: () => void;
  private onFinishEndScreen?: (outcome: 'ruptura_police' | 'ruptura_entity') => void;

  constructor(
    shatterOverlay: RupturaShatterOverlay,
    cinematic: CinematicDirector,
    weather: TimeWeatherSystem,
    lightPool: StreetlightPool,
    bus: EventBus
  ) {
    this.shatterOverlay = shatterOverlay;
    this.cinematic = cinematic;
    this.weather = weather;
    this.lightPool = lightPool;
    this.bus = bus;
  }

  public trigger(
    dayNumber: number,
    branch: RupturaBranch,
    playerPos: THREE.Vector3,
    playerYaw: number,
    callbacks: {
      onEnterCinematic: () => void;
      onFinishEndScreen: (outcome: 'ruptura_police' | 'ruptura_entity') => void;
    }
  ): void {
    this.phase = 'shatter';
    this.phaseTimer = 0;
    this.activeBranch = branch;
    this.playerPosSnapshot = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
    this.playerYawSnapshot = playerYaw;
    this.onEnterCinematic = callbacks.onEnterCinematic;
    this.onFinishEndScreen = callbacks.onFinishEndScreen;

    this.shatterOverlay.start(dayNumber, () => {
      // Called at exact 1.8 s burst moment
      this.lightPool.setGlobalBlackout(true);
      this.weather.blackoutActive = true;
      this.bus.emit('sfxTrigger', { id: 'ruptura_shatter' });
    });
    this.bus.emit('sfxTrigger', { id: 'glass_crack' });

    if (branch !== 'infinite') {
      this.onEnterCinematic();
    }
  }

  public update(dt: number, camera: THREE.PerspectiveCamera, playerPos: THREE.Vector3): void {
    if (this.phase === 'idle') return;

    this.shatterOverlay.update(dt);

    if (this.phase === 'shatter') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= CONSTANTS.RUPTURA.SHATTER_PHASE_SEC) {
        if (this.activeBranch === 'infinite') {
          this.phase = 'storm';
          this.stormRemaining = CONSTANTS.RUPTURA.INFINITE_STORM_SEC;
          this.weather.setWeather('ceata_rosie');
          this.bus.emit('toast', { text: `${RO.RUPTURA.INFINITE_TITLE} — ${RO.RUPTURA.INFINITE_SUB}`, kind: 'danger' });
        } else {
          this.phase = 'cinematic';
          this.cinematic.startFinale(this.activeBranch, playerPos.clone(), this.playerYawSnapshot);
        }
      }
    } else if (this.phase === 'storm') {
      this.stormRemaining -= dt;
      if (this.stormRemaining <= 0) {
        this.phase = 'idle';
        this.weather.blackoutActive = false;
        this.lightPool.setGlobalBlackout(false);
        this.bus.emit('rupturaEnded', { day: 8 });
        this.bus.emit('toast', { text: RO.RUPTURA.INFINITE_SURVIVED, kind: 'success' });
      }
    } else if (this.phase === 'cinematic') {
      this.cinematic.update(dt, camera, this.weather, this.lightPool, (outcome) => {
        this.phase = 'idle';
        this.shatterOverlay.hide();
        this.onFinishEndScreen?.(outcome);
      });
    }
    void this.playerPosSnapshot;
  }

  public reset(): void {
    this.phase = 'idle';
    this.stormRemaining = 0;
    this.weather.blackoutActive = false;
    this.lightPool.setGlobalBlackout(false);
    this.shatterOverlay.hide();
    this.cinematic.stop();
  }
}
