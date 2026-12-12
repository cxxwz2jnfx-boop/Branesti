import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { StylizedPalette } from '../materials/StylizedPalette';
import type { EnterableHouseSpot } from './BranestiArchitecture';
import type { CollisionSystem } from './CollisionSystem';
import { InteriorKit, type BuiltInteriorCell, type InteriorArchetype } from './InteriorKit';
import type { LandmarkDoorPortal } from './LandmarksBuilder';

export interface DoorEntry {
  interiorId: string;
  labelRo: string;
  exteriorPos: THREE.Vector3;
  returnYaw: number;
  locked: boolean;
  broken: boolean;
  isSafeHouse: boolean;
  markerMesh: THREE.Mesh;
}

/**
 * Manages portal transitions between exterior Branesti and interior cells
 * (landmark interiors and enterable Safe Houses/garages).
 * Handles fade transitions, exterior visibility toggling, and siege window silhouettes.
 */
export class InteriorManager {
  public readonly interiorRoot = new THREE.Group();
  public readonly exteriorMarkers = new THREE.Group();
  public readonly sharedLight = new THREE.PointLight(0xffcf8a, 0, 24, 1.3);
  public readonly cells = new Map<string, BuiltInteriorCell>();
  public readonly doors: DoorEntry[] = [];

  private activeInteriorId: string | null = null;
  private activeDoor: DoorEntry | null = null;
  private exteriorWorldGroup: THREE.Group;
  private bus: EventBus;
  private fadeOverlay: HTMLDivElement;
  private markerGeo: THREE.BoxGeometry;
  private markerSafeMat: THREE.MeshStandardMaterial;
  private markerLandmarkMat: THREE.MeshStandardMaterial;
  private markerLockedMat: THREE.MeshStandardMaterial;

