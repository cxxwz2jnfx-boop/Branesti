import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import {
  createAsphaltTextures,
  createBarkTextures,
  createCheckeredTileTexture,
  createConcreteFenceTextures,
  createFramedPaintingTexture,
  createHardwoodFloorTextures,
  createLightPoolTexture,
  createPlinthTextures,
  createRomanianRugTexture,
  createRoofTileTextures,
  createSewerBrickTextures,
  createStuccoTextures,
  createTerrainDetailTextures,
  createWallpaperTexture,
  createWindowTexture,
  createWoodPlankTextures,
} from './ProceduralTextures';

/**
 * Detailed procedural PBR material library for Branesti, Ilfov.
 * Combines curated atmospheric color harmony with crisp canvas-generated albedo + bumpMap textures
 * (stucco plaster, ceramic tiles, corrugated slate, framed windows with curtains, cracked asphalt,
 * precast concrete fences, timber planks, furrowed oak bark, damp sewer brickwork & sodium light pools).
 */
export class StylizedPalette {
  public readonly terrainMat: THREE.MeshStandardMaterial;
  public readonly asphaltMat: THREE.MeshStandardMaterial;
  public readonly gravelRoadMat: THREE.MeshStandardMaterial;
  public readonly dirtRoadMat: THREE.MeshStandardMaterial;
  public readonly curbMat: THREE.MeshStandardMaterial;
  public readonly markingMat: THREE.MeshStandardMaterial;
  public readonly crosswalkMat: THREE.MeshStandardMaterial;
  public readonly railBallastMat: THREE.MeshStandardMaterial;
  public readonly railSteelMat: THREE.MeshStandardMaterial;
  public readonly railSleeperMat: THREE.MeshStandardMaterial;

  public readonly stuccoMats: THREE.MeshStandardMaterial[];
  public readonly plinthMat: THREE.MeshStandardMaterial;
  public readonly roofSlateMat: THREE.MeshStandardMaterial;
  public readonly roofTileMat: THREE.MeshStandardMaterial;
  public readonly windowDarkMat: THREE.MeshStandardMaterial;
  public readonly windowLitMat: THREE.MeshStandardMaterial;
  public readonly windowTvMat: THREE.MeshStandardMaterial;
  public readonly concreteFenceMat: THREE.MeshStandardMaterial;
  public readonly metalGateMat: THREE.MeshStandardMaterial;
  public readonly concretePoleMat: THREE.MeshStandardMaterial;
  public readonly powerCableMat: THREE.MeshBasicMaterial;
  public readonly woodMat: THREE.MeshStandardMaterial;
  public readonly rustSteelMat: THREE.MeshStandardMaterial;
  public readonly sewerBrickMat: THREE.MeshStandardMaterial;
  public readonly sodiumBulbMat: THREE.MeshBasicMaterial;
  public readonly sodiumBulbOffMat: THREE.MeshStandardMaterial;
  public readonly lightPoolDecalMat: THREE.MeshBasicMaterial;
  public readonly shopFluorescentMat: THREE.MeshBasicMaterial;
  public readonly policeNavyMat: THREE.MeshStandardMaterial;
  public readonly policeWhiteMat: THREE.MeshStandardMaterial;
  public readonly strobeRedMat: THREE.MeshBasicMaterial;
  public readonly strobeBlueMat: THREE.MeshBasicMaterial;

  public readonly barkMat: THREE.MeshStandardMaterial;
  public readonly foliageMats: THREE.MeshStandardMaterial[];
  public readonly reedMat: THREE.MeshStandardMaterial;

  // Rich shared interior decor materials (no per-room duplication -> 100 FPS)
  public readonly interiorParquetMat: THREE.MeshStandardMaterial;
  public readonly interiorTileMat: THREE.MeshStandardMaterial;
  public readonly interiorWallpaperWarmMat: THREE.MeshStandardMaterial;
  public readonly interiorWallpaperCoolMat: THREE.MeshStandardMaterial;
  public readonly interiorRugMat: THREE.MeshStandardMaterial;
  public readonly interiorPaintingMat: THREE.MeshStandardMaterial;
  public readonly interiorCurtainMat: THREE.MeshStandardMaterial;
  public readonly interiorTvGlowMat: THREE.MeshStandardMaterial;

  private grassCL1 = new THREE.Color(PALETTE.grassCL1);
  private grassCL6 = new THREE.Color(PALETTE.grassCL6);
  private allMaterials: THREE.Material[] = [];
  private allTextures: THREE.Texture[] = [];

  constructor() {
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.allMaterials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      this.allTextures.push(t);
      return t;
    };

    const terrainPair = createTerrainDetailTextures();
    trackTex(terrainPair.map);
    trackTex(terrainPair.bumpMap);

