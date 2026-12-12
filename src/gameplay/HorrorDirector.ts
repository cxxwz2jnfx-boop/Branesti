import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { WardSystem } from '../items/WardSystem';
import type { SubjectRecognitionCandidate } from '../player/HandheldCameraSystem';
import type { IeleSystem } from './creatures/IeleSystem';
import { FolkloreEntitySuite, type FolkloreEntityId } from './creatures/FolkloreEntities';
import type { CreatureContext, PandarAI } from './creatures/PandarAI';
import type { PricoliciAI } from './creatures/PricoliciAI';
import type { RevenantAI } from './creatures/RevenantAI';
import type { SmilerAI } from './creatures/SmilerAI';
import type { Perception } from './Perception';
import { ScareBudget } from './ScareBudget';
import type { AiDebugRow } from '../ui/AiDebugOverlay';

export type PacingPhase = 'CALM' | 'BUILD' | 'PEAK' | 'RELIEF';

/**
 * Horror Director managing pacing waves (CALM -> BUILD -> PEAK -> RELIEF),
 * cordon level entity caps, safe frustum-behind spawning (>= 45 m),
 * and Safe House window siege orchestration
 */
export interface CreatureHitResult {
  hit: boolean;
  killed: boolean;
  targetName: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  position: THREE.Vector3;
}

export class HorrorDirector {
  public pacingPhase: PacingPhase = 'CALM';
  public siegeActive = false;
  public siegeInteriorId: string | null = null;
  public creaturesEnabled = true;
  public spawnCountScale = 1.0;
  public currentDay = 1;

  private phaseTimer = 52;
  private spawnTimer = 18;
  private introGraceSec = 150; // 2.5 real minutes of pure atmospheric dread before physical creature spawns
  private siegeSoundTimer = 0;
  private rng = new SeededRandom(99417);

  public readonly pandar: PandarAI;
  public readonly smilers: SmilerAI;
  public readonly revenants: RevenantAI;
  public readonly iele: IeleSystem;
  public readonly pricolici: PricoliciAI;
  public readonly folklore: FolkloreEntitySuite;
  public readonly scareBudget = new ScareBudget();
  public readonly maxActiveEntities = 12;
  private wasInChase = false;
  private gis: BranestiGIS;
  private wards: WardSystem;
  private bus: EventBus;

  constructor(
    pandar: PandarAI,
    smilers: SmilerAI,
    revenants: RevenantAI,
    iele: IeleSystem,
    pricolici: PricoliciAI,
    gis: BranestiGIS,
    wards: WardSystem,
    bus: EventBus,
    perception?: Perception
  ) {
    this.pandar = pandar;
    this.smilers = smilers;
    this.revenants = revenants;
    this.iele = iele;
    this.pricolici = pricolici;
    this.gis = gis;
    this.wards = wards;
    this.bus = bus;
    this.folklore = new FolkloreEntitySuite(
      gis.elevation,
      perception ?? ({ canSeeTarget: () => false, getLoudestHeardNoise: () => null } as unknown as Perception),
      bus
    );
  }

  public getNearestCreatureDistance(x: number, z: number): number {
    let best = Infinity;
    if (this.pandar.active) {
      best = Math.min(best, Math.hypot(this.pandar.position.x - x, this.pandar.position.z - z));
    }
    for (const u of this.smilers.units) {
      if (u.active) best = Math.min(best, Math.hypot(u.position.x - x, u.position.z - z));
    }
    for (const u of this.revenants.units) {
      if (u.active) best = Math.min(best, Math.hypot(u.position.x - x, u.position.z - z));
    }
    for (const u of this.pricolici.units) {
      if (u.active) best = Math.min(best, Math.hypot(u.position.x - x, u.position.z - z));
    }
    for (const f of this.folklore.getAllPositions()) {
      best = Math.min(best, Math.hypot(f.x - x, f.z - z));
    }
    return best;
  }

