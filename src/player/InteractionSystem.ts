import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { InputManager } from '../core/InputManager';
import type { OfficerUnit, PoliceAI } from '../gameplay/law/PoliceAI';
import type { WorldEventSystem } from '../gameplay/WorldEventSystem';
import type { InteractiveNpc, NpcSystem } from '../gameplay/NpcSystem';
import { ITEM_DB } from '../items/ItemDatabase';
import type { LootPickup, LootSystem } from '../items/LootSystem';
import type { WardSystem } from '../items/WardSystem';
import type { InteriorManager } from '../world/InteriorManager';
import type { WorldClueSpot } from '../world/LandmarksBuilder';
import type { SewerNetwork } from '../world/SewerNetwork';
import type { AbandonedCarSpot } from '../world/StreetFurniture';
import type {
  BreakerObject,
  CrateObject,
  GeneratorObject,
  LoreNoteObject,
  SafeObject,
  WorldInteractables,
} from '../world/WorldInteractables';
import type { InventorySystem } from './InventorySystem';
import type { VehicleController } from './VehicleController';

export interface ActivePrompt {
  label: string;
  holdDuration: number; // 0 = tap E
  holdProgress: number; // 0..1
  onComplete: () => void;
}

export interface InteractionContext {
  playerPos: THREE.Vector3;
  layer: 'exterior' | 'interior' | 'sewer';
  inVehicle: boolean;
  hasAllClues: boolean;
  isClueCollected: (clueId: string) => boolean;
  collectClue: (clueId: string) => void;
  onEnterVehicle: () => void;
  onExitVehicle: () => void;
  onEnterInterior: (interiorId: string) => void;
  onExitInterior: () => void;
  onEnterSewer: (manholeId: string) => void;
  onExitSewer: (manholeId: string) => void;
  onOpenBoard: () => void;
  onOpenRest: () => void;
  onOpenVault?: (cellId: string, cellTitle: string) => void;
  onRaidPoliceArmory?: () => void;
  isPoliceArmoryLooted?: boolean;
  onOutfallEscape: () => void;
  onTalkNpc: (npc: InteractiveNpc) => void;
  onStartGenerator: (gen: GeneratorObject) => void;
  onOpenCrate: (crate: CrateObject) => void;
  onOpenSafe: (safe: SafeObject) => void;
  onFlipBreaker: (breaker: BreakerObject) => void;
  onReadNote: (note: LoreNoteObject) => void;
  onReadCustomNote?: (title: string, body: string) => void;
  onToggleInteriorLamp?: () => void;
  onToggleWardrobeHide?: () => void;
  isHiddenInWardrobe?: boolean;
  onAskPoliceHelp?: (officer: OfficerUnit) => void;
  watchTowerLadder?: { x: number; z: number; baseY: number; topY: number; exitX: number; exitZ: number } | null;
  onUseLadder?: (toTop: boolean) => void;
  onOpenCarTrunk?: () => void;
  abandonedCars?: AbandonedCarSpot[];
  onLootAbandonedCar?: (car: AbandonedCarSpot) => void;
}

/**
 * Center-screen 2.6 m contextual interaction system:
 * Supports tap E (pickups, doors, clues, car, corkboard, confiscated bag)
 * and hold E with circular progress ring (manholes 1.5 s, refueling 2.5 s, warding 2.0 s, prying with Ranga 3.0 s).
 */
export class InteractionSystem {
  public currentPrompt: ActivePrompt | null = null;
  private holdTimer = 0;
  private holdTargetKey = '';
  private bus: EventBus;
  private input: InputManager;
  private inventory: InventorySystem;
  private loot: LootSystem;
  private wards: WardSystem;
  private interiors: InteriorManager;
  private sewer: SewerNetwork;
  private vehicle: VehicleController;
  private exteriorClues: WorldClueSpot[];
  private outfallPos: THREE.Vector3;
  private npcs: NpcSystem;
  private interactables: WorldInteractables;
  private worldEvents?: WorldEventSystem;
  private police?: PoliceAI;