    this.terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: terrainPair.map,
        bumpMap: terrainPair.bumpMap,
        bumpScale: 0.14,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    const asphaltPair = createAsphaltTextures();
    trackTex(asphaltPair.map);
    trackTex(asphaltPair.bumpMap);

    this.asphaltMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa2ad,
        map: asphaltPair.map,
        bumpMap: asphaltPair.bumpMap,
        bumpScale: 0.14,
        roughness: 0.56, // Authentic matte damp asphalt (roughness >= 0.45, zero plastic mirror glare)
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      })
    );

    this.gravelRoadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.gravel,
        map: terrainPair.map,
        bumpMap: terrainPair.bumpMap,
        bumpScale: 0.12,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    this.dirtRoadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.forestDirt,
        map: terrainPair.map,
        bumpMap: terrainPair.bumpMap,
        bumpScale: 0.14,
        roughness: 0.97,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const plinthPair = createPlinthTextures();
    trackTex(plinthPair.map);
    trackTex(plinthPair.bumpMap);

    this.curbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.curb,
        bumpMap: plinthPair.bumpMap,
        bumpScale: 0.05,
        roughness: 0.9,
        metalness: 0.0,
      })
    );

    this.markingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.roadMarkings,
        roughness: 0.82,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -4,
      })
    );

    this.crosswalkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.roadMarkings,
        roughness: 0.82,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -5,
      })
    );

    this.railBallastMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x76726a,
        map: terrainPair.map,
        bumpMap: terrainPair.bumpMap,
        bumpScale: 0.18,
        roughness: 0.97,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    this.railSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6f757e,
        roughness: 0.36,
        metalness: 0.8,
      })
    );

    const woodPair = createWoodPlankTextures(PALETTE.woodTimber);
    trackTex(woodPair.map);
    trackTex(woodPair.bumpMap);

    this.railSleeperMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x635042,
        map: woodPair.map,
        bumpMap: woodPair.bumpMap,
        bumpScale: 0.08,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    // 5 rich weathered Romanian stucco materials with real plaster grain, bumpMaps & DoubleSide (zero missing walls)
    this.stuccoMats = PALETTE.stuccoWalls.map((hex, idx) => {
      const pair = createStuccoTextures(hex, 100 + idx * 37);
      trackTex(pair.map);
      trackTex(pair.bumpMap);
      return trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf2eee8,
          map: pair.map,
          bumpMap: pair.bumpMap,
          bumpScale: 0.14,
          roughness: 0.88,
          metalness: 0.0,
          side: THREE.DoubleSide,
        })
      );
    });

    this.plinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc5ccd4,
        map: plinthPair.map,
        bumpMap: plinthPair.bumpMap,
        bumpScale: 0.12,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );

    const slatePair = createRoofTileTextures(PALETTE.roofSlate, true);
    trackTex(slatePair.map);
    trackTex(slatePair.bumpMap);
    this.roofSlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6ecf5,
        map: slatePair.map,
        bumpMap: slatePair.bumpMap,
        bumpScale: 0.15,
        roughness: 0.56,
        metalness: 0.24,
        side: THREE.DoubleSide,
      })
    );

    const tilePair = createRoofTileTextures(PALETTE.roofTile, false);
    trackTex(tilePair.map);
    trackTex(tilePair.bumpMap);
    this.roofTileMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4ebe6,
        map: tilePair.map,
        bumpMap: tilePair.bumpMap,
        bumpScale: 0.18,
        roughness: 0.74,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );

    // Architectural framed window textures (frames, mullions, curtains, sill & reflective glass)
    const darkWinTex = trackTex(createWindowTexture('dark'));
    const litWinTex = trackTex(createWindowTexture('lit'));
    const tvWinTex = trackTex(createWindowTexture('tv'));

    this.windowDarkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: darkWinTex,
        roughness: 0.16,
        metalness: 0.34,
        side: THREE.DoubleSide,
      })
    );

    this.windowLitMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: litWinTex,
        emissive: PALETTE.windowLit,
        emissiveMap: litWinTex,
        emissiveIntensity: 1.25,
        roughness: 0.32,
        side: THREE.DoubleSide,
      })
    );

    this.windowTvMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tvWinTex,
        emissive: PALETTE.windowTvBlue,
        emissiveMap: tvWinTex,
        emissiveIntensity: 0.85,
        roughness: 0.32,
        side: THREE.DoubleSide,
      })
    );

    const fencePair = createConcreteFenceTextures();
    trackTex(fencePair.map);
    trackTex(fencePair.bumpMap);
    this.concreteFenceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8edf2,
        map: fencePair.map,
        bumpMap: fencePair.bumpMap,
        bumpScale: 0.12,
        roughness: 0.92,
        metalness: 0.0,
      })
    );

    this.metalGateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.metalGate,
        roughness: 0.62,
        metalness: 0.42,
      })
    );

    this.concretePoleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca2aa,
        bumpMap: plinthPair.bumpMap,
        bumpScale: 0.06,
        roughness: 0.92,
        metalness: 0.0,
      })
    );

    this.powerCableMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x111318,
      })
    );

    this.woodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0e4d8,
        map: woodPair.map,
        bumpMap: woodPair.bumpMap,
        bumpScale: 0.14,
        roughness: 0.88,
        metalness: 0.0,
      })
    );

    this.rustSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.rustSteel,
        bumpMap: plinthPair.bumpMap,
        bumpScale: 0.1,
        roughness: 0.78,
        metalness: 0.42,
      })
    );

    const brickPair = createSewerBrickTextures();
    trackTex(brickPair.map);
    trackTex(brickPair.bumpMap);
    this.sewerBrickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8cfc8,
        map: brickPair.map,
        bumpMap: brickPair.bumpMap,
        bumpScale: 0.18,
        roughness: 0.82,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );

    this.sodiumBulbMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: PALETTE.sodiumLamp,
      })
    );

    this.sodiumBulbOffMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x454952,
        roughness: 0.6,
      })
    );

    const poolTex = trackTex(createLightPoolTexture());
    this.lightPoolDecalMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      })
    );

    this.shopFluorescentMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: PALETTE.shopFluorescent,
      })
    );

    this.policeNavyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.policeNavy,
        roughness: 0.48,
        metalness: 0.2,
      })
    );

    this.policeWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.policeWhite,
        roughness: 0.42,
        metalness: 0.14,
      })
    );

    this.strobeRedMat = trackMat(new THREE.MeshBasicMaterial({ color: PALETTE.strobeRed }));
    this.strobeBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: PALETTE.strobeBlue }));

    const barkPair = createBarkTextures();
    trackTex(barkPair.map);
    trackTex(barkPair.bumpMap);
    this.barkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6ddd4,
        map: barkPair.map,
        bumpMap: barkPair.bumpMap,
        bumpScale: 0.18,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    this.foliageMats = [PALETTE.foliageDark, PALETTE.foliageMid, PALETTE.foliageLight].map((hex) =>
      trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.9,
          metalness: 0.0,
        })
      )
    );

    this.reedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f472e,
        roughness: 0.94,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );

    const parquetPair = createHardwoodFloorTextures();
    trackTex(parquetPair.map);
    trackTex(parquetPair.bumpMap);
    this.interiorParquetMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: parquetPair.map,
        bumpMap: parquetPair.bumpMap,
        bumpScale: 0.06,
        roughness: 0.52,
        metalness: 0.06,
      })
    );

    const tileTex = trackTex(createCheckeredTileTexture());
    this.interiorTileMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tileTex,
        roughness: 0.44,
        metalness: 0.08,
      })
    );

    const wpWarm = trackTex(createWallpaperTexture(0xc7baa2, 0xb6a68b));
    this.interiorWallpaperWarmMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: wpWarm, roughness: 0.92 })
    );
    const wpCool = trackTex(createWallpaperTexture(0xb2bec2, 0xa0aeb5));
    this.interiorWallpaperCoolMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: wpCool, roughness: 0.92 })
    );

    const rugTex = trackTex(createRomanianRugTexture());
    this.interiorRugMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: rugTex, roughness: 0.95 })
    );

    const paintTex = trackTex(createFramedPaintingTexture());
    this.interiorPaintingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: paintTex, roughness: 0.72 })
    );

    this.interiorCurtainMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6f2c33, roughness: 0.94 })
    );

    this.interiorTvGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6ec3ff,
        emissive: 0x4ca8f5,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
  }

  public updateDreadAndNight(dread: number, nightFactor: number, blackout: boolean): void {
    const tint = new THREE.Color().lerpColors(new THREE.Color(0xffffff), new THREE.Color(0xbcc8c4), dread * 0.65);
    this.terrainMat.color.copy(tint);

    const winIntensity = blackout ? 0 : nightFactor * 1.65;
    this.windowLitMat.emissiveIntensity = winIntensity;
    this.windowTvMat.emissiveIntensity = blackout ? 0 : nightFactor * 1.1;

    if (blackout || nightFactor < 0.05) {
      this.sodiumBulbMat.color.setHex(0x3a3e46);
      this.lightPoolDecalMat.opacity = 0;
    } else {
      this.sodiumBulbMat.color.setHex(PALETTE.sodiumLamp);
      this.lightPoolDecalMat.opacity = nightFactor * 0.84;
    }
  }

  public getGrassColor(dread = 0): THREE.Color {
    return new THREE.Color().lerpColors(this.grassCL1, this.grassCL6, dread);
  }

  public dispose(): void {
    for (const m of this.allMaterials) m.dispose();
    for (const t of this.allTextures) t.dispose();
    this.allMaterials = [];
    this.allTextures = [];
  }
}

/**
 * Helper to generate crisp stylized Romanian canvas textures (signs, plates, notices).
 */
export function createSignTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
