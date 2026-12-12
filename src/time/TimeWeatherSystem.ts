import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import type { WeatherState } from '../config/Constants';
import type { EventBus } from '../core/EventBus';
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
  public nightFactor = 0; // 0 = full day, 1 = full night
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

    // 2. Perpetual night atmosphere (Quarantine eclipse Branesti):
    // Keeps the world in atmospheric night / deep indigo pre-dawn twilight at all hours so glowing orange sodium
    // streetlamps, volumetric light cones, lit windows, neon signs & your flashlight always shine dramatically
    const rawDay = computeDaylightCurve(hour);
    const dayAmount = rawDay * 0.14; // Subtle dark indigo-slate twilight during 06:00-18:30
    this.nightFactor = 1 - dayAmount; // Stays 0.86..1.00 continuously
    const duskAmount = computeTwilightCurve(hour);

    // Rich midnight blue-black <-> brooding violet twilight <-> rust-amber horizon + red fog
    const twilightTop = new THREE.Color(0x111929);
    const twilightHor = new THREE.Color(0x222f42);
    const duskTop = new THREE.Color(0x141224);
    const duskHor = new THREE.Color(0x4a2624);
    const nightTop = new THREE.Color(0x03060c);
    const nightHor = new THREE.Color(0x0d1626);

    this.topCol.copy(nightTop).lerp(twilightTop, rawDay * 0.85).lerp(duskTop, duskAmount * 0.65);
    this.horCol.copy(nightHor).lerp(twilightHor, rawDay * 0.85).lerp(duskHor, duskAmount * 0.72);

    if (this.weather === 'ceata_rosie' || (cordonLevel >= 2 && rawDay < 0.25)) {
      const redWeight = this.weather === 'ceata_rosie' ? 0.58 : dread * 0.28;
      this.horCol.lerp(new THREE.Color(PALETTE.redFogTint), redWeight);
      this.topCol.lerp(new THREE.Color(0x210a10), redWeight * 0.6);
    }

    // Lightning flashes during Furtuna
    if (this.weather === 'furtuna' && !isInteriorOrSewer) {
      if (this.lightningFlash <= 0 && this.rng.chance(dt * 0.16)) {
        this.lightningFlash = 1.0;
        this.bus.emit('sfxTrigger', { id: 'thunder' });
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);

    // 3. Silver Moonlight directional arc with texel-snapped shadow frustum (crisp nocturnal shadows)
    const moonAngle = ((hour + 6) / 12) * Math.PI * 0.55;
    const elevAngle = 0.58;
    const dirX = Math.cos(moonAngle) * Math.cos(elevAngle);
    const dirY = Math.sin(elevAngle);
    const dirZ = Math.sin(moonAngle) * Math.cos(elevAngle);
    this.moonDir.set(dirX, dirY, dirZ).normalize();

    const snap = 2.0;
    const sx = Math.round(playerPos.x / snap) * snap;
    const sz = Math.round(playerPos.z / snap) * snap;
    this.sunMoonLight.target.position.set(sx, playerPos.y, sz);
    this.sunMoonLight.position.set(sx + dirX * 95, playerPos.y + dirY * 95, sz + dirZ * 95);

    this.sunMoonLight.color.setHex(duskAmount > 0.4 ? 0xb88672 : 0x7da2d4);
    this.sunMoonLight.intensity =
      (this.blackoutActive ? 0.11 : 0.46 + rawDay * 0.18) + this.lightningFlash * 3.8;

    this.hemiLight.color.copy(this.topCol).lerp(new THREE.Color(0x3f5d88), 0.48);
    this.hemiLight.groundColor.setHex(0x111720);
    this.hemiLight.intensity = this.blackoutActive
      ? 0.18
      : 0.36 + rawDay * 0.14 + this.lightningFlash * 0.95;

    let targetFog = 0.0066 + (1 - rawDay) * 0.0016 + dread * 0.0018;
    if (this.weather === 'ceata') targetFog = 0.0092;
    else if (this.weather === 'ceata_rosie') targetFog = 0.0098;
    else if (this.weather === 'ploaie') targetFog = 0.0074;
    else if (this.weather === 'furtuna') targetFog = 0.0082;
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
    const starStrength = Math.max(0, this.nightFactor - (this.isRaining || this.isFoggy ? 0.5 : 0.15));
    const cloudDens = this.weather === 'senin' ? 0.68 : this.isRaining || this.isFoggy ? 0.96 : 0.84;
    sky.update(timeSec, playerPos, this.topCol, this.horCol, starStrength, cloudDens, this.moonDir);
    water.update(timeSec, this.horCol, this.fogCol, this.fogDensity, this.nightFactor);
    palette.updateDreadAndNight(dread, this.nightFactor, this.blackoutActive);
  }

  public dispose(): void {
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.rainMesh.dispose();
  }
}

function computeDaylightCurve(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7.2 && h <= 18.2) return 1.0;
  if (h < 4.8 || h > 21.0) return 0.0;
  if (h < 7.2) return smooth01((h - 4.8) / 2.4);
  return 1.0 - smooth01((h - 18.2) / 2.8);
}

function computeTwilightCurve(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const dusk = Math.exp(-Math.pow((h - 19.6) / 1.15, 2));
  const dawn = Math.exp(-Math.pow((h - 5.6) / 0.9, 2));
  return Math.max(dusk, dawn);
}

function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
