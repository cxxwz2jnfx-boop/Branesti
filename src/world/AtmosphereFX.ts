import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/Random';
import type { ElevationModel } from '../gis/ElevationModel';

/**
 * Horror Atmosphere FX (active even during daytime so Branesti always feels ominous and alive):
 * - Drifting ash / cold mist motes floating in the air around the player (1 draw call)
 * - Circling dark crow flock wheeling overhead in the overcast sky
 * - Daytime Phantom Glimpse: a tall shadowy figure occasionally stands motionless 42-60 m ahead
 *   in the mist watching you, then vanishes when you approach or get within 28 m
 */
export class AtmosphereFX {
  public readonly group = new THREE.Group();

  private ashPoints: THREE.Points;
  private ashGeo: THREE.BufferGeometry;
  private ashMat: THREE.PointsMaterial;
  private ashTex: THREE.CanvasTexture;
  private ashPositions: Float32Array;
  private ashCount = 240;

  private mistGroup = new THREE.Group();
  private mistSheets: { mesh: THREE.Mesh; ox: number; oz: number; speed: number; phase: number }[] = [];

  private crowsGroup = new THREE.Group();
  private crowUnits: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; radius: number; speed: number; height: number; phase: number }[] = [];

  private phantomGroup = new THREE.Group();
  private phantomActive = false;
  private phantomTimer = 26;
  private phantomLife = 0;

  private rng = new SeededRandom(66619);
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(private elevation: ElevationModel, private bus: EventBus) {
    this.group.name = 'HorrorAtmosphereFX';

    // 1. Drifting ash / misty pollen particles around the player (1 draw call)
    this.ashPositions = new Float32Array(this.ashCount * 3);
    for (let i = 0; i < this.ashCount; i++) {
      this.ashPositions[i * 3] = this.rng.range(-20, 20);
      this.ashPositions[i * 3 + 1] = this.rng.range(0.3, 10.5);
      this.ashPositions[i * 3 + 2] = this.rng.range(-20, 20);
    }
    // Soft round mist/ash particle sprite (never harsh square pixels)
    const spCanvas = document.createElement('canvas');
    spCanvas.width = 32;
    spCanvas.height = 32;
    const spCtx = spCanvas.getContext('2d')!;
    const grad = spCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(220,228,236,0.85)');
    grad.addColorStop(0.5, 'rgba(200,210,220,0.32)');
    grad.addColorStop(1, 'rgba(200,210,220,0.0)');
    spCtx.fillStyle = grad;
    spCtx.fillRect(0, 0, 32, 32);
    this.ashTex = new THREE.CanvasTexture(spCanvas);

    this.ashGeo = new THREE.BufferGeometry();
    this.ashGeo.setAttribute('position', new THREE.BufferAttribute(this.ashPositions, 3));
    this.ashMat = new THREE.PointsMaterial({
      color: 0xd0dae2,
      map: this.ashTex,
      size: 0.16,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.ashPoints = new THREE.Points(this.ashGeo, this.ashMat);
    this.ashPoints.frustumCulled = false;
    this.group.add(this.ashPoints);

    // 1b. Rolling low-lying moonlit volumetric ground mist sheets (zero extra lights, moody horror depth)
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 128;
    const mCtx = mistCanvas.getContext('2d')!;
    const mGrad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
    mGrad.addColorStop(0, 'rgba(130, 158, 194, 0.22)');
    mGrad.addColorStop(0.55, 'rgba(90, 118, 152, 0.09)');
    mGrad.addColorStop(1, 'rgba(40, 56, 78, 0.0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 128, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistGeo = new THREE.PlaneGeometry(24, 24);
    mistGeo.rotateX(-Math.PI / 2);
    this.geometries.push(mistGeo);
    this.materials.push(mistMat);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      const ang = (i / 8) * Math.PI * 2;
      const dist = 14 + (i % 3) * 11;
      const ox = Math.cos(ang) * dist;
      const oz = Math.sin(ang) * dist;
      m.position.set(ox, 0.65 + (i % 3) * 0.45, oz);
      this.mistGroup.add(m);
      this.mistSheets.push({ mesh: m, ox, oz, speed: 0.14 + (i % 4) * 0.05, phase: i * 1.3 });
    }
    this.group.add(this.mistGroup);

    // 2. Circling dark crows overhead in the overcast sky
    const crowMat = new THREE.MeshBasicMaterial({ color: 0x0c0e12, side: THREE.DoubleSide });
    const bodyGeo = new THREE.BoxGeometry(0.14, 0.1, 0.42);
    const wingGeo = new THREE.PlaneGeometry(0.42, 0.18);
    wingGeo.rotateX(-Math.PI / 2);
    this.materials.push(crowMat);
    this.geometries.push(bodyGeo, wingGeo);

    for (let i = 0; i < 12; i++) {
      const cg = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, crowMat);
      const wingL = new THREE.Mesh(wingGeo, crowMat);
      wingL.position.set(-0.22, 0, 0);
      const wingR = new THREE.Mesh(wingGeo, crowMat);
      wingR.position.set(0.22, 0, 0);
      cg.add(body, wingL, wingR);
      this.crowsGroup.add(cg);
      this.crowUnits.push({
        group: cg,
        wingL,
        wingR,
        radius: 26 + (i % 4) * 14,
        speed: 0.28 + (i % 3) * 0.08,
        height: 18 + (i % 5) * 4.5,
        phase: (i / 12) * Math.PI * 2,
      });
    }
    this.group.add(this.crowsGroup);

    // 3. Eerie Daytime Mist Phantom silhouette (watches from afar in the fog, disappears when approached)
    const phantomMat = new THREE.MeshBasicMaterial({
      color: 0x0b0e12,
      transparent: true,
      opacity: 0.82,
    });
    const pCoat = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.95, 7), phantomMat);
    pCoat.position.y = 1.05;
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), phantomMat);
    pHead.position.y = 2.15;
    const pBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.04, 8), phantomMat);
    pBrim.position.y = 2.26;
    const pEyeMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const pEyeGeo = new THREE.SphereGeometry(0.024, 6, 6);
    const eL = new THREE.Mesh(pEyeGeo, pEyeMat);
    eL.position.set(-0.055, 2.15, 0.16);
    const eR = new THREE.Mesh(pEyeGeo, pEyeMat);
    eR.position.set(0.055, 2.15, 0.16);
    this.phantomGroup.add(pCoat, pHead, pBrim, eL, eR);
    this.phantomGroup.visible = false;
    this.group.add(this.phantomGroup);
    this.geometries.push(pCoat.geometry, pHead.geometry, pBrim.geometry, pEyeGeo);
    this.materials.push(phantomMat, pEyeMat);
  }

  public update(
    dt: number,
    timeSec: number,
    playerPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    isExterior: boolean,
    creaturesEnabled: boolean,
    eclipseFactor = 1.0
  ): void {
    this.group.visible = isExterior;
    if (!isExterior) return;
    // Keep dust motes subtle in Penumbra daylight and eerie during Totality night
    this.ashMat.opacity = 0.1 + Math.max(0, (eclipseFactor - 0.35) / 0.65) * 0.32;

    // 1. Drift ash / cold mist specks gently around player
    this.ashPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
    for (let i = 0; i < this.ashCount; i++) {
      const i3 = i * 3;
      this.ashPositions[i3] += Math.sin(timeSec * 0.6 + i) * 0.35 * dt;
      this.ashPositions[i3 + 1] -= (0.28 + (i % 5) * 0.06) * dt;
      this.ashPositions[i3 + 2] += Math.cos(timeSec * 0.45 + i * 0.7) * 0.25 * dt;
      if (this.ashPositions[i3 + 1] < -0.5) {
        this.ashPositions[i3 + 1] = 10.2;
      }
    }
    this.ashGeo.attributes.position.needsUpdate = true;

    // 1b. Gently drift low-lying moonlit mist around the player
    this.mistGroup.position.set(playerPos.x, playerPos.y, playerPos.z);
    for (let i = 0; i < this.mistSheets.length; i++) {
      const ms = this.mistSheets[i];
      ms.mesh.position.x = ms.ox + Math.sin(timeSec * ms.speed + ms.phase) * 5.2;
      ms.mesh.position.z = ms.oz + Math.cos(timeSec * ms.speed * 0.8 + ms.phase) * 5.2;
      ms.mesh.rotation.y = timeSec * 0.04 * (i % 2 === 0 ? 1 : -1) + ms.phase;
    }

    // 2. Circling crows wheeling overhead above the quarantined town
    for (let i = 0; i < this.crowUnits.length; i++) {
      const c = this.crowUnits[i];
      const ang = timeSec * c.speed + c.phase;
      const cx = playerPos.x + Math.cos(ang) * c.radius;
      const cz = playerPos.z + Math.sin(ang) * c.radius;
      const cy = playerPos.y + c.height + Math.sin(timeSec * 1.2 + c.phase) * 1.6;
      c.group.position.set(cx, cy, cz);
      c.group.rotation.y = -ang;
      const flap = Math.sin(timeSec * 8.5 + c.phase * 3) * 0.55;
      c.wingL.rotation.z = flap;
      c.wingR.rotation.z = -flap;
    }

    // 3. Daytime/Misty Phantom Glimpse scare (keeps tension alive even at 16:00)
    if (!creaturesEnabled) {
      this.phantomGroup.visible = false;
      return;
    }

    if (!this.phantomActive) {
      this.phantomTimer -= dt;
      if (this.phantomTimer <= 0) {
        this.phantomTimer = this.rng.range(48, 88);
        const dist = this.rng.range(42, 58);
        const sideOffset = this.rng.range(-0.32, 0.32);
        const baseAng = Math.atan2(cameraDir.z, cameraDir.x) + sideOffset;
        const px = playerPos.x + Math.cos(baseAng) * dist;
        const pz = playerPos.z + Math.sin(baseAng) * dist;
        const py = this.elevation.getHeight(px, pz);
        if (py > -1.0) {
          this.phantomGroup.position.set(px, py, pz);
          this.phantomGroup.lookAt(playerPos.x, py + 1.5, playerPos.z);
          this.phantomGroup.visible = true;
          this.phantomActive = true;
          this.phantomLife = 6.5;
          this.bus.emit('sfxTrigger', { id: 'whisper', x: px, y: py + 1.8, z: pz });
          this.bus.emit('subtitle', { text: RO.HORROR_BEATS.DAY_PHANTOM, duration: 4.0 });
        }
      }
    } else {
      this.phantomLife -= dt;
      const d = Math.hypot(this.phantomGroup.position.x - playerPos.x, this.phantomGroup.position.z - playerPos.z);
      if (this.phantomLife <= 0 || d < 26) {
        this.phantomActive = false;
        this.phantomGroup.visible = false;
      }
    }
  }

  public dispose(): void {
    this.ashGeo.dispose();
    this.ashMat.dispose();
    this.ashTex.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
  }
}