  constructor(
    exteriorWorldGroup: THREE.Group,
    landmarkDoors: LandmarkDoorPortal[],
    houses: EnterableHouseSpot[],
    palette: StylizedPalette,
    collision: CollisionSystem,
    bus: EventBus,
    uiRoot: HTMLElement
  ) {
    this.exteriorWorldGroup = exteriorWorldGroup;
    this.bus = bus;
    this.interiorRoot.name = 'InteriorsRoot';
    this.exteriorMarkers.name = 'InteriorDoorMarkers';
    this.interiorRoot.add(this.sharedLight);

    this.fadeOverlay = document.createElement('div');
    this.fadeOverlay.className = 'portal-fade-overlay';
    uiRoot.appendChild(this.fadeOverlay);

    this.markerGeo = new THREE.BoxGeometry(0.18, 0.24, 0.08);
    this.markerSafeMat = new THREE.MeshStandardMaterial({
      color: 0xd9a848,
      emissive: 0x6b4a14,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.72,
    });
    this.markerLandmarkMat = new THREE.MeshStandardMaterial({
      color: 0x62b4d9,
      emissive: 0x1d526e,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.65,
    });
    this.markerLockedMat = new THREE.MeshStandardMaterial({
      color: 0xa83232,
      emissive: 0x4a1010,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      metalness: 0.6,
    });

    let slot = 0;

    // 1. Build the landmark interiors
    const landmarkConfigs: Record<string, { arch: InteriorArchetype; title: string; safe: boolean; openings: number }> = {
      magazin_mixt: { arch: 'magazin', title: RO.SIGNS.MAGAZIN_NEON, safe: false, openings: 3 },
      licee_hall: { arch: 'licee', title: RO.ZONES.LICEU, safe: false, openings: 4 },
      primarie_hall: { arch: 'primarie', title: RO.ZONES.PRIMARIE, safe: false, openings: 4 },
      post_politie: { arch: 'politie', title: RO.ZONES.POLITIE, safe: false, openings: 3 },
      canton_silvic: { arch: 'canton', title: RO.ZONES.CANTON, safe: true, openings: 4 },
    };

    for (const dp of landmarkDoors) {
      const cfg = landmarkConfigs[dp.interiorId];
      if (!cfg) continue;
      const cell = InteriorKit.buildCell(
        dp.interiorId,
        cfg.arch,
        cfg.title,
        cfg.safe,
        slot++,
        cfg.openings,
        palette,
        collision
      );
      this.cells.set(dp.interiorId, cell);
      this.interiorRoot.add(cell.group);

      // Subtle illuminated entry plaque mounted high beside the actual landmark facade door (no floating slab)
      const marker = new THREE.Mesh(this.markerGeo, this.markerLandmarkMat);
      marker.visible = false;
      marker.position.set(dp.exteriorX, dp.exteriorY + 2.35, dp.exteriorZ);
      marker.rotation.y = dp.returnYaw;
      this.exteriorMarkers.add(marker);

      this.doors.push({
        interiorId: dp.interiorId,
        labelRo: dp.labelRo,
        exteriorPos: new THREE.Vector3(dp.exteriorX, dp.exteriorY, dp.exteriorZ),
        returnYaw: dp.returnYaw,
        locked: Boolean(dp.lockedInitially),
        broken: false,
        isSafeHouse: cfg.safe,
        markerMesh: marker,
      });
    }

    // 2. Build 24+ enterable Branesti houses (~20 Safe Houses with 8 distinct Romanian themed interiors + garages)
    const houseThemes = [
      'Casa Bunicilor',
      'Camera Obscura',
      'Casa Muzicianului',
      'Biblioteca Profesorului',
      'Sufragerie Moderna',
      'Atelierul Mesterului',
      'Cabana Vanatorului',
      'Garsoniera Gamerului',
    ];
    houses.forEach((h, idx) => {
      const themeName = houseThemes[(slot) % houseThemes.length];
      const title = h.isSafeHouse ? `Casa Sigura #${idx + 1} · ${themeName}` : `Garaj / Anexa #${idx + 1}`;
      const cell = InteriorKit.buildCell(
        h.id,
        h.archetype,
        title,
        h.isSafeHouse,
        slot++,
        h.wardOpenings,
        palette,
        collision
      );
      this.cells.set(h.id, cell);
      this.interiorRoot.add(cell.group);

      // ~15% of residential houses start locked (require Ranga to pry open); flush brass plaque + warm porch bulb on facade door
      const locked = idx % 7 === 6;
      const marker = new THREE.Mesh(this.markerGeo, locked ? this.markerLockedMat : this.markerSafeMat);
      marker.position.set(
        h.facadeDoorX + Math.sin(h.facingAngle) * 0.06,
        h.y + 1.75,
        h.facadeDoorZ + Math.cos(h.facingAngle) * 0.06
      );
      marker.rotation.y = h.facingAngle;
      this.exteriorMarkers.add(marker);

      if (h.isSafeHouse && !locked) {
        const lampGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xffcf70 })
        );
        lampGlow.position.set(
          h.facadeDoorX + Math.sin(h.facingAngle) * 0.22,
          h.y + 2.82,
          h.facadeDoorZ + Math.cos(h.facingAngle) * 0.22
        );
        this.exteriorMarkers.add(lampGlow);
      }

