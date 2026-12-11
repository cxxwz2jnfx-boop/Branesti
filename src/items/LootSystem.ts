import * as THREE from 'three';
import { SeededRandom } from '../core/Random';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { InteriorManager } from '../world/InteriorManager';
import type { SewerNetwork } from '../world/SewerNetwork';
import { ITEM_DB, type ItemId } from './ItemDatabase';

export interface LootPickup {
  id: string;
  itemId: ItemId;
  count: number;
  x: number;
  y: number;
  z: number;
  layer: 'exterior' | 'interior' | 'sewer';
  interiorId?: string;
  collected: boolean;
  mesh: THREE.Object3D;
}

/**
 * Seeded loot spawn tables across General Store, houses, garages, church, park, and sewer maintenance rooms.
 * Distinct procedural 3D item shapes (jerrycan, crowbar, battery pack, medkit with red cross, bottle, flare, salt bag)
 * with subtle emissive pickup rim & partial respawn every 3 survived days
 */
export class LootSystem {
  public readonly exteriorGroup = new THREE.Group();
  public readonly pickups: LootPickup[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials = new Map<string, THREE.Material>();
  private gis: BranestiGIS;
  private interiors: InteriorManager;
  private sewer: SewerNetwork;
  private rng = new SeededRandom(88412);
  private buildPickupVisual!: (itemId: ItemId) => THREE.Object3D;

  constructor(gis: BranestiGIS, interiors: InteriorManager, sewer: SewerNetwork) {
    this.gis = gis;
    this.interiors = interiors;
    this.sewer = sewer;
    this.exteriorGroup.name = 'WorldLoot';
    const boxGeo = new THREE.BoxGeometry(0.32, 0.22, 0.24);
    const cylGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8);
    const medGeo = new THREE.BoxGeometry(0.36, 0.16, 0.28);
    const crossA = new THREE.BoxGeometry(0.16, 0.03, 0.05);
    const crossB = new THREE.BoxGeometry(0.05, 0.03, 0.16);
    const barLong = new THREE.BoxGeometry(0.06, 0.05, 0.72);
    const barHook = new THREE.BoxGeometry(0.06, 0.14, 0.14);
    const canBody = new THREE.BoxGeometry(0.28, 0.42, 0.34);
    const canCap = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6);
    this.geometries.push(boxGeo, cylGeo, medGeo, crossA, crossB, barLong, barHook, canBody, canCap);

