import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BranestiGIS, OsmRoad } from '../gis/BranestiGIS';
import type { StylizedPalette } from '../materials/StylizedPalette';

export interface LevelCrossingInfo {
  x: number;
  z: number;
  angle: number;
}

/**
 * Builds real Branesti OSM road network (DN3, secondary, residential, tracks),
 * crisp road markings, crosswalks, and the CFR dual-track railway with instanced sleepers.
 */
export class RoadAndRailwayBuilder {
  public readonly group = new THREE.Group();
  public readonly dn3Waypoints: [number, number][] = [];
  public readonly crossings: LevelCrossingInfo[] = [];
  public readonly mainRailPath: [number, number][] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private instancedMeshes: THREE.InstancedMesh[] = [];

  constructor(gis: BranestiGIS, palette: StylizedPalette) {
    this.group.name = 'RoadsAndRailways';
    this.buildRoads(gis, palette);
    this.buildRailways(gis, palette);
  }

  private buildRoads(gis: BranestiGIS, palette: StylizedPalette): void {
    const asphaltGeos: THREE.BufferGeometry[] = [];
    const gravelGeos: THREE.BufferGeometry[] = [];
    const dirtGeos: THREE.BufferGeometry[] = [];
    const curbGeos: THREE.BufferGeometry[] = [];
    const markingGeos: THREE.BufferGeometry[] = [];

    const dn3Segments: [number, number][] = [];
    const dn3Polylines: [number, number][][] = [];
    const pavedRoads: { road: OsmRoad; halfW: number }[] = [];

    for (const road of gis.roads) {
      if (road.pts.length < 2) continue;
      const isDn3 = road.cls === 'primary' || road.ref === 'DN3' || (road.name?.includes('Bratianu') ?? false) || (road.name?.includes('Bratianu') ?? false);
      const isPaved =
        isDn3 ||
        ['secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'primary_link', 'secondary_link'].includes(
          road.cls
        );
      if (isPaved) {
        pavedRoads.push({ road, halfW: gis.getRoadWidth(road.cls) * 0.5 });
      }
    }

    const isInsideOtherRoad = (px: number, pz: number, ownRoad: OsmRoad, extraMargin = 0.65): boolean => {
      for (const entry of pavedRoads) {
        if (entry.road === ownRoad) continue;
        const maxDistSq = (entry.halfW + extraMargin) * (entry.halfW + extraMargin);
        const pts = entry.road.pts;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[i + 1];
          const dx = bx - ax;
          const dz = bz - az;
          const l2 = dx * dx + dz * dz;
          if (l2 < 0.2) continue;
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
          const cx = ax + dx * t;
          const cz = az + dz * t;
          const d2 = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
          if (d2 < maxDistSq) return true;
        }
      }
      return false;
    };

