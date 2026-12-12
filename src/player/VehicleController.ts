import * as THREE from 'three';
import { RADIO_STATIONS, type RadioStationId } from '../audio/RadioBranesti';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { InputManager } from '../core/InputManager';
import type { ElevationModel } from '../gis/ElevationModel';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import { createSignTexture } from '../materials/StylizedPalette';
import type { CollisionSystem } from '../world/CollisionSystem';
import { createRomanianPlateTexture } from '../world/DaciaLoganBuilder';
import type { InventorySlot } from './InventorySystem';

export interface VehicleSaveState {
  x: number;
  y: number;
  z: number;
  rotY: number;
  fuel: number;
  hullHp?: number;
  stalled: boolean;
  headlightsOn: boolean;
  radioOn: boolean;
  radioStation?: RadioStationId;
  trunkSlots?: (InventorySlot | null)[];
}

/**
 * Drivable Romanian Dacia Logan sedan (IF 07 BRN) with an open hollow interior,
 * live animated dashboard gauges, rotating 3-spoke wheel, gear shifter, rain wipers,
 * suspension pitch/roll, and cockpit/chase camera switching.
 */
export class VehicleController {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public rotY = 0;
  public speed = 0;
  public fuel: number = CONSTANTS.VEHICLE.START_FUEL;
  public hullHp = 100;
  public isPlayerInside = false;
  public engineRunning = false;
  public headlightsOn = false;
  public doorsLocked = false;
  public radioOn = false;
  public radioStation: RadioStationId = 0;
  public stalled = false;
  public cameraMode: 'cockpit' | 'chase' = 'cockpit';
  public totalDrivenMeters = 0;
  public readonly trunkSlots: (InventorySlot | null)[] = new Array(16).fill(null);

  private bodyRig = new THREE.Group();
  private bodyPaintMat!: THREE.MeshStandardMaterial;
  private hoodSlopeMesh!: THREE.Mesh;
  private hoodSmokePuffs: THREE.Mesh[] = [];
  private radioCanvas!: HTMLCanvasElement;
  private radioCtx!: CanvasRenderingContext2D;
  private radioTex!: THREE.CanvasTexture;
  private onRadioCycleCb: ((station: RadioStationId) => void) | null = null;
  private wheelPivots: THREE.Group[] = [];
  private wheels: THREE.Mesh[] = [];
  private driverDoorPivot!: THREE.Group;
  private doorOpenAlpha = 0;
  private enterAnimTimer = 0;
  private enterCamFrom = new THREE.Vector3();
  private steeringWheel: THREE.Group;
  private driverHandsGroup: THREE.Group;
  private driverJacketMat!: THREE.MeshStandardMaterial;
  private driverGloveMat!: THREE.MeshStandardMaterial;
  private skidSfxCooldown = 0;
  private wiperLeft!: THREE.Group;
  private wiperRight!: THREE.Group;
  private dashLight: THREE.PointLight;
  private gaugeCanvas: HTMLCanvasElement;
  private gaugeCtx: CanvasRenderingContext2D;
  private gaugeTex: THREE.CanvasTexture;
  private gaugeRedrawTimer = 0;
  private steerAngle = 0;
  private pitchTilt = 0;
  private rollTilt = 0;
  private wiperPhase = 0;
  private elapsedSec = 0;
  private leftHeadlight: THREE.SpotLight;
  private rightHeadlight: THREE.SpotLight;
  private lightTargetL = new THREE.Object3D();
  private lightTargetR = new THREE.Object3D();
  private brakeMat: THREE.MeshBasicMaterial;
  private headLampMat: THREE.MeshBasicMaterial;
  private disposables: { dispose: () => void }[] = [];
  private engineNoiseTimer = 0;

  private elevation: ElevationModel;
  private collision: CollisionSystem;
  private input: InputManager;
  private bus: EventBus;