    const getMat = (hex: number, glow = 0.24): THREE.MeshStandardMaterial => {
      const key = `${hex}_${glow}`;
      let mat = this.materials.get(key) as THREE.MeshStandardMaterial | undefined;
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.48,
          metalness: 0.12,
          emissive: hex,
          emissiveIntensity: glow,
        });
        this.materials.set(key, mat);
      }
      return mat;
    };

    const buildPickupVisual = (itemId: ItemId): THREE.Object3D => {
      const def = ITEM_DB[itemId];
      const g = new THREE.Group();
      const mat = getMat(def.meshColor);
      if (itemId === 'canistra_benzina') {
        const b = new THREE.Mesh(canBody, mat);
        b.position.y = 0.21;
        const cap = new THREE.Mesh(canCap, getMat(0x22262e, 0.05));
        cap.position.set(0, 0.44, 0.08);
        g.add(b, cap);
      } else if (itemId === 'ranga') {
        const shaft = new THREE.Mesh(barLong, getMat(0x7c8694, 0.15));
        shaft.position.y = 0.05;
        const hook = new THREE.Mesh(barHook, getMat(0xb8382e, 0.2));
        hook.position.set(0, 0.08, 0.34);
        g.add(shaft, hook);
      } else if (itemId === 'trusa_prim_ajutor' || itemId === 'bandaj') {
        const base = new THREE.Mesh(medGeo, getMat(0xf0f4f8, 0.18));
        base.position.y = 0.08;
        const cMat = getMat(0xd62828, 0.35);
        const c1 = new THREE.Mesh(crossA, cMat);
        c1.position.y = 0.17;
        const c2 = new THREE.Mesh(crossB, cMat);
        c2.position.y = 0.17;
        g.add(base, c1, c2);
      } else if (itemId === 'baterie_aa' || itemId === 'fumigena' || itemId === 'apa_minerala' || itemId === 'apa_sfintita') {
        const m = new THREE.Mesh(cylGeo, mat);
        m.position.y = 0.17;
        g.add(m);
      } else {
        const m = new THREE.Mesh(boxGeo, mat);
        m.position.y = 0.12;
        g.add(m);
      }
      return g;
    };

    this.buildPickupVisual = buildPickupVisual;
    this.populateAll(88412);
  }

  public reseed(seed: number): void {
    // Detach previous pickup meshes from exterior, interiors, and sewer
    for (const p of this.pickups) {
      p.mesh.parent?.remove(p.mesh);
    }
    this.pickups.length = 0;
    this.populateAll(seed);
  }

  private populateAll(seed: number): void {
    this.rng = new SeededRandom(seed);
    const gis = this.gis;
    const interiors = this.interiors;
    const sewer = this.sewer;

    const spawn = (
      itemId: ItemId,
      count: number,
      x: number,
      y: number,
      z: number,
      layer: 'exterior' | 'interior' | 'sewer',
      interiorId?: string
    ) => {
      const mesh = this.buildPickupVisual(itemId);
      mesh.position.set(x, y + 0.02, z);
      mesh.rotation.y = this.rng.range(0, Math.PI * 2);

      if (layer === 'exterior') {
        this.exteriorGroup.add(mesh);
      } else if (layer === 'sewer') {
        sewer.sewerRoot.add(mesh);
      } else if (interiorId) {
        const cell = interiors.cells.get(interiorId);
        if (cell) {
          mesh.position.set(x - cell.originX, y - cell.originY + 0.02, z - cell.originZ);
          cell.group.add(mesh);
        }
      }

      this.pickups.push({
        id: `loot_${this.pickups.length + 1}`,
        itemId,
        count,
        x,
        y,
        z,
        layer,
        interiorId,
        collected: false,
        mesh,
      });
    };

    // Core starter pickups near Parcul Branesti with small per-run jitter
    const parc = gis.getLandmark('parc');
    const py = gis.elevation.getHeight(parc.x, parc.z);
    spawn('baterie_aa', 2, parc.x + 2.5, py, parc.z + 9.5, 'exterior');
    spawn('ranga', 1, parc.x - 4.0, py, parc.z + 8.5, 'exterior');
    spawn('canistra_benzina', 1, parc.x + 8.0, py, parc.z + 11.5, 'exterior');
    spawn('sare', 2, parc.x - 6.5, py, parc.z - 5.0, 'exterior');
    spawn('fumigena', 1, parc.x + 6.5, py, parc.z - 5.0, 'exterior');

    // Car repair parts & bus shelter supply near General Store and Primaria
    const magazin = gis.getLandmark('magazin');
    const my = gis.elevation.getHeight(magazin.x, magazin.z);
    spawn('baterie_aa', 2, magazin.x + 9.2, my + 0.4, magazin.z + 2.6, 'exterior');
    spawn('baterie_auto', 1, magazin.x - 8.0, my, magazin.z + 5.0, 'exterior');
    const primarie = gis.getLandmark('primarie');
    const pry = gis.elevation.getHeight(primarie.x, primarie.z);
    spawn('siguranta_40a', 1, primarie.x - 8.5, pry, primarie.z + 6.5, 'exterior');

    // Church holy water and incense
    const biserica = gis.getLandmark('biserica');
    const by = gis.elevation.getHeight(biserica.x, biserica.z);
    spawn('apa_sfintita', 2, biserica.x - 2.0, by, biserica.z + 9.0, 'exterior');
    spawn('tamaie', 2, biserica.x + 2.5, by, biserica.z + 9.0, 'exterior');

    // Exploration weapon, ammo, backpack, and upgrade caches (varied per run)
    const halta = gis.getLandmark('halta');
    const hy = gis.elevation.getHeight(halta.x, halta.z);
    spawn('pistol_9mm', 1, halta.x + 5.5, hy, halta.z + 4.0, 'exterior');
    spawn('munitie_9mm', 16, halta.x + 6.4, hy, halta.z + 4.2, 'exterior');
    const canton = gis.getLandmark('canton');
    const cy = gis.elevation.getHeight(canton.x, canton.z);
    spawn('pusca_pompa', 1, canton.x + 3.4, cy, canton.z + 5.8, 'exterior');
    spawn('munitie_12g', 10, canton.x + 4.3, cy, canton.z + 5.4, 'exterior');
    spawn('rucsac_militar', 1, canton.x + 5.2, cy, canton.z + 4.8, 'exterior');
    spawn('piese_upgrade', 3, canton.x - 4.2, cy, canton.z + 4.8, 'exterior');
    spawn('munitie_ar', 20, primarie.x + 9.2, pry, primarie.z + 7.5, 'exterior');

    // Randomized bonus outdoor street caches across landmarks every run
    const extraLandmarks = [
      gis.getLandmark('licee'),
      gis.getLandmark('pod'),
      gis.getLandmark('magazin'),
      gis.getLandmark('biserica'),
      gis.getLandmark('primarie'),
    ];
    const streetPool: ItemId[] = ['munitie_9mm', 'munitie_12g', 'munitie_ar', 'piese_upgrade', 'bandaj', 'calmante', 'canistra_benzina'];
    for (const lm of extraLandmarks) {
      const ox = this.rng.range(-12, 12);
      const oz = this.rng.range(-12, 12);
      const safe = gis.pushOffRoad(lm.x + ox, lm.z + oz, 1.8, 16, true);
      if (!safe) continue;
      const sx = safe[0];
      const sz = safe[1];
      const sy = gis.elevation.getWalkableHeight(sx, sz);
      if (sy < -1.0) continue;
      const item = this.rng.pick(streetPool);
      const qty = item === 'munitie_12g' ? 6 : item === 'munitie_9mm' ? 12 : item === 'munitie_ar' ? 16 : item === 'piese_upgrade' ? 2 : 1;
      spawn(item, qty, sx, sy, sz, 'exterior');
    }

    // Clean high-value interior loot tables (zero junk clutter like empty cans/rags)
    const shopPool: ItemId[] = ['conserva', 'bere_blonda', 'pachet_tigari', 'baterie_aa', 'calmante', 'piese_upgrade'];
    const housePool: ItemId[] = ['bandaj', 'sare', 'conserva', 'baterie_aa', 'piese_upgrade', 'munitie_9mm', 'munitie_12g', 'pachet_tigari'];
    const garagePool: ItemId[] = ['canistra_benzina', 'fumigena', 'ranga', 'piese_upgrade', 'munitie_ar', 'munitie_12g', 'baterie_aa'];

    for (const [id, cell] of interiors.cells) {
      for (const spot of cell.lootSpots) {
        const pool =
          cell.archetype === 'magazin'
            ? shopPool
            : cell.archetype === 'garaj'
            ? garagePool
            : housePool;
        const item = this.rng.pick(pool);
        const qty =
          item === 'munitie_9mm'
            ? 12
            : item === 'munitie_12g'
            ? 6
            : item === 'munitie_ar'
            ? 16
            : item === 'baterie_aa' || item === 'sare' || item === 'piese_upgrade'
            ? 2
            : 1;
        spawn(item, qty, spot.x, spot.y, spot.z, 'interior', id);
      }
    }

    // Randomized sewer high-tier loot
    const sewerPool: ItemId[] = ['trusa_prim_ajutor', 'piese_upgrade', 'munitie_ar', 'munitie_12g', 'munitie_9mm', 'calmante', 'fumigena', 'sare_sfintita'];
    for (const spot of sewer.lootSpots) {
      const it = this.rng.pick(sewerPool);
      spawn(
        it,
        it === 'munitie_ar' ? 20 : it === 'munitie_12g' ? 8 : it === 'munitie_9mm' ? 14 : it === 'piese_upgrade' ? 3 : 1,
        spot.x,
        spot.y,
        spot.z,
        'sewer'
      );
    }
  }

  public collect(pickup: LootPickup): void {
    pickup.collected = true;
    pickup.mesh.visible = false;
  }

  public partialRespawn(): void {
    // Respawn ~40% of previously collected consumable pickups every 3 survived days
    for (const p of this.pickups) {
      if (p.collected && p.itemId !== 'ranga' && p.itemId !== 'baterie_auto' && this.rng.chance(0.4)) {
        p.collected = false;
        p.mesh.visible = true;
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials.values()) m.dispose();
    this.geometries = [];
    this.materials.clear();
  }
}