  public getAllActiveCreaturePositions(): { x: number; z: number; type: string }[] {
    const out: { x: number; z: number; type: string }[] = [];
    if (this.pandar.active) out.push({ x: this.pandar.position.x, z: this.pandar.position.z, type: 'Oliver Varga Leonard' });
    for (const u of this.smilers.units) if (u.active) out.push({ x: u.position.x, z: u.position.z, type: 'Cei de Afara' });
    for (const u of this.revenants.units) if (u.active) out.push({ x: u.position.x, z: u.position.z, type: 'Strigoii' });
    for (const u of this.pricolici.units) if (u.active) out.push({ x: u.position.x, z: u.position.z, type: 'Pricolicii' });
    out.push(...this.folklore.getAllPositions());
    return out;
  }

  public getTotalActiveEntityCount(): number {
    const counts = this.getEntityCounts();
    return Object.values(counts).reduce((a, b) => a + b, 0);
  }

  public getDebugRows(playerPos: THREE.Vector3): AiDebugRow[] {
    const rows: AiDebugRow[] = [];
    if (this.pandar.active) {
      rows.push({
        label: 'Oliver Varga Leonard',
        state: performance.now() / 1000 < this.pandar.stunnedUntil ? 'STUNNED' : 'STALK',
        hp: this.pandar.hp,
        maxHp: this.pandar.maxHp,
        dist: Math.hypot(this.pandar.position.x - playerPos.x, this.pandar.position.z - playerPos.z),
        waypoints: this.pandar.pathFollower.waypoints,
        x: this.pandar.position.x,
        y: this.pandar.position.y,
        z: this.pandar.position.z,
      });
    }
    for (const u of this.smilers.units) {
      if (!u.active) continue;
      rows.push({
        label: u.id,
        state: performance.now() / 1000 < u.stunnedUntil ? 'STUNNED' : 'ROAM/CHASE',
        hp: u.hp,
        maxHp: u.maxHp,
        dist: Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z),
        waypoints: u.pathFollower.waypoints,
        x: u.position.x,
        y: u.position.y,
        z: u.position.z,
      });
    }
    for (const u of this.revenants.units) {
      if (!u.active) continue;
      rows.push({
        label: u.id,
        state: performance.now() / 1000 < u.staggeredUntil ? 'STAGGERED' : 'LISTEN',
        hp: u.hp,
        maxHp: u.maxHp,
        dist: Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z),
        waypoints: u.pathFollower.waypoints,
        x: u.position.x,
        y: u.position.y,
        z: u.position.z,
      });
    }
    for (const u of this.pricolici.units) {
      if (!u.active) continue;
      rows.push({
        label: u.id,
        state: performance.now() / 1000 < u.scaredUntil ? 'FLEE_FLARE' : 'PACK_HUNT',
        hp: u.hp,
        maxHp: u.maxHp,
        dist: Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z),
        waypoints: u.pathFollower.waypoints,
        x: u.position.x,
        y: u.position.y,
        z: u.position.z,
      });
    }
    for (const f of this.folklore.getDebugEntries()) {
      rows.push({
        label: f.label,
        state: f.state,
        hp: f.hp,
        maxHp: f.maxHp,
        dist: Math.hypot(f.x - playerPos.x, f.z - playerPos.z),
        waypoints: f.waypoints,
        x: f.x,
        y: f.y,
        z: f.z,
      });
    }
    return rows;
  }

  public getEntityCounts(): Record<string, number> {
    return {
      pandar: this.pandar.active ? 1 : 0,
      smiler: this.smilers.activeCount(),
      revenant: this.revenants.activeCount(),
      iele: this.iele.active ? this.iele.positions.length : 0,
      pricolici: this.pricolici.activeCount(),
      ...this.folklore.getEntityCounts(),
    };
  }

  public spawnEntityById(entityId: string, x: number, z: number): boolean {
    const key = entityId.toLowerCase().trim();
    const hpScale = this.getDayDifficultyScale();
    if (key === 'pandar' || key === 'oliver' || key === 'oliver_varga_leonard') {
      this.pandar.spawnAt(x, z, hpScale);
      return true;
    }
    if (key === 'smiler' || key === 'cei_de_afara') {
      return this.smilers.spawnUnit(x, z, hpScale) !== null;
    }
    if (key === 'revenant' || key === 'strigoi') {
      return this.revenants.spawnUnit(x, z, hpScale) !== null;
    }
    if (key === 'pricolici') {
      this.pricolici.spawnPack(x, z, 2, hpScale);
      return this.pricolici.activeCount() > 0;
    }
    if (key === 'iele') {
      this.iele.active = true;
      this.iele.group.visible = true;
      return true;
    }
    const folkloreIds: FolkloreEntityId[] = [
      'muma_padurii',
      'corbii',
      'dublura',
      'doamna_alba',
      'sobolanii',
      'capcaunul',
    ];
    if ((folkloreIds as string[]).includes(key)) {
      return this.folklore.spawnById(key as FolkloreEntityId, x, z, hpScale);
    }
    return false;
  }

  public collectCameraCandidates(out: SubjectRecognitionCandidate[]): void {
    if (this.pandar.active) {
      out.push({
        kind: 'pandar',
        id: 'pandar',
        labelRo: RO.CAMERA.SUBJECTS.PANDAR,
        position: this.pandar.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        maxDist: 70,
      });
    }
    for (const u of this.smilers.units) {
      if (u.active) {
        out.push({
          kind: 'smiler',
          id: u.id,
          labelRo: RO.CAMERA.SUBJECTS.SMILER,
          position: u.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        });
      }
    }
    for (const u of this.revenants.units) {
      if (u.active) {
        out.push({
          kind: 'revenant',
          id: u.id,
          labelRo: RO.CAMERA.SUBJECTS.REVENANT,
          position: u.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        });
      }
    }
    if (this.iele.active) {
      for (let i = 0; i < this.iele.positions.length; i++) {
        out.push({
          kind: 'iele',
          id: `iele_${i}`,
          labelRo: RO.CAMERA.SUBJECTS.IELE,
          position: this.iele.positions[i],
          requiresIR: false,
        });
      }
    }
    for (const u of this.pricolici.units) {
      if (u.active) {
        out.push({
          kind: 'pricolici',
          id: u.id,
          labelRo: RO.CAMERA.SUBJECTS.PRICOLICI,
          position: u.position.clone().add(new THREE.Vector3(0, 0.7, 0)),
        });
      }
    }
    this.folklore.collectCameraCandidates(out);
  }

  /**
   * Smooth logarithmic 100-day scaling curve: Day 1 = 1.0x, Day 10 = 1.38x, Day 50 = 1.68x, Day 100 = 1.80x
   * Intense and exciting without unfair spikes so surviving to Day 100+ is genuinely rewarding and winnable
   */
  public getDayDifficultyScale(): number {
    return 1 + Math.min(0.85, Math.log2(Math.max(1, this.currentDay)) * 0.125);
  }

  public shootRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    maxRange: number
  ): CreatureHitResult | null {
    const normDir = dir.clone().normalize();
    let bestDist = maxRange;
    let bestHit: {
      kind: 'pandar' | 'smiler' | 'revenant' | 'pricolici';
      idx: number;
      pos: THREE.Vector3;
    } | null = null;

    const testCandidate = (
      kind: 'pandar' | 'smiler' | 'revenant' | 'pricolici',
      idx: number,
      pos: THREE.Vector3,
      centerY: number,
      radius: number
    ) => {
      const cx = pos.x - origin.x;
      const cy = pos.y + centerY - origin.y;
      const cz = pos.z - origin.z;
      const proj = cx * normDir.x + cy * normDir.y + cz * normDir.z;
      if (proj < 0.4 || proj > bestDist) return;
      const perpSq = cx * cx + cy * cy + cz * cz - proj * proj;
      if (perpSq <= radius * radius) {
        bestDist = proj;
        bestHit = { kind, idx, pos: pos.clone() };
      }
    };

    if (this.pandar.active) {
      testCandidate('pandar', 0, this.pandar.position, 1.35, 0.92);
    }
    this.smilers.units.forEach((u, i) => {
      if (u.active) testCandidate('smiler', i, u.position, 1.15, 0.72);
    });
    this.revenants.units.forEach((u, i) => {
      if (u.active) testCandidate('revenant', i, u.position, 1.12, 0.76);
    });
    this.pricolici.units.forEach((u, i) => {
      if (u.active) testCandidate('pricolici', i, u.position, 0.65, 0.78);
    });

    if (!bestHit) return this.folklore.shootRay(origin, dir, damage, maxRange);
    const hitInfo = bestHit as {
      kind: 'pandar' | 'smiler' | 'revenant' | 'pricolici';
      idx: number;
      pos: THREE.Vector3;
    };

    if (hitInfo.kind === 'pandar') {
      const killed = this.pandar.takeDamage(damage);
      return {
        hit: true,
        killed,
        targetName: 'Oliver Varga Leonard',
        isBoss: true,
        hp: this.pandar.hp,
        maxHp: this.pandar.maxHp,
        position: hitInfo.pos,
      };
    }
    if (hitInfo.kind === 'smiler') {
      const u = this.smilers.units[hitInfo.idx];
      const killed = this.smilers.damageUnit(u, damage);
      return {
        hit: true,
        killed,
        targetName: 'Cei de Afara',
        isBoss: false,
        hp: u.hp,
        maxHp: u.maxHp,
        position: hitInfo.pos,
      };
    }
    if (hitInfo.kind === 'revenant') {
      const u = this.revenants.units[hitInfo.idx];
      const killed = this.revenants.damageUnit(u, damage);
      return {
        hit: true,
        killed,
        targetName: 'Strigoi',
        isBoss: false,
        hp: u.hp,
        maxHp: u.maxHp,
        position: hitInfo.pos,
      };
    }
    const u = this.pricolici.units[hitInfo.idx];
    const killed = this.pricolici.damageUnit(u, damage);
    return {
      hit: true,
      killed,
      targetName: 'Pricolici',
      isBoss: false,
      hp: u.hp,
      maxHp: u.maxHp,
      position: hitInfo.pos,
    };
  }

  /** Ramming ghosts & creatures at driving speed with Dacia Logan IF 07 BRN */
  public applyVehicleRamming(carPos: THREE.Vector3, carSpeed: number): CreatureHitResult[] {
    const absSpeed = Math.abs(carSpeed);
    if (absSpeed < 3.6) return [];
    const dmg = Math.round(75 + absSpeed * 7.5);
    const hits: CreatureHitResult[] = [];
    const hitRadius = 2.45;

    if (this.pandar.active && Math.hypot(this.pandar.position.x - carPos.x, this.pandar.position.z - carPos.z) < hitRadius) {
      const pos = this.pandar.position.clone();
      const killed = this.pandar.takeDamage(dmg);
      this.pandar.stun(2.5);
      // Push Oliver aside so he doesn't re-hit every single frame
      const awayX = (this.pandar.position.x - carPos.x) || 1;
      const awayZ = (this.pandar.position.z - carPos.z) || 1;
      const len = Math.hypot(awayX, awayZ) || 1;
      this.pandar.position.x += (awayX / len) * 3.8;
      this.pandar.position.z += (awayZ / len) * 3.8;
      hits.push({
        hit: true,
        killed,
        targetName: 'Oliver Varga Leonard',
        isBoss: true,
        hp: this.pandar.hp,
        maxHp: this.pandar.maxHp,
        position: pos,
      });
    }
    for (const u of this.smilers.units) {
      if (u.active && Math.hypot(u.position.x - carPos.x, u.position.z - carPos.z) < hitRadius) {
        const pos = u.position.clone();
        const killed = this.smilers.damageUnit(u, dmg);
        hits.push({ hit: true, killed, targetName: 'Cei de Afara', isBoss: false, hp: u.hp, maxHp: u.maxHp, position: pos });
      }
    }
    for (const u of this.revenants.units) {
      if (u.active && Math.hypot(u.position.x - carPos.x, u.position.z - carPos.z) < hitRadius) {
        const pos = u.position.clone();
        const killed = this.revenants.damageUnit(u, dmg);
        hits.push({ hit: true, killed, targetName: 'Strigoi', isBoss: false, hp: u.hp, maxHp: u.maxHp, position: pos });
      }
    }
    for (const u of this.pricolici.units) {
      if (u.active && Math.hypot(u.position.x - carPos.x, u.position.z - carPos.z) < hitRadius) {
        const pos = u.position.clone();
        const killed = this.pricolici.damageUnit(u, dmg);
        hits.push({ hit: true, killed, targetName: 'Pricolici', isBoss: false, hp: u.hp, maxHp: u.maxHp, position: pos });
      }
    }
    hits.push(...this.folklore.applyVehicleRamming(carPos, carSpeed));
    return hits;
  }

  /** Used by friendly Police backup squads to shoot & repel nearby monsters */
  public damageCreaturesNear(x: number, z: number, radius: number, damage: number): number {
    let hits = 0;
    if (this.pandar.active && Math.hypot(this.pandar.position.x - x, this.pandar.position.z - z) <= radius) {
      this.pandar.takeDamage(damage);
      hits++;
    }
    for (const u of this.smilers.units) {
      if (u.active && Math.hypot(u.position.x - x, u.position.z - z) <= radius) {
        this.smilers.damageUnit(u, damage);
        hits++;
      }
    }
    for (const u of this.revenants.units) {
      if (u.active && Math.hypot(u.position.x - x, u.position.z - z) <= radius) {
        this.revenants.damageUnit(u, damage);
        hits++;
      }
    }
    for (const u of this.pricolici.units) {
      if (u.active && Math.hypot(u.position.x - x, u.position.z - z) <= radius) {
        this.pricolici.damageUnit(u, damage);
        hits++;
      }
    }
    hits += this.folklore.damageNear(x, z, radius, damage);
    return hits;
  }

  public resetIntroGrace(seconds = 150): void {
    this.introGraceSec = seconds;
    this.pacingPhase = 'CALM';
    this.phaseTimer = 52;
    this.spawnTimer = 18;
    this.scareBudget.reset();
    this.wasInChase = false;
  }

  public despawnAll(): void {
    this.pandar.despawn();
    this.smilers.despawnAll();
    this.revenants.despawnAll();
    this.pricolici.despawnAll();
    this.folklore.despawnAll();
    this.siegeActive = false;
    this.siegeInteriorId = null;
  }

  public update(
    ctx: CreatureContext,
    cameraDir: THREE.Vector3,
    currentInteriorId: string | null,
    isSafeHouse: boolean,
    irOrViewfinder: boolean,
    adjustSanity: (d: number) => void
  ): number {
    if (!this.creaturesEnabled) {
      this.despawnAll();
      return 1.0;
    }

    // Advance slow-burn horror pacing wave (generous CALM & RELIEF breathing room)
    this.phaseTimer -= ctx.dt;
    if (this.phaseTimer <= 0) {
      const order: PacingPhase[] = ['CALM', 'BUILD', 'PEAK', 'RELIEF'];
      this.pacingPhase = order[(order.indexOf(this.pacingPhase) + 1) % order.length];
      this.phaseTimer =
        this.pacingPhase === 'CALM'
          ? 64
          : this.pacingPhase === 'BUILD'
          ? 32
          : this.pacingPhase === 'PEAK'
          ? 22
          : 54;
    }

    // Intro slow-burn horror grace period: zero surprise attacks right when entering the game
    if (this.introGraceSec > 0) {
      this.introGraceSec -= ctx.dt;
      return 1.0;
    }

    // Safe sanctuary around central park and Connect-R platform at the train halt
    const parc = this.gis.getLandmark('parc');
    const haltaSafe = this.gis.getLandmark('halta');
    const distFromParc = Math.hypot(ctx.playerPos.x - parc.x, ctx.playerPos.z - parc.z);
    const distFromHalta = Math.hypot(ctx.playerPos.x - haltaSafe.x, ctx.playerPos.z - haltaSafe.z);
    const inSafeSanctuary = distFromParc < 74 || distFromHalta < 34;

    // CL5 creatures emerge 30 min earlier (19:00 instead of 19:30)
    const startSmiler = ctx.cordonLevel >= 5 ? 19.0 : 19.5;
    const startPandar = ctx.cordonLevel >= 5 ? 20.0 : 20.5;
    const isWindowActive = (start: number, end: number) => ctx.hour >= start || ctx.hour < end;

    // Retreating at dawn (05:30+)
    if (!isWindowActive(startSmiler, 5.5)) {
      if (this.pandar.active || this.smilers.activeCount() > 0 || this.revenants.activeCount() > 0) {
        this.despawnAll();
      }
      return 1.0;
    }

    // Territorial, measured spawning respecting <= 12 full-rate AI cap & Post-Chase 90s Calm Budget
    const nearestDist = this.getNearestCreatureDistance(ctx.playerPos.x, ctx.playerPos.z);
    const inChaseNow = nearestDist < 16 && ctx.playerLayer === 'exterior' && !ctx.playerHidden;
    if (this.wasInChase && !inChaseNow && nearestDist > 26) {
      this.scareBudget.notifyChaseEnded(ctx.timeSec);
    }
    this.wasInChase = inChaseNow;

    const scaledCtx: CreatureContext = {
      ...ctx,
      rangeScale: ctx.rangeScale * (0.68 + 0.52 * (ctx.eclipseFactor ?? 1.0)),
    };

    this.spawnTimer -= ctx.dt;
    if (
      this.spawnTimer <= 0 &&
      ctx.playerLayer === 'exterior' &&
      !inSafeSanctuary &&
      !this.scareBudget.isInPostChaseCalm(ctx.timeSec) &&
      this.getTotalActiveEntityCount() < this.maxActiveEntities
    ) {
      this.spawnTimer = 26.0;

      // 1. Pandar (Oliver Varga Leonard) respects banishment cooldown after defeat
      const hpScale = this.getDayDifficultyScale();
      const nowWall = performance.now() / 1000;
      if (
        isWindowActive(startPandar, 5.5) &&
        !this.pandar.active &&
        nowWall >= this.pandar.banishedUntil &&
        this.pacingPhase === 'PEAK' &&
        distFromParc > 92
      ) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 68, 90);
        this.pandar.spawnAt(pt.x, pt.z, hpScale);
      }

      // 2. Smilers: sparse and tense (1 early, max 3 late game)
      const baseSmilers = this.currentDay < 5 ? 1 : this.currentDay < 15 ? 2 : 3;
      const smilerCap = Math.min(3, Math.max(1, Math.round(baseSmilers * this.spawnCountScale)));
      if (
        this.smilers.activeCount() < smilerCap &&
        (this.pacingPhase === 'BUILD' || this.pacingPhase === 'PEAK') &&
        distFromParc > 84
      ) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 60, 82);
        this.smilers.spawnUnit(pt.x, pt.z, hpScale);
      }

      // 3. Revenants: territorial near the church and cemetery (max 2 late game)
      const biserica = this.gis.getLandmark('biserica');
      const nearChurch = Math.hypot(ctx.playerPos.x - biserica.x, ctx.playerPos.z - biserica.z) < 135;
      if (nearChurch && isWindowActive(21.0, 5.0)) {
        const revCap = Math.min(2, Math.max(1, Math.round((this.currentDay >= 18 ? 2 : 1) * this.spawnCountScale)));
        if (this.revenants.activeCount() < revCap) {
          this.revenants.spawnUnit(biserica.x + this.rng.range(-26, 26), biserica.z + this.rng.range(-26, 26), hpScale);
        }
      }

      // 4. Pricolici pack: territorial inside Padurea Pustnicu (2-3 hounds)
      const inForestZone = ctx.playerPos.x < -215 && ctx.playerPos.z > 90;
      if (inForestZone && isWindowActive(21.0, 5.0) && this.pricolici.activeCount() === 0) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 58, 80);
        this.pricolici.spawnPack(pt.x, pt.z, Math.min(3, Math.max(2, Math.round((this.currentDay >= 20 ? 3 : 2) * this.spawnCountScale))), hpScale);
      }

      // 5. Six Territorial Folklore Entities (never spawned inside player camera LOS)
      const canton = this.gis.getLandmark('canton');
      const pod = this.gis.getLandmark('pod');
      const halta = this.gis.getLandmark('halta');
      if (inForestZone && !this.folklore.mumaActive && Math.hypot(ctx.playerPos.x - canton.x, ctx.playerPos.z - canton.z) < 145) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 50, 72);
        this.folklore.spawnById('muma_padurii', pt.x, pt.z, hpScale);
      }
      if (!this.folklore.corbiiActive && this.pacingPhase !== 'CALM' && distFromParc > 78) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 46, 65);
        this.folklore.spawnById('corbii', pt.x, pt.z, hpScale);
      }
      if (ctx.cordonLevel >= 2 && !this.folklore.dubluraActive && distFromParc > 82 && isWindowActive(20.0, 5.0)) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 52, 74);
        this.folklore.spawnById('dublura', pt.x, pt.z, hpScale);
      }
      if (!this.folklore.doamnaActive && Math.hypot(ctx.playerPos.x - pod.x, ctx.playerPos.z - pod.z) < 115 && isWindowActive(21.0, 5.0)) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 44, 62);
        this.folklore.spawnById('doamna_alba', pt.x, pt.z, hpScale);
      }
      if (!this.folklore.sobolaniiActive && distFromParc > 85 && this.pacingPhase === 'BUILD') {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 42, 58);
        this.folklore.spawnById('sobolanii', pt.x, pt.z, hpScale);
      }
      if (ctx.cordonLevel >= 3 && !this.folklore.capcaunActive && Math.hypot(ctx.playerPos.x - halta.x, ctx.playerPos.z - halta.z) < 120 && isWindowActive(22.0, 5.0)) {
        const pt = this.pickBehindFrustumPoint(ctx.playerPos, cameraDir, 55, 76);
        this.folklore.spawnById('capcaunul', pt.x, pt.z, hpScale);
      }
    }

    // Update all creature AIs (including 6 folklore entities) with eclipse-scaled perception
    this.pandar.update(scaledCtx);
    this.smilers.update(scaledCtx);
    this.revenants.update(scaledCtx);
    this.pricolici.update(scaledCtx);
    this.folklore.update(scaledCtx, cameraDir, irOrViewfinder, adjustSanity);
    const ieleSpeedMult = this.iele.update(
      ctx.dt,
      ctx.timeSec,
      ctx.hour,
      ctx.playerPos,
      cameraDir,
      irOrViewfinder,
      this.creaturesEnabled,
      adjustSanity
    );

    // Safe House Window Siege check
    if (ctx.playerLayer === 'interior' && currentInteriorId && isSafeHouse && currentInteriorId !== 'canton_silvic') {
      const nearNight = this.pacingPhase === 'PEAK' && isWindowActive(20.5, 5.0);
      if (nearNight && !this.siegeActive && this.smilers.activeCount() > 0 && this.wards.getIntegrity(currentInteriorId) > 0) {
        this.siegeActive = true;
        this.siegeInteriorId = currentInteriorId;
        this.bus.emit('siegeStarted', { interiorId: currentInteriorId, entityType: 'Cei de Afara' });
        this.bus.emit('subtitle', { text: RO.HORROR_BEATS.SIEGE_START, duration: 5.0 });
      }
      if (this.siegeActive && this.siegeInteriorId === currentInteriorId) {
        const remaining = this.wards.drainDuringSiege(currentInteriorId, ctx.dt);
        this.siegeSoundTimer -= ctx.dt;
        if (this.siegeSoundTimer <= 0) {
          this.siegeSoundTimer = 2.6;
          this.bus.emit('sfxTrigger', { id: 'glass_knock' });
        }
        if (remaining <= 0) {
          this.siegeActive = false;
          this.bus.emit('subtitle', { text: RO.HORROR_BEATS.SIEGE_BREACH, duration: 5.0 });
          ctx.damagePlayer(25, 'Asediu Casa Sigura');
        }
      }
    } else {
      this.siegeActive = false;
      this.siegeInteriorId = null;
    }

    return ieleSpeedMult;
  }

  private pickBehindFrustumPoint(
    playerPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    minDist: number,
    maxDist: number
  ): { x: number; z: number } {
    const backAngle = Math.atan2(-cameraDir.z, -cameraDir.x);
    for (let attempt = 0; attempt < 8; attempt++) {
      const spread = this.rng.range(-1.1, 1.1);
      const dist = this.rng.range(Math.max(CONSTANTS.PERCEPTION.SPAWN_MIN_DIST, minDist), maxDist);
      const x = Math.max(-390, Math.min(390, playerPos.x + Math.cos(backAngle + spread) * dist));
      const z = Math.max(-390, Math.min(390, playerPos.z + Math.sin(backAngle + spread) * dist));
      if (ScareBudget.isOutsideCameraLOS(playerPos, cameraDir, x, z, Math.min(36, minDist))) {
        return { x, z };
      }
    }
    const dist = Math.max(CONSTANTS.PERCEPTION.SPAWN_MIN_DIST, minDist);
    return {
      x: Math.max(-390, Math.min(390, playerPos.x + Math.cos(backAngle) * dist)),
      z: Math.max(-390, Math.min(390, playerPos.z + Math.sin(backAngle) * dist)),
    };
  }
}
