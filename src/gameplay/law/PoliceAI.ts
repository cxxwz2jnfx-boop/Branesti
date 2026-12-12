import * as THREE from 'three';
import { CONSTANTS } from '../../config/Constants';
import { RO } from '../../config/Strings_RO';
import type { EventBus } from '../../core/EventBus';
import type { BranestiGIS } from '../../gis/BranestiGIS';
import type { SubjectRecognitionCandidate } from '../../player/HandheldCameraSystem';
import { createHumanoidRig, type AnimatedHumanoid } from '../../world/HumanoidRig';
import type { NavGrid } from '../../world/NavGrid';
import { PathFollower } from '../creatures/PathFollower';
import type { Perception } from '../Perception';
import type { AlertSystem } from './AlertSystem';

export interface OfficerUnit {
  id: string;
  displayName: string;
  personality: 'skeptical_patrol' | 'strict_squad';
  voiceKey?: 'gogoasa' | 'pitea';
  askHelpCount: number;
  isMascati: boolean;
  rig: AnimatedHumanoid;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  target: THREE.Vector3;
  pathFollower: PathFollower;
  yaw: number;
  active: boolean;
  retreatUntil: number;
  spottedCooldown: number;
  saluteCooldown: number;
  hp: number;
  maxHp: number;
  isDown: boolean;
  downTimer: number;
  knockVel: THREE.Vector3;
  shootPlayerCooldown: number;
}

export interface OfficerHitResult {
  officer: OfficerUnit;
  hitPos: THREE.Vector3;
  killed: boolean;
}

/**
 * Stylized Romanian Police Patrols & tactical squad Tactical Squads.
 * - Sweeps DN3 and guards the West/East cordon checkpoints
 * - Deploys fast tactical squad at Alert 3+ (with blinding tactical beams)
 * - Implements the Threat Triangle: officers detect & engage nearby creatures with warning flares/shots and fall back,
 *   leaving checkpoints unguarded so a clever player can slip through
 */
export class PoliceAI {
  public readonly group = new THREE.Group();
  public readonly officers: OfficerUnit[] = [];
  public policeEnabled = true;
  public anyOfficerSeesPlayer = false;
  public checkpointDistractedUntil = 0;
  public wantedUntilDay = 0;
  public backupTimer = 0;
  public backupOfficerId: string | null = null;
  private backupTarget = new THREE.Vector3();
  private backupAidDelivered = false;
  private backupShotTimer = 0;

  private gis: BranestiGIS;
  private perception: Perception;
  private alert: AlertSystem;
  private bus: EventBus;
  private flareCooldown = 0;