    for (const road of gis.roads) {
      if (road.pts.length < 2) continue;
      const width = gis.getRoadWidth(road.cls);
      const isDn3 = road.cls === 'primary' || road.ref === 'DN3' || (road.name?.includes('Bratianu') ?? false) || (road.name?.includes('Bratianu') ?? false);
      const isSecondary = road.cls === 'secondary' || road.cls === 'tertiary';
      const isPaved =
        isDn3 ||
        ['secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'primary_link', 'secondary_link'].includes(
          road.cls
        );
      const isGravel = road.cls === 'service' || road.cls === 'track' || road.surface === 'gravel';

      // Clean vertical offset hierarchy so overlapping road junctions never Z-fight
      const yOffset = isDn3 ? 0.16 : isSecondary ? 0.13 : isPaved ? 0.1 : isGravel ? 0.07 : 0.05;
      const ribbon = this.createRoadRibbon(road.pts, width, yOffset, gis, isDn3 ? 0.045 : 0.022);
      if (ribbon) {
        if (isPaved) asphaltGeos.push(ribbon);
        else if (isGravel) gravelGeos.push(ribbon);
        else dirtGeos.push(ribbon);
      }

      // Curbs & sidewalks on primary/secondary roads, clipped cleanly away from intersecting roads
      if (isDn3 || road.cls === 'secondary') {
        const clipFn = (x: number, z: number) => isInsideOtherRoad(x, z, road, 1.35);
        const leftCurb = this.createOffsetStrip(road.pts, width * 0.5 + 0.55, 0.85, yOffset + 0.03, gis, clipFn);
        const rightCurb = this.createOffsetStrip(road.pts, -(width * 0.5 + 0.55), 0.85, yOffset + 0.03, gis, clipFn);
        if (leftCurb) curbGeos.push(leftCurb);
        if (rightCurb) curbGeos.push(rightCurb);
      }

      // Crisp white dashed centerline & solid shoulder edges on DN3 (also clipped at intersections)
      if (isDn3) {
        dn3Polylines.push(road.pts);
        for (const pt of road.pts) dn3Segments.push(pt);
        const clipEdge = (x: number, z: number) => isInsideOtherRoad(x, z, road, 0.85);
        const edgeL = this.createOffsetStrip(road.pts, width * 0.43, 0.15, yOffset + 0.035, gis, clipEdge);
        const edgeR = this.createOffsetStrip(road.pts, -width * 0.43, 0.15, yOffset + 0.035, gis, clipEdge);
        if (edgeL) markingGeos.push(edgeL);
        if (edgeR) markingGeos.push(edgeR);

        const dashes = this.createDashedCenterline(road.pts, yOffset + 0.04, gis);
        if (dashes) markingGeos.push(dashes);
      }
    }

    // Place only 4 crisp, mathematically road-aligned crosswalks snapped strictly to the DN3 centerline
    // Zero random or crooked crosswalks on side streets or grass
    const snapToDn3 = (tx: number, tz: number): { x: number; z: number; angle: number } | null => {
      let bestD2 = Infinity;
      let bestX = tx;
      let bestZ = tz;
      let bestAngle = 0;
      for (const poly of dn3Polylines) {
        for (let i = 0; i < poly.length - 1; i++) {
          const [ax, az] = poly[i];
          const [bx, bz] = poly[i + 1];
          const dx = bx - ax;
          const dz = bz - az;
          const l2 = dx * dx + dz * dz;
          if (l2 < 1) continue;
          const t = Math.max(0, Math.min(1, ((tx - ax) * dx + (tz - az) * dz) / l2));
          const px = ax + dx * t;
          const pz = az + dz * t;
          const d2 = (px - tx) * (px - tx) + (pz - tz) * (pz - tz);
          if (d2 < bestD2) {
            bestD2 = d2;
            bestX = px;
            bestZ = pz;
            bestAngle = Math.atan2(dz, dx);
          }
        }
      }
      if (bestD2 > 45 * 45) return null;
      return { x: bestX, z: bestZ, angle: bestAngle };
    };

    const parc = gis.getLandmark('parc');
    const mag = gis.getLandmark('magazin');
    const prim = gis.getLandmark('primarie');
    const pol = gis.getLandmark('politie');
    const cwTargets: [number, number][] = [
      [parc.x + 26, parc.z + 18],
      [mag.x + 14, mag.z - 14],
      [prim.x + 8, prim.z + 14],
      [pol.x + 4, pol.z + 12],
    ];
    const isNearCrossRoad = (wx: number, wz: number): boolean => {
      let hitCount = 0;
      for (const entry of pavedRoads) {
        const maxD2 = (entry.halfW + 3.5) * (entry.halfW + 3.5);
        for (let i = 0; i < entry.road.pts.length - 1; i++) {
          const [ax, az] = entry.road.pts[i];
          const [bx, bz] = entry.road.pts[i + 1];
          const dx = bx - ax;
          const dz = bz - az;
          const l2 = dx * dx + dz * dz;
          if (l2 < 0.2) continue;
          const t = Math.max(0, Math.min(1, ((wx - ax) * dx + (wz - az) * dz) / l2));
          const cx = ax + dx * t;
          const cz = az + dz * t;
          if ((wx - cx) * (wx - cx) + (wz - cz) * (wz - cz) < maxD2) {
            hitCount++;
            break;
          }
        }
        if (hitCount >= 2) return true;
      }
      return false;
    };
    const placedCrosswalks: { x: number; z: number }[] = [];
    for (const [tx, tz] of cwTargets) {
      const snapped = snapToDn3(tx, tz);
      if (!snapped) continue;
      if (isNearCrossRoad(snapped.x, snapped.z)) continue;
      if (placedCrosswalks.some((p) => Math.hypot(p.x - snapped.x, p.z - snapped.z) < 42)) continue;
      placedCrosswalks.push({ x: snapped.x, z: snapped.z });
      const cwGeo = this.createCrosswalk(snapped.x, snapped.z, snapped.angle, gis);
      if (cwGeo) markingGeos.push(cwGeo);
    }