  constructor(
    bus: EventBus,
    input: InputManager,
    inventory: InventorySystem,
    loot: LootSystem,
    wards: WardSystem,
    interiors: InteriorManager,
    sewer: SewerNetwork,
    vehicle: VehicleController,
    exteriorClues: WorldClueSpot[],
    outfallPos: THREE.Vector3,
    npcs: NpcSystem,
    interactables: WorldInteractables,
    worldEvents?: WorldEventSystem,
    police?: PoliceAI
  ) {
    this.bus = bus;
    this.input = input;
    this.inventory = inventory;
    this.loot = loot;
    this.wards = wards;
    this.interiors = interiors;
    this.sewer = sewer;
    this.vehicle = vehicle;
    this.exteriorClues = exteriorClues;
    this.outfallPos = outfallPos;
    this.npcs = npcs;
    this.interactables = interactables;
    this.worldEvents = worldEvents;
    this.police = police;
  }

  public update(dt: number, ctx: InteractionContext): void {
    if (ctx.inVehicle) {
      this.currentPrompt = null;
      this.holdTimer = 0;
      if (this.input.wasActionPressed('interact')) {
        ctx.onExitVehicle();
      }
      return;
    }

    const best = this.findBestTarget(ctx);
    if (!best) {
      this.currentPrompt = null;
      this.holdTimer = 0;
      this.holdTargetKey = '';
      return;
    }

    if (best.key !== this.holdTargetKey) {
      this.holdTimer = 0;
      this.holdTargetKey = best.key;
    }

    if (best.holdDuration <= 0) {
      this.currentPrompt = {
        label: best.label,
        holdDuration: 0,
        holdProgress: 0,
        onComplete: best.action,
      };
      if (this.input.wasActionPressed('interact')) {
        best.action();
      }
    } else {
      if (this.input.isActionDown('interact')) {
        this.holdTimer += dt;
        if (this.holdTimer >= best.holdDuration) {
          this.holdTimer = 0;
          best.action();
        }
      } else {
        this.holdTimer = Math.max(0, this.holdTimer - dt * 3);
      }
      this.currentPrompt = {
        label: best.label,
        holdDuration: best.holdDuration,
        holdProgress: Math.min(1, this.holdTimer / best.holdDuration),
        onComplete: best.action,
      };
    }
  }