  constructor(
    gis: BranestiGIS,
    dn3Waypoints: [number, number][],
    perception: Perception,
    alert: AlertSystem,
    bus: EventBus
  ) {
    this.gis = gis;
    void dn3Waypoints;
    this.perception = perception;
    this.alert = alert;
    this.bus = bus;

    const prim = gis.getLandmark('primarie');
    const pol = gis.getLandmark('politie');
    const cW = gis.getLandmark('cordon_vest');
    const cE = gis.getLandmark('cordon_est');

    // Smart Romanian Police System:
    // - Agent Alexandru Gogoasa & Agent Pitea Ariana: skeptical friendly patrols you can talk to [E] to ask for help
    // (they laugh & don't believe your ghost stories; they only arrest you if caught prying doors or Alert >= 2)
    // - ONE strict zero-tolerance squad ("strict intervention squad") on DN3 Est that arrests on sight without asking
    const patrolHomes: {
      x: number;
      z: number;
      mascati: boolean;
      personality: 'skeptical_patrol' | 'strict_squad';
      voiceKey?: 'gogoasa' | 'pitea';
      name: string;
      femaleHair?: boolean;
    }[] = [
      {
        x: pol.x - 9,
        z: pol.z + 17,
        mascati: false,
        personality: 'skeptical_patrol',
        voiceKey: 'gogoasa',
        name: RO.LAW.OFFICERS.GOGOASA,
      },
      {
        x: cW.x + 14,
        z: cW.z + 2,
        mascati: false,
        personality: 'skeptical_patrol',
        voiceKey: 'pitea',
        name: RO.LAW.OFFICERS.PITEA,
        femaleHair: true,
      },
      {
        x: cE.x - 14,
        z: cE.z - 2,
        mascati: false,
        personality: 'strict_squad',
        name: RO.LAW.OFFICERS.STRICT_SQUAD,
      },
      {
        x: pol.x + 6,
        z: pol.z + 18,
        mascati: true,
        personality: 'strict_squad',
        name: RO.LAW.OFFICERS.MASCATI,
      },
      {
        x: prim.x + 15,
        z: prim.z + 22,
        mascati: true,
        personality: 'strict_squad',
        name: RO.LAW.OFFICERS.MASCATI,
      },
    ];

    patrolHomes.forEach((h, i) => {
      const rig = createHumanoidRig(
        h.mascati || h.personality === 'strict_squad' ? 'mascati' : 'police',
        h.femaleHair
          ? { jacketColor: 0x162542, pantsColor: 0x111a2e, hairStyle: 'ponytail', bodyBuild: 'slim', hatColor: 0x2b1c15 }
          : undefined
      );
      const y = gis.elevation.getWalkableHeight(h.x, h.z);
      rig.root.position.set(h.x, y, h.z);
      rig.root.visible = !h.mascati;
      this.group.add(rig.root);
      this.officers.push({
        id: h.mascati ? `mascati_${i}` : `police_${i}`,
        displayName: h.name,
        personality: h.personality,
        voiceKey: h.voiceKey,
        askHelpCount: 0,
        isMascati: h.mascati,
        rig,
        position: new THREE.Vector3(h.x, y, h.z),
        homePos: new THREE.Vector3(h.x, y, h.z),
        target: new THREE.Vector3(h.x, y, h.z),
        pathFollower: new PathFollower(),
        yaw: 0,
        active: !h.mascati,
        retreatUntil: 0,
        spottedCooldown: 0,
        saluteCooldown: 0,
        hp: h.mascati ? 130 : 100,
        maxHp: h.mascati ? 130 : 100,
        isDown: false,
        downTimer: 0,
        knockVel: new THREE.Vector3(),
        shootPlayerCooldown: 1.5,
      });
    });
  }

  public isWanted(currentDay: number): boolean {
    return this.wantedUntilDay >= currentDay && this.wantedUntilDay > 0;
  }

  public getWantedDaysLeft(currentDay: number): number {
    if (!this.isWanted(currentDay)) return 0;
    return Math.max(1, this.wantedUntilDay - currentDay + 1);
  }

  public setWantedForDays(currentDay: number, days = 3): void {
    this.wantedUntilDay = currentDay + Math.max(1, days) - 1;
    this.backupTimer = 0;
    this.backupOfficerId = null;
    this.alert.setAlert(85);
    this.bus.emit('sfxTrigger', { id: 'armory_alarm', volume: 0.9 });
    this.bus.emit('toast', {
      text: `[ALERTĂ] EȘTI CĂUTAT DE POLIȚIE (${days} ZILE)! Ai furat din Rastelul Postului — Poliția și Mascații te vânează!`,
      kind: 'danger',
    });
    this.bus.emit('subtitle', {
      text: 'Comisar-Sef Mihai Postolache: "TOATE ECHIPAJELE! Ne-a spart rastelul de arme! Alexandru Gogoasa, Pitea Ariana, Mascatii — prindeti-l, cod rosu 3 zile!"',
      duration: 7.5,
    });
  }

  public dispatchBackupTo(playerPos: THREE.Vector3): OfficerUnit | null {
    const off = this.officers.find((o) => !o.isMascati && o.voiceKey === 'gogoasa') ?? this.officers[0];
    if (!off) return null;
    off.active = true;
    off.rig.root.visible = true;
    const dist = Math.hypot(off.position.x - playerPos.x, off.position.z - playerPos.z);
    // If officer is far away across town, bring patrol closer down the road so backup arrives quickly (~5s)
    if (dist > 40) {
      const ang = Math.atan2(off.position.z - playerPos.z, off.position.x - playerPos.x);
      const sx = Math.max(-360, Math.min(360, playerPos.x + Math.cos(ang) * 26));
      const sz = Math.max(-360, Math.min(360, playerPos.z + Math.sin(ang) * 26));
      off.position.set(sx, this.gis.elevation.getWalkableHeight(sx, sz), sz);
      off.rig.root.position.copy(off.position);
    }
    this.backupOfficerId = off.id;
    this.backupTimer = 45;
    this.backupTarget.copy(playerPos);
    this.backupAidDelivered = false;
    this.backupShotTimer = 0.5;
    this.bus.emit('sfxTrigger', { id: 'siren_distant', volume: 0.55 });
    this.bus.emit('subtitle', {
      text: `${off.displayName}: "Receptionat 112! Venim acum la pozitia ta cu intariri si munitie — rezista cateva secunde!"`,
      duration: 5.5,
    });
    return off;
  }