      this.doors.push({
        interiorId: h.id,
        labelRo: `${RO.HUD.PROMPTS.OPEN_DOOR} — ${title}`,
        exteriorPos: new THREE.Vector3(h.doorX, h.y, h.doorZ),
        returnYaw: h.facingAngle,
        locked,
        broken: false,
        isSafeHouse: h.isSafeHouse,
        markerMesh: marker,
      });
    });
  }

  public get currentInteriorId(): string | null {
    return this.activeInteriorId;
  }

  public get currentCell(): BuiltInteriorCell | null {
    return this.activeInteriorId ? this.cells.get(this.activeInteriorId) || null : null;
  }

  public get currentDoor(): DoorEntry | null {
    return this.activeDoor;
  }

  public unlockDoor(interiorId: string): void {
    const d = this.doors.find((x) => x.interiorId === interiorId);
    if (d) {
      d.locked = false;
      d.markerMesh.material = this.markerSafeMat;
    }
  }

  public enterInterior(interiorId: string, onTeleport: (pos: THREE.Vector3, yaw: number) => void): boolean {
    const cell = this.cells.get(interiorId);
    const door = this.doors.find((d) => d.interiorId === interiorId) || null;
    if (!cell) return false;

    this.triggerFade(() => {
      if (this.activeInteriorId) {
        const prev = this.cells.get(this.activeInteriorId);
        if (prev) prev.group.visible = false;
      }
      this.activeInteriorId = interiorId;
      this.activeDoor = door;
      this.exteriorWorldGroup.visible = false;
      cell.group.visible = true;
      this.sharedLight.position.set(cell.originX, cell.originY + 2.85, cell.originZ);
      this.sharedLight.color.setHex(cell.lampOnColor);
      this.sharedLight.intensity = cell.lampOn ? 28 : 1.5;
      onTeleport(cell.spawnPos.clone(), Math.PI);
      this.bus.emit('interiorChanged', {
        interiorId,
        isSafeHouse: cell.isSafeHouse,
        isSewer: false,
      });
      this.bus.emit('sfxTrigger', { id: 'door_open' });
    });
    return true;
  }

  public exitToExterior(onTeleport: (pos: THREE.Vector3, yaw: number) => void, customExit?: THREE.Vector3): void {
    if (!this.activeInteriorId) return;
    const cell = this.cells.get(this.activeInteriorId);
    const door = this.activeDoor;

    this.triggerFade(() => {
      if (cell) cell.group.visible = false;
      this.sharedLight.intensity = 0;
      this.activeInteriorId = null;
      this.activeDoor = null;
      this.exteriorWorldGroup.visible = true;
      const target = customExit || door?.exteriorPos.clone().add(new THREE.Vector3(0, 0.05, 0)) || new THREE.Vector3(0, 1, 0);
      onTeleport(target, door?.returnYaw ?? 0);
      this.bus.emit('interiorChanged', { interiorId: null, isSafeHouse: false, isSewer: false });
      this.bus.emit('sfxTrigger', { id: 'door_open' });
    });
  }

  public toggleActiveLamp(): boolean {
    const cell = this.currentCell;
    if (!cell) return false;
    cell.lampOn = !cell.lampOn;
    this.sharedLight.intensity = cell.lampOn ? 28 : 1.2;
    if (cell.lampShadeMat) {
      cell.lampShadeMat.color.setHex(cell.lampOn ? cell.lampOnColor : 0x2a2d33);
    }
    this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
    return cell.lampOn;
  }

  public forceHideActiveForSewer(): void {
    if (this.activeInteriorId) {
      const cell = this.cells.get(this.activeInteriorId);
      if (cell) cell.group.visible = false;
      this.sharedLight.intensity = 0;
      this.activeInteriorId = null;
      this.activeDoor = null;
    }
  }

  /**
   * Syncs Safe House window silhouette billboards to exterior creatures during a siege.
   */
  public updateSiegeVisuals(siegeActive: boolean, timeSec: number): void {
    const cell = this.currentCell;
    if (!cell) return;
    const activeWindowIdx = siegeActive ? Math.floor(timeSec * 0.45) % Math.max(1, cell.wardOpenings.length) : -1;
    cell.wardOpenings.forEach((op, idx) => {
      op.silhouetteBillboard.visible = siegeActive && idx === activeWindowIdx;
      if (op.silhouetteBillboard.visible) {
        op.silhouetteBillboard.position.y = 1.52 + Math.sin(timeSec * 8.0) * 0.04;
      }
    });
  }

  public updateWardVisuals(wardPercentByInterior: Map<string, number>): void {
    for (const [id, cell] of this.cells) {
      const pct = wardPercentByInterior.get(id) ?? 0;
      const litCount = Math.round((pct / 100) * cell.wardOpenings.length);
      cell.wardOpenings.forEach((op, idx) => {
        op.wardedVisual.visible = idx < litCount;
      });
    }
  }

  private triggerFade(action: () => void): void {
    this.fadeOverlay.classList.add('active');
    window.setTimeout(() => {
      action();
      window.setTimeout(() => {
        this.fadeOverlay.classList.remove('active');
      }, 90);
    }, 140);
  }

  public dispose(): void {
    for (const cell of this.cells.values()) cell.dispose();
    this.cells.clear();
    this.markerGeo.dispose();
    this.markerSafeMat.dispose();
    this.markerLandmarkMat.dispose();
    this.markerLockedMat.dispose();
    this.fadeOverlay.remove();
  }
}
