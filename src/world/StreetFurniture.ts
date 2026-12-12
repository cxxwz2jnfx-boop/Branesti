import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { StreetlightPool } from '../core/Pools';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { createSignTexture, type StylizedPalette } from '../materials/StylizedPalette';
import { createVolumetricBeamMaterial } from '../materials/VolumetricBeamShader';
import type { CollisionSystem } from './CollisionSystem';
import { buildDaciaLoganSedan, buildGendarmeVan } from './DaciaLoganBuilder';
import { batchStaticMeshesByMaterial } from './StaticMeshBatcher';

/**
 * Street furniture and Romanian roadside signage:
 * - Instanced concrete utility poles with merged overhead power lines
 * - Sodium streetlamps spaced along DN3 and residential streets with volumetric cones
 * - Blue-and-white OSM street name plates at intersections
 * - Branesti town entry/exit signs, DN3 directional boards, speed limits, and rail crossings
 * - Roadside shrines, parked Dacia Logan sedans, and quarantine barricades
 */
export interface HoboCampSpot {
  id: string;
  x: number;
  z: number;
  yaw: number;
}

export interface AbandonedCarSpot {
  id: string;
  x: number;
  z: number;
  trunkX: number;
  trunkZ: number;
  plate: string;
  looted: boolean;
}

