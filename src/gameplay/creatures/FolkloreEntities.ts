import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import type { EventBus } from '../../core/EventBus';
import type { ElevationModel } from '../../gis/ElevationModel';
import type { SubjectRecognitionCandidate } from '../../player/HandheldCameraSystem';
import type { CreatureHitResult } from '../HorrorDirector';
import type { Perception } from '../Perception';
import type { CreatureContext } from './PandarAI';
import { PathFollower } from './PathFollower';

export type FolkloreEntityId =
  | 'muma_padurii'
  | 'corbii'
  | 'dublura'
  | 'doamna_alba'
  | 'sobolanii'
  | 'capcaunul';

export interface FolkloreDebugEntry {
  id: FolkloreEntityId;
  label: string;
  state: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  waypoints: [number, number][];
}

/**
 * Unified 6-Entity Romanian Folklore & Urban Horror Suite (Phase 3.2):
 * 1. Muma Padurii  (Forest canopy crone: Stalk -> Mimic Lure -> Ambush Strike; weak to fire/salt)
 * 2. Corbii        (Flock of 6 omen ravens: Circle -> Betrayal Call -> Dive Harrass; flash/shot scatters)
 * 3. Dublura       (Doppelganger: Disguise Patrol -> Close Approach -> Reveal Chase; IR exposes & weakens)
 * 4. Doamna Alba   (Lake weeping bride: Weeping Drift -> Freeze When Viewed -> Blink Teleport; flash disperses)
 * 5. Sobolanii     (Sewer/alley swarm of 8 rats: Skitter -> Ankle Bite -> Light Scatter; flashlight beam repels)
 * 6. Capcaunul     (2.55m railway bruiser: Heavy Patrol -> Charge Windup -> Bull Charge -> Recovery)
 */
export class FolkloreEntitySuite {
  public readonly group = new THREE.Group();
  public readonly bestiaryUnlocked = new Set<string>();

  // 1. Muma Padurii
  public mumaActive = false;
  public mumaPos = new THREE.Vector3();
  public mumaState: 'STALK_TREES' | 'MIMIC_LURE' | 'AMBUSH_STRIKE' | 'BURNED_STUN' = 'STALK_TREES';
  public mumaHp = 135;
  public mumaMaxHp = 135;
  private mumaGroup = new THREE.Group();
  private mumaYaw = 0;
  private mumaTimer = 0;
  private mumaAtkCd = 0;
  private mumaStunUntil = 0;
  private mumaPath = new PathFollower();

  // 2. Corbii (Flock of 6 animated ravens)
  public corbiiActive = false;
  public corbiiPos = new THREE.Vector3();
  public corbiiState: 'CIRCLE_OVERHEAD' | 'BETRAYAL_CALL' | 'DIVE_HARRASS' | 'SCATTERED' = 'CIRCLE_OVERHEAD';
  public corbiiHp = 60;
  public corbiiMaxHp = 60;
  private corbiiGroup = new THREE.Group();
  private corbiiBirds: { mesh: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; phase: number; radius: number; hOff: number }[] = [];
  private corbiiScatterUntil = 0;
  private corbiiCallCd = 0;
  private corbiiDiveTimer = 0;

  // 3. Dublura (Doppelganger — disguised civilian vs dark shadow reveal)
  public dubluraActive = false;
  public dubluraPos = new THREE.Vector3();
  public dubluraState: 'DISGUISE_PATROL' | 'CLOSE_APPROACH' | 'REVEAL_CHASE' = 'DISGUISE_PATROL';
  public dubluraHp = 110;
  public dubluraMaxHp = 110;
  public dubluraIrExposed = false;
  private dubluraGroup = new THREE.Group();
  private dubluraDisguiseMesh = new THREE.Group();
  private dubluraTrueMesh = new THREE.Group();
  private dubluraYaw = 0;
  private dubluraAtkCd = 0;
  private dubluraPath = new PathFollower();

  // 4. Doamna Alba (Weeping bridal apparition along Lake Pustnicu)
  public doamnaActive = false;
  public doamnaPos = new THREE.Vector3();
  public doamnaState: 'WEEPING_DRIFT' | 'FREEZE_VIEWED' | 'BLINK_TELEPORT' | 'DISPERSED' = 'WEEPING_DRIFT';
  public doamnaHp = 95;
  public doamnaMaxHp = 95;
  private doamnaGroup = new THREE.Group();
  private doamnaDisperseUntil = 0;
  private doamnaBlinkCd = 0;
  private doamnaWeepCd = 0;
  private doamnaAtkCd = 0;

  // 5. Sobolanii (Swarm of 8 animated sewer/alley rats)
  public sobolaniiActive = false;
  public sobolaniiPos = new THREE.Vector3();
  public sobolaniiState: 'SWARM_SKITTER' | 'ANKLE_BITE' | 'LIGHT_SCATTER' = 'SWARM_SKITTER';
  public sobolaniiHp = 50;
  public sobolaniiMaxHp = 50;
  private sobolaniiGroup = new THREE.Group();
  private ratMeshes: { grp: THREE.Group; phase: number; ox: number; oz: number }[] = [];
  private sobolaniiScatterUntil = 0;
  private sobolaniiAtkCd = 0;
  private sobolaniiPath = new PathFollower();

  // 6. Capcaunul (2.55m Heavy Railway/Industrial Bruiser)
  public capcaunActive = false;
  public capcaunPos = new THREE.Vector3();
  public capcaunState: 'HEAVY_PATROL' | 'CHARGE_WINDUP' | 'BULL_CHARGE' | 'RECOVERY' = 'HEAVY_PATROL';
  public capcaunHp = 220;
  public capcaunMaxHp = 220;
  private capcaunGroup = new THREE.Group();
  private capcaunArmR!: THREE.Group;
  private capcaunYaw = 0;
  private capcaunStateTimer = 0;
  private capcaunChargeDirX = 0;
  private capcaunChargeDirZ = 1;
  private capcaunStunUntil = 0;
  private capcaunAtkCd = 0;
  private capcaunPath = new PathFollower();

  private disposables: { dispose: () => void }[] = [];