  constructor(
    spawn: { x: number; y: number; z: number; rotY: number },
    elevation: ElevationModel,
    collision: CollisionSystem,
    input: InputManager,
    bus: EventBus
  ) {
    this.elevation = elevation;
    this.collision = collision;
    this.input = input;
    this.bus = bus;

    this.root.name = 'DaciaLogan_IF07BRN';
    this.position.set(spawn.x, spawn.y, spawn.z);
    this.rotY = spawn.rotY;
    this.root.add(this.bodyRig);

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // Metallic silver-slate Romanian Dacia Logan paint & interior trim
    const bodyMat = track(new THREE.MeshStandardMaterial({ color: 0x7b8896, roughness: 0.36, metalness: 0.42 }));
    this.bodyPaintMat = bodyMat;
    const interiorMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.88 }));
    const seatFabricMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.94 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.82, metalness: 0.14 }));
    const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0xd2dce6, roughness: 0.2, metalness: 0.88 }));
    const glassMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xa4c8e0,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const tireMat = track(new THREE.MeshStandardMaterial({ color: PALETTE.carTire, roughness: 0.92 }));
    const rimMat = track(new THREE.MeshStandardMaterial({ color: 0xb2bcc8, roughness: 0.28, metalness: 0.78 }));
    this.headLampMat = track(new THREE.MeshBasicMaterial({ color: 0x808b99 }));
    this.brakeMat = track(new THREE.MeshBasicMaterial({ color: 0x6b1818 }));
    const amberMat = track(new THREE.MeshBasicMaterial({ color: 0xd98422 }));

    // Lower sedan hull: sculpted hood (+Z), hollow cabin floor, side doors, stepped rear sedan trunk (-Z)
    const hoodBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.56, 1.32)), bodyMat);
    hoodBase.position.set(0, 0.66, 1.44);
    hoodBase.castShadow = true;
    hoodBase.receiveShadow = true;
    const hoodSlope = new THREE.Mesh(track(new THREE.BoxGeometry(1.64, 0.12, 1.24)), bodyMat);
    hoodSlope.position.set(0, 0.96, 1.42);
    hoodSlope.rotation.x = 0.07;
    hoodSlope.castShadow = true;
    this.hoodSlopeMesh = hoodSlope;
    this.bodyRig.add(hoodBase, hoodSlope);

    // Engine damage smoke puffs (visible when hullHp < 35%)
    const smokeMat = track(
      new THREE.MeshBasicMaterial({ color: 0x2a2f36, transparent: true, opacity: 0.52, depthWrite: false })
    );
    const smokeGeo = track(new THREE.SphereGeometry(0.18, 7, 6));
    for (let s = 0; s < 4; s++) {
      const puff = new THREE.Mesh(smokeGeo, smokeMat);
      puff.visible = false;
      this.bodyRig.add(puff);
      this.hoodSmokePuffs.push(puff);
    }

    const floorPan = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.14, 2.7)), interiorMat);
    floorPan.position.set(0, 0.4, -0.36);
    this.bodyRig.add(floorPan);

    const doorPanelGeo = track(new THREE.BoxGeometry(0.11, 0.58, 2.28));
    const rubStripGeo = track(new THREE.BoxGeometry(0.03, 0.055, 2.18));
    const handleGeo = track(new THREE.BoxGeometry(0.04, 0.036, 0.16));
    // Sculpted wheel arches + exhaust tailpipe + roof whip antenna
    const archGeo = track(new THREE.BoxGeometry(0.09, 0.24, 0.78));
    for (const [ax, az] of [[-0.86, 1.32], [0.86, 1.32], [-0.86, -1.26], [0.86, -1.26]]) {
      const arch = new THREE.Mesh(archGeo, trimMat);
      arch.position.set(ax, 0.56, az);
      this.bodyRig.add(arch);
    }
    const exhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 0.26, 8)), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.54, 0.29, -2.22);
    const roofAnt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, 0.44, 6)), trimMat);
    roofAnt.position.set(0, 1.88, 0.42);
    roofAnt.rotation.x = -0.35;
    this.bodyRig.add(exhaust, roofAnt);

    // Driver-side hinged door pivot (+X side in local Logan cockpit coords) so stepping out visibly swings the door
    this.driverDoorPivot = new THREE.Group();
    this.driverDoorPivot.position.set(0.84, 0.7, 0.65);
    const drvFrontDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.58, 1.12)), bodyMat);
    drvFrontDoor.position.set(0, 0, -0.56);
    drvFrontDoor.castShadow = true;
    const drvInner = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.48, 1.02)), interiorMat);
    drvInner.position.set(-0.05, 0.02, -0.56);
    const drvRub = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.055, 1.08)), trimMat);
    drvRub.position.set(0.055, -0.1, -0.56);
    const drvHandle = new THREE.Mesh(handleGeo, trimMat);
    drvHandle.position.set(0.06, 0.16, -0.78);
    const drvMirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.1, 0.12)), trimMat);
    drvMirror.position.set(0.1, 0.34, -0.04);
    this.driverDoorPivot.add(drvFrontDoor, drvInner, drvRub, drvHandle, drvMirror);
    this.bodyRig.add(this.driverDoorPivot);

    // Driver-side rear door + full passenger-side door panel
    const drvRearDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.58, 1.14)), bodyMat);
    drvRearDoor.position.set(0.84, 0.7, -0.82);
    drvRearDoor.castShadow = true;
    const drvRearHandle = new THREE.Mesh(handleGeo, trimMat);
    drvRearHandle.position.set(0.9, 0.86, -0.62);
    this.bodyRig.add(drvRearDoor, drvRearHandle);

    {
      const sx = -0.84;
      const door = new THREE.Mesh(doorPanelGeo, bodyMat);
      door.position.set(sx, 0.7, -0.2);
      door.castShadow = true;
      const innerCard = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.48, 2.1)), interiorMat);
      innerCard.position.set(sx + 0.05, 0.72, -0.2);
      const rub = new THREE.Mesh(rubStripGeo, trimMat);
      rub.position.set(sx - 0.055, 0.6, -0.2);
      const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.1, 0.12)), trimMat);
      mirror.position.set(sx - 0.1, 1.04, 0.62);
      for (const hz of [0.22, -0.58]) {
        const handle = new THREE.Mesh(handleGeo, trimMat);
        handle.position.set(sx - 0.06, 0.86, hz);
        this.bodyRig.add(handle);
      }
      this.bodyRig.add(door, innerCard, rub, mirror);
    }

    // Classic stepped Dacia Logan sedan trunk
    const rearTrunk = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.64, 0.96)), bodyMat);
    rearTrunk.position.set(0, 0.72, -1.66);
    rearTrunk.castShadow = true;
    const trunkLid = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.12, 0.9)), bodyMat);
    trunkLid.position.set(0, 1.04, -1.66);
    trunkLid.rotation.x = -0.04;
    const trunkChrome = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.045, 0.03)), chromeMat);
    trunkChrome.position.set(0, 0.92, -2.15);
    this.bodyRig.add(rearTrunk, trunkLid, trunkChrome);

    // Open hollow greenhouse: roof, sloped A/B/C pillars, and clear glass
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.54, 0.075, 1.72)), bodyMat);
    roof.position.set(0, 1.66, -0.22);
    roof.castShadow = true;
    this.bodyRig.add(roof);

    const aPillarGeo = track(new THREE.BoxGeometry(0.065, 0.72, 0.075));
    for (const sx of [-0.76, 0.76]) {
      const ap = new THREE.Mesh(aPillarGeo, bodyMat);
      ap.position.set(sx, 1.32, 0.74);
      ap.rotation.x = -0.44;
      const bp = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.68, 0.085)), trimMat);
      bp.position.set(sx, 1.32, -0.18);
      const cp = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.72, 0.16)), bodyMat);
      cp.position.set(sx, 1.32, -1.12);
      cp.rotation.x = 0.36;
      this.bodyRig.add(ap, bp, cp);
    }

    const windshield = new THREE.Mesh(track(new THREE.PlaneGeometry(1.46, 0.72)), glassMat);
    windshield.position.set(0, 1.33, 0.76);
    windshield.rotation.x = -0.44;
    const rearGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(1.44, 0.66)), glassMat);
    rearGlass.position.set(0, 1.33, -1.16);
    rearGlass.rotation.x = 0.36;
    this.bodyRig.add(windshield, rearGlass);

    // Animated twin windshield wipers
    const wiperBladeGeo = track(new THREE.BoxGeometry(0.52, 0.018, 0.018));
    this.wiperLeft = new THREE.Group();
    this.wiperLeft.position.set(0.32, 1.04, 0.94);
    const wlBlade = new THREE.Mesh(wiperBladeGeo, trimMat);
    wlBlade.position.set(-0.22, 0.04, 0);
    this.wiperLeft.add(wlBlade);

    this.wiperRight = new THREE.Group();
    this.wiperRight.position.set(-0.24, 1.04, 0.94);
    const wrBlade = new THREE.Mesh(wiperBladeGeo, trimMat);
    wrBlade.position.set(-0.22, 0.04, 0);
    this.wiperRight.add(wrBlade);
    this.bodyRig.add(this.wiperLeft, this.wiperRight);

    // Rearview mirror on ceiling stem with reflective tinted glass
    const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.046, 0.022)), trimMat);
    mirror.position.set(0, 1.6, 0.56);
    const mirrorGlass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.165, 0.036)),
      track(new THREE.MeshStandardMaterial({ color: 0x627a94, roughness: 0.08, metalness: 0.92 }))
    );
    mirrorGlass.position.set(0, 1.6, 0.548);
    mirrorGlass.rotation.y = Math.PI;
    const mirrorStem = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.06, 0.016)), trimMat);
    mirrorStem.position.set(0, 1.63, 0.56);
    this.bodyRig.add(mirror, mirrorGlass, mirrorStem);

    // Dacia Logan sculpted dashboard, center radio console & 3D gear shifter
    const dash = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 0.34, 0.46)), interiorMat);
    dash.position.set(0, 0.94, 0.62);
    const binnacleHood = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.14, 0.32)), interiorMat);
    binnacleHood.position.set(0.36, 1.12, 0.56);
    this.bodyRig.add(dash, binnacleHood);

    // Center console with live amber Radio Branesti display + AC knobs + gear shifter
    const consoleBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.46, 0.52)), trimMat);
    consoleBox.position.set(0, 0.72, 0.46);
    this.radioCanvas = document.createElement('canvas');
    this.radioCanvas.width = 192;
    this.radioCanvas.height = 96;
    this.radioCtx = this.radioCanvas.getContext('2d')!;
    this.radioTex = track(new THREE.CanvasTexture(this.radioCanvas));
    this.radioTex.colorSpace = THREE.SRGBColorSpace;
    this.redrawRadioFace();
    const radioFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.28, 0.16)),
      track(new THREE.MeshBasicMaterial({ map: this.radioTex }))
    );
    radioFace.position.set(0, 0.94, 0.38);
    radioFace.rotation.y = Math.PI;
    // Gear lever + leather boot
    const shifterBoot = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.11, 8)), interiorMat);
    shifterBoot.position.set(0, 0.68, 0.18);
    const shifterRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6)), chromeMat);
    shifterRod.position.set(0, 0.78, 0.18);
    const shifterKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 8, 8)), trimMat);
    shifterKnob.position.set(0, 0.9, 0.18);
    this.bodyRig.add(consoleBox, radioFace, shifterBoot, shifterRod, shifterKnob);

    // Live animated instrument cluster canvas
    this.gaugeCanvas = document.createElement('canvas');
    this.gaugeCanvas.width = 256;
    this.gaugeCanvas.height = 96;
    this.gaugeCtx = this.gaugeCanvas.getContext('2d')!;
    this.gaugeTex = track(new THREE.CanvasTexture(this.gaugeCanvas));
    this.gaugeTex.colorSpace = THREE.SRGBColorSpace;
    this.redrawGauges();

    const gaugePanel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.46, 0.16)),
      track(new THREE.MeshBasicMaterial({ map: this.gaugeTex }))
    );
    gaugePanel.position.set(0.36, 1.07, 0.38);
    gaugePanel.rotation.y = Math.PI;
    this.bodyRig.add(gaugePanel);

    // 3-spoke Dacia steering wheel with center emblem
    this.steeringWheel = new THREE.Group();
    this.steeringWheel.position.set(0.36, 1.06, 0.28);
    this.steeringWheel.rotation.x = 0.34;
    const wheelRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.175, 0.022, 8, 22)), trimMat);
    const spokeH = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.034, 0.022)), trimMat);
    const spokeV = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.15, 0.022)), trimMat);
    spokeV.position.set(0, -0.08, 0);
    const wheelHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.056, 0.04, 12)), interiorMat);
    wheelHub.rotation.x = Math.PI / 2;
    const wheelEmblem = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.036, 0.01)), chromeMat);
    wheelEmblem.position.set(0, 0, -0.024);
    this.steeringWheel.add(wheelRing, spokeH, spokeV, wheelHub, wheelEmblem);

    // Visible gloved driver hands gripping the 9-and-3 positions of the Dacia steering wheel
    this.driverJacketMat = track(new THREE.MeshStandardMaterial({ color: 0x354836, roughness: 0.9 }));
    this.driverGloveMat = track(new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.78 }));
    this.driverHandsGroup = new THREE.Group();
    const dArmGeo = track(new THREE.CylinderGeometry(0.034, 0.044, 0.3, 8));
    dArmGeo.rotateX(Math.PI / 2);
    const dGloveGeo = track(new THREE.BoxGeometry(0.068, 0.056, 0.082));
    for (const side of [-1, 1]) {
      const glove = new THREE.Mesh(dGloveGeo, this.driverGloveMat);
      glove.position.set(side * 0.155, 0.088, -0.016);
      glove.rotation.z = side * -0.34;
      const forearm = new THREE.Mesh(dArmGeo, this.driverJacketMat);
      forearm.position.set(side * 0.195, -0.02, -0.155);
      forearm.rotation.set(0.26, side * -0.22, 0);
      this.driverHandsGroup.add(glove, forearm);
    }
    this.driverHandsGroup.visible = false;
    this.steeringWheel.add(this.driverHandsGroup);
    this.bodyRig.add(this.steeringWheel);

    this.dashLight = new THREE.PointLight(0xffb464, 0, 2.4, 1.6);
    this.dashLight.position.set(0.18, 1.24, 0.24);
    this.bodyRig.add(this.dashLight);

    // Sculpted front seats with headrests
    const seatBackGeo = track(new THREE.BoxGeometry(0.5, 0.62, 0.13));
    const headRestGeo = track(new THREE.BoxGeometry(0.24, 0.18, 0.1));
    for (const sx of [-0.38, 0.38]) {
      const seatBack = new THREE.Mesh(seatBackGeo, seatFabricMat);
      seatBack.position.set(sx, 0.86, -0.44);
      const hr = new THREE.Mesh(headRestGeo, seatFabricMat);
      hr.position.set(sx, 1.26, -0.44);
      this.bodyRig.add(seatBack, hr);
    }

    // Dacia Logan front grille with chrome crest & molded bumpers
    const grilleTex = createSignTexture(256, 72, (ctx, w, h) => {
      ctx.fillStyle = '#151920';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#262c36';
      for (let y = 10; y < h - 8; y += 14) ctx.fillRect(10, y, w - 20, 6);
      ctx.fillStyle = '#d6dde6';
      ctx.fillRect(6, 4, w - 12, 8);
      ctx.beginPath();
      ctx.moveTo(w / 2 - 22, 12);
      ctx.lineTo(w / 2 + 22, 12);
      ctx.lineTo(w / 2 + 16, 44);
      ctx.lineTo(w / 2, 58);
      ctx.lineTo(w / 2 - 16, 44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1c4d8c';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 16, 17);
      ctx.lineTo(w / 2 + 16, 17);
      ctx.lineTo(w / 2 + 12, 41);
      ctx.lineTo(w / 2, 51);
      ctx.lineTo(w / 2 - 12, 41);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4f7fb';
      ctx.font = '800 11px Bahnschrift, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DACIA', w / 2, 31);
    });
    track(grilleTex);
    const grille = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.92, 0.24)),
      track(new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.35, metalness: 0.45 }))
    );
    grille.position.set(0, 0.72, 2.13);
    const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.24, 0.22)), bodyMat);
    bumperF.position.set(0, 0.38, 2.1);
    const bumperR = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.24, 0.22)), bodyMat);
    bumperR.position.set(0, 0.38, -2.1);
    this.bodyRig.add(grille, bumperF, bumperR);

    // Front & rear IF 07 BRN license plates
    const plateTex = track(createRomanianPlateTexture(CONSTANTS.VEHICLE.PLATE));
    const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex }));
    const plateGeo = track(new THREE.PlaneGeometry(0.56, 0.14));
    const frontPlate = new THREE.Mesh(plateGeo, plateMat);
    frontPlate.position.set(0, 0.44, 2.22);
    const rearPlate = new THREE.Mesh(plateGeo, plateMat);
    rearPlate.position.set(0, 0.7, -2.15);
    rearPlate.rotation.y = Math.PI;
    this.bodyRig.add(frontPlate, rearPlate);

    // Rectangular Logan headlights, amber corner turn lights, lower fog lamps & tall vertical taillights
    const headGeo = track(new THREE.BoxGeometry(0.32, 0.17, 0.06));
    const indGeo = track(new THREE.BoxGeometry(0.08, 0.15, 0.06));
    const fogGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10));
    fogGeo.rotateX(Math.PI / 2);
    const tailTallGeo = track(new THREE.BoxGeometry(0.24, 0.34, 0.06));
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(headGeo, this.headLampMat);
      hl.position.set(sx, 0.74, 2.12);
      const ind = new THREE.Mesh(indGeo, amberMat);
      ind.position.set(sx + Math.sign(sx) * 0.18, 0.74, 2.11);
      const fog = new THREE.Mesh(fogGeo, this.headLampMat);
      fog.position.set(sx * 0.92, 0.42, 2.2);
      const tl = new THREE.Mesh(tailTallGeo, this.brakeMat);
      tl.position.set(sx * 1.04, 0.82, -2.15);
      this.bodyRig.add(hl, ind, fog, tl);
    }

    // 4 alloy wheels mounted via steering pivots (front wheels visually turn left/right!)
    const wheelGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16));
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10));
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8));
    hubGeo.rotateZ(Math.PI / 2);
    const wheelCoords: [number, number][] = [
      [-0.86, 1.32],
      [0.86, 1.32],
      [-0.86, -1.26],
      [0.86, -1.26],
    ];
    for (const [wx, wz] of wheelCoords) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.32, wz);
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const hub = new THREE.Mesh(hubGeo, trimMat);
      w.add(rim, hub);
      piv.add(w);
      this.root.add(piv);
      this.wheelPivots.push(piv);
      this.wheels.push(w);
    }

    // Dual headlight beams
    this.leftHeadlight = new THREE.SpotLight(0xfff3d4, 0, 62, 0.56, 0.52, 1.2);
    this.leftHeadlight.position.set(-0.66, 0.78, 2.16);
    this.lightTargetL.position.set(-0.66, 0.18, 26);
    this.leftHeadlight.target = this.lightTargetL;

    this.rightHeadlight = new THREE.SpotLight(0xfff3d4, 0, 62, 0.56, 0.52, 1.2);
    this.rightHeadlight.position.set(0.66, 0.78, 2.16);
    this.lightTargetR.position.set(0.66, 0.18, 26);
    this.rightHeadlight.target = this.lightTargetR;

    this.bodyRig.add(this.leftHeadlight, this.lightTargetL, this.rightHeadlight, this.lightTargetR);
    this.syncTransform();
  }

  private redrawGauges(): void {
    const ctx = this.gaugeCtx;
    const w = this.gaugeCanvas.width;
    const h = this.gaugeCanvas.height;
    ctx.fillStyle = '#0c1017';
    ctx.fillRect(0, 0, w, h);

    const kmh = Math.min(180, Math.abs(this.speed) * 3.6);
    const speedFrac = kmh / 180;
    const rpmFrac = this.engineRunning ? Math.min(1, 0.16 + ((kmh % 42) / 42) * 0.62 + (speedFrac > 0.02 ? 0.12 : 0)) : 0;

    // Left RPM dial & right km/h speedometer with Dacia amber backlight and live red needles
    const dials = [
      { cx: 64, frac: rpmFrac, label: 'RPM' },
      { cx: 192, frac: speedFrac, label: 'KM/H' },
    ];
    for (const d of dials) {
      ctx.strokeStyle = this.engineRunning ? '#ff9138' : '#3a424f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(d.cx, 50, 32, Math.PI * 0.78, Math.PI * 2.22);
      ctx.stroke();

      const ang = Math.PI * 0.78 + d.frac * (Math.PI * 1.44);
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(d.cx, 50);
      ctx.lineTo(d.cx + Math.cos(ang) * 26, 50 + Math.sin(ang) * 26);
      ctx.stroke();

      ctx.fillStyle = '#d2dce8';
      ctx.beginPath();
      ctx.arc(d.cx, 50, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#9aa8ba';
      ctx.font = '700 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, d.cx, 74);
    }

    // Center amber Logan LCD with digital km/h + fuel bar
    ctx.fillStyle = this.engineRunning ? '#2b1808' : '#12161e';
    ctx.fillRect(102, 18, 52, 46);
    ctx.strokeStyle = '#5c3c1e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(102, 18, 52, 46);

    ctx.fillStyle = this.engineRunning ? '#ff9f43' : '#4a5568';
    ctx.font = '800 16px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(kmh)}`, 128, 38);

    // Fuel mini bar
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(108, 48, 40, 8);
    ctx.fillStyle = this.fuel > 20 ? '#52ff9a' : '#ff4d4d';
    ctx.fillRect(108, 48, Math.round(40 * (this.fuel / 100)), 8);

    // Headlight & Check-Engine damage indicator
    ctx.fillStyle = this.hullHp < 40 ? '#ff4d4d' : this.headlightsOn ? '#4da3ff' : '#26303d';
    ctx.font = '700 10px Consolas, monospace';
    ctx.fillText(this.hullHp < 40 ? 'CHECK' : this.headlightsOn ? 'FAZA' : 'LOGAN', 128, 84);

    this.gaugeTex.needsUpdate = true;
  }

  private redrawRadioFace(): void {
    const ctx = this.radioCtx;
    const w = this.radioCanvas.width;
    const h = this.radioCanvas.height;
    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = this.radioStation > 0 ? '#241408' : '#101318';
    ctx.fillRect(14, 12, w - 28, 32);
    ctx.strokeStyle = this.radioStation > 0 ? '#ff8c2e' : '#3a424d';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 12, w - 28, 32);
    ctx.fillStyle = this.radioStation > 0 ? '#ff9d3b' : '#5e6b7c';
    ctx.font = '700 15px Consolas, monospace';
    ctx.textAlign = 'center';
    const st = RADIO_STATIONS[this.radioStation];
    ctx.fillText(this.radioStation > 0 ? `${st.freq} · BRN` : 'RADIO OFF [G]', w / 2, 33);
    for (const kx of [46, 96, 146]) {
      ctx.strokeStyle = '#6c7788';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kx, 70, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.radioTex.needsUpdate = true;
  }

  public setRadioCycleCallback(cb: (station: RadioStationId) => void): void {
    this.onRadioCycleCb = cb;
  }

  public getTrunkWorldPos(): THREE.Vector3 {
    const fwdX = Math.sin(this.rotY);
    const fwdZ = Math.cos(this.rotY);
    return new THREE.Vector3(this.position.x - fwdX * 2.25, this.position.y + 0.85, this.position.z - fwdZ * 2.25);
  }

  public getTrunkUsedCount(): number {
    return this.trunkSlots.filter((s) => s !== null).length;
  }

  public depositToTrunk(itemId: ItemId, count = 1): boolean {
    const def = ITEM_DB[itemId];
    for (const s of this.trunkSlots) {
      if (s && s.itemId === itemId && s.count + count <= def.maxStack) {
        s.count += count;
        return true;
      }
    }
    const emptyIdx = this.trunkSlots.findIndex((s) => s === null);
    if (emptyIdx === -1) return false;
    this.trunkSlots[emptyIdx] = { itemId, count };
    return true;
  }

  public withdrawFromTrunk(slotIdx: number): InventorySlot | null {
    const cur = this.trunkSlots[slotIdx];
    if (!cur) return null;
    this.trunkSlots[slotIdx] = null;
    return cur;
  }

  public applyDamage(amount: number): void {
    this.hullHp = Math.max(0, this.hullHp - amount);
    this.updateDamageVisuals();
    if (this.hullHp <= 0 && !this.stalled) {
      this.stalled = true;
      this.engineRunning = false;
      this.bus.emit('toast', { text: 'Dacia Logan a luat daune grave la motor! Repara cu Piese sau Bateria Auto.', kind: 'danger' });
    }
  }

  private updateDamageVisuals(): void {
    if (this.hullHp >= 70) {
      this.bodyPaintMat.color.setHex(0x7b8896);
      this.bodyPaintMat.roughness = 0.36;
      this.hoodSlopeMesh.rotation.set(0.07, 0, 0);
    } else if (this.hullHp >= 35) {
      this.bodyPaintMat.color.setHex(0x636e7a);
      this.bodyPaintMat.roughness = 0.56;
      this.hoodSlopeMesh.rotation.set(0.11, 0, 0.025);
    } else {
      this.bodyPaintMat.color.setHex(0x4b525c);
      this.bodyPaintMat.roughness = 0.74;
      this.hoodSlopeMesh.rotation.set(0.16, 0, -0.045);
    }
  }

  public get isSafeStealthShelter(): boolean {
    return this.isPlayerInside && this.doorsLocked && !this.engineRunning && !this.headlightsOn;
  }

  public applyCharacterColors(jacketHex: number, gloveHex: number): void {
    this.driverJacketMat.color.setHex(jacketHex);
    this.driverGloveMat.color.setHex(gloveHex);
  }

  public enter(autoHeadlights = false, fromCamPos?: THREE.Vector3): void {
    this.isPlayerInside = true;
    this.doorsLocked = true;
    this.doorOpenAlpha = 1.0;
    this.enterAnimTimer = 0.8;
    if (fromCamPos) {
      this.enterCamFrom.copy(fromCamPos);
    } else {
      const leftX = Math.cos(this.rotY);
      const leftZ = -Math.sin(this.rotY);
      this.enterCamFrom.set(this.position.x + leftX * 1.75, this.position.y + 1.58, this.position.z + leftZ * 1.75);
    }
    this.engineRunning = !this.stalled && this.fuel > 0;
    if (autoHeadlights && !this.stalled) {
      this.headlightsOn = true;
    }
    this.bus.emit('sfxTrigger', { id: 'car_door' });
    this.redrawGauges();
    if (this.stalled) {
      this.bus.emit('toast', { text: RO.HUD.CAR_HUD.STALLED, kind: 'warn' });
    }
  }

  public exit(): { pos: THREE.Vector3; yaw: number; startCamPos: THREE.Vector3 } {
    const fwdX = Math.sin(this.rotY);
    const fwdZ = Math.cos(this.rotY);
    const leftX = Math.cos(this.rotY);
    const leftZ = -Math.sin(this.rotY);
    const startCamPos = new THREE.Vector3(
      this.position.x + leftX * 0.36 - fwdX * 0.12,
      this.position.y + 1.41,
      this.position.z + leftZ * 0.36 - fwdZ * 0.12
    );

    this.isPlayerInside = false;
    this.engineRunning = false;
    this.speed = 0;
    this.doorOpenAlpha = 1.0;
    this.bus.emit('sfxTrigger', { id: 'car_door' });

    // Try driver-side exterior first; fall back to passenger-side or rear if parked tight against a wall
    const candidates: [number, number][] = [
      [this.position.x + leftX * 1.85, this.position.z + leftZ * 1.85],
      [this.position.x - leftX * 1.85, this.position.z - leftZ * 1.85],
      [this.position.x - fwdX * 2.85, this.position.z - fwdZ * 2.85],
    ];
    let chosenX = candidates[0][0];
    let chosenZ = candidates[0][1];
    for (const [cx, cz] of candidates) {
      const test = this.collision.resolveCapsuleMove(
        this.position.x,
        this.position.z,
        cx,
        cz,
        this.position.y,
        1.7,
        0.42,
        'exterior'
      );
      if (!test.collided) {
        chosenX = cx;
        chosenZ = cz;
        break;
      }
    }

    const wy = this.elevation.getWalkableHeight(chosenX, chosenZ);
    // Face forward parallel with the Dacia Logan (natural step-out angle, no jarring spin)
    const exitYaw = Math.atan2(-fwdX, -fwdZ);
    return { pos: new THREE.Vector3(chosenX, wy, chosenZ), yaw: exitYaw, startCamPos };
  }

  public refuel(amount = 50): void {
    this.fuel = Math.min(100, this.fuel + amount);
    this.bus.emit('toast', { text: `${RO.HUD.FUEL}: ${Math.round(this.fuel)}%`, kind: 'success' });
  }

  public repairStall(): void {
    this.stalled = false;
    this.hullHp = 100;
    this.updateDamageVisuals();
    this.redrawGauges();
    this.bus.emit('toast', { text: 'Dacia Logan IF 07 BRN a fost reparata! Motorul si caroseria sunt 100%.', kind: 'success' });
  }

  public update(dt: number, camera: THREE.PerspectiveCamera, isRaining: boolean, reduceMotion = false): void {
    this.elapsedSec += dt;
    this.skidSfxCooldown = Math.max(0, this.skidSfxCooldown - dt);
    let targetPitch = 0;
    let targetRoll = 0;
    this.driverHandsGroup.visible = this.isPlayerInside && this.cameraMode === 'cockpit';

    if (this.isPlayerInside) {
      if (this.input.wasActionPressed('headlights')) {
        this.headlightsOn = !this.headlightsOn;
        this.bus.emit('sfxTrigger', { id: 'flashlight_click' });
      }
      if (this.input.wasActionPressed('horn')) {
        this.bus.emit('sfxTrigger', { id: 'car_horn' });
        this.bus.emit('noiseEmitted', {
          x: this.position.x,
          y: this.position.y + 1,
          z: this.position.z,
          radius: CONSTANTS.VEHICLE.NOISE_HORN,
          source: 'vehicle',
        });
      }
      if (this.input.wasActionPressed('carCamera')) {
        this.cameraMode = this.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
      }
      if (this.input.wasActionPressed('carRadio')) {
        this.radioStation = ((this.radioStation + 1) % 4) as RadioStationId;
        this.radioOn = this.radioStation > 0;
        this.redrawRadioFace();
        this.bus.emit('sfxTrigger', { id: 'radio_click' });
        this.onRadioCycleCb?.(this.radioStation);
      }

      const throttle =
        (this.input.isActionDown('moveForward') ? 1 : 0) - (this.input.isActionDown('moveBackward') ? 1 : 0);
      const steer =
        (this.input.isActionDown('moveLeft') ? 1 : 0) - (this.input.isActionDown('moveRight') ? 1 : 0);
      const handbrake = this.input.isActionDown('jump');

      const targetSteerVis = steer * 0.95;
      this.steerAngle += (targetSteerVis - this.steerAngle) * Math.min(1, dt * 10);
      this.steeringWheel.rotation.z = this.steerAngle;
      // Visually pivot front wheels left/right
      if (this.wheelPivots.length >= 2) {
        this.wheelPivots[0].rotation.y = this.steerAngle * 0.42;
        this.wheelPivots[1].rotation.y = this.steerAngle * 0.42;
      }

      if (!this.stalled && this.fuel > 0) {
        if (Math.abs(throttle) > 0.05) {
          this.engineRunning = true;
        }
        if (handbrake) {
          const dec = CONSTANTS.VEHICLE.BRAKE_DECEL * dt;
          if (Math.abs(this.speed) <= dec) this.speed = 0;
          else this.speed -= Math.sign(this.speed) * dec;
          if (Math.abs(this.speed) < 0.1 && throttle === 0) {
            this.engineRunning = false;
          }
          if (Math.abs(this.speed) > 1) targetPitch = 0.032;
          if (Math.abs(this.speed) > 6.5 && this.skidSfxCooldown <= 0) {
            this.skidSfxCooldown = 0.85;
            this.bus.emit('sfxTrigger', { id: 'car_skid', volume: 0.65 });
          }
        } else if (throttle > 0) {
          this.speed = Math.min(CONSTANTS.VEHICLE.MAX_SPEED, this.speed + CONSTANTS.VEHICLE.ACCEL * dt);
          targetPitch = -0.022;
        } else if (throttle < 0) {
          if (this.speed > 0.5) {
            this.speed = Math.max(0, this.speed - CONSTANTS.VEHICLE.BRAKE_DECEL * dt);
            targetPitch = 0.034;
          } else {
            this.speed = Math.max(-CONSTANTS.VEHICLE.MAX_REVERSE_SPEED, this.speed - CONSTANTS.VEHICLE.ACCEL * 0.6 * dt);
          }
        } else {
          const drag = CONSTANTS.VEHICLE.DRAG * dt;
          if (Math.abs(this.speed) <= drag) this.speed = 0;
          else this.speed -= Math.sign(this.speed) * drag;
        }
      } else {
        this.engineRunning = false;
        this.speed *= Math.max(0, 1 - dt * 4);
      }

      if (Math.abs(this.speed) > 0.15) {
        const steerScale = Math.min(1, Math.abs(this.speed) / 4.5) * (1 - Math.abs(this.speed) / 36);
        this.rotY += steer * CONSTANTS.VEHICLE.STEER_RATE * steerScale * Math.sign(this.speed) * dt;
        targetRoll = -steer * Math.min(0.045, (Math.abs(this.speed) / 20) * 0.04);
      }

      const dist = this.speed * dt;
      if (Math.abs(dist) > 0.0005) {
        const nx = this.position.x + Math.sin(this.rotY) * dist;
        const nz = this.position.z + Math.cos(this.rotY) * dist;
        const resolved = this.collision.resolveCapsuleMove(
          this.position.x,
          this.position.z,
          nx,
          nz,
          this.position.y,
          1.7,
          1.25,
          'exterior'
        );
        if (resolved.collided) {
          const impact = Math.abs(this.speed);
          if (impact > 6.5) {
            this.applyDamage(Math.min(28, (impact - 5.5) * 2.4));
            this.bus.emit('sfxTrigger', { id: 'footstep_land', volume: 0.9 });
          }
          this.speed *= 0.25;
        }
        const moved = Math.hypot(resolved.x - this.position.x, resolved.z - this.position.z);
        this.position.x = resolved.x;
        this.position.z = resolved.z;
        this.totalDrivenMeters += moved;
        this.fuel = Math.max(0, this.fuel - moved * CONSTANTS.VEHICLE.FUEL_DRAIN_PER_METER);
        if (this.fuel <= 0) {
          this.engineRunning = false;
          this.bus.emit('toast', { text: 'Rezervorul Daciei Logan IF 07 BRN s-a golit!', kind: 'warn' });
        }
        for (const w of this.wheels) {
          w.rotation.x += dist / 0.32;
        }
      }

      if (this.engineRunning) {
        this.engineNoiseTimer -= dt;
        if (this.engineNoiseTimer <= 0) {
          this.engineNoiseTimer = 0.7;
          const mult = isRaining ? CONSTANTS.PLAYER.RAIN_NOISE_MULT : 1.0;
          this.bus.emit('noiseEmitted', {
            x: this.position.x,
            y: this.position.y + 0.8,
            z: this.position.z,
            radius: CONSTANTS.VEHICLE.NOISE_ENGINE * mult,
            source: 'vehicle',
          });
        }
      }

      // Sweep windshield wipers automatically in rain
      if (isRaining && this.engineRunning) {
        this.wiperPhase += dt * 4.4;
        const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.15;
        this.wiperLeft.rotation.z = -sweep;
        this.wiperRight.rotation.z = -sweep;
      } else {
        this.wiperLeft.rotation.z *= Math.max(0, 1 - dt * 6);
        this.wiperRight.rotation.z *= Math.max(0, 1 - dt * 6);
      }

      this.gaugeRedrawTimer -= dt;
      if (this.gaugeRedrawTimer <= 0) {
        this.gaugeRedrawTimer = 0.12;
        this.redrawGauges();
      }

      this.brakeMat.color.setHex(throttle < 0 || handbrake ? 0xff2828 : 0x6b1818);
      this.dashLight.intensity = this.engineRunning ? 1.7 : 0.45;
      this.pitchTilt += (targetPitch - this.pitchTilt) * Math.min(1, dt * 8);
      this.rollTilt += (targetRoll - this.rollTilt) * Math.min(1, dt * 8);
      this.syncTransform();
      if (this.enterAnimTimer > 0) {
        this.enterAnimTimer = Math.max(0, this.enterAnimTimer - dt);
      }
      this.updateCamera(camera, reduceMotion);
    } else {
      this.speed = 0;
      this.dashLight.intensity = 0;
      this.pitchTilt *= Math.max(0, 1 - dt * 6);
      this.rollTilt *= Math.max(0, 1 - dt * 6);
      this.syncTransform();
    }

    // Smoothly close driver door after player steps out
    if (this.doorOpenAlpha > 0) {
      this.doorOpenAlpha = Math.max(0, this.doorOpenAlpha - dt * 1.45);
      const swing = Math.sin(this.doorOpenAlpha * Math.PI) * 0.95;
      this.driverDoorPivot.rotation.y = -swing;
    } else {
      this.driverDoorPivot.rotation.y = 0;
    }

    // Animate hood engine smoke when heavily damaged (< 35% hullHp)
    const smoking = this.hullHp < 35;
    for (let s = 0; s < this.hoodSmokePuffs.length; s++) {
      const puff = this.hoodSmokePuffs[s];
      puff.visible = smoking;
      if (smoking) {
        const phase = (this.elapsedSec * 0.85 + s * 0.25) % 1;
        puff.position.set(
          Math.sin(this.elapsedSec * 2 + s) * 0.18,
          1.05 + phase * 1.15,
          1.42 - phase * 0.35
        );
        puff.scale.setScalar(0.55 + phase * 1.45);
      }
    }

    const hlIntensity = this.headlightsOn ? 92 : 0;
    this.leftHeadlight.intensity = hlIntensity;
    this.rightHeadlight.intensity = hlIntensity;
    this.headLampMat.color.setHex(this.headlightsOn ? 0xfff5d6 : 0x808b99);
  }

  private syncTransform(): void {
    this.position.y = this.elevation.getWalkableHeight(this.position.x, this.position.z) + 0.14;
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.rotY, 0);
    const idleVib = this.engineRunning ? Math.sin(this.elapsedSec * 42) * 0.0025 : 0;
    this.bodyRig.position.y = idleVib;
    this.bodyRig.rotation.set(this.pitchTilt, 0, this.rollTilt);
  }

  private updateCamera(camera: THREE.PerspectiveCamera, reduceMotion = false): void {
    const fwdX = Math.sin(this.rotY);
    const fwdZ = Math.cos(this.rotY);
    const leftX = Math.cos(this.rotY);
    const leftZ = -Math.sin(this.rotY);

    if (this.cameraMode === 'cockpit') {
      const eyeX = this.position.x + leftX * 0.36 - fwdX * 0.12;
      const eyeY = this.position.y + 1.41 + (reduceMotion ? 0 : this.bodyRig.position.y);
      const eyeZ = this.position.z + leftZ * 0.36 - fwdZ * 0.12;
      if (this.enterAnimTimer > 0 && !reduceMotion) {
        const a = 1 - this.enterAnimTimer / 0.8;
        const ease = 1 - Math.pow(1 - a, 3);
        camera.position.set(
          THREE.MathUtils.lerp(this.enterCamFrom.x, eyeX, ease),
          THREE.MathUtils.lerp(this.enterCamFrom.y, eyeY, ease),
          THREE.MathUtils.lerp(this.enterCamFrom.z, eyeZ, ease)
        );
      } else {
        camera.position.set(eyeX, eyeY, eyeZ);
      }
      camera.lookAt(eyeX + fwdX * 24, eyeY - 0.15, eyeZ + fwdZ * 24);
    } else {
      camera.position.set(
        this.position.x - fwdX * 6.0,
        this.position.y + 2.7,
        this.position.z - fwdZ * 6.0
      );
      camera.lookAt(
        this.position.x + fwdX * 8,
        this.position.y + 1.1,
        this.position.z + fwdZ * 8
      );
    }
  }

  public serialize(): VehicleSaveState {
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      rotY: this.rotY,
      fuel: this.fuel,
      hullHp: this.hullHp,
      stalled: this.stalled,
      headlightsOn: this.headlightsOn,
      radioOn: this.radioOn,
      radioStation: this.radioStation,
      trunkSlots: this.trunkSlots.map((s) => (s ? { ...s } : null)),
    };
  }

  public deserialize(s: VehicleSaveState): void {
    this.position.set(s.x, s.y, s.z);
    this.rotY = s.rotY;
    this.fuel = s.fuel;
    this.hullHp = s.hullHp ?? 100;
    this.stalled = s.stalled;
    this.headlightsOn = s.headlightsOn;
    this.radioStation = s.radioStation ?? (s.radioOn ? 1 : 0);
    this.radioOn = this.radioStation > 0;
    for (let i = 0; i < this.trunkSlots.length; i++) {
      const slot = s.trunkSlots?.[i];
      this.trunkSlots[i] = slot ? { ...slot } : null;
    }
    this.updateDamageVisuals();
    this.redrawRadioFace();
    this.redrawGauges();
    this.syncTransform();
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
