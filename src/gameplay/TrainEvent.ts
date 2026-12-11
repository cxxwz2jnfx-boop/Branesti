import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { ElevationModel } from '../gis/ElevationModel';
import type { LandmarksBuilder } from '../world/LandmarksBuilder';

/**
 * CFR Railway Passenger Train by day + Trenul Fantoma at 00:00.
 * Drops barriers, flashes alternating red lamps, rings CFR crossing bell, and glides past station Branesti-Sat
 * with glowing windows full of motionless silhouettes
 */
export class TrainEvent {
  public readonly group = new THREE.Group();
  public isRunning = false;
  public isGhostTrain = false;
  public readonly trainHeadPos = new THREE.Vector3();

  private railPath: [number, number][];
  private progress = 0; // -450 .. +450 m along rail around station
  private haltaCenter: THREE.Vector3;
  private railDir: THREE.Vector2;
  private windowMat: THREE.MeshBasicMaterial;
  private headLight: THREE.SpotLight;
  private headTarget = new THREE.Object3D();
  private disposables: { dispose: () => void }[] = [];
  private dayTrainTimer = 110;
  private lastMidnightDay = 0;
  private bellTimer = 0;

  private elevation: ElevationModel;
  private landmarks: LandmarksBuilder;
  private bus: EventBus;

  constructor(
    railPath: [number, number][],
    haltaPos: { x: number; z: number },
    elevation: ElevationModel,
    landmarks: LandmarksBuilder,
    bus: EventBus
  ) {
    this.railPath = railPath;
    this.elevation = elevation;
    this.landmarks = landmarks;
    this.bus = bus;
    this.haltaCenter = new THREE.Vector3(haltaPos.x, elevation.getHeight(haltaPos.x, haltaPos.z), haltaPos.z);

    // Derive tangent along the real CFR railway line
    if (railPath.length >= 2) {
      const a = railPath[0];
      const b = railPath[railPath.length - 1];
      this.railDir = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize();
    } else {
      this.railDir = new THREE.Vector2(0.996, 0.08);
    }

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // Build stylized 4-car Romanian CFR train with lit windows + dark silhouette figures inside
    const hullMat = track(new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.72 }));
    const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xb8352e, roughness: 0.7 }));
    this.windowMat = track(new THREE.MeshBasicMaterial({ color: 0xffd58a }));
    const silMat = track(new THREE.MeshBasicMaterial({ color: 0x090b10 }));

    const carGeo = track(new THREE.BoxGeometry(2.9, 3.3, 16.5));
    const stripeGeo = track(new THREE.BoxGeometry(2.94, 0.45, 16.55));
    const winGeo = track(new THREE.BoxGeometry(2.96, 0.95, 13.5));
    const silGeo = track(new THREE.BoxGeometry(3.0, 0.78, 0.42));

    for (let c = 0; c < 4; c++) {
      const car = new THREE.Group();
      car.position.z = -c * 17.6;
      const body = new THREE.Mesh(carGeo, hullMat);
      body.position.y = 2.05;
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 1.3;
      const win = new THREE.Mesh(winGeo, this.windowMat);
      win.position.y = 2.5;
      car.add(body, stripe, win);

      // Motionless silhouettes inside each compartment window
      for (let s = -5; s <= 5; s += 2.2) {
        const sil = new THREE.Mesh(silGeo, silMat);
        sil.position.set(0, 2.42, s);
        car.add(sil);
      }
      this.group.add(car);
    }

    this.headLight = new THREE.SpotLight(0xfff1cc, 90, 75, 0.5, 0.4, 1.1);
    this.headLight.position.set(0, 2.2, 8.5);
    this.headTarget.position.set(0, 1.4, 34);
    this.headLight.target = this.headTarget;
    this.group.add(this.headLight, this.headTarget);

    this.group.visible = false;
    void this.railPath;
  }

  public triggerTrain(ghost: boolean): void {
    this.isRunning = true;
    this.isGhostTrain = ghost;
    this.progress = -440;
    this.group.visible = true;
    this.windowMat.color.setHex(ghost ? PALETTE.irGreen : 0xffd58a);
    this.headLight.color.setHex(ghost ? 0x9fd8e6 : 0xfff1cc);
    if (ghost) {
      this.bus.emit('subtitle', { text: RO.HORROR_BEATS.GHOST_TRAIN, duration: 6.0 });
    }
    this.bus.emit('sfxTrigger', { id: 'train_pass', x: this.haltaCenter.x, y: this.haltaCenter.y + 2, z: this.haltaCenter.z });
  }

  public update(dt: number, timeSec: number, day: number, hour: number): void {
    // 00:00 Trenul Fantoma trigger
    if (hour >= 0 && hour < 0.15 && this.lastMidnightDay !== day && !this.isRunning) {
      this.lastMidnightDay = day;
      this.triggerTrain(true);
    }

    // Occasional daytime passenger train
    if (!this.isRunning && hour >= 7 && hour <= 18) {
      this.dayTrainTimer -= dt;
      if (this.dayTrainTimer <= 0) {
        this.dayTrainTimer = 150;
        this.triggerTrain(false);
      }
    }

    if (this.isRunning) {
      const speed = this.isGhostTrain ? 26 : 34;
      this.progress += speed * dt;
      const x = this.haltaCenter.x + this.railDir.x * this.progress;
      const z = this.haltaCenter.z + this.railDir.y * this.progress;
      const y = this.elevation.getHeight(x, z) + 0.32;
      this.group.position.set(x, y, z);
      this.group.rotation.y = Math.atan2(this.railDir.x, this.railDir.y);
      this.trainHeadPos.set(x, y + 2.2, z);

      this.bellTimer -= dt;
      if (this.bellTimer <= 0) {
        this.bellTimer = 1.1;
        this.bus.emit('sfxTrigger', { id: 'crossing_bell', x: this.haltaCenter.x - 28, y: this.haltaCenter.y + 2, z: this.haltaCenter.z });
      }

      if (this.progress > 480) {
        this.isRunning = false;
        this.isGhostTrain = false;
        this.group.visible = false;
      }
    }

    this.landmarks.setCrossingState(this.isRunning, timeSec);
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
