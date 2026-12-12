import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS, LandmarkId } from '../gis/BranestiGIS';
import type { SubjectRecognitionCandidate } from '../player/HandheldCameraSystem';
import type { InventorySystem } from '../player/InventorySystem';
import { createHumanoidRig, type AnimatedHumanoid } from '../world/HumanoidRig';

import { DYNAMIC_WORLD_EVENTS, type DynamicEventKind } from './DynamicEventsCatalog';

export type SpecialEventKind = DynamicEventKind;

export interface ActiveSpecialEventHud {
  kind: SpecialEventKind;
  titleRo: string;
  descRo: string;
  zoneRo: string;
  x: number;
  z: number;
  timeRemaining: number;
  progressText: string;
  accentColor: string;
  icon: string;
}

export interface MilestoneEntry {
  kind: SpecialEventKind;
  titleRo: string;
  rewardRo: string;
  completed: boolean;
}

interface BalloonNode {
  group: THREE.Group;
  bulb: THREE.Mesh;
  baseOffsetX: number;
  baseOffsetZ: number;
  baseHeight: number;
  phase: number;
  orbitSpeed: number;
  popped: boolean;
  color: number;
}

interface ConfettiShard {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

const EVENT_ZONES: { lmId: LandmarkId; zoneRo: string; ox: number; oz: number }[] = [
  { lmId: 'parc', zoneRo: RO.ZONES.PARC, ox: 9, oz: -6 },
  { lmId: 'biserica', zoneRo: RO.ZONES.BISERICA, ox: 12, oz: 15 },
  { lmId: 'primarie', zoneRo: RO.ZONES.PRIMARIE, ox: -16, oz: 14 },
  { lmId: 'magazin', zoneRo: RO.ZONES.MAGAZIN, ox: -11, oz: 10 },
  { lmId: 'licee', zoneRo: RO.ZONES.LICEU, ox: 14, oz: 12 },
  { lmId: 'halta', zoneRo: RO.ZONES.HALTA, ox: 11, oz: -9 },
  { lmId: 'pod', zoneRo: RO.ZONES.POD, ox: 26, oz: 7 },
];

const BALLOON_COLORS = [0xff477e, 0xffd43b, 0x38d9f5, 0xc76bff, 0x52ff9a, 0xff7b36];

/**
 * Timed world events and milestones spawned across Branesti districts.
 * Uses additive beacon geometry and emissive materials without extra point lights.
 * Covers four event types: Anca's balloon challenge, photographing Chioara,
 * Postolache's emergency relay, and supply drops.
 */
export class WorldEventSystem {
  public readonly group = new THREE.Group();
  public activeHud: ActiveSpecialEventHud | null = null;
  public completedCount = 0;
  public readonly completedMilestones = new Set<SpecialEventKind>();
  private allMilestonesRewarded = false;

  private activeKind: SpecialEventKind | null = null;
  private eventX = 0;
  private eventY = 0;
  private eventZ = 0;
  private eventZoneRo = '';
  private timeRemaining = 0;
  private nextSpawnCooldown = 26;
  private spawnCycleIndex = 0;
  private eventOrder: SpecialEventKind[] = DYNAMIC_WORLD_EVENTS.map((e) => e.kind);
  private lastZoneIdx = -1;

  // Reusable zero-allocation 3D visual nodes
  private beaconBeam: THREE.Mesh;
  private beaconRing: THREE.Mesh;
  private beaconMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;

  // 1. Anca + 6 Balloons group
  private ancaGroup = new THREE.Group();
  private ancaRig: AnimatedHumanoid;
  private balloons: BalloonNode[] = [];
  private poppedCount = 0;

  // 2. Chioara (The Glass-Eyed Ghost)
  private chioaraGroup = new THREE.Group();
  private chioaraRig: AnimatedHumanoid;
  private chioaraAura!: THREE.Mesh;
  private chioaraBlinkCooldown = 0;
  private chioaraOffsetX = 0;
  private chioaraOffsetZ = 0;

  // 3. Supply drop chest
  private supplyGroup = new THREE.Group();
  // 4. Postolache emergency relay
  private relayGroup = new THREE.Group();
  private relayLed!: THREE.Mesh;

  // Confetti burst pool (reused)
  private confettiPool: ConfettiShard[] = [];
  private disposables: { dispose: () => void }[] = [];
  private tmpToTarget = new THREE.Vector3();

