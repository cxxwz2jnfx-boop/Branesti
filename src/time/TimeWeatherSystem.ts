import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import type { WeatherState } from '../config/Constants';
import type { EventBus } from '../core/EventBus';
import type { EclipsePhaseId } from '../core/QAHooks';
import { SeededRandom } from '../core/Random';
import type { SkyAndFog } from '../materials/SkyAndFog';
import type { StylizedPalette } from '../materials/StylizedPalette';
import type { WaterShader } from '../materials/WaterShader';

/**
 * Unified Time-of-Day lighting rig, weather state machine, instanced rain, lightning flashes,
 * texel-snapped directional shadow frustum (no shadow shimmer), and red fog.
 */
export class TimeWeatherSystem {
  public readonly sunMoonLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fog: THREE.FogExp2;
  public weather: WeatherState = 'innorat';
  public eclipseFactor = 1.0; // 0.35 = Penumbra eclipse daylight, 1.0 = Totalitate near-black night
  public eclipsePhase: EclipsePhaseId = 'TOTALITATE';
  public lampFactor = 1.0; // 0..1 intensity for streetlamps and lit building windows
  public nightFactor = 1.0; // Mirror of eclipseFactor for legacy consumers
  public rainIntensity = 0;
  public fogDensity = 0.0022;
  public lightningFlash = 0;
  public windStrength = 0.16;
  public blackoutActive = false;

  private weatherTimer = 95;
  private rng = new SeededRandom(52026);
  private rainMesh: THREE.InstancedMesh;
  private rainDrops: { ox: number; oy: number; oz: number; speed: number }[] = [];
  private rainDummy = new THREE.Object3D();
  private bus: EventBus;
  private fogQualityScale = 1.0;
  private drawDistanceFogScale = 1.0;
  public godRaysEnabled = true;

  private topCol = new THREE.Color();
  private horCol = new THREE.Color();
  private fogCol = new THREE.Color();
  private moonDir = new THREE.Vector3();