    // Sort DN3 waypoints west -> east for police patrols and vehicle guidance
    dn3Segments.sort((a, b) => a[0] - b[0]);
    for (const pt of dn3Segments) {
      const last = this.dn3Waypoints[this.dn3Waypoints.length - 1];
      if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) > 24) {
        if (Math.abs(pt[0]) < 540) this.dn3Waypoints.push(pt);
      }
    }

    this.addMerged(asphaltGeos, palette.asphaltMat, true);
    this.addMerged(gravelGeos, palette.gravelRoadMat, true);
    this.addMerged(dirtGeos, palette.dirtRoadMat, true);
    this.addMerged(curbGeos, palette.curbMat, true);
    this.addMerged(markingGeos, palette.markingMat, false);

    // Instanced cast-iron storm-drain grates neatly tucked along DN3 curbs (1 single draw call)
    const gratePts: { x: number; y: number; z: number; rotY: number }[] = [];
    for (const poly of dn3Polylines) {
      let accum = 0;
      for (let i = 0; i < poly.length - 1 && gratePts.length < 70; i++) {
        const [ax, az] = poly[i];
        const [bx, bz] = poly[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const tx = dx / len;
        const tz = dz / len;
        const nx = -tz;
        const nz = tx;
        const ang = Math.atan2(dx, dz);
        accum += len;
        if (accum >= 28) {
          accum = 0;
          const mx = (ax + bx) * 0.5;
          const mz = (az + bz) * 0.5;
          const side = gratePts.length % 2 === 0 ? 1 : -1;
          const gx = mx + nx * side * 3.85;
          const gz = mz + nz * side * 3.85;
          const gy = gis.elevation.getWalkableHeight(gx, gz) + 0.16;
          gratePts.push({ x: gx, y: gy, z: gz, rotY: ang });
        }
      }
    }
    if (gratePts.length > 0) {
      const grateGeo = new THREE.BoxGeometry(0.45, 0.04, 0.72);
      const grateInst = new THREE.InstancedMesh(grateGeo, palette.metalGateMat, gratePts.length);
      const dummy = new THREE.Object3D();
      gratePts.forEach((g, i) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.updateMatrix();
        grateInst.setMatrixAt(i, dummy.matrix);
      });
      grateInst.instanceMatrix.needsUpdate = true;
      this.group.add(grateInst);
      this.instancedMeshes.push(grateInst);
      this.geometries.push(grateGeo);
    }
  }

  private buildRailways(gis: BranestiGIS, palette: StylizedPalette): void {
    const ballastGeos: THREE.BufferGeometry[] = [];
    const railGeos: THREE.BufferGeometry[] = [];
    const sleeperTransforms: { x: number; y: number; z: number; rotY: number }[] = [];

    let longestLen = 0;

    for (const rail of gis.railways) {
      if (rail.pts.length < 2) continue;

      let totalLen = 0;
      for (let i = 0; i < rail.pts.length - 1; i++) {
        totalLen += Math.hypot(rail.pts[i + 1][0] - rail.pts[i][0], rail.pts[i + 1][1] - rail.pts[i][1]);
      }
      if (totalLen > longestLen) {
        longestLen = totalLen;
        this.mainRailPath.length = 0;
        for (const p of rail.pts) this.mainRailPath.push(p);
      }

      const ballast = this.createRoadRibbon(rail.pts, 4.4, 0.18, gis, 0.14);
      if (ballast) ballastGeos.push(ballast);

      const railL = this.createOffsetStrip(rail.pts, 0.72, 0.1, 0.34, gis);
      const railR = this.createOffsetStrip(rail.pts, -0.72, 0.1, 0.34, gis);
      if (railL) railGeos.push(railL);
      if (railR) railGeos.push(railR);

      // Sample sleeper positions every 1.1 m along track
      for (let i = 0; i < rail.pts.length - 1; i++) {
        const [ax, az] = rail.pts[i];
        const [bx, bz] = rail.pts[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        if (segLen < 0.5) continue;
        const angle = Math.atan2(bx - ax, bz - az);
        const steps = Math.floor(segLen / 1.85);
        for (let s = 0; s < steps; s++) {
          if (sleeperTransforms.length >= 1800) break;
          const t = (s + 0.5) / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          const y = gis.elevation.getHeight(x, z) + 0.27;
          sleeperTransforms.push({ x, y, z, rotY: angle });
        }
      }
    }

    // Record real level crossings
    for (const poi of gis.pois) {
      if (poi.kind === 'level_crossing') {
        if (!this.crossings.some((c) => Math.hypot(c.x - poi.x, c.z - poi.z) < 20)) {
          this.crossings.push({ x: poi.x, z: poi.z, angle: 0.06 });
        }
      }
    }
    if (this.crossings.length === 0) {
      const halta = gis.getLandmark('halta');
      this.crossings.push({ x: halta.x - 35, z: halta.z, angle: 0.06 });
    }

    // Ensure mainRailPath runs roughly W -> E across station Branesti-Sat
    if (this.mainRailPath.length >= 2 && this.mainRailPath[0][0] > this.mainRailPath[this.mainRailPath.length - 1][0]) {
      this.mainRailPath.reverse();
    }

    this.addMerged(ballastGeos, palette.railBallastMat, true);
    this.addMerged(railGeos, palette.railSteelMat, false);

    if (sleeperTransforms.length > 0) {
      const sleeperGeo = new THREE.BoxGeometry(2.3, 0.1, 0.22);
      const inst = new THREE.InstancedMesh(sleeperGeo, palette.railSleeperMat, sleeperTransforms.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < sleeperTransforms.length; i++) {
        const s = sleeperTransforms[i];
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.geometries.push(sleeperGeo);
    }
  }

  private createRoadRibbon(
    rawPts: [number, number][],
    width: number,
    yOffset: number,
    gis: BranestiGIS,
    crown = 0.04
  ): THREE.BufferGeometry | null {
    const pts = resamplePolyline(rawPts, 10);
    if (pts.length < 2) return null;

    const halfW = width * 0.5;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let distAlong = 0;

    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i > 0) {
        distAlong += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      }
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const nx = -tz;
      const nz = tx;

      const lx = x + nx * halfW;
      const lz = z + nz * halfW;
      const rx = x - nx * halfW;
      const rz = z - nz * halfW;

      const ly = gis.elevation.getWalkableHeight(lx, lz) + yOffset;
      const cy = gis.elevation.getWalkableHeight(x, z) + yOffset + crown;
      const ry = gis.elevation.getWalkableHeight(rx, rz) + yOffset;

      positions.push(lx, ly, lz, x, cy, z, rx, ry, rz);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      const vCoord = distAlong / 6.0;
      const uHalf = Math.max(0.5, halfW / 4.5);
      uvs.push(0, vCoord, uHalf, vCoord, uHalf * 2, vCoord);

      if (i > 0) {
        const base = (i - 1) * 3;
        const curr = i * 3;
        indices.push(base, curr, base + 1, base + 1, curr, curr + 1);
        indices.push(base + 1, curr + 1, base + 2, base + 2, curr + 1, curr + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private createOffsetStrip(
    rawPts: [number, number][],
    lateralOffset: number,
    stripWidth: number,
    yOffset: number,
    gis: BranestiGIS,
    shouldClip?: (x: number, z: number) => boolean
  ): THREE.BufferGeometry | null {
    const pts = resamplePolyline(rawPts, 4.5);
    if (pts.length < 2) return null;

    const halfW = stripWidth * 0.5;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const clipped: boolean[] = [];

    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const nx = -tz;
      const nz = tx;

      const cx = x + nx * lateralOffset;
      const cz = z + nz * lateralOffset;
      const lx = cx + nx * halfW;
      const lz = cz + nz * halfW;
      const rx = cx - nx * halfW;
      const rz = cz - nz * halfW;

      const ly = gis.elevation.getWalkableHeight(lx, lz) + yOffset;
      const ry = gis.elevation.getWalkableHeight(rx, rz) + yOffset;

      positions.push(lx, ly, lz, rx, ry, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      clipped.push(shouldClip ? shouldClip(cx, cz) : false);

      if (i > 0 && !clipped[i] && !clipped[i - 1]) {
        const b = (i - 1) * 2;
        const c = i * 2;
        indices.push(b, c, b + 1, b + 1, c, c + 1);
      }
    }

    if (indices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  private createDashedCenterline(
    pts: [number, number][],
    yOffset: number,
    gis: BranestiGIS
  ): THREE.BufferGeometry | null {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    let vCount = 0;
    const dashLen = 3.2;
    const gapLen = 4.2;
    const halfW = 0.09;

    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < dashLen) continue;
      const tx = (bx - ax) / segLen;
      const tz = (bz - az) / segLen;
      const nx = -tz;
      const nz = tx;

      for (let d = 0; d + dashLen <= segLen; d += dashLen + gapLen) {
        const sx = ax + tx * d;
        const sz = az + tz * d;
        const ex = ax + tx * (d + dashLen);
        const ez = az + tz * (d + dashLen);
        const sy = gis.elevation.getWalkableHeight(sx, sz) + yOffset + 0.06;
        const ey = gis.elevation.getWalkableHeight(ex, ez) + yOffset + 0.06;

        positions.push(
          sx + nx * halfW, sy, sz + nz * halfW,
          sx - nx * halfW, sy, sz - nz * halfW,
          ex + nx * halfW, ey, ez + nz * halfW,
          ex - nx * halfW, ey, ez - nz * halfW
        );
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        indices.push(vCount, vCount + 2, vCount + 1, vCount + 1, vCount + 2, vCount + 3);
        vCount += 4;
      }
    }

    if (vCount === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  private createCrosswalk(x: number, z: number, angle: number, gis: BranestiGIS): THREE.BufferGeometry | null {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    let vc = 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // 7 crisp zebra stripes fitting cleanly inside the 9.2 m DN3 carriageway
    for (let s = -3; s <= 3; s++) {
      const lx0 = -1.45;
      const lx1 = 1.45;
      const lz0 = s * 1.12 - 0.25;
      const lz1 = s * 1.12 + 0.25;

      const corners: [number, number][] = [
        [lx0, lz0],
        [lx1, lz0],
        [lx0, lz1],
        [lx1, lz1],
      ];
      for (const [cx, cz] of corners) {
        const wx = x + cx * cos - cz * sin;
        const wz = z + cx * sin + cz * cos;
        const wy = gis.elevation.getWalkableHeight(wx, wz) + 0.21;
        positions.push(wx, wy, wz);
        normals.push(0, 1, 0);
      }
      indices.push(vc, vc + 2, vc + 1, vc + 1, vc + 2, vc + 3);
      vc += 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  private addMerged(geos: THREE.BufferGeometry[], mat: THREE.Material, receiveShadow: boolean): void {
    if (geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = false;
    this.group.add(mesh);
    this.geometries.push(merged);
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.instancedMeshes) m.dispose();
    this.geometries = [];
    this.instancedMeshes = [];
  }
}

function resamplePolyline(pts: [number, number][], maxStep: number): [number, number][] {
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const d = Math.hypot(bx - ax, bz - az);
    if (d > maxStep) {
      const n = Math.ceil(d / maxStep);
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        out.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    } else if (d > 0.3) {
      out.push([bx, bz]);
    }
  }
  return out;
}

export type { OsmRoad };
