import * as THREE from 'three';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import { createSignTexture, type StylizedPalette } from '../materials/StylizedPalette';
import type { CollisionSystem } from './CollisionSystem';
import { SAFE_HOUSE_STORIES, type SafeHouseStory } from './InteriorStories';

export type InteriorArchetype =
  | 'casa_a'
  | 'casa_b'
  | 'garaj'
  | 'magazin'
  | 'licee'
  | 'primarie'
  | 'politie'
  | 'canton';

export interface WardOpeningNode {
  id: string;
  x: number;
  y: number;
  z: number;
  wardedVisual: THREE.Mesh;
  silhouetteBillboard: THREE.Mesh;
}

export interface BuiltInteriorCell {
  id: string;
  archetype: InteriorArchetype;
  titleRo: string;
  isSafeHouse: boolean;
  group: THREE.Group;
  originX: number;
  originY: number;
  originZ: number;
  spawnPos: THREE.Vector3;
  exitDoorPos: THREE.Vector3;
  wardOpenings: WardOpeningNode[];
  restSpotPos?: THREE.Vector3;
  vaultPos?: THREE.Vector3;
  lightSwitchPos?: THREE.Vector3;
  lampOn: boolean;
  lampShadeMat?: THREE.MeshBasicMaterial;
  lampOnColor: number;
  hideSpotPos?: THREE.Vector3;
  storyNote?: { pos: THREE.Vector3; story: SafeHouseStory };
  armoryPos?: THREE.Vector3;
  boardPos?: THREE.Vector3;
  cellarHatchPos?: THREE.Vector3;
  cluePos?: { clueId: string; pos: THREE.Vector3; labelRo: string };
  evidenceBagPos?: THREE.Vector3;
  lootSpots: THREE.Vector3[];
  dispose: () => void;
}

/**
 * Modular portal interior builder.
 * Places every enterable room cleanly at y = -1000 in its own slot so OSM footprints never suffer Z-fighting or clipping.
 */