  constructor(
    private gis: BranestiGIS,
    private inventory: InventorySystem,
    private bus: EventBus,
    private callbacks: {
      onRestoreAreaLights: (x: number, z: number) => void;
      onClearAlertAndCalm: () => void;
      onGrantSanity: (amt: number) => void;
      onGrantHealth: (amt: number) => void;
      onChioaraScare?: () => void;
      onMilestoneCompleted?: (kind: SpecialEventKind) => void;
    }
  ) {
    this.group.name = 'SpecialHourEvents';

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // 1. Tall translucent vertical sky-beacon
    const beamGeo = track(new THREE.CylinderGeometry(0.16, 0.9, 44, 10, 1, true));
    beamGeo.translate(0, 22, 0);
    this.beaconMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xff5fa2,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.beaconBeam = new THREE.Mesh(beamGeo, this.beaconMat);
    this.beaconBeam.visible = false;

    const ringGeo = track(new THREE.RingGeometry(1.05, 1.4, 24));
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xff5fa2,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.beaconRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.beaconRing.visible = false;
    this.group.add(this.beaconBeam, this.beaconRing);

    // 2. Anca + 6 glowing glossy floating 3D balloons
    this.ancaRig = createHumanoidRig('civilian', {
      jacketColor: 0x8f2950,
      shirtColor: 0xd9ced8,
      pantsColor: 0x1d2332,
      hatColor: 0x3b2419,
      scarfColor: 0xc9a0b4,
      hairStyle: 'ponytail',
      bodyBuild: 'slim',
      hasBackpack: false,
      prop: 'lantern',
    });
    this.ancaGroup.add(this.ancaRig.root);

    const bulbGeo = track(new THREE.SphereGeometry(0.38, 12, 10));
    const knotGeo = track(new THREE.ConeGeometry(0.08, 0.12, 6));
    const stringGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 1.35, 4));
    const stringMat = track(new THREE.MeshBasicMaterial({ color: 0xe6ebf2 }));

