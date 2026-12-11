import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { StreetlightPool } from '../core/Pools';
import type { BranestiGIS, LandmarkId } from '../gis/BranestiGIS';
import { createSignTexture, type StylizedPalette } from '../materials/StylizedPalette';
import type { CollisionSystem } from './CollisionSystem';

export interface LandmarkDoorPortal {
  interiorId: string;
  labelRo: string;
  exteriorX: number;
  exteriorY: number;
  exteriorZ: number;
  returnYaw: number;
  lockedInitially?: boolean;
}

export interface WorldClueSpot {
  clueId: string;
  x: number;
  y: number;
  z: number;
  layer: 'exterior' | 'interior';
  interiorId?: string;
  requiresIR?: boolean;
  requiresPhoto?: boolean;
  labelRo: string;
  mesh?: THREE.Object3D;
}

/**
 * Hand-crafted builds for all 7 iconic Branesti landmarks + Postul de Police, Church, sewer outfall.
 */
export class LandmarksBuilder {
  public readonly group = new THREE.Group();
  public readonly doorPortals: LandmarkDoorPortal[] = [];
  public readonly clueSpots: WorldClueSpot[] = [];
  public readonly carSpawn: { x: number; y: number; z: number; rotY: number };
  public readonly playerSpawn: { x: number; y: number; z: number; yaw: number };
  public readonly crossingBarriers: THREE.Object3D[] = [];
  public readonly crossingRedLamps: THREE.MeshBasicMaterial[] = [];
  public readonly irInscriptionMat: THREE.MeshBasicMaterial;
  public readonly shopNeonMat: THREE.MeshBasicMaterial;
  public readonly busTimetableMat: THREE.MeshBasicMaterial;
  public readonly landmarkTargets: { id: LandmarkId; nameRo: string; pos: THREE.Vector3 }[] = [];

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private flags: THREE.Mesh[] = [];
  private swayingLamps: THREE.Object3D[] = [];

