import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { StylizedPalette } from '../materials/StylizedPalette';
import type { CollisionSystem } from './CollisionSystem';

export interface ManholeNode {
  id: string;
  x: number;
  surfaceY: number;
  z: number;
  unlockedFromStart: boolean;
  revealedOnMap: boolean;
  labelRo: string;
}

export interface SewerSegment {
  a: ManholeNode;
  b: ManholeNode;
  flooded: boolean;
  hasRats: boolean;
  ratClearedUntil: number;
}

/**
 * Underground Sewer Network at y = -300 sharing exact (x, z) with the Branesti street grid.
 * 28 manholes (12 open from start, all 28 revealed on GPS after Clue 7), brick/concrete 2.2 m tunnels,
 * central running water channel (blocks Cei de Afara & Strigoii), flooded wading segments, rat swarms,
 * Cantonul cellar hatch, Primaria basement link, and sewer outfall outfall (Escape Route B)
 */
export class SewerNetwork {
  public readonly sewerRoot = new THREE.Group();
  public readonly exteriorCovers = new THREE.Group();
  public readonly manholes: ManholeNode[] = [];
  public readonly segments: SewerSegment[] = [];
  public readonly lootSpots: THREE.Vector3[] = [];
  public readonly outfallExitPos: THREE.Vector3;

  private active = false;
  private exteriorWorldGroup: THREE.Group;
  private bus: EventBus;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private ratSwarms: { mesh: THREE.Object3D; seg: SewerSegment; cx: number; cz: number }[] = [];

