import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS } from '../gis/BranestiGIS';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import type { StylizedPalette } from '../materials/StylizedPalette';
import type { InventorySystem } from '../player/InventorySystem';
import type { CollisionSystem } from './CollisionSystem';

export interface GeneratorObject {
  id: string;
  x: number;
  y: number;
  z: number;
  running: boolean;
  ledMat: THREE.MeshBasicMaterial;
  floodLight: THREE.PointLight;
  bulbMat: THREE.MeshBasicMaterial;
}

export interface CrateObject {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  lidPivot: THREE.Object3D;
  latchMat: THREE.MeshBasicMaterial;
  loot: { itemId: ItemId; count: number }[];
}

export interface SafeObject {
  id: keyof typeof RO.INTERACTABLES.SAFES;
  x: number;
  y: number;
  z: number;
  code: string;
  unlocked: boolean;
  doorPivot: THREE.Object3D;
  ledMat: THREE.MeshBasicMaterial;
  loot: { itemId: ItemId; count: number }[];
}

export interface BreakerObject {
  id: string;
  x: number;
  y: number;
  z: number;
  powered: boolean;
  leverMesh: THREE.Object3D;
  ledMat: THREE.MeshBasicMaterial;
}

export interface LoreNoteObject {
  id: keyof typeof RO.INTERACTABLES.NOTES;
  x: number;
  y: number;
  z: number;
  read: boolean;
  mesh: THREE.Object3D;
}

/**
 * Rich Tactile Interactive World Props across Branesti:
 * - 3 Emergency Diesel Generators (pull-start [Hold E] -> powers floodlights & safe zone + radio relay)
 * - 14 Hinged Supply Crates / Toolboxes (press [E] -> lid physically opens + gives survival loot)
 * - 3 Electronic Keypad Safes (press [E] -> real 4-digit keypad mini-game with clues in world notes)
 * - 3 Tactical Streetlight Fuse Boxes (flip [E] -> cuts/restores local street power for stealth)
 * - 6 Readable Weathered-Paper Lore Notes containing keypad codes & horror survival intel
 */
export class WorldInteractables {
  public readonly group = new THREE.Group();
  public readonly generators: GeneratorObject[] = [];
  public readonly crates: CrateObject[] = [];
  public readonly safes: SafeObject[] = [];
  public readonly breakers: BreakerObject[] = [];
  public readonly notes: LoreNoteObject[] = [];

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private sparkLight: THREE.PointLight;
  private sparkTimer = 0;
  private rimRingMesh: THREE.Mesh;
  private rimRingMat: THREE.MeshBasicMaterial;