  private findBestTarget(
    ctx: InteractionContext
  ): { key: string; label: string; holdDuration: number; dist: number; action: () => void } | null {
    const p = ctx.playerPos;
    const maxD = CONSTANTS.PLAYER.INTERACT_DISTANCE + 0.5;
    let best: { key: string; label: string; holdDuration: number; dist: number; action: () => void } | null = null;

    const consider = (key: string, label: string, holdDuration: number, dist: number, action: () => void) => {
      if (dist > maxD) return;
      if (!best || dist < best.dist) {
        best = { key, label, holdDuration, dist, action };
      }
    };

    // 1. Loot pickups on active layer
    const activeIntId = this.interiors.currentInteriorId;
    for (let i = 0; i < this.loot.pickups.length; i++) {
      const lp: LootPickup = this.loot.pickups[i];
      if (lp.collected || lp.layer !== ctx.layer) continue;
      if (ctx.layer === 'interior' && lp.interiorId !== activeIntId) continue;
      const d = Math.hypot(lp.x - p.x, lp.z - p.z);
      if (d <= maxD) {
        const def = ITEM_DB[lp.itemId];
        consider(`loot_${lp.id}`, `${RO.HUD.PROMPTS.PICKUP} ${def.nameRo}${lp.count > 1 ? ` ×${lp.count}` : ''}`, 0, d, () => {
          if (this.inventory.addItem(lp.itemId, lp.count)) {
            this.loot.collect(lp);
            this.bus.emit('sfxTrigger', { id: 'pickup' });
            this.bus.emit('toast', { text: `+ ${def.nameRo}`, kind: 'info' });
          } else {
            this.bus.emit('toast', { text: RO.INVENTORY.FULL_TOAST, kind: 'warn' });
          }
        });
      }
    }

    if (ctx.layer === 'exterior') {
      // 1a. Active Special Hour Event interaction (Anca's Balloons, Supply Drop, Spectral Rift, Postolache Relay)
      if (this.worldEvents) {
        const spPrompt = this.worldEvents.getInteractionPrompt(p.x, p.z);
        if (spPrompt) {
          consider(spPrompt.key, spPrompt.label, spPrompt.holdDuration, spPrompt.dist, spPrompt.action);
        }
      }

      // 1a-2. Climbable Fire-Watch Tower Ladder at Cantonul Silvic
      if (ctx.watchTowerLadder && ctx.onUseLadder) {
        const lad = ctx.watchTowerLadder;
        const distXZ = Math.hypot(lad.x - p.x, lad.z - p.z);
        const onTop = p.y > lad.baseY + 4.5;
        if (distXZ < 3.4) {
          consider(
            'canton_ladder',
            onTop ? '[E] Coboara din Foisorul de Supraveghere' : '[E] Urca in Foisorul de Supraveghere (Cantonul Silvic)',
            0,
            distXZ,
            () => ctx.onUseLadder!(!onTop)
          );
        }
      }

      // 1b. Friendly interactive Branesti NPCs & vendors
      const nearNpc = this.npcs.findNearestNpc(p.x, p.z, 3.4);
      if (nearNpc) {
        const dNpc = Math.hypot(nearNpc.position.x - p.x, nearNpc.position.z - p.z);
        const promptLabel =
          nearNpc.id === 'mircea_cimpoeas'
            ? `[E] Magazinul lui ${nearNpc.nameRo} (Cumpara / Vinde)`
            : nearNpc.id === 'connect_r' && nearNpc.completedStory
            ? `[E] Connect-R — Peronul spre Amsterdam (Joint · 45 Lei)`
            : nearNpc.isContrabandDealer && nearNpc.completedStory
            ? `[E] Contrabanda — ${nearNpc.nameRo} (Marfa la suprataxa)`
            : `${RO.HUD.PROMPTS.TALK_NPC} ${nearNpc.nameRo} (${nearNpc.roleRo})`;
        consider(`npc_${nearNpc.id}`, promptLabel, 0, dNpc - 0.5, () => ctx.onTalkNpc(nearNpc));
      }

      // 1b-2. Ask skeptical Police Romana officers (Alexandru Gogoasa & Pitea Ariana) for help -> they laugh at you
      if (this.police && ctx.onAskPoliceHelp) {
        const nearCop = this.police.findAskableOfficer(p.x, p.z, 3.6);
        if (nearCop) {
          const dCop = Math.hypot(nearCop.position.x - p.x, nearCop.position.z - p.z);
          consider(
            `cop_help_${nearCop.id}`,
            `[E] Cere ajutor (raporteaza fantomele) — ${nearCop.displayName}`,
            0,
            dCop - 0.45,
            () => ctx.onAskPoliceHelp!(nearCop)
          );
        }
      }

      // 1c. Interactive Generators, Crates, Electronic Safes, Fuse Breakers & Lore Notes
      for (const gen of this.interactables.generators) {
        const dg = Math.hypot(gen.x - p.x, gen.z - p.z);
        if (dg <= maxD + 0.5 && !gen.running) {
          consider(`gen_${gen.id}`, RO.HUD.PROMPTS.START_GENERATOR, 1.8, dg - 0.3, () => ctx.onStartGenerator(gen));
        }
      }
      for (const crate of this.interactables.crates) {
        if (crate.opened) continue;
        const dc = Math.hypot(crate.x - p.x, crate.z - p.z);
        if (dc <= maxD + 0.2) {
          consider(`crate_${crate.id}`, RO.HUD.PROMPTS.OPEN_CRATE, 0, dc - 0.2, () => ctx.onOpenCrate(crate));
        }
      }
      for (const safe of this.interactables.safes) {
        if (safe.unlocked) continue;
        const ds = Math.hypot(safe.x - p.x, safe.z - p.z);
        if (ds <= maxD + 0.3) {
          const title = RO.INTERACTABLES.SAFES[safe.id].title;
          consider(`safe_${safe.id}`, `${RO.HUD.PROMPTS.OPEN_SAFE} (${title})`, 0, ds - 0.3, () => ctx.onOpenSafe(safe));
        }
      }
      for (const brk of this.interactables.breakers) {
        const db = Math.hypot(brk.x - p.x, brk.z - p.z);
        if (db <= maxD + 0.2) {
          consider(`brk_${brk.id}`, RO.HUD.PROMPTS.FLIP_BREAKER, 0, db - 0.2, () => ctx.onFlipBreaker(brk));
        }
      }
      for (const note of this.interactables.notes) {
        const dn = Math.hypot(note.x - p.x, note.z - p.z);
        if (dn <= maxD + 0.2) {
          const nTitle = RO.INTERACTABLES.NOTES[note.id].title;
          consider(`note_${note.id}`, `${RO.HUD.PROMPTS.READ_NOTE} — ${nTitle}`, 0, dn - 0.35, () => ctx.onReadNote(note));
        }
      }

      // 2. Romanian Hatchback IF 07 BRN
      const dCar = Math.hypot(this.vehicle.position.x - p.x, this.vehicle.position.z - p.z);
      if (dCar <= 3.4) {
        if (this.vehicle.stalled && this.inventory.hasItem('baterie_auto') && this.inventory.hasItem('siguranta_40a')) {
          consider('car_repair', RO.HUD.PROMPTS.REPAIR_CAR, 0, dCar - 0.5, () => {
            this.inventory.consumeItem('baterie_auto', 1);
            this.inventory.consumeItem('siguranta_40a', 1);
            this.vehicle.repairStall();
          });
        } else if (this.vehicle.fuel < 85 && this.inventory.hasItem('canistra_benzina')) {
          consider('car_refuel', RO.HUD.PROMPTS.REFUEL_CAR, 2.5, dCar - 0.3, () => {
            if (this.inventory.consumeItem('canistra_benzina', 1)) {
              this.vehicle.refuel(50);
              this.bus.emit('sfxTrigger', { id: 'pickup' });
            }
          });
        } else {
          consider('car_enter', RO.HUD.PROMPTS.ENTER_CAR, 0, dCar - 0.4, () => ctx.onEnterVehicle());
        }
      }

      // 2b. Dacia Logan 16-slot Trunk Storage (standing directly behind rear bumper)
      if (ctx.onOpenCarTrunk) {
        const trunkPos = this.vehicle.getTrunkWorldPos();
        const dTrunk = Math.hypot(trunkPos.x - p.x, trunkPos.z - p.z);
        if (dTrunk <= 1.95) {
          consider(
            'car_trunk',
            `[E] Portbagaj Dacia Logan (${this.vehicle.getTrunkUsedCount()}/16 sloturi)`,
            0,
            dTrunk - 0.65,
            () => ctx.onOpenCarTrunk!()
          );
        }
      }

      // 2c. Abandoned Roadside Dacia Logan Trunks (scavenge survival loot)
      if (ctx.abandonedCars && ctx.onLootAbandonedCar) {
        for (const car of ctx.abandonedCars) {
          if (car.looted) continue;
          const dAb = Math.hypot(car.trunkX - p.x, car.trunkZ - p.z);
          if (dAb <= 2.35) {
            consider(
              `ab_car_${car.id}`,
              `[Tine E] Forteaza Portbagaj Masina Abandonata (${car.plate})`,
              1.4,
              dAb,
              () => ctx.onLootAbandonedCar!(car)
            );
          }
        }
      }

      // 3. Exterior Clues (Avizier Primaria Clue 1, station logbook Clue 5)
      for (const c of this.exteriorClues) {
        if (c.requiresPhoto || ctx.isClueCollected(c.clueId)) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d <= maxD + 0.6) {
          consider(`clue_${c.clueId}`, c.labelRo, 0, d, () => ctx.collectClue(c.clueId));
        }
      }

      // 4. Enterable Doors (Landmark interiors + 24+ Houses)
      for (const door of this.interiors.doors) {
        const d = Math.hypot(door.exteriorPos.x - p.x, door.exteriorPos.z - p.z);
        if (d <= maxD + 0.4) {
          if (door.locked) {
            if (this.inventory.hasItem('ranga')) {
              consider(`pry_${door.interiorId}`, RO.HUD.PROMPTS.PRY_DOOR, 3.0, d, () => {
                this.interiors.unlockDoor(door.interiorId);
                this.bus.emit('sfxTrigger', { id: 'crowbar_pry' });
                this.bus.emit('noiseEmitted', {
                  x: door.exteriorPos.x,
                  y: door.exteriorPos.y,
                  z: door.exteriorPos.z,
                  radius: CONSTANTS.PLAYER.NOISE_CROWBAR,
                  source: 'crowbar',
                });
                this.bus.emit('toast', { text: 'Ai fortat usa cu Ranga!', kind: 'success' });
              });
            } else {
              consider(`locked_${door.interiorId}`, RO.HUD.PROMPTS.LOCKED_DOOR, 0, d, () => {
                this.bus.emit('sfxTrigger', { id: 'door_locked' });
              });
            }
          } else {
            consider(`door_${door.interiorId}`, door.labelRo, 0, d, () => ctx.onEnterInterior(door.interiorId));
          }
        }
      }

      // 5. Sewer Manholes (hold E 1.5 s)
      const mh = this.sewer.findNearestManhole(p.x, p.z, 2.6, true);
      if (mh) {
        const d = Math.hypot(mh.x - p.x, mh.z - p.z);
        consider(`mh_${mh.id}`, `${RO.HUD.PROMPTS.ENTER_MANHOLE} (${mh.labelRo})`, 1.5, d, () => {
          ctx.onEnterSewer(mh.id);
        });
      }

      // 6. sewer outfall exterior grate escape (Route B - pry with Ranga)
      const dOut = Math.hypot(this.outfallPos.x - p.x, this.outfallPos.z - p.z);
      if (dOut <= 3.4) {
        if (this.inventory.hasItem('ranga')) {
          consider('escape_outfall', RO.HUD.PROMPTS.ESCAPE_OUTFALL, 3.0, dOut - 0.5, () => ctx.onOutfallEscape());
        } else {
          consider('escape_outfall_need', 'Gura de Evacuare — necesita Ranga pentru grilaj', 0, dOut - 0.5, () => {
            this.bus.emit('toast', { text: 'Ai nevoie de o Ranga pentru a forta grilajul!', kind: 'warn' });
          });
        }
      }
    } else if (ctx.layer === 'interior') {
      const cell = this.interiors.currentCell;
      if (cell) {
        // Exit door back to Branesti
        const dExit = Math.hypot(cell.exitDoorPos.x - p.x, cell.exitDoorPos.z - p.z);
        consider('int_exit', RO.HUD.PROMPTS.EXIT_INTERIOR, 0, dExit, () => ctx.onExitInterior());

        // Wall light switch beside entrance door (toggle stealth darkness)
        if (cell.lightSwitchPos && ctx.onToggleInteriorLamp) {
          const dSw = Math.hypot(cell.lightSwitchPos.x - p.x, cell.lightSwitchPos.z - p.z);
          if (dSw <= maxD) {
            consider(
              'int_lamp',
              cell.lampOn ? '[E] Stinge lumina din camera' : '[E] Aprinde lumina din camera',
              0,
              dSw,
              () => ctx.onToggleInteriorLamp!()
            );
          }
        }

        // Safe House personal micro-story note on kitchen counter
        if (cell.storyNote && ctx.onReadCustomNote) {
          const dStory = Math.hypot(cell.storyNote.pos.x - p.x, cell.storyNote.pos.z - p.z);
          if (dStory <= maxD) {
            consider(
              `int_story_${cell.id}`,
              `[E] Citeste — ${cell.storyNote.story.title}`,
              0,
              Math.max(0.15, dStory - 0.25),
              () => ctx.onReadCustomNote!(cell.storyNote!.story.title, cell.storyNote!.story.body)
            );
          }
        }

        // Functional interior Wardrobe hiding spot
        if (cell.hideSpotPos && ctx.onToggleWardrobeHide) {
          const dHide = Math.hypot(cell.hideSpotPos.x - p.x, cell.hideSpotPos.z - p.z);
          if (dHide <= maxD + 0.5) {
            consider(
              'int_wardrobe',
              ctx.isHiddenInWardrobe ? '[E] Iesi din dulap' : '[E] Ascunde-te in dulap',
              0,
              Math.max(0.15, dHide - 0.3),
              () => ctx.onToggleWardrobeHide!()
            );
          }
        }

        // Interior Clue (Clue 2 Canton, Clue 3 Magazin DVR, Clue 4 Politie, Clue 7 Licee)
        if (cell.cluePos && !ctx.isClueCollected(cell.cluePos.clueId)) {
          const dClue = Math.hypot(cell.cluePos.pos.x - p.x, cell.cluePos.pos.z - p.z);
          consider(`int_clue_${cell.cluePos.clueId}`, cell.cluePos.labelRo, 0, dClue, () =>
            ctx.collectClue(cell.cluePos!.clueId)
          );
        }

        // Corkboard in Forest Ranger Cabin
        if (cell.boardPos) {
          const dBoard = Math.hypot(cell.boardPos.x - p.x, cell.boardPos.z - p.z);
          consider('canton_board', RO.HUD.PROMPTS.OPEN_BOARD, 0, dBoard, () => ctx.onOpenBoard());
        }

        // Sculpted Bed in Forest Ranger Cabin or Safe House (generous reach around mattress)
        if (cell.restSpotPos) {
          const dRest = Math.hypot(cell.restSpotPos.x - p.x, cell.restSpotPos.z - p.z);
          if (dRest <= maxD + 0.85) {
            consider('int_rest', RO.HUD.PROMPTS.REST_SPOT, 0, Math.max(0.2, dRest - 0.5), () => ctx.onOpenRest());
          }
        }

        // Personal 40-Slot Home Vault & "Seteaza ACASA (HOME)" safe inside Safe Houses
        if (cell.vaultPos && ctx.onOpenVault) {
          const dVault = Math.hypot(cell.vaultPos.x - p.x, cell.vaultPos.z - p.z);
          if (dVault <= maxD + 0.6) {
            consider(
              'int_vault',
              '[E] Seif Personal (40 sloturi) & Seteaza ACASA (HOME)',
              0,
              Math.max(0.18, dVault - 0.45),
              () => ctx.onOpenVault!(cell.id, cell.titleRo)
            );
          }
        }

        // Police Station Armory Rack (Pistol 9mm + Pusca AR + Ammo - triggers 3-day Wanted pursuit)
        if (cell.armoryPos && ctx.onRaidPoliceArmory && !ctx.isPoliceArmoryLooted) {
          const dArm = Math.hypot(cell.armoryPos.x - p.x, cell.armoryPos.z - p.z);
          if (dArm <= maxD + 0.8) {
            consider(
              'int_police_armory',
              '[Tine E] Fura Rastelul Politiei (Pistol 9mm + Pusca AR · ATENTIE: CAUTAT 3 ZILE!)',
              2.2,
              Math.max(0.15, dArm - 0.55),
              () => ctx.onRaidPoliceArmory!()
            );
          }
        }

        // Cellar hatch into Sewer Network (Cantonul or Primaria)
        if (cell.cellarHatchPos) {
          const dHatch = Math.hypot(cell.cellarHatchPos.x - p.x, cell.cellarHatchPos.z - p.z);
          consider('int_hatch', RO.HUD.PROMPTS.ENTER_MANHOLE, 1.5, dHatch, () => {
            const mhId = cell.id === 'canton_silvic' ? 'manhole_12' : 'manhole_6';
            ctx.onEnterSewer(mhId);
          });
        }

        // Police Evidence Room recovery bag
        if (cell.evidenceBagPos && this.inventory.confiscatedBag.length > 0) {
          const dBag = Math.hypot(cell.evidenceBagPos.x - p.x, cell.evidenceBagPos.z - p.z);
          consider('evidence_bag', RO.HUD.PROMPTS.RECOVERY_BAG, 0, dBag, () => {
            const n = this.inventory.recoverConfiscatedItems();
            this.bus.emit('sfxTrigger', { id: 'pickup' });
            this.bus.emit('toast', { text: `Ai recuperat ${n} obiecte din Camera de Probe!`, kind: 'success' });
          });
        }

        // Safe House wardable openings (hold E 2.0 s)
        if (cell.isSafeHouse) {
          const wardItem = this.inventory.findBestWardItem();
          if (wardItem && this.wards.getIntegrity(cell.id) < 100) {
            for (const op of cell.wardOpenings) {
              const dOp = Math.hypot(op.x - p.x, op.z - p.z);
              if (dOp <= maxD) {
                const def = ITEM_DB[wardItem];
                consider(
                  `ward_${op.id}`,
                  `${RO.HUD.PROMPTS.WARD_OPENING} (${def.nameRo} +${def.wardValue}%)`,
                  CONSTANTS.WARDS.HOLD_APPLY_SEC,
                  dOp,
                  () => {
                    if (this.inventory.consumeItem(wardItem, 1)) {
                      const val = this.wards.applyWard(cell.id, def.wardValue ?? 25);
                      this.bus.emit('sfxTrigger', { id: 'ward_apply' });
                      this.bus.emit('toast', { text: `${RO.HUD.WARD_INTEGRITY}: ${Math.round(val)}%`, kind: 'success' });
                    }
                  }
                );
              }
            }
          }
        }
      }
    } else if (ctx.layer === 'sewer') {
      // Underground manhole exit ladders
      const mh = this.sewer.findNearestManhole(p.x, p.z, 3.0, false);
      if (mh) {
        const d = Math.hypot(mh.x - p.x, mh.z - p.z);
        if (mh.id === 'manhole_13') {
          // sewer outfall outfall directly from sewer
          if (this.inventory.hasItem('ranga')) {
            consider('sewer_escape', RO.HUD.PROMPTS.ESCAPE_OUTFALL, 3.0, d, () => ctx.onOutfallEscape());
          } else {
            consider(`sewer_exit_${mh.id}`, `${RO.HUD.PROMPTS.EXIT_MANHOLE} (${mh.labelRo})`, 0, d, () =>
              ctx.onExitSewer(mh.id)
            );
          }
        } else {
          consider(`sewer_exit_${mh.id}`, `${RO.HUD.PROMPTS.EXIT_MANHOLE} (${mh.labelRo})`, 0, d, () =>
            ctx.onExitSewer(mh.id)
          );
        }
      }
    }

    return best;
  }
}