    for (let i = 0; i < 6; i++) {
      const col = BALLOON_COLORS[i % BALLOON_COLORS.length];
      const bGroup = new THREE.Group();
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.55,
          roughness: 0.24,
          metalness: 0.1,
        })
      );
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.scale.set(0.92, 1.18, 0.92);
      const knot = new THREE.Mesh(knotGeo, bMat);
      knot.position.y = -0.46;
      const str = new THREE.Mesh(stringGeo, stringMat);
      str.position.y = -1.14;
      bGroup.add(bulb, knot, str);
      this.ancaGroup.add(bGroup);

      const ang = (i / 6) * Math.PI * 2;
      const r = 3.2 + (i % 2) * 1.65;
      this.balloons.push({
        group: bGroup,
        bulb,
        baseOffsetX: Math.cos(ang) * r,
        baseOffsetZ: Math.sin(ang) * r,
        baseHeight: 1.9 + (i % 3) * 0.42,
        phase: i * 1.15,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.35 + i * 0.05),
        popped: false,
        color: col,
      });
    }
    this.ancaGroup.visible = false;
    this.group.add(this.ancaGroup);

    // 3. CHIOARA - The Glass-Eyed Floating Ghost ("photograph Chioara")
    this.chioaraRig = createHumanoidRig('chioara');
    this.chioaraAura = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.95, 0.045, 8, 24)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x62e6ff,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    this.chioaraAura.rotation.x = Math.PI / 2;
    this.chioaraAura.position.y = 0.22;
    this.chioaraGroup.add(this.chioaraRig.root, this.chioaraAura);
    this.chioaraGroup.visible = false;
    this.group.add(this.chioaraGroup);

    // 4. Emergency Supply Drop crate
    const crateMat = track(new THREE.MeshStandardMaterial({ color: 0x264432, roughness: 0.65, metalness: 0.25 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x52ff9a, emissive: 0x28c76f, emissiveIntensity: 0.85 }));
    const crateBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.72, 0.82)), crateMat);
    crateBox.position.y = 0.36;
    const crateStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.1, 0.85)), trimMat);
    crateStrip.position.y = 0.52;
    const flareStick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 6)), trimMat);
    flareStick.position.set(0.75, 0.16, 0.3);
    this.supplyGroup.add(crateBox, crateStrip, flareStick);
    this.supplyGroup.visible = false;
    this.group.add(this.supplyGroup);

    // 5. Commissioner Mihai Postolache's Emergency Relay Box
    const relayBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.72, 1.38, 0.46)),
      track(new THREE.MeshStandardMaterial({ color: 0x1d2b42, roughness: 0.55, metalness: 0.5 }))
    );
    relayBody.position.y = 0.69;
    const relayStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.74, 0.14, 0.48)),
      track(new THREE.MeshBasicMaterial({ color: 0xffcf48 }))
    );
    relayStripe.position.y = 1.1;
    this.relayLed = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.14, 10, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0x3b82ff }))
    );
    this.relayLed.position.y = 1.52;
    this.relayGroup.add(relayBody, relayStripe, this.relayLed);
    this.relayGroup.visible = false;
    this.group.add(this.relayGroup);

    // 6. Confetti pool for balloon pops
    const confGeo = track(new THREE.BoxGeometry(0.09, 0.09, 0.02));
    for (let i = 0; i < 24; i++) {
      const mat = track(new THREE.MeshBasicMaterial({ color: BALLOON_COLORS[i % BALLOON_COLORS.length] }));
      const m = new THREE.Mesh(confGeo, mat);
      m.visible = false;
      this.group.add(m);
      this.confettiPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0 });
    }

    // Listen to DSLR flash/photo events
    this.bus.on('cameraFlashFired', (ev) => {
      if (this.activeKind === 'anca_balloons') {
        this.tryPopBalloonInCone(ev.x, ev.y, ev.z, ev.dirX, ev.dirY, ev.dirZ, 20, 0.88);
      } else if (this.activeKind === 'fa_i_poza_chioarei') {
        const cx = this.eventX + this.chioaraOffsetX;
        const cz = this.eventZ + this.chioaraOffsetZ;
        const cy = this.eventY + 1.5;
        this.tmpToTarget.set(cx - ev.x, cy - ev.y, cz - ev.z);
        const dist = this.tmpToTarget.length();
        if (dist <= 32 && dist > 0.2) {
          this.tmpToTarget.divideScalar(dist);
          const dot = this.tmpToTarget.x * ev.dirX + this.tmpToTarget.y * ev.dirY + this.tmpToTarget.z * ev.dirZ;
          if (dot > 0.72) {
            this.completeActiveEvent();
          }
        }
      }
    });
    this.bus.on('photoCaptured', (photo) => {
      if (this.activeKind === 'fa_i_poza_chioarei' && photo.detectedClueId === 'chioara_ghost') {
        this.completeActiveEvent();
      }
    });
  }

  public getMilestoneSummary(): MilestoneEntry[] {
    return [
      {
        kind: 'anca_balloons',
        titleRo: RO.SPECIAL_EVENTS.BALLOON_TITLE,
        rewardRo: 'Talismanul Ancai (-38% baterii, +38% Stamina, +10% viteza)',
        completed: this.completedMilestones.has('anca_balloons'),
      },
      {
        kind: 'fa_i_poza_chioarei',
        titleRo: RO.SPECIAL_EVENTS.CHIOARA_TITLE,
        rewardRo: 'Ochiul de Sticla al Chioarei (radar fantome 110 m, blit +45%)',
        completed: this.completedMilestones.has('fa_i_poza_chioarei'),
      },
      {
        kind: 'postolache_surge',
        titleRo: RO.SPECIAL_EVENTS.RELAY_TITLE,
        rewardRo: 'Permis VIP Mihai Postolache (3 min imunitate politie)',
        completed: this.completedMilestones.has('postolache_surge'),
      },
      {
        kind: 'supply_drop',
        titleRo: RO.SPECIAL_EVENTS.SUPPLY_TITLE,
        rewardRo: 'Trusa Medicala, Conserve, Baterii & Sare Sfintita',
        completed: this.completedMilestones.has('supply_drop'),
      },
    ];
  }

  public reset(seed?: number): void {
    this.clearActiveEvent();
    this.nextSpawnCooldown = 26;
    this.spawnCycleIndex = 0;
    this.completedCount = 0;
    this.completedMilestones.clear();
    this.allMilestonesRewarded = false;
    this.eventOrder = DYNAMIC_WORLD_EVENTS.map((e) => e.kind);
    if (seed !== undefined) {
      // Deterministic Fisher-Yates shuffle per run seed so every run has a fresh event sequence
      let s = (seed >>> 0) || 1;
      for (let i = this.eventOrder.length - 1; i > 0; i--) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const j = s % (i + 1);
        const tmp = this.eventOrder[i];
        this.eventOrder[i] = this.eventOrder[j];
        this.eventOrder[j] = tmp;
      }
    }
  }

  public spawnEventNow(forcedKind?: SpecialEventKind, preferredLandmark?: LandmarkId): void {
    this.clearActiveEvent();
    const kind = forcedKind ?? this.eventOrder[this.spawnCycleIndex % this.eventOrder.length];
    this.spawnCycleIndex++;

    let zIdx = -1;
    if (preferredLandmark) {
      zIdx = EVENT_ZONES.findIndex((z) => z.lmId === preferredLandmark);
    }
    if (zIdx < 0) {
      if (kind === 'fa_i_poza_chioarei') {
        zIdx = 1; // Church & cemetery Branesti - wide open haunted courtyard for Chioara
      } else if (this.spawnCycleIndex === 1) {
        zIdx = 0; // Parcul Branesti
      } else {
        let pick = Math.floor(Math.random() * EVENT_ZONES.length);
        if (pick === this.lastZoneIdx) pick = (pick + 2) % EVENT_ZONES.length;
        zIdx = pick;
      }
    }
    this.lastZoneIdx = zIdx;
    const zSpec = EVENT_ZONES[zIdx];
    const lm = this.gis.getLandmark(zSpec.lmId);
    const safe = this.gis.pushOffRoad(lm.x + zSpec.ox, lm.z + zSpec.oz, 2.2, 22, true);
    this.eventX = safe ? safe[0] : lm.x + zSpec.ox;
    this.eventZ = safe ? safe[1] : lm.z + zSpec.oz;
    this.eventY = this.gis.elevation.getWalkableHeight(this.eventX, this.eventZ);
    this.eventZoneRo = zSpec.zoneRo;
    this.activeKind = kind;
    this.timeRemaining = 120;

    this.beaconBeam.position.set(this.eventX, this.eventY, this.eventZ);
    this.beaconRing.position.set(this.eventX, this.eventY + 0.08, this.eventZ);
    this.beaconBeam.visible = true;
    this.beaconRing.visible = true;

    let accentHex = 0xff5fa2;
    let accentCss = '#f06595';
    let icon = '•';
    let titleRo = '';
    let descRo = '';
    let progressText = '';

    if (kind === 'anca_balloons') {
      accentHex = 0xff5fa2;
      accentCss = '#f06595';
      icon = 'ANCA';
      titleRo = RO.SPECIAL_EVENTS.BALLOON_TITLE;
      descRo = RO.SPECIAL_EVENTS.BALLOON_DESC;
      this.poppedCount = 0;
      progressText = `Baloane sparte: 0 / ${this.balloons.length}`;
      this.ancaGroup.position.set(this.eventX, this.eventY, this.eventZ);
      this.ancaGroup.visible = true;
      for (const b of this.balloons) {
        b.popped = false;
        b.group.visible = true;
      }
    } else if (kind === 'fa_i_poza_chioarei') {
      accentHex = 0x62e6ff;
      accentCss = '#62e6ff';
      icon = 'FOTO';
      titleRo = RO.SPECIAL_EVENTS.CHIOARA_TITLE;
      descRo = RO.SPECIAL_EVENTS.CHIOARA_DESC;
      progressText = 'Ridica DSLR [B] si fa-i poza fantomei cu ochi de sticla!';
      this.chioaraOffsetX = 0;
      this.chioaraOffsetZ = 0;
      this.chioaraBlinkCooldown = 2.0;
      this.chioaraGroup.position.set(this.eventX, this.eventY + 0.35, this.eventZ);
      this.chioaraGroup.visible = true;
      this.bus.emit('sfxTrigger', { id: 'chioara_giggle', x: this.eventX, y: this.eventY + 1.8, z: this.eventZ, volume: 0.7 });
    } else if (kind === 'supply_drop') {
      accentHex = 0x52ff9a;
      accentCss = '#52ff9a';
      icon = 'LOOT';
      titleRo = RO.SPECIAL_EVENTS.SUPPLY_TITLE;
      descRo = RO.SPECIAL_EVENTS.SUPPLY_DESC;
      progressText = 'Deschide cutia [Tine E]';
      this.supplyGroup.position.set(this.eventX, this.eventY, this.eventZ);
      this.supplyGroup.visible = true;
    } else if (kind === 'postolache_surge') {
      accentHex = 0x4c96ff;
      accentCss = '#5ea2ff';
      icon = 'VIP';
      titleRo = RO.SPECIAL_EVENTS.RELAY_TITLE;
      descRo = RO.SPECIAL_EVENTS.RELAY_DESC;
      progressText = 'Stabilizeaza releul [Tine E]';
      this.relayGroup.position.set(this.eventX, this.eventY, this.eventZ);
      this.relayGroup.visible = true;
    } else {
      const tpl = DYNAMIC_WORLD_EVENTS.find((e) => e.kind === kind) ?? DYNAMIC_WORLD_EVENTS[3];
      accentHex = tpl.accentHex;
      accentCss = tpl.accentCss;
      icon = tpl.mode === 'supply' ? 'LADA' : 'RELEU';
      titleRo = tpl.titleRo;
      descRo = tpl.descRo;
      progressText = tpl.mode === 'supply' ? 'Deschide containerul [Tine E]' : 'Activeaza dispozitivul [Tine E]';
      if (tpl.mode === 'supply') {
        this.supplyGroup.position.set(this.eventX, this.eventY, this.eventZ);
        this.supplyGroup.visible = true;
      } else {
        this.relayGroup.position.set(this.eventX, this.eventY, this.eventZ);
        this.relayGroup.visible = true;
      }
    }

    this.beaconMat.color.setHex(accentHex);
    this.ringMat.color.setHex(accentHex);

    this.activeHud = {
      kind,
      titleRo,
      descRo,
      zoneRo: this.eventZoneRo,
      x: this.eventX,
      z: this.eventZ,
      timeRemaining: this.timeRemaining,
      progressText,
      accentColor: accentCss,
      icon,
    };

    this.bus.emit('sfxTrigger', { id: 'event_start', volume: 0.75 });
    this.bus.emit('toast', {
      text: `${RO.SPECIAL_EVENTS.BANNER_PREFIX}: ${titleRo} — ${this.eventZoneRo}`,
      kind: 'success',
    });
  }

  public getEventPosition(): { x: number; y: number; z: number } | null {
    if (!this.activeKind) return null;
    if (this.activeKind === 'fa_i_poza_chioarei') {
      return { x: this.eventX + this.chioaraOffsetX, y: this.eventY, z: this.eventZ + this.chioaraOffsetZ };
    }
    return { x: this.eventX, y: this.eventY, z: this.eventZ };
  }

  public getInteractionPrompt(
    playerX: number,
    playerZ: number
  ): { key: string; label: string; holdDuration: number; dist: number; action: () => void } | null {
    if (!this.activeKind) return null;
    const tx = this.activeKind === 'fa_i_poza_chioarei' ? this.eventX + this.chioaraOffsetX : this.eventX;
    const tz = this.activeKind === 'fa_i_poza_chioarei' ? this.eventZ + this.chioaraOffsetZ : this.eventZ;
    const dist = Math.hypot(tx - playerX, tz - playerZ);

    if (this.activeKind === 'anca_balloons') {
      let bestBalloonIdx = -1;
      let bestDist = 4.6;
      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        if (b.popped) continue;
        const wx = this.eventX + b.group.position.x;
        const wz = this.eventZ + b.group.position.z;
        const d = Math.hypot(wx - playerX, wz - playerZ);
        if (d < bestDist) {
          bestDist = d;
          bestBalloonIdx = i;
        }
      }
      if (bestBalloonIdx >= 0) {
        return {
          key: `special_balloon_${bestBalloonIdx}`,
          label: `[E / Click] Sparge balonul (${this.poppedCount}/${this.balloons.length})`,
          holdDuration: 0,
          dist: bestDist - 0.8,
          action: () => this.popBalloon(bestBalloonIdx),
        };
      }
      if (dist <= 3.6) {
        return {
          key: 'special_talk_anca',
          label: '[E] Vorbeste cu Anca (Sparge Balonul!)',
          holdDuration: 0,
          dist: dist - 0.5,
          action: () => {
            this.bus.emit('subtitle', { text: RO.SPECIAL_EVENTS.ANCA_TALK, duration: 6.0 });
            this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.55 });
          },
        };
      }
      return null;
    }

    if (this.activeKind === 'fa_i_poza_chioarei') {
      if (dist <= 6.2) {
        return {
          key: 'special_chioara_snap',
          label: '[B] Fa-i poza cu DSLR · sau [E] Blit rapid Chioarei!',
          holdDuration: 0,
          dist: dist - 0.8,
          action: () => {
            this.bus.emit('sfxTrigger', { id: 'camera_shutter', volume: 0.9 });
            this.completeActiveEvent();
          },
        };
      }
      return null;
    }

    if (dist > 3.6) return null;

    if (this.activeKind === 'supply_drop') {
      return {
        key: 'special_supply',
        label: '[Tine E] Deschide Cutia de Urgenta (Ora Speciala)',
        holdDuration: 1.5,
        dist: dist - 0.6,
        action: () => this.completeActiveEvent(),
      };
    }
    if (this.activeKind === 'postolache_surge') {
      return {
        key: 'special_relay',
        label: '[Tine E] Stabilizeaza Releul lui Comisar-Sef Mihai Postolache',
        holdDuration: 1.5,
        dist: dist - 0.6,
        action: () => this.completeActiveEvent(),
      };
    }
    const tpl = DYNAMIC_WORLD_EVENTS.find((e) => e.kind === this.activeKind);
    if (tpl) {
      return {
        key: `special_dyn_${tpl.kind}`,
        label: `[Tine E] ${tpl.titleRo}`,
        holdDuration: 1.4,
        dist: dist - 0.6,
        action: () => this.completeActiveEvent(),
      };
    }
    return null;
  }

  public tryPopBalloonByAim(camera: THREE.PerspectiveCamera): boolean {
    if (this.activeKind !== 'anca_balloons') return false;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    return this.tryPopBalloonInCone(
      camera.position.x,
      camera.position.y,
      camera.position.z,
      dir.x,
      dir.y,
      dir.z,
      19,
      0.945
    );
  }

  private tryPopBalloonInCone(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    minDot: number
  ): boolean {
    let bestIdx = -1;
    let bestDot = minDot;
    for (let i = 0; i < this.balloons.length; i++) {
      const b = this.balloons[i];
      if (b.popped) continue;
      const wx = this.eventX + b.group.position.x;
      const wy = this.eventY + b.group.position.y;
      const wz = this.eventZ + b.group.position.z;
      this.tmpToTarget.set(wx - ox, wy - oy, wz - oz);
      const dist = this.tmpToTarget.length();
      if (dist > maxDist || dist < 0.2) continue;
      this.tmpToTarget.divideScalar(dist);
      const dot = this.tmpToTarget.x * dx + this.tmpToTarget.y * dy + this.tmpToTarget.z * dz;
      const effectiveMin = dist < 5.5 ? minDot - 0.08 : minDot;
      if (dot > effectiveMin && dot > bestDot - 0.08) {
        bestDot = dot;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      this.popBalloon(bestIdx);
      return true;
    }
    return false;
  }

  public popBalloon(index: number): void {
    const b = this.balloons[index];
    if (!b || b.popped || this.activeKind !== 'anca_balloons') return;
    b.popped = true;
    b.group.visible = false;
    this.poppedCount++;

    const wx = this.eventX + b.group.position.x;
    const wy = this.eventY + b.group.position.y;
    const wz = this.eventZ + b.group.position.z;
    this.spawnConfettiBurst(wx, wy, wz, b.color);
    this.bus.emit('sfxTrigger', { id: 'balloon_pop', x: wx, y: wy, z: wz, volume: 0.9 });
    this.callbacks.onGrantSanity(8);

    if (this.activeHud) {
      this.activeHud.progressText = `Baloane sparte: ${this.poppedCount} / ${this.balloons.length}`;
    }

    if (this.poppedCount >= this.balloons.length) {
      this.completeActiveEvent();
    } else {
      this.bus.emit('toast', {
        text: `POC! Baloane sparte: ${this.poppedCount}/${this.balloons.length} (+8 Luciditate)`,
        kind: 'info',
      });
    }
  }

  private spawnConfettiBurst(x: number, y: number, z: number, color: number): void {
    let spawned = 0;
    for (let i = 0; i < this.confettiPool.length && spawned < 10; i++) {
      const c = this.confettiPool[i];
      if (c.life > 0) continue;
      c.life = 1.35;
      c.mesh.visible = true;
      c.mesh.position.set(x, y, z);
      (c.mesh.material as THREE.MeshBasicMaterial).color.setHex(spawned % 2 === 0 ? color : 0xffd43b);
      const a = (spawned / 10) * Math.PI * 2;
      const spd = 1.8 + (spawned % 3) * 0.9;
      c.vx = Math.cos(a) * spd;
      c.vy = 2.2 + (spawned % 4) * 0.65;
      c.vz = Math.sin(a) * spd;
      spawned++;
    }
  }

  public collectCameraCandidates(out: SubjectRecognitionCandidate[]): void {
    if (this.activeKind === 'fa_i_poza_chioarei') {
      out.push({
        kind: 'clue',
        id: 'chioara_ghost',
        labelRo: RO.CAMERA.SUBJECTS.SPECIAL_RIFT,
        position: new THREE.Vector3(this.eventX + this.chioaraOffsetX, this.eventY + 1.55, this.eventZ + this.chioaraOffsetZ),
        maxDist: 38,
      });
    }
  }

  private completeActiveEvent(): void {
    const kind = this.activeKind;
    if (!kind) return;
    this.completedCount++;
    this.completedMilestones.add(kind);
    this.callbacks.onMilestoneCompleted?.(kind);
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.9 });

    if (kind === 'anca_balloons') {
      this.inventory.addItem('talisman_anca', 1);
      this.inventory.addItem('piese_upgrade', 3);
      this.inventory.addItem('baterie_aa', 2);
      if (!this.inventory.hasItem('pistol_9mm')) {
        this.inventory.addItem('pistol_9mm', 1);
        this.inventory.addItem('munitie_9mm', 18);
      } else {
        this.inventory.addItem('munitie_9mm', 24);
      }
      this.inventory.addItem('apa_sfintita', 1);
      this.callbacks.onGrantHealth(35);
      this.callbacks.onGrantSanity(35);
      this.bus.emit('toast', { text: `${RO.SPECIAL_EVENTS.BALLOON_WIN} (+3 Piese Upgrade & Armament 9 mm!)`, kind: 'success' });
      this.bus.emit('subtitle', {
        text: 'Anca: "Super tare! Activeaza Talismanul Ancai din Rucsac [I] si incearca Pistolul 9 mm [Q] contra monstrilor!"',
        duration: 6.5,
      });
    } else if (kind === 'fa_i_poza_chioarei') {
      this.inventory.addItem('ochi_chioara', 1);
      this.inventory.addItem('piese_upgrade', 4);
      this.inventory.addItem('apa_sfintita', 2);
      this.inventory.addItem('tamaie', 2);
      if (!this.inventory.hasItem('pusca_ar') && Math.random() < 0.65) {
        this.inventory.addItem('pusca_ar', 1);
        this.inventory.addItem('munitie_ar', 30);
      } else {
        this.inventory.addItem('munitie_ar', 28);
      }
      this.callbacks.onGrantSanity(40);
      this.bus.emit('toast', { text: `${RO.SPECIAL_EVENTS.CHIOARA_WIN} (+4 Piese Upgrade & Munitie AR!)`, kind: 'success' });
      this.bus.emit('subtitle', {
        text: 'Ai surprins-o pe Chioara in cadru! Ochiul de Sticla al Chioarei + Piese de Upgrade au fost adaugate in Rucsac [I]!',
        duration: 6.5,
      });
    } else if (kind === 'supply_drop') {
      this.inventory.addItem('trusa_prim_ajutor', 1);
      this.inventory.addItem('conserva', 2);
      this.inventory.addItem('piese_upgrade', 3);
      this.inventory.addItem('munitie_9mm', 16);
      this.inventory.addItem('munitie_12g', 8);
      this.inventory.addItem('munitie_ar', 24);
      if (!this.inventory.hasItem('pusca_pompa')) {
        this.inventory.addItem('pusca_pompa', 1);
      }
      if (this.inventory.maxSlots < 24) {
        this.inventory.addItem('rucsac_militar', 1);
      }
      this.bus.emit('toast', { text: `${RO.SPECIAL_EVENTS.SUPPLY_WIN} (+Pusca 12G / Munitie & Upgrade!)`, kind: 'success' });
    } else if (kind === 'postolache_surge') {
      this.inventory.addItem('permis_comisar', 1);
      this.inventory.addItem('piese_upgrade', 3);
      this.inventory.addItem('munitie_9mm', 18);
      this.inventory.addItem('baterie_aa', 2);
      this.callbacks.onRestoreAreaLights(this.eventX, this.eventZ);
      this.callbacks.onClearAlertAndCalm();
      this.bus.emit('toast', { text: RO.SPECIAL_EVENTS.RELAY_WIN, kind: 'success' });
      this.bus.emit('subtitle', { text: RO.SPECIAL_EVENTS.RELAY_WIN, duration: 5.5 });
    } else {
      const tpl = DYNAMIC_WORLD_EVENTS.find((e) => e.kind === kind);
      if (tpl) {
        for (const r of tpl.rewardItems) {
          this.inventory.addItem(r.itemId, r.qty);
        }
        if (tpl.mode === 'relay') {
          this.callbacks.onRestoreAreaLights(this.eventX, this.eventZ);
        }
        this.callbacks.onGrantSanity(15);
        this.bus.emit('toast', { text: `Eveniment complet: ${tpl.titleRo}! Provizii adaugate in Rucsac.`, kind: 'success' });
      }
    }

    if (!this.allMilestonesRewarded && this.completedMilestones.size >= 4) {
      this.allMilestonesRewarded = true;
      this.inventory.addItem('pusca_ar', 1);
      this.inventory.addItem('munitie_ar', 40);
      this.inventory.addItem('piese_upgrade', 6);
      this.inventory.addItem('trusa_prim_ajutor', 1);
      this.inventory.addItem('permis_comisar', 1);
      this.bus.emit('toast', { text: RO.SPECIAL_EVENTS.ALL_MILESTONES_WIN, kind: 'success' });
    }

    this.clearActiveEvent();
    this.nextSpawnCooldown = 66;
  }

  private clearActiveEvent(): void {
    this.activeKind = null;
    this.activeHud = null;
    this.beaconBeam.visible = false;
    this.beaconRing.visible = false;
    this.ancaGroup.visible = false;
    this.chioaraGroup.visible = false;
    this.supplyGroup.visible = false;
    this.relayGroup.visible = false;
  }

  public update(dt: number, timeSec: number, playerPos: THREE.Vector3, isExterior: boolean): void {
    for (let i = 0; i < this.confettiPool.length; i++) {
      const c = this.confettiPool[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 5.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += dt * 7;
      c.mesh.rotation.y += dt * 9;
    }

    if (!this.activeKind) {
      this.nextSpawnCooldown -= dt;
      if (this.nextSpawnCooldown <= 0 && isExterior) {
        this.spawnEventNow();
      }
      return;
    }

    this.timeRemaining -= dt;
    if (this.activeHud) {
      this.activeHud.timeRemaining = Math.max(0, this.timeRemaining);
    }
    if (this.timeRemaining <= 0) {
      this.bus.emit('toast', { text: RO.SPECIAL_EVENTS.EXPIRED, kind: 'info' });
      this.clearActiveEvent();
      this.nextSpawnCooldown = 52;
      return;
    }

    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.8);
    this.beaconMat.opacity = 0.08 + pulse * 0.1;
    this.beaconRing.scale.setScalar(0.95 + pulse * 0.22);

    if (this.activeKind === 'anca_balloons') {
      const dx = playerPos.x - this.eventX;
      const dz = playerPos.z - this.eventZ;
      this.ancaRig.root.rotation.y = Math.atan2(dx, dz);
      this.ancaRig.animate(timeSec, 0, false);

      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        if (b.popped) continue;
        const ang = timeSec * b.orbitSpeed + b.phase;
        const r = Math.hypot(b.baseOffsetX, b.baseOffsetZ);
        b.group.position.set(
          Math.cos(ang) * r,
          b.baseHeight + Math.sin(timeSec * 2.4 + b.phase) * 0.28,
          Math.sin(ang) * r
        );
        b.bulb.rotation.y = timeSec * 1.1 + b.phase;
      }
    } else if (this.activeKind === 'fa_i_poza_chioarei') {
      // Hover eerily above ground & lock glass-eyed gaze directly onto the player
      const cx = this.eventX + this.chioaraOffsetX;
      const cz = this.eventZ + this.chioaraOffsetZ;
      const dx = playerPos.x - cx;
      const dz = playerPos.z - cz;
      const dist = Math.hypot(dx, dz);

      this.chioaraGroup.position.set(cx, this.eventY + 0.28 + Math.sin(timeSec * 2.3) * 0.18, cz);
      this.chioaraRig.root.rotation.y = Math.atan2(dx, dz);
      this.chioaraRig.animate(timeSec, 0, false);
      this.chioaraAura.rotation.z = timeSec * 1.6;

      this.chioaraBlinkCooldown = Math.max(0, this.chioaraBlinkCooldown - dt);
      // If player walks super close (< 4.5 m), Chioara giggles eerily, triggers a horror strobe, and blinks sideways
      if (dist < 4.5 && this.chioaraBlinkCooldown <= 0) {
        this.chioaraBlinkCooldown = 9.0;
        const sideAng = Math.atan2(dz, dx) + (Math.random() > 0.5 ? 1.3 : -1.3);
        this.chioaraOffsetX = Math.max(-5, Math.min(5, Math.cos(sideAng) * 4.2));
        this.chioaraOffsetZ = Math.max(-5, Math.min(5, Math.sin(sideAng) * 4.2));
        this.bus.emit('sfxTrigger', { id: 'chioara_giggle', x: cx, y: this.eventY + 1.6, z: cz, volume: 0.9 });
        this.callbacks.onChioaraScare?.();
      }
    } else if (this.activeKind === 'postolache_surge') {
      const blink = Math.sin(timeSec * 8) > 0 ? 0x4c96ff : 0xffcf48;
      (this.relayLed.material as THREE.MeshBasicMaterial).color.setHex(blink);
    }
  }

  public dispose(): void {
    this.ancaRig.dispose();
    this.chioaraRig.dispose();
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