export class StreetFurniture {
  public readonly group = new THREE.Group();
  public readonly hoboCamps: HoboCampSpot[] = [];
  public readonly abandonedCars: AbandonedCarSpot[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private instancedMeshes: THREE.InstancedMesh[] = [];
  private coneMat: THREE.ShaderMaterial;
  private hazardBeaconMats: THREE.MeshBasicMaterial[] = [];
  private barrelFireMats: THREE.MeshBasicMaterial[] = [];

  constructor(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ) {
    this.group.name = 'StreetFurniture';
    this.coneMat = createVolumetricBeamMaterial(PALETTE.sodiumLamp, 0.16);
    this.materials.push(this.coneMat);

    this.buildPolesLampsAndCables(gis, palette, lightPool, collision);
    this.buildRealStreetNamePlates(gis);
    this.buildIlfovAndDn3Signage(gis, collision);
    this.buildParkedCarsAndTroite(gis, palette, collision);
    this.buildQuarantineBarricades(gis, palette, collision);
    this.buildHoboTentCamps(gis, palette, lightPool, collision);
    this.buildTownFillProps(gis, palette, collision);
    batchStaticMeshesByMaterial(this.group, 'BatchedStreetFurniture');
  }

  private buildPolesLampsAndCables(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const poleCoords: { x: number; y: number; z: number; angle: number; isDn3: boolean }[] = [];
    const cableGeos: THREE.BufferGeometry[] = [];
    const seenKeys = new Set<string>();

    // Prioritize DN3 & main thoroughfares first so the entire boulevard has continuous glowing sodium lamps
    const roadPriority = (r: (typeof gis.roads)[number]): number => {
      if (r.cls === 'primary' || r.ref === 'DN3' || (r.name?.includes('Bratianu') ?? false)) return 0;
      if (r.cls === 'secondary' || r.cls === 'tertiary') return 1;
      return 2;
    };
    const sortedRoads = [...gis.roads].sort((a, b) => roadPriority(a) - roadPriority(b));

    for (const road of sortedRoads) {
      const isDn3 = road.cls === 'primary' || road.ref === 'DN3' || (road.name?.includes('Bratianu') ?? false);
      const isSecondary = road.cls === 'secondary' || road.cls === 'tertiary';
      if (!isDn3 && !isSecondary && road.cls !== 'residential') continue;

      const spacing = isDn3 ? 21 : isSecondary ? 28 : 38;
      // Place concrete utility poles strictly outside the curb/verge so no poles ever stand on asphalt
      const offset = gis.getRoadWidth(road.cls) * 0.5 + 2.4;
      let accum = 0;
      let prevPole: THREE.Vector3 | null = null;

      for (let i = 0; i < road.pts.length - 1; i++) {
        const [ax, az] = road.pts[i];
        const [bx, bz] = road.pts[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        if (segLen < 1) continue;
        const tx = (bx - ax) / segLen;
        const tz = (bz - az) / segLen;
        const nx = -tz;
        const nz = tx;
        const angle = Math.atan2(tx, tz);

        for (let d = accum; d < segLen; d += spacing) {
          if (poleCoords.length >= 290) break;
          const px = ax + tx * d + nx * offset;
          const pz = az + tz * d + nz * offset;
          if (Math.abs(px) > 395 || Math.abs(pz) > 395) continue;
          // Reject any pole landing on a crossing road, railway, or inside Parcul Branesti plaza
          if (gis.isRoadOrRail(px, pz, 0.7)) continue;
          const parcLm = gis.getLandmark('parc');
          if (Math.hypot(px - parcLm.x, pz - parcLm.z) < 16.5) continue;
          const key = `${Math.round(px / 14)}:${Math.round(pz / 14)}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          const py = gis.elevation.getHeight(px, pz);
          if (py < -1.1) continue;

          poleCoords.push({ x: px, y: py, z: pz, angle, isDn3 });
          collision.addCylinder(`pole_${poleCoords.length}`, px, pz, 0.25, py, py + 7.5, 'exterior');

          const tip = new THREE.Vector3(px, py + 7.1, pz);
          if (prevPole && prevPole.distanceTo(tip) < spacing * 1.65) {
            const cat = buildCatenaryCable(prevPole, tip);
            if (cat) cableGeos.push(cat);
          }
          prevPole = tip;
        }
        accum = (accum + segLen) % spacing;
      }
    }

    if (poleCoords.length > 0) {
      const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 7.6, 6);
      poleGeo.translate(0, 3.8, 0);
      const armGeo = new THREE.BoxGeometry(0.12, 0.12, 1.9);
      armGeo.translate(0, 7.35, 0.85);
      const bulbGeo = new THREE.BoxGeometry(0.45, 0.16, 0.72);
      const coneGeo = new THREE.ConeGeometry(4.4, 7.2, 12, 1, true);
      coneGeo.translate(0, -3.6, 0);
      const poolDecalGeo = new THREE.PlaneGeometry(11.5, 11.5);
      poolDecalGeo.rotateX(-Math.PI / 2);

      const polesInst = new THREE.InstancedMesh(poleGeo, palette.concretePoleMat, poleCoords.length);
      const armsInst = new THREE.InstancedMesh(armGeo, palette.concretePoleMat, poleCoords.length);
      const bulbsInst = new THREE.InstancedMesh(bulbGeo, palette.sodiumBulbMat, poleCoords.length);
      const conesInst = new THREE.InstancedMesh(coneGeo, this.coneMat, poleCoords.length);
      const poolsInst = new THREE.InstancedMesh(poolDecalGeo, palette.lightPoolDecalMat, poleCoords.length);

      const dummy = new THREE.Object3D();
      poleCoords.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.angle - Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        polesInst.setMatrixAt(idx, dummy.matrix);
        armsInst.setMatrixAt(idx, dummy.matrix);

        const armDirX = Math.sin(p.angle - Math.PI / 2);
        const armDirZ = Math.cos(p.angle - Math.PI / 2);
        const lx = p.x + armDirX * 1.65;
        const ly = p.y + 7.22;
        const lz = p.z + armDirZ * 1.65;

        dummy.position.set(lx, ly, lz);
        dummy.updateMatrix();
        bulbsInst.setMatrixAt(idx, dummy.matrix);

        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        conesInst.setMatrixAt(idx, dummy.matrix);

        const groundAtLamp = gis.elevation.getWalkableHeight(lx, lz);
        dummy.position.set(lx, groundAtLamp + 0.21, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poolsInst.setMatrixAt(idx, dummy.matrix);

        lightPool.registerLamp({
          x: lx,
          y: ly - 0.3,
          z: lz,
          baseIntensity: p.isDn3 ? 48 : 34,
          color: PALETTE.sodiumLamp,
          distance: p.isDn3 ? 35 : 29,
          flickerPhase: idx * 1.37,
          isDn3: p.isDn3,
          bulbMeshIndex: idx,
        });
      });

      polesInst.instanceMatrix.needsUpdate = true;
      armsInst.instanceMatrix.needsUpdate = true;
      bulbsInst.instanceMatrix.needsUpdate = true;
      conesInst.instanceMatrix.needsUpdate = true;
      poolsInst.instanceMatrix.needsUpdate = true;
      polesInst.castShadow = false; // Zero shadow-pass bloat for 310 thin poles -> smoother FPS & zero stutter

      this.group.add(polesInst, armsInst, bulbsInst, conesInst, poolsInst);
      this.instancedMeshes.push(polesInst, armsInst, bulbsInst, conesInst, poolsInst);
      this.geometries.push(poleGeo, armGeo, bulbGeo, coneGeo, poolDecalGeo);
    }

    if (cableGeos.length > 0) {
      const merged = mergeGeometries(cableGeos, false);
      for (const g of cableGeos) g.dispose();
      if (merged) {
        const mesh = new THREE.Mesh(merged, palette.powerCableMat);
        this.group.add(mesh);
        this.geometries.push(merged);
      }
    }
  }

  private buildRealStreetNamePlates(gis: BranestiGIS): void {
    // Guarantee prominent blue-and-white real OSM street name plates along DN3 & major intersections
    const chosen = gis.intersections.slice(0, 26);

    // Also explicitly add iconic DN3 plates near Primaria & Parcul Branesti using real OSM street name
    const dn3Road = gis.roads.find((r) => r.name && r.name.includes('Bratianu'));
    const dn3Name = dn3Road?.name || 'Bulevardul Ion C. Bratianu';
    const parc = gis.getLandmark('parc');
    chosen.unshift(
      { x: parc.x + 24, z: parc.z + 20.5, streetA: dn3Name, streetB: 'DN3 · BRANESTI', angle: -Math.PI * 0.52 },
      { x: -12, z: 11, streetA: dn3Name, streetB: 'CENTRUL CIVIC', angle: -0.14 }
    );

    const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6);
    postGeo.translate(0, 1.6, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4c525c, roughness: 0.7, metalness: 0.4 });
    this.geometries.push(postGeo);
    this.materials.push(postMat);

    const plateGeo = new THREE.BoxGeometry(1.85, 0.44, 0.05);
    this.geometries.push(plateGeo);

    for (const inter of chosen) {
      // Strictly push every street-name post OFF the intersection road onto the sidewalk corner
      const clean = gis.pushOffRoad(inter.x, inter.z, 1.8, 20, true);
      if (!clean) continue;
      const [sx, sz] = clean;
      const gy = gis.elevation.getHeight(sx, sz);
      if (gy < -1.0) continue;

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx, gy, sz);
      this.group.add(post);

      const texA = createStreetPlateTexture(inter.streetA);
      const matA = new THREE.MeshStandardMaterial({ map: texA, roughness: 0.6 });
      this.textures.push(texA);
      this.materials.push(matA);

      const plateA = new THREE.Mesh(plateGeo, matA);
      plateA.position.set(sx, gy + 2.95, sz);
      plateA.rotation.y = -inter.angle;
      this.group.add(plateA);

      const texB = createStreetPlateTexture(inter.streetB);
      const matB = new THREE.MeshStandardMaterial({ map: texB, roughness: 0.6 });
      this.textures.push(texB);
      this.materials.push(matB);

      const plateB = new THREE.Mesh(plateGeo, matB);
      plateB.position.set(sx, gy + 2.45, sz);
      plateB.rotation.y = -inter.angle + Math.PI / 2;
      this.group.add(plateB);
    }
  }

  private buildIlfovAndDn3Signage(gis: BranestiGIS, collision: CollisionSystem): void {
    const parc = gis.getLandmark('parc');
    const primarie = gis.getLandmark('primarie');
    const cordonW = gis.getLandmark('cordon_vest');
    const cordonE = gis.getLandmark('cordon_est');

    // 1. Iconic blue-and-white "Branesti - Ilfov County" locality plates on DN3 (near Parcul Branesti, Primaria, and both DN3 entrances)
    this.placeRoadSign(
      parc.x + 24,
      parc.z + 17.5,
      Math.PI * 0.55,
      3.4,
      1.6,
      createLocalityEntryTexture(),
      gis,
      collision
    );
    this.placeRoadSign(
      cordonW.x + 18,
      cordonW.z + 8,
      Math.PI * 0.45,
      3.4,
      1.6,
      createLocalityEntryTexture(),
      gis,
      collision
    );
    this.placeRoadSign(
      cordonE.x - 18,
      cordonE.z - 8,
      -Math.PI * 0.55,
      3.4,
      1.6,
      createLocalityEntryTexture(),
      gis,
      collision
    );

    // 2. Red-slashed "Branesti" exit plates just past both cordon checkpoints
    this.placeRoadSign(
      cordonW.x - 12,
      cordonW.z + 8,
      -Math.PI * 0.55,
      3.2,
      1.4,
      createLocalityExitTexture(),
      gis,
      collision
    );
    this.placeRoadSign(
      cordonE.x + 12,
      cordonE.z - 8,
      Math.PI * 0.45,
      3.2,
      1.4,
      createLocalityExitTexture(),
      gis,
      collision
    );

    // 3. Green/blue directional boards at DN3 junctions
    this.placeRoadSign(
      primarie.x - 18,
      primarie.z + 14,
      0.14,
      3.8,
      1.75,
      createDirectionalBoardTexture([
        RO.SIGNS.DIR_BUCURESTI,
        RO.SIGNS.DIR_FUNDULEA,
        RO.SIGNS.DIR_MANASTIRE,
        RO.SIGNS.DIR_ISLAZ,
      ]),
      gis,
      collision
    );
    this.placeRoadSign(
      parc.x + 34,
      parc.z + 26,
      Math.PI * 0.85,
      3.6,
      1.6,
      createDirectionalBoardTexture([
        RO.SIGNS.DIR_BUCURESTI,
        RO.SIGNS.DIR_MANASTIRE,
        RO.SIGNS.DN3_SHIELD + ' · ' + RO.SIGNS.ENTRY_TOP,
      ]),
      gis,
      collision
    );

    // 4. Speed limit 50 + DN3 route shield along DN3
    this.placeRoadSign(
      parc.x + 12,
      parc.z + 22,
      Math.PI * 0.52,
      1.2,
      1.65,
      createSpeedAndDn3Texture(),
      gis,
      collision
    );

    // 5. Saint Andrew's Cross at station Branesti-Sat CFR crossing
    const halta = gis.getLandmark('halta');
    this.placeRoadSign(
      halta.x - 18,
      halta.z - 9,
      0.1,
      1.5,
      1.5,
      createSaintAndrewCrossTexture(),
      gis,
      collision
    );
  }

  private placeRoadSign(
    rawX: number,
    rawZ: number,
    rotY: number,
    w: number,
    h: number,
    tex: THREE.CanvasTexture,
    gis: BranestiGIS,
    collision: CollisionSystem
  ): void {
    // Strictly guarantee no traffic signs ever stand on any road lane
    const clean = gis.pushOffRoad(rawX, rawZ, Math.max(2.0, w * 0.55), 24, true);
    if (!clean) {
      tex.dispose();
      return;
    }
    const [x, z] = clean;
    const gy = gis.elevation.getHeight(x, z);
    const holder = new THREE.Group();
    holder.position.set(x, gy, z);
    holder.rotation.y = rotY;

    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c626d, roughness: 0.7, metalness: 0.35 });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.1, 6);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-w * 0.36, 1.55, 0);
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(w * 0.36, 1.55, 0);
    holder.add(leftPost, rightPost);

    const boardGeo = new THREE.BoxGeometry(w, h, 0.08);
    const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x6f7580, roughness: 0.8 });
    const board = new THREE.Mesh(boardGeo, [backMat, backMat, backMat, backMat, frontMat, frontMat]);
    board.position.set(0, 2.75, 0);
    board.castShadow = true;
    holder.add(board);

    this.group.add(holder);
    this.geometries.push(postGeo, boardGeo);
    this.materials.push(postMat, frontMat, backMat);
    this.textures.push(tex);
    collision.addCylinder(`sign_${Math.round(x)}_${Math.round(z)}`, x, z, 0.35, gy, gy + 3.5, 'exterior');
  }

  private buildParkedCarsAndTroite(
    gis: BranestiGIS,
    palette: StylizedPalette,
    collision: CollisionSystem
  ): void {
    const rng = new SeededRandom(55123);
    const carColors = [0x82909e, 0x8e2e2b, 0xd8d5cc, 0x3b4d42, 0x354a6b, 0x2c323d, 0x8d795b];
    const plates = ['IF 19 BRN', 'B 402 LGN', 'IF 88 DSV', 'B 712 KRM', 'IF 33 MNT', 'B 109 VRT'];
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xff8c1a });
    this.materials.push(hazardMat);
    this.hazardBeaconMats.push(hazardMat);

    const carSpots: { x: number; z: number; rotY: number; color: number; police?: boolean }[] = [];

    // Park a Romanian Police Dacia Logan right beside Postul de Police
    const pol = gis.getLandmark('politie');
    const polOff = gis.pushOffRoad(pol.x + 7.5, pol.z + 6.5, 2.0, 14, true);
    if (polOff) {
      carSpots.push({ x: polOff[0], z: polOff[1], rotY: pol.rotY + Math.PI * 0.5, color: 0xe7edf4, police: true });
    }

    for (const r of gis.roads) {
      if (r.cls !== 'residential' && r.cls !== 'secondary' && r.cls !== 'tertiary' && r.cls !== 'primary') continue;
      if (carSpots.length >= 26) break;
      if (rng.chance(0.28) && r.pts.length >= 2) {
        const [ax, az] = r.pts[0];
        const [bx, bz] = r.pts[1];
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (Math.abs(mx) > 350 || Math.abs(mz) > 350) continue;
        const rotY = Math.atan2(bx - ax, bz - az);
        const nx = Math.cos(rotY) * (gis.getRoadWidth(r.cls) * 0.5 + 2.2);
        const nz = -Math.sin(rotY) * (gis.getRoadWidth(r.cls) * 0.5 + 2.2);
        const off = gis.pushOffRoad(mx + nx, mz + nz, 1.5, 14, true);
        if (!off) continue;
        carSpots.push({ x: off[0], z: off[1], rotY, color: rng.pick(carColors) });
      }
    }

    for (let i = 0; i < carSpots.length; i++) {
      const c = carSpots[i];
      const gy = gis.elevation.getWalkableHeight(c.x, c.z) + 0.14;
      if (gy < -1.0) continue;
      const plate = c.police ? 'MAI 31407' : plates[i % plates.length];
      const logan = buildDaciaLoganSedan({
        bodyColor: c.color,
        police: Boolean(c.police),
        plateText: plate,
        withHazards: !c.police && i % 4 === 0,
        hazardMat,
        withPoliceLight: false,
      });
      logan.root.position.set(c.x, gy, c.z);
      logan.root.rotation.y = c.rotY;
      this.group.add(logan.root);
      for (const d of logan.disposables) {
        if (d instanceof THREE.BufferGeometry) this.geometries.push(d);
        else if (d instanceof THREE.Material) this.materials.push(d);
        else if (d instanceof THREE.Texture) this.textures.push(d);
      }
      collision.addBox(`parked_car_${i}`, c.x - 1.25, c.x + 1.25, gy, gy + 1.8, c.z - 2.1, c.z + 2.1, 'exterior');

      // Register up to 10 civilian parked Dacia Logans as abandoned lootable trunk cars
      if (!c.police && this.abandonedCars.length < 10) {
        this.abandonedCars.push({
          id: `abandoned_car_${i}`,
          x: c.x,
          z: c.z,
          trunkX: c.x - Math.sin(c.rotY) * 2.25,
          trunkZ: c.z - Math.cos(c.rotY) * 2.25,
          plate,
          looted: false,
        });
      }
    }

    // 2 Tactical Gendarme / SAS Intervention Vans (Postul de Politie & DN3 Cordon)
    const vanSpots: { x: number; z: number; rotY: number; plate: string }[] = [];
    const polVanPos = gis.pushOffRoad(pol.x - 9.2, pol.z + 7.5, 2.4, 16, true);
    if (polVanPos) vanSpots.push({ x: polVanPos[0], z: polVanPos[1], rotY: pol.rotY, plate: 'MAI 77401' });
    const prim = gis.getLandmark('primarie');
    const cordonVanPos = gis.pushOffRoad(prim.x - 14.0, prim.z + 10.5, 2.4, 16, true);
    if (cordonVanPos) vanSpots.push({ x: cordonVanPos[0], z: cordonVanPos[1], rotY: prim.rotY + 0.4, plate: 'MAI 77408' });

    vanSpots.forEach((vs, idx) => {
      const gy = gis.elevation.getWalkableHeight(vs.x, vs.z) + 0.14;
      if (gy < -1.0) return;
      const van = buildGendarmeVan(vs.plate);
      van.root.position.set(vs.x, gy, vs.z);
      van.root.rotation.y = vs.rotY;
      this.group.add(van.root);
      for (const d of van.disposables) {
        if (d instanceof THREE.BufferGeometry) this.geometries.push(d);
        else if (d instanceof THREE.Material) this.materials.push(d);
        else if (d instanceof THREE.Texture) this.textures.push(d);
      }
      collision.addBox(`gendarme_van_${idx}`, vs.x - 1.4, vs.x + 1.4, gy, gy + 2.3, vs.z - 2.6, vs.z + 2.6, 'exterior');
    });

    // Authentic Romanian roadside shrines (roadside shrines) at 4 junctions
    const troitaGeoPost = new THREE.BoxGeometry(0.18, 2.2, 0.18);
    const troitaGeoBar = new THREE.BoxGeometry(0.95, 0.16, 0.16);
    const troitaRoof = new THREE.ConeGeometry(0.68, 0.45, 4);
    this.geometries.push(troitaGeoPost, troitaGeoBar, troitaRoof);

    const troitaSpots = gis.intersections.slice(3, 7);
    for (const t of troitaSpots) {
      const clean = gis.pushOffRoad(t.x + 5, t.z + 5, 2.0, 18, true);
      if (!clean) continue;
      const [tx, tz] = clean;
      const gy = gis.elevation.getHeight(tx, tz);
      if (gy < -0.5) continue;
      const tg = new THREE.Group();
      tg.position.set(tx, gy, tz);
      const post = new THREE.Mesh(troitaGeoPost, palette.woodMat);
      post.position.y = 1.1;
      const bar = new THREE.Mesh(troitaGeoBar, palette.woodMat);
      bar.position.y = 1.65;
      const roof = new THREE.Mesh(troitaRoof, palette.roofTileMat);
      roof.position.y = 2.35;
      roof.rotation.y = Math.PI / 4;
      tg.add(post, bar, roof);
      this.group.add(tg);
    }
  }

  private buildQuarantineBarricades(
    gis: BranestiGIS,
    palette: StylizedPalette,
    collision: CollisionSystem
  ): void {
    // Authentic abandoned quarantine roadwork barriers, orange traffic cones & blinking amber hazard beacons along DN3
    const stripeTex = createSignTexture(256, 64, (ctx, w, h) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#c93822' : '#dedbd2';
        ctx.fillRect((i * w) / 8, 0, w / 8, h);
      }
    });
    this.textures.push(stripeTex);
    const boardMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.72 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xc84b1c, roughness: 0.65 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff8c1a });
    this.materials.push(boardMat, coneMat, beaconMat);
    this.hazardBeaconMats.push(beaconMat);

    const barGeo = new THREE.BoxGeometry(2.4, 0.42, 0.12);
    const legGeo = new THREE.BoxGeometry(0.1, 1.05, 0.65);
    const coneGeo = new THREE.ConeGeometry(0.2, 0.56, 7);
    const beaconGeo = new THREE.SphereGeometry(0.1, 6, 6);
    this.geometries.push(barGeo, legGeo, coneGeo, beaconGeo);

    const parc = gis.getLandmark('parc');
    const prim = gis.getLandmark('primarie');
    const mag = gis.getLandmark('magazin');
    const halta = gis.getLandmark('halta');

    const spots: { x: number; z: number; rotY: number }[] = [
      { x: parc.x + 18, z: parc.z + 24, rotY: 0.25 },
      { x: mag.x + 14, z: mag.z + 8, rotY: -0.3 },
      { x: prim.x - 16, z: prim.z + 18, rotY: 0.15 },
      { x: prim.x + 24, z: prim.z + 12, rotY: -0.2 },
      { x: halta.x - 14, z: halta.z + 10, rotY: 0.4 },
    ];

    spots.forEach((s, idx) => {
      // Place roadwork quarantine barriers neatly on the roadside shoulder - never blocking the middle of the lane
      const clean = gis.pushOffRoad(s.x, s.z, 1.8, 20, true);
      if (!clean) return;
      const [bx, bz] = clean;
      const gy = gis.elevation.getHeight(bx, bz);
      if (gy < -1.0) return;
      const g = new THREE.Group();
      g.position.set(bx, gy, bz);
      g.rotation.y = s.rotY;

      const board = new THREE.Mesh(barGeo, boardMat);
      board.position.y = 0.85;
      board.castShadow = true;
      const l1 = new THREE.Mesh(legGeo, palette.rustSteelMat);
      l1.position.set(-0.95, 0.52, 0);
      const l2 = new THREE.Mesh(legGeo, palette.rustSteelMat);
      l2.position.set(0.95, 0.52, 0);
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, 1.15, 0);
      g.add(board, l1, l2, beacon);

      for (const ox of [-1.7, 1.6]) {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(ox, 0.28, 0.45);
        g.add(cone);
      }

      this.group.add(g);
      collision.addBox(`barricade_${idx}`, bx - 1.3, bx + 1.3, gy, gy + 1.3, bz - 0.6, bz + 0.6, 'exterior');
    });
  }

  private buildHoboTentCamps(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    // 5 atmospheric street drifter / contrabandist tent camps with outdoor mattresses, blankets & burn barrels
    const parc = gis.getLandmark('parc');
    const mag = gis.getLandmark('magazin');
    const licee = gis.getLandmark('licee');
    const prim = gis.getLandmark('primarie');
    const halta = gis.getLandmark('halta');

    const rawCamps: { id: string; x: number; z: number; yaw: number }[] = [
      { id: 'camp_parc_vest', x: parc.x - 24, z: parc.z + 18, yaw: 0.7 },
      { id: 'camp_magazin_colt', x: mag.x - 19, z: mag.z - 12, yaw: -0.4 },
      { id: 'camp_licee_colt', x: licee.x + 22, z: licee.z + 15, yaw: 2.3 },
      { id: 'camp_primarie_alee', x: prim.x + 22, z: prim.z - 14, yaw: -1.2 },
      { id: 'camp_halta_cfr', x: halta.x - 18, z: halta.z + 14, yaw: 0.45 },
    ];

    const tentColors = [0x264b78, 0x3b4f34, 0x7c3b28, 0x5c5138, 0x2f4d52];
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a2, roughness: 0.96 });
    const blanketMats = [
      new THREE.MeshStandardMaterial({ color: 0x7a2b2b, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: 0x2c4768, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: 0x4b5c3a, roughness: 0.95 }),
    ];
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.94 });
    const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3c, roughness: 0.95 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x2c2826, roughness: 0.82, metalness: 0.42 });
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.25, metalness: 0.1 });
    this.materials.push(mattressMat, pillowMat, cardboardMat, barrelMat, bottleMat, ...blanketMats);

    // Triangular prism A-frame tent geometry (3-sided cylinder rotated horizontally)
    const tentGeo = new THREE.CylinderGeometry(1.05, 1.05, 2.35, 3);
    tentGeo.rotateZ(Math.PI / 2);
    tentGeo.rotateY(Math.PI / 2);
    const matGeo = new THREE.BoxGeometry(0.95, 0.16, 1.85);
    const blanketGeo = new THREE.BoxGeometry(0.92, 0.06, 1.15);
    const pillowGeo = new THREE.BoxGeometry(0.55, 0.1, 0.34);
    const cardGeo = new THREE.BoxGeometry(1.3, 0.03, 2.1);
    const barrelGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.94, 10);
    const emberGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.16, 8);
    const crateGeo = new THREE.BoxGeometry(0.62, 0.48, 0.54);
    const bottleGeo = new THREE.CylinderGeometry(0.038, 0.042, 0.24, 6);
    this.geometries.push(tentGeo, matGeo, blanketGeo, pillowGeo, cardGeo, barrelGeo, emberGeo, crateGeo, bottleGeo);

    rawCamps.forEach((rc, idx) => {
      const clean = gis.pushOffRoad(rc.x, rc.z, 3.8, 28, true);
      const [cx, cz] = clean ?? [rc.x, rc.z];
      const gy = gis.elevation.getHeight(cx, cz);
      if (gy < -0.8) return;

      this.hoboCamps.push({ id: rc.id, x: cx, z: cz, yaw: rc.yaw });

      const g = new THREE.Group();
      g.position.set(cx, gy, cz);
      g.rotation.y = rc.yaw;

      // Two pitched street tents angled slightly toward the center fire barrel
      const tMat1 = new THREE.MeshStandardMaterial({ color: tentColors[idx % tentColors.length], roughness: 0.92 });
      const tMat2 = new THREE.MeshStandardMaterial({ color: tentColors[(idx + 2) % tentColors.length], roughness: 0.92 });
      this.materials.push(tMat1, tMat2);

      const tent1 = new THREE.Mesh(tentGeo, tMat1);
      tent1.position.set(-2.1, 0.56, -1.6);
      tent1.rotation.y = 0.35;
      tent1.castShadow = true;

      const tent2 = new THREE.Mesh(tentGeo, tMat2);
      tent2.position.set(2.1, 0.56, -1.5);
      tent2.rotation.y = -0.45;
      tent2.castShadow = true;

      // Two worn mattresses laid outside the tents on cardboard sheets with blankets & pillows
      const matOffsets: [number, number, number][] = [
        [-2.2, 0.9, 0.22],
        [2.25, 0.85, -0.3],
      ];
      matOffsets.forEach(([mx, mz, mr], mi) => {
        const mg = new THREE.Group();
        mg.position.set(mx, 0.02, mz);
        mg.rotation.y = mr;
        const card = new THREE.Mesh(cardGeo, cardboardMat);
        card.position.y = 0.015;
        const matt = new THREE.Mesh(matGeo, mattressMat);
        matt.position.y = 0.1;
        const blnk = new THREE.Mesh(blanketGeo, blanketMats[(idx + mi) % blanketMats.length]);
        blnk.position.set(0, 0.2, 0.24);
        const pil = new THREE.Mesh(pillowGeo, pillowMat);
        pil.position.set(0, 0.21, -0.66);
        mg.add(card, matt, blnk, pil);
        g.add(mg);
      });

      // Flickering steel burn barrel in center of camp
      const barrel = new THREE.Mesh(barrelGeo, barrelMat);
      barrel.position.set(0, 0.47, 0.2);
      barrel.castShadow = true;
      const fireMat = new THREE.MeshBasicMaterial({ color: 0xff6e1a });
      this.materials.push(fireMat);
      this.barrelFireMats.push(fireMat);
      const fireCore = new THREE.Mesh(emberGeo, fireMat);
      fireCore.position.set(0, 0.92, 0.2);

      // Stacked cardboard/wooden crates & empty bottles beside barrel
      const c1 = new THREE.Mesh(crateGeo, palette.woodMat);
      c1.position.set(-0.95, 0.24, -0.35);
      c1.rotation.y = 0.28;
      const c2 = new THREE.Mesh(crateGeo, cardboardMat);
      c2.position.set(0.95, 0.24, 0.72);
      c2.rotation.y = -0.4;
      const b1 = new THREE.Mesh(bottleGeo, bottleMat);
      b1.position.set(-0.85, 0.6, -0.32);
      const b2 = new THREE.Mesh(bottleGeo, bottleMat);
      b2.position.set(0.6, 0.12, 0.85);
      b2.rotation.z = Math.PI / 2;

      g.add(tent1, tent2, barrel, fireCore, c1, c2, b1, b2);
      this.group.add(g);

      // Register warm campfire glow in pooled dynamic light pool (0 shader recompile!)
      lightPool.registerLamp({
        x: cx,
        y: gy + 1.35,
        z: cz,
        baseIntensity: 22,
        color: 0xff7b2c,
        distance: 18,
        flickerPhase: idx * 2.1,
      });

      collision.addCylinder(`hobo_barrel_${idx}`, cx, cz, 0.55, gy, gy + 1.3, 'exterior');
    });
  }

  private buildTownFillProps(
    gis: BranestiGIS,
    palette: StylizedPalette,
    collision: CollisionSystem
  ): void {
    // Fill wide empty roadside grass strips (e.g. DN3, Zona Liceelor, residential corners) with trees, bushes, dumpsters & utility boxes
    const rng = new SeededRandom(94217);
    const trunkCoords: { x: number; y: number; z: number; sc: number }[] = [];
    const bushCoords: { x: number; y: number; z: number; sc: number }[] = [];
    const dumpsterCoords: { x: number; y: number; z: number; rotY: number }[] = [];

    for (const r of gis.roads) {
      if (r.pts.length < 2) continue;
      const isMain = r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary';
      if (!isMain && r.cls !== 'residential') continue;
      const halfW = gis.getRoadWidth(r.cls) * 0.5;

      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i];
        const [bx, bz] = r.pts[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        if (segLen < 8) continue;
        const tx = (bx - ax) / segLen;
        const tz = (bz - az) / segLen;
        const nx = -tz;
        const nz = tx;
        const rotY = Math.atan2(tx, tz);

        const step = isMain ? 16 : 22;
        for (let d = 4; d < segLen - 4; d += step) {
          for (const side of [-1, 1]) {
            const distOut = halfW + rng.range(3.8, 8.5);
            const px = ax + tx * d + nx * side * distOut;
            const pz = az + tz * d + nz * side * distOut;
            if (Math.abs(px) > 360 || Math.abs(pz) > 360) continue;
            if (gis.isRoadOrRail(px, pz, 2.2) || gis.elevation.isPointInWater(px, pz)) continue;
            if (gis.buildings.some((b) => Math.hypot(b.cx - px, b.cz - pz) < b.radius + 2.4)) continue;
            const py = gis.elevation.getHeight(px, pz);
            if (py < -0.8) continue;

            const roll = rng.next();
            if (roll < 0.42 && trunkCoords.length < 220) {
              trunkCoords.push({ x: px, y: py, z: pz, sc: rng.range(0.85, 1.35) });
            } else if (roll < 0.78 && bushCoords.length < 240) {
              bushCoords.push({ x: px, y: py, z: pz, sc: rng.range(0.75, 1.4) });
            } else if (roll < 0.88 && dumpsterCoords.length < 48) {
              dumpsterCoords.push({ x: px, y: py, z: pz, rotY });
            }
          }
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (trunkCoords.length > 0) {
      // Natural forked street oak & hornbeam silhouette (replaces lollipop sphere trees cleanly at 2 draw calls)
      const trunkBase = new THREE.CylinderGeometry(0.15, 0.25, 3.4, 6);
      trunkBase.translate(0, 1.7, 0);
      const limbL = new THREE.CylinderGeometry(0.06, 0.13, 1.8, 5);
      limbL.rotateZ(0.45);
      limbL.translate(-0.45, 3.1, 0.1);
      const limbR = new THREE.CylinderGeometry(0.06, 0.12, 1.65, 5);
      limbR.rotateZ(-0.48);
      limbR.rotateY(0.8);
      limbR.translate(0.42, 3.25, -0.15);
      const tGeo = mergeGeometries([trunkBase, limbL, limbR], false)!;
      trunkBase.dispose();
      limbL.dispose();
      limbR.dispose();

      const lobeA = new THREE.IcosahedronGeometry(1.38, 0);
      lobeA.scale(1.18, 0.84, 1.08);
      lobeA.translate(0, 4.15, 0);
      const lobeB = new THREE.IcosahedronGeometry(1.05, 0);
      lobeB.scale(1.1, 0.82, 0.95);
      lobeB.translate(-0.92, 3.65, 0.38);
      const lobeC = new THREE.IcosahedronGeometry(0.96, 0);
      lobeC.scale(1.05, 0.78, 1.05);
      lobeC.translate(0.88, 3.85, -0.42);
      const lobeD = new THREE.IcosahedronGeometry(0.82, 0);
      lobeD.translate(0.15, 4.88, 0.22);
      const cGeo = mergeGeometries([lobeA, lobeB, lobeC, lobeD], false)!;
      lobeA.dispose();
      lobeB.dispose();
      lobeC.dispose();
      lobeD.dispose();

      const tMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
      const cMat = new THREE.MeshStandardMaterial({ color: 0x243b24, roughness: 0.94 });
      this.materials.push(tMat, cMat);
      const tInst = new THREE.InstancedMesh(tGeo, tMat, trunkCoords.length);
      const cInst = new THREE.InstancedMesh(cGeo, cMat, trunkCoords.length);
      trunkCoords.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, (i * 1.37) % 6.28, 0);
        dummy.scale.set(p.sc, p.sc * (0.9 + (i % 3) * 0.12), p.sc);
        dummy.updateMatrix();
        tInst.setMatrixAt(i, dummy.matrix);
        cInst.setMatrixAt(i, dummy.matrix);
      });
      tInst.instanceMatrix.needsUpdate = true;
      cInst.instanceMatrix.needsUpdate = true;
      this.group.add(tInst, cInst);
      this.instancedMeshes.push(tInst, cInst);
      this.geometries.push(tGeo, cGeo);
    }

    if (bushCoords.length > 0) {
      const bGeo = new THREE.DodecahedronGeometry(0.78, 0);
      bGeo.scale(1.25, 0.72, 1.15);
      bGeo.translate(0, 0.45, 0);
      const bMat = new THREE.MeshStandardMaterial({ color: 0x243f29, roughness: 0.95 });
      this.materials.push(bMat);
      const bInst = new THREE.InstancedMesh(bGeo, bMat, bushCoords.length);
      bushCoords.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, (i * 2.1) % 6.28, 0);
        dummy.scale.setScalar(p.sc);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
      });
      bInst.instanceMatrix.needsUpdate = true;
      this.group.add(bInst);
      this.instancedMeshes.push(bInst);
      this.geometries.push(bGeo);
    }

    if (dumpsterCoords.length > 0) {
      const dGeo = new THREE.BoxGeometry(1.5, 1.15, 0.95);
      dGeo.translate(0, 0.58, 0);
      const dMat = new THREE.MeshStandardMaterial({ color: 0x2b4536, roughness: 0.78, metalness: 0.3 });
      this.materials.push(dMat);
      const dInst = new THREE.InstancedMesh(dGeo, dMat, dumpsterCoords.length);
      dumpsterCoords.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        dInst.setMatrixAt(i, dummy.matrix);
        collision.addBox(`dumpster_${i}`, p.x - 0.85, p.x + 0.85, p.y, p.y + 1.3, p.z - 0.85, p.z + 0.85, 'exterior');
      });
      dInst.instanceMatrix.needsUpdate = true;
      this.group.add(dInst);
      this.instancedMeshes.push(dInst);
      this.geometries.push(dGeo);
    }
    void palette;
  }

  public update(timeSec: number): void {
    const blink = Math.sin(timeSec * 4.2) > 0.1;
    for (const m of this.hazardBeaconMats) {
      m.color.setHex(blink ? 0xff941a : 0x3b220a);
    }
    for (let i = 0; i < this.barrelFireMats.length; i++) {
      const flick = Math.sin(timeSec * 14 + i * 2.3) * 0.5 + 0.5;
      this.barrelFireMats[i].color.setHex(flick > 0.45 ? 0xff7b24 : 0xd93814);
    }
  }

  public setVolumetricOpacity(opacity: number): void {
    this.coneMat.uniforms.uOpacity.value = opacity;
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    for (const im of this.instancedMeshes) im.dispose();
    this.geometries = [];
    this.materials = [];
    this.textures = [];
    this.instancedMeshes = [];
  }
}

function buildCatenaryCable(a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry | null {
  const segs = 6;
  const dist = a.distanceTo(b);
  const sag = Math.min(1.4, dist * 0.032);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, 0.025, 3, false);
}

function createStreetPlateTexture(streetName: string): THREE.CanvasTexture {
  return createSignTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0d3f85';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2f4f8';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = streetName.length > 26 ? 30 : streetName.length > 18 ? 36 : 42;
    ctx.font = `700 ${fontSize}px Bahnschrift, "Segoe UI", Arial, sans-serif`;
    ctx.fillText(streetName.toUpperCase(), w / 2, h / 2 + 2, w - 48);
  });
}

function createLocalityEntryTexture(): THREE.CanvasTexture {
  return createSignTexture(768, 360, (ctx, w, h) => {
    ctx.fillStyle = '#f2f4f8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#151b26';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    // Blue top header band (Romanian Ilfov style)
    ctx.fillStyle = '#0f4c9c';
    ctx.fillRect(20, 20, w - 40, 110);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(`JUDETUL ILFOV · ${RO.SIGNS.DN3_SHIELD}`, w / 2, 76);

    ctx.fillStyle = '#141923';
    ctx.font = '800 92px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(RO.SIGNS.ENTRY_TOP, w / 2, 212);

    ctx.fillStyle = '#0f4c9c';
    ctx.font = '700 40px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(RO.SIGNS.ENTRY_SUB, w / 2, 296);
  });
}

function createLocalityExitTexture(): THREE.CanvasTexture {
  return createSignTexture(768, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f4f6f9';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#141923';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.fillStyle = '#141923';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 104px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(RO.SIGNS.EXIT_NAME, w / 2, h / 2 + 4);

    // Classic Romanian red diagonal slash
    ctx.strokeStyle = '#d62828';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(42, h - 38);
    ctx.lineTo(w - 42, 38);
    ctx.stroke();
  });
}

function createDirectionalBoardTexture(lines: string[]): THREE.CanvasTexture {
  return createSignTexture(768, 360, (ctx, w, h) => {
    ctx.fillStyle = '#0e5a3b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f6f9';
    ctx.lineWidth = 12;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const step = (h - 60) / Math.max(1, lines.length);
    lines.forEach((line, idx) => {
      ctx.font = '700 40px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText(line, 44, 48 + step * idx + step * 0.45, w - 88);
    });
  });
}

function createSpeedAndDn3Texture(): THREE.CanvasTexture {
  return createSignTexture(320, 440, (ctx, w, h) => {
    ctx.fillStyle = '#202630';
    ctx.fillRect(0, 0, w, h);
    // Speed limit 50 circle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, 130, 102, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d62828';
    ctx.lineWidth = 24;
    ctx.stroke();
    ctx.fillStyle = '#141923';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 102px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(RO.SIGNS.SPEED_50, w / 2, 136);

    // Red Romanian DN3 shield below
    ctx.fillStyle = '#c92a2a';
    ctx.fillRect(48, 270, w - 96, 120);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(56, 278, w - 112, 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 64px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText(RO.SIGNS.DN3_SHIELD, w / 2, 332);
  });
}

function createSaintAndrewCrossTexture(): THREE.CanvasTexture {
  return createSignTexture(360, 360, (ctx, w, h) => {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f6f9';
    ctx.lineWidth = 52;
    ctx.beginPath();
    ctx.moveTo(45, 45);
    ctx.lineTo(w - 45, h - 45);
    ctx.moveTo(w - 45, 45);
    ctx.lineTo(45, h - 45);
    ctx.stroke();

    ctx.strokeStyle = '#d62828';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(58, 58);
    ctx.lineTo(w - 58, h - 58);
    ctx.moveTo(w - 58, 58);
    ctx.lineTo(58, h - 58);
    ctx.stroke();
  });
}