  constructor(
    private elevation: ElevationModel,
    private perception: Perception,
    private bus: EventBus
  ) {
    this.group.name = 'FolkloreEntitySuite';
    this.buildMumaModel();
    this.buildCorbiiModel();
    this.buildDubluraModel();
    this.buildDoamnaModel();
    this.buildSobolaniiModel();
    this.buildCapcaunModel();

    this.group.add(
      this.mumaGroup,
      this.corbiiGroup,
      this.dubluraGroup,
      this.doamnaGroup,
      this.sobolaniiGroup,
      this.capcaunGroup
    );
    this.despawnAll();

    // Global DSLR Xenon Flash counterplay hook for folklore entities
    this.bus.on('cameraFlashFired', (ev) => {
      const now = performance.now() / 1000;
      if (this.corbiiActive && Math.hypot(this.corbiiPos.x - ev.x, this.corbiiPos.z - ev.z) < 34) {
        this.corbiiScatterUntil = now + 35;
        this.corbiiState = 'SCATTERED';
        this.bus.emit('toast', { text: 'Blitul DSLR a imprastiat stolul de Corbi!', kind: 'success' });
      }
      if (this.doamnaActive && Math.hypot(this.doamnaPos.x - ev.x, this.doamnaPos.z - ev.z) < 30) {
        this.doamnaDisperseUntil = now + 30;
        this.doamnaState = 'DISPERSED';
        this.doamnaGroup.visible = false;
        this.bus.emit('toast', { text: 'Blitul a risipit-o pe Doamna Alba din ceata lacului!', kind: 'success' });
      }
      if (this.capcaunActive && Math.hypot(this.capcaunPos.x - ev.x, this.capcaunPos.z - ev.z) < 22) {
        this.capcaunStunUntil = now + 3.2;
        this.capcaunState = 'RECOVERY';
        this.bus.emit('toast', { text: 'Capcaunul a fost orbit temporar de blit!', kind: 'success' });
      }
    });

    // Bestiary DSLR unlock when capturing any folklore entity
    this.bus.on('photoCaptured', (photo) => {
      if (photo.detectedEntity) {
        const key = photo.detectedEntity.toLowerCase();
        if (!this.bestiaryUnlocked.has(key)) {
          this.bestiaryUnlocked.add(key);
        }
      }
    });
  }

  private track<T extends { dispose: () => void }>(d: T): T {
    this.disposables.push(d);
    return d;
  }