  constructor(
    gis: BranestiGIS,
    palette: StylizedPalette,
    collision: CollisionSystem,
    private inventory: InventorySystem,
    private bus: EventBus
  ) {
    this.group.name = 'WorldInteractables';
    this.sparkLight = new THREE.PointLight(0x88d4ff, 0, 18, 1.4);
    this.group.add(this.sparkLight);
    this.rimRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffc864,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.rimRingMesh = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.55, 0.72, 24)), this.rimRingMat);
    this.rimRingMesh.rotation.x = -Math.PI / 2;
    this.rimRingMesh.visible = false;
    this.group.add(this.rimRingMesh);
    this.buildGenerators(gis, palette, collision);
    this.buildSafes(gis, collision);
    this.buildCrates(gis, palette, collision);
    this.buildBreakers(gis, palette);
    this.buildNotes(gis);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildGenerators(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const parc = gis.getLandmark('parc');
    const prim = gis.getLandmark('primarie');
    const canton = gis.getLandmark('canton');

    const redSteel = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x8f2822, roughness: 0.55, metalness: 0.45 }));
    const darkMetal = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.5, metalness: 0.7 }));
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(1.35, 0.92, 0.85));
    const tankGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.25, 0.58));
    const mastGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 6));
    const lampHeadGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.26, 0.22));
    const ledGeo = this.trackGeo(new THREE.SphereGeometry(0.075, 6, 6));

    const spots = [
      { id: 'generator_parc', x: parc.x - 9.2, z: parc.z + 2.6 },
      { id: 'generator_primarie', x: prim.x - 10.5, z: prim.z + 6.5 },
      { id: 'generator_canton', x: canton.x + 7.2, z: canton.z + 4.4 },
    ];

    for (const s of spots) {
      const y = gis.elevation.getWalkableHeight(s.x, s.z);
      const g = new THREE.Group();
      g.position.set(s.x, y, s.z);

      const body = new THREE.Mesh(bodyGeo, redSteel);
      body.position.y = 0.5;
      body.castShadow = true;
      const tank = new THREE.Mesh(tankGeo, darkMetal);
      tank.position.set(0, 1.05, 0);
      const mast = new THREE.Mesh(mastGeo, palette.metalGateMat);
      mast.position.set(0.5, 2.1, -0.2);

      const bulbMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b4048 }));
      const head = new THREE.Mesh(lampHeadGeo, bulbMat);
      head.position.set(0.5, 4.2, -0.08);

      const ledMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(-0.42, 0.82, 0.44);

      const floodLight = new THREE.PointLight(0xffcf88, 0, 28, 1.5);
      floodLight.position.set(0.5, 4.0, 0.2);

      g.add(body, tank, mast, head, led, floodLight);
      this.group.add(g);
      collision.addBox(s.id, s.x - 0.85, s.x + 0.85, y, y + 1.5, s.z - 0.6, s.z + 0.6, 'exterior');

      this.generators.push({
        id: s.id,
        x: s.x,
        y,
        z: s.z,
        running: false,
        ledMat,
        floodLight,
        bulbMat,
      });
    }
  }

  private buildSafes(gis: BranestiGIS, collision: CollisionSystem): void {
    const parc = gis.getLandmark('parc');
    const mag = gis.getLandmark('magazin');
    const prim = gis.getLandmark('primarie');

    // Legible weathered olive-steel field lockbox (never an unreadable pitch-black cube)
    const safeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4e5854, roughness: 0.62, metalness: 0.38 }));
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x8b959e, roughness: 0.42, metalness: 0.65 }));
    const padMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.4 }));
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(0.86, 1.02, 0.72));
    const plinthGeo = this.trackGeo(new THREE.BoxGeometry(1.02, 0.14, 0.88));
    const doorGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.9, 0.06));
    doorGeo.translate(0.38, 0, 0);
    const handleGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.22, 0.08));
    const padGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.04));
    const ledGeo = this.trackGeo(new THREE.SphereGeometry(0.04, 6, 6));

    const defs: {
      id: keyof typeof RO.INTERACTABLES.SAFES;
      x: number;
      z: number;
      code: string;
      loot: { itemId: ItemId; count: number }[];
    }[] = [
      {
        id: 'safe_parc',
        x: parc.x + 9.0,
        z: parc.z + 2.4,
        code: '1407',
        loot: [
          { itemId: 'trusa_prim_ajutor', count: 1 },
          { itemId: 'canistra_benzina', count: 1 },
          { itemId: 'fumigena', count: 2 },
        ],
      },
      {
        id: 'safe_magazin',
        x: mag.x - 8.2,
        z: mag.z + 5.0,
        code: '2200',
        loot: [
          { itemId: 'baterie_aa', count: 2 },
          { itemId: 'conserva', count: 2 },
          { itemId: 'calmante', count: 1 },
        ],
      },
      {
        id: 'safe_primarie',
        x: prim.x - 6.8,
        z: prim.z + 5.8,
        code: '1408',
        loot: [
          { itemId: 'sare_sfintita', count: 2 },
          { itemId: 'momeala_sonora', count: 2 },
          { itemId: 'baterie_aa', count: 2 },
        ],
      },
    ];

    for (const d of defs) {
      const y = gis.elevation.getWalkableHeight(d.x, d.z);
      const g = new THREE.Group();
      g.position.set(d.x, y, d.z);

      const plinth = new THREE.Mesh(plinthGeo, trimMat);
      plinth.position.y = 0.07;
      const body = new THREE.Mesh(boxGeo, safeMat);
      body.position.y = 0.64;
      body.castShadow = true;

      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.38, 0.64, 0.37);
      const door = new THREE.Mesh(doorGeo, safeMat);
      const handle = new THREE.Mesh(handleGeo, trimMat);
      handle.position.set(0.68, -0.02, 0.05);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(0.52, 0.12, 0.05);
      const ledMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff5a4a }));
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.52, 0.3, 0.06);
      doorPivot.add(door, handle, pad, led);

      g.add(plinth, body, doorPivot);
      this.group.add(g);
      collision.addBox(d.id, d.x - 0.55, d.x + 0.55, y, y + 1.3, d.z - 0.5, d.z + 0.5, 'exterior');

      this.safes.push({
        id: d.id,
        x: d.x,
        y,
        z: d.z,
        code: d.code,
        unlocked: false,
        doorPivot,
        ledMat,
        loot: d.loot,
      });
    }
  }

  private buildCrates(gis: BranestiGIS, palette: StylizedPalette, collision: CollisionSystem): void {
    const parc = gis.getLandmark('parc');
    const mag = gis.getLandmark('magazin');
    const prim = gis.getLandmark('primarie');
    const licee = gis.getLandmark('licee');
    const halta = gis.getLandmark('halta');
    const pod = gis.getLandmark('pod');
    const canton = gis.getLandmark('canton');
    const biserica = gis.getLandmark('biserica');
    const politie = gis.getLandmark('politie');

    const crateMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4432, roughness: 0.78, metalness: 0.16 }));
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.92, 0.48, 0.58));
    const lidGeo = this.trackGeo(new THREE.BoxGeometry(0.95, 0.1, 0.6));
    lidGeo.translate(0, 0.05, 0.3);
    const latchGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.06));

    const defs: { x: number; z: number; rotY: number; loot: { itemId: ItemId; count: number }[] }[] = [
      { x: parc.x - 2.2, z: parc.z + 11.2, rotY: 0.3, loot: [{ itemId: 'ranga', count: 1 }, { itemId: 'baterie_aa', count: 2 }] },
      { x: parc.x + 9.2, z: parc.z - 4.2, rotY: -0.5, loot: [{ itemId: 'conserva', count: 1 }, { itemId: 'bandaj', count: 1 }] },
      { x: mag.x - 9.2, z: mag.z + 1.5, rotY: 0.1, loot: [{ itemId: 'bere_blonda', count: 2 }, { itemId: 'pachet_tigari', count: 1 }] },
      { x: mag.x + 12.6, z: mag.z + 4.8, rotY: -0.2, loot: [{ itemId: 'baterie_aa', count: 2 }, { itemId: 'piese_upgrade', count: 2 }] },
      { x: licee.x + 6.5, z: licee.z + 9.5, rotY: 0.4, loot: [{ itemId: 'calmante', count: 1 }, { itemId: 'bandaj', count: 2 }] },
      { x: prim.x + 8.5, z: prim.z + 7.2, rotY: -0.1, loot: [{ itemId: 'momeala_sonora', count: 1 }, { itemId: 'baterie_aa', count: 2 }] },
      { x: politie.x - 5.2, z: politie.z + 6.4, rotY: 0.2, loot: [{ itemId: 'fumigena', count: 2 }, { itemId: 'trusa_prim_ajutor', count: 1 }] },
      { x: halta.x + 6.5, z: halta.z - 5.2, rotY: 0.0, loot: [{ itemId: 'canistra_benzina', count: 1 }, { itemId: 'munitie_9mm', count: 12 }] },
      { x: pod.x + 28, z: pod.z + 4.5, rotY: 1.2, loot: [{ itemId: 'sare', count: 2 }, { itemId: 'baterie_aa', count: 2 }] },
      { x: canton.x - 4.5, z: canton.z + 5.5, rotY: 0.8, loot: [{ itemId: 'trusa_prim_ajutor', count: 1 }, { itemId: 'sare_sfintita', count: 1 }] },
      { x: biserica.x - 4.5, z: biserica.z + 8.0, rotY: 0.2, loot: [{ itemId: 'apa_sfintita', count: 2 }, { itemId: 'tamaie', count: 2 }] },
      { x: -120, z: 32, rotY: 0.1, loot: [{ itemId: 'munitie_12g', count: 6 }, { itemId: 'piese_upgrade', count: 2 }] },
    ];

    defs.forEach((d, idx) => {
      const clean = gis.pushOffRoad(d.x, d.z, 1.4, 18, true);
      const [cx, cz] = clean ?? [d.x, d.z];
      const y = gis.elevation.getWalkableHeight(cx, cz);
      const g = new THREE.Group();
      g.position.set(cx, y, cz);
      g.rotation.y = d.rotY;

      const base = new THREE.Mesh(baseGeo, idx % 2 === 0 ? crateMat : palette.woodMat);
      base.position.y = 0.24;
      base.castShadow = true;

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.48, -0.3);
      const lid = new THREE.Mesh(lidGeo, idx % 2 === 0 ? crateMat : palette.woodMat);
      lidPivot.add(lid);

      const latchMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffa63d }));
      const latch = new THREE.Mesh(latchGeo, latchMat);
      latch.position.set(0, 0.46, 0.31);

      g.add(base, lidPivot, latch);
      this.group.add(g);
      collision.addBox(`crate_${idx}`, cx - 0.55, cx + 0.55, y, y + 0.8, cz - 0.4, cz + 0.4, 'exterior');

      this.crates.push({
        id: `crate_${idx}`,
        x: cx,
        y,
        z: cz,
        opened: false,
        lidPivot,
        latchMat,
        loot: d.loot,
      });
    });
  }

  private buildBreakers(gis: BranestiGIS, palette: StylizedPalette): void {
    const parc = gis.getLandmark('parc');
    const prim = gis.getLandmark('primarie');
    const pol = gis.getLandmark('politie');

    const cabGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.82, 0.28));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6));
    const leverGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.08));
    const ledGeo = this.trackGeo(new THREE.SphereGeometry(0.045, 6, 6));
    const leverMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.45 }));

    const spots = [
      { id: 'breaker_dn3_vest', x: parc.x + 19, z: parc.z + 18 },
      { id: 'breaker_centru', x: prim.x - 14, z: prim.z + 12 },
      { id: 'breaker_politie', x: pol.x - 9, z: pol.z + 11 },
    ];

    for (const s of spots) {
      // Strictly push electrical breaker boxes onto the sidewalk verge - never in the middle of the road
      const clean = gis.pushOffRoad(s.x, s.z, 1.8, 22, true);
      const [bx, bz] = clean ?? [s.x, s.z];
      const y = gis.elevation.getWalkableHeight(bx, bz);
      const g = new THREE.Group();
      g.position.set(bx, y, bz);

      const post = new THREE.Mesh(postGeo, palette.metalGateMat);
      post.position.y = 0.75;
      const cab = new THREE.Mesh(cabGeo, palette.concreteFenceMat);
      cab.position.y = 1.45;
      const lever = new THREE.Mesh(leverGeo, leverMat);
      lever.position.set(0.3, 1.45, 0.05);
      lever.rotation.x = 0.55;
      const ledMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff9a }));
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0, 1.72, 0.16);

      g.add(post, cab, lever, led);
      this.group.add(g);

      this.breakers.push({
        id: s.id,
        x: bx,
        y,
        z: bz,
        powered: true,
        leverMesh: lever,
        ledMat,
      });
    }
  }

  private buildNotes(gis: BranestiGIS): void {
    const parc = gis.getLandmark('parc');
    const mag = gis.getLandmark('magazin');
    const prim = gis.getLandmark('primarie');
    const halta = gis.getLandmark('halta');
    const pod = gis.getLandmark('pod');

    const paperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6dec8,
        emissive: 0xffe09c,
        emissiveIntensity: 0.25,
        roughness: 0.85,
        side: THREE.DoubleSide,
      })
    );
    const paperGeo = this.trackGeo(new THREE.PlaneGeometry(0.42, 0.52));
    const standGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.85, 0.4));
    const standMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.9 }));

    const spots: { id: keyof typeof RO.INTERACTABLES.NOTES; x: number; z: number }[] = [
      { id: 'note_1', x: parc.x + 6.8, z: parc.z + 9.2 },
      { id: 'note_2', x: mag.x + 1.4, z: mag.z + 5.0 },
      { id: 'note_3', x: prim.x + 4.0, z: prim.z + 7.4 },
      { id: 'note_4', x: halta.x - 1.5, z: halta.z - 4.6 },
      { id: 'note_5', x: pod.x + 28, z: pod.z - 4.2 },
      { id: 'note_6', x: parc.x + 21, z: parc.z + 24 },
    ];

    for (const s of spots) {
      const y = gis.elevation.getWalkableHeight(s.x, s.z);
      const g = new THREE.Group();
      g.position.set(s.x, y, s.z);
      const crate = new THREE.Mesh(standGeo, standMat);
      crate.position.y = 0.42;
      const paper = new THREE.Mesh(paperGeo, paperMat);
      paper.position.set(0, 0.87, 0);
      paper.rotation.x = -Math.PI / 2;
      paper.rotation.z = 0.28;
      g.add(crate, paper);
      this.group.add(g);

      this.notes.push({
        id: s.id,
        x: s.x,
        y: y + 0.87,
        z: s.z,
        read: false,
        mesh: g,
      });
    }
  }

  public startGenerator(gen: GeneratorObject): void {
    if (gen.running) return;
    gen.running = true;
    gen.ledMat.color.setHex(0x52ff9a);
    gen.bulbMat.color.setHex(0xffdf99);
    gen.floodLight.intensity = 38;
    this.bus.emit('sfxTrigger', { id: 'pickup' });
    this.bus.emit('noiseEmitted', { x: gen.x, y: gen.y, z: gen.z, radius: 36, source: 'vehicle' });
    this.bus.emit('toast', { text: RO.INTERACTABLES.GENERATOR_STARTED, kind: 'success' });
  }

  public openCrate(crate: CrateObject): void {
    if (crate.opened) return;
    crate.opened = true;
    crate.latchMat.color.setHex(0x3a4048);
    const names: string[] = [];
    for (const item of crate.loot) {
      if (this.inventory.addItem(item.itemId, item.count)) {
        names.push(`${ITEM_DB[item.itemId].nameRo}${item.count > 1 ? ` ×${item.count}` : ''}`);
      }
    }
    this.bus.emit('sfxTrigger', { id: 'pickup' });
    this.bus.emit('toast', {
      text: `${RO.INTERACTABLES.CRATE_OPENED} ${names.join(', ') || 'Rucsac plin!'}`,
      kind: 'success',
    });
  }

  public unlockSafe(safe: SafeObject): void {
    if (safe.unlocked) return;
    safe.unlocked = true;
    safe.ledMat.color.setHex(0x52ff9a);
    for (const item of safe.loot) {
      this.inventory.addItem(item.itemId, item.count);
    }
    this.bus.emit('toast', { text: RO.INTERACTABLES.SAFE_LOOT, kind: 'success' });
  }

  public flipBreaker(breaker: BreakerObject): void {
    breaker.powered = !breaker.powered;
    breaker.leverMesh.rotation.x = breaker.powered ? 0.55 : -0.55;
    breaker.ledMat.color.setHex(breaker.powered ? 0x52ff9a : 0xff4444);
    // Electric arc flash right at the breaker box
    this.sparkLight.position.set(breaker.x, breaker.y + 1.5, breaker.z + 0.35);
    this.sparkLight.intensity = 42;
    this.sparkTimer = 0.24;
    this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
    this.bus.emit('toast', {
      text: breaker.powered ? RO.INTERACTABLES.BREAKER_ON : RO.INTERACTABLES.BREAKER_OFF,
      kind: 'info',
    });
  }

  public isNearRunningGenerator(x: number, z: number, radius = 24): boolean {
    for (const g of this.generators) {
      if (g.running && Math.hypot(g.x - x, g.z - z) < radius) return true;
    }
    return false;
  }

  public update(dt: number, timeSec: number): void {
    // Animate opened crate lids & unlocked safe doors smoothly
    for (const c of this.crates) {
      if (c.opened && c.lidPivot.rotation.x > -1.75) {
        c.lidPivot.rotation.x = Math.max(-1.75, c.lidPivot.rotation.x - dt * 5.2);
      }
    }
    for (const s of this.safes) {
      if (s.unlocked && s.doorPivot.rotation.y > -1.85) {
        s.doorPivot.rotation.y = Math.max(-1.85, s.doorPivot.rotation.y - dt * 4.5);
      }
    }
    if (this.sparkTimer > 0) {
      this.sparkTimer -= dt;
      this.sparkLight.intensity = this.sparkTimer > 0 ? 42 * (this.sparkTimer / 0.24) : 0;
    }
    for (const g of this.generators) {
      if (!g.running) {
        const blink = Math.sin(timeSec * 3.8) > 0;
        g.ledMat.color.setHex(blink ? 0xff3030 : 0x451212);
      }
    }
  }

  /**
   * Subtle amber proximity rim highlight around the nearest interactive prop within 3.2 m.
   */
  public updateProximityHighlight(playerPos: THREE.Vector3, timeSec: number): void {
    let bestD2 = 3.2 * 3.2;
    let bestPt: { x: number; y: number; z: number } | null = null;
    const scan = (x: number, y: number, z: number) => {
      const dx = x - playerPos.x;
      const dz = z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestPt = { x, y, z };
      }
    };
    for (const g of this.generators) if (!g.running) scan(g.x, g.y, g.z);
    for (const s of this.safes) if (!s.unlocked) scan(s.x, s.y, s.z);
    for (const c of this.crates) if (!c.opened) scan(c.x, c.y, c.z);
    for (const b of this.breakers) scan(b.x, b.y, b.z);
    for (const n of this.notes) if (!n.read) scan(n.x, n.y, n.z);

    if (bestPt !== null) {
      const pt = bestPt as { x: number; y: number; z: number };
      this.rimRingMesh.visible = true;
      this.rimRingMesh.position.set(pt.x, pt.y + 0.06, pt.z);
      const pulse = 0.34 + 0.14 * Math.sin(timeSec * 4.5);
      this.rimRingMat.opacity = pulse;
      const sc = 0.96 + 0.08 * Math.sin(timeSec * 4.5);
      this.rimRingMesh.scale.setScalar(sc);
    } else {
      this.rimRingMesh.visible = false;
    }
  }

  public reset(): void {
    for (const g of this.generators) {
      g.running = false;
      g.floodLight.intensity = 0;
      g.bulbMat.color.setHex(0x665848);
    }
    for (const s of this.safes) {
      s.unlocked = false;
      s.doorPivot.rotation.y = 0;
      s.ledMat.color.setHex(0xff3838);
    }
    for (const c of this.crates) {
      c.opened = false;
      c.lidPivot.rotation.x = 0;
      c.latchMat.color.setHex(0xff9b3d);
    }
    for (const n of this.notes) n.read = false;
  }

  public serialize() {
    return {
      runningGenerators: this.generators.filter((g) => g.running).map((g) => g.id),
      unlockedSafes: this.safes.filter((s) => s.unlocked).map((s) => s.id),
      openedCrates: this.crates.filter((c) => c.opened).map((c) => c.id),
      readNotes: this.notes.filter((n) => n.read).map((n) => n.id),
    };
  }

  public deserialize(data?: {
    runningGenerators: string[];
    unlockedSafes: string[];
    openedCrates: string[];
    readNotes: string[];
  }): void {
    this.reset();
    if (!data) return;
    const gSet = new Set(data.runningGenerators || []);
    const sSet = new Set(data.unlockedSafes || []);
    const cSet = new Set(data.openedCrates || []);
    const nSet = new Set(data.readNotes || []);
    for (const g of this.generators) {
      if (gSet.has(g.id)) {
        g.running = true;
        g.ledMat.color.setHex(0x52ff9a);
        g.bulbMat.color.setHex(0xfff2cc);
        g.floodLight.intensity = 52;
      }
    }
    for (const s of this.safes) {
      if (sSet.has(s.id)) {
        s.unlocked = true;
        s.ledMat.color.setHex(0x52ff9a);
        s.doorPivot.rotation.y = -1.85;
      }
    }
    for (const c of this.crates) {
      if (cSet.has(c.id)) {
        c.opened = true;
        c.latchMat.color.setHex(0x55606e);
        c.lidPivot.rotation.x = -1.75;
      }
    }
    for (const n of this.notes) {
      if (nSet.has(n.id)) n.read = true;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
  }
}