  public triggerCrimeWanted(currentDay: number, reason: 'assault_police' | 'assault_civilian' | 'vehicular', days = 2): void {
    const targetDay = currentDay + Math.max(1, days) - 1;
    const wasWanted = this.isWanted(currentDay);
    this.wantedUntilDay = Math.max(this.wantedUntilDay, targetDay);
    this.backupTimer = 0;
    this.backupOfficerId = null;
    this.alert.setAlert(Math.max(this.alert.value, 90));
    if (!wasWanted) {
      this.bus.emit('sfxTrigger', { id: 'siren_distant', volume: 0.85 });
      const msg =
        reason === 'assault_police'
          ? 'COD ROSU! Ai atacat un politist — toate echipajele si Mascatii te vaneaza!'
          : reason === 'vehicular'
          ? 'ACCIDENT GRAV! Ai dat cu masina peste oameni — Politia e pe urmele tale!'
          : 'AGRESIUNE ARMATA! Ai tras in localnici — Politia Romana te cauta!';
      this.bus.emit('toast', { text: msg, kind: 'danger' });
      this.bus.emit('subtitle', {
        text: 'Comisar-Sef Mihai Postolache: "TOATE ECHIPAJELE! Suspect armat si periculos in Branesti! Opriti-l imediat, foc autorizat!"',
        duration: 6.5,
      });
    }
  }

  public shootRay(origin: THREE.Vector3, dir: THREE.Vector3, damage: number, maxRange: number): OfficerHitResult | null {
    let bestOff: OfficerUnit | null = null;
    let bestT = maxRange;
    const hitPos = new THREE.Vector3();

    for (const o of this.officers) {
      if (!o.active || o.isDown) continue;
      const cx = o.position.x;
      const cy = o.position.y + 1.05;
      const cz = o.position.z;
      const ox = cx - origin.x;
      const oy = cy - origin.y;
      const oz = cz - origin.z;
      const proj = ox * dir.x + oy * dir.y + oz * dir.z;
      if (proj < 0.4 || proj > bestT) continue;
      const px = origin.x + dir.x * proj - cx;
      const py = origin.y + dir.y * proj - cy;
      const pz = origin.z + dir.z * proj - cz;
      if (px * px + pz * pz <= 0.5 * 0.5 && Math.abs(py) <= 0.94) {
        bestT = proj;
        bestOff = o;
        hitPos.set(origin.x + dir.x * proj, origin.y + dir.y * proj, origin.z + dir.z * proj);
      }
    }

    if (!bestOff) return null;
    bestOff.hp = Math.max(0, bestOff.hp - damage);
    const killed = bestOff.hp <= 0;
    bestOff.knockVel.set(dir.x * (killed ? 8.2 : 3.0), killed ? 3.5 : 0.9, dir.z * (killed ? 8.2 : 3.0));
    if (killed) {
      bestOff.isDown = true;
      bestOff.downTimer = 42;
      bestOff.rig.setKnockedDown?.(true);
    }
    return { officer: bestOff, hitPos, killed };
  }

  public applyVehicleHit(
    carPos: THREE.Vector3,
    carFwdX: number,
    carFwdZ: number,
    carSpeed: number
  ): OfficerHitResult[] {
    const absSpeed = Math.abs(carSpeed);
    if (absSpeed < 3.2) return [];
    const hits: OfficerHitResult[] = [];
    const sign = Math.sign(carSpeed) || 1;
    for (const o of this.officers) {
      if (!o.active || o.isDown) continue;
      const dist = Math.hypot(o.position.x - carPos.x, o.position.z - carPos.z);
      if (dist < 2.35) {
        o.hp = 0;
        o.isDown = true;
        o.downTimer = 45;
        o.rig.setKnockedDown?.(true);
        const launch = Math.min(17, absSpeed * 1.2);
        o.knockVel.set(carFwdX * sign * launch + (Math.random() - 0.5) * 4, 5.2 + absSpeed * 0.2, carFwdZ * sign * launch + (Math.random() - 0.5) * 4);
        hits.push({
          officer: o,
          hitPos: o.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
          killed: true,
        });
      }
    }
    return hits;
  }