  constructor(scene: THREE.Scene, bus: EventBus) {
    this.bus = bus;

    // Single shadow-casting directional light with tight 56 m frustum (sharper shadows AND 4x faster GPU)
    this.sunMoonLight = new THREE.DirectionalLight(0xd4dfe8, 1.45);
    this.sunMoonLight.castShadow = true;
    this.sunMoonLight.shadow.mapSize.set(1024, 1024);
    this.sunMoonLight.shadow.camera.near = 5;
    this.sunMoonLight.shadow.camera.far = 190;
    const d = 56;
    this.sunMoonLight.shadow.camera.left = -d;
    this.sunMoonLight.shadow.camera.right = d;
    this.sunMoonLight.shadow.camera.top = d;
    this.sunMoonLight.shadow.camera.bottom = -d;
    this.sunMoonLight.shadow.bias = -0.0005;
    scene.add(this.sunMoonLight, this.sunMoonLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x6d7d8c, 0x262a23, 0.72);
    scene.add(this.hemiLight);

    this.fog = new THREE.FogExp2(PALETTE.skyDayHorizon, 0.0048);
    scene.fog = this.fog;

    // Fine realistic rain streaks around the player (1 draw call, subtle silver drizzle - never harsh white sticks)
    const dropGeo = new THREE.BoxGeometry(0.0085, 0.52, 0.0085);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0x9ab4cc,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    });
    const count = 420;
    this.rainMesh = new THREE.InstancedMesh(dropGeo, dropMat, count);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < count; i++) {
      this.rainDrops.push({
        ox: this.rng.range(-22, 22),
        oy: this.rng.range(0, 18),
        oz: this.rng.range(-22, 22),
        speed: this.rng.range(16, 24),
      });
    }
    scene.add(this.rainMesh);
  }

  public get isRaining(): boolean {
    return this.weather === 'ploaie' || this.weather === 'furtuna';
  }

  public get isFoggy(): boolean {
    return this.weather === 'ceata' || this.weather === 'ceata_rosie';
  }

  public setShadowQuality(size: 0 | 512 | 1024 | 2048 | 4096): void {
    if (size === 0) {
      this.sunMoonLight.castShadow = false;
    } else {
      this.sunMoonLight.castShadow = true;
      if (this.sunMoonLight.shadow.mapSize.width !== size) {
        this.sunMoonLight.shadow.mapSize.set(size, size);
        this.sunMoonLight.shadow.map?.dispose();
        this.sunMoonLight.shadow.map = null;
      }
    }
  }

  public setVolumetricFogQuality(q: 'low' | 'medium' | 'high'): void {
    this.fogQualityScale = q === 'low' ? 0.82 : q === 'high' ? 1.12 : 1.0;
    this.godRaysEnabled = q !== 'low';
  }

  public setDrawDistance(dist: number): void {
    this.drawDistanceFogScale = dist <= 350 ? 1.48 : dist <= 650 ? 1.08 : dist <= 1100 ? 0.86 : 0.68;
  }

  public reseed(seed: number): void {
    this.rng = new SeededRandom(seed ^ 0x51a7);
    this.weatherTimer = this.rng.range(45, 95);
    const startPool: WeatherState[] = ['innorat', 'ceata', 'ploaie', 'senin'];
    this.setWeather(this.rng.pick(startPool));
  }

  public setWeather(w: WeatherState): void {
    if (this.weather === w) return;
    this.weather = w;
    this.bus.emit('weatherChanged', { weather: w });
  }

  public update(
    dt: number,
    timeSec: number,
    hour: number,
    cordonLevel: number,
    dread: number,
    playerPos: THREE.Vector3,
    isInteriorOrSewer: boolean,
    sky: SkyAndFog,
    water: WaterShader,
    palette: StylizedPalette
  ): void {
    // 1. Seeded weather transitions every ~80-160 real seconds
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = this.rng.range(75, 165);
      const isNight = hour >= 20 || hour < 6;
      const pool: WeatherState[] = isNight
        ? ['ceata', 'innorat', 'ploaie', 'furtuna', 'senin']
        : ['senin', 'innorat', 'ceata', 'ploaie'];
      if (cordonLevel >= 2 && isNight) pool.push('ceata_rosie', 'ceata_rosie');
      this.setWeather(this.rng.pick(pool));
    }

    // 2. Canonical Eclipse Cycle (TOTALITATE / ZORI_ROSII / PENUMBRA / INTUNECARE):
    // Replaces permanent uniform night with 4 atmospheric eclipse phases spanning eclipseFactor [0.35, 1.0].
    const ec = computeEclipseState(hour);
    this.eclipseFactor = ec.eclipseFactor;
    this.eclipsePhase = ec.phase;
    this.lampFactor = ec.lampFactor;
    this.nightFactor = ec.eclipseFactor;

    const penumbraWeight = ec.penumbraWeight; // 1 in PENUMBRA (08-16), 0 in TOTALITATE (22-04)
    const dawnWeight = ec.dawnWeight;         // peak in ZORI_ROSII (04-08)
    const duskWeight = ec.duskWeight;         // peak in INTUNECARE (16-22)

    const totalTop = new THREE.Color(0x03050a);
    const totalHor = new THREE.Color(0x0b101c);
    const dawnTop = new THREE.Color(0x211428);
    const dawnHor = new THREE.Color(0x8e3e30);
    const penTop = new THREE.Color(0x3c4f66);
    const penHor = new THREE.Color(0x8493a2);
    const duskTop = new THREE.Color(0x18132a);
    const duskHor = new THREE.Color(0x662d2f);

    this.topCol
      .copy(totalTop)
      .lerp(penTop, penumbraWeight)
      .lerp(dawnTop, dawnWeight * 0.85)
      .lerp(duskTop, duskWeight * 0.85);
    this.horCol
      .copy(totalHor)
      .lerp(penHor, penumbraWeight)
      .lerp(dawnHor, dawnWeight * 0.9)
      .lerp(duskHor, duskWeight * 0.9);

    if (this.weather === 'ceata_rosie' || (cordonLevel >= 2 && penumbraWeight < 0.25)) {
      const redWeight = this.weather === 'ceata_rosie' ? 0.52 : dread * 0.24;
      this.horCol.lerp(new THREE.Color(PALETTE.redFogTint), redWeight);
      this.topCol.lerp(new THREE.Color(0x210a10), redWeight * 0.55);
    }

    // Lightning flashes during Furtuna
    if (this.weather === 'furtuna' && !isInteriorOrSewer) {
      if (this.lightningFlash <= 0 && this.rng.chance(dt * 0.16)) {
        this.lightningFlash = 1.0;
        this.bus.emit('sfxTrigger', { id: 'thunder' });
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);

    // 3. Eclipsed Black Sun & Corona directional arc positioned dramatically above Branesti skyline
    const arcAngle = -Math.PI * 0.62 + ((hour - 12) / 24) * Math.PI * 0.48;
    const elevAngle = 0.25 + penumbraWeight * 0.14;
    const dirX = Math.cos(arcAngle) * Math.cos(elevAngle);
    const dirY = Math.sin(elevAngle);
    const dirZ = Math.sin(arcAngle) * Math.cos(elevAngle);
    this.moonDir.set(dirX, dirY, dirZ).normalize();

    const snap = 2.0;
    const sx = Math.round(playerPos.x / snap) * snap;
    const sz = Math.round(playerPos.z / snap) * snap;
    this.sunMoonLight.target.position.set(sx, playerPos.y, sz);
    this.sunMoonLight.position.set(sx + dirX * 95, playerPos.y + dirY * 95, sz + dirZ * 95);

    const lightCol = new THREE.Color(0x5b76a3)
      .lerp(new THREE.Color(0xd2e0ee), penumbraWeight)
      .lerp(new THREE.Color(0xe68c60), dawnWeight * 0.85)
      .lerp(new THREE.Color(0xc9765e), duskWeight * 0.78);
    this.sunMoonLight.color.copy(lightCol);
    this.sunMoonLight.intensity =
      (this.blackoutActive ? 0.08 : 0.22 + penumbraWeight * 1.68 + (dawnWeight + duskWeight) * 0.48) +
      this.lightningFlash * 3.8;

    const hemiSky = new THREE.Color(0x1c273b)
      .lerp(new THREE.Color(0x8ea6c2), penumbraWeight)
      .lerp(new THREE.Color(0x6b3e46), (dawnWeight + duskWeight) * 0.6);
    const hemiGround = new THREE.Color(0x090c12).lerp(new THREE.Color(0x313836), penumbraWeight);
    this.hemiLight.color.copy(hemiSky);
    this.hemiLight.groundColor.copy(hemiGround);
    this.hemiLight.intensity = this.blackoutActive
      ? 0.14
      : 0.19 + penumbraWeight * 0.88 + (dawnWeight + duskWeight) * 0.22 + this.lightningFlash * 0.95;

    let targetFog = 0.0084 - penumbraWeight * 0.0046 + dread * 0.0014;
    if (this.weather === 'ceata') targetFog += 0.0024;
    else if (this.weather === 'ceata_rosie') targetFog += 0.0028;
    else if (this.weather === 'ploaie') targetFog += 0.001;
    else if (this.weather === 'furtuna') targetFog += 0.0016;
    if (this.blackoutActive) targetFog = Math.max(targetFog, 0.013);
    targetFog *= this.fogQualityScale * this.drawDistanceFogScale;

    this.fogDensity = isInteriorOrSewer ? 0.016 : targetFog;
    this.fogCol.copy(isInteriorOrSewer ? new THREE.Color(0x0c0e14) : this.horCol);
    this.fog.color.copy(this.fogCol);
    this.fog.density = this.fogDensity;

    // 5. Wind & Rain particles
    this.windStrength = this.weather === 'furtuna' ? 0.44 : this.weather === 'ploaie' ? 0.28 : 0.14 + dread * 0.12;
    this.rainIntensity = this.weather === 'furtuna' ? 1.0 : this.weather === 'ploaie' ? 0.65 : 0;

    this.rainMesh.visible = this.rainIntensity > 0.05 && !isInteriorOrSewer;
    if (this.rainMesh.visible) {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const drop = this.rainDrops[i];
        drop.oy -= drop.speed * dt;
        if (drop.oy < -1) drop.oy = 17;
        this.rainDummy.position.set(playerPos.x + drop.ox, playerPos.y + drop.oy, playerPos.z + drop.oz);
        this.rainDummy.rotation.set(0, 0, 0.08);
        this.rainDummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.rainDummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Push to Sky dome, Lake water shader, and StylizedPalette
    const starStrength = Math.max(0, (this.eclipseFactor - 0.55) / 0.45 - (this.isRaining || this.isFoggy ? 0.45 : 0.08));
    const cloudDens = this.weather === 'senin' ? 0.58 : this.isRaining || this.isFoggy ? 0.94 : 0.78;
    sky.update(timeSec, playerPos, this.topCol, this.horCol, starStrength, cloudDens, this.moonDir, this.eclipseFactor, this.godRaysEnabled);
    water.update(timeSec, this.horCol, this.fogCol, this.fogDensity, this.eclipseFactor);
    palette.updateDreadAndNight(dread, this.lampFactor, this.blackoutActive);
  }

  public dispose(): void {
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.rainMesh.dispose();
  }
}