  constructor(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ) {
    this.group.name = 'BranestiLandmarks';

    this.irInscriptionMat = new THREE.MeshBasicMaterial({
      color: PALETTE.irGreen,
      transparent: true,
      opacity: 0.04, // Nearly invisible to naked eye; glows brightly in Camera Night Vision IR
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shopNeonMat = new THREE.MeshBasicMaterial({ color: 0xffd18c });
    this.busTimetableMat = new THREE.MeshBasicMaterial({ color: 0xa4d4ff });
    this.materials.push(this.irInscriptionMat, this.shopNeonMat, this.busTimetableMat);

    // Build each of the 7 landmarks + extra structures
    const parc = this.buildParculBranesti(gis, palette, lightPool, collision);
    this.carSpawn = parc.carSpawn;
    this.playerSpawn = parc.playerSpawn;

    this.buildZonaLiceelor(gis, palette, lightPool, collision);
    this.buildPrimaria(gis, palette, lightPool, collision);
    this.buildMagazinMixtAndStation(gis, palette, lightPool, collision);
    this.buildHaltaBranestiSat(gis, palette, lightPool, collision);
    this.buildPodulPustnicu(gis, palette, lightPool, collision);
    this.buildCantonulSilvic(gis, palette, lightPool, collision);
    this.buildPostulDePolitie(gis, palette, lightPool, collision);
    this.buildBiserica(gis, palette, collision);
    this.buildGuraDeEvacuare(gis, palette, collision);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private makeSignBoard(
    text: string,
    subtext: string | null,
    bg: string,
    fg: string,
    w: number,
    h: number,
    emissive = false
  ): THREE.Mesh {
    const tex = createSignTexture(512, 160, (ctx, cw, ch) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, cw - 16, ch - 16);
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = subtext ? '800 40px Bahnschrift, "Segoe UI", sans-serif' : '800 44px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText(text, cw / 2, subtext ? ch * 0.38 : ch * 0.5, cw - 36);
      if (subtext) {
        ctx.font = '600 28px Bahnschrift, "Segoe UI", sans-serif';
        ctx.fillText(subtext, cw / 2, ch * 0.72, cw - 36);
      }
    });
    this.textures.push(tex);
    const mat = emissive
      ? this.trackMat(new THREE.MeshBasicMaterial({ map: tex }))
      : this.trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
    return new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, 0.12)), mat);
  }

  // 1. Park Branesti - base camp & hatchback IF 07 BRN hub
  private buildParculBranesti(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): {
    carSpawn: { x: number; y: number; z: number; rotY: number };
    playerSpawn: { x: number; y: number; z: number; yaw: number };
  } {
    const lm = gis.getLandmark('parc');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    this.group.add(g);
    this.landmarkTargets.push({ id: 'parc', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 2, lm.z) });

    // Paved brick plaza & cross alleys
    const brickMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c6a5c, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    const plaza = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(12, 12.4, 0.24, 16)), brickMat);
    plaza.position.y = 0.08;
    plaza.receiveShadow = true;
    g.add(plaza);

    const alleyA = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 0.18, 3.6)), brickMat);
    alleyA.position.y = 0.06;
    alleyA.receiveShadow = true;
    const alleyB = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.6, 0.18, 36)), brickMat);
    alleyB.position.y = 0.06;
    alleyB.receiveShadow = true;
    g.add(alleyA, alleyB);

    // Central stone gazebo / pavilion
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xadb2b8, roughness: 0.9 }));
    const plinth = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.4, 4.8, 0.45, 8)), stoneMat);
    plinth.position.y = 0.3;
    plinth.receiveShadow = true;
    g.add(plinth);
    const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 3.3, 6));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(pillarGeo, stoneMat);
      p.position.set(Math.cos(a) * 3.6, 2.0, Math.sin(a) * 3.6);
      p.castShadow = true;
      g.add(p);
    }
    const gazeboRoof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(5.1, 1.8, 8)), palette.roofTileMat);
    gazeboRoof.position.y = 4.55;
    gazeboRoof.castShadow = true;
    g.add(gazeboRoof);
    collision.addCylinder('parc_gazebo', lm.x, lm.z, 1.1, gy, gy + 4, 'exterior');

    // Park sign mounted on two dark-steel posts (firmly grounded)
    const sign = this.makeSignBoard('PARCUL BRĂNEȘTI', 'CENTRU · ILFOV', '#1b4735', '#f2f4f8', 3.0, 0.95);
    sign.position.set(0, 2.25, 16);
    const signPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 6));
    const signPostL = new THREE.Mesh(signPostGeo, palette.metalGateMat);
    signPostL.position.set(-1.1, 1.15, 16);
    const signPostR = new THREE.Mesh(signPostGeo, palette.metalGateMat);
    signPostR.position.set(1.1, 1.15, 16);
    g.add(sign, signPostL, signPostR);

    // Wooden-slat park benches & warm park lamps
    const benchGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 0.48, 0.62));
    const lampPoleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 6));
    const lampGlobeGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 8, 6));

    const parkOffsets: [number, number][] = [
      [-9, 9],
      [9, 9],
      [-9, -9],
      [9, -9],
      [0, 15],
      [15, 0],
    ];
    parkOffsets.forEach(([ox, oz], idx) => {
      const bench = new THREE.Mesh(benchGeo, palette.woodMat);
      bench.position.set(ox * 0.72, 0.42, oz * 0.72);
      bench.rotation.y = Math.atan2(-ox, -oz);
      bench.castShadow = true;
      g.add(bench);

      const pole = new THREE.Mesh(lampPoleGeo, palette.metalGateMat);
      pole.position.set(ox, 1.9, oz);
      const globe = new THREE.Mesh(lampGlobeGeo, palette.sodiumBulbMat);
      globe.position.set(ox, 3.9, oz);
      g.add(pole, globe);

      lightPool.registerLamp({
        x: lm.x + ox,
        y: gy + 3.9,
        z: lm.z + oz,
        baseIntensity: 24,
        color: PALETTE.sodiumLamp,
        distance: 26,
        flickerPhase: idx * 0.9,
        isParkLamp: true,
      });
    });

    // Free-roam fallback bench clue #4 (also available in Postul de Police)
    const carX = lm.x + 10.5;
    const carZ = lm.z + 14.5;
    const carY = gis.elevation.getHeight(carX, carZ);
    const playerX = lm.x + 3.8;
    const playerZ = lm.z + 13.8;
    const playerY = gis.elevation.getHeight(playerX, playerZ);
    // Aim player directly toward Tanasescu David (lm.x + 1.2, lm.z + 9.2) & the glowing Park Gazebo on frame 1
    const spawnYaw = Math.atan2(-(lm.x + 1.2 - playerX), -(lm.z + 9.2 - playerZ));

    return {
      carSpawn: { x: carX, y: carY, z: carZ, rotY: Math.PI * 0.44 },
      playerSpawn: { x: playerX, y: playerY, z: playerZ, yaw: spawnYaw },
    };
  }

  // 2. High school district - Colegiul Silvic "Theodor Pietraru" & Liceul "Cezar Nicolau"
  private buildZonaLiceelor(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('licee');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'licee', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 5, lm.z) });

    // Multi-story main school building (Colegiul Silvic)
    const main = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 10.5, 13)), palette.stuccoMats[0]);
    main.position.set(0, 5.25, -4);
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(29.2, 0.9, 14.2)), palette.roofSlateMat);
    roof.position.set(0, 10.95, -4);
    g.add(roof);

    // Entrance awning & steps
    const awning = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 0.35, 3.2)), palette.metalGateMat);
    awning.position.set(0, 3.6, 3.9);
    g.add(awning);

    // Window grid (dark - evacuated school)
    const winGeo = this.trackGeo(new THREE.BoxGeometry(1.7, 1.8, 0.12));
    for (let floor = 0; floor < 3; floor++) {
      for (let col = -5; col <= 5; col++) {
        if (floor === 0 && Math.abs(col) <= 1) continue;
        const w = new THREE.Mesh(winGeo, palette.windowDarkMat);
        w.position.set(col * 2.3, 2.3 + floor * 3.0, 2.58);
        g.add(w);
      }
    }

    // Bold campus signage
    const mainSign = this.makeSignBoard(RO.SIGNS.ZONA_LICEELOR, RO.SIGNS.COLEGIUL_SILVIC, '#1b3556', '#f2f4f8', 9.2, 1.75);
    mainSign.position.set(0, 4.9, 2.7);
    g.add(mainSign);

    const gateSign = this.makeSignBoard(RO.SIGNS.LICEUL_CEZAR, 'CAMPUS EVACUAT', '#24303e', '#e8ecf1', 5.2, 1.1);
    gateSign.position.set(-10, 2.6, 13);
    g.add(gateSign);

    // Painted outdoor sports court in yard
    const courtMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x385e54, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    const court = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(18, 10)), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(4, 0.14, 12.5);
    g.add(court);

    // Entrance lamp
    lightPool.registerLamp({
      x: lm.x,
      y: gy + 3.4,
      z: lm.z + 4.8,
      baseIntensity: 18,
      color: PALETTE.shopFluorescent,
      distance: 22,
      flickerPhase: 2.1,
    });

    collision.addBox('lm_licee_main', lm.x - 14.5, lm.x + 14.5, gy - 1, gy + 11, lm.z - 11, lm.z + 3, 'exterior');

    const doorLocal = new THREE.Vector3(0, 0, 3.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.doorPortals.push({
      interiorId: 'licee_hall',
      labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${RO.ZONES.LICEU}`,
      exteriorX: lm.x + doorLocal.x,
      exteriorY: gy,
      exteriorZ: lm.z + doorLocal.z,
      returnYaw: lm.rotY,
    });
  }

  // 3. Primaria Branesti & CENTRUL CIVIC (DN3) - Clue 1 on Avizier Primaria
  private buildPrimaria(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('primarie');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'primarie', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 4.5, lm.z) });

    // Institutional symmetrical facade with crisp pitched roof & architectural windows
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(24, 8.8, 12)), palette.stuccoMats[3]);
    body.position.set(0, 4.4, -3);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Clean symmetric stepped hip roof (no non-uniform rotation shear)
    const eaveBand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(25.2, 0.55, 13.2)), palette.roofTileMat);
    eaveBand.position.set(0, 9.05, -3);
    const upperRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(21.4, 1.35, 9.6)), palette.roofTileMat);
    upperRoof.position.set(0, 9.95, -3);
    const roofRidge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16.5, 0.9, 5.4)), palette.roofTileMat);
    roofRidge.position.set(0, 10.9, -3);
    g.add(eaveBand, upperRoof, roofRidge);

    // Institutional symmetrical windows on front facade
    const primWinGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 2.0, 0.14));
    for (const wy of [2.6, 5.4]) {
      for (const wx of [-9.0, -5.8, 5.8, 9.0]) {
        const wMesh = new THREE.Mesh(primWinGeo, wy > 4 ? palette.windowLitMat : palette.windowDarkMat);
        wMesh.position.set(wx, wy, 3.04);
        g.add(wMesh);
      }
    }

    // Entrance steps & classical porch pillars
    const steps = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.0, 0.6, 2.8)), palette.plinthMat);
    steps.position.set(0, 0.3, 4.2);
    g.add(steps);
    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.2, 8));
    for (const cx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(colGeo, palette.policeWhiteMat);
      col.position.set(cx, 2.7, 4.2);
      g.add(col);
    }
    const portico = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.4, 0.45, 2.6)), palette.policeWhiteMat);
    portico.position.set(0, 4.85, 4.1);
    g.add(portico);

    const sign = this.makeSignBoard(RO.SIGNS.PRIMARIA, 'JUDEȚUL ILFOV · CENTRUL CIVIC', '#0f3d7a', '#ffffff', 8.4, 1.55);
    sign.position.set(0, 6.9, 3.12);
    g.add(sign);

    // Waving Romanian tricolor flagpoles (blue, yellow, red bands)
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 7.2, 6));
    const flagTex = createSignTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#002b7f';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#fcd116';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect((2 * w) / 3, 0, w / 3, h);
    });
    this.textures.push(flagTex);
    const flagMat = this.trackMat(new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
    for (const fx of [-6.8, 6.8]) {
      const p = new THREE.Mesh(poleGeo, palette.metalGateMat);
      p.position.set(fx, 3.6, 5.2);
      g.add(p);
      const flag = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.8, 1.1, 4, 2)), flagMat);
      flag.position.set(fx + 0.95, 6.5, 5.2);
      g.add(flag);
      this.flags.push(flag);
    }

    // Illuminated glass notice board: AVIZIER Primaria (Clue 1)
    const avizier = this.makeSignBoard(
      RO.SIGNS.AVIZIER,
      'ORDIN CARANTINĂ NR. 14 · CICLU 7 ZILE',
      '#1e2633',
      '#ffe5a3',
      2.6,
      1.65,
      true
    );
    avizier.position.set(5.4, 2.0, 4.4);
    g.add(avizier);

    const avizierWorld = new THREE.Vector3(5.4, 1.6, 4.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.clueSpots.push({
      clueId: 'clue_1',
      x: lm.x + avizierWorld.x,
      y: gy + 1.6,
      z: lm.z + avizierWorld.z,
      layer: 'exterior',
      labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_1.title}`,
      mesh: avizier,
    });

    // Town-hall siren mast on roof
    const siren = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.45, 0.25, 0.7, 8)), palette.metalGateMat);
    siren.position.set(0, 11.4, -3);
    g.add(siren);

    lightPool.registerLamp({
      x: lm.x + avizierWorld.x,
      y: gy + 3.6,
      z: lm.z + avizierWorld.z,
      baseIntensity: 26,
      color: PALETTE.sodiumLamp,
      distance: 28,
      flickerPhase: 0.4,
    });

    collision.addBox('lm_primarie_main', lm.x - 12.2, lm.x + 12.2, gy - 1, gy + 10, lm.z - 9.2, lm.z + 3.2, 'exterior');

    const doorW = new THREE.Vector3(0, 0, 5.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.doorPortals.push({
      interiorId: 'primarie_hall',
      labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${RO.ZONES.PRIMARIE}`,
      exteriorX: lm.x + doorW.x,
      exteriorY: gy,
      exteriorZ: lm.z + doorW.z,
      returnYaw: lm.rotY,
    });
  }

  // 4. MAGAZIN MIXT "NON-STOP" & STATIA Branesti CENTRU
  private buildMagazinMixtAndStation(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('magazin');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'magazin', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 3, lm.z) });

    // Roadside shop body
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11, 4.1, 7.6)), palette.stuccoMats[1]);
    body.position.set(0, 2.05, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.6, 0.45, 8.2)), palette.roofSlateMat);
    roof.position.set(0, 4.3, 0);
    g.add(roof);

    // Warm fluorescent glowing shop window
    const vitrina = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 2.1, 0.14)), palette.shopFluorescentMat);
    vitrina.position.set(-1.4, 1.85, 3.84);
    g.add(vitrina);

    // Striped awning
    const awningTex = createSignTexture(256, 64, (ctx, w, h) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#a8332a' : '#f2ece1';
        ctx.fillRect((i * w) / 8, 0, w / 8, h);
      }
    });
    this.textures.push(awningTex);
    const awning = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(10.6, 0.2, 1.9)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85 }))
    );
    awning.position.set(0, 3.35, 4.55);
    awning.rotation.x = 0.22;
    g.add(awning);

    // Buzzing neon sign: MAGAZIN MIXT - NON-STOP
    const neon = this.makeSignBoard(RO.SIGNS.MAGAZIN_NEON, 'ALIMENTE · BATERII · APĂ', '#17222e', '#ffe08a', 7.2, 1.1, true);
    neon.position.set(0, 4.15, 3.92);
    g.add(neon);

    // Outdoor drinks cooler box
    const cooler = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 1.9, 0.85)), palette.policeWhiteMat);
    cooler.position.set(4.5, 0.95, 4.15);
    g.add(cooler);

    // Next door: Statia Branesti Centru (glass & metal bus shelter - hiding spot)
    const shelter = new THREE.Group();
    shelter.position.set(9.2, 0, 2.6);
    const shBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.4, 2.5, 0.12)), palette.windowDarkMat);
    shBack.position.set(0, 1.25, -0.8);
    const shRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.7, 0.16, 2.0)), palette.metalGateMat);
    shRoof.position.set(0, 2.55, 0);
    const shBench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 0.42, 0.5)), palette.woodMat);
    shBench.position.set(0, 0.42, -0.35);
    const shSign = this.makeSignBoard(RO.SIGNS.STATIA_CENTRU, 'LINIA R458 · BUCUREȘTI', '#0f4c9c', '#ffffff', 3.2, 0.65);
    shSign.position.set(0, 2.95, 0.85);
    const timetable = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 1.1, 0.08)), this.busTimetableMat);
    timetable.position.set(-1.5, 1.45, -0.7);
    shelter.add(shBack, shRoof, shBench, shSign, timetable);
    g.add(shelter);

    lightPool.registerLamp({
      x: lm.x,
      y: gy + 3.8,
      z: lm.z + 5.2,
      baseIntensity: 30,
      color: PALETTE.shopFluorescent,
      distance: 28,
      flickerPhase: 4.2,
    });

    collision.addBox('lm_magazin', lm.x - 5.8, lm.x + 5.8, gy - 1, gy + 5, lm.z - 4.1, lm.z + 4.1, 'exterior');

    const doorW = new THREE.Vector3(2.8, 0, 4.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.doorPortals.push({
      interiorId: 'magazin_mixt',
      labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${RO.SIGNS.MAGAZIN_NEON}`,
      exteriorX: lm.x + doorW.x,
      exteriorY: gy,
      exteriorZ: lm.z + doorW.z,
      returnYaw: lm.rotY,
    });
  }

  // 5. HALTA Branesti-SAT & CFR LEVEL CROSSING (Clue 5 + animated barriers)
  private buildHaltaBranestiSat(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('halta');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'halta', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 2.8, lm.z) });

    // Concrete halt platform alongside tracks
    const platform = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(34, 0.65, 4.4)), palette.concreteFenceMat);
    platform.position.set(0, 0.32, -5.2);
    platform.receiveShadow = true;
    g.add(platform);

    // Blue-and-white Branesti-SAT passenger shelter
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.5, 3.0, 0.25)), palette.policeWhiteMat);
    backWall.position.set(0, 2.0, -7.2);
    backWall.castShadow = true;
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.0, 0.25, 3.2)), palette.policeNavyMat);
    roof.position.set(0, 3.6, -5.9);
    const sign = this.makeSignBoard(RO.SIGNS.HALTA_BRANESTI, 'CFR · LINIA 800 BUCUREȘTI–CONSTANȚA', '#0d3f85', '#ffffff', 6.8, 1.05);
    sign.position.set(0, 3.65, -4.25);
    g.add(backWall, roof, sign);

    // Station logbook stand (Clue 5)
    const stand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 1.05, 0.65)), palette.woodMat);
    stand.position.set(2.4, 1.15, -6.2);
    g.add(stand);
    const clue5W = new THREE.Vector3(2.4, 1.2, -6.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.clueSpots.push({
      clueId: 'clue_5',
      x: lm.x + clue5W.x,
      y: gy + 1.2,
      z: lm.z + clue5W.z,
      layer: 'exterior',
      labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_5.title}`,
      mesh: stand,
    });

    // Red-and-white CFR crossing barriers + alternating red warning lamps
    const barrierTex = createSignTexture(256, 32, (ctx, w, h) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#d62828' : '#f4f6f9';
        ctx.fillRect((i * w) / 8, 0, w / 8, h);
      }
    });
    this.textures.push(barrierTex);
    const barrierMat = this.trackMat(new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.6 }));

    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.55, 1.4, 0.55)), palette.metalGateMat);
      box.position.set(-18, 0.7, side * 7.2);
      g.add(box);

      const pivot = new THREE.Group();
      pivot.position.set(-18, 1.15, side * 7.2);
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.14, 7.6)), barrierMat);
      arm.position.set(0, 0, -side * 3.8);
      pivot.add(arm);
      // Raised by default during normal daytime
      pivot.rotation.x = side * 1.15;
      g.add(pivot);
      this.crossingBarriers.push(pivot);

      const lampMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b1214 }));
      this.crossingRedLamps.push(lampMat);
      const lampPole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6)), palette.metalGateMat);
      lampPole.position.set(-18, 1.8, side * 7.2);
      const lamp = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), lampMat);
      lamp.position.set(-18, 2.35, side * 7.2);
      g.add(lampPole, lamp);
    }

    lightPool.registerLamp({
      x: lm.x,
      y: gy + 3.4,
      z: lm.z - 5.2,
      baseIntensity: 24,
      color: PALETTE.sodiumLamp,
      distance: 28,
      flickerPhase: 1.5,
    });
    collision.addBox('lm_halta_wall', lm.x - 4.5, lm.x + 4.5, gy, gy + 4, lm.z - 7.8, lm.z - 6.8, 'exterior');
  }

  // 6. Pedestrian bridge over Lake Pustnicu (toward Manastirea Pasarea) - Clue 6 IR under bridge
  private buildPodulPustnicu(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('pod');
    const deckY = CONSTANTS.WORLD.WATER_LEVEL + 2.1; // +0.5 m above water
    const bridgeLength = 56; // Spans cleanly across the compact 0.5x lake channel
    const bridgeWidth = 3.8;

    // Register walkable deck in ElevationModel so player can walk right across Lake Pustnicu
    gis.elevation.registerBridge({
      x: lm.x,
      z: lm.z,
      halfW: bridgeWidth * 0.5,
      halfL: bridgeLength * 0.5,
      rotY: lm.rotY,
      deckY,
    });

    const g = new THREE.Group();
    g.position.set(lm.x, deckY, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'pod', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, deckY + 2, lm.z) });

    // Wooden-plank deck
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(bridgeWidth, 0.24, bridgeLength)), palette.woodMat);
    deck.position.y = -0.12;
    deck.receiveShadow = true;
    deck.castShadow = true;
    g.add(deck);

    // Rusted-steel railings & support piers
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, bridgeLength));
    const pierGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 4.8, 6));
    for (const sx of [-1.78, 1.78]) {
      const topRail = new THREE.Mesh(railGeo, palette.rustSteelMat);
      topRail.position.set(sx, 1.05, 0);
      const midRail = new THREE.Mesh(railGeo, palette.rustSteelMat);
      midRail.position.set(sx, 0.55, 0);
      g.add(topRail, midRail);

      for (let z = -bridgeLength / 2 + 4; z <= bridgeLength / 2 - 4; z += 12) {
        const pier = new THREE.Mesh(pierGeo, palette.rustSteelMat);
        pier.position.set(sx, -2.3, z);
        g.add(pier);
      }
    }

    // Swaying bridge lamps
    for (const z of [-16, 0, 16]) {
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.3, 6)), palette.rustSteelMat);
      post.position.set(1.75, 1.65, z);
      g.add(post);

      const swing = new THREE.Group();
      swing.position.set(1.4, 3.2, z);
      const bulb = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), palette.sodiumBulbMat);
      bulb.position.y = -0.45;
      swing.add(bulb);
      g.add(swing);
      this.swayingLamps.push(swing);

      const wp = new THREE.Vector3(1.4, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
      lightPool.registerLamp({
        x: lm.x + wp.x,
        y: deckY + 2.8,
        z: lm.z + wp.z,
        baseIntensity: 22,
        color: PALETTE.sodiumLamp,
        distance: 24,
        flickerPhase: z * 0.13,
      });
    }

    // Clue 6: IR-only paranormal inscription on the concrete pier/abutment beside the eastern shore of the bridge
    const irTex = createSignTexture(512, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#7dffb0';
      ctx.textAlign = 'center';
      ctx.font = '700 34px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText('GURA DE EVACUARE → SUD LAC', w / 2, 78);
      ctx.font = '700 30px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText('NU PRIVI IELELE FĂRĂ BLIȚ', w / 2, 142);
      ctx.font = '600 24px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText('CICLU 7 ZILE · PUSTNICU', w / 2, 200);
    });
    this.textures.push(irTex);
    this.irInscriptionMat.map = irTex;
    this.irInscriptionMat.needsUpdate = true;

    const irPanel = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.2, 1.6)), this.irInscriptionMat);
    irPanel.position.set(2.2, 0.9, 20);
    irPanel.rotation.y = Math.PI / 2;
    g.add(irPanel);

    const clue6Local = new THREE.Vector3(2.2, 0.9, 20).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.clueSpots.push({
      clueId: 'clue_6',
      x: lm.x + clue6Local.x,
      y: deckY + 0.9,
      z: lm.z + clue6Local.z,
      layer: 'exterior',
      requiresIR: true,
      requiresPhoto: true,
      labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_6.title}`,
      mesh: irPanel,
    });

    // Faint distant Manastirea Pasarea bell tower silhouette across the western trees
    const tower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5, 22, 5)), palette.stuccoMats[0]);
    tower.position.set(0, 9, -140);
    const towerRoof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(4.2, 7, 6)), palette.roofSlateMat);
    towerRoof.position.set(0, 23, -140);
    const towerGlow = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.9, 8, 6)), palette.windowLitMat);
    towerGlow.position.set(0, 17, -137);
    g.add(tower, towerRoof, towerGlow);

    void collision;
  }

  // 7. CANTONUL SILVIC ABANDONAT (Padurea Pustnicu) - Safe base, Corkboard, Cot, Cellar Hatch, Clue 2
  private buildCantonulSilvic(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('canton');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'canton', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 3, lm.z) });

    // Timber forestry cabin
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.6, 3.8, 7.2)), palette.woodMat);
    cabin.position.set(0, 2.2, 0);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    g.add(cabin);

    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.0, 0.6, 7.6)), palette.plinthMat);
    plinth.position.set(0, 0.3, 0);
    g.add(plinth);

    const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(7.2, 2.8, 4)), palette.roofSlateMat);
    roof.position.set(0, 5.5, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.9);
    g.add(roof);

    // Porch & warm creaking lantern
    const porch = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.5, 0.3, 2.4)), palette.woodMat);
    porch.position.set(0, 0.45, 4.7);
    g.add(porch);

    const lantern = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.4, 0.28)), palette.sodiumBulbMat);
    lantern.position.set(1.8, 2.9, 4.9);
    g.add(lantern);

    // Warning sign plank: ACCESUL INTERZIS - Padurea PUSTNICU
    const warn = this.makeSignBoard(RO.SIGNS.CANTON_WARNING, 'CANTONUL SILVIC NR. 4', '#4d1f18', '#f2e4c9', 4.6, 1.05);
    warn.position.set(0, 2.4, 8.8);
    g.add(warn);

    lightPool.registerLamp({
      x: lm.x,
      y: gy + 3.0,
      z: lm.z + 5.0,
      baseIntensity: 24,
      color: PALETTE.sodiumLamp,
      distance: 24,
      flickerPhase: 5.5,
    });

    collision.addBox('lm_canton', lm.x - 5.2, lm.x + 5.2, gy - 1, gy + 5, lm.z - 4.0, lm.z + 4.0, 'exterior');

    const doorW = new THREE.Vector3(0, 0, 5.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.doorPortals.push({
      interiorId: 'canton_silvic',
      labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${RO.ZONES.CANTON}`,
      exteriorX: lm.x + doorW.x,
      exteriorY: gy,
      exteriorZ: lm.z + doorW.z,
      returnYaw: lm.rotY,
    });
  }

  // EXTRA 1: POSTUL DE Police Branesti (Lobby, 2 cells, Evidence Room - Clue 4 + confiscated loot)
  private buildPostulDePolitie(
    gis: BranestiGIS,
    palette: StylizedPalette,
    lightPool: StreetlightPool,
    collision: CollisionSystem
  ): void {
    const lm = gis.getLandmark('politie');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    g.rotation.y = lm.rotY;
    this.group.add(g);
    this.landmarkTargets.push({ id: 'politie', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 3.5, lm.z) });

    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(14, 5.4, 9.5)), palette.policeWhiteMat);
    body.position.set(0, 2.7, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const band = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(14.1, 0.9, 9.6)), palette.policeNavyMat);
    band.position.set(0, 4.4, 0);
    g.add(band);

    const sign = this.makeSignBoard(RO.SIGNS.POLITIE, 'CAMERA DE PROBE · ILFOV', '#1b2a49', '#ffffff', 6.4, 1.15, true);
    sign.position.set(0, 4.45, 4.88);
    g.add(sign);

    lightPool.registerLamp({
      x: lm.x,
      y: gy + 4.2,
      z: lm.z + 5.6,
      baseIntensity: 24,
      color: 0xdbeeff,
      distance: 26,
      flickerPhase: 0.7,
    });

    collision.addBox('lm_politie', lm.x - 7.3, lm.x + 7.3, gy - 1, gy + 6, lm.z - 5.0, lm.z + 5.0, 'exterior');

    const doorW = new THREE.Vector3(0, 0, 5.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), lm.rotY);
    this.doorPortals.push({
      interiorId: 'post_politie',
      labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${RO.ZONES.POLITIE}`,
      exteriorX: lm.x + doorW.x,
      exteriorY: gy,
      exteriorZ: lm.z + doorW.z,
      returnYaw: lm.rotY,
    });
  }

  // EXTRA 2: BISERICA & CIMITIRUL (Strigoi source)
  private buildBiserica(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const lm = gis.getLandmark('biserica');
    const gy = gis.elevation.getHeight(lm.x, lm.z);
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    this.group.add(g);
    this.landmarkTargets.push({ id: 'biserica', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 6, lm.z) });

    const nave = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10, 6.2, 16)), palette.stuccoMats[0]);
    nave.position.set(0, 3.1, 0);
    nave.castShadow = true;
    const dome = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.6, 2.8, 5.5, 8)), palette.stuccoMats[0]);
    dome.position.set(0, 8.6, 0);
    const domeCap = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(3.2, 3.0, 8)), palette.roofSlateMat);
    domeCap.position.set(0, 12.8, 0);
    g.add(nave, dome, domeCap);

    // Cemetery stone crosses beside the church
    const crossV = this.trackGeo(new THREE.BoxGeometry(0.16, 1.35, 0.12));
    const crossH = this.trackGeo(new THREE.BoxGeometry(0.65, 0.16, 0.12));
    for (let i = 0; i < 16; i++) {
      const cx = 10 + (i % 4) * 3.4;
      const cz = -6 + Math.floor(i / 4) * 3.6;
      const v = new THREE.Mesh(crossV, palette.concreteFenceMat);
      v.position.set(cx, 0.68, cz);
      const h = new THREE.Mesh(crossH, palette.concreteFenceMat);
      h.position.set(cx, 0.96, cz);
      g.add(v, h);
    }

    collision.addBox('lm_biserica', lm.x - 5.2, lm.x + 5.2, gy - 1, gy + 8, lm.z - 8.2, lm.z + 8.2, 'exterior');
  }

  // EXTRA 3: GURA DE EVACUARE (Sewer Outfall escape Route B)
  private buildGuraDeEvacuare(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const lm = gis.getLandmark('gura_evacuare');
    const gy = Math.max(CONSTANTS.WORLD.WATER_LEVEL + 0.5, gis.elevation.getHeight(lm.x, lm.z));
    const g = new THREE.Group();
    g.position.set(lm.x, gy, lm.z);
    this.group.add(g);
    this.landmarkTargets.push({ id: 'gura_evacuare', nameRo: lm.nameRo, pos: new THREE.Vector3(lm.x, gy + 1.5, lm.z) });

    const headwall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.5, 4.0, 2.2)), palette.concreteFenceMat);
    headwall.position.set(0, 1.6, 0);
    const pipe = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.4, 1.4, 3.0, 12)), palette.plinthMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0, 1.4, 0.4);
    const grate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 2.6, 0.12)), palette.rustSteelMat);
    grate.position.set(0, 1.4, 1.85);
    const sign = this.makeSignBoard(RO.SIGNS.GURA_EVACUARE, 'ACCES SUBTERAN · RANGĂ', '#3d1919', '#f2e8cf', 4.4, 0.9);
    sign.position.set(0, 3.8, 1.15);
    g.add(headwall, pipe, grate, sign);

    collision.addBox('lm_outfall', lm.x - 3.3, lm.x + 3.3, gy - 1, gy + 4, lm.z - 1.2, lm.z + 1.2, 'exterior');
  }

  public setIrVisibility(irActive: boolean, nightFactor: number): void {
    this.irInscriptionMat.opacity = irActive ? 0.96 : 0.04 + nightFactor * 0.02;
  }

  public setCrossingState(lowered: boolean, timeSec: number): void {
    const target0 = lowered ? 0.02 : 1.15;
    const target1 = lowered ? -0.02 : -1.15;
    if (this.crossingBarriers[0]) {
      this.crossingBarriers[0].rotation.x += (target0 - this.crossingBarriers[0].rotation.x) * 0.08;
    }
    if (this.crossingBarriers[1]) {
      this.crossingBarriers[1].rotation.x += (target1 - this.crossingBarriers[1].rotation.x) * 0.08;
    }
    const blink = Math.floor(timeSec * 3.5) % 2 === 0;
    if (this.crossingRedLamps[0]) {
      this.crossingRedLamps[0].color.setHex(lowered && blink ? PALETTE.strobeRed : 0x3b1214);
    }
    if (this.crossingRedLamps[1]) {
      this.crossingRedLamps[1].color.setHex(lowered && !blink ? PALETTE.strobeRed : 0x3b1214);
    }
  }

  public update(timeSec: number, nightFactor: number): void {
    // Gentle Romanian flag wave
    for (let i = 0; i < this.flags.length; i++) {
      this.flags[i].rotation.y = Math.sin(timeSec * 2.4 + i) * 0.16;
    }
    // Swaying lamps on Bridge Pustnicu
    for (let i = 0; i < this.swayingLamps.length; i++) {
      this.swayingLamps[i].rotation.z = Math.sin(timeSec * 1.45 + i * 1.3) * 0.09;
    }
    // Bus shelter timetable glitches at night
    if (nightFactor > 0.5 && Math.sin(timeSec * 19.0) > 0.88) {
      this.busTimetableMat.color.setHex(0xff5252);
    } else {
      this.busTimetableMat.color.setHex(0xa4d4ff);
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries = [];
    this.materials = [];
    this.textures = [];
  }
}