  constructor(
    gis: BranestiGIS,
    exteriorWorldGroup: THREE.Group,
    palette: StylizedPalette,
    collision: CollisionSystem,
    bus: EventBus
  ) {
    this.exteriorWorldGroup = exteriorWorldGroup;
    this.bus = bus;
    this.sewerRoot.name = 'SewerNetwork';
    this.sewerRoot.visible = false;
    this.exteriorCovers.name = 'ManholeCovers';

    const sy = CONSTANTS.WORLD.SEWER_Y;

    // 1. Place 28 manholes along real DN3, central streets, landmarks & lake outfall
    const parc = gis.getLandmark('parc');
    const primarie = gis.getLandmark('primarie');
    const magazin = gis.getLandmark('magazin');
    const licee = gis.getLandmark('licee');
    const halta = gis.getLandmark('halta');
    const canton = gis.getLandmark('canton');
    const politie = gis.getLandmark('politie');
    const outfall = gis.getLandmark('gura_evacuare');

    const seeds: { x: number; z: number; open: boolean; label: string }[] = [
      { x: parc.x + 12, z: parc.z + 16, open: true, label: 'Canalizare — Parcul Branesti' },
      { x: magazin.x + 9, z: magazin.z - 9, open: true, label: 'Canalizare — Magazin Mixt (DN3)' },
      { x: licee.x + 14, z: licee.z - 12, open: true, label: 'Canalizare — Zona Liceelor' },
      { x: -150, z: 32, open: true, label: 'Canalizare — Bd. I.C. Bratianu Vest' },
      { x: -75, z: 18, open: true, label: 'Canalizare — Centru Vest' },
      { x: primarie.x - 8, z: primarie.z + 15, open: true, label: 'Canalizare — Primaria Branesti' },
      { x: politie.x - 6, z: politie.z + 14, open: true, label: 'Canalizare — Postul de Politie' },
      { x: 150, z: -20, open: true, label: 'Canalizare — DN3 Est' },
      { x: -50, z: 95, open: true, label: 'Canalizare — Drumul Haltei' },
      { x: halta.x - 14, z: halta.z - 14, open: true, label: 'Canalizare — Halta Branesti-Sat' },
      { x: -285, z: 155, open: true, label: 'Canalizare — Drumul pe Malul Lacului' },
      { x: canton.x, z: canton.z, open: true, label: 'Trapa Pivnitei — Cantonul Silvic' },
      { x: outfall.x, z: outfall.z, open: true, label: 'Gura de Evacuare (Iesire Canalizare)' },
    ];

    // Add 15 more manholes from real OSM intersections (unlocked/revealed by Clue 7)
    for (const inter of gis.intersections) {
      if (seeds.length >= 28) break;
      if (Math.abs(inter.x) > 360 || Math.abs(inter.z) > 360) continue;
      if (seeds.some((s) => Math.hypot(s.x - inter.x, s.z - inter.z) < 42)) continue;
      seeds.push({
        x: inter.x,
        z: inter.z,
        open: false,
        label: `Canalizare — ${inter.streetA}`,
      });
    }

    const coverGeo = new THREE.CylinderGeometry(0.55, 0.58, 0.08, 10);
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.85, metalness: 0.45 });
    const shaftGeo = new THREE.CylinderGeometry(0.85, 0.85, 3.2, 8, 1, true);
    const ladderGeo = new THREE.BoxGeometry(0.42, 3.0, 0.08);
    this.geometries.push(coverGeo, shaftGeo, ladderGeo);
    this.materials.push(coverMat);

    const brickMat = palette.sewerBrickMat;
    const walkwayMat = palette.plinthMat;
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a4146,
      roughness: 0.18,
      metalness: 0.25,
    });
    const ratMat = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.9 });
    this.materials.push(waterMat, ratMat);

    seeds.forEach((s, idx) => {
      const surfaceY = gis.elevation.getWalkableHeight(s.x, s.z);
      const node: ManholeNode = {
        id: `manhole_${idx + 1}`,
        x: s.x,
        surfaceY,
        z: s.z,
        unlockedFromStart: s.open,
        revealedOnMap: s.open,
        labelRo: s.label,
      };
      this.manholes.push(node);

      // Exterior cast-iron manhole cover
      const cover = new THREE.Mesh(coverGeo, coverMat);
      cover.position.set(s.x, surfaceY + 0.14, s.z);
      this.exteriorCovers.add(cover);

      // Underground junction chamber + climbable exit ladder
      const chamberFloor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.2, 10), walkwayMat);
      chamberFloor.position.set(s.x, sy - 0.1, s.z);
      const chamberCeil = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.2, 10), brickMat);
      chamberCeil.position.set(s.x, sy + 2.5, s.z);
      const shaft = new THREE.Mesh(shaftGeo, brickMat);
      shaft.position.set(s.x, sy + 3.8, s.z);
      const ladder = new THREE.Mesh(ladderGeo, palette.rustSteelMat);
      ladder.position.set(s.x, sy + 1.5, s.z - 0.72);
      this.sewerRoot.add(chamberFloor, chamberCeil, shaft, ladder);
      this.geometries.push(chamberFloor.geometry, chamberCeil.geometry);

      // Dim damp maintenance bulb at key junctions (lit via permanent ambient + player flashlight -> no hidden PointLight shader spikes)
      if (idx < 8) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), palette.sodiumBulbMat);
        bulb.position.set(s.x, sy + 2.35, s.z);
        this.sewerRoot.add(bulb);
        this.geometries.push(bulb.geometry);
      }

      if (idx % 4 === 1) {
        this.lootSpots.push(new THREE.Vector3(s.x + 1.6, sy + 0.5, s.z + 1.2));
      }
    });

    this.outfallExitPos = new THREE.Vector3(outfall.x, sy + 0.1, outfall.z);

    // 2. Connect manholes into a clean spanning + loop tunnel graph (nearest 2 neighbors each)
    const addedEdges = new Set<string>();
    const addEdge = (i: number, j: number) => {
      if (i === j) return;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (addedEdges.has(key)) return;
      addedEdges.add(key);
      const a = this.manholes[i];
      const b = this.manholes[j];
      const segIndex = this.segments.length;
      const seg: SewerSegment = {
        a,
        b,
        flooded: segIndex % 5 === 2,
        hasRats: segIndex % 6 === 3,
        ratClearedUntil: 0,
      };
      this.segments.push(seg);
      this.buildTunnelMesh(seg, sy, brickMat, walkwayMat, waterMat, ratMat);
    };

    // Backbone chain connecting core landmarks + outfall
    for (let i = 0; i < Math.min(12, this.manholes.length - 1); i++) {
      addEdge(i, i + 1);
    }
    // Ensure outfall connects to lake road manhole & Cantonul
    addEdge(10, 12);
    addEdge(11, 10);
    // Connect remaining manholes to their 2 closest nodes
    for (let i = 0; i < this.manholes.length; i++) {
      const m = this.manholes[i];
      const nearest = this.manholes
        .map((other, idx) => ({ idx, d: Math.hypot(other.x - m.x, other.z - m.z) }))
        .filter((o) => o.idx !== i && o.d < 260)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      for (const n of nearest) addEdge(i, n.idx);
    }

    void collision;
  }

  private buildTunnelMesh(
    seg: SewerSegment,
    sy: number,
    brickMat: THREE.Material,
    walkwayMat: THREE.Material,
    waterMat: THREE.Material,
    ratMat: THREE.Material
  ): void {
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const len = Math.hypot(dx, dz);
    if (len < 2) return;
    const mx = (seg.a.x + seg.b.x) * 0.5;
    const mz = (seg.a.z + seg.b.z) * 0.5;
    const angle = Math.atan2(dx, dz);

    const tg = new THREE.Group();
    tg.position.set(mx, sy, mz);
    tg.rotation.y = angle;

    // 2.4 m tall x 3.8 m wide brick/concrete tunnel shell
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.5, len), brickMat);
    wallL.position.set(-1.95, 1.25, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.5, len), brickMat);
    wallR.position.set(1.95, 1.25, 0);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.25, len), brickMat);
    ceil.position.set(0, 2.55, 0);

    // Side concrete walkways + central running water channel
    const walkL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.25, len), walkwayMat);
    walkL.position.set(-1.25, 0.02, 0);
    const walkR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.25, len), walkwayMat);
    walkR.position.set(1.25, 0.02, 0);
    const water = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, len), waterMat);
    water.position.set(0, seg.flooded ? 0.18 : -0.1, 0);

    tg.add(wallL, wallR, ceil, walkL, walkR, water);
    this.geometries.push(wallL.geometry, wallR.geometry, ceil.geometry, walkL.geometry, walkR.geometry, water.geometry);

    if (seg.hasRats) {
      const swarm = new THREE.Group();
      const ratGeo = new THREE.BoxGeometry(0.18, 0.12, 0.34);
      this.geometries.push(ratGeo);
      for (let r = 0; r < 6; r++) {
        const rat = new THREE.Mesh(ratGeo, ratMat);
        rat.position.set((r - 2.5) * 0.45, 0.2, (r % 2) * 0.4);
        swarm.add(rat);
      }
      tg.add(swarm);
      this.ratSwarms.push({ mesh: swarm, seg, cx: mx, cz: mz });
    }

    this.sewerRoot.add(tg);
  }

  public get isActive(): boolean {
    return this.active;
  }

  public revealAllManholes(): void {
    for (const m of this.manholes) {
      m.unlockedFromStart = true;
      m.revealedOnMap = true;
    }
  }

  public enterSewer(manhole: ManholeNode, onTeleport: (pos: THREE.Vector3) => void): void {
    this.active = true;
    this.exteriorWorldGroup.visible = false;
    this.sewerRoot.visible = true;
    onTeleport(new THREE.Vector3(manhole.x, CONSTANTS.WORLD.SEWER_Y + 0.15, manhole.z));
    this.bus.emit('interiorChanged', { interiorId: 'sewer', isSafeHouse: false, isSewer: true });
    this.bus.emit('manholeUsed', { manholeId: manhole.id, x: manhole.x, z: manhole.z, enteringSewer: true });
    this.bus.emit('noiseEmitted', {
      x: manhole.x,
      y: manhole.surfaceY,
      z: manhole.z,
      radius: CONSTANTS.PLAYER.NOISE_MANHOLE,
      source: 'door',
    });
  }

  public exitSewer(manhole: ManholeNode, onTeleport: (pos: THREE.Vector3) => void): void {
    this.active = false;
    this.sewerRoot.visible = false;
    this.exteriorWorldGroup.visible = true;
    onTeleport(new THREE.Vector3(manhole.x, manhole.surfaceY + 0.15, manhole.z + 1.2));
    this.bus.emit('interiorChanged', { interiorId: null, isSafeHouse: false, isSewer: false });
    this.bus.emit('manholeUsed', { manholeId: manhole.id, x: manhole.x, z: manhole.z, enteringSewer: false });
  }

  public findNearestManhole(x: number, z: number, maxDist: number, onlyUnlocked = false): ManholeNode | null {
    let best: ManholeNode | null = null;
    let bestD = maxDist;
    for (const m of this.manholes) {
      if (onlyUnlocked && !m.unlockedFromStart) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  /**
   * Constrains player walking inside tunnel corridors & checks flooded wading slowdown
   */
  public constrainPlayerInSewer(
    prevX: number,
    prevZ: number,
    targetX: number,
    targetZ: number
  ): { x: number; z: number; inFloodedWater: boolean } {
    // Allow moving anywhere within 3.1 m of any manhole chamber OR within 1.65 m of any tunnel centerline
    const checkValid = (px: number, pz: number): { valid: boolean; flooded: boolean } => {
      for (const m of this.manholes) {
        if (Math.hypot(px - m.x, pz - m.z) <= 3.15) return { valid: true, flooded: false };
      }
      for (const seg of this.segments) {
        const d = distPointToSeg(px, pz, seg.a.x, seg.a.z, seg.b.x, seg.b.z);
        if (d <= 1.65) return { valid: true, flooded: seg.flooded };
      }
      return { valid: false, flooded: false };
    };

    const res = checkValid(targetX, targetZ);
    if (res.valid) return { x: targetX, z: targetZ, inFloodedWater: res.flooded };

    const tryX = checkValid(targetX, prevZ);
    if (tryX.valid) return { x: targetX, z: prevZ, inFloodedWater: tryX.flooded };
    const tryZ = checkValid(prevX, targetZ);
    if (tryZ.valid) return { x: prevX, z: targetZ, inFloodedWater: tryZ.flooded };

    return { x: prevX, z: prevZ, inFloodedWater: false };
  }

  public scareRatsNear(x: number, z: number, nowSec: number): void {
    for (const r of this.ratSwarms) {
      if (Math.hypot(r.cx - x, r.cz - z) < 35) {
        r.seg.ratClearedUntil = nowSec + 20;
      }
    }
  }

  public update(timeSec: number): void {
    if (!this.active) return;
    for (const r of this.ratSwarms) {
      const visible = r.seg.ratClearedUntil < timeSec;
      r.mesh.visible = visible;
      if (visible) {
        r.mesh.position.x = Math.sin(timeSec * 4.5) * 0.35;
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
  }
}

function distPointToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  let t = 0;
  if (len2 > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  }
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}