export interface EclipsePhaseState {
  phase: EclipsePhaseId;
  labelRo: string;
  eclipseFactor: number; // 0.35..1.0
  lampFactor: number; // 0..1
  penumbraWeight: number; // 0..1
  dawnWeight: number; // 0..1
  duskWeight: number; // 0..1
}

export function computeEclipseState(hour: number): EclipsePhaseState {
  const h = ((hour % 24) + 24) % 24;
  let phase: EclipsePhaseId;
  let labelRo: string;
  let eclipseFactor: number;
  let dawnWeight = 0;
  let duskWeight = 0;

  if (h >= 22 || h < 4) {
    phase = 'TOTALITATE';
    labelRo = 'TOTALITATE';
    eclipseFactor = 1.0;
  } else if (h >= 4 && h < 8) {
    phase = 'ZORI_ROSII';
    labelRo = 'ZORI ROSII';
    const t = smooth01((h - 4) / 4);
    eclipseFactor = 1.0 - t * 0.65;
    dawnWeight = Math.sin(t * Math.PI);
  } else if (h >= 8 && h < 16) {
    phase = 'PENUMBRA';
    labelRo = 'PENUMBRA';
    eclipseFactor = 0.35;
  } else {
    phase = 'INTUNECARE';
    labelRo = 'INTUNECARE';
    const t = smooth01((h - 16) / 6);
    eclipseFactor = 0.35 + t * 0.65;
    duskWeight = Math.sin(t * Math.PI);
  }

  const penumbraWeight = Math.max(0, Math.min(1, (1.0 - eclipseFactor) / 0.65));
  const lampFactor = smooth01((eclipseFactor - 0.5) / 0.32);

  return { phase, labelRo, eclipseFactor, lampFactor, penumbraWeight, dawnWeight, duskWeight };
}

function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