  public findAskableOfficer(x: number, z: number, maxDist: number, currentDay = 1): OfficerUnit | null {
    if (this.isWanted(currentDay)) return null;
    let best: OfficerUnit | null = null;
    let bestD = maxDist;
    for (const o of this.officers) {
      if (!o.active || o.isMascati || o.isDown) continue;
      const d = Math.hypot(o.position.x - x, o.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  public askOfficerForHelp(o: OfficerUnit, playerPos: THREE.Vector3): void {
    const key = o.voiceKey ?? 'gogoasa';
    const lines = [
      `${o.displayName}: "Suntem de partea ta! Daca apar monstrii sau Oliver Varga Leonard, suna imediat la 112 din Telefon [T / Tab] si venim direct la tine cu foc de acoperire!"`,
      ...RO.LAW.ASK_HELP_LINES[key],
    ];
    const line = lines[o.askHelpCount % lines.length];
    o.askHelpCount++;
    o.yaw = Math.atan2(playerPos.x - o.position.x, playerPos.z - o.position.z);
    o.rig.root.rotation.y = o.yaw;
    this.bus.emit('subtitle', { text: line, duration: 7.0 });
    this.bus.emit('sfxTrigger', { id: 'radio_click', volume: 0.7 });
  }

  public replenishMorningShift(): void {
    for (const o of this.officers) {
      o.retreatUntil = 0;
      o.hp = o.maxHp;
      o.isDown = false;
      o.downTimer = 0;
      o.knockVel.set(0, 0, 0);
      o.position.copy(o.homePos);
      o.target.copy(o.homePos);
      o.active = !o.isMascati;
      o.rig.root.position.copy(o.position);
      o.rig.root.rotation.set(0, o.yaw, 0);
      o.rig.setKnockedDown?.(false);
      o.rig.root.visible = o.active;
    }
    this.bus.emit('toast', { text: RO.LAW.MORNING_SHIFT, kind: 'info' });
  }

  public onCordonEscalated(cordonLevel: number): void {
    if (cordonLevel >= 3) {
      for (const o of this.officers) {
        if (o.isMascati && !o.active) {
          o.active = true;
          o.position.copy(o.homePos);
          o.target.copy(o.homePos);
          o.rig.root.position.copy(o.position);
          o.rig.root.visible = true;
        }
      }
    }
  }

  public notifySewerEntry(mhX: number, mhZ: number, currentDay: number): void {
    if (!this.isWanted(currentDay) && this.alert.tier < 2) return;
    // Direct nearest active officer to guard the manhole exit
    let best: OfficerUnit | null = null;
    let bestD = Infinity;
    for (const o of this.officers) {
      if (!o.active || o.isDown) continue;
      const d = Math.hypot(o.position.x - mhX, o.position.z - mhZ);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    if (best) {
      best.target.set(mhX, this.gis.elevation.getWalkableHeight(mhX, mhZ), mhZ);
      this.bus.emit('subtitle', {
        text: `Statie Politie: "${best.displayName}, suspectul a intrat in canalizare! Pazeste gura de iesire!"`,
        duration: 4.8,
      });
    }
  }

  public pushOfficersAway(x: number, z: number, radius = 14): void {
    const nowWall = performance.now() / 1000;
    for (const o of this.officers) {
      if (!o.active) continue;
      const dx = o.position.x - x;
      const dz = o.position.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        const len = Math.max(0.1, d);
        o.position.x += (dx / len) * 6.5;
        o.position.z += (dz / len) * 6.5;
        o.position.y = this.gis.elevation.getWalkableHeight(o.position.x, o.position.z);
        o.rig.root.position.copy(o.position);
        o.retreatUntil = Math.max(o.retreatUntil, nowWall + 5.5);
      }
    }
  }

  public collectCameraCandidates(out: SubjectRecognitionCandidate[]): void {
    for (const o of this.officers) {
      if (!o.active) continue;
      out.push({
        kind: 'police',
        id: o.id,
        labelRo: `${RO.CAMERA.SUBJECTS.POLICE} (${o.displayName})`,
        position: o.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        maxDist: 65,
      });
    }
  }

  public update(ctx: {
    dt: number;
    timeSec: number;
    currentDay?: number;
    isCurfew: boolean;
    isNight: boolean;
    isFoggy: boolean;
    navGrid?: NavGrid;
    playerPos: THREE.Vector3;
    playerLayer: 'exterior' | 'interior' | 'sewer';
    playerHiddenFromPolice: boolean;
    playerHasVipPass?: boolean;
    smokeBlindedPos?: { x: number; z: number; radius: number } | null;
    playerFlashlightOn: boolean;
    rangeScale: number;
    activeCreatures: { x: number; z: number; type: string }[];
    onCatchPlayer: (officerName?: string) => void;
    onDamageCreaturesNear?: (x: number, z: number, radius: number, dmg: number) => number;
    onBackupDeliverAid?: (officerName: string) => void;
    onShootPlayer?: (dmg: number, officerName: string) => void;
    cinematicFreeze?: boolean;
  }): void {
    this.anyOfficerSeesPlayer = false;
    if (!this.policeEnabled || ctx.cinematicFreeze) {
      for (const o of this.officers) o.rig.root.visible = false;
      return;
    }

    const day = ctx.currentDay ?? 1;
    const wanted = this.isWanted(day);
    const tier = wanted ? 3 : this.alert.tier;
    const nowWall = performance.now() / 1000;
    this.flareCooldown = Math.max(0, this.flareCooldown - ctx.dt);
    if (this.backupTimer > 0) {
      this.backupTimer = Math.max(0, this.backupTimer - ctx.dt);
      this.backupTarget.copy(ctx.playerPos);
      if (this.backupTimer <= 0) this.backupOfficerId = null;
    }
    this.backupShotTimer = Math.max(0, this.backupShotTimer - ctx.dt);

    for (let i = 0; i < this.officers.length; i++) {
      const o = this.officers[i];
      // Activate tactical squad tactical squads whenever Wanted (3-day armory heist) or Alert 3+
      if (o.isMascati) {
        if ((wanted || tier >= 3) && !o.active) {
          o.active = true;
          const spawnAng = i * 2.4;
          const sx = Math.max(-375, Math.min(375, ctx.playerPos.x + Math.cos(spawnAng) * 34));
          const sz = Math.max(-375, Math.min(375, ctx.playerPos.z + Math.sin(spawnAng) * 34));
          o.position.set(sx, this.gis.elevation.getWalkableHeight(sx, sz), sz);
        } else if (!wanted && tier < 2 && o.active) {
          o.active = false;
        }
      } else {
        o.active = true;
      }

      o.rig.root.visible = o.active;
      if (!o.active) continue;

      // Ragdoll tumble / knockback physics when shot or rammed by Dacia Logan
      if (o.knockVel.lengthSq() > 0.04) {
        o.position.x += o.knockVel.x * ctx.dt;
        o.position.z += o.knockVel.z * ctx.dt;
        o.position.y += o.knockVel.y * ctx.dt;
        const groundY = this.gis.elevation.getWalkableHeight(o.position.x, o.position.z);
        if (o.position.y <= groundY + (o.isDown ? 0.16 : 0)) {
          o.position.y = groundY + (o.isDown ? 0.16 : 0);
          o.knockVel.y = 0;
          o.knockVel.x *= Math.max(0, 1 - ctx.dt * 6.5);
          o.knockVel.z *= Math.max(0, 1 - ctx.dt * 6.5);
        } else {
          o.knockVel.y -= 14.5 * ctx.dt;
        }
        o.rig.root.position.copy(o.position);
        if (o.isDown) {
          o.rig.root.rotation.z += ctx.dt * 2.5 * Math.min(1, o.knockVel.length() * 0.25);
        }
      }

      if (o.isDown) {
        o.downTimer -= ctx.dt;
        if (o.downTimer <= 0) {
          o.isDown = false;
          o.hp = o.maxHp;
          o.position.copy(o.homePos);
          o.rig.root.position.copy(o.position);
          o.rig.root.rotation.set(0, o.yaw, 0);
          o.rig.setKnockedDown?.(false);
        }
        continue;
      }

      o.spottedCooldown = Math.max(0, o.spottedCooldown - ctx.dt);
      o.saluteCooldown = Math.max(0, o.saluteCooldown - ctx.dt);
      o.shootPlayerCooldown = Math.max(0, o.shootPlayerCooldown - ctx.dt);

      // 1. ALLIED PROTECTION: Officers engage & shoot nearby nocturnal creatures
      let creatureThreat: { x: number; z: number; type: string } | null = null;
      for (const cr of ctx.activeCreatures) {
        if (Math.hypot(cr.x - o.position.x, cr.z - o.position.z) < 28) {
          creatureThreat = cr;
          break;
        }
      }
      if (creatureThreat && this.backupShotTimer <= 0) {
        this.backupShotTimer = 1.65;
        ctx.onDamageCreaturesNear?.(o.position.x, o.position.z, 30, 52);
        this.bus.emit('sfxTrigger', { id: 'gun_pistol', x: o.position.x, y: o.position.y + 1.5, z: o.position.z, volume: 0.72 });
        if (this.flareCooldown <= 0) {
          this.flareCooldown = 14;
          this.bus.emit('policeEngagedCreature', {
            x: o.position.x,
            z: o.position.z,
            creatureType: creatureThreat.type,
          });
          this.bus.emit('subtitle', {
            text: `${o.displayName}: "Foc de acoperire asupra monstrului! Stai in spatele nostru!"`,
            duration: 4.5,
          });
        }
      }

      let speed = o.isMascati ? 5.1 : 2.7;
      const distHome = Math.hypot(o.position.x - o.homePos.x, o.position.z - o.homePos.z);
      const isActiveBackup = !wanted && this.backupTimer > 0 && this.backupOfficerId === o.id;

      if (isActiveBackup && ctx.playerLayer === 'exterior') {
        const distPlayer = Math.hypot(o.position.x - ctx.playerPos.x, o.position.z - ctx.playerPos.z);
        o.target.copy(this.backupTarget);
        speed = distPlayer > 5.0 ? 5.8 : 0;
        if (distPlayer <= 6.5 && !this.backupAidDelivered) {
          this.backupAidDelivered = true;
          ctx.onBackupDeliverAid?.(o.displayName);
        }
      } else if (!wanted) {
        // FRIENDLY POLICE MODE: Officers are your allies They patrol calmly, greet you & protect you from monsters
        const distPlayer = Math.hypot(o.position.x - ctx.playerPos.x, o.position.z - ctx.playerPos.z);
        if (ctx.playerLayer === 'exterior' && distPlayer < 10 && o.saluteCooldown <= 0) {
          o.saluteCooldown = 36;
          this.bus.emit('subtitle', {
            text: `${o.displayName}: "Salut! Esti in siguranta langa patrula noastra. Daca ai probleme pe strazi, suna 112 [T]!"`,
            duration: 4.2,
          });
        }
        if (distHome > 20 || Math.hypot(o.target.x - o.position.x, o.target.z - o.position.z) < 2.5) {
          const beatAng = ctx.timeSec * 0.14 + i * 2.1;
          o.target.set(o.homePos.x + Math.cos(beatAng) * 10, o.homePos.y, o.homePos.z + Math.sin(beatAng) * 6);
        }
      } else if (ctx.playerLayer === 'exterior') {
        // 3-DAY WANTED MANHUNT MODE (Player stole weapons from Police Station Armory):
        // Persistent, tough pursuit by all officers & tactical squad - NOT easy to shake
        const distPlayer = Math.hypot(o.position.x - ctx.playerPos.x, o.position.z - ctx.playerPos.z);
        const blindedBySmoke =
          ctx.smokeBlindedPos != null &&
          Math.hypot(o.position.x - ctx.smokeBlindedPos.x, o.position.z - ctx.smokeBlindedPos.z) < ctx.smokeBlindedPos.radius;

        const seesPlayer =
          !blindedBySmoke &&
          (distPlayer < 48 ||
            this.perception.canSeeTarget(
              o.position.x,
              o.position.z,
              o.yaw,
              ctx.playerPos.x,
              ctx.playerPos.z,
              {
                isNight: ctx.isNight,
                isFoggy: ctx.isFoggy,
                targetFlashlightOn: ctx.playerFlashlightOn,
                targetHidden: ctx.playerHiddenFromPolice,
                rangeScale: ctx.rangeScale * 1.45,
              }
            ));

        if (seesPlayer) {
          this.anyOfficerSeesPlayer = true;
          this.alert.reportPoliceSight();
          this.alert.setAlert(Math.max(this.alert.value, 85));
          if (o.spottedCooldown <= 0) {
            o.spottedCooldown = 9.0;
            this.bus.emit('subtitle', {
              text: `${o.displayName}: "E HOTUL DE ARME! CAUTAT 3 ZILE — STAI PE LOC, NU SCAPI!"`,
              duration: 4.0,
            });
          }
          o.target.copy(ctx.playerPos);
          speed = o.isMascati ? 5.65 : 4.85;
          // Hostile police fire warning/combat shots when Wanted & within shooting distance
          if (distPlayer > 5.5 && distPlayer < 26 && o.shootPlayerCooldown <= 0 && !ctx.playerHiddenFromPolice) {
            o.shootPlayerCooldown = o.isMascati ? 1.6 : 2.3;
            this.bus.emit('sfxTrigger', { id: 'gun_pistol', x: o.position.x, y: o.position.y + 1.5, z: o.position.z, volume: 0.75 });
            if (Math.random() < (o.isMascati ? 0.58 : 0.42)) {
              ctx.onShootPlayer?.(o.isMascati ? 11 : 7, o.displayName);
            }
          }
        } else {
          // Even when out of sight, Wanted patrols actively converge toward the player's district
          if (Math.hypot(o.target.x - o.position.x, o.target.z - o.position.z) < 4.5 || distPlayer > 68) {
            const offsetAng = ctx.timeSec * 0.35 + i * 1.8;
            o.target.set(
              ctx.playerPos.x + Math.cos(offsetAng) * 26,
              ctx.playerPos.y,
              ctx.playerPos.z + Math.sin(offsetAng) * 26
            );
          }
          speed = o.isMascati ? 4.6 : 3.9;
        }

        if (!blindedBySmoke && distPlayer < 2.35 && !ctx.playerHiddenFromPolice) {
          ctx.onCatchPlayer(o.displayName);
          return;
        }
      }

      const [steerX, steerZ] = o.pathFollower.getSteeringTarget(
        ctx.dt,
        o.position.x,
        o.position.z,
        o.target.x,
        o.target.z,
        ctx.navGrid,
        1.15
      );
      const dx = steerX - o.position.x;
      const dz = steerZ - o.position.z;
      const d = Math.hypot(dx, dz);
      let moved = 0;
      if (d > 0.6) {
        o.yaw = Math.atan2(dx, dz);
        const step = Math.min(d, speed * ctx.dt);
        const nx = o.position.x + (dx / d) * step;
        const nz = o.position.z + (dz / d) * step;
        const ny = this.gis.elevation.getWalkableHeight(nx, nz);
        if (ny >= CONSTANTS.WORLD.DEEP_WATER_BLOCK_Y) {
          o.position.set(nx, ny, nz);
          moved = speed;
        }
      }

      const pDistSq =
        (o.position.x - ctx.playerPos.x) * (o.position.x - ctx.playerPos.x) +
        (o.position.z - ctx.playerPos.z) * (o.position.z - ctx.playerPos.z);
      o.rig.setLodDistance?.(pDistSq);
      o.rig.setAnimState?.(
        wanted && pDistSq < 26 * 26
          ? 'police_aim'
          : o.isMascati
          ? 'gendarme_shield'
          : 'police_patrol'
      );
      o.rig.root.position.copy(o.position);
      o.rig.root.rotation.y = o.yaw;
      if (o.rig.flashlightBeam) {
        o.rig.flashlightBeam.visible = ctx.isNight || ctx.isFoggy;
      }
      o.rig.animate(ctx.timeSec + i, moved, false);
    }
  }

  public dispose(): void {
    for (const o of this.officers) o.rig.dispose();
  }
}