export class InteriorKit {
  public static buildCell(
    id: string,
    archetype: InteriorArchetype,
    titleRo: string,
    isSafeHouse: boolean,
    slotIndex: number,
    wardOpeningCount: number,
    palette: StylizedPalette,
    collision: CollisionSystem
  ): BuiltInteriorCell {
    const originX = (slotIndex % 8) * 60 - 210;
    const originY = -1000;
    const originZ = Math.floor(slotIndex / 8) * 60 - 120;

    const group = new THREE.Group();
    group.name = `Interior_${id}`;
    group.position.set(originX, originY, originZ);
    group.visible = false;

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    const dims: Record<InteriorArchetype, { w: number; d: number; h: number; wallCol: number; floorCol: number }> = {
      casa_a: { w: 10, d: 8, h: 3.1, wallCol: 0xcfc7b8, floorCol: 0x5c4738 },
      casa_b: { w: 12, d: 9.5, h: 3.2, wallCol: 0xc2c8c4, floorCol: 0x544033 },
      garaj: { w: 8.5, d: 7.5, h: 3.3, wallCol: 0x8b9096, floorCol: 0x4b4f56 },
      magazin: { w: 15, d: 11, h: 3.6, wallCol: 0xd4d0c5, floorCol: 0x7a7d82 },
      licee: { w: 18, d: 10, h: 3.8, wallCol: 0xc7ccd0, floorCol: 0x6b675c },
      primarie: { w: 16, d: 11, h: 4.0, wallCol: 0xd2cec4, floorCol: 0x6e6a64 },
      politie: { w: 15, d: 10, h: 3.5, wallCol: 0xc2cad4, floorCol: 0x595f68 },
      canton: { w: 10, d: 8.5, h: 3.2, wallCol: 0x6a4e38, floorCol: 0x4a3525 },
    };

    const cfg = dims[archetype];
    const hw = cfg.w * 0.5;
    const hd = cfg.d * 0.5;

    const isTiledFloor = archetype === 'magazin' || archetype === 'politie' || archetype === 'primarie' || archetype === 'licee';
    const isHouseOrCanton = archetype === 'casa_a' || archetype === 'casa_b' || archetype === 'canton';
    const wallMat =
      archetype === 'casa_a'
        ? palette.interiorWallpaperWarmMat
        : archetype === 'casa_b'
        ? palette.interiorWallpaperCoolMat
        : track(new THREE.MeshStandardMaterial({ color: cfg.wallCol, roughness: 0.92 }));
    const floorMat = isTiledFloor
      ? palette.interiorTileMat
      : isHouseOrCanton
      ? palette.interiorParquetMat
      : track(new THREE.MeshStandardMaterial({ color: cfg.floorCol, roughness: 0.9 }));
    const ceilMat = track(new THREE.MeshStandardMaterial({ color: isHouseOrCanton ? 0xcac3b6 : 0xb8bcc2, roughness: 0.95 }));

    // Floor & Ceiling (lightweight receiveShadow=false on interiors for zero shadow-map cost & crisp warm light)
    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(cfg.w, 0.2, cfg.d)), floorMat);
    floor.position.y = -0.1;
    const ceil = new THREE.Mesh(track(new THREE.BoxGeometry(cfg.w, 0.2, cfg.d)), ceilMat);
    ceil.position.y = cfg.h + 0.1;
    group.add(floor, ceil);

    // 4 perimeter walls + dark timber baseboard skirting + ceiling beams + collision AABBs
    const t = 0.28;
    const wallSpecs: [number, number, number, number][] = [
      [0, -hd, cfg.w, t], // North wall
      [0, hd, cfg.w, t], // South wall (exit door side)
      [-hw, 0, t, cfg.d], // West wall
      [hw, 0, t, cfg.d], // East wall
    ];
    wallSpecs.forEach(([wx, wz, ww, wd], i) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(ww, cfg.h, wd)), wallMat);
      m.position.set(wx, cfg.h * 0.5, wz);
      group.add(m);

      // Architectural wooden baseboard trim along bottom of every wall
      const isNS = i < 2;
      const base = new THREE.Mesh(
        track(new THREE.BoxGeometry(isNS ? cfg.w - 0.2 : 0.06, 0.16, isNS ? 0.06 : cfg.d - 0.2)),
        palette.woodMat
      );
      base.position.set(
        wx + (i === 2 ? 0.16 : i === 3 ? -0.16 : 0),
        0.08,
        wz + (i === 0 ? 0.16 : i === 1 ? -0.16 : 0)
      );
      group.add(base);

      collision.addBox(
        `int_${id}_w${i}`,
        originX + wx - ww * 0.5,
        originX + wx + ww * 0.5,
        originY - 0.5,
        originY + cfg.h + 0.5,
        originZ + wz - wd * 0.5,
        originZ + wz + wd * 0.5,
        'interior',
        id
      );
    });

    // Exposed wooden ceiling beams for rich cozy depth
    for (let bz = -hd + 1.8; bz <= hd - 1.8; bz += 2.6) {
      const beam = new THREE.Mesh(track(new THREE.BoxGeometry(cfg.w - 0.3, 0.14, 0.16)), palette.woodMat);
      beam.position.set(0, cfg.h - 0.06, bz);
      group.add(beam);
    }

    // Framed exit door + brass handle + welcome mat on South wall
    const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 2.32, 0.12)), palette.woodMat);
    doorFrame.position.set(0, 1.16, hd - 0.15);
    const doorMesh = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 2.18, 0.16)), palette.woodMat);
    doorMesh.position.set(0, 1.1, hd - 0.18);
    const doorHandle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.04, 0.1)),
      track(new THREE.MeshStandardMaterial({ color: 0xd4ad52, metalness: 0.78, roughness: 0.3 }))
    );
    doorHandle.position.set(0.42, 1.04, hd - 0.28);
    const welcomeMat = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.15, 0.03, 0.65)),
      track(new THREE.MeshStandardMaterial({ color: 0x5d452f, roughness: 0.96 }))
    );
    welcomeMat.position.set(0, 0.015, hd - 0.72);
    group.add(doorFrame, doorMesh, doorHandle, welcomeMat);

    // Interior warm ceiling lamp shade + wall light switch beside entrance door
    const mainLightColor =
      archetype === 'magazin' || archetype === 'licee' || archetype === 'politie'
        ? PALETTE.shopFluorescent
        : 0xffc680;
    const lampShadeMat = track(new THREE.MeshBasicMaterial({ color: mainLightColor }));
    const lampShade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.36, 0.18, 8)), lampShadeMat);
    lampShade.position.set(0, cfg.h - 0.12, 0);
    const switchPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.2, 0.04)),
      track(new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.5 }))
    );
    switchPlate.position.set(-0.92, 1.32, hd - 0.16);
    const lightSwitchPos = new THREE.Vector3(originX - 0.92, originY + 1.32, originZ + hd - 0.35);
    group.add(lampShade, switchPlate);

    // Dark windows + wardable openings + exterior-synced silhouette billboards for Safe House sieges
    const wardOpenings: WardOpeningNode[] = [];
    const winSpots: { x: number; z: number; rotY: number }[] = [
      { x: -hw + 0.2, z: -1.2, rotY: Math.PI / 2 },
      { x: hw - 0.2, z: -1.2, rotY: -Math.PI / 2 },
      { x: -2.2, z: -hd + 0.2, rotY: 0 },
      { x: 2.2, z: -hd + 0.2, rotY: 0 },
      { x: -hw + 0.2, z: 1.8, rotY: Math.PI / 2 },
      { x: hw - 0.2, z: 1.8, rotY: -Math.PI / 2 },
    ];
    const openCount = Math.min(winSpots.length, Math.max(2, wardOpeningCount));

    const saltMat = track(new THREE.MeshBasicMaterial({ color: 0xe8e6dc }));
    const silhouetteMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x090b10,
        transparent: true,
        opacity: 0.92,
      })
    );

    for (let i = 0; i < openCount; i++) {
      const ws = winSpots[i];
      const winGroup = new THREE.Group();
      winGroup.position.set(ws.x, 1.65, ws.z);
      winGroup.rotation.y = ws.rotY;

      const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 1.45, 0.1)), palette.windowDarkMat);
      const sill = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.08, 0.22)), palette.woodMat);
      sill.position.set(0, -0.74, 0.07);
      winGroup.add(frame, sill);

      // Cozy draped curtains & rod on every residential / Canton window
      if (isHouseOrCanton) {
        const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 1.9, 6)), palette.metalGateMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, 0.82, 0.12);
        const curGeo = track(new THREE.BoxGeometry(0.32, 1.62, 0.08));
        const curL = new THREE.Mesh(curGeo, palette.interiorCurtainMat);
        curL.position.set(-0.74, 0.02, 0.12);
        const curR = new THREE.Mesh(curGeo, palette.interiorCurtainMat);
        curR.position.set(0.74, 0.02, 0.12);
        winGroup.add(rod, curL, curR);
      }
      group.add(winGroup);

      // Ward visual (line of salt + glowing candle on sill - visible when warded)
      const wardStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.08, 0.26)), saltMat);
      wardStrip.position.set(ws.x, 0.96, ws.z);
      wardStrip.rotation.y = ws.rotY;
      wardStrip.visible = false;
      group.add(wardStrip);

      // Siege silhouette billboard pressing against the dark window glass
      const sil = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 1.2, 0.05)), silhouetteMat);
      sil.position.set(ws.x, 1.55, ws.z);
      sil.rotation.y = ws.rotY;
      sil.visible = false;
      group.add(sil);

      wardOpenings.push({
        id: `${id}_open_${i}`,
        x: originX + ws.x,
        y: originY + 1.35,
        z: originZ + ws.z,
        wardedVisual: wardStrip,
        silhouetteBillboard: sil,
      });
    }

    // Archetype-specific furniture, clues, corkboard, cells, rest cot, loot spots
    let restSpotPos: THREE.Vector3 | undefined;
    let vaultPos: THREE.Vector3 | undefined;
    let armoryPos: THREE.Vector3 | undefined;
    let boardPos: THREE.Vector3 | undefined;
    let cellarHatchPos: THREE.Vector3 | undefined;
    let cluePos: { clueId: string; pos: THREE.Vector3; labelRo: string } | undefined;
    let evidenceBagPos: THREE.Vector3 | undefined;
    const lootSpots: THREE.Vector3[] = [];

    const addBoxFurniture = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      group.add(m);
      return m;
    };

    const addDetailedBed = (bx: number, bz: number) => {
      const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3323, roughness: 0.85 }));
      const mattressMat = track(new THREE.MeshStandardMaterial({ color: 0xd8d2c5, roughness: 0.92 }));
      const blanketMat = track(new THREE.MeshStandardMaterial({ color: 0x6b282b, roughness: 0.9 }));
      const pillowMat = track(new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.88 }));
      const lampShadeMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffd28e, emissive: 0xff9b3d, emissiveIntensity: 1.4, roughness: 0.5 })
      );

      // Bed frame + legs + tall wooden headboard & footboard
      addBoxFurniture(bx, 0.34, bz, 1.24, 0.16, 2.16, frameMat);
      addBoxFurniture(bx, 0.68, bz - 1.04, 1.26, 0.86, 0.1, frameMat);
      addBoxFurniture(bx, 0.44, bz + 1.04, 1.26, 0.44, 0.08, frameMat);
      for (const lx of [-0.56, 0.56]) {
        for (const lz of [-0.98, 0.98]) {
          addBoxFurniture(bx + lx, 0.15, bz + lz, 0.09, 0.3, 0.09, frameMat);
        }
      }
      // Mattress, folded blanket & pillow
      addBoxFurniture(bx, 0.52, bz, 1.14, 0.22, 1.98, mattressMat);
      addBoxFurniture(bx, 0.64, bz + 0.24, 1.17, 0.07, 1.42, blanketMat);
      addBoxFurniture(bx, 0.68, bz - 0.72, 0.78, 0.14, 0.42, pillowMat);

      // Bedside nightstand + warm glowing lamp so the Safe House bed is cozy and unmistakable
      addBoxFurniture(bx - 0.92, 0.32, bz - 0.78, 0.5, 0.64, 0.48, frameMat);
      addBoxFurniture(bx - 0.92, 0.72, bz - 0.78, 0.08, 0.2, 0.08, palette.metalGateMat);
      const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.17, 0.2, 8)), lampShadeMat);
      shade.position.set(bx - 0.92, 0.9, bz - 0.78);
      group.add(shade);
    };

    const addHomeVault = (vx: number, vz: number) => {
      const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.42, metalness: 0.78 }));
      const doorMat = track(new THREE.MeshStandardMaterial({ color: 0x2a333f, roughness: 0.36, metalness: 0.82 }));
      const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.3, metalness: 0.88 }));
      const ledMat = track(new THREE.MeshBasicMaterial({ color: 0x52ff9a }));
      addBoxFurniture(vx, 0.52, vz, 0.88, 1.04, 0.68, steelMat);
      addBoxFurniture(vx, 0.52, vz + 0.35, 0.74, 0.88, 0.05, doorMat);
      const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10)), brassMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(vx + 0.12, 0.56, vz + 0.4);
      const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.05, 0.04)), ledMat);
      led.position.set(vx - 0.18, 0.78, vz + 0.39);
      group.add(wheel, led);
      vaultPos = new THREE.Vector3(originX + vx, originY + 0.75, originZ + vz);
    };

    const addPoliceArmoryRack = (ax: number, az: number) => {
      const rackMat = track(new THREE.MeshStandardMaterial({ color: 0x19202a, roughness: 0.45, metalness: 0.75 }));
      const bayMat = track(new THREE.MeshStandardMaterial({ color: 0x0d1219, roughness: 0.85 }));
      const gunMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.3, metalness: 0.88 }));
      const woodStockMat = track(new THREE.MeshStandardMaterial({ color: 0x5a3c24, roughness: 0.75 }));
      const redMat = track(new THREE.MeshBasicMaterial({ color: 0xff3b45 }));
      // Heavy steel open-front weapons locker
      addBoxFurniture(ax, 1.05, az, 1.95, 2.1, 0.56, rackMat);
      addBoxFurniture(ax, 1.04, az + 0.28, 1.74, 1.72, 0.04, bayMat);
      addBoxFurniture(ax, 2.04, az + 0.3, 1.82, 0.12, 0.05, redMat);
      // Visible 3D AR rifles & Pistol silhouettes mounted cleanly on the front rack
      for (let gi = -1; gi <= 1; gi++) {
        const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 1.15, 8)), gunMat);
        barrel.position.set(ax + gi * 0.46, 1.16, az + 0.34);
        const rec = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.42, 0.11)), gunMat);
        rec.position.set(ax + gi * 0.46, 0.96, az + 0.34);
        const stock = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.34, 0.12)), woodStockMat);
        stock.position.set(ax + gi * 0.46, 0.62, az + 0.34);
        group.add(barrel, rec, stock);
      }
      const ammoBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.58, 0.26, 0.34)),
        track(new THREE.MeshStandardMaterial({ color: 0x3b5834, roughness: 0.65 }))
      );
      ammoBox.position.set(ax + 0.46, 0.22, az + 0.38);
      group.add(ammoBox);
      armoryPos = new THREE.Vector3(originX + ax, originY + 1.0, originZ + az + 0.65);
    };

    const addSculptedChair = (cx: number, cz: number, rotY: number) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = rotY;
      const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.06, 0.46)), palette.woodMat);
      seat.position.y = 0.46;
      const back = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.52, 0.06)), palette.woodMat);
      back.position.set(0, 0.74, -0.2);
      const legGeo = track(new THREE.BoxGeometry(0.055, 0.46, 0.055));
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.18, 0.18]) {
          const lg = new THREE.Mesh(legGeo, palette.woodMat);
          lg.position.set(lx, 0.23, lz);
          ch.add(lg);
        }
      }
      ch.add(seat, back);
      group.add(ch);
    };

    const addDiningTableSet = (tx: number, tz: number) => {
      const darkWood = track(new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.82 }));
      const clothMat = track(new THREE.MeshStandardMaterial({ color: 0x8f2930, roughness: 0.92 }));
      const mugMat = track(new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.4 }));
      const breadMat = track(new THREE.MeshStandardMaterial({ color: 0xb97b3b, roughness: 0.9 }));
      // Tabletop + 4 sculpted legs
      addBoxFurniture(tx, 0.78, tz, 1.75, 0.08, 1.05, darkWood);
      for (const lx of [-0.76, 0.76]) {
        for (const lz of [-0.42, 0.42]) {
          addBoxFurniture(tx + lx, 0.38, tz + lz, 0.08, 0.76, 0.08, darkWood);
        }
      }
      // Woven table runner + enamel mug + bread + vintage radio
      addBoxFurniture(tx, 0.825, tz, 1.55, 0.02, 0.44, clothMat);
      const mug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 8)), mugMat);
      mug.position.set(tx - 0.36, 0.89, tz + 0.15);
      const bread = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 6)), breadMat);
      bread.scale.set(1.4, 0.55, 0.85);
      bread.position.set(tx + 0.12, 0.87, tz - 0.05);
      const radioBox = addBoxFurniture(tx + 0.55, 0.94, tz - 0.22, 0.34, 0.22, 0.16, palette.metalGateMat);
      const radioDial = addBoxFurniture(tx + 0.55, 0.95, tz - 0.135, 0.18, 0.07, 0.015, track(new THREE.MeshBasicMaterial({ color: 0xffc46b })));
      void radioBox;
      void radioDial;
      group.add(mug, bread);
      addSculptedChair(tx - 0.42, tz + 0.74, Math.PI);
      addSculptedChair(tx + 0.42, tz - 0.74, 0);
    };

    const addRomanianLivingDecor = () => {
      // 1. Ornate Romanian woven rug in center of room
      const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.025, 2.35)), palette.interiorRugMat);
      rug.position.set(0.1, 0.014, 0.35);
      group.add(rug);

      // 2. Framed Carpathian moonlit painting & round ticking wall clock
      const painting = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.9, 0.06)), palette.interiorPaintingMat);
      painting.position.set(-0.4, 1.88, -hd + 0.18);
      const clockRim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14)),
        palette.woodMat
      );
      clockRim.rotation.x = Math.PI / 2;
      clockRim.position.set(0.82, 2.15, -hd + 0.18);
      const clockFace = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.2, 0.2, 0.065, 14)),
        track(new THREE.MeshStandardMaterial({ color: 0xede6d5, roughness: 0.75 }))
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0.82, 2.15, -hd + 0.185);
      group.add(painting, clockRim, clockFace);

      // 3. Retro CRT TV on wooden cabinet against East wall
      const tvX = hw - 0.65;
      const tvZ = 1.65;
      addBoxFurniture(tvX, 0.34, tvZ, 0.62, 0.68, 1.1, palette.woodMat);
      addBoxFurniture(tvX, 0.94, tvZ, 0.48, 0.52, 0.64, palette.metalGateMat);
      addBoxFurniture(tvX - 0.245, 0.95, tvZ, 0.02, 0.38, 0.5, palette.interiorTvGlowMat);

      // 4. Bookshelf packed with colorful books + Tall wardrobe (dulap) with brass knobs
      const shelfX = -hw + 0.46;
      const shelfZ = 1.6;
      addBoxFurniture(shelfX, 1.0, shelfZ, 0.42, 2.0, 1.32, palette.woodMat);
      const bookCols = [0x9c2b2b, 0x2a547e, 0x3b6e44, 0xc28a32, 0x5c3a6e];
      for (let row = 0; row < 3; row++) {
        for (let bi = 0; bi < 5; bi++) {
          addBoxFurniture(
            shelfX + 0.12,
            0.56 + row * 0.48,
            shelfZ - 0.44 + bi * 0.21,
            0.22,
            0.3,
            0.14,
            track(new THREE.MeshStandardMaterial({ color: bookCols[(row + bi) % bookCols.length], roughness: 0.85 }))
          );
        }
      }

      // 5. Coat rack beside entrance door
      const rackPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 1.75, 6)), palette.woodMat);
      rackPost.position.set(1.45, 0.88, hd - 0.65);
      const rackBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 8)), palette.woodMat);
      rackBase.position.set(1.45, 0.03, hd - 0.65);
      group.add(rackPost, rackBase);
    };

    const addRomanianFlag = (fx: number, fz: number) => {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 6)), palette.woodMat);
      pole.position.set(fx, 1.18, fz);
      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 8)), palette.woodMat);
      base.position.set(fx, 0.04, fz);
      const cols = [0x1c3f94, 0xfcd116, 0xce1126];
      cols.forEach((col, i) => {
        addBoxFurniture(
          fx + 0.14 + i * 0.18,
          1.98,
          fz,
          0.18,
          0.62,
          0.03,
          track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }))
        );
      });
      group.add(pole, base);
    };

    if (archetype === 'canton') {
      // Wooden desk with Ranger's Diary (Clue 2)
      addBoxFurniture(-2.6, 0.42, -2.5, 2.2, 0.84, 1.1, palette.woodMat);
      const radio = addBoxFurniture(-3.2, 0.98, -2.5, 0.45, 0.28, 0.24, palette.metalGateMat);
      void radio;
      cluePos = {
        clueId: 'clue_2',
        pos: new THREE.Vector3(originX - 2.3, originY + 0.95, originZ - 2.5),
        labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_2.title}`,
      };

      // Dosarul Pustnicu corkboard mounted on North wall
      const boardTex = createSignTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#8b5e3c';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#3d2817';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, w - 14, h - 14);
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(36, 30, 120, 72);
        ctx.fillRect(190, 42, 130, 78);
        ctx.fillRect(350, 32, 120, 74);
        ctx.strokeStyle = '#c92a2a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(96, 66);
        ctx.lineTo(255, 81);
        ctx.lineTo(410, 69);
        ctx.stroke();
        ctx.fillStyle = '#201812';
        ctx.font = '700 22px Bahnschrift, "Segoe UI", sans-serif';
        ctx.fillText('DOSARUL PUSTNICU', 155, 218);
      });
      track(boardTex);
      const board = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.8, 1.5, 0.12)),
        track(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 }))
      );
      board.position.set(0.6, 1.85, -hd + 0.24);
      group.add(board);
      boardPos = new THREE.Vector3(originX + 0.6, originY + 1.6, originZ - hd + 1.0);

      // Sculpted wooden bed for sleeping & saving [E] + woven rug & rustic chair + Home Vault
      addDetailedBed(3.2, -1.5);
      restSpotPos = new THREE.Vector3(originX + 3.2, originY + 0.8, originZ - 1.5);
      addHomeVault(3.1, 0.75);
      addSculptedChair(-2.3, -1.45, 0);
      const cantonRug = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.025, 2.2)), palette.interiorRugMat);
      cantonRug.position.set(0.2, 0.015, 0.4);
      group.add(cantonRug);

      // Cellar hatch into Sewer Network
      const hatch = addBoxFurniture(-3.2, 0.08, 1.8, 1.4, 0.14, 1.4, palette.rustSteelMat);
      void hatch;
      cellarHatchPos = new THREE.Vector3(originX - 3.2, originY + 0.25, originZ + 1.8);

      lootSpots.push(new THREE.Vector3(originX - 2.6, originY + 0.85, originZ - 2.3));
    } else if (archetype === 'magazin') {
      // Spacious stocked supermarket (3 full grocery aisles, cold beer coolers, cigarette wall, checkout counter & DVR back desk)
      const prodCols = [0xc93b34, 0xe8b238, 0x3b7ec9, 0x4ca65a, 0xdfe4ec, 0xd4742c];
      for (const sx of [-4.8, -1.6, 1.6]) {
        addBoxFurniture(sx, 0.92, -0.8, 0.92, 1.84, 5.8, palette.concreteFenceMat);
        for (let r = 0; r < 3; r++) {
          for (let p = 0; p < 6; p++) {
            addBoxFurniture(
              sx + 0.47,
              0.44 + r * 0.48,
              -3.2 + p * 0.95,
              0.15,
              0.24,
              0.38,
              track(new THREE.MeshStandardMaterial({ color: prodCols[(r + p) % prodCols.length], roughness: 0.68 }))
            );
            addBoxFurniture(
              sx - 0.47,
              0.44 + r * 0.48,
              -3.2 + p * 0.95,
              0.15,
              0.24,
              0.38,
              track(new THREE.MeshStandardMaterial({ color: prodCols[(r + p + 2) % prodCols.length], roughness: 0.68 }))
            );
          }
        }
      }
      // Twin glowing cold beer & soda coolers along North wall
      for (const fx of [-3.4, -0.6]) {
        addBoxFurniture(fx, 1.15, -hd + 0.55, 2.1, 2.25, 0.76, palette.metalGateMat);
        addBoxFurniture(fx, 1.24, -hd + 0.94, 1.82, 1.72, 0.04, palette.interiorTvGlowMat);
      }

      // Detailed checkout counter + cash register + cigarette shelf behind counter
      addBoxFurniture(4.9, 0.52, 1.8, 2.8, 1.04, 0.95, palette.woodMat);
      addBoxFurniture(4.4, 1.18, 1.8, 0.52, 0.28, 0.42, palette.metalGateMat);
      addBoxFurniture(6.5, 1.15, 1.8, 0.55, 2.1, 2.4, palette.woodMat);
      // Back-office DVR desk + glowing security monitor
      addBoxFurniture(5.1, 0.45, -3.8, 2.0, 0.9, 0.95, palette.metalGateMat);
      addBoxFurniture(5.4, 1.12, -3.9, 0.58, 0.4, 0.14, palette.interiorTvGlowMat);
      cluePos = {
        clueId: 'clue_3',
        pos: new THREE.Vector3(originX + 5.1, originY + 0.94, originZ - 3.8),
        labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_3.title}`,
      };
      // Strictly grounded on real counter/floor surfaces (zero floating boxes!)
      lootSpots.push(
        new THREE.Vector3(originX - 3.2, originY + 0.03, originZ + 2.4),
        new THREE.Vector3(originX + 0.0, originY + 0.03, originZ + 2.6),
        new THREE.Vector3(originX + 5.4, originY + 1.05, originZ + 1.8)
      );
    } else if (archetype === 'politie') {
      // Biroul Comisarului-Sef Mihai Postolache, tricolor flag, holding cells & Evidence Room (Clue 4)
      addBoxFurniture(-4.2, 0.5, 1.2, 3.0, 1.0, 1.1, palette.woodMat);
      addBoxFurniture(-4.2, 1.18, 1.05, 0.52, 0.36, 0.12, palette.interiorTvGlowMat);
      addSculptedChair(-4.2, 2.05, Math.PI);
      addRomanianFlag(-6.1, 1.3);
      // Filing cabinets along East wall + Police Weapons Armory Rack (Steal Pistol 9mm & AR -> Wanted 3 Days)
      addBoxFurniture(6.5, 0.95, 1.4, 0.72, 1.9, 2.2, palette.metalGateMat);
      addPoliceArmoryRack(0.2, -hd + 0.55);
      // Holding cell bars + bench on west back corner
      for (let bx = -6.6; bx <= -2.4; bx += 0.45) {
        addBoxFurniture(bx, 1.6, -2.4, 0.06, 3.2, 0.06, palette.metalGateMat);
      }
      addBoxFurniture(-4.8, 0.42, -4.1, 2.2, 0.12, 0.6, palette.woodMat);
      // Evidence room table (Evidence Room)
      addBoxFurniture(4.6, 0.48, -2.6, 2.8, 0.96, 1.2, palette.metalGateMat);
      cluePos = {
        clueId: 'clue_4',
        pos: new THREE.Vector3(originX + 4.2, originY + 1.05, originZ - 2.6),
        labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_4.title}`,
      };
      evidenceBagPos = new THREE.Vector3(originX + 5.2, originY + 1.05, originZ - 2.6);
      lootSpots.push(new THREE.Vector3(originX - 4.2, originY + 1.02, originZ + 1.2));
    } else if (archetype === 'licee') {
      // Evacuated school classroom hall with chalkboard, desks, chairs & Archive (Clue 7)
      const boardTex = createSignTexture(512, 192, (ctx, w, h) => {
        ctx.fillStyle = '#1b3b2a';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#6c492c';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, w - 14, h - 14);
        ctx.fillStyle = '#e8efe8';
        ctx.font = '700 28px Bahnschrift, sans-serif';
        ctx.fillText('LICEUL BRANESTI — EVACUARE', 54, 76);
        ctx.font = '600 20px Bahnschrift, sans-serif';
        ctx.fillText('Planul Canalizarii se afla in Arhiva ->', 76, 128);
      });
      track(boardTex);
      const chalk = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.8, 1.45, 0.08)),
        track(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 }))
      );
      chalk.position.set(-1.5, 1.95, -hd + 0.22);
      group.add(chalk);

      for (let rx = -6.5; rx <= 2.5; rx += 3.0) {
        addBoxFurniture(rx, 0.42, -1.8, 1.5, 0.84, 0.8, palette.woodMat);
        addSculptedChair(rx, -0.95, Math.PI);
      }
      // Archive cabinet on East side
      addBoxFurniture(6.5, 1.0, -3.2, 2.4, 2.0, 0.9, palette.metalGateMat);
      cluePos = {
        clueId: 'clue_7',
        pos: new THREE.Vector3(originX + 6.0, originY + 1.1, originZ - 2.4),
        labelRo: `${RO.HUD.PROMPTS.INSPECT} — ${RO.CLUES.clue_7.title}`,
      };
      lootSpots.push(new THREE.Vector3(originX - 6.5, originY + 0.85, originZ - 1.8));
    } else if (archetype === 'primarie') {
      // Civic hall with red carpet runner, tricolor flag, oak desk & cellar hatch to Sewer
      const runner = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 0.025, cfg.d - 2.2)),
        track(new THREE.MeshStandardMaterial({ color: 0x7c1c24, roughness: 0.92 }))
      );
      runner.position.set(0, 0.015, 0.3);
      group.add(runner);
      addBoxFurniture(0, 0.5, -3.4, 5.0, 1.0, 1.2, palette.woodMat);
      addRomanianFlag(-3.4, -3.6);
      addBoxFurniture(-5.8, 0.9, -2.0, 1.2, 1.8, 3.6, palette.metalGateMat);
      addBoxFurniture(4.6, 0.42, 1.6, 2.4, 0.14, 0.62, palette.woodMat);
      cellarHatchPos = new THREE.Vector3(originX + 6.2, originY + 0.4, originZ - 3.6);
      addBoxFurniture(6.2, 0.08, -3.6, 1.4, 0.14, 1.4, palette.rustSteelMat);
      lootSpots.push(new THREE.Vector3(originX - 1.5, originY + 1.01, originZ - 3.4));
    } else if (archetype === 'garaj') {
      // Workshop garage with workbench, stacked tires, red oil drum & parts shelves
      addBoxFurniture(-2.4, 0.46, -2.6, 2.6, 0.92, 0.95, palette.woodMat);
      addBoxFurniture(-2.9, 1.06, -2.6, 0.52, 0.28, 0.32, track(new THREE.MeshStandardMaterial({ color: 0xc23028, roughness: 0.45 })));
      const barrel = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.32, 0.32, 0.94, 10)),
        track(new THREE.MeshStandardMaterial({ color: 0x9c2824, roughness: 0.55, metalness: 0.35 }))
      );
      barrel.position.set(2.9, 0.47, -2.4);
      group.add(barrel);
      const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.92 }));
      for (let ti = 0; ti < 3; ti++) {
        const tire = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.11, 8, 14)), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(2.8, 0.12 + ti * 0.22, 1.6);
        group.add(tire);
      }
      addBoxFurniture(-3.4, 0.95, 1.2, 0.8, 1.9, 2.0, palette.metalGateMat);
      lootSpots.push(
        new THREE.Vector3(originX - 2.2, originY + 0.93, originZ - 2.6),
        new THREE.Vector3(originX + 1.4, originY + 0.03, originZ + 1.6)
      );
    } else {
      // 8 COMPLETELY DIFFERENT Romanian House Themes (unique furniture, rugs, color accents & storytelling props)
      const themeIdx = slotIndex % 8;
      const wallAccentColors = [0x8b3a2e, 0x3b242c, 0x2a4552, 0x344a38, 0x4b5563, 0x5c4632, 0x4a3525, 0x26314a];
      const rugColors = [0x8f242b, 0x2d2a36, 0x214a5c, 0x1e3554, 0x596270, 0x454a42, 0x6b4728, 0x2a2448];
      const rugMat = track(new THREE.MeshStandardMaterial({ color: rugColors[themeIdx], roughness: 0.94 }));
      const accentPanel = new THREE.Mesh(
        track(new THREE.BoxGeometry(cfg.w - 0.6, 0.22, 0.06)),
        track(new THREE.MeshStandardMaterial({ color: wallAccentColors[themeIdx], roughness: 0.85 }))
      );
      accentPanel.position.set(0, cfg.h - 0.22, -hd + 0.14);
      group.add(accentPanel);

      const addSofa = (sx: number, sz: number, rotY: number, colHex: number) => {
        const sg = new THREE.Group();
        sg.position.set(sx, 0, sz);
        sg.rotation.y = rotY;
        const fab = track(new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.92 }));
        const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.36, 0.82)), fab);
        base.position.y = 0.24;
        const back = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.56, 0.2)), fab);
        back.position.set(0, 0.62, -0.31);
        const armL = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.44, 0.82)), fab);
        armL.position.set(-0.88, 0.42, 0);
        const armR = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.44, 0.82)), fab);
        armR.position.set(0.88, 0.42, 0);
        sg.add(base, back, armL, armR);
        group.add(sg);
      };

      const addPottedPlant = (px: number, pz: number) => {
        const pot = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.18, 0.13, 0.28, 8)),
          track(new THREE.MeshStandardMaterial({ color: 0x9c4b2c, roughness: 0.85 }))
        );
        pot.position.set(px, 0.14, pz);
        const leaves = new THREE.Mesh(
          track(new THREE.DodecahedronGeometry(0.28, 0)),
          track(new THREE.MeshStandardMaterial({ color: 0x2d6b3c, roughness: 0.9 }))
        );
        leaves.position.set(px, 0.52, pz);
        group.add(pot, leaves);
      };

      if (themeIdx === 0) {
        // 0. CASA BUNICILOR (Traditionala Romaneasca): Soba de teracota cu jar, covor oltenesc, masa traditionala, dulap & ceas
        addDiningTableSet(-2.0, -1.6);
        addRomanianLivingDecor();
        // Traditional Romanian glazed terracotta stove (Soba de teracota) in NW corner
        const tileMat = track(new THREE.MeshStandardMaterial({ color: 0x8f5634, roughness: 0.48, metalness: 0.12 }));
        addBoxFurniture(-hw + 0.62, 1.05, -hd + 0.65, 0.95, 2.1, 0.92, tileMat);
        addBoxFurniture(-hw + 0.62, 2.16, -hd + 0.65, 1.05, 0.12, 1.02, tileMat);
        addBoxFurniture(-hw + 0.62, 0.45, -hd + 1.13, 0.34, 0.28, 0.04, track(new THREE.MeshBasicMaterial({ color: 0xff6b2b })));
        addPottedPlant(-hw + 0.55, 0.1);
      } else if (themeIdx === 1) {
        // 1. CAMERA OBSCURA A FOTOGRAFULUI: Birou de developare cu tavi, fotografii pe sfoara rosie, trepied 3D & lumina rosie
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.1, 0.025, 2.1)), rugMat);
        rug.position.set(-0.2, 0.014, 0.2);
        group.add(rug);
        // Darkroom photo developing desk + glowing ruby safelight bulb
        addBoxFurniture(-2.1, 0.44, -hd + 0.65, 2.4, 0.88, 0.82, palette.metalGateMat);
        const trayMat = track(new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.3 }));
        for (let ti = -1; ti <= 1; ti++) {
          addBoxFurniture(-2.1 + ti * 0.68, 0.91, -hd + 0.65, 0.48, 0.07, 0.38, trayMat);
        }
        const redBulb = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.11, 8, 8)),
          track(new THREE.MeshBasicMaterial({ color: 0xff2b38 }))
        );
        redBulb.position.set(-2.1, 2.35, -hd + 0.65);
        group.add(redBulb);
        // Hanging photo prints on a clothesline along West wall
        addBoxFurniture(-hw + 0.25, 1.85, -0.4, 0.04, 0.03, 3.2, palette.metalGateMat);
        for (let pi = 0; pi < 5; pi++) {
          addBoxFurniture(-hw + 0.28, 1.62, -1.6 + pi * 0.6, 0.03, 0.36, 0.28, track(new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.7 })));
        }
        // Camera tripod in center-left + cozy grey sofa
        const triMat = palette.metalGateMat;
        for (let l = 0; l < 3; l++) {
          const a = (l / 3) * Math.PI * 2;
          const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 6)), triMat);
          leg.position.set(-1.35 + Math.cos(a) * 0.22, 0.6, 0.65 + Math.sin(a) * 0.22);
          leg.rotation.z = Math.cos(a) * 0.25;
          leg.rotation.x = -Math.sin(a) * 0.25;
          group.add(leg);
        }
        addBoxFurniture(-1.35, 1.26, 0.65, 0.24, 0.16, 0.18, track(new THREE.MeshStandardMaterial({ color: 0x161a21, roughness: 0.4 })));
        addSofa(-2.2, 1.85, Math.PI / 2, 0x3f4754);
      } else if (themeIdx === 2) {
        // 2. CASA MUZICIANULUI & RADIOAMATOR: Pianina neagra cu clape alb-negru, boxe mari, statie radio CB & chitara
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.025, 2.2)), rugMat);
        rug.position.set(0, 0.014, 0.2);
        group.add(rug);
        // Upright Piano against North wall
        const pianoMat = track(new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.28, metalness: 0.25 }));
        addBoxFurniture(-1.6, 0.68, -hd + 0.52, 1.65, 1.36, 0.62, pianoMat);
        addBoxFurniture(-1.6, 0.78, -hd + 0.88, 1.48, 0.1, 0.28, track(new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.4 })));
        for (let ki = -5; ki <= 5; ki++) {
          if (ki % 3 !== 0) addBoxFurniture(-1.6 + ki * 0.12, 0.845, -hd + 0.84, 0.045, 0.03, 0.15, pianoMat);
        }
        addBoxFurniture(-1.6, 0.42, -hd + 1.45, 0.72, 0.12, 0.36, palette.woodMat); // Piano bench
        // Dual tall floor speakers flanking piano
        addBoxFurniture(-2.95, 0.56, -hd + 0.52, 0.42, 1.12, 0.38, pianoMat);
        addBoxFurniture(-0.25, 0.56, -hd + 0.52, 0.42, 1.12, 0.38, pianoMat);
        // Ham radio desk + glowing green signal display on West wall
        addBoxFurniture(-hw + 0.55, 0.42, 1.1, 0.82, 0.84, 1.65, palette.woodMat);
        addBoxFurniture(-hw + 0.45, 0.98, 1.1, 0.42, 0.28, 0.62, palette.metalGateMat);
        addBoxFurniture(-hw + 0.67, 1.0, 1.1, 0.02, 0.12, 0.36, track(new THREE.MeshBasicMaterial({ color: 0x52ff9a })));
        addSculptedChair(-hw + 1.32, 1.1, -Math.PI / 2);
        // Acoustic guitar resting in SW corner
        const guitMat = track(new THREE.MeshStandardMaterial({ color: 0x9c5a26, roughness: 0.55 }));
        const gBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 10)), guitMat);
        gBody.rotation.z = Math.PI / 2;
        gBody.position.set(-hw + 0.42, 0.42, hd - 1.15);
        const gNeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.68, 0.08)), palette.woodMat);
        gNeck.position.set(-hw + 0.42, 0.88, hd - 1.15);
        group.add(gBody, gNeck);
      } else if (themeIdx === 3) {
        // 3. BIBLIOTECA & BIROUL PROFESORULUI: 3 biblioteci pline cu carti, birou mahon cu glob pamantesc & lampa verde
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.025, 2.4)), rugMat);
        rug.position.set(0, 0.014, 0.25);
        group.add(rug);
        const mahog = track(new THREE.MeshStandardMaterial({ color: 0x45221a, roughness: 0.72 }));
        const bCols = [0x8c2424, 0x204a72, 0x2f6339, 0xb88228, 0x583268, 0x7a4224];
        // Wall-to-wall twin tall bookcases along West wall
        for (const bz of [-1.45, 1.15]) {
          addBoxFurniture(-hw + 0.36, 1.1, bz, 0.44, 2.2, 1.85, mahog);
          for (let row = 0; row < 4; row++) {
            for (let bi = 0; bi < 6; bi++) {
              addBoxFurniture(-hw + 0.48, 0.42 + row * 0.46, bz - 0.66 + bi * 0.26, 0.22, 0.32, 0.16, track(new THREE.MeshStandardMaterial({ color: bCols[(row + bi) % bCols.length], roughness: 0.85 })));
            }
          }
        }
        // Executive mahogany desk + emerald banker's lamp + spinning globe
        addBoxFurniture(-1.1, 0.44, -1.65, 1.9, 0.88, 0.95, mahog);
        addSculptedChair(-1.1, -0.82, Math.PI);
        const globe = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.18, 12, 10)),
          track(new THREE.MeshStandardMaterial({ color: 0x2b7cb3, roughness: 0.45 }))
        );
        globe.position.set(-1.72, 1.14, -1.65);
        const bankerLamp = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.28, 0.12, 0.14)),
          track(new THREE.MeshBasicMaterial({ color: 0x4ce87a }))
        );
        bankerLamp.position.set(-0.48, 1.16, -1.72);
        group.add(globe, bankerLamp);
        addPottedPlant(0.4, -hd + 0.55);
      } else if (themeIdx === 4) {
        // 4. BUCATARIA & SUFRAGERIA MODERNA: Frigider alb, aragaz 4 ochiuri, blat in L, TV LED mare + canapea
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.025, 2.1)), rugMat);
        rug.position.set(-0.3, 0.014, 0.7);
        group.add(rug);
        const whiteApp = track(new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.32, metalness: 0.2 }));
        const counterMat = track(new THREE.MeshStandardMaterial({ color: 0x313842, roughness: 0.55 }));
        // Tall fridge + stove + kitchen counter along North-West wall
        addBoxFurniture(-hw + 0.55, 1.0, -hd + 0.58, 0.78, 2.0, 0.75, whiteApp);
        addBoxFurniture(-hw + 1.55, 0.46, -hd + 0.55, 0.84, 0.92, 0.72, whiteApp);
        for (const bx of [-0.18, 0.18]) {
          for (const bz of [-0.16, 0.16]) {
            const burner = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 8)), track(new THREE.MeshStandardMaterial({ color: 0x16191e })));
            burner.position.set(-hw + 1.55 + bx, 0.935, -hd + 0.55 + bz);
            group.add(burner);
          }
        }
        addBoxFurniture(-hw + 2.85, 0.45, -hd + 0.55, 1.65, 0.9, 0.72, counterMat);
        // Modern widescreen LED TV + glowing standby bar + plush navy sofa
        addBoxFurniture(-hw + 0.45, 0.34, 1.25, 0.52, 0.68, 1.9, counterMat);
        addBoxFurniture(-hw + 0.42, 1.05, 1.25, 0.07, 0.78, 1.48, track(new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.2 })));
        addBoxFurniture(-hw + 0.47, 1.05, 1.25, 0.02, 0.68, 1.36, palette.interiorTvGlowMat);
        addSofa(-0.5, 1.25, -Math.PI / 2, 0x2a3b52);
        addPottedPlant(-hw + 0.5, -0.35);
      } else if (themeIdx === 5) {
        // 5. ATELIERUL MESTERULUI DE ACASA: Banc de lucru cu menghina, panou scule pe perete, rafturi vopsea & bidon
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.025, 1.9)), rugMat);
        rug.position.set(0.2, 0.014, 0.5);
        group.add(rug);
        // Heavy oak workbench + red toolbox + steel pegboard centered cleanly between the two North windows (x = 0.0)
        addBoxFurniture(-0.1, 0.46, -hd + 0.62, 2.2, 0.92, 0.85, palette.woodMat);
        addBoxFurniture(-0.7, 1.06, -hd + 0.62, 0.56, 0.28, 0.34, track(new THREE.MeshStandardMaterial({ color: 0xc23028, roughness: 0.45 })));
        addBoxFurniture(-0.1, 1.65, -hd + 0.16, 1.9, 0.95, 0.05, palette.metalGateMat);
        for (let ti = -3; ti <= 3; ti++) {
          addBoxFurniture(-0.1 + ti * 0.24, 1.66, -hd + 0.21, 0.05, 0.46, 0.03, track(new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.8, roughness: 0.3 })));
        }
        // Metal storage racks + blue water drum + yellow backup generator along West wall
        addBoxFurniture(-hw + 0.48, 0.95, 0.8, 0.64, 1.9, 1.9, palette.metalGateMat);
        const drum = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.28, 0.28, 0.86, 10)),
          track(new THREE.MeshStandardMaterial({ color: 0x225a9c, roughness: 0.5 }))
        );
        drum.position.set(-hw + 0.55, 0.43, -1.2);
        const gen = addBoxFurniture(-0.9, 0.34, 1.4, 0.85, 0.68, 0.58, track(new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.5 })));
        void gen;
        group.add(drum);
      } else if (themeIdx === 6) {
        // 6. CABANA VANATORULUI DIN PUSTNICU: Semineu din piatra cu lemne & jar, masa din bustean, cufar & trofeu
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.025, 2.2)), rugMat);
        rug.position.set(0, 0.014, 0.25);
        group.add(rug);
        const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x52575e, roughness: 0.95 }));
        const logMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.88 }));
        // Stone fireplace + glowing ember hearth centered cleanly between North windows (x = 0.0)
        addBoxFurniture(0.0, 1.3, -hd + 0.48, 1.7, 2.6, 0.72, stoneMat);
        addBoxFurniture(0.0, 0.42, -hd + 0.72, 0.95, 0.68, 0.32, track(new THREE.MeshStandardMaterial({ color: 0x161414 })));
        addBoxFurniture(0.0, 0.22, -hd + 0.76, 0.65, 0.16, 0.22, track(new THREE.MeshBasicMaterial({ color: 0xff7b29 })));
        // Rustic timber log table + wooden storage chest
        addBoxFurniture(-1.8, 0.4, 0.9, 1.45, 0.12, 0.92, logMat);
        addBoxFurniture(-2.35, 0.2, 0.9, 0.2, 0.4, 0.75, logMat);
        addBoxFurniture(-1.25, 0.2, 0.9, 0.2, 0.4, 0.75, logMat);
        addBoxFurniture(-hw + 0.55, 0.36, -0.8, 0.68, 0.72, 1.25, logMat);
        addSculptedChair(-1.8, 1.75, Math.PI);
        addPottedPlant(-hw + 0.5, 1.7);
      } else {
        // 7. GARSONIERA STUDENTULUI (GAMING & CHILL): Birou cu 2 monitoare luminoase, scaun racing rosu, LED-uri & mini-frigider
        const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.1, 0.025, 2.2)), rugMat);
        rug.position.set(-0.2, 0.014, 0.3);
        group.add(rug);
        const darkDesk = track(new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.48 }));
        const neonStrip = track(new THREE.MeshBasicMaterial({ color: 0x4ce8ff }));
        // Dual-monitor gaming desk centered cleanly between North windows (x = 0.0) + RGB edge bar
        addBoxFurniture(0.0, 0.4, -hd + 0.58, 2.0, 0.8, 0.82, darkDesk);
        addBoxFurniture(0.0, 0.82, -hd + 0.19, 1.94, 0.04, 0.04, neonStrip);
        addBoxFurniture(-0.44, 1.08, -hd + 0.44, 0.68, 0.44, 0.05, track(new THREE.MeshBasicMaterial({ color: 0x2a6fb8 })));
        addBoxFurniture(0.42, 1.08, -hd + 0.48, 0.68, 0.44, 0.05, track(new THREE.MeshBasicMaterial({ color: 0x3b8f6e })));
        addBoxFurniture(0.84, 0.98, -hd + 0.55, 0.24, 0.44, 0.44, darkDesk); // PC Tower
        // Racing chair (black + crimson backrest)
        const redChair = track(new THREE.MeshStandardMaterial({ color: 0xb82830, roughness: 0.65 }));
        addBoxFurniture(0.0, 0.44, -hd + 1.38, 0.54, 0.1, 0.52, darkDesk);
        addBoxFurniture(0.0, 0.92, -hd + 1.62, 0.52, 0.86, 0.12, redChair);
        // Mini-fridge + chill sofa on West wall
        addBoxFurniture(-hw + 0.52, 0.45, -1.6, 0.62, 0.9, 0.62, track(new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.35 })));
        addSofa(-hw + 0.65, 1.1, Math.PI / 2, 0x3c2e54);
        addPottedPlant(0.45, -hd + 0.52);
      }

      let hideSpotPos: THREE.Vector3 | undefined;
      let storyNote: { pos: THREE.Vector3; story: SafeHouseStory } | undefined;

      if (isSafeHouse) {
        addDetailedBed(2.8, -1.8);
        restSpotPos = new THREE.Vector3(originX + 2.8, originY + 0.8, originZ - 1.8);
        addHomeVault(2.8, 0.85);

        // Multi-room architectural divider walls with open walk-through doorways (Entry / Living / Bedroom / Kitchenette)
        const partA = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, cfg.h, hd * 0.62)), wallMat);
        partA.position.set(1.15, cfg.h * 0.5, -hd + hd * 0.32);
        const partB = new THREE.Mesh(track(new THREE.BoxGeometry(hw * 0.44, cfg.h, 0.16)), wallMat);
        partB.position.set(-hw + hw * 0.24, cfg.h * 0.5, 0.55);
        group.add(partA, partB);

        // Kitchenette counter, sink, compact fridge, cast-iron radiator, wall art & potted plant (>= 30 room objects)
        const fridgeMat = track(new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.35, metalness: 0.25 }));
        const fridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 1.75, 0.72)), fridgeMat);
        fridge.position.set(-hw + 0.55, 0.88, hd - 1.55);
        const counter = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.88, 0.65)), palette.woodMat);
        counter.position.set(-hw + 1.72, 0.44, hd - 0.52);
        const kettle = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8)),
          track(new THREE.MeshStandardMaterial({ color: 0xa63c30, roughness: 0.4, metalness: 0.5 }))
        );
        kettle.position.set(-hw + 1.55, 0.98, hd - 0.52);
        const radiator = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.58, 0.14)), fridgeMat);
        radiator.position.set(-2.2, 0.42, -hd + 0.22);
        const frameA = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.68, 0.05)), palette.woodMat);
        frameA.position.set(0.1, 1.85, -hd + 0.18);
        const canvasA = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.8, 0.54, 0.06)),
          track(new THREE.MeshStandardMaterial({ color: 0x3b4f52, roughness: 0.85 }))
        );
        canvasA.position.set(0.1, 1.85, -hd + 0.19);
        const clockFace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12)), fridgeMat);
        clockFace.rotation.x = Math.PI / 2;
        clockFace.position.set(hw - 0.18, 2.05, 0.2);

        // Functional wooden Hiding Wardrobe (Dulap) tucked in the east corner
        const wardrobe = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 2.15, 0.72)), palette.woodMat);
        wardrobe.position.set(hw - 0.78, 1.08, hd - 1.15);
        const wardSeam = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.03, 1.98, 0.04)),
          track(new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 }))
        );
        wardSeam.position.set(hw - 0.78, 1.08, hd - 1.52);
        hideSpotPos = new THREE.Vector3(originX + hw - 0.85, originY + 0.05, originZ + hd - 1.95);

        // Unique per-house Romanian Micro-Story sheet resting visibly on kitchen counter
        const story = SAFE_HOUSE_STORIES[slotIndex % SAFE_HOUSE_STORIES.length];
        const paper = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.32, 0.02, 0.42)),
          track(new THREE.MeshStandardMaterial({ color: 0xefe5c8, roughness: 0.9, emissive: 0x3a3220, emissiveIntensity: 0.25 }))
        );
        paper.position.set(-hw + 1.98, 0.9, hd - 0.52);
        paper.rotation.y = 0.22;
        storyNote = {
          pos: new THREE.Vector3(originX - hw + 1.98, originY + 0.92, originZ + hd - 0.52),
          story,
        };
        group.add(fridge, counter, kettle, radiator, frameA, canvasA, clockFace, wardrobe, wardSeam, paper);
      }

      // Attach hideSpotPos & storyNote onto cell via closure-scoped refs
      void hideSpotPos;
      void storyNote;
      // Strictly place every interior pickup flush on an actual table/desk or floor rug per theme (ZERO floating loot!)
      if (themeIdx === 0) {
        lootSpots.push(
          new THREE.Vector3(originX - 2.0, originY + 0.84, originZ - 1.5),
          new THREE.Vector3(originX + 0.1, originY + 0.03, originZ + 0.5)
        );
      } else if (themeIdx === 1) {
        lootSpots.push(
          new THREE.Vector3(originX - 1.3, originY + 0.89, originZ - hd + 0.65),
          new THREE.Vector3(originX - 0.2, originY + 0.03, originZ + 0.4)
        );
      } else if (themeIdx === 2) {
        lootSpots.push(
          new THREE.Vector3(originX - hw + 0.55, originY + 0.85, originZ + 1.55),
          new THREE.Vector3(originX + 0.0, originY + 0.03, originZ + 0.4)
        );
      } else if (themeIdx === 3) {
        lootSpots.push(
          new THREE.Vector3(originX - 1.1, originY + 0.89, originZ - 1.65),
          new THREE.Vector3(originX + 0.1, originY + 0.03, originZ + 0.4)
        );
      } else if (themeIdx === 4) {
        lootSpots.push(
          new THREE.Vector3(originX - hw + 2.85, originY + 0.91, originZ - hd + 0.55),
          new THREE.Vector3(originX - 0.3, originY + 0.03, originZ + 0.7)
        );
      } else if (themeIdx === 5) {
        lootSpots.push(
          new THREE.Vector3(originX + 0.35, originY + 0.93, originZ - hd + 0.62),
          new THREE.Vector3(originX + 0.2, originY + 0.03, originZ + 0.5)
        );
      } else if (themeIdx === 6) {
        lootSpots.push(
          new THREE.Vector3(originX - 1.8, originY + 0.47, originZ + 0.9),
          new THREE.Vector3(originX - hw + 0.55, originY + 0.73, originZ - 0.8)
        );
      } else {
        lootSpots.push(
          new THREE.Vector3(originX - 0.0, originY + 0.81, originZ - hd + 0.72),
          new THREE.Vector3(originX - 0.2, originY + 0.03, originZ + 0.4)
        );
      }
    }

    return {
      id,
      archetype,
      titleRo,
      isSafeHouse,
      group,
      originX,
      originY,
      originZ,
      spawnPos: new THREE.Vector3(originX, originY + 0.05, originZ + hd - 1.35),
      exitDoorPos: new THREE.Vector3(originX, originY + 1.1, originZ + hd - 0.35),
      wardOpenings,
      restSpotPos,
      vaultPos,
      lightSwitchPos,
      lampOn: true,
      lampShadeMat,
      lampOnColor: mainLightColor,
      hideSpotPos: isSafeHouse ? new THREE.Vector3(originX + hw - 0.85, originY + 0.05, originZ + hd - 1.95) : undefined,
      storyNote: isSafeHouse
        ? {
            pos: new THREE.Vector3(originX - hw + 1.98, originY + 0.92, originZ + hd - 0.52),
            story: SAFE_HOUSE_STORIES[slotIndex % SAFE_HOUSE_STORIES.length],
          }
        : undefined,
      armoryPos,
      boardPos,
      cellarHatchPos,
      cluePos,
      evidenceBagPos,
      lootSpots,
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }
}