  private buildMumaModel(): void {
    const barkMat = this.track(new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.96 }));
    const mossMat = this.track(new THREE.MeshStandardMaterial({ color: 0x2a4526, roughness: 0.94 }));
    const eyeMat = this.track(new THREE.MeshBasicMaterial({ color: 0x6cff7a }));

    const skirt = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.52, 1.35, 8)), barkMat);
    skirt.position.y = 0.68;
    const torso = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.22, 0.3, 0.72, 7)), barkMat);
    torso.position.y = 1.48;
    torso.rotation.x = 0.18;
    const mossShawl = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.46, 0.55, 7)), mossMat);
    mossShawl.position.y = 1.64;
    const head = new THREE.Mesh(this.track(new THREE.DodecahedronGeometry(0.19, 0)), barkMat);
    head.position.set(0, 1.98, 0.08);
    // Antler-branch crown
    const hornGeo = this.track(new THREE.CylinderGeometry(0.015, 0.036, 0.65, 5));
    for (const sx of [-1, 1]) {
      const h1 = new THREE.Mesh(hornGeo, barkMat);
      h1.position.set(sx * 0.18, 2.26, 0.04);
      h1.rotation.z = sx * -0.45;
      const clawArm = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.03, 0.055, 0.95, 5)), barkMat);
      clawArm.position.set(sx * 0.38, 1.38, 0.28);
      clawArm.rotation.set(-0.95, 0, sx * 0.2);
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.025, 6, 6)), eyeMat);
      eye.position.set(sx * 0.075, 2.0, 0.23);
      this.mumaGroup.add(h1, clawArm, eye);
    }
    this.mumaGroup.add(skirt, torso, mossShawl, head);
  }

  private buildCorbiiModel(): void {
    const featherMat = this.track(new THREE.MeshStandardMaterial({ color: 0x111319, roughness: 0.82 }));
    const eyeMat = this.track(new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    const bodyGeo = this.track(new THREE.ConeGeometry(0.11, 0.42, 6));
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = this.track(new THREE.BoxGeometry(0.42, 0.02, 0.16));

    for (let i = 0; i < 6; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, featherMat);
      const wL = new THREE.Mesh(wingGeo, featherMat);
      wL.position.set(-0.22, 0.02, 0);
      const wR = new THREE.Mesh(wingGeo, featherMat);
      wR.position.set(0.22, 0.02, 0);
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.024, 5, 5)), eyeMat);
      eye.position.set(0, 0.03, 0.2);
      bird.add(body, wL, wR, eye);
      this.corbiiGroup.add(bird);
      this.corbiiBirds.push({
        mesh: bird,
        wingL: wL,
        wingR: wR,
        phase: i * 1.15,
        radius: 2.2 + (i % 3) * 1.4,
        hOff: 3.4 + (i % 3) * 0.9,
      });
    }
  }

  private buildDubluraModel(): void {
    // Disguised stiff civilian form
    const coatMat = this.track(new THREE.MeshStandardMaterial({ color: 0x384352, roughness: 0.9 }));
    const skinMat = this.track(new THREE.MeshStandardMaterial({ color: 0xc2a58f, roughness: 0.94 }));
    const legMat = this.track(new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.92 }));
    const dTorso = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.23, 0.2, 0.68, 8)), coatMat);
    dTorso.position.y = 1.18;
    const dHead = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.135, 9, 8)), skinMat);
    dHead.position.y = 1.68;
    const dLegGeo = this.track(new THREE.CylinderGeometry(0.068, 0.055, 0.78, 7));
    const dL = new THREE.Mesh(dLegGeo, legMat);
    dL.position.set(-0.11, 0.42, 0);
    const dR = new THREE.Mesh(dLegGeo, legMat);
    dR.position.set(0.11, 0.42, 0);
    this.dubluraDisguiseMesh.add(dTorso, dHead, dL, dR);

    // Revealed dark doppelganger horror form (elongated pitch-black silhouette + crimson eyes)
    const voidMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.45, emissive: 0x1a060b, emissiveIntensity: 0.65 })
    );
    const eyeMat = this.track(new THREE.MeshBasicMaterial({ color: 0xff2a44 }));
    const tBody = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.18, 0.12, 1.35, 8)), voidMat);
    tBody.position.y = 1.15;
    const tHead = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.16, 8, 8)), voidMat);
    tHead.scale.set(0.82, 1.45, 0.88);
    tHead.position.y = 1.96;
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.032, 0.02, 1.15, 6)), voidMat);
      arm.position.set(sx * 0.28, 1.28, 0.12);
      arm.rotation.x = -0.35;
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.028, 6, 6)), eyeMat);
      eye.position.set(sx * 0.06, 1.98, 0.14);
      this.dubluraTrueMesh.add(arm, eye);
    }
    this.dubluraTrueMesh.add(tBody, tHead);
    this.dubluraTrueMesh.visible = false;
    this.dubluraGroup.add(this.dubluraDisguiseMesh, this.dubluraTrueMesh);
  }

  private buildDoamnaModel(): void {
    const gownMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xdcebf7,
        emissive: 0x4b7ea6,
        emissiveIntensity: 0.45,
        roughness: 0.4,
        transparent: true,
        opacity: 0.82,
      })
    );
    const veilMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xbadff5,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const dress = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.48, 1.42, 10)), gownMat);
    dress.position.y = 0.78;
    const bodice = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.17, 0.24, 0.45, 9)), gownMat);
    bodice.position.y = 1.46;
    const head = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.13, 9, 8)), gownMat);
    head.position.y = 1.78;
    const veil = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.36, 0.92, 9, 1, true)), veilMat);
    veil.position.set(0, 1.52, -0.05);
    const coldRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.68, 0.03, 6, 20)),
      this.track(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45 }))
    );
    coldRing.rotation.x = Math.PI / 2;
    coldRing.position.y = 0.18;
    this.doamnaGroup.add(dress, bodice, head, veil, coldRing);
  }

  private buildSobolaniiModel(): void {
    const furMat = this.track(new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.92 }));
    const tailMat = this.track(new THREE.MeshStandardMaterial({ color: 0x6e4e4a, roughness: 0.85 }));
    const eyeMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffaa33 }));
    const bodyGeo = this.track(new THREE.SphereGeometry(0.12, 7, 6));
    bodyGeo.scale(0.8, 0.72, 1.65);
    const tailGeo = this.track(new THREE.ConeGeometry(0.02, 0.3, 4));
    tailGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 8; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, furMat);
      body.position.y = 0.11;
      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.position.set(0, 0.08, -0.26);
      const eL = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.015, 4, 4)), eyeMat);
      eL.position.set(-0.04, 0.13, 0.18);
      const eR = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.015, 4, 4)), eyeMat);
      eR.position.set(0.04, 0.13, 0.18);
      grp.add(body, tail, eL, eR);
      const ang = (i / 8) * Math.PI * 2;
      const r = 0.45 + (i % 3) * 0.42;
      this.sobolaniiGroup.add(grp);
      this.ratMeshes.push({ grp, phase: i * 1.4, ox: Math.cos(ang) * r, oz: Math.sin(ang) * r });
    }
  }

  private buildCapcaunModel(): void {
    const skinMat = this.track(new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.92 }));
    const ragMat = this.track(new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.94 }));
    const ironMat = this.track(new THREE.MeshStandardMaterial({ color: 0x5c4130, roughness: 0.55, metalness: 0.72 }));
    const eyeMat = this.track(new THREE.MeshBasicMaterial({ color: 0xff621a }));

    const torso = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.92, 1.05, 0.58)), ragMat);
    torso.position.y = 1.56;
    torso.castShadow = true;
    const hunch = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.46, 9, 8)), skinMat);
    hunch.scale.set(1.15, 0.85, 0.9);
    hunch.position.set(0, 2.04, -0.06);
    const head = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.36, 0.38, 0.34)), skinMat);
    head.position.set(0, 2.26, 0.18);
    const chain = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.5, 0.048, 6, 14)), ironMat);
    chain.position.set(0, 1.62, 0.05);
    chain.rotation.set(0.42, 0.35, 0.55);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.16, 0.14, 1.05, 8)), ragMat);
      leg.position.set(sx * 0.25, 0.52, 0);
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.032, 6, 6)), eyeMat);
      eye.position.set(sx * 0.09, 2.3, 0.35);
      this.capcaunGroup.add(leg, eye);
    }

    const leftArm = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.15, 0.12, 1.08, 7)), skinMat);
    leftArm.position.set(-0.6, 1.46, 0.08);
    this.capcaunArmR = new THREE.Group();
    this.capcaunArmR.position.set(0.6, 1.92, 0.08);
    const rMesh = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.15, 0.12, 1.08, 7)), skinMat);
    rMesh.position.y = -0.46;
    const malletHandle = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6)), ironMat);
    malletHandle.rotation.x = Math.PI * 0.42;
    malletHandle.position.set(0, -0.95, 0.34);
    const malletHead = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.28, 0.24, 0.42)), ironMat);
    malletHead.position.set(0, -1.04, 0.82);
    this.capcaunArmR.add(rMesh, malletHandle, malletHead);

    this.capcaunGroup.add(torso, hunch, head, chain, leftArm, this.capcaunArmR);
  }

  public spawnById(id: FolkloreEntityId, x: number, z: number, hpScale = 1.0): boolean {
    const y = this.elevation.getWalkableHeight(x, z);
    if (id === 'muma_padurii') {
      this.mumaActive = true;
      this.mumaPos.set(x, y, z);
      this.mumaMaxHp = Math.round(135 * hpScale);
      this.mumaHp = this.mumaMaxHp;
      this.mumaState = 'STALK_TREES';
      this.mumaPath.reset();
      this.mumaGroup.position.copy(this.mumaPos);
      this.mumaGroup.visible = true;
      return true;
    }
    if (id === 'corbii') {
      this.corbiiActive = true;
      this.corbiiPos.set(x, y, z);
      this.corbiiMaxHp = Math.round(60 * hpScale);
      this.corbiiHp = this.corbiiMaxHp;
      this.corbiiState = 'CIRCLE_OVERHEAD';
      this.corbiiScatterUntil = 0;
      this.corbiiGroup.position.copy(this.corbiiPos);
      this.corbiiGroup.visible = true;
      return true;
    }
    if (id === 'dublura') {
      this.dubluraActive = true;
      this.dubluraPos.set(x, y, z);
      this.dubluraMaxHp = Math.round(110 * hpScale);
      this.dubluraHp = this.dubluraMaxHp;
      this.dubluraIrExposed = false;
      this.dubluraState = 'DISGUISE_PATROL';
      this.dubluraDisguiseMesh.visible = true;
      this.dubluraTrueMesh.visible = false;
      this.dubluraPath.reset();
      this.dubluraGroup.position.copy(this.dubluraPos);
      this.dubluraGroup.visible = true;
      return true;
    }
    if (id === 'doamna_alba') {
      this.doamnaActive = true;
      this.doamnaPos.set(x, Math.max(CONSTANTS.WORLD.WATER_LEVEL + 0.15, y), z);
      this.doamnaMaxHp = Math.round(95 * hpScale);
      this.doamnaHp = this.doamnaMaxHp;
      this.doamnaState = 'WEEPING_DRIFT';
      this.doamnaDisperseUntil = 0;
      this.doamnaGroup.position.copy(this.doamnaPos);
      this.doamnaGroup.visible = true;
      return true;
    }
    if (id === 'sobolanii') {
      this.sobolaniiActive = true;
      this.sobolaniiPos.set(x, y, z);
      this.sobolaniiMaxHp = Math.round(50 * hpScale);
      this.sobolaniiHp = this.sobolaniiMaxHp;
      this.sobolaniiState = 'SWARM_SKITTER';
      this.sobolaniiScatterUntil = 0;
      this.sobolaniiPath.reset();
      this.sobolaniiGroup.position.copy(this.sobolaniiPos);
      this.sobolaniiGroup.visible = true;
      return true;
    }
    if (id === 'capcaunul') {
      this.capcaunActive = true;
      this.capcaunPos.set(x, y, z);
      this.capcaunMaxHp = Math.round(220 * hpScale);
      this.capcaunHp = this.capcaunMaxHp;
      this.capcaunState = 'HEAVY_PATROL';
      this.capcaunStateTimer = 2.0;
      this.capcaunPath.reset();
      this.capcaunGroup.position.copy(this.capcaunPos);
      this.capcaunGroup.visible = true;
      return true;
    }
    return false;
  }

  public burnOrSaltMuma(x: number, z: number, radius = 22): boolean {
    if (!this.mumaActive) return false;
    if (Math.hypot(this.mumaPos.x - x, this.mumaPos.z - z) <= radius) {
      this.mumaStunUntil = performance.now() / 1000 + 6.0;
      this.mumaState = 'BURNED_STUN';
      return true;
    }
    return false;
  }

  public scatterCorbiiAndRats(x: number, z: number, radius = 34): void {
    const now = performance.now() / 1000;
    if (this.corbiiActive && Math.hypot(this.corbiiPos.x - x, this.corbiiPos.z - z) <= radius) {
      this.corbiiScatterUntil = now + 35;
      this.corbiiState = 'SCATTERED';
    }
    if (this.sobolaniiActive && Math.hypot(this.sobolaniiPos.x - x, this.sobolaniiPos.z - z) <= radius * 0.7) {
      this.sobolaniiScatterUntil = now + 10;
      this.sobolaniiState = 'LIGHT_SCATTER';
    }
  }

  public despawnAll(): void {
    this.mumaActive = false;
    this.corbiiActive = false;
    this.dubluraActive = false;
    this.doamnaActive = false;
    this.sobolaniiActive = false;
    this.capcaunActive = false;
    this.mumaGroup.visible = false;
    this.corbiiGroup.visible = false;
    this.dubluraGroup.visible = false;
    this.doamnaGroup.visible = false;
    this.sobolaniiGroup.visible = false;
    this.capcaunGroup.visible = false;
  }

  public getEntityCounts(): Record<FolkloreEntityId, number> {
    return {
      muma_padurii: this.mumaActive ? 1 : 0,
      corbii: this.corbiiActive ? 1 : 0,
      dublura: this.dubluraActive ? 1 : 0,
      doamna_alba: this.doamnaActive ? 1 : 0,
      sobolanii: this.sobolaniiActive ? 1 : 0,
      capcaunul: this.capcaunActive ? 1 : 0,
    };
  }

  public getAllPositions(): { x: number; z: number; type: string }[] {
    const out: { x: number; z: number; type: string }[] = [];
    if (this.mumaActive) out.push({ x: this.mumaPos.x, z: this.mumaPos.z, type: 'Muma Padurii' });
    if (this.corbiiActive) out.push({ x: this.corbiiPos.x, z: this.corbiiPos.z, type: 'Corbii' });
    if (this.dubluraActive) out.push({ x: this.dubluraPos.x, z: this.dubluraPos.z, type: 'Dublura' });
    if (this.doamnaActive) out.push({ x: this.doamnaPos.x, z: this.doamnaPos.z, type: 'Doamna Alba' });
    if (this.sobolaniiActive) out.push({ x: this.sobolaniiPos.x, z: this.sobolaniiPos.z, type: 'Sobolanii' });
    if (this.capcaunActive) out.push({ x: this.capcaunPos.x, z: this.capcaunPos.z, type: 'Capcaunul' });
    return out;
  }

  public getDebugEntries(): FolkloreDebugEntry[] {
    const list: FolkloreDebugEntry[] = [];
    if (this.mumaActive)
      list.push({ id: 'muma_padurii', label: 'Muma Padurii', state: this.mumaState, x: this.mumaPos.x, y: this.mumaPos.y, z: this.mumaPos.z, hp: this.mumaHp, maxHp: this.mumaMaxHp, waypoints: this.mumaPath.waypoints });
    if (this.corbiiActive)
      list.push({ id: 'corbii', label: 'Corbii', state: this.corbiiState, x: this.corbiiPos.x, y: this.corbiiPos.y + 4, z: this.corbiiPos.z, hp: this.corbiiHp, maxHp: this.corbiiMaxHp, waypoints: [] });
    if (this.dubluraActive)
      list.push({ id: 'dublura', label: 'Dublura', state: this.dubluraState, x: this.dubluraPos.x, y: this.dubluraPos.y, z: this.dubluraPos.z, hp: this.dubluraHp, maxHp: this.dubluraMaxHp, waypoints: this.dubluraPath.waypoints });
    if (this.doamnaActive)
      list.push({ id: 'doamna_alba', label: 'Doamna Alba', state: this.doamnaState, x: this.doamnaPos.x, y: this.doamnaPos.y, z: this.doamnaPos.z, hp: this.doamnaHp, maxHp: this.doamnaMaxHp, waypoints: [] });
    if (this.sobolaniiActive)
      list.push({ id: 'sobolanii', label: 'Sobolanii', state: this.sobolaniiState, x: this.sobolaniiPos.x, y: this.sobolaniiPos.y, z: this.sobolaniiPos.z, hp: this.sobolaniiHp, maxHp: this.sobolaniiMaxHp, waypoints: this.sobolaniiPath.waypoints });
    if (this.capcaunActive)
      list.push({ id: 'capcaunul', label: 'Capcaunul', state: this.capcaunState, x: this.capcaunPos.x, y: this.capcaunPos.y, z: this.capcaunPos.z, hp: this.capcaunHp, maxHp: this.capcaunMaxHp, waypoints: this.capcaunPath.waypoints });
    return list;
  }

  public collectCameraCandidates(out: SubjectRecognitionCandidate[]): void {
    if (this.mumaActive)
      out.push({ kind: 'muma_padurii', id: 'muma_padurii', labelRo: 'MUMA PADURII · PADUREA PUSTNICU', position: this.mumaPos.clone().add(new THREE.Vector3(0, 1.6, 0)), maxDist: 65 });
    if (this.corbiiActive)
      out.push({ kind: 'corbii', id: 'corbii', labelRo: 'STOLUL DE CORBI', position: this.corbiiPos.clone().add(new THREE.Vector3(0, 4.2, 0)), maxDist: 75 });
    if (this.dubluraActive)
      out.push({ kind: 'dublura', id: 'dublura', labelRo: this.dubluraIrExposed ? 'DUBLURA (DEMASCATA IR)' : 'SILUETA DUBLURA', position: this.dubluraPos.clone().add(new THREE.Vector3(0, 1.4, 0)), maxDist: 60 });
    if (this.doamnaActive && this.doamnaGroup.visible)
      out.push({ kind: 'doamna_alba', id: 'doamna_alba', labelRo: 'DOAMNA ALBA · LACUL PUSTNICU', position: this.doamnaPos.clone().add(new THREE.Vector3(0, 1.5, 0)), maxDist: 68 });
    if (this.sobolaniiActive)
      out.push({ kind: 'sobolanii', id: 'sobolanii', labelRo: 'ROIUL DE SOBOLANI', position: this.sobolaniiPos.clone().add(new THREE.Vector3(0, 0.35, 0)), maxDist: 42 });
    if (this.capcaunActive)
      out.push({ kind: 'capcaunul', id: 'capcaunul', labelRo: 'CAPCAUNUL · ZONA CFR', position: this.capcaunPos.clone().add(new THREE.Vector3(0, 1.8, 0)), maxDist: 70 });
  }

  public shootRay(origin: THREE.Vector3, dir: THREE.Vector3, damage: number, maxRange: number): CreatureHitResult | null {
    const norm = dir.clone().normalize();
    let bestT = maxRange;
    let hitId: FolkloreEntityId | null = null;
    let hitPos = new THREE.Vector3();

    const check = (id: FolkloreEntityId, active: boolean, pos: THREE.Vector3, cy: number, rad: number) => {
      if (!active) return;
      const cx = pos.x - origin.x;
      const cyOff = pos.y + cy - origin.y;
      const cz = pos.z - origin.z;
      const proj = cx * norm.x + cyOff * norm.y + cz * norm.z;
      if (proj < 0.4 || proj > bestT) return;
      const perpSq = cx * cx + cyOff * cyOff + cz * cz - proj * proj;
      if (perpSq <= rad * rad) {
        bestT = proj;
        hitId = id;
        hitPos.copy(pos);
      }
    };

    check('muma_padurii', this.mumaActive, this.mumaPos, 1.4, 0.85);
    check('corbii', this.corbiiActive, this.corbiiPos, 3.8, 1.9);
    check('dublura', this.dubluraActive, this.dubluraPos, 1.25, 0.78);
    check('doamna_alba', this.doamnaActive && this.doamnaGroup.visible, this.doamnaPos, 1.2, 0.78);
    check('sobolanii', this.sobolaniiActive, this.sobolaniiPos, 0.35, 1.15);
    check('capcaunul', this.capcaunActive, this.capcaunPos, 1.55, 1.12);

    if (!hitId) return null;
    return this.applyDamageToEntity(hitId, damage, hitPos);
  }

  public applyVehicleRamming(carPos: THREE.Vector3, carSpeed: number): CreatureHitResult[] {
    const absSpd = Math.abs(carSpeed);
    if (absSpd < 3.6) return [];
    const dmg = Math.round(70 + absSpd * 7.0);
    const hits: CreatureHitResult[] = [];
    const r = 2.55;
    if (this.mumaActive && Math.hypot(this.mumaPos.x - carPos.x, this.mumaPos.z - carPos.z) < r) {
      hits.push(this.applyDamageToEntity('muma_padurii', dmg, this.mumaPos.clone()));
    }
    if (this.dubluraActive && Math.hypot(this.dubluraPos.x - carPos.x, this.dubluraPos.z - carPos.z) < r) {
      hits.push(this.applyDamageToEntity('dublura', dmg, this.dubluraPos.clone()));
    }
    if (this.sobolaniiActive && Math.hypot(this.sobolaniiPos.x - carPos.x, this.sobolaniiPos.z - carPos.z) < r) {
      hits.push(this.applyDamageToEntity('sobolanii', dmg, this.sobolaniiPos.clone()));
    }
    if (this.capcaunActive && Math.hypot(this.capcaunPos.x - carPos.x, this.capcaunPos.z - carPos.z) < r + 0.3) {
      hits.push(this.applyDamageToEntity('capcaunul', Math.round(dmg * 0.75), this.capcaunPos.clone()));
    }
    return hits;
  }

  public damageNear(x: number, z: number, radius: number, damage: number): number {
    let n = 0;
    if (this.mumaActive && Math.hypot(this.mumaPos.x - x, this.mumaPos.z - z) <= radius) {
      this.applyDamageToEntity('muma_padurii', damage, this.mumaPos.clone());
      n++;
    }
    if (this.dubluraActive && Math.hypot(this.dubluraPos.x - x, this.dubluraPos.z - z) <= radius) {
      this.applyDamageToEntity('dublura', damage, this.dubluraPos.clone());
      n++;
    }
    if (this.capcaunActive && Math.hypot(this.capcaunPos.x - x, this.capcaunPos.z - z) <= radius) {
      this.applyDamageToEntity('capcaunul', damage, this.capcaunPos.clone());
      n++;
    }
    return n;
  }

  private applyDamageToEntity(id: FolkloreEntityId, damage: number, pos: THREE.Vector3): CreatureHitResult {
    if (id === 'muma_padurii') {
      this.mumaHp = Math.max(0, this.mumaHp - damage);
      const killed = this.mumaHp <= 0;
      if (killed) { this.mumaActive = false; this.mumaGroup.visible = false; }
      return { hit: true, killed, targetName: 'Muma Padurii', isBoss: false, hp: this.mumaHp, maxHp: this.mumaMaxHp, position: pos };
    }
    if (id === 'corbii') {
      this.corbiiHp = Math.max(0, this.corbiiHp - damage);
      this.corbiiScatterUntil = performance.now() / 1000 + 35;
      this.corbiiState = 'SCATTERED';
      const killed = this.corbiiHp <= 0;
      if (killed) { this.corbiiActive = false; this.corbiiGroup.visible = false; }
      return { hit: true, killed, targetName: 'Corbii', isBoss: false, hp: this.corbiiHp, maxHp: this.corbiiMaxHp, position: pos };
    }
    if (id === 'dublura') {
      this.revealDublura();
      const mult = this.dubluraIrExposed ? 1.4 : 1.0;
      this.dubluraHp = Math.max(0, this.dubluraHp - Math.round(damage * mult));
      const killed = this.dubluraHp <= 0;
      if (killed) { this.dubluraActive = false; this.dubluraGroup.visible = false; }
      return { hit: true, killed, targetName: 'Dublura', isBoss: false, hp: this.dubluraHp, maxHp: this.dubluraMaxHp, position: pos };
    }
    if (id === 'doamna_alba') {
      this.doamnaHp = Math.max(0, this.doamnaHp - damage);
      const killed = this.doamnaHp <= 0;
      if (killed) { this.doamnaActive = false; this.doamnaGroup.visible = false; }
      return { hit: true, killed, targetName: 'Doamna Alba', isBoss: false, hp: this.doamnaHp, maxHp: this.doamnaMaxHp, position: pos };
    }
    if (id === 'sobolanii') {
      this.sobolaniiHp = Math.max(0, this.sobolaniiHp - damage);
      const killed = this.sobolaniiHp <= 0;
      if (killed) { this.sobolaniiActive = false; this.sobolaniiGroup.visible = false; }
      return { hit: true, killed, targetName: 'Sobolanii', isBoss: false, hp: this.sobolaniiHp, maxHp: this.sobolaniiMaxHp, position: pos };
    }
    this.capcaunHp = Math.max(0, this.capcaunHp - damage);
    const killed = this.capcaunHp <= 0;
    if (killed) { this.capcaunActive = false; this.capcaunGroup.visible = false; }
    return { hit: true, killed, targetName: 'Capcaunul', isBoss: true, hp: this.capcaunHp, maxHp: this.capcaunMaxHp, position: pos };
  }

  private revealDublura(): void {
    if (this.dubluraState !== 'REVEAL_CHASE') {
      this.dubluraState = 'REVEAL_CHASE';
      this.dubluraDisguiseMesh.visible = false;
      this.dubluraTrueMesh.visible = true;
      this.bus.emit('sfxTrigger', { id: 'horror_sting', volume: 0.72 });
      this.bus.emit('subtitle', { text: 'Nu e un localnic! Silueta se deformeaza — e o DUBLURA!', duration: 4.2 });
    }
  }

  public update(
    ctx: CreatureContext,
    cameraDir: THREE.Vector3,
    irActive: boolean,
    adjustSanity: (d: number) => void
  ): void {
    const nowWall = performance.now() / 1000;
    const dt = ctx.dt;

    // 1. Muma Padurii AI
    if (this.mumaActive) {
      this.mumaAtkCd = Math.max(0, this.mumaAtkCd - dt);
      const dist = Math.hypot(this.mumaPos.x - ctx.playerPos.x, this.mumaPos.z - ctx.playerPos.z);
      if (nowWall < this.mumaStunUntil) {
        this.mumaState = 'BURNED_STUN';
        this.mumaGroup.rotation.z = Math.sin(ctx.timeSec * 14) * 0.14;
      } else {
        this.mumaGroup.rotation.z = Math.sin(ctx.timeSec * 1.9) * 0.04;
        this.mumaTimer -= dt;
        let spd = 2.6;
        if (dist < 14 && !ctx.playerHidden && ctx.playerLayer === 'exterior') {
          this.mumaState = 'AMBUSH_STRIKE';
          spd = 4.55;
        } else if (dist < 32 && this.mumaTimer <= 0) {
          this.mumaState = 'MIMIC_LURE';
          this.mumaTimer = 14;
          this.bus.emit('sfxTrigger', { id: 'voice_mid', x: this.mumaPos.x, y: this.mumaPos.y + 2, z: this.mumaPos.z, volume: 0.55 });
          this.bus.emit('subtitle', { text: 'O voce ciudata din padure striga: "Vino incoace... m-am ratacit..."', duration: 4.0 });
        } else {
          this.mumaState = 'STALK_TREES';
        }
        const [sx, sz] = this.mumaPath.getSteeringTarget(dt, this.mumaPos.x, this.mumaPos.z, ctx.playerPos.x, ctx.playerPos.z, ctx.navGrid, 1.15);
        const dx = sx - this.mumaPos.x;
        const dz = sz - this.mumaPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6 && this.mumaState !== 'MIMIC_LURE') {
          this.mumaYaw = Math.atan2(dx, dz);
          const step = Math.min(d, spd * dt);
          const nx = this.mumaPos.x + (dx / d) * step;
          const nz = this.mumaPos.z + (dz / d) * step;
          const ny = this.elevation.getWalkableHeight(nx, nz);
          if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) this.mumaPos.set(nx, ny, nz);
        }
        if (dist < 2.2 && !ctx.playerHidden && ctx.playerLayer === 'exterior' && this.mumaAtkCd <= 0) {
          this.mumaAtkCd = 2.5;
          ctx.damagePlayer(18, 'Muma Padurii');
          adjustSanity(-8);
          this.bus.emit('sfxTrigger', { id: 'horror_sting' });
        }
      }
      this.mumaGroup.position.copy(this.mumaPos);
      this.mumaGroup.rotation.y = this.mumaYaw;
    }

    // 2. Corbii (Flock of 6 Omen Ravens)
    if (this.corbiiActive) {
      const scattered = nowWall < this.corbiiScatterUntil;
      this.corbiiCallCd = Math.max(0, this.corbiiCallCd - dt);
      const dx = ctx.playerPos.x - this.corbiiPos.x;
      const dz = ctx.playerPos.z - this.corbiiPos.z;
      const dist = Math.hypot(dx, dz);
      const targetAlt = scattered ? 18 : 0;

      if (!scattered && ctx.playerLayer === 'exterior') {
        if (dist > 4) {
          const step = Math.min(dist, 5.2 * dt);
          this.corbiiPos.x += (dx / dist) * step;
          this.corbiiPos.z += (dz / dist) * step;
        }
        this.corbiiPos.y = this.elevation.getWalkableHeight(this.corbiiPos.x, this.corbiiPos.z);
        if (dist < 22 && this.corbiiCallCd <= 0) {
          this.corbiiState = 'BETRAYAL_CALL';
          this.corbiiCallCd = 11;
          this.corbiiDiveTimer = 2.2;
          this.bus.emit('noiseEmitted', { x: ctx.playerPos.x, y: ctx.playerPos.y + 4, z: ctx.playerPos.z, radius: 64, source: 'creature' });
          this.bus.emit('sfxTrigger', { id: 'crow_caw', x: this.corbiiPos.x, y: this.corbiiPos.y + 5, z: this.corbiiPos.z, volume: 0.72 });
        } else if (this.corbiiDiveTimer > 0) {
          this.corbiiDiveTimer -= dt;
          this.corbiiState = 'DIVE_HARRASS';
          if (dist < 7 && !ctx.playerHidden) adjustSanity(-3.2 * dt);
        } else {
          this.corbiiState = 'CIRCLE_OVERHEAD';
        }
      }

      this.corbiiGroup.position.set(this.corbiiPos.x, this.corbiiPos.y + targetAlt, this.corbiiPos.z);
      const diveDrop = this.corbiiState === 'DIVE_HARRASS' ? -1.8 : 0;
      for (const b of this.corbiiBirds) {
        const a = ctx.timeSec * 1.45 + b.phase;
        b.mesh.position.set(Math.cos(a) * b.radius, b.hOff + diveDrop + Math.sin(ctx.timeSec * 3.1 + b.phase) * 0.45, Math.sin(a) * b.radius);
        b.mesh.rotation.y = -a;
        const flap = Math.sin(ctx.timeSec * 14 + b.phase) * 0.65;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }
    }

    // 3. Dublura (Doppelganger)
    if (this.dubluraActive) {
      this.dubluraAtkCd = Math.max(0, this.dubluraAtkCd - dt);
      const dist = Math.hypot(this.dubluraPos.x - ctx.playerPos.x, this.dubluraPos.z - ctx.playerPos.z);
      if (irActive && dist < 38 && !this.dubluraIrExposed) {
        this.dubluraIrExposed = true;
        this.revealDublura();
        this.bus.emit('toast', { text: 'Senzorul IR a demascat Dublura (+40% daune la arme)!', kind: 'success' });
      }
      if (dist < 8.5 && ctx.playerLayer === 'exterior' && !ctx.playerHidden) {
        this.revealDublura();
      } else if (this.dubluraState === 'DISGUISE_PATROL' && dist < 24) {
        this.dubluraState = 'CLOSE_APPROACH';
      }
      const spd = this.dubluraState === 'REVEAL_CHASE' ? 4.65 : this.dubluraState === 'CLOSE_APPROACH' ? 2.2 : 1.3;
      const [sx, sz] = this.dubluraPath.getSteeringTarget(dt, this.dubluraPos.x, this.dubluraPos.z, ctx.playerPos.x, ctx.playerPos.z, ctx.navGrid, 1.0);
      const dx = sx - this.dubluraPos.x;
      const dz = sz - this.dubluraPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        this.dubluraYaw = Math.atan2(dx, dz);
        const step = Math.min(d, spd * dt);
        const nx = this.dubluraPos.x + (dx / d) * step;
        const nz = this.dubluraPos.z + (dz / d) * step;
        const ny = this.elevation.getWalkableHeight(nx, nz);
        if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) this.dubluraPos.set(nx, ny, nz);
      }
      if (this.dubluraState === 'REVEAL_CHASE' && dist < 2.0 && !ctx.playerHidden && ctx.playerLayer === 'exterior' && this.dubluraAtkCd <= 0) {
        this.dubluraAtkCd = 2.1;
        ctx.damagePlayer(16, 'Dublura');
        adjustSanity(-7);
        this.bus.emit('sfxTrigger', { id: 'horror_sting' });
      }
      this.dubluraGroup.position.copy(this.dubluraPos);
      this.dubluraGroup.rotation.y = this.dubluraYaw;
      this.dubluraTrueMesh.rotation.z = Math.sin(ctx.timeSec * 12) * 0.08;
    }

    // 4. Doamna Alba (Weeping Angel along Lake Pustnicu)
    if (this.doamnaActive) {
      this.doamnaAtkCd = Math.max(0, this.doamnaAtkCd - dt);
      this.doamnaBlinkCd = Math.max(0, this.doamnaBlinkCd - dt);
      this.doamnaWeepCd = Math.max(0, this.doamnaWeepCd - dt);
      if (nowWall < this.doamnaDisperseUntil) {
        this.doamnaState = 'DISPERSED';
        this.doamnaGroup.visible = false;
      } else {
        this.doamnaGroup.visible = true;
        const toGhost = this.doamnaPos.clone().sub(ctx.playerPos);
        const dist = toGhost.length();
        const dot = dist > 0.1 ? toGhost.normalize().dot(cameraDir) : 1;
        const playerLooking = dot > 0.62 && dist < 44;

        if (playerLooking) {
          this.doamnaState = 'FREEZE_VIEWED';
          if (dist < 18) adjustSanity(-2.4 * dt);
        } else if (dist < 40 && dist > 3.2 && this.doamnaBlinkCd <= 0 && ctx.playerLayer === 'exterior' && !ctx.playerHidden) {
          this.doamnaState = 'BLINK_TELEPORT';
          this.doamnaBlinkCd = 4.2;
          const dirX = (ctx.playerPos.x - this.doamnaPos.x) / dist;
          const dirZ = (ctx.playerPos.z - this.doamnaPos.z) / dist;
          const jump = Math.min(dist - 2.6, 8.5);
          this.doamnaPos.x += dirX * jump;
          this.doamnaPos.z += dirZ * jump;
          this.doamnaPos.y = Math.max(CONSTANTS.WORLD.WATER_LEVEL + 0.15, this.elevation.getWalkableHeight(this.doamnaPos.x, this.doamnaPos.z));
          this.bus.emit('sfxTrigger', { id: 'ghost_weep', x: this.doamnaPos.x, y: this.doamnaPos.y + 1.5, z: this.doamnaPos.z, volume: 0.65 });
        } else {
          this.doamnaState = 'WEEPING_DRIFT';
          if (dist < 32 && this.doamnaWeepCd <= 0) {
            this.doamnaWeepCd = 12;
            this.bus.emit('sfxTrigger', { id: 'ghost_weep', x: this.doamnaPos.x, y: this.doamnaPos.y + 1.5, z: this.doamnaPos.z, volume: 0.5 });
          }
        }
        if (dist < 2.2 && !playerLooking && !ctx.playerHidden && ctx.playerLayer === 'exterior' && this.doamnaAtkCd <= 0) {
          this.doamnaAtkCd = 3.0;
          ctx.damagePlayer(15, 'Doamna Alba');
          adjustSanity(-14);
          this.bus.emit('sfxTrigger', { id: 'horror_sting' });
        }
        this.doamnaGroup.position.set(this.doamnaPos.x, this.doamnaPos.y + Math.sin(ctx.timeSec * 2.1) * 0.16, this.doamnaPos.z);
        this.doamnaGroup.lookAt(ctx.playerPos.x, this.doamnaGroup.position.y, ctx.playerPos.z);
      }
    }

    // 5. Sobolanii (Sewer/Alley Swarm)
    if (this.sobolaniiActive) {
      this.sobolaniiAtkCd = Math.max(0, this.sobolaniiAtkCd - dt);
      const toSwarm = this.sobolaniiPos.clone().sub(ctx.playerPos);
      const dist = toSwarm.length();
      const litByFlashlight =
        ctx.playerFlashlightOn && dist < 13 && toSwarm.clone().normalize().dot(cameraDir) > 0.72;
      if (litByFlashlight) {
        this.sobolaniiScatterUntil = nowWall + 3.5;
      }

      if (nowWall < this.sobolaniiScatterUntil) {
        this.sobolaniiState = 'LIGHT_SCATTER';
        if (dist > 0.1) {
          this.sobolaniiPos.x += (toSwarm.x / dist) * 5.2 * dt;
          this.sobolaniiPos.z += (toSwarm.z / dist) * 5.2 * dt;
          this.sobolaniiPos.y = this.elevation.getWalkableHeight(this.sobolaniiPos.x, this.sobolaniiPos.z);
        }
      } else {
        this.sobolaniiState = dist < 4.5 ? 'ANKLE_BITE' : 'SWARM_SKITTER';
        const [sx, sz] = this.sobolaniiPath.getSteeringTarget(dt, this.sobolaniiPos.x, this.sobolaniiPos.z, ctx.playerPos.x, ctx.playerPos.z, ctx.navGrid, 0.9);
        const dx = sx - this.sobolaniiPos.x;
        const dz = sz - this.sobolaniiPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.5) {
          const step = Math.min(d, 3.85 * dt);
          const nx = this.sobolaniiPos.x + (dx / d) * step;
          const nz = this.sobolaniiPos.z + (dz / d) * step;
          const ny = this.elevation.getWalkableHeight(nx, nz);
          if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) this.sobolaniiPos.set(nx, ny, nz);
        }
        if (dist < 1.85 && !ctx.playerHidden && this.sobolaniiAtkCd <= 0) {
          this.sobolaniiAtkCd = 2.0;
          ctx.damagePlayer(8, 'Sobolanii');
          this.bus.emit('noiseEmitted', { x: ctx.playerPos.x, y: ctx.playerPos.y, z: ctx.playerPos.z, radius: 24, source: 'creature' });
          this.bus.emit('sfxTrigger', { id: 'rat_skitter', x: this.sobolaniiPos.x, y: this.sobolaniiPos.y, z: this.sobolaniiPos.z, volume: 0.7 });
        }
      }
      this.sobolaniiGroup.position.copy(this.sobolaniiPos);
      for (const r of this.ratMeshes) {
        const wob = Math.sin(ctx.timeSec * 12 + r.phase);
        r.grp.position.set(r.ox + wob * 0.22, 0, r.oz + Math.cos(ctx.timeSec * 10 + r.phase) * 0.22);
        r.grp.rotation.y = Math.atan2(ctx.playerPos.x - this.sobolaniiPos.x, ctx.playerPos.z - this.sobolaniiPos.z) + wob * 0.25;
      }
    }

    // 6. Capcaunul (2.55m Heavy Railway Bruiser)
    if (this.capcaunActive) {
      this.capcaunAtkCd = Math.max(0, this.capcaunAtkCd - dt);
      const dist = Math.hypot(this.capcaunPos.x - ctx.playerPos.x, this.capcaunPos.z - ctx.playerPos.z);

      if (nowWall < this.capcaunStunUntil) {
        this.capcaunState = 'RECOVERY';
        this.capcaunArmR.rotation.x = -0.3;
      } else if (this.capcaunState === 'CHARGE_WINDUP') {
        this.capcaunStateTimer -= dt;
        this.capcaunYaw = Math.atan2(ctx.playerPos.x - this.capcaunPos.x, ctx.playerPos.z - this.capcaunPos.z);
        this.capcaunArmR.rotation.x = -2.2;
        if (this.capcaunStateTimer <= 0) {
          this.capcaunState = 'BULL_CHARGE';
          this.capcaunStateTimer = 1.65;
          const len = Math.max(0.01, dist);
          this.capcaunChargeDirX = (ctx.playerPos.x - this.capcaunPos.x) / len;
          this.capcaunChargeDirZ = (ctx.playerPos.z - this.capcaunPos.z) / len;
          this.bus.emit('sfxTrigger', { id: 'giant_stomp', x: this.capcaunPos.x, y: this.capcaunPos.y, z: this.capcaunPos.z, volume: 0.9 });
        }
      } else if (this.capcaunState === 'BULL_CHARGE') {
        this.capcaunStateTimer -= dt;
        const step = 7.4 * dt;
        const nx = this.capcaunPos.x + this.capcaunChargeDirX * step;
        const nz = this.capcaunPos.z + this.capcaunChargeDirZ * step;
        const ny = this.elevation.getWalkableHeight(nx, nz);
        if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y && (!ctx.navGrid || ctx.navGrid.isWalkable(nx, nz))) {
          this.capcaunPos.set(nx, ny, nz);
        } else {
          this.capcaunStateTimer = 0;
        }
        this.capcaunArmR.rotation.x = -1.1 + Math.sin(ctx.timeSec * 14) * 0.4;
        if (dist < 2.5 && !ctx.playerHidden && ctx.playerLayer === 'exterior' && this.capcaunAtkCd <= 0) {
          this.capcaunAtkCd = 2.8;
          ctx.damagePlayer(32, 'Capcaunul');
          this.bus.emit('sfxTrigger', { id: 'horror_sting', volume: 0.95 });
          this.capcaunState = 'RECOVERY';
          this.capcaunStateTimer = 2.0;
        } else if (this.capcaunStateTimer <= 0) {
          this.capcaunState = 'RECOVERY';
          this.capcaunStateTimer = 1.85;
        }
      } else if (this.capcaunState === 'RECOVERY') {
        this.capcaunStateTimer -= dt;
        this.capcaunArmR.rotation.x = 0.25;
        if (this.capcaunStateTimer <= 0) {
          this.capcaunState = 'HEAVY_PATROL';
        }
      } else {
        // HEAVY_PATROL via NavGrid
        const sees = this.perception.canSeeTarget(this.capcaunPos.x, this.capcaunPos.z, this.capcaunYaw, ctx.playerPos.x, ctx.playerPos.z, {
          isNight: ctx.isNight,
          isFoggy: ctx.isFoggy,
          targetFlashlightOn: ctx.playerFlashlightOn,
          targetHidden: ctx.playerHidden,
          rangeScale: ctx.rangeScale,
        });
        if (sees && dist < 17 && dist > 4 && ctx.playerLayer === 'exterior') {
          this.capcaunState = 'CHARGE_WINDUP';
          this.capcaunStateTimer = 1.15;
          this.bus.emit('sfxTrigger', { id: 'giant_stomp', x: this.capcaunPos.x, y: this.capcaunPos.y, z: this.capcaunPos.z, volume: 0.85 });
        } else {
          const [sx, sz] = this.capcaunPath.getSteeringTarget(dt, this.capcaunPos.x, this.capcaunPos.z, ctx.playerPos.x, ctx.playerPos.z, ctx.navGrid, 1.3);
          const dx = sx - this.capcaunPos.x;
          const dz = sz - this.capcaunPos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.7) {
            this.capcaunYaw = Math.atan2(dx, dz);
            const step = Math.min(d, 2.35 * dt);
            const nx = this.capcaunPos.x + (dx / d) * step;
            const nz = this.capcaunPos.z + (dz / d) * step;
            const ny = this.elevation.getWalkableHeight(nx, nz);
            if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) this.capcaunPos.set(nx, ny, nz);
          }
          this.capcaunArmR.rotation.x = Math.sin(ctx.timeSec * 3.2) * 0.35;
        }
        if (dist < 2.4 && !ctx.playerHidden && ctx.playerLayer === 'exterior' && this.capcaunAtkCd <= 0) {
          this.capcaunAtkCd = 2.6;
          ctx.damagePlayer(24, 'Capcaunul');
          this.bus.emit('sfxTrigger', { id: 'giant_stomp', volume: 0.9 });
        }
      }
      this.capcaunGroup.position.copy(this.capcaunPos);
      this.capcaunGroup.rotation.y = this.capcaunYaw;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
