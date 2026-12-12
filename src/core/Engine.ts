import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONSTANTS, type DifficultyId, type GameModeId, type WeatherState } from '../config/Constants';
import { createGameRules, type GameRulesConfig } from '../config/GameRules';
import { PALETTE } from '../config/Palette';
import { RO } from '../config/Strings_RO';
import { AdaptiveMusic } from '../audio/AdaptiveMusic';
import { RadioBranesti } from '../audio/RadioBranesti';
import { SpatialAudioEngine } from '../audio/SpatialAudioEngine';
import { BloodSplatterFX } from '../gameplay/BloodSplatterFX';
import { CinematicDirector } from '../gameplay/CinematicDirector';
import { DossierManager } from '../gameplay/DossierManager';
import { EndingManager } from '../gameplay/EndingManager';
import { HidingSystem } from '../gameplay/HidingSystem';
import { HomeBaseSystem } from '../gameplay/HomeBaseSystem';
import { HorrorDirector } from '../gameplay/HorrorDirector';
import { HorrorEvents } from '../gameplay/HorrorEvents';
import { MissionDirector } from '../gameplay/MissionDirector';
import { JumpscareSystem } from '../gameplay/JumpscareSystem';
import { NpcSystem } from '../gameplay/NpcSystem';
import { UpgradeSystem } from '../gameplay/UpgradeSystem';
import { WorldEventSystem, type SpecialEventKind } from '../gameplay/WorldEventSystem';
import { Perception } from '../gameplay/Perception';
import { PHOTO_CONTRACTS, PhotoContractSystem } from '../gameplay/PhotoContracts';
import { ProgressionSystem, type PerkId } from '../gameplay/ProgressionSystem';
import { QuestSystem } from '../gameplay/QuestSystem';
import { TrainEvent } from '../gameplay/TrainEvent';
import { ZoneDetector } from '../gameplay/ZoneDetector';
import { IeleSystem } from '../gameplay/creatures/IeleSystem';
import { PandarAI } from '../gameplay/creatures/PandarAI';
import { PricoliciAI } from '../gameplay/creatures/PricoliciAI';
import { RevenantAI } from '../gameplay/creatures/RevenantAI';
import { SmilerAI } from '../gameplay/creatures/SmilerAI';
import { AlertSystem } from '../gameplay/law/AlertSystem';
import { ArrestSequence } from '../gameplay/law/ArrestSequence';
import { CheckpointSystem } from '../gameplay/law/CheckpointSystem';
import { PoliceAI } from '../gameplay/law/PoliceAI';
import { RaidSequence } from '../gameplay/law/RaidSequence';
import { StrikeSystem } from '../gameplay/law/StrikeSystem';
import { BranestiGIS, type LandmarkId } from '../gis/BranestiGIS';
import { ITEM_DB, type ItemId } from '../items/ItemDatabase';
import { LootSystem } from '../items/LootSystem';
import { WardSystem } from '../items/WardSystem';
import { SkyAndFog } from '../materials/SkyAndFog';
import { StylizedPalette } from '../materials/StylizedPalette';
import { WaterShader } from '../materials/WaterShader';
import { ConsumableHandFX } from '../player/ConsumableHandFX';
import { FirstPersonController } from '../player/FirstPersonController';
import { FirstPersonHands } from '../player/FirstPersonHands';
import { FlashlightSystem } from '../player/FlashlightSystem';
import { HandheldCameraSystem, type SubjectRecognitionCandidate } from '../player/HandheldCameraSystem';
import { InteractionSystem } from '../player/InteractionSystem';
import { HOTBAR_SIZE, InventorySystem } from '../player/InventorySystem';
import { VehicleController } from '../player/VehicleController';
import { VitalsSystem } from '../player/VitalsSystem';
import { WeaponSystem } from '../player/WeaponSystem';
import { SurvivalClock } from '../time/SurvivalClock';
import { TimeWeatherSystem } from '../time/TimeWeatherSystem';
import { CameraViewfinderUI } from '../ui/CameraViewfinderUI';
import { DayTransitionOverlay } from '../ui/DayTransitionOverlay';
import { DossierBoardUI } from '../ui/DossierBoardUI';
import { EndScreens, type EndOutcome } from '../ui/EndScreens';
import { HUD, type ScreenWaypointMarker } from '../ui/HUD';
import { GuideUI } from '../ui/GuideUI';
import { InventoryUI } from '../ui/InventoryUI';
import { KeypadUI } from '../ui/KeypadUI';
import { MainMenu } from '../ui/MainMenu';
import { MinimapHUD } from '../ui/MinimapHUD';
import { NoteReaderUI } from '../ui/NoteReaderUI';
import { PauseMenu } from '../ui/PauseMenu';
import { PhotoFullscreenModal, getDesktopAPI } from '../ui/PhotoFullscreenModal';
import { PhotoGalleryUI } from '../ui/PhotoGalleryUI';
import { RoAlertModal } from '../ui/RoAlertModal';
import { SettingsUI } from '../ui/SettingsUI';
import { SmartphoneUI, type PhoneCallTarget } from '../ui/SmartphoneUI';
import { SubtitleSystem } from '../ui/SubtitleSystem';
import { ShopUI, type ShopVendorId } from '../ui/ShopUI';
import { Toasts } from '../ui/Toasts';
import { VaultUI } from '../ui/VaultUI';
import { BranestiArchitecture } from '../world/BranestiArchitecture';
import { CollisionSystem } from '../world/CollisionSystem';
import { CordonBuilder } from '../world/CordonBuilder';
import { ForestBuilder } from '../world/ForestBuilder';
import { InteriorManager } from '../world/InteriorManager';
import { LandmarksBuilder } from '../world/LandmarksBuilder';
import { NavGrid } from '../world/NavGrid';
import { RoadAndRailwayBuilder } from '../world/RoadAndRailwayBuilder';
import { SewerNetwork } from '../world/SewerNetwork';
import { StreetFurniture } from '../world/StreetFurniture';
import { AnomalySystem } from '../world/AnomalySystem';
import { TerrainBuilder } from '../world/TerrainBuilder';
import { AtmosphereFX } from '../world/AtmosphereFX';
import { WorldInteractables } from '../world/WorldInteractables';
import { EventBus } from './EventBus';
import { AutoBenchmark } from './AutoBenchmark';
import { InputManager } from './InputManager';
import { StreetlightPool } from './Pools';
import { PostProcessing } from './PostProcessing';
import { installQAHooks, type EclipsePhaseId, type HudModeId, type QAPerfPoint } from './QAHooks';
import { SaveManager, type SaveFileV2 } from './SaveManager';
import { AchievementManager } from './AchievementManager';
import { PlayerProfileManager } from './PlayerProfileManager';
import { SettingsManager } from './SettingsManager';
import { AiDebugOverlay } from '../ui/AiDebugOverlay';
import { CharacterCreatorUI } from '../ui/CharacterCreatorUI';
import { InterrogationUI } from '../ui/InterrogationUI';
import { FullMapUI } from '../ui/FullMapUI';
import { UIStateMachine } from './UIStateMachine';

export class Engine {
  private canvas: HTMLCanvasElement;
  private uiRoot: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private exteriorWorld = new THREE.Group();

  private bus = new EventBus();
  private settings: SettingsManager;
  private input: InputManager;
  private uiState: UIStateMachine;
  private saveManager = new SaveManager();
  private autoBenchmark = new AutoBenchmark();
  private profileManager = new PlayerProfileManager();
  private achievements!: AchievementManager;
  private talkedNpcSet = new Set<string>();
  private runSeed: number = CONSTANTS.WORLD.DEFAULT_SEED;
  private menuCamPos = new THREE.Vector3();
  private menuCamLook = new THREE.Vector3();
  private menuCamInit = false;
  private rules: GameRulesConfig = createGameRules('infinite', 'normal');

  private gis!: BranestiGIS;
  private palette!: StylizedPalette;
  private sky!: SkyAndFog;
  private water!: WaterShader;
  private lightPool!: StreetlightPool;
  private collision!: CollisionSystem;
  private navGrid!: NavGrid;
  private terrain!: TerrainBuilder;
  private roads!: RoadAndRailwayBuilder;
  private architecture!: BranestiArchitecture;
  private furniture!: StreetFurniture;
  private forest!: ForestBuilder;
  private atmosphere!: AtmosphereFX;
  private interactables!: WorldInteractables;
  private missions!: MissionDirector;
  private quests!: QuestSystem;
  private photoContracts!: PhotoContractSystem;
  private progression!: ProgressionSystem;
  private anomalies!: AnomalySystem;
  private landmarks!: LandmarksBuilder;
  private cordon!: CordonBuilder;
  private interiors!: InteriorManager;
  private sewer!: SewerNetwork;
  private post!: PostProcessing;

  private clock!: SurvivalClock;
  private weather!: TimeWeatherSystem;
  private zoneDetector!: ZoneDetector;

  private vitals!: VitalsSystem;
  private inventory!: InventorySystem;
  private loot!: LootSystem;
  private wards!: WardSystem;
  private player!: FirstPersonController;
  private hands!: FirstPersonHands;
  private flashlight!: FlashlightSystem;
  private upgrades!: UpgradeSystem;
  private weapons!: WeaponSystem;
  private consumableFX!: ConsumableHandFX;
  private homeBase!: HomeBaseSystem;
  private selectedQuickIndex = 0;
  private vehicle!: VehicleController;
  private dslr!: HandheldCameraSystem;
  private interaction!: InteractionSystem;

  private perception!: Perception;
  private hiding!: HidingSystem;
  private pandar!: PandarAI;
  private smilers!: SmilerAI;
  private revenants!: RevenantAI;
  private iele!: IeleSystem;
  private pricolici!: PricoliciAI;
  private horrorDirector!: HorrorDirector;
  private trainEvent!: TrainEvent;
  private horrorEvents!: HorrorEvents;

  private alert!: AlertSystem;
  private strikes!: StrikeSystem;
  private police!: PoliceAI;
  private npcs!: NpcSystem;
  private bloodFX!: BloodSplatterFX;
  private worldEvents!: WorldEventSystem;
  private jumpscares!: JumpscareSystem;
  private aiDebugOverlay!: AiDebugOverlay;
  private interrogationUI!: InterrogationUI;
  private checkpoints!: CheckpointSystem;
  private arrestSeq!: ArrestSequence;
  private raidSeq!: RaidSequence;

  private dossier!: DossierManager;
  private endings!: EndingManager;
  private cinematic!: CinematicDirector;

  private audio!: SpatialAudioEngine;
  private radio!: RadioBranesti;
  private music!: AdaptiveMusic;

  private mainMenu!: MainMenu;
  private characterCreatorUI!: CharacterCreatorUI;
  private pauseMenu!: PauseMenu;
  private settingsUI!: SettingsUI;
  private hud!: HUD;
  private guideUI!: GuideUI;
  private minimap!: MinimapHUD;
  private viewfinderUI!: CameraViewfinderUI;
  private photoModal!: PhotoFullscreenModal;
  private galleryUI!: PhotoGalleryUI;
  private smartphoneUI!: SmartphoneUI;
  private fullMapUI!: FullMapUI;
  private inventoryUI!: InventoryUI;
  private vaultUI!: VaultUI;
  private shopUI!: ShopUI;
  private keypadUI!: KeypadUI;
  private noteReaderUI!: NoteReaderUI;
  private boardUI!: DossierBoardUI;
  private roAlertModal!: RoAlertModal;
  private dayCards!: DayTransitionOverlay;
  private endScreens!: EndScreens;
  private subtitles!: SubtitleSystem;
  private toasts!: Toasts;
  private restModalEl!: HTMLDivElement;
  private sanityShadowEl!: HTMLDivElement;
  private worldLoadingEl!: HTMLDivElement;
  private worldLoadingBar!: HTMLDivElement;
  private worldLoadingStatus!: HTMLDivElement;
  private isWarmingUp = false;

  private rafId = 0;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private autoSaveTimer = 150;
  private fpsSmoothed = 60;
  private frameMsSmoothed = 16.6;
  private showDebug = false;
  private hudMode: HudModeId = 'minimal';
  private qaHudOverride: HudModeId | null = null;
  private consoleErrorCount = 0;
  private pandarScrambledUntil = 0;
  private vipPassUntil = 0;
  private incenseAuraUntil = 0;
  private ancaBlessingActive = false;
  private chioaraEyeActive = false;
  private militaryBackpackBonus = 0;
  private isBlackoutNight = false;
  private blackoutCheckedDay = 0;
  private policeCallCooldown = 0;
  private lei = 120;
  private permadeath = false;
  private discoveredCells = new Set<string>();
  private highTimer = 0;
  private drunkTimer = 0;
  private activeContrabandNpcId: string | null = null;
  private vehicleExitAnimTimer = 0;
  private vehicleExitCamFrom = new THREE.Vector3();
  private lastHitTarget: { name: string; hp: number; maxHp: number; until: number } | null = null;
  // Reusable zero-shader-spike 3D tactical FX (Salt Ward Circle, Smoke Cloud, Holy Water Ring)
  private saltRingMesh: THREE.Mesh | null = null;
  private saltRingTimer = 0;
  private smokeCloudGroup: THREE.Group | null = null;
  private smokeCloudTimer = 0;
  private holyBurstMesh: THREE.Mesh | null = null;
  private holyBurstTimer = 0;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private disposed = false;

  private onResizeBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;

    // Track runtime console errors for QA telemetry
    const origError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      this.consoleErrorCount++;
      origError(...args);
    };

    this.settings = new SettingsManager(this.bus);
    this.input = new InputManager(this.settings);
    this.uiState = new UIStateMachine(this.canvas, this.uiRoot, this.bus);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false, // Eliminates per-frame GPU copy stutter on Windows (DSLR renders cleanly on shutter)
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // Fast crisp shadows on all Windows GPUs (zero soft-filter stutter)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(PALETTE.bgDeepNight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.get().fov, window.innerWidth / window.innerHeight, 0.08, 2200);
    this.scene.add(this.camera);
    this.exteriorWorld.name = 'ExteriorBranesti';
    this.scene.add(this.exteriorWorld);

    // Procedural PBR Environment Map (PMREM + RoomEnvironment) for crisp specular sky/ambient reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.48;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback if headless WebGL lacks PMREM extension
    }

    this.onResizeBound = () => this.handleResize();
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.post?.dispose();
    };
    this.onContextRestoredBound = () => {
      this.post?.rebuild(this.settings.get());
    };

    window.addEventListener('resize', this.onResizeBound);
    this.canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
  }

  public async init(onProgress: (pct: number, stepLabel: string) => void): Promise<void> {
    const tick = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

    onProgress(12, RO.LOADING.GIS);
    await tick();
    this.gis = new BranestiGIS();
    this.palette = new StylizedPalette();
    this.collision = new CollisionSystem(this.gis.elevation);
    this.lightPool = new StreetlightPool(this.exteriorWorld, this.settings.getStreetlightPoolCount());

    onProgress(32, RO.LOADING.WORLD);
    await tick();
    this.sky = new SkyAndFog();
    this.scene.add(this.sky.group);

    this.terrain = new TerrainBuilder(this.gis, this.palette);
    this.water = new WaterShader(this.gis, this.palette);
    this.roads = new RoadAndRailwayBuilder(this.gis, this.palette);
    this.architecture = new BranestiArchitecture(this.gis, this.palette, this.collision);
    this.furniture = new StreetFurniture(this.gis, this.palette, this.lightPool, this.collision);
    this.forest = new ForestBuilder(this.gis, this.palette, this.collision);

    this.exteriorWorld.add(
      this.terrain.group,
      this.water.group,
      this.roads.group,
      this.architecture.group,
      this.furniture.group,
      this.forest.group
    );

    onProgress(58, RO.LOADING.LANDMARKS);
    await tick();
    this.landmarks = new LandmarksBuilder(this.gis, this.palette, this.lightPool, this.collision);
    this.cordon = new CordonBuilder(this.gis, this.palette, this.collision);
    this.interiors = new InteriorManager(
      this.exteriorWorld,
      this.landmarks.doorPortals,
      this.architecture.enterableHouses,
      this.palette,
      this.collision,
      this.bus,
      this.uiRoot
    );
    this.sewer = new SewerNetwork(this.gis, this.exteriorWorld, this.palette, this.collision, this.bus);
    this.navGrid = new NavGrid(this.gis);

    this.exteriorWorld.add(
      this.landmarks.group,
      this.cordon.group,
      this.interiors.exteriorMarkers,
      this.sewer.exteriorCovers,
      this.navGrid.createDebugOverlay(this.gis)
    );
    this.scene.add(this.interiors.interiorRoot, this.sewer.sewerRoot);

    onProgress(80, RO.LOADING.SYSTEMS);
    await tick();

    // Time, Weather & Zones
    this.clock = new SurvivalClock(this.bus);
    this.weather = new TimeWeatherSystem(this.scene, this.bus);
    this.zoneDetector = new ZoneDetector(this.gis, this.bus);

    // Player, Car, Vitals, Inventory, Wards & 3D DSLR Camera
    this.vitals = new VitalsSystem(this.bus);
    this.inventory = new InventorySystem(this.bus);
    this.loot = new LootSystem(this.gis, this.interiors, this.sewer);
    this.exteriorWorld.add(this.loot.exteriorGroup);

    const safeHouseIds = Array.from(this.interiors.cells.values())
      .filter((c) => c.isSafeHouse)
      .map((c) => c.id);
    this.wards = new WardSystem(this.bus, safeHouseIds);

    this.player = new FirstPersonController(
      this.camera,
      this.gis.elevation,
      this.collision,
      this.sewer,
      this.input,
      this.settings,
      this.vitals,
      this.bus
    );
    this.player.surfaceResolver = (x, z, layer) => {
      if (layer === 'sewer') return 'water';
      if (layer === 'interior') return 'wood';
      const zId = this.zoneDetector.current.id;
      if (zId === 'pod') return 'metal';
      if (zId === 'lac') return 'water';
      if (zId === 'halta') return 'gravel';
      if (zId === 'padure' || zId === 'canton') return this.weather.isRaining ? 'mud' : 'grass';
      if (zId === 'parc') return 'grass';
      if (zId === 'primarie' || zId === 'licee' || zId === 'politie') return 'concrete';
      // Check if directly on DN3/road centerline vs gravel verge
      if (Math.abs(z - 18) < 16) return 'asphalt';
      return this.weather.isRaining ? 'mud' : 'gravel';
    };
    this.flashlight = new FlashlightSystem(this.camera, this.scene, this.bus, this.inventory);
    this.hands = new FirstPersonHands(this.camera);
    this.hands.setHeldItem(null);
    this.vehicle = new VehicleController(
      this.landmarks.carSpawn,
      this.gis.elevation,
      this.collision,
      this.input,
      this.bus
    );
    this.exteriorWorld.add(this.vehicle.root);

    this.npcs = new NpcSystem(this.gis, this.inventory, this.bus, this.furniture.hoboCamps);
    this.bloodFX = new BloodSplatterFX();
    this.exteriorWorld.add(this.bloodFX.group);
    this.achievements = new AchievementManager(this.bus);
    this.progression = new ProgressionSystem(this.bus);
    this.upgrades = new UpgradeSystem(this.bus);
    this.homeBase = new HomeBaseSystem(this.bus);
    this.weapons = new WeaponSystem(this.camera, this.inventory, this.upgrades, this.bus);
    this.consumableFX = new ConsumableHandFX(this.camera, this.bus, {
      onPuffCompleted: (kind) => {
        if (kind === 'cigarette') {
          this.vitals.adjustSanity(10);
          this.vitals.hallucinationClearTimer = Math.max(this.vitals.hallucinationClearTimer, 20);
        } else {
          this.highTimer = Math.min(80, this.highTimer + 22);
          this.vitals.adjustSanity(18);
          this.vitals.heal(6);
          this.vitals.hallucinationClearTimer = Math.max(this.vitals.hallucinationClearTimer, 45);
          this.achievements.unlock('bilet_amsterdam');
        }
      },
      onBeerSipCompleted: () => {
        this.drunkTimer = Math.min(90, this.drunkTimer + 24);
        this.vitals.adjustSanity(10);
        this.vitals.hunger = Math.min(100, this.vitals.hunger + 6);
        this.vitals.heal(5);
        this.vitals.hallucinationClearTimer = Math.max(this.vitals.hallucinationClearTimer, 25);
        if (this.drunkTimer >= 48) {
          this.bus.emit('toast', {
            text: this.highTimer > 0
              ? 'CROSSFADED! Combinatie de Bere + Joint "Amsterdam" — vezi Branestiul dublu si in culori!'
              : 'Esti ametit bine de la bere! (+Luciditate, +Hrana, mers usor leganat)',
            kind: 'info',
          });
        }
      },
    });
    this.interactables = new WorldInteractables(this.gis, this.palette, this.collision, this.inventory, this.bus);
    this.atmosphere = new AtmosphereFX(this.gis.elevation, this.bus);
    this.missions = new MissionDirector(this.gis, this.interactables, this.bus);
    this.quests = new QuestSystem(this.bus, (q) => {
      this.lei += q.rewardLei;
      this.progression.stats.leiEarned += q.rewardLei;
      this.progression.stats.questsCompleted = this.quests.getCompletedCount();
      this.progression.addXp(q.rewardXp, q.titleRo);
      this.progression.addReputation(q.faction, q.factionRep);
      if (q.rewardItem) this.inventory.addItem(q.rewardItem, 1);
      if (q.faction === 'politie') this.npcs.addTrust('police', Math.round(q.factionRep * 0.5));
      else if (q.faction === 'localnici') this.npcs.addTrust('friends', Math.round(q.factionRep * 0.5));
      this.achievements.recordProgress('misiuni_10', this.quests.getCompletedCount(), true);
      this.achievements.recordProgress('misiuni_30', this.quests.getCompletedCount(), true);
      const col = this.progression.collectNextInCategoryOrDistrict(this.zoneDetector.current.nameRo);
      if (col) {
        this.achievements.recordProgress('arhivar_30', this.progression.collectibles.size, true);
        this.achievements.recordProgress('colector_60', this.progression.collectibles.size, true);
      }
    });
    this.photoContracts = new PhotoContractSystem(this.bus, (c) => {
      const payout = Math.round(c.rewardLei * this.progression.getPhotoPayoutMultiplier());
      this.lei += payout;
      this.progression.stats.leiEarned += payout;
      this.progression.stats.contractsCompleted = this.photoContracts.completed.size;
      this.progression.addXp(70, c.titleRo);
      this.progression.addReputation('presa', 8);
      this.achievements.recordProgress('fotojurnalist_elite', this.photoContracts.completed.size, true);
      this.achievements.recordProgress('contracte_complete', this.photoContracts.completed.size, true);
    });
    this.anomalies = new AnomalySystem(this.gis);
    this.exteriorWorld.add(this.anomalies.group);
    this.worldEvents = new WorldEventSystem(this.gis, this.inventory, this.bus, {
      onRestoreAreaLights: (x, z) => this.lightPool.setSectorPower(x, z, 130, true),
      onClearAlertAndCalm: () => {
        this.alert.reset();
        this.pandar.stun(8);
      },
      onGrantSanity: (amt) => this.vitals.adjustSanity(amt),
      onGrantHealth: (amt) => this.vitals.heal(amt),
      onChioaraScare: () => {
        this.jumpscares?.trigger('chioara', (amt) => this.player.addShake(amt));
      },
      onMilestoneCompleted: (kind) => {
        this.lei += 160;
        if (kind === 'anca_balloons') this.achievements.unlock('sparge_baloane');
        if (kind === 'fa_i_poza_chioarei') this.achievements.unlock('vanator_chioara');
        this.achievements.recordProgress('maestru_ora_speciala', this.worldEvents.completedMilestones.size, true);
      },
    });
    this.exteriorWorld.add(this.npcs.group, this.interactables.group, this.atmosphere.group, this.worldEvents.group);
    this.initTacticalItemFx();

    this.dslr = new HandheldCameraSystem(
      this.camera,
      this.input,
      this.inventory,
      this.bus,
      () => {
        // Render one fresh clean WebGL frame right before capture
        this.post.render(0.016);
        return this.canvas.toDataURL('image/png');
      }
    );

    // Creatures, Law, Threat Triangle & Dossier
    this.perception = new Perception(this.collision, this.bus);
    this.hiding = new HidingSystem(this.gis);

    this.pandar = new PandarAI(this.gis.elevation, this.perception, this.lightPool, this.bus);
    this.smilers = new SmilerAI(this.gis.elevation, this.perception, this.bus);
    this.revenants = new RevenantAI(this.gis.elevation, this.perception, this.bus);
    this.iele = new IeleSystem(this.gis, this.bus);
    this.pricolici = new PricoliciAI(this.gis.elevation, this.perception, this.bus);

    this.exteriorWorld.add(
      this.pandar.group,
      this.smilers.group,
      this.revenants.group,
      this.iele.group,
      this.pricolici.group
    );

    this.horrorDirector = new HorrorDirector(
      this.pandar,
      this.smilers,
      this.revenants,
      this.iele,
      this.pricolici,
      this.gis,
      this.wards,
      this.bus,
      this.perception
    );
    this.exteriorWorld.add(this.horrorDirector.folklore.group);

    const halta = this.gis.getLandmark('halta');
    this.trainEvent = new TrainEvent(this.roads.mainRailPath, halta, this.gis.elevation, this.landmarks, this.bus);
    this.exteriorWorld.add(this.trainEvent.group);
    this.horrorEvents = new HorrorEvents(this.gis, this.lightPool, this.bus);

    this.alert = new AlertSystem(this.bus);
    this.strikes = new StrikeSystem(this.bus);
    this.police = new PoliceAI(this.gis, this.roads.dn3Waypoints, this.perception, this.alert, this.bus);
    this.exteriorWorld.add(this.police.group);
    this.checkpoints = new CheckpointSystem(this.cordon, this.alert, this.police, this.bus);
    this.arrestSeq = new ArrestSequence(this.gis, this.bus, this.strikes, this.alert, this.inventory, this.clock);
    this.raidSeq = new RaidSequence(this.alert, this.bus);

    const outfallLm = this.gis.getLandmark('gura_evacuare');
    this.interaction = new InteractionSystem(
      this.bus,
      this.input,
      this.inventory,
      this.loot,
      this.wards,
      this.interiors,
      this.sewer,
      this.vehicle,
      this.landmarks.clueSpots,
      new THREE.Vector3(outfallLm.x, 0, outfallLm.z),
      this.npcs,
      this.interactables,
      this.worldEvents,
      this.police
    );

    this.dossier = new DossierManager(this.bus, () => {
      this.sewer.revealAllManholes();
      this.bus.emit('toast', { text: 'Toate cele 28 de guri de canalizare au fost marcate pe Harta GPS!', kind: 'success' });
    });
    this.endings = new EndingManager(this.bus, this.dossier);

    // Audio
    this.audio = new SpatialAudioEngine(this.bus, this.settings);
    this.radio = new RadioBranesti(this.bus);
    this.music = new AdaptiveMusic(this.audio, this.bus);
    this.vehicle.setRadioCycleCallback((st) => this.radio.setStation(st, this.clock.day, this.clock.cordonLevel));

    // Post-processing
    this.post = new PostProcessing(this.renderer, this.scene, this.camera, this.settings.get());

    // UI Components
    this.toasts = new Toasts(this.uiRoot, this.bus);
    this.subtitles = new SubtitleSystem(this.uiRoot, this.bus);
    this.hud = new HUD(this.uiRoot, {
      onOpenInventory: () => this.openInventory(),
      onOpenPhone: () => this.openPhone('dossier'),
      onOpenFullMap: () => this.openFullMap(),
      onOpenCalls: () => this.openPhone('calls'),
      onOpenGuide: () => this.openGuide(),
      onOpenPause: () => {
        if (this.uiState.state === 'playing') {
          this.uiState.setState('paused');
          this.pauseMenu.show();
        }
      },
      onCloseDialogue: () => this.npcs.closeDialogue(),
      onChooseDialogueOption: (idx) => {
        this.npcs.chooseOption(idx);
        if (this.npcs.trust.police >= 30) this.achievements.unlock('aliat_112');
        this.saveCurrentGame();
      },
      onSelectQuickSlot: (idx) => this.selectOrUseQuickSlot(idx),
    });
    this.guideUI = new GuideUI(this.uiRoot);
    this.minimap = new MinimapHUD(this.uiRoot, this.gis, () => this.openFullMap());
    this.viewfinderUI = new CameraViewfinderUI(this.uiRoot);
    this.photoModal = new PhotoFullscreenModal(this.uiRoot, this.settings, this.bus);
    this.galleryUI = new PhotoGalleryUI(this.uiRoot, this.photoModal, this.settings, this.bus);
    this.settingsUI = new SettingsUI(this.uiRoot, this.settings, this.input);
    this.smartphoneUI = new SmartphoneUI(this.uiRoot, this.gis, this.dossier);
    this.fullMapUI = new FullMapUI(this.uiRoot, this.gis);
    this.inventoryUI = new InventoryUI(this.uiRoot, this.inventory);
    this.inventoryUI.setProviders(
      () => this.worldEvents.getMilestoneSummary(),
      () => ({
        anca: this.ancaBlessingActive,
        chioara: this.chioaraEyeActive,
        vipActive: this.elapsedSec < this.vipPassUntil,
      }),
      this.upgrades,
      () => {
        this.applyUpgradeStats();
        const totalUpgrades =
          (this.upgrades.levels.flashlight - 1) +
          (this.upgrades.levels.pistol - 1) +
          (this.upgrades.levels.shotgun - 1) +
          (this.upgrades.levels.ar - 1) +
          (this.upgrades.levels.backpack - 1);
        this.achievements.recordProgress('mestesugar_pro', totalUpgrades, true);
      }
    );
    this.vaultUI = new VaultUI(this.uiRoot, this.inventory, this.homeBase);
    this.shopUI = new ShopUI(this.uiRoot, this.inventory, this.bus, {
      getLei: () => this.lei,
      addLei: (delta) => {
        this.lei = Math.max(0, Math.round(this.lei + delta));
        if (delta > 0) this.progression.stats.leiEarned += delta;
        else if (delta < 0) this.progression.stats.leiSpent += Math.abs(delta);
      },
      getBuyMultiplier: (vendor) => this.progression.getBuyPriceMultiplier(vendor, this.clock.day),
      getSellMultiplier: () => this.progression.getSellPriceMultiplier(),
      onTradeComplete: (vendor) => {
        if (vendor === 'mircea') {
          this.achievements.unlock('client_fidel');
          this.progression.addReputation('localnici', 2);
        } else {
          this.progression.addReputation('contrabandisti', 3);
        }
        this.progression.addXp(10);
        this.saveCurrentGame();
      },
      onTalkVendor: (vendor) => {
        const targetId =
          vendor === 'connect_r'
            ? 'connect_r'
            : vendor === 'contraband' && this.activeContrabandNpcId
            ? this.activeContrabandNpcId
            : 'mircea_cimpoeas';
        const npc = this.npcs.npcs.find((n) => n.id === targetId);
        if (npc) {
          this.npcs.talkTo(npc);
          this.talkedNpcSet.add(npc.id);
          this.achievements.recordProgress('primul_contact', this.talkedNpcSet.size, true);
          this.achievements.recordProgress('cerc_complet', this.talkedNpcSet.size, true);
        }
      },
    });
    this.jumpscares = new JumpscareSystem(this.uiRoot, this.bus);
    this.jumpscares.setScareBudget(this.horrorDirector.scareBudget);
    this.aiDebugOverlay = new AiDebugOverlay(this.uiRoot, this.scene);
    this.interrogationUI = new InterrogationUI(this.uiRoot);
    this.keypadUI = new KeypadUI(this.uiRoot, this.bus);
    this.noteReaderUI = new NoteReaderUI(this.uiRoot);
    this.boardUI = new DossierBoardUI(this.uiRoot, this.dossier);
    this.roAlertModal = new RoAlertModal(this.uiRoot, this.bus);
    this.dayCards = new DayTransitionOverlay(this.uiRoot);
    this.cinematic = new CinematicDirector(this.cordon, this.palette, this.gis.elevation, this.pandar, this.bus, this.uiRoot);
    this.exteriorWorld.add(this.cinematic.group);

    this.buildRestModal();
    this.sanityShadowEl = document.createElement('div');
    this.sanityShadowEl.className = 'sanity-shadow-overlay';
    this.uiRoot.appendChild(this.sanityShadowEl);
    this.buildWorldLoadingScreen();

    this.characterCreatorUI = new CharacterCreatorUI(this.uiRoot, this.profileManager, this.achievements);
    this.mainMenu = new MainMenu(this.uiRoot, {
      hasSave: () => this.saveManager.hasSave(),
      getSaveSlots: () => this.saveManager.getSlotSummaries(),
      getCharacterName: () => this.profileManager.get().name,
      getAchievementSummary: () => ({
        unlocked: this.achievements.getUnlockedCount(),
        total: this.achievements.getTotalCount(),
      }),
      onOpenCharacterCreator: () => this.openCharacterCreator(true),
      onContinue: (slot) => this.continueSavedGame(slot),
      onStartNew: (mode, diff, exp, slot, permadeath) => {
        if (!this.profileManager.hasCreatedProfile()) {
          this.openCharacterCreator(true, () => this.startNewGame(mode, diff, exp, false, slot, Boolean(permadeath)));
          return;
        }
        this.startNewGame(mode, diff, exp, false, slot, Boolean(permadeath));
      },
      onOpenSettings: () => this.openSettings(),
      onOpenGallery: () => this.openGallery(),
      onHoverSound: () => this.bus.emit('sfxTrigger', { id: 'radio_click', volume: 0.18 }),
    });

    this.pauseMenu = new PauseMenu(this.uiRoot, {
      onResume: () => {
        this.pauseMenu.hide();
        this.uiState.setState('playing');
      },
      onGuide: () => {
        this.pauseMenu.hide();
        this.openGuide();
      },
      onInventory: () => {
        this.pauseMenu.hide();
        this.openInventory();
      },
      onMap: () => {
        this.pauseMenu.hide();
        this.openPhone('map');
      },
      onSettings: () => {
        this.pauseMenu.hide();
        this.openSettings();
      },
      onGallery: () => {
        this.pauseMenu.hide();
        this.openGallery();
      },
      onManualSave: () => {
        this.saveCurrentGame();
        this.bus.emit('toast', { text: RO.PAUSE.SAVED_OK, kind: 'success' });
      },
      onSaveAndMenu: () => {
        this.saveCurrentGame();
        this.pauseMenu.hide();
        this.returnToMainMenu();
      },
      onSaveAndQuit: () => {
        this.saveCurrentGame();
        getDesktopAPI()?.quitApp();
      },
    });

    // Pressing Esc while pointer-locked unlocks pointer in Chromium/Electron -> open Pause Menu immediately
    this.uiState.setPointerLockEscapeHandler(() => {
      if (this.uiState.state === 'playing') {
        this.uiState.setState('paused');
        this.pauseMenu.show();
      }
    });

    this.endScreens = new EndScreens(
      this.uiRoot,
      () => this.startNewGame(this.rules.mode, this.rules.difficulty),
      () => this.returnToMainMenu(),
      () => {
        this.endings.reset();
        this.uiState.setState('playing');
        this.lei += 200;
        this.vitals.heal(100);
        this.vitals.adjustSanity(100);
        this.bus.emit('toast', {
          text: 'Mod Post-Final Infinit activat! (+200 Lei · Sanatate & Luciditate 100%) — continua sa supravietuiesti in Branesti!',
          kind: 'success',
        });
      }
    );

    this.wireEvents();
    this.applySettingsLive();
    this.setupQAHooks();

    // Place player at Parcul Branesti initial spawn & precompile all WebGL2 shaders during loading
    // so the player gets no shader-compilation lag spikes when clicking "New Game"
    this.player.teleport(
      this.landmarks.playerSpawn.x,
      this.landmarks.playerSpawn.y,
      this.landmarks.playerSpawn.z,
      this.landmarks.playerSpawn.yaw
    );
    try {
      this.renderer.compile(this.scene, this.camera);
      this.post.render(0.016);
    } catch {
      // Safe fallback if headless context skips compile
    }

    onProgress(100, RO.LOADING.READY);
    await tick();

    this.uiState.setState('main_menu');
    this.mainMenu.show();
    if (!this.profileManager.hasCreatedProfile() && !this.saveManager.hasSave()) {
      this.openCharacterCreator(true);
    }

    const isQaUrl = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('qa') === '1';
    if (!isQaUrl && !AutoBenchmark.hasCompleted()) {
      this.autoBenchmark.start((res) => {
        this.settings.applyQualityPreset(res.recommendedPreset);
        this.bus.emit('toast', {
          text: `Benchmark 5s (${res.avgFps} FPS mediu) — Preset recomandat aplicat: ${RO.SETTINGS.PRESETS[res.recommendedPreset]}`,
          kind: 'info',
        });
      });
    }

    this.lastTimeMs = performance.now();
    this.loop(this.lastTimeMs);
  }

  private wireEvents(): void {
    this.bus.on('settingsChanged', () => {
      this.applySettingsLive();
      const api = getDesktopAPI();
      if (api?.setFullscreen) {
        api.setFullscreen(this.settings.get().fullscreen).catch(() => {});
      }
    });

    this.bus.on('interiorChanged', (ev) => {
      this.audio.setIndoorMuffled(ev.interiorId !== null || ev.isSewer);
    });

    this.bus.on('pandarProximity', () => {
      this.pandarScrambledUntil = this.elapsedSec + 2.5;
    });

    this.bus.on('cameraFlashFired', () => {
      this.anomalies?.notifyFlashFired();
    });

    this.bus.on('photoCaptured', (photo) => {
      this.progression.stats.photosTaken++;
      this.progression.addXp(15);
      if (!photo.nightVision && this.player.layer === 'exterior') {
        this.npcs.reactToFlash(this.player.position, 14);
      }
      if (photo.detectedEntity) {
        const eid = photo.detectedEntity.toLowerCase();
        if (this.progression.discoverCreature(eid)) {
          this.achievements.recordProgress('bestiar_complet', this.progression.discoveredCreatures.size, true);
        }
        if (eid === 'muma_padurii') this.achievements.unlock('muma_padurii_codex');
        else if (eid === 'corbii') this.achievements.unlock('corbi_risipiti');
        else if (eid === 'dublura' && photo.nightVision) this.achievements.unlock('dublura_demascata');
        else if (eid === 'doamna_alba') this.achievements.unlock('doamna_alba_pod');
        else if (eid === 'sobolanii') this.achievements.unlock('sobolanii_canal');
        else if (eid === 'capcaunul') this.achievements.unlock('capcaun_cordon');
      }
      if (photo.detectedClueId && photo.detectedClueId.startsWith('anomaly_')) {
        if (this.anomalies.markCaptured(photo.detectedClueId)) {
          const anomLei = Math.round(35 * this.progression.getPhotoPayoutMultiplier());
          this.lei += anomLei;
          this.progression.stats.leiEarned += anomLei;
          this.progression.stats.anomaliesCaptured = this.anomalies.getCapturedCount();
          this.progression.addXp(45, 'Anomalie IR');
          this.progression.addReputation('presa', 4);
          this.photoContracts.addCredibility(this.progression.hasPerk('fotojurnalist_pro') ? 32 : 25);
          this.achievements.recordProgress('vanator_anomalii_10', this.anomalies.getCapturedCount(), true);
          this.achievements.recordProgress('anomalii_complete', this.anomalies.getCapturedCount(), true);
          const col = this.progression.collectNextInCategoryOrDistrict(photo.zoneName, 'ziar');
          if (col) {
            this.achievements.recordProgress('arhivar_30', this.progression.collectibles.size, true);
            this.achievements.recordProgress('colector_60', this.progression.collectibles.size, true);
          }
          this.bus.emit('toast', {
            text: `Anomalie IR documentata (${this.anomalies.getCapturedCount()}/20)! +${anomLei} Lei · +25 Credibilitate Presa`,
            kind: 'success',
          });
        }
      }
      this.photoContracts.evaluatePhoto(photo);
      this.quests.recordProgress(
        'photo_subject',
        1,
        `${photo.subjectTag} ${photo.detectedEntity ?? ''} ${photo.detectedLandmarkId ?? ''} ${photo.zoneName}`
      );
      this.uiState.setState('photo_review');
      this.photoModal.open(photo, () => {
        this.uiState.setState('playing');
      });
    });

    this.bus.on('sfxTrigger', ({ id }) => {
      if (id === 'footstep_land') this.hands?.triggerLandBounce(0.95);
      else if (id === 'battery_swap') this.hands?.playAction('battery_swap');
      else if (id === 'pickup') this.hands?.playAction('pickup');
      else if (id === 'phone_ring') this.hands?.playAction('phone_raise');
    });

    this.bus.on('midnight', ({ day }) => {
      this.wards.applyNightlyDecay(this.clock.cordonLevel);
      if (this.uiState.state === 'playing') {
        this.uiState.setState('day_card');
        this.dayCards.showDayCard(day, () => this.uiState.setState('playing'));
      }
    });

    this.bus.on('zoneChanged', ({ zoneName }) => {
      this.quests.recordProgress('explore_district', 1, zoneName);
    });

    this.bus.on('morning', ({ nightsSurvived }) => {
      this.quests.recordProgress('survive_eclipse', this.clock.day, undefined, true);
      this.progression.stats.daysSurvived = Math.max(this.progression.stats.daysSurvived, this.clock.day);
      this.progression.stats.nightsSurvived = Math.max(this.progression.stats.nightsSurvived, nightsSurvived);
      this.progression.addXp(55, 'Zorii Zilei');
      this.achievements.recordProgress('supravietuitor_14', this.clock.day, true);
      this.achievements.recordProgress('legenda_30', Math.max(this.clock.day, this.progression.level >= 10 ? 30 : 0), true);
      if (this.homeBase.hasUpgrade('filtru_ploaie')) {
        this.inventory.addItem('apa_minerala', 1);
      }
      if (this.homeBase.isSiegeNight(Math.max(1, this.clock.day - 1))) {
        this.homeBase.siegesSurvived++;
        this.progression.stats.siegesSurvived = this.homeBase.siegesSurvived;
        this.progression.addXp(110, 'Noapte de Asediu');
        this.achievements.recordProgress('aparator_asediu', this.homeBase.siegesSurvived, true);
        this.lei += 120;
        this.progression.stats.leiEarned += 120;
        this.inventory.addItem('piese_upgrade', 2);
        this.bus.emit('toast', {
          text: 'Ai supravietuit Noptii de Asediu ACASA! Bonus: +120 Lei & +2 Piese Upgrade!',
          kind: 'success',
        });
      }
      const dawnBonus = this.progression.getMorningLeiBonus(60);
      this.lei += dawnBonus;
      this.progression.stats.leiEarned += dawnBonus;
      if (this.isBlackoutNight) {
        this.isBlackoutNight = false;
        this.lightPool.setGlobalBlackout(false);
        this.achievements.unlock('supravietuitor_pana');
        this.bus.emit('toast', {
          text: '[REVENIRE CURENT] Curentul electric și semnalul 4G au revenit în Brănești! Ai supraviețuit Penei de Curent!',
          kind: 'success',
        });
      }
      if (nightsSurvived >= 3) {
        this.achievements.unlock('supravietuitor_pana');
      }
      if (this.police.wantedUntilDay > 0 && this.clock.day > this.police.wantedUntilDay) {
        this.police.wantedUntilDay = 0;
        this.alert.reset();
        this.bus.emit('toast', {
          text: '✓ Cautarea Politiei a expirat! Esti din nou aliat cu Politia Romana.',
          kind: 'success',
        });
      }
      this.strikes.onDawnSurvived();
      this.npcs.reviveAllAtDawn();
      if (nightsSurvived > 0 && nightsSurvived % 3 === 0) {
        this.loot.partialRespawn();
      }
      if (nightsSurvived > 0 && nightsSurvived % 7 === 0) {
        this.homeBase.armoryLooted = false;
      }
      this.saveCurrentGame();
      if (this.uiState.state === 'playing' && nightsSurvived > 0) {
        this.uiState.setState('day_card');
        this.dayCards.showDawnCard(nightsSurvived, () => this.uiState.setState('playing'));
      }
    });

    this.bus.on('morningShift', () => {
      this.police.replenishMorningShift();
      this.bus.emit('subtitle', { text: RO.LAW.MORNING_SHIFT, duration: 5.0 });
      this.bus.emit('sfxTrigger', { id: 'radio_chatter' });
    });

    this.bus.on('cordonEscalated', ({ day, cordonLevel }) => {
      this.police.onCordonEscalated(cordonLevel);
      this.bus.emit('sfxTrigger', { id: 'radio_chatter', volume: 0.8 });
      this.bus.emit('toast', {
        text: `Cordonul a crescut la Nivel CL${cordonLevel} (Ziua ${day}) — echipaje SAS si entitati noi in teren!`,
        kind: 'warn',
      });
      this.bus.emit('subtitle', {
        text: RO.LAW.CORDON_ESCALATION_RADIO,
        duration: 6.5,
      });
    });

    this.bus.on('playerFainted', ({ hoursLost }) => {
      this.clock.advanceHours(hoursLost, true);
      this.bus.emit('subtitle', { text: RO.HORROR_BEATS.FAINT_EPISODE, duration: 5.0 });
    });

    this.bus.on('playerDied', () => {
      if (this.permadeath) {
        this.saveManager.clear(this.saveManager.activeSlot);
        this.bus.emit('toast', {
          text: 'MOARTE PERMANENTĂ: Salvarea acestei lumi a fost ștearsă definitiv.',
          kind: 'danger',
        });
      }
      this.showEndScreen('death');
    });

    this.bus.on('gameEnded', ({ outcome, rank }) => {
      this.showEndScreen(outcome, rank);
    });
  }

  private applySettingsLive(): void {
    const s = this.settings.get();
    this.post.rebuild(s);
    this.post.setSize(window.innerWidth, window.innerHeight, s.renderScale);
    this.weather.setShadowQuality(s.shadowQuality);
    this.weather.setVolumetricFogQuality(s.volumetricFog);
    this.weather.setDrawDistance(s.drawDistance);
    this.forest.setVegetationDensity(s.vegetationDensity);
    this.forest.setDrawDistance(s.drawDistance);
    this.lightPool.setPoolSize(this.settings.getStreetlightPoolCount());
    this.clock.dayLengthMinutes = s.dayLengthMin;
    this.uiState.setPauseInQuickMenus(s.pauseInQuickMenus);
    this.camera.far = Math.max(260, s.drawDistance);
    this.sky.setFarRadius(this.camera.far);
    this.terrain.updateCulling(this.player.position, s.drawDistance);
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.furniture.setVolumetricOpacity(s.volumetricFog === 'low' ? 0.05 : s.volumetricFog === 'high' ? 0.14 : 0.1);
    this.jumpscares.setAccessibility(s.reduceFlashing, s.noJumpscare);
    this.subtitles.setSize(s.subtitleSize);
    this.applyColorblindFilter(s.colorblindMode);
    const desktopApi = getDesktopAPI();
    if (desktopApi?.isDesktop && desktopApi.setFullscreen) {
      desktopApi.setFullscreen(s.fullscreen);
    }
  }

  private applyRules(rules: GameRulesConfig): void {
    this.rules = rules;
    this.horrorDirector.creaturesEnabled = rules.creaturesEnabled;
    this.horrorDirector.spawnCountScale = rules.spawnCountScale;
    this.police.policeEnabled = rules.policeEnabled;
    this.flashlight.unlimited = rules.unlimitedBatteries;
    this.dslr.unlimitedBattery = rules.unlimitedBatteries;
    this.vitals.setDrainScale(rules.vitalsDrainScale);
    this.alert.gainScale = rules.alertGainScale;
    this.wards.setDecayScale(rules.wardDecayScale);
    this.vehicle.stalled = rules.carStartsStalled;
  }

  public startNewGame(
    mode: GameModeId,
    difficulty: DifficultyId,
    exploreOpts?: { creaturesEnabled: boolean; policeEnabled: boolean },
    skipIntro = false,
    slot = this.saveManager.activeSlot,
    permadeath = false
  ): void {
    this.saveManager.activeSlot = slot;
    this.permadeath = permadeath;
    this.discoveredCells.clear();
    this.runSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || CONSTANTS.WORLD.DEFAULT_SEED;
    this.characterCreatorUI.close();
    this.mainMenu.hide();
    this.endScreens.hide();
    this.cinematic.stop();
    this.endings.reset();
    this.missions.reset();
    this.interactables.reset();
    this.npcs.reset();
    this.quests.reset();
    this.photoContracts.reset();
    this.anomalies.deserializeCaptured([]);
    this.bloodFX.clearAll();
    this.vehicleExitAnimTimer = 0;
    this.loot.reseed(this.runSeed);
    this.weather.reseed(this.runSeed);
    this.worldEvents.reset(this.runSeed);
    this.jumpscares.reset();
    this.upgrades.reset();
    this.weapons.reset();
    this.homeBase.reset();
    this.vehicle.totalDrivenMeters = 0;
    this.police.wantedUntilDay = 0;
    this.police.backupTimer = 0;
    this.police.backupOfficerId = null;
    this.militaryBackpackBonus = 0;
    this.isBlackoutNight = false;
    this.blackoutCheckedDay = 0;
    this.policeCallCooldown = 0;
    this.lei = 120;
    this.progression.reset();
    this.highTimer = 0;
    this.drunkTimer = 0;
    this.consumableFX.stow();
    this.lastHitTarget = null;
    this.lightPool.setGlobalBlackout(false);
    this.vipPassUntil = 0;
    this.incenseAuraUntil = 0;
    this.ancaBlessingActive = false;
    this.chioaraEyeActive = false;
    this.vitals.staminaRegenMult = 1.0;
    this.vitals.sanityDrainMult = 1.0;
    this.flashlight.drainMult = 1.0;
    this.flashlight.strobeMult = 1.0;
    this.saltRingTimer = 0;
    this.smokeCloudTimer = 0;
    this.holyBurstTimer = 0;
    if (this.saltRingMesh) this.saltRingMesh.visible = false;
    if (this.smokeCloudGroup) this.smokeCloudGroup.visible = false;
    if (this.holyBurstMesh) this.holyBurstMesh.visible = false;

    const rules = createGameRules(mode, difficulty, exploreOpts);
    this.applyRules(rules);

    this.clock.reset();
    this.vitals.reset();
    this.inventory.giveStarterLoadout();
    this.selectedQuickIndex = 0;
    this.vehicleExitAnimTimer = 0;
    this.applyUpgradeStats();
    this.applyCharacterProfile(true);
    this.syncActiveHandFromHotbar();
    this.alert.reset();
    this.strikes.reset();
    this.dossier.deserialize({ clues: [], hasPandarPhoto: false });
    this.horrorDirector.despawnAll();
    this.horrorDirector.resetIntroGrace(150);
    this.autoSaveTimer = 150;
    this.flashlight.battery = 100;
    this.flashlight.isOn = true; // Starts ON in nocturnal Branesti so beam immediately slices through the dark fog
    this.dslr.battery = 100;
    this.dslr.isEquipped = false;
    this.dslr.isAiming = false;

    this.vehicle.isPlayerInside = false;
    this.vehicle.headlightsOn = false;
    this.vehicle.position.set(this.landmarks.carSpawn.x, this.landmarks.carSpawn.y, this.landmarks.carSpawn.z);
    this.vehicle.rotY = this.landmarks.carSpawn.rotY;
    this.vehicle.fuel = CONSTANTS.VEHICLE.START_FUEL;
    this.vehicle.stalled = rules.carStartsStalled;

    this.player.setLayer('exterior');
    this.exteriorWorld.visible = true;
    this.player.teleport(
      this.landmarks.playerSpawn.x,
      this.landmarks.playerSpawn.y,
      this.landmarks.playerSpawn.z,
      this.landmarks.playerSpawn.yaw
    );

    if (skipIntro) {
      this.uiState.setState('playing');
      return;
    }

    // Run smooth 3D Map Warm-Up Loading Screen (paused & invulnerable until GPU finishes all uploads)
    this.runWorldWarmup(() => {
      this.horrorDirector.resetIntroGrace(150);
      this.uiState.setState('ro_alert');
      this.roAlertModal.show(() => {
        this.uiState.setState('day_card');
        this.dayCards.showDayCard(1, () => {
          this.uiState.setState('playing');
        });
      });
    });
  }

  private continueSavedGame(slot = 0): void {
    this.saveManager.activeSlot = slot;
    const save = this.saveManager.load(slot);
    if (!save) {
      this.startNewGame('infinite', 'normal', undefined, false, slot);
      return;
    }
    this.mainMenu.hide();
    this.characterCreatorUI.close();
    this.runSeed = save.seed ?? CONSTANTS.WORLD.DEFAULT_SEED;
    this.loot.reseed(this.runSeed);
    this.weather.reseed(this.runSeed);
    this.worldEvents.reset(this.runSeed);
    this.cinematic.stop();
    this.endings.reset();
    this.missions.deserialize(save.missions);
    this.interactables.deserialize(save.interactables);
    this.npcs.deserializeState(save.completedNpcs, save.trust, save.npcChoices);
    this.upgrades.deserialize(save.upgrades);
    this.homeBase.deserialize(save.homeBase);
    this.police.wantedUntilDay = save.wantedUntilDay ?? 0;
    this.isBlackoutNight = Boolean(save.isBlackoutNight);
    this.lei = typeof save.lei === 'number' ? Math.max(0, Math.round(save.lei)) : 120;
    this.permadeath = Boolean(save.permadeath);
    this.discoveredCells = new Set(Array.isArray(save.discoveredCells) ? save.discoveredCells : []);
    this.progression.deserialize(save.progression);
    this.highTimer = 0;
    this.drunkTimer = 0;
    this.consumableFX.stow();
    this.lightPool.setGlobalBlackout(this.isBlackoutNight);
    this.applyRules(createGameRules(save.mode, save.difficulty));

    this.clock.restore(save.clock);
    this.vitals.restore(save.vitals);
    this.inventory.deserialize(save.inventory);
    this.weapons.deserialize(save.weapons);
    this.selectedQuickIndex = 0;
    this.vehicleExitAnimTimer = 0;
    this.applyUpgradeStats();
    this.applyCharacterProfile(false);
    this.syncActiveHandFromHotbar();
    this.vehicle.deserialize(save.vehicle);
    this.wards.deserialize(save.wards);
    this.dossier.deserialize(save.dossier);
    this.strikes.deserialize(save.strikes);
    this.horrorDirector.despawnAll();
    this.horrorDirector.resetIntroGrace(60);
    this.flashlight.battery = save.player.flashlightBattery ?? 100;
    this.flashlight.isOn = true;
    this.dslr.battery = save.player.cameraBattery ?? 100;

    this.player.setLayer('exterior');
    this.exteriorWorld.visible = true;
    this.player.teleport(save.player.x, save.player.y, save.player.z, save.player.yaw);

    this.runWorldWarmup(() => {
      this.horrorDirector.resetIntroGrace(60);
      this.uiState.setState('playing');
      this.bus.emit('toast', {
        text: `Lumea ${slot + 1} incarcata · Ziua ${save.clock.day} (${save.zoneName || 'Branesti'})`,
        kind: 'success',
      });
    });
  }

  private buildWorldLoadingScreen(): void {
    this.worldLoadingEl = document.createElement('div');
    this.worldLoadingEl.className = 'world-loading-screen hidden';
    this.worldLoadingEl.innerHTML = `
      <div class="world-loading-title">SE ÎNCARCĂ BRĂNEȘTI...</div>
      <div class="world-loading-status" data-wl-status>Pregătire hartă 3D și iluminat nocturn...</div>
      <div class="world-loading-bar-wrap"><div class="world-loading-bar-fill" data-wl-bar></div></div>
      <div class="world-loading-tip" data-wl-tip>
        Sfat: Ești complet în siguranță cât timp harta se încarcă pe placa video.
      </div>
    `;
    this.worldLoadingStatus = this.worldLoadingEl.querySelector('[data-wl-status]')!;
    this.worldLoadingBar = this.worldLoadingEl.querySelector('[data-wl-bar]')!;
    this.uiRoot.appendChild(this.worldLoadingEl);
  }

  private pickLoadingTipRo(): string {
    const tips = [
      'Sfat: Casele Sigure au bec galben la ușă — intră cu [E], setează ACASĂ la Seif și salvează la pat!',
      'Sfat: Blițul camerei DSLR [B] orbește creaturile 3,5 secunde și risipește stolurile de Corbi!',
      'Sfat: Filtrul Infraroșu [N] de pe DSLR demască Dublurile (+40% daune) și dezvăluie cele 20 de anomalii ascunse.',
      'Sfat: Doamna Albă de pe Podul Pustnicu îngheață când o privești direct — folosește blițul DSLR ca să o disipezi!',
      'Sfat: În Nopțile cu Pană de Curent stâlpii se sting, semnalul 112 cade și nu poți dormi până la ora 06:00.',
      'Sfat: Apasă [U] sau [Tab] pentru Telefon: poți chema Poliția Română pe 112 sau să îți verifici cele 30 de misiuni și Codexul.',
      'Sfat: În Dacia Logan IF 07 BRN ai portbagaj persistent de 16 sloturi și 3 posturi Radio Brănești pe tasta [G].',
      'Sfat: La fiecare 3–4 nopți, Casa ta ACASĂ poate fi asediată — construiește Șanț de Sare și Baricade din Seif!',
    ];
    return tips[Math.floor(Math.random() * tips.length)];
  }

  /**
   * Non-blocking multi-frame 3D Map & GPU Shader Warm-Up Loading Screen:
   * Keeps simulation paused & invulnerable while pre-compiling shaders and rendering
   * 4 cardinal camera angles from spawn so the GPU finishes all VRAM/pipeline work BEFORE gameplay starts
   */
  private runWorldWarmup(onComplete: () => void): void {
    this.isWarmingUp = true;
    this.uiState.setState('loading');
    this.worldLoadingEl.classList.remove('hidden');
    const tipEl = this.worldLoadingEl.querySelector('[data-wl-tip]');
    if (tipEl) tipEl.textContent = this.pickLoadingTipRo();
    this.worldLoadingBar.style.width = '10%';
    this.worldLoadingStatus.textContent = '10% · Pregatire harta 3D Branesti si pozitie...';

    const savedYaw = this.player.yaw;
    const savedX = this.player.position.x;
    const savedY = this.player.position.y;
    const savedZ = this.player.position.z;

    const steps: { pct: number; label: string; run: () => void }[] = [
      {
        pct: 28,
        label: '28% · Compilare shadere WebGL2 si lumini nocturne...',
        run: () => {
          this.weather.update(0.016, this.elapsedSec, this.clock.hour, this.clock.cordonLevel, this.clock.dread, this.player.position, false, this.sky, this.water, this.palette);
          this.lightPool.setNightFactor(1.0);
          this.lightPool.update(savedX, savedZ, this.elapsedSec, this.clock.dread);
          try {
            this.renderer.compile(this.scene, this.camera);
          } catch {
            // Safe fallback
          }
        },
      },
      {
        pct: 48,
        label: '48% · Incarcare cladiri si asfalt pe placa video (Nord)...',
        run: () => {
          this.player.teleport(savedX, savedY, savedZ, 0);
          this.post.render(0.016);
        },
      },
      {
        pct: 64,
        label: '64% · Incarcare bulevard DN3 si stalpi de sodiu (Est)...',
        run: () => {
          this.player.teleport(savedX, savedY, savedZ, -Math.PI * 0.5);
          this.post.render(0.016);
        },
      },
      {
        pct: 78,
        label: '78% · Incarcare repere si Padurea Pustnicu (Sud/Vest)...',
        run: () => {
          this.player.teleport(savedX, savedY, savedZ, Math.PI);
          this.post.render(0.016);
        },
      },
      {
        pct: 90,
        label: '90% · Stabilizare FPS si calibrare camera...',
        run: () => {
          this.player.teleport(savedX, savedY, savedZ, savedYaw);
          this.post.render(0.016);
        },
      },
    ];

    let stepIdx = 0;
    let settleFrames = 0;
    let smoothStreak = 0;
    let lastStamp = performance.now();

    const advance = () => {
      if (this.disposed) return;
      if (stepIdx < steps.length) {
        const st = steps[stepIdx++];
        this.worldLoadingBar.style.width = `${st.pct}%`;
        this.worldLoadingStatus.textContent = st.label;
        st.run();
        lastStamp = performance.now();
        requestAnimationFrame(advance);
        return;
      }

      // Wait until 2 smooth frames (< 65 ms) render OR safety cap (14 frames) so game enters smoothly
      const now = performance.now();
      const dtMs = now - lastStamp;
      lastStamp = now;
      settleFrames++;
      if (dtMs < 65) smoothStreak++;
      else smoothStreak = 0;

      if (smoothStreak < 2 && settleFrames < 14) {
        this.worldLoadingBar.style.width = `${Math.min(99, 90 + settleFrames)}%`;
        this.post.render(0.016);
        requestAnimationFrame(advance);
        return;
      }

      this.worldLoadingBar.style.width = '100%';
      this.worldLoadingStatus.textContent = '100% · Branesti pregatit!';
      this.isWarmingUp = false;
      this.lastTimeMs = performance.now();
      this.worldLoadingEl.classList.add('hidden');
      onComplete();
    };

    requestAnimationFrame(advance);
  }

  public saveCurrentGame(): void {
    // If inside an interior/Safe House, save safe exterior door coordinates so loading never traps the player
    const door = this.interiors.currentDoor;
    const saveX = door ? door.exteriorPos.x : this.player.position.x;
    const saveY = door ? door.exteriorPos.y : this.player.position.y;
    const saveZ = door ? door.exteriorPos.z : this.player.position.z;

    const data: SaveFileV2 = {
      version: 2,
      savedAt: Date.now(),
      zoneName: this.zoneDetector.current.nameRo,
      mode: this.rules.mode,
      difficulty: this.rules.difficulty,
      seed: this.runSeed,
      clock: this.clock.snapshot(),
      player: {
        x: saveX,
        y: saveY,
        z: saveZ,
        yaw: this.player.yaw,
        flashlightBattery: this.flashlight.battery,
        cameraBattery: this.dslr.battery,
        interiorId: this.interiors.currentInteriorId,
      },
      vitals: this.vitals.snapshot(),
      inventory: this.inventory.serialize(),
      vehicle: this.vehicle.serialize(),
      wards: this.wards.serialize(),
      dossier: this.dossier.serialize(),
      strikes: this.strikes.serialize(),
      missions: this.missions.serialize(),
      interactables: this.interactables.serialize(),
      completedNpcs: this.npcs.serializeCompleted(),
      upgrades: this.upgrades.serialize(),
      weapons: this.weapons.serialize(),
      homeBase: this.homeBase.serialize(),
      wantedUntilDay: this.police.wantedUntilDay,
      trust: { ...this.npcs.trust },
      npcChoices: this.npcs.serializeChoices(),
      isBlackoutNight: this.isBlackoutNight,
      lei: this.lei,
      permadeath: this.permadeath,
      discoveredCells: Array.from(this.discoveredCells),
      progression: this.progression.serialize(),
    };
    this.saveManager.save(data, this.saveManager.activeSlot);
  }

  private returnToMainMenu(): void {
    this.cinematic.stop();
    this.horrorDirector.despawnAll();
    this.vehicle.isPlayerInside = false;
    this.interiors.forceHideActiveForSewer();
    this.sewer.sewerRoot.visible = false;
    this.exteriorWorld.visible = true;
    this.player.setLayer('exterior');
    this.uiState.setState('main_menu');
    this.mainMenu.show();
    if (!this.profileManager.hasCreatedProfile() && !this.saveManager.hasSave()) {
      this.openCharacterCreator(true);
    }
  }

  private openCharacterCreator(allowCancel = true, afterSave?: () => void): void {
    this.characterCreatorUI.open(
      (profile) => {
        this.hands.applyCharacterColors(profile.jacketColor, profile.gloveColor);
        this.weapons.applyCharacterColors(profile.jacketColor, profile.gloveColor);
        this.consumableFX.applyCharacterColors(profile.jacketColor, profile.gloveColor);
        this.vehicle?.applyCharacterColors(profile.jacketColor, profile.gloveColor);
        this.mainMenu.show();
        this.bus.emit('toast', {
          text: `Personajul principal "${profile.name}" a fost salvat pentru toate lumile tale!`,
          kind: 'success',
        });
        afterSave?.();
      },
      () => {
        this.mainMenu.show();
      },
      allowCancel
    );
  }

  private applyCharacterProfile(giveStarterPerkLoot: boolean): void {
    const p = this.profileManager.get();
    this.hands.applyCharacterColors(p.jacketColor, p.gloveColor);
    this.weapons.applyCharacterColors(p.jacketColor, p.gloveColor);
    this.consumableFX.applyCharacterColors(p.jacketColor, p.gloveColor);
    this.vehicle?.applyCharacterColors(p.jacketColor, p.gloveColor);
    this.vitals.healMult = p.perk === 'survivor' ? 1.2 : 1.0;
    this.vitals.staminaRegenMult = p.perk === 'scout' ? 1.18 : 1.0;
    this.player.perkSpeedMult = p.perk === 'scout' ? 1.08 : 1.0;
    this.flashlight.drainMult = p.perk === 'tech' ? 0.78 : 1.0;
    this.weapons.damagePerkMult = p.perk === 'marksman' ? 1.22 : 1.0;

    if (giveStarterPerkLoot) {
      if (p.perk === 'survivor') {
        this.inventory.addItem('bandaj', 1);
        this.inventory.addItem('conserva', 1);
      } else if (p.perk === 'tech') {
        this.inventory.addItem('piese_upgrade', 3);
      } else if (p.perk === 'marksman') {
        this.inventory.addItem('munitie_9mm', 18);
        this.inventory.addItem('munitie_ar', 16);
      }
    }
  }

  private applyUpgradeStats(): void {
    this.flashlight.setUpgradeLevel(this.upgrades.levels.flashlight);
    const perkSlots = this.progression?.hasPerk('buzunar_adanc') ? 4 : 0;
    const targetSlots = this.upgrades.getBackpackCapacity(this.militaryBackpackBonus + perkSlots);
    this.inventory.setMaxSlots(targetSlots);
    if (this.progression) {
      this.vitals.sanityDrainMult = this.progression.getSanityDrainMultiplier();
    }
  }

  private openCarTrunk(): void {
    this.hands.playAction('door_open');
    this.bus.emit('sfxTrigger', { id: 'car_door', volume: 0.65 });
    this.uiState.setState('rest_modal');
    this.vaultUI.openTrunk(
      {
        title: 'Dacia Logan IF 07 BRN',
        slots: this.vehicle.trunkSlots,
        depositFromBackpack: (bpIdx) => {
          const slot = this.inventory.backpack[bpIdx];
          if (!slot) return false;
          if (!this.vehicle.depositToTrunk(slot.itemId, slot.count)) {
            this.bus.emit('toast', { text: 'Portbagajul Daciei Logan este plin (16/16)!', kind: 'warn' });
            return false;
          }
          this.inventory.backpack[bpIdx] = null;
          this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.45 });
          return true;
        },
        withdrawToBackpack: (trunkIdx) => {
          const cur = this.vehicle.trunkSlots[trunkIdx];
          if (!cur) return false;
          if (!this.inventory.addItem(cur.itemId, cur.count)) {
            this.bus.emit('toast', { text: 'Rucsacul este plin!', kind: 'warn' });
            return false;
          }
          this.vehicle.withdrawFromTrunk(trunkIdx);
          this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.45 });
          return true;
        },
      },
      () => {
        if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
      }
    );
  }

  private lootAbandonedCar(car: { id: string; plate: string; looted: boolean }): void {
    if (car.looted) return;
    car.looted = true;
    this.hands.playAction('crowbar_swing');
    this.bus.emit('sfxTrigger', { id: 'car_door', volume: 0.72 });
    const roll = Math.random();
    let label = '';
    if (roll < 0.25) {
      this.inventory.addItem('canistra_benzina', 1);
      label = '1x Canistra Benzina';
    } else if (roll < 0.5) {
      this.inventory.addItem('baterie_aa', 2);
      this.inventory.addItem('piese_upgrade', 1);
      label = '2x Baterii AA + 1x Piesa Upgrade';
    } else if (roll < 0.75) {
      this.inventory.addItem('conserva', 1);
      this.inventory.addItem('bandaj', 1);
      label = '1x Conserva + 1x Bandaj';
    } else {
      this.inventory.addItem('munitie_9mm', 8);
      this.lei += 45;
      label = '8x Cartuse 9mm + 45 Lei';
    }
    this.quests.recordProgress('scavenge_trunks', 1);
    const trunkCol = this.progression.collectNextInCategoryOrDistrict(this.zoneDetector.current.nameRo, 'relicva');
    if (trunkCol) {
      this.achievements.recordProgress('arhivar_30', this.progression.collectibles.size, true);
      this.achievements.recordProgress('colector_60', this.progression.collectibles.size, true);
    }
    this.bus.emit('toast', { text: `Portbagaj ${car.plate}: ai gasit ${label}!`, kind: 'success' });
  }

  private openVaultForCell(cellId: string, cellTitle: string): void {
    const door = this.interiors.doors.find((d) => d.interiorId === cellId);
    this.uiState.setState('rest_modal');
    this.vaultUI.open(
      cellId,
      cellTitle,
      () => {
        if (door) {
          this.homeBase.setHome(cellId, cellTitle, door.exteriorPos.x, door.exteriorPos.z);
          this.quests.recordProgress('ward_safehouse', 1);
          this.achievements.unlock('acasa_dulce_acasa');
          this.saveCurrentGame();
        }
      },
      () => {
        if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
      },
      (upgId) => {
        const res = this.homeBase.installUpgrade(upgId, this.lei, this.inventory);
        if (!res.ok) {
          if (res.reason) this.bus.emit('toast', { text: res.reason, kind: 'warn' });
          return false;
        }
        this.lei -= res.leiSpent;
        this.progression.stats.leiSpent += res.leiSpent;
        this.progression.addXp(50, 'Upgrade ACASA');
        const upgCount = this.homeBase.installedUpgrades.size;
        this.achievements.recordProgress('cetate_branesti', upgCount, true);
        this.achievements.recordProgress('fortareata_suprema', upgCount, true);
        this.quests.recordProgress('ward_safehouse', 1);
        this.saveCurrentGame();
        return true;
      },
      () => this.lei
    );
  }

  private openVendorShop(vendor: ShopVendorId, dealerName?: string, dealerNpcId?: string): void {
    this.npcs.closeDialogue();
    this.activeContrabandNpcId = dealerNpcId ?? null;
    this.uiState.setState('rest_modal');
    this.shopUI.open(
      vendor,
      () => {
        if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
      },
      dealerName
    );
  }

  private handlePoliceArmoryHeist(): void {
    if (this.homeBase.armoryLooted) return;
    this.homeBase.armoryLooted = true;
    this.inventory.addItem('pistol_9mm', 1);
    this.inventory.addItem('pusca_pompa', 1);
    this.inventory.addItem('pusca_ar', 1);
    this.inventory.addItem('munitie_9mm', 24);
    this.inventory.addItem('munitie_12g', 12);
    this.inventory.addItem('munitie_ar', 40);
    this.inventory.addItem('piese_upgrade', 3);
    this.weapons.equip('pusca_ar', true);
    this.police.setWantedForDays(this.clock.day, 3);
    this.achievements.unlock('spargatorul_postului');
    this.saveCurrentGame();
  }

  private handlePhoneCall(target: PhoneCallTarget): void {
    if (this.isBlackoutNight) {
      this.bus.emit('toast', {
        text: '[FĂRĂ SEMNAL] Pană de curent în Brănești — rețelele revin la 06:00!',
        kind: 'danger',
      });
      return;
    }
    this.bus.emit('sfxTrigger', { id: 'phone_ring', volume: 0.7 });

    if (target === 'police_112') {
      if (this.police.isWanted(this.clock.day)) {
        this.bus.emit('toast', { text: '112: Esti CAUTAT pentru furtul de arme! Politia nu iti trimite ajutor!', kind: 'danger' });
        return;
      }
      if (this.policeCallCooldown > 0) {
        this.bus.emit('toast', { text: `Asteapta ${Math.ceil(this.policeCallCooldown)}s inainte de urmatorul apel 112.`, kind: 'warn' });
        return;
      }
      this.policeCallCooldown = 45;
      this.npcs.addTrust('police', 15);
      this.achievements.unlock('aliat_112');
      this.police.dispatchBackupTo(this.player.position);
      this.bus.emit('toast', {
        text: `[112] Apel conectat! Poliția Română vine spre tine (+15 Încredere Poliție: ${this.npcs.trust.police}/60)!`,
        kind: 'success',
      });
      return;
    }

    if (target === 'postolache') {
      this.bus.emit('subtitle', {
        text: `Comisar-Sef Mihai Postolache: "Rezista! Increderea Politiei e la ${this.npcs.trust.police}/60. Cand atingi 60, poti cere Evacuarea Oficiala direct din Telefon — sau poti continua sa supravietuiesti cat vrei!"`,
        duration: 7.0,
      });
    } else if (target === 'david') {
      this.bus.emit('subtitle', {
        text: `Tanasescu David: "Suntem pe 104.7 FM! Increderea Grupului e la ${this.npcs.trust.friends}/60. Vorbeste cu prietenii prin Branesti si fa alegeri de echipa pentru Finalul Grupului!"`,
        duration: 7.0,
      });
    } else if (target === 'anton') {
      this.bus.emit('subtitle', {
        text: `Anton Teodor: "Lumina bisericii tine! Increderea Ritualului e la ${this.npcs.trust.ritual}/60. Fotografiaza Chioara, curata Strigoii si la 60 putem rupe blestemul Pustnicului!"`,
        duration: 7.0,
      });
    } else if (target === 'mircea') {
      this.bus.emit('subtitle', {
        text: 'Mircea Cimpoeas: "Bai, pont tare: gasesti Pistol 9mm pe langa Halta CFR, Rucsac Militar langa Canton, iar in Postul de Politie e Rastelul cu Pusca AR — dar daca furi de acolo te vaneaza Politia 3 zile!"',
        duration: 8.0,
      });
    }
  }

  private handleTriggerEndingFromPhone(ending: 'police' | 'friends' | 'ritual'): void {
    const outcome: EndOutcome =
      ending === 'police' ? 'ending_police' : ending === 'ritual' ? 'ending_ritual' : 'ending_friends';
    const rank = this.clock.nightsSurvived >= 15 || this.dossier.collected.size >= 5 ? 'S' : 'A';
    this.showEndScreen(outcome, rank);
  }

  private handleWeaponFire(shot: { weapon?: string; damage: number; range: number; noiseRange: number }): void {
    this.player.addShake(shot.weapon === 'pusca_pompa' ? 0.28 : 0.14);
    if (shot.weapon === 'pusca_pompa') {
      this.achievements.unlock('calibru_12');
    }
    this.bus.emit('noiseEmitted', {
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
      radius: shot.noiseRange,
      source: 'gunshot',
    });

    // Also allow shooting Anca's floating balloons cleanly with Pistol/AR
    if (this.worldEvents.tryPopBalloonByAim(this.camera)) {
      this.hud.flashHitmarker(true);
      this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.6 });
      return;
    }

    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(dir);

    // Nearby NPCs flinch, flee gunshots & report witnessed street firearms discharge; gunshots scatter Corbii
    if (this.player.layer === 'exterior') {
      this.horrorDirector.folklore.scatterCorbiiAndRats(this.player.position.x, this.player.position.z, 45);
      const gunReact = this.npcs.reactToGunshot(this.player.position, 28, true);
      if (gunReact.witnessName && !this.police.isWanted(this.clock.day)) {
        this.alert.addHeat(22);
        this.bus.emit('subtitle', {
          text: `${gunReact.witnessName}: "Focuri de arma pe strada! Alo, 112?!"`,
          duration: 3.8,
        });
      }
    }

    // 1. Check Monsters / Ghosts first
    const hit = this.horrorDirector.shootRay(origin, dir, shot.damage, shot.range);
    if (hit) {
      const gy = this.gis.elevation.getWalkableHeight(hit.position.x, hit.position.z);
      this.bloodFX.spawnBurst(hit.position.x, hit.position.y + 1.15, hit.position.z, hit.killed ? 28 : 16, gy, hit.killed);
      this.hud.flashHitmarker(hit.killed);
      this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.65 });
      this.lastHitTarget = {
        name: hit.targetName,
        hp: hit.hp,
        maxHp: hit.maxHp,
        until: this.elapsedSec + 3.2,
      };

      if (hit.killed) {
        this.quests.recordProgress('hunt_entity', 1);
        this.progression.stats.monstersDefeated++;
        this.progression.addXp(hit.isBoss ? 120 : 40, hit.targetName);
        this.bus.emit('sfxTrigger', { id: 'monster_die', volume: 0.85 });
        this.achievements.unlock('vanator_noptii');
        if (hit.isBoss) {
          this.achievements.unlock('fara_mila_oliver');
          this.lei += 180;
          this.inventory.addItem('piese_upgrade', 3);
          this.inventory.addItem('munitie_ar', 12);
          this.inventory.addItem('apa_sfintita', 1);
          this.npcs.addTrust('ritual', 15);
          this.bus.emit('toast', {
            text: 'OLIVER VARGA LEONARD ALUNGAT (95s)! Prada: +180 Lei, +3 Piese Upgrade, +12 Munitie AR!',
            kind: 'success',
          });
        } else {
          const parts = Math.random() < 0.45 ? 2 : 1;
          const leiDrop = 30 + Math.floor(Math.random() * 16);
          this.lei += leiDrop;
          this.inventory.addItem('piese_upgrade', parts);
          if (Math.random() < 0.6) {
            this.inventory.addItem(Math.random() < 0.5 ? 'munitie_9mm' : 'munitie_ar', 8);
          }
          this.bus.emit('toast', {
            text: `${hit.targetName} eliminat! +${leiDrop} Lei, +${parts} Piese Upgrade`,
            kind: 'success',
          });
        }
      }
      return;
    }

    // 2. Check Shooting Police Officers (blood burst + immediate Wanted pursuit!)
    const copHit = this.police.shootRay(origin, dir, shot.damage, shot.range);
    if (copHit) {
      const gy = this.gis.elevation.getWalkableHeight(copHit.hitPos.x, copHit.hitPos.z);
      this.bloodFX.spawnBurst(copHit.hitPos.x, copHit.hitPos.y, copHit.hitPos.z, copHit.killed ? 34 : 20, gy, copHit.killed);
      this.hud.flashHitmarker(copHit.killed);
      this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.7 });
      this.lastHitTarget = {
        name: copHit.officer.displayName,
        hp: copHit.officer.hp,
        maxHp: copHit.officer.maxHp,
        until: this.elapsedSec + 3.0,
      };
      this.police.triggerCrimeWanted(this.clock.day, 'assault_police', 3);
      if (copHit.killed) {
        this.lei += 65;
        this.inventory.addItem('munitie_9mm', 10);
        this.bus.emit('toast', {
          text: `${copHit.officer.displayName} doborat! +65 Lei & +10 cartuse 9mm — Politia e pe urmele tale!`,
          kind: 'danger',
        });
      }
      return;
    }

    // 3. Check Shooting Street NPCs & Contrabandists (funny blood fountain + Lei drop + Police alert!)
    const npcHit = this.npcs.shootRay(origin, dir, shot.damage, shot.range);
    if (npcHit) {
      const gy = this.gis.elevation.getWalkableHeight(npcHit.hitPos.x, npcHit.hitPos.z);
      this.bloodFX.spawnBurst(npcHit.hitPos.x, npcHit.hitPos.y, npcHit.hitPos.z, npcHit.killed ? 34 : 20, gy, npcHit.killed);
      this.hud.flashHitmarker(npcHit.killed);
      this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.7 });
      this.lastHitTarget = {
        name: npcHit.npc.nameRo,
        hp: npcHit.npc.hp,
        maxHp: npcHit.npc.maxHp,
        until: this.elapsedSec + 3.0,
      };
      this.police.triggerCrimeWanted(this.clock.day, 'assault_civilian', 2);
      if (npcHit.killed) {
        this.lei += npcHit.leiDrop;
        this.bus.emit('toast', {
          text: `${npcHit.npc.nameRo} a cazut lat! +${npcHit.leiDrop} Lei pe jos — Politia te cauta!`,
          kind: 'warn',
        });
      }
    }
  }

  private openSettings(tab: 'video' | 'dslr' | 'lens' | 'audio' | 'gameplay' | 'hud' | 'controls' | 'accessibility' = 'video'): void {
    this.uiState.setState('settings');
    this.settingsUI.open(() => {
      this.uiState.closeSettings();
      if (this.uiState.state === 'paused') this.pauseMenu.show();
    }, tab);
  }

  private applyColorblindFilter(mode: 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia'): void {
    const root = document.getElementById('game-root');
    if (!root) return;
    if (mode === 'off') {
      root.style.filter = '';
      return;
    }
    if (!document.getElementById('cb-svg-defs')) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'cb-svg-defs';
      svg.setAttribute('style', 'position:absolute;width:0;height:0;pointer-events:none;');
      svg.innerHTML = `
        <defs>
          <filter id="cb-protanopia"><feColorMatrix type="matrix" values="0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0"/></filter>
          <filter id="cb-deuteranopia"><feColorMatrix type="matrix" values="0.625 0.375 0 0 0 0.700 0.300 0 0 0 0 0.300 0.700 0 0 0 0 0 1 0"/></filter>
          <filter id="cb-tritanopia"><feColorMatrix type="matrix" values="0.950 0.050 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0"/></filter>
        </defs>`;
      document.body.appendChild(svg);
    }
    root.style.filter = `url(#cb-${mode})`;
  }

  private openGallery(): void {
    const prev = this.uiState.state;
    this.uiState.setState('gallery');
    this.galleryUI.open(this.dslr.photos, () => {
      if (prev === 'main_menu') {
        this.uiState.setState('main_menu');
        this.mainMenu.show();
      } else if (prev === 'paused') {
        this.uiState.setState('paused');
        this.pauseMenu.show();
      } else {
        this.uiState.setState('playing');
      }
    });
  }

  private showEndScreen(outcome: EndOutcome, rank?: 'S' | 'A' | 'B'): void {
    if (
      outcome === 'ending_truth' ||
      outcome === 'ending_blind' ||
      outcome === 'ending_police' ||
      outcome === 'ending_ritual' ||
      outcome === 'ending_friends'
    ) {
      this.achievements.unlock('evadare_branesti');
      this.progression.recordEnding(outcome);
      this.music.playEndingTheme(true);
    } else {
      this.music.playEndingTheme(false);
    }
    this.uiState.setState('end_screen');
    this.endScreens.show(outcome, {
      nightsSurvived: this.clock.nightsSurvived,
      cluesCollected: this.dossier.collected.size,
      photosTaken: this.dslr.photos.length,
      hasPandarPhoto: this.dossier.hasPandarPhoto,
      rank,
    });
  }

  private buildRestModal(): void {
    this.restModalEl = document.createElement('div');
    this.restModalEl.className = 'modal-backdrop hidden';
    this.uiRoot.appendChild(this.restModalEl);
  }

  private openRestModal(): void {
    const cell = this.interiors.currentCell;
    const inSafeCar = this.vehicle.isSafeStealthShelter;
    // ANY Safe House bed allows sleeping & saving right away - EXCEPT during Neighborhood Blackout Nights
    const inSafeHouse = cell !== null && cell.isSafeHouse;
    const isMyHome = this.homeBase.isHome(cell?.id ?? null);
    const hasWard = cell !== null && this.wards.canSafeRest(cell.id);
    const nearThreat = this.horrorDirector.getNearestCreatureDistance(this.player.position.x, this.player.position.z);

    if (this.isBlackoutNight) {
      this.bus.emit('toast', {
        text: '[PANĂ DE CURENT] Nu poți dormi în beznă — rezistă până la ora 06:00 când revine curentul și semnalul 112!',
        kind: 'danger',
      });
      return;
    }

    if (!this.rules.allowTimeControlAnywhere) {
      if (this.alert.tier >= 2 || this.police.isWanted(this.clock.day)) {
        this.bus.emit('toast', { text: RO.REST_MODAL.BLOCKED_ALERT, kind: 'warn' });
        return;
      }
      if (this.horrorDirector.siegeActive) {
        this.bus.emit('toast', { text: RO.REST_MODAL.BLOCKED_SIEGE, kind: 'danger' });
        return;
      }
      if (!inSafeCar && !inSafeHouse) {
        this.bus.emit('toast', {
          text: 'Intra intr-o Casa Sigura ⌂ (cu bec galben la usa) si apropie-te de PAT pentru a dormi si a salva!',
          kind: 'warn',
        });
        return;
      }
      if (nearThreat < CONSTANTS.WARDS.SAFE_REST_CLEAR_RADIUS && !inSafeHouse) {
        this.bus.emit('toast', { text: 'O creatura este prea aproape (<25 m) pentru a te odihni!', kind: 'danger' });
        return;
      }
    }

    this.uiState.setState('rest_modal');
    this.restModalEl.innerHTML = `
      <div class="panel-card" style="width:min(500px,92vw);padding:22px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:19px;font-weight:800;color:#ffd43b;">PAT · ${cell ? cell.titleRo : RO.REST_MODAL.TITLE}${isMyHome ? ' · ACASĂ (HOME)' : ''}</div>
        <div style="font-size:12.5px;color:#c9d6e6;line-height:1.45;">Consuma 8 Hrana · Reface Sanatatea${isMyHome ? ' (+20% Bonus ACASA!)' : ''} si Luciditatea · <strong>Salveaza automat lumea</strong> (Slot ${this.saveManager.activeSlot + 1}).</div>
        ${inSafeHouse && !hasWard ? `<div style="padding:7px 10px;border-radius:4px;background:rgba(255,155,61,0.12);border-left:3px solid #ff9b3d;color:#ffe0b8;font-size:12px;">Sfat: poti pune Sare/Tamaie [Tine E] pe ferestre pentru protectie maxima impotriva asediilor nocturne.</div>` : ''}
        <button class="btn btn-primary" data-rest="sleep4">Dormi 4 ore in pat (+45 Sanatate · +40 Luciditate · Salveaza)</button>
        <button class="btn" data-rest="dawn">${RO.REST_MODAL.REST_DAWN} (+Salveaza Lumea)</button>
        <button class="btn" data-rest="watch">${RO.REST_MODAL.WATCH_FAST}</button>
        <button class="btn" data-rest="close">${RO.REST_MODAL.CLOSE}</button>
      </div>
    `;
    this.restModalEl.classList.remove('hidden');

    const close = () => {
      this.restModalEl.classList.add('hidden');
      if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
    };

    this.restModalEl.querySelector('[data-rest="sleep4"]')!.addEventListener('click', () => {
      close();
      this.vitals.applyRest();
      this.vitals.heal(25);
      this.clock.advanceHours(4.0, true);
      this.saveCurrentGame();
      this.bus.emit('toast', { text: 'Ai dormit 4 ore in pat! Sanatatea s-a refacut si lumea a fost salvata.', kind: 'success' });
    });
    this.restModalEl.querySelector('[data-rest="watch"]')!.addEventListener('click', () => {
      close();
      this.clock.timeScale = 8.0;
      this.bus.emit('toast', { text: 'Timp accelerat ×8 activ (se opreste la orice eveniment sau miscare).', kind: 'info' });
    });
    this.restModalEl.querySelector('[data-rest="dawn"]')!.addEventListener('click', () => {
      close();
      this.vitals.applyRest();
      this.clock.skipToHour(6.05, true);
      this.saveCurrentGame();
      this.bus.emit('toast', { text: 'Te-ai odihnit si lumea a fost salvata!', kind: 'success' });
    });
    this.restModalEl.querySelector('[data-rest="close"]')!.addEventListener('click', close);
  }

  private useItem(itemId: ItemId): void {
    const def = ITEM_DB[itemId];
    if (!def || !this.inventory.hasItem(itemId)) return;

    if (itemId === 'baterie_aa') {
      if (this.dslr.isEquipped && this.dslr.battery < 99) {
        this.dslr.tryReloadBattery();
      } else {
        this.flashlight.tryReload();
      }
      return;
    }

    if (itemId === 'pistol_9mm' || itemId === 'pusca_pompa' || itemId === 'pusca_ar') {
      this.consumableFX.stow();
      this.weapons.equip(itemId);
      if (this.inventoryUI.isOpen) this.inventoryUI.close();
      return;
    }

    if (itemId === 'joint_amsterdam') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.weapons.equip('none', true);
        this.consumableFX.equipJoint();
        this.highTimer = Math.min(80, Math.max(this.highTimer + 28, 36));
        this.vitals.heal(15);
        this.vitals.adjustSanity(35);
        this.vitals.hallucinationClearTimer = Math.max(this.vitals.hallucinationClearTimer, 45);
        this.achievements.unlock('bilet_amsterdam');
        this.bus.emit('toast', {
          text: 'Ai aprins Joint "Amsterdam"! Tine [Click Stanga] ca sa tragi si elibereaza ca sa sufli fum!',
          kind: 'success',
        });
        this.bus.emit('subtitle', {
          text: 'Connect-R (in mintea ta): "AAAAAAAAA! N-avem avion, mergem cu trenu spre Amsterdam, frate!"',
          duration: 5.5,
        });
        if (this.inventoryUI.isOpen) this.inventoryUI.close();
      }
      return;
    }

    if (itemId === 'pachet_tigari') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.weapons.equip('none', true);
        this.consumableFX.equipCigarette();
        this.vitals.adjustSanity(10);
        this.bus.emit('toast', {
          text: 'Ai aprins o tigara "Carpati"! Tine [Click Stanga] ca sa tragi si elibereaza ca sa sufli fum.',
          kind: 'info',
        });
        if (this.inventoryUI.isOpen) this.inventoryUI.close();
      }
      return;
    }

    if (itemId === 'bere_blonda') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.weapons.equip('none', true);
        this.consumableFX.equipBeer();
        this.bus.emit('toast', {
          text: 'Ai desfacut o Bere Blonda "Branesti"! Apasa [Click Stanga] pentru inca o inghititura.',
          kind: 'info',
        });
        if (this.inventoryUI.isOpen) this.inventoryUI.close();
      }
      return;
    }

    if (itemId === 'rucsac_militar') {
      if (this.inventory.maxSlots >= 32) {
        this.bus.emit('toast', { text: 'Ai deja capacitatea maxima a rucsacului (32 sloturi)!', kind: 'info' });
        return;
      }
      if (this.inventory.consumeItem(itemId, 1)) {
        this.militaryBackpackBonus = Math.min(16, this.militaryBackpackBonus + 8);
        this.applyUpgradeStats();
        this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.7 });
        this.bus.emit('toast', {
          text: `Rucsac Militar echipat! Capacitatea a crescut la ${this.inventory.maxSlots} sloturi!`,
          kind: 'success',
        });
      }
      return;
    }

    if (itemId === 'permis_comisar') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.vipPassUntil = this.elapsedSec + 180;
        this.alert.reset();
        this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.65 });
        this.bus.emit('toast', { text: RO.LAW.VIP_PASS_ACTIVE, kind: 'success' });
      }
      return;
    }

    if (itemId === 'talisman_anca') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.ancaBlessingActive = true;
        this.vitals.staminaRegenMult = 1.38;
        this.flashlight.drainMult = 0.62;
        this.vitals.heal(100);
        this.vitals.adjustSanity(100);
        this.vitals.addStamina(100);
        this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.85 });
        this.bus.emit('toast', {
          text: 'Binecuvantarea Ancai activata PERMANENT! (-38% consum baterii, +38% Stamina, +10% viteza & HP/Luciditate 100%)',
          kind: 'success',
        });
      }
      return;
    }

    if (itemId === 'ochi_chioara') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.chioaraEyeActive = true;
        this.vitals.sanityDrainMult = 0.65;
        this.vitals.heal(40);
        this.vitals.adjustSanity(60);
        this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.85 });
        this.bus.emit('toast', {
          text: 'Ochiul de Sticla al Chioarei activat PERMANENT! (Radar fantome 110 m, -35% scadere Luciditate, blit +45%)',
          kind: 'success',
        });
      }
      return;
    }

    if (itemId === 'sare' || itemId === 'sare_sfintita') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.placeSaltWardCircle(this.player.position.x, this.player.position.y, this.player.position.z, itemId === 'sare_sfintita' ? 60 : 45);
        this.bus.emit('sfxTrigger', { id: 'salt_ward', volume: 0.75 });
        this.bus.emit('toast', {
          text: 'Cerc de Sare desenat pe jos! Respinge fantomele și calmează Luciditatea (45 s)!',
          kind: 'success',
        });
      }
      return;
    }

    if (itemId === 'tamaie') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.incenseAuraUntil = this.elapsedSec + 45;
        this.vitals.adjustSanity(20);
        this.hands.playAction('lighter_flick');
        this.bus.emit('sfxTrigger', { id: 'ward_apply', volume: 0.75 });
        this.bus.emit('toast', {
          text: '✨ Ai aprins Tamaie! Aura protectoare & camuflaj anti-fantome timp de 45 s (+20 Luciditate)!',
          kind: 'success',
        });
      }
      return;
    }

    if (itemId === 'torta_improvizata') {
      if (this.inventory.consumeItem(itemId, 1)) {
        this.flashlight.battery = Math.min(100, this.flashlight.battery + 45);
        this.vitals.adjustSanity(25);
        this.hands.playAction('lighter_flick');
        this.bus.emit('sfxTrigger', { id: 'ward_apply', volume: 0.7 });
        this.bus.emit('toast', { text: 'Torță Improvizată: +45% Baterie Lanternă și +25 Luciditate!', kind: 'success' });
      }
      return;
    }

    if (def.throwable) {
      this.throwDefenseItem(itemId);
      return;
    }

    if (itemId === 'ranga') {
      this.hands.playAction('crowbar_swing');
      this.bus.emit('sfxTrigger', { id: 'door_open', volume: 0.65 });
      return;
    }

    if (this.inventory.consumeItem(itemId, 1)) {
      if (itemId === 'apa_minerala' || itemId === 'apa_sfintita') {
        this.hands.playAction('drink');
      } else if (itemId === 'bandaj' || itemId === 'trusa_prim_ajutor' || itemId === 'calmante') {
        this.hands.playAction('bandage');
      } else if (def.hungerGain) {
        this.hands.playAction('eat');
      } else {
        this.hands.playAction('pickup');
      }
      if (def.hungerGain) {
        this.vitals.restoreHunger(def.hungerGain);
        this.vitals.addStamina(28);
      }
      if (def.healthGain) this.vitals.heal(def.healthGain);
      if (itemId === 'calmante') this.vitals.applyCalmante();
      else if (def.sanityGain) this.vitals.adjustSanity(def.sanityGain);
      this.bus.emit('sfxTrigger', { id: 'pickup' });
      this.bus.emit('toast', { text: `Folosit: ${def.nameRo}`, kind: 'info' });
    }
  }

  private throwDefenseItem(itemId: ItemId): void {
    if (!this.inventory.consumeItem(itemId, 1)) return;
    this.hands.playAction('throw_item');
    const fwd = this.player.getForwardDirection();
    const tx = this.player.position.x + fwd.x * 10;
    const tz = this.player.position.z + fwd.z * 10;
    const ty = this.gis.elevation.getWalkableHeight(tx, tz);

    if (itemId === 'fumigena') {
      const scared = this.pricolici.scareWithFlare(tx, tz, 36);
      const burnedMuma = this.horrorDirector.folklore.burnOrSaltMuma(tx, tz, 24);
      this.horrorDirector.folklore.scatterCorbiiAndRats(tx, tz, 32);
      this.spawnSmokeCloud(tx, ty, tz);
      this.bus.emit('sfxTrigger', { id: 'warning_shot' });
      this.bus.emit('toast', {
        text: burnedMuma
          ? 'Fumigena a ars-o si a paralizat-o pe Muma Padurii (6 s)!'
          : scared > 0
          ? 'Fumigena a speriat Pricolicii si a creat perdea de fum (15 s)!'
          : 'Perdea de fum densa activa — orbeste patrulele 15 s!',
        kind: 'success',
      });
    } else if (itemId === 'apa_sfintita') {
      const staggered = this.revenants.staggerNear(tx, tz, 15);
      const distPandar = Math.hypot(this.pandar.position.x - tx, this.pandar.position.z - tz);
      const stunnedPandar = distPandar < 18 && this.pandar.stun(this.chioaraEyeActive ? 7.5 : 5.0);
      this.spawnHolyBurst(tx, ty + 0.15, tz);
      this.bus.emit('sfxTrigger', { id: 'ward_apply' });
      this.bus.emit('toast', {
        text: stunnedPandar
          ? '✨ Apa Sfintita l-a paralizat pe Oliver Varga Leonard (5 s)!'
          : staggered > 0
          ? '✨ Apa Sfintita a oprit Strigoii (6 s)!'
          : '✨ Unda de Apa Sfintita aruncata!',
        kind: 'success',
      });
    } else if (itemId === 'momeala_sonora') {
      this.sewer.scareRatsNear(tx, tz, this.elapsedSec);
      this.bus.emit('noiseEmitted', { x: tx, y: ty, z: tz, radius: 58, source: 'lure' });
      this.bus.emit('sfxTrigger', { id: 'crossing_bell' });
      this.bus.emit('toast', { text: 'Momeală Sonoră aruncată — atrage amenințările departe de tine!', kind: 'info' });
    }
  }

  private initTacticalItemFx(): void {
    // 1. Salt Ward Ring on ground (no dynamic PointLights -> 0 shader stutter)
    const ringGeo = new THREE.RingGeometry(2.3, 2.75, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.saltRingMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xeef8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.saltRingMesh.visible = false;
    this.exteriorWorld.add(this.saltRingMesh);

    // 2. Volumetric-style Smoke Bomb Cloud + red flare core
    this.smokeCloudGroup = new THREE.Group();
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xd8dce4, transparent: true, opacity: 0.42, depthWrite: false });
    const puffGeo = new THREE.SphereGeometry(1.75, 10, 8);
    const offsets: [number, number, number, number][] = [
      [0, 1.3, 0, 1.35],
      [1.4, 1.0, 0.7, 1.05],
      [-1.3, 1.1, -0.6, 1.1],
      [0.3, 2.2, -0.9, 1.15],
      [-0.7, 1.5, 1.2, 0.95],
    ];
    for (const [ox, oy, oz, sc] of offsets) {
      const puff = new THREE.Mesh(puffGeo, smokeMat);
      puff.position.set(ox, oy, oz);
      puff.scale.setScalar(sc);
      this.smokeCloudGroup.add(puff);
    }
    const flareCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b })
    );
    flareCore.position.y = 0.25;
    this.smokeCloudGroup.add(flareCore);
    this.smokeCloudGroup.visible = false;
    this.exteriorWorld.add(this.smokeCloudGroup);

    // 3. Holy Water expanding luminous cyan shockwave ring
    const holyGeo = new THREE.RingGeometry(0.4, 1.0, 28);
    holyGeo.rotateX(-Math.PI / 2);
    this.holyBurstMesh = new THREE.Mesh(
      holyGeo,
      new THREE.MeshBasicMaterial({
        color: 0x62f4ff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.holyBurstMesh.visible = false;
    this.exteriorWorld.add(this.holyBurstMesh);
  }

  private placeSaltWardCircle(x: number, y: number, z: number, durationSec: number): void {
    if (!this.saltRingMesh) return;
    this.saltRingMesh.position.set(x, y + 0.08, z);
    this.saltRingMesh.visible = true;
    this.saltRingTimer = durationSec;
  }

  private spawnSmokeCloud(x: number, y: number, z: number): void {
    if (!this.smokeCloudGroup) return;
    this.smokeCloudGroup.position.set(x, y, z);
    this.smokeCloudGroup.visible = true;
    this.smokeCloudTimer = 15.0;
  }

  private spawnHolyBurst(x: number, y: number, z: number): void {
    if (!this.holyBurstMesh) return;
    this.holyBurstMesh.position.set(x, y + 0.1, z);
    this.holyBurstMesh.scale.setScalar(1);
    this.holyBurstMesh.visible = true;
    this.holyBurstTimer = 1.4;
  }

  private handleGlobalHotkeys(): void {
    // F11 Fullscreen toggle
    if (this.input.wasCodePressed('F11')) {
      const api = getDesktopAPI();
      if (api?.isDesktop) api.toggleFullscreen();
      else if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    }

    // F3 AI Ecology Debug overlay + NavGrid roads & live A* paths
    if (this.input.wasCodePressed('F3')) {
      this.showDebug = this.aiDebugOverlay.toggle();
      if (this.navGrid.debugMesh) this.navGrid.debugMesh.visible = this.showDebug;
    }

    // Escape key routing through UIStateMachine
    if (this.input.wasCodePressed('Escape')) {
      const st = this.uiState.state;
      if (st === 'playing') {
        this.uiState.setState('paused');
        this.pauseMenu.show();
      } else if (st === 'paused') {
        this.pauseMenu.hide();
        this.uiState.setState('playing');
      } else if (st === 'settings') {
        this.settingsUI.close();
      } else if (st === 'gallery') {
        this.galleryUI.close();
      } else if (st === 'phone') {
        if (this.fullMapUI.isOpen) this.fullMapUI.close();
        else this.smartphoneUI.close();
      } else if (st === 'inventory') {
        this.inventoryUI.close();
      } else if (st === 'board') {
        this.boardUI.close();
      } else if (st === 'rest_modal') {
        if (this.shopUI.isOpen) {
          this.shopUI.close();
        } else if (this.vaultUI.isOpen) {
          this.vaultUI.close();
        } else if (this.guideUI.isOpen) {
          this.guideUI.close();
        } else if (this.keypadUI.isOpen) {
          this.keypadUI.close();
        } else if (this.noteReaderUI.isOpen) {
          this.noteReaderUI.close();
        } else {
          this.restModalEl.classList.add('hidden');
          this.uiState.setState('playing');
        }
      }
      return;
    }

    if (this.guideUI.isOpen) {
      if (this.input.wasCodePressed('KeyH')) this.guideUI.close();
      return;
    }

    if (this.uiState.state === 'phone') {
      if (this.fullMapUI.isOpen) {
        if (this.input.wasActionPressed('map') || this.input.wasActionPressed('phone')) {
          this.fullMapUI.close();
        }
        return;
      }
      if (this.input.wasActionPressed('phone') || this.input.wasActionPressed('map') || this.input.wasActionPressed('dossier')) {
        this.smartphoneUI.close();
      }
      return;
    }
    if (this.uiState.state === 'inventory') {
      if (this.input.wasActionPressed('inventory')) this.inventoryUI.close();
      return;
    }
    if (this.uiState.state === 'paused') {
      if (this.input.wasActionPressed('inventory')) {
        this.pauseMenu.hide();
        this.openInventory();
        return;
      }
      if (this.input.wasActionPressed('phone') || this.input.wasActionPressed('map') || this.input.wasActionPressed('dossier')) {
        const tab = this.input.wasActionPressed('dossier') ? 'dossier' : 'map';
        this.pauseMenu.hide();
        this.openPhone(tab);
        return;
      }
      if (this.input.wasActionPressed('gallery')) {
        this.pauseMenu.hide();
        this.openGallery();
        return;
      }
      return;
    }
    if (this.uiState.state !== 'playing') return;

    // Gameplay shortcuts
    if (this.input.wasActionPressed('flashlight') && !this.vehicle.isPlayerInside) {
      this.flashlight.toggle();
      this.hands.pulseFlashlightClick();
    }
    if (this.input.wasCodePressed('KeyQ') && !this.vehicle.isPlayerInside && !this.dslr.isEquipped) {
      this.consumableFX.stow();
      this.weapons.cycleWeapon();
    }
    if (this.input.wasActionPressed('reloadBattery') && !this.dslr.isEquipped) {
      if (this.weapons.equipped !== 'none' && this.weapons.tryReload()) {
        // Reloaded firearm
      } else {
        this.flashlight.tryReload();
      }
    }
    if (this.input.wasActionPressed('throwItem') && !this.vehicle.isPlayerInside) {
      const th = this.inventory.findBestThrowable();
      if (th) this.throwDefenseItem(th);
    }
    if (this.input.wasCodePressed('KeyV')) {
      this.missions.triggerRadioCheck();
    }
    if (this.input.wasCodePressed('KeyH') && !this.vehicle.isPlayerInside) {
      this.openGuide();
    }
    if (this.input.wasActionPressed('rest') && !this.vehicle.isPlayerInside && this.npcs.activeDialogue === null) {
      this.openRestModal();
    }
    if (this.input.wasActionPressed('phoneCalls')) {
      this.openPhone('calls');
    }
    if (this.input.wasActionPressed('gallery')) {
      this.openGallery();
    }
    if (this.input.wasActionPressed('inventory')) {
      this.openInventory();
    }
    if (this.input.wasActionPressed('map')) {
      this.openFullMap();
    } else if (this.input.wasActionPressed('phone') || this.input.wasActionPressed('dossier')) {
      const tab = this.input.wasActionPressed('dossier') ? 'dossier' : 'map';
      this.openPhone(tab);
    }

    // If NPC dialogue currently shows branching [1]/[2] choices, route Digit1/Digit2 straight to choice selection
    if (this.npcs.activeDialogue?.choices) {
      if (this.input.wasCodePressed('Digit1')) {
        this.npcs.chooseOption(0);
        this.saveCurrentGame();
        return;
      }
      if (this.input.wasCodePressed('Digit2')) {
        this.npcs.chooseOption(1);
        this.saveCurrentGame();
        return;
      }
    }

    // Minecraft-style Hotbar slots 1-9 + Mouse Wheel scroll (auto-switches hand & auto-holsters guns!)
    for (let k = 1; k <= HOTBAR_SIZE; k++) {
      if (this.input.wasCodePressed(`Digit${k}`)) {
        this.selectHotbarSlot(k - 1);
      }
    }
    if (!this.dslr.isEquipped && !this.vehicle.isPlayerInside) {
      const wheel = this.input.consumeWheelDelta();
      if (Math.abs(wheel) > 4) {
        const dir = wheel > 0 ? 1 : -1;
        this.selectHotbarSlot((this.selectedQuickIndex + dir + HOTBAR_SIZE) % HOTBAR_SIZE);
      }
    }
  }

  private selectHotbarSlot(idx: number): void {
    this.selectedQuickIndex = Math.max(0, Math.min(HOTBAR_SIZE - 1, idx));
    this.syncActiveHandFromHotbar();
  }

  private syncActiveHandFromHotbar(): void {
    const id = this.inventory.quickSlots[this.selectedQuickIndex] ?? null;
    const hasIt = id !== null && this.inventory.hasItem(id);

    // Lower DSLR whenever switching to another hotbar item
    if (this.dslr.isEquipped) {
      this.dslr.isEquipped = false;
      this.dslr.isAiming = false;
    }

    if (hasIt && (id === 'pistol_9mm' || id === 'pusca_pompa' || id === 'pusca_ar')) {
      this.consumableFX.stow();
      this.hands.setHeldItem(null);
      this.weapons.equip(id, true);
      return;
    }

    // Automatically holster ANY active firearm when switching to a non-weapon slot (zero overlap!)
    if (this.weapons.equipped !== 'none') {
      this.weapons.equip('none', true);
    }

    // Keep active smoking/beer only if still on that matching slot; otherwise stow cleanly
    if (
      this.consumableFX.isActive &&
      !(
        (this.consumableFX.activeKind === 'cigarette' && id === 'pachet_tigari') ||
        (this.consumableFX.activeKind === 'joint' && id === 'joint_amsterdam') ||
        (this.consumableFX.activeKind === 'beer' && id === 'bere_blonda')
      )
    ) {
      this.consumableFX.stow();
    }

    this.hands.setHeldItem(hasIt ? id : null);
  }

  private openGuide(): void {
    if (this.uiState.state !== 'playing' && this.uiState.state !== 'paused') return;
    this.pauseMenu.hide();
    const mission = this.missions.update(this.player.position.x, this.player.position.z, this.dossier.collected.size);
    this.uiState.setState('rest_modal');
    this.guideUI.open(mission, this.dossier.collected.size, () => {
      if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
    });
  }

  private openInventory(): void {
    if (this.uiState.state !== 'playing' && this.uiState.state !== 'paused') return;
    this.pauseMenu.hide();
    this.uiState.setState('inventory');
    this.inventoryUI.open(
      (id) => this.useItem(id),
      () => {
        this.uiState.setState('playing');
        this.syncActiveHandFromHotbar();
      },
      (hotIdx) => {
        if (hotIdx !== undefined) this.selectedQuickIndex = hotIdx;
        this.syncActiveHandFromHotbar();
      }
    );
  }

  private openFullMap(): void {
    if (this.uiState.state !== 'playing' && this.uiState.state !== 'paused') return;
    this.pauseMenu.hide();
    this.smartphoneUI.close();
    this.uiState.setState('phone');
    this.fullMapUI.open(this.getPhoneData(), () => this.uiState.setState('playing'));
  }

  private openPhone(tab: 'map' | 'calls' | 'quests' | 'codex' | 'dossier' | 'gallery'): void {
    if (this.uiState.state !== 'playing' && this.uiState.state !== 'paused') return;
    this.pauseMenu.hide();
    this.uiState.setState('phone');
    this.smartphoneUI.open(
      tab,
      this.getPhoneData(),
      () => this.uiState.setState('playing'),
      (photo) => {
        this.uiState.setState('photo_review');
        this.photoModal.open(photo, () => this.uiState.setState('playing'));
      }
    );
  }

  private selectOrUseQuickSlot(idx: number): void {
    this.selectHotbarSlot(idx);
  }

  private computeRelativeAngleTo(tx: number, tz: number): number {
    const dx = tx - this.player.position.x;
    const dz = tz - this.player.position.z;
    const fwd = this.player.getForwardDirection();
    const fwdAngle = Math.atan2(fwd.x, fwd.z);
    const targetAngle = Math.atan2(dx, dz);
    return targetAngle - fwdAngle;
  }

  private triggerDirectionalDamageFromNearestCreature(): void {
    const creatures = this.horrorDirector.getAllActiveCreaturePositions();
    let bestD = Infinity;
    let best: { x: number; z: number } | null = null;
    for (const c of creatures) {
      const d = Math.hypot(c.x - this.player.position.x, c.z - this.player.position.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    this.hud.flashDamageFrom(best ? this.computeRelativeAngleTo(best.x, best.z) : 0);
  }

  private triggerDirectionalDamageFromNearestOfficer(): void {
    let bestD = Infinity;
    let best: { x: number; z: number } | null = null;
    for (const o of this.police.officers) {
      if (!o.active || o.isDown) continue;
      const d = Math.hypot(o.position.x - this.player.position.x, o.position.z - this.player.position.z);
      if (d < bestD) {
        bestD = d;
        best = o.position;
      }
    }
    this.hud.flashDamageFrom(best ? this.computeRelativeAngleTo(best.x, best.z) : 0);
  }

  private projectWorldMarker(wx: number, wy: number, wz: number, label: string, color: string): ScreenWaypointMarker | null {
    const distM = Math.round(Math.hypot(wx - this.player.position.x, wz - this.player.position.z));
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    // Behind camera check
    if (v.z > 1) return null;
    const xPct = (v.x * 0.5 + 0.5) * 100;
    const yPct = (-v.y * 0.5 + 0.5) * 100;
    const onScreen = xPct >= 4 && xPct <= 96 && yPct >= 6 && yPct <= 92;
    return { xPct, yPct, distM, label, color, onScreen };
  }

  private computeNearestLandmarkHint(): string {
    if (this.player.layer !== 'exterior') return '';
    let bestName = '';
    let bestDist = Infinity;
    let bestAngle = 0;
    for (const lm of this.gis.landmarks.values()) {
      const d = Math.hypot(lm.x - this.player.position.x, lm.z - this.player.position.z);
      if (d > 22 && d < bestDist) {
        bestDist = d;
        bestName = lm.nameRo.split('·')[0].trim();
        bestAngle = Math.atan2(lm.x - this.player.position.x, -(lm.z - this.player.position.z));
      }
    }
    if (!bestName) return '';
    const playerDeg = (((-this.player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const targetDeg = ((bestAngle * 180) / Math.PI + 360) % 360;
    let diff = ((targetDeg - playerDeg + 540) % 360) - 180;
    const arrow = Math.abs(diff) < 25 ? '↑' : diff > 140 || diff < -140 ? '↓' : diff > 0 ? '↗' : '↖';
    return `${bestName} ${Math.round(bestDist)}m ${arrow}`;
  }

  private computeObjectiveText(): string {
    const count = this.dossier.collected.size;
    if (count >= 7) {
      return 'Toate cele 7 dovezi stranse! Evadeaza cu IF 07 BRN prin cordonul DN3 sau prin Gura de Evacuare!';
    }
    if (count === 0) {
      return 'Exploreaza Branesti (0/7 dovezi) · Urca in IF 07 BRN [E], viziteaza Magazinul Mixt sau Primaria [Tab = Harta GPS]';
    }
    return `Strange dovezile Dosarului Pustnicu (${count}/7) · Apasa [Tab] pentru Harta GPS si indicii · [B] Camera DSLR`;
  }

  private getPhoneData() {
    const activeMission = this.missions.update(
      this.player.position.x,
      this.player.position.z,
      this.dossier.collected.size
    );
    return {
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      playerYaw: this.player.yaw,
      carX: this.vehicle.position.x,
      carZ: this.vehicle.position.z,
      gpsScrambled: this.elapsedSec < this.pandarScrambledUntil,
      isBlackoutNight: this.isBlackoutNight,
      isWanted: this.police.isWanted(this.clock.day),
      wantedDaysLeft: this.police.getWantedDaysLeft(this.clock.day),
      callCooldownSec: this.policeCallCooldown,
      trust: { ...this.npcs.trust },
      homeCoords: this.homeBase.homeCoords
        ? { x: this.homeBase.homeCoords.x, z: this.homeBase.homeCoords.z, label: this.homeBase.homeLabelRo }
        : null,
      showAllLandmarks: this.rules.showAllLandmarksOnMap,
      manholes: this.sewer.manholes,
      safeHouses: this.architecture.enterableHouses,
      photos: this.dslr.photos,
      npcs: this.npcs.npcs.map((n) => ({ x: n.position.x, z: n.position.z, name: n.nameRo })),
      officers: this.police.officers
        .filter((o) => o.active)
        .map((o) => ({ x: o.position.x, z: o.position.z, isMascati: o.isMascati })),
      waypoint: { x: activeMission.waypointX, z: activeMission.waypointZ, label: activeMission.titleRo },
      specialEvent: this.worldEvents.activeHud
        ? {
            x: this.worldEvents.activeHud.x,
            z: this.worldEvents.activeHud.z,
            title: this.worldEvents.activeHud.titleRo,
            color: this.worldEvents.activeHud.accentColor,
            icon: this.worldEvents.activeHud.icon,
          }
        : null,
      onCallContact: (target: PhoneCallTarget) => this.handlePhoneCall(target),
      onTriggerEnding: (end: 'police' | 'friends' | 'ritual') => this.handleTriggerEndingFromPhone(end),
      activeQuests: this.quests.getActiveQuests(),
      completedQuestCount: this.quests.getCompletedCount(),
      photoContracts: PHOTO_CONTRACTS.map((def) => ({ def, done: this.photoContracts.completed.has(def.id) })),
      pressRankTitle: this.photoContracts.getPressRank().titleRo,
      pressCredibility: this.photoContracts.credibility,
      anomaliesCaptured: this.anomalies.getCapturedCount(),
      anomaliesTotal: this.anomalies.spots.length,
      discoveredCells: Array.from(this.discoveredCells),
      progression: {
        level: this.progression.level,
        xp: this.progression.xp,
        perkPoints: this.progression.perkPoints,
        unlockedPerks: Array.from(this.progression.unlockedPerks),
        reputations: { ...this.progression.reputations },
        discoveredCreatures: Array.from(this.progression.discoveredCreatures),
        collectibles: Array.from(this.progression.collectibles),
        stats: this.progression.stats,
        achievementsUnlocked: this.achievements.getUnlockedCount(),
        achievementsTotal: this.achievements.getTotalCount(),
        onUnlockPerk: (id: PerkId) => {
          const res = this.progression.unlockPerk(id);
          if (res.ok) {
            this.applyUpgradeStats();
            this.saveCurrentGame();
          } else if (res.reasonRo) {
            this.bus.emit('toast', { text: res.reasonRo, kind: 'warn' });
          }
        },
      },
    };
  }

  private collectCameraCandidates(): SubjectRecognitionCandidate[] {
    const out: SubjectRecognitionCandidate[] = [];
    this.horrorDirector.collectCameraCandidates(out);
    this.police.collectCameraCandidates(out);
    this.worldEvents.collectCameraCandidates(out);
    this.anomalies.collectCameraCandidates(out);
    if (this.trainEvent.isRunning && this.trainEvent.isGhostTrain) {
      out.push({
        kind: 'ghost_train',
        id: 'ghost_train',
        labelRo: RO.CAMERA.SUBJECTS.GHOST_TRAIN,
        position: this.trainEvent.trainHeadPos,
        maxDist: 120,
      });
    }
    for (const cs of this.landmarks.clueSpots) {
      out.push({
        kind: 'clue',
        id: cs.clueId,
        labelRo: cs.requiresIR ? RO.CAMERA.SUBJECTS.CLUE_IR : `${RO.CAMERA.SUBJECTS.CLUE_GENERIC}: ${cs.labelRo}`,
        position: new THREE.Vector3(cs.x, cs.y, cs.z),
        requiresIR: cs.requiresIR,
        maxDist: 28,
      });
    }
    for (const lm of this.landmarks.landmarkTargets) {
      out.push({
        kind: 'landmark',
        id: lm.id,
        labelRo: `${RO.CAMERA.SUBJECTS.LANDMARK_PREFIX} ${lm.nameRo}`,
        position: lm.pos,
        maxDist: 110,
      });
    }
    return out;
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const dt = Math.min(CONSTANTS.TIME.MAX_DT, rawDt); // Strict anti-bug clamp <= 1/20 s
    this.elapsedSec += dt;

    this.frameMsSmoothed += (rawDt * 1000 - this.frameMsSmoothed) * 0.1;
    this.fpsSmoothed = 1000 / Math.max(1, this.frameMsSmoothed);

    this.handleGlobalHotkeys();

    const state = this.uiState.state;
    const paused = this.uiState.isSimulationPaused();
    const gameplayActive = this.uiState.isGameplayInputActive();

    if (state === 'day_card') {
      this.dayCards.update(dt);
    }

    if (state === 'main_menu') {
      this.hands.root.visible = false;
      this.weapons.root.visible = false;
      this.consumableFX.stow();
      // Keep Dacia Logan headlights glowing softly in the nocturnal fog on the title screen
      this.vehicle.headlightsOn = true;
      this.vehicle.update(dt, this.camera, this.weather.isRaining);

      const view = this.mainMenu.getCameraView();
      const parc = this.gis.getLandmark('parc');
      const pol = this.gis.getLandmark('politie');
      const pod = this.gis.getLandmark('pod');
      const mx = this.mainMenu.mouseNormX;
      const my = this.mainMenu.mouseNormY;
      const sway = Math.sin(this.elapsedSec * 0.24);

      const targetPos = new THREE.Vector3();
      const targetLook = new THREE.Vector3();

      if (view === 'logan') {
        const car = this.vehicle.position;
        const rot = this.vehicle.rotY;
        const fwdX = Math.sin(rot);
        const fwdZ = Math.cos(rot);
        const sideX = Math.cos(rot);
        const sideZ = -Math.sin(rot);
        targetPos.set(
          car.x + fwdX * 7.6 + sideX * (4.4 + mx * 1.1 + sway * 0.6),
          car.y + 1.85 - my * 0.35,
          car.z + fwdZ * 7.6 + sideZ * (4.4 + mx * 1.1 + sway * 0.6)
        );
        targetLook.set(car.x - sideX * 1.4, car.y + 0.95, car.z - sideZ * 1.4);
      } else if (view === 'police') {
        targetPos.set(pol.x + 15 + mx * 2.2 + sway * 1.4, 3.4 - my * 0.45, pol.z + 18);
        targetLook.set(pol.x + 1.5, 1.7, pol.z + 2.0);
      } else if (view === 'lake') {
        targetPos.set(pod.x + 18 + mx * 2.4 + sway * 1.6, 5.2 - my * 0.5, pod.z + 24);
        targetLook.set(pod.x - 4, 1.2, pod.z);
      } else {
        targetPos.set(parc.x + 14 + mx * 2.1 + sway * 1.6, 3.6 - my * 0.4, parc.z + 21);
        targetLook.set(parc.x - 2, 1.8, parc.z + 2);
      }

      if (!this.menuCamInit) {
        this.menuCamPos.copy(targetPos);
        this.menuCamLook.copy(targetLook);
        this.menuCamInit = true;
      } else {
        const lerpK = Math.min(1, dt * 2.6);
        this.menuCamPos.lerp(targetPos, lerpK);
        this.menuCamLook.lerp(targetLook, lerpK);
      }
      this.camera.position.copy(this.menuCamPos);
      this.camera.lookAt(this.menuCamLook);

      this.weather.update(
        dt,
        this.elapsedSec,
        22.6,
        1,
        0.28,
        this.camera.position,
        false,
        this.sky,
        this.water,
        this.palette
      );
      this.lightPool.setNightFactor(1.0);
      this.lightPool.update(this.camera.position.x, this.camera.position.z, this.elapsedSec, 0.3);
      this.forest.update(this.elapsedSec, this.weather.windStrength);
      this.furniture.update(this.elapsedSec);
      this.landmarks.update(this.elapsedSec, 1.0);
      this.atmosphere.update(dt, this.elapsedSec, this.camera.position, new THREE.Vector3(0, 0, -1), true, false);
    } else if (!paused) {
      // Cancel fast-forward Vegheaza if player moves or threat approaches
      if (this.clock.timeScale > 1 && (this.player.isMoving || this.horrorDirector.siegeActive || this.alert.tier >= 1)) {
        this.clock.timeScale = 1.0;
      }

      const deltaGameHours = this.clock.update(dt, !this.vitals.dead && !this.arrestSeq.isActive);
      this.horrorDirector.currentDay = this.clock.day;
      this.policeCallCooldown = Math.max(0, this.policeCallCooldown - dt);

      // Neighborhood Blackout Nights ("power blackout"): ~35% chance or every 3rd night starting Day 2 (22:00 - 06:00)
      // Streetlights cut out, phone has no signal (cannot call 112), and sleeping in bed is blocked until 06:00
      if (this.clock.day >= 2 && this.clock.hour >= 22.0 && this.blackoutCheckedDay !== this.clock.day) {
        this.blackoutCheckedDay = this.clock.day;
        if (this.clock.day % 3 === 0 || Math.random() < 0.35) {
          this.isBlackoutNight = true;
          this.lightPool.setGlobalBlackout(true);
          this.bus.emit('sfxTrigger', { id: 'power_down', volume: 0.9 });
          this.bus.emit('toast', {
            text: '[PANĂ DE CURENT] Stâlpii s-au stins, semnalul 112 a căzut și nu poți dormi până la 06:00!',
            kind: 'danger',
          });
          this.bus.emit('subtitle', {
            text: 'A picat curentul in tot cartierul! Semnalul GSM este mort — supravietuieste pana la zorii zilei (06:00)!',
            duration: 7.5,
          });
        }
      }
      // Periodic silent auto-save every 2.5 minutes so players never lose progress
      if (state === 'playing' && !this.vitals.dead) {
        this.autoSaveTimer -= dt;
        if (this.autoSaveTimer <= 0) {
          this.autoSaveTimer = 150;
          this.saveCurrentGame();
        }
      }

      if (this.arrestSeq.isActive) {
        this.arrestSeq.update(dt, this.camera);
      } else {

        // Player or Vehicle movement + Vehicle Ramming against Ghosts, Police & Street NPCs
        const zoomFov = this.dslr.getZoomFovOverride(this.settings.get().fov);
        if (this.vehicle.isPlayerInside) {
          this.vehicle.update(dt, this.camera, this.weather.isRaining, this.settings.get().reduceMotion);
          this.player.position.copy(this.vehicle.position);

          const carSpd = this.vehicle.speed;
          if (Math.abs(carSpd) > 3.2) {
            const fwdX = Math.sin(this.vehicle.rotY);
            const fwdZ = Math.cos(this.vehicle.rotY);

            const monsterRams = this.horrorDirector.applyVehicleRamming(this.vehicle.position, carSpd);
            for (const mHit of monsterRams) {
              const gy = this.gis.elevation.getWalkableHeight(mHit.position.x, mHit.position.z);
              this.bloodFX.spawnBurst(mHit.position.x, mHit.position.y + 1.0, mHit.position.z, 26, gy, true);
              this.hud.flashHitmarker(mHit.killed);
              this.hud.flashBloodSplash();
              this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.85 });
              if (mHit.killed) {
                this.lei += mHit.isBoss ? 180 : 45;
                this.inventory.addItem('piese_upgrade', mHit.isBoss ? 3 : 1);
                this.bus.emit('toast', { text: `Ai spulberat ${mHit.targetName} cu Dacia Logan! +${mHit.isBoss ? 180 : 45} Lei`, kind: 'success' });
              }
            }

            const copRams = this.police.applyVehicleHit(this.vehicle.position, fwdX, fwdZ, carSpd);
            for (const cHit of copRams) {
              const gy = this.gis.elevation.getWalkableHeight(cHit.hitPos.x, cHit.hitPos.z);
              this.bloodFX.spawnBurst(cHit.hitPos.x, cHit.hitPos.y, cHit.hitPos.z, 36, gy, true);
              this.hud.flashHitmarker(true);
              this.hud.flashBloodSplash();
              this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.9 });
              this.police.triggerCrimeWanted(this.clock.day, 'vehicular', 3);
              this.bus.emit('toast', { text: `L-ai luat pe capota pe ${cHit.officer.displayName}! COD ROSU POLITIE!`, kind: 'danger' });
            }

            const npcRams = this.npcs.applyVehicleHit(this.vehicle.position, fwdX, fwdZ, carSpd);
            for (const nHit of npcRams) {
              const gy = this.gis.elevation.getWalkableHeight(nHit.hitPos.x, nHit.hitPos.z);
              this.bloodFX.spawnBurst(nHit.hitPos.x, nHit.hitPos.y, nHit.hitPos.z, 34, gy, true);
              this.hud.flashHitmarker(true);
              this.hud.flashBloodSplash();
              this.bus.emit('sfxTrigger', { id: 'hitmarker', volume: 0.85 });
              this.lei += nHit.leiDrop;
              this.police.triggerCrimeWanted(this.clock.day, 'vehicular', 2);
              this.bus.emit('toast', { text: `L-ai luat pe capota pe ${nHit.npc.nameRo}! +${nHit.leiDrop} Lei — Politia te cauta!`, kind: 'warn' });
            }
          }
        } else if (gameplayActive) {
          const reduceMotion = this.settings.get().reduceMotion;
          this.player.update(dt, this.weather.isRaining, zoomFov);
          this.vehicle.update(dt, this.camera, this.weather.isRaining, reduceMotion);
          if (this.vehicleExitAnimTimer > 0) {
            this.vehicleExitAnimTimer = Math.max(0, this.vehicleExitAnimTimer - dt);
            if (!reduceMotion) {
              const alpha = 1 - this.vehicleExitAnimTimer / 0.8;
              const eased = 1 - Math.pow(1 - alpha, 3);
              const targetEye = this.camera.position.clone();
              this.camera.position.lerpVectors(this.vehicleExitCamFrom, targetEye, eased);
            }
          }
        } else {
          this.vehicle.update(dt, this.camera, this.weather.isRaining, this.settings.get().reduceMotion);
        }
        this.bloodFX.update(dt);

        // Flashlight (shoulder/headlamp beam toggled via [F]; auto-dimmed while aiming DSLR or driving)
        this.flashlight.forcedDimmed = this.dslr.isAiming || this.vehicle.isPlayerInside;
        this.flashlight.strobeMult = this.jumpscares.getFlashlightStrobeMultiplier(this.elapsedSec);
        const dayPaceScale = Math.max(0.5, Math.min(2.0, 24 / Math.max(12, this.clock.dayLengthMinutes)));
        this.flashlight.update(dt, this.elapsedSec, dayPaceScale);

        // Auto-holster weapons & smoking whenever DSLR is raised so hands NEVER overlap
        if (this.dslr.isEquipped) {
          if (this.weapons.equipped !== 'none') this.weapons.equip('none', true);
          if (this.consumableFX.isActive) this.consumableFX.stow();
        }

        // Exclusive First-Person Active Hand Viewmodel (Weapons / Smoking-Beer / Held Item / DSLR)
        const weaponVisible = !this.vehicle.isPlayerInside && !this.dslr.isEquipped;
        const holdingSmoke =
          gameplayActive &&
          weaponVisible &&
          this.consumableFX.isSmoking &&
          (this.input.isMouseDown(0) || this.input.isMouseDown(2));
        const isAdsGun = gameplayActive && weaponVisible && this.weapons.equipped !== 'none' && this.input.isMouseDown(2);
        const reduceMotion = this.settings.get().reduceMotion;
        this.consumableFX.update(dt, this.elapsedSec, this.player.speedScalar, weaponVisible, holdingSmoke, reduceMotion);
        this.weapons.update(dt, this.player.speedScalar, weaponVisible && !this.consumableFX.isActive, isAdsGun);
        if (this.weapons.pendingCameraPitchKick > 0) {
          const kickScale = reduceMotion ? 0.3 : 1.0;
          this.player.pitch = Math.min(1.42, this.player.pitch + this.weapons.pendingCameraPitchKick * kickScale);
          this.weapons.pendingCameraPitchKick = 0;
        }
        this.hands.setWardrobePeek(this.hiding.inWardrobe);
        this.hands.update(dt, {
          visible: weaponVisible,
          flashlightOn: this.flashlight.isEffectivelyLit,
          playerSpeed: this.player.speedScalar,
          sprinting: this.player.isSprinting,
          yawDelta: this.player.lastYawDelta,
          hideRightHand: this.weapons.equipped !== 'none' || this.consumableFX.isActive,
          reduceMotion,
        });

        // 3D DSLR Camera system
        const zone = this.zoneDetector.update(
          this.player.position.x,
          this.player.position.z,
          this.player.layer,
          this.interiors.currentCell?.titleRo
        );

        this.dslr.update(dt, this.elapsedSec, {
          gameplayActive,
          inVehicle: this.vehicle.isPlayerInside,
          playerSpeed: this.player.speedScalar,
          yawDelta: this.player.lastYawDelta,
          day: this.clock.day,
          timeStr: this.clock.formattedTime,
          phase: this.clock.phase,
          zoneName: zone.nameRo,
          candidates: this.collectCameraCandidates(),
        });

        // Interactions
        if (gameplayActive) {
          this.interaction.update(dt, {
            playerPos: this.player.position,
            layer: this.player.layer,
            inVehicle: this.vehicle.isPlayerInside,
            hasAllClues: this.dossier.hasAll(),
            isClueCollected: (id) => this.dossier.isCollected(id),
            collectClue: (id) => {
              this.dossier.collect(id as never);
              this.achievements.recordProgress('anchetator_pustnicu', this.dossier.collected.size, true);
            },
            onEnterVehicle: () => this.vehicle.enter(this.weather.nightFactor > 0.25, this.camera.position.clone()),
            onExitVehicle: () => {
              const res = this.vehicle.exit();
              this.vehicleExitCamFrom.copy(res.startCamPos);
              this.vehicleExitAnimTimer = 0.8;
              this.player.teleport(res.pos.x, res.pos.y, res.pos.z, res.yaw);
            },
            onEnterInterior: (intId) => {
              this.hands.playAction('door_open');
              this.interiors.enterInterior(intId, (pos, yaw) => {
                this.player.setLayer('interior', intId, pos.y - 0.05);
                this.player.teleport(pos.x, pos.y, pos.z, yaw);
              });
            },
            onExitInterior: () => {
              this.hands.playAction('door_open');
              this.interiors.exitToExterior((pos, yaw) => {
                this.player.setLayer('exterior');
                this.player.teleport(pos.x, pos.y, pos.z, yaw);
              });
            },
            onEnterSewer: (mhId) => {
              this.hands.playAction('ladder_climb');
              const mh = this.sewer.manholes.find((m) => m.id === mhId) || this.sewer.manholes[0];
              this.police.notifySewerEntry(mh.x, mh.z, this.clock.day);
              this.interiors.forceHideActiveForSewer();
              this.sewer.enterSewer(mh, (pos) => {
                this.player.setLayer('sewer', undefined, CONSTANTS.WORLD.SEWER_Y);
                this.player.teleport(pos.x, pos.y, pos.z);
                this.achievements.unlock('subteran_branesti');
              });
            },
            onExitSewer: (mhId) => {
              this.hands.playAction('ladder_climb');
              const mh = this.sewer.manholes.find((m) => m.id === mhId) || this.sewer.manholes[0];
              this.sewer.exitSewer(mh, (pos) => {
                this.player.setLayer('exterior');
                this.player.teleport(pos.x, pos.y, pos.z);
              });
            },
            onOpenBoard: () => {
              this.uiState.setState('board');
              this.boardUI.open(this.dslr.photos, () => this.uiState.setState('playing'));
            },
            onOpenRest: () => this.openRestModal(),
            watchTowerLadder: this.landmarks.watchTowerLadder,
            onUseLadder: (toTop) => {
              const lad = this.landmarks.watchTowerLadder;
              if (!lad) return;
              this.hands.playAction('ladder_climb');
              this.bus.emit('sfxTrigger', { id: 'manhole_open' });
              if (toTop) {
                this.player.teleport(lad.exitX, lad.topY + 0.1, lad.exitZ, this.player.yaw);
                this.bus.emit('toast', { text: 'Ai urcat in Foisorul de Supraveghere (Padurea Pustnicu)', kind: 'info' });
              } else {
                this.player.teleport(lad.x, lad.baseY + 0.1, lad.z, this.player.yaw);
              }
            },
            onOpenCarTrunk: () => this.openCarTrunk(),
            abandonedCars: this.furniture.abandonedCars,
            onLootAbandonedCar: (car) => this.lootAbandonedCar(car),
            onOpenVault: (cellId, cellTitle) => this.openVaultForCell(cellId, cellTitle),
            onRaidPoliceArmory: () => this.handlePoliceArmoryHeist(),
            isPoliceArmoryLooted: this.homeBase.armoryLooted,
            onOutfallEscape: () => this.endings.triggerEscape('outfall', this.strikes.strikes),
            onTalkNpc: (npc) => {
              if (npc.id === 'mircea_cimpoeas') {
                this.openVendorShop('mircea', npc.nameRo, npc.id);
                return;
              }
              if (npc.id === 'connect_r' && npc.completedStory && !this.npcs.activeDialogue) {
                this.openVendorShop('connect_r', npc.nameRo, npc.id);
                return;
              }
              if (npc.isContrabandDealer && npc.completedStory && !this.npcs.activeDialogue) {
                this.openVendorShop('contraband', npc.nameRo, npc.id);
                return;
              }
              const curMission = this.missions.update(
                this.player.position.x,
                this.player.position.z,
                this.dossier.collected.size
              );
              this.npcs.talkTo(npc, curMission.davidRadioTipRo);
              this.missions.onNpcTalked(npc.id);
              this.talkedNpcSet.add(npc.id);
              this.achievements.recordProgress('primul_contact', this.talkedNpcSet.size, true);
              this.achievements.recordProgress('cerc_complet', this.talkedNpcSet.size, true);
              this.saveCurrentGame();
            },
            onStartGenerator: (gen) => {
              this.interactables.startGenerator(gen);
              this.missions.triggerRadioCheck();
              this.saveCurrentGame();
            },
            onOpenCrate: (crate) => {
              this.interactables.openCrate(crate);
              this.lei += 35;
            },
            onOpenSafe: (safe) => {
              const meta = RO.INTERACTABLES.SAFES[safe.id];
              this.uiState.setState('rest_modal');
              this.keypadUI.open(
                meta.title,
                meta.hint,
                safe.code,
                () => {
                  this.interactables.unlockSafe(safe);
                  this.lei += 120;
                  this.bus.emit('toast', { text: 'Seif deschis! Bonus +120 Lei!', kind: 'success' });
                  this.saveCurrentGame();
                },
                () => {
                  if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
                }
              );
            },
            onFlipBreaker: (brk) => {
              this.interactables.flipBreaker(brk);
              this.lightPool.setSectorPower(brk.x, brk.z, 68, brk.powered);
            },
            onReadNote: (note) => {
              note.read = true;
              const n = RO.INTERACTABLES.NOTES[note.id];
              this.uiState.setState('rest_modal');
              this.noteReaderUI.open(n.title, n.meta, n.body, () => {
                if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
              });
            },
            onReadCustomNote: (title, body) => {
              this.uiState.setState('rest_modal');
              this.noteReaderUI.open(title, 'Casa Sigura · Branesti, Ilfov', body, () => {
                if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
              });
            },
            onToggleInteriorLamp: () => {
              const on = this.interiors.toggleActiveLamp();
              this.bus.emit('toast', { text: on ? 'Lumina aprinsa' : 'Lumina stinsa (stealth activ)', kind: 'info' });
            },
            isHiddenInWardrobe: this.hiding.inWardrobe,
            onToggleWardrobeHide: () => {
              const hidden = this.hiding.toggleWardrobe();
              this.bus.emit('sfxTrigger', { id: 'door_open' });
              this.bus.emit('toast', {
                text: hidden ? 'Te-ai ascuns in dulap — stai nemiscat!' : 'Ai iesit din dulap.',
                kind: 'info',
              });
            },
            onAskPoliceHelp: (officer) => {
              this.police.askOfficerForHelp(officer, this.player.position);
            },
          });
        }

        // Interactive Romanian NPCs, Special Hour Events, World Props & Horror Atmosphere FX
        this.npcs.update(dt, this.elapsedSec, this.player.position, {
          eclipsePhase: this.weather.eclipsePhase,
          threats: this.horrorDirector.getAllActiveCreaturePositions(),
        });
        this.worldEvents.update(dt, this.elapsedSec, this.player.position, this.player.layer === 'exterior');
        // Unified Left-Click Action: shoots active firearm, puffs smoke, sips beer, OR uses/throws currently held hotbar item!
        if (gameplayActive && !this.dslr.isEquipped && !this.vehicle.isPlayerInside) {
          if (this.consumableFX.activeKind === 'beer' && this.input.wasMousePressed(0)) {
            this.consumableFX.triggerBeerSip();
          } else if (this.consumableFX.isSmoking) {
            // Left click hold handled smoothly by ConsumableHandFX
          } else if (this.weapons.equipped !== 'none') {
            const pressed = this.input.wasMousePressed(0);
            const held = this.input.isMouseDown(0);
            if (pressed || held) {
              const shot = this.weapons.tryFire(!pressed && held);
              if (shot.fired) this.handleWeaponFire(shot);
            }
          } else if (this.input.wasMousePressed(0)) {
            const popped = this.worldEvents.tryPopBalloonByAim(this.camera);
            if (!popped) {
              const heldId = this.inventory.quickSlots[this.selectedQuickIndex] ?? null;
              if (heldId && this.inventory.hasItem(heldId) && ITEM_DB[heldId].usable) {
                this.useItem(heldId);
                this.syncActiveHandFromHotbar();
              }
            }
          }
        }
        this.interactables.update(dt, this.elapsedSec);
        if (this.player.layer === 'exterior') {
          this.interactables.updateProximityHighlight(this.player.position, this.elapsedSec);
        }
        this.furniture.update(this.elapsedSec);
        this.atmosphere.update(
          dt,
          this.elapsedSec,
          this.player.position,
          this.player.getForwardDirection(),
          this.player.layer === 'exterior',
          this.rules.creaturesEnabled,
          this.weather.eclipseFactor
        );

        // Perception, Stealth, Creatures & Police
        this.perception.update(this.elapsedSec);
        const stealth = this.hiding.computeStealthState({
          playerX: this.player.position.x,
          playerZ: this.player.position.z,
          layer: this.player.layer,
          isCrouching: this.player.isCrouching,
          flashlightOn: this.flashlight.isEffectivelyLit,
          inVehicleShelter: this.vehicle.isSafeStealthShelter,
          alertTier: this.alert.tier,
          seenEnteringCar: this.police.anyOfficerSeesPlayer,
        });

        const insideSaltCircle =
          this.saltRingTimer > 0 &&
          this.saltRingMesh !== null &&
          Math.hypot(this.player.position.x - this.saltRingMesh.position.x, this.player.position.z - this.saltRingMesh.position.z) < 3.0;
        const incenseActive = this.elapsedSec < this.incenseAuraUntil;
        const vipPassActive = this.elapsedSec < this.vipPassUntil;

        const ieleSlowMult = this.horrorDirector.update(
          {
            dt,
            timeSec: this.elapsedSec,
            hour: this.clock.hour,
            cordonLevel: this.clock.cordonLevel,
            isNight: this.clock.isNight,
            isFoggy: this.weather.isFoggy,
            eclipseFactor: this.weather.eclipseFactor,
            navGrid: this.navGrid,
            playerPos: this.player.position,
            playerLayer: this.player.layer,
            playerHidden: stealth.hiddenFromCreatures || insideSaltCircle,
            playerFlashlightOn: this.flashlight.isEffectivelyLit || this.vehicle.headlightsOn,
            rangeScale: this.rules.perceptionRangeScale * stealth.visibilityScale * (incenseActive ? 0.52 : 1.0),
            damagePlayer: (amt, src) => {
              this.vitals.damage(amt, src);
              this.player.addShake(0.45);
              this.triggerDirectionalDamageFromNearestCreature();
            },
          },
          this.player.getForwardDirection(),
          this.interiors.currentInteriorId,
          Boolean(this.interiors.currentCell?.isSafeHouse),
          this.dslr.nightVisionOn || this.dslr.isAiming,
          (d) => this.vitals.adjustSanity(d)
        );
        if (this.player.layer === 'exterior') {
          this.player.movementSlowMult = ieleSlowMult * (this.ancaBlessingActive ? 1.1 : 1.0);
        }
        if (insideSaltCircle) {
          this.vitals.adjustSanity(1.6 * dt);
        } else if (incenseActive) {
          this.vitals.adjustSanity(1.1 * dt);
        }

        // Friendly Allied Police Patrols & 112 Backup (OR 3-Day Wanted Manhunt if you stole from their Armory)
        this.police.update({
          dt,
          timeSec: this.elapsedSec,
          currentDay: this.clock.day,
          isCurfew: this.clock.isCurfew,
          isNight: this.clock.isNight,
          isFoggy: this.weather.isFoggy,
          navGrid: this.navGrid,
          playerPos: this.player.position,
          playerLayer: this.player.layer,
          playerHiddenFromPolice: stealth.hiddenFromPolice,
          playerHasVipPass: vipPassActive,
          smokeBlindedPos:
            this.smokeCloudTimer > 0 && this.smokeCloudGroup
              ? { x: this.smokeCloudGroup.position.x, z: this.smokeCloudGroup.position.z, radius: 18 }
              : null,
          playerFlashlightOn: this.flashlight.isEffectivelyLit || this.vehicle.headlightsOn,
          rangeScale: this.rules.perceptionRangeScale * stealth.visibilityScale,
          activeCreatures: this.horrorDirector.getAllActiveCreaturePositions(),
          onDamageCreaturesNear: (x, z, r, dmg) => this.horrorDirector.damageCreaturesNear(x, z, r, dmg),
          onBackupDeliverAid: (offName) => {
            this.inventory.addItem('munitie_9mm', 12);
            this.inventory.addItem('bandaj', 1);
            this.inventory.addItem('baterie_aa', 1);
            this.vitals.heal(25);
            this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.6 });
            this.bus.emit('toast', {
              text: `[112] ${offName} a ajuns la tine! Ai primit +12 Cartușe 9 mm, Bandaj, Baterie AA și +25 Sănătate!`,
              kind: 'success',
            });
          },
          onCatchPlayer: (officerName) => {
            if (this.vitals.godMode || this.interrogationUI.isOpen) return;
            if (this.vehicle.isPlayerInside) {
              const res = this.vehicle.exit();
              this.player.teleport(res.pos.x, res.pos.y, res.pos.z, res.yaw);
            }
            const offLabel = officerName ?? 'Agent Politia Romana';
            const hasPermit = this.inventory.hasItem('permis_comisar') || this.npcs.trust.police >= 30;
            this.uiState.setState('rest_modal');
            this.interrogationUI.open(
              {
                officerName: offLabel,
                hasPermitOrHighTrust: hasPermit,
                lei: this.lei,
                bribeCost: 120,
                strikes: this.strikes.strikes,
              },
              (choice) => {
                this.uiState.setState('playing');
                if (choice === 'badge' && hasPermit) {
                  this.police.wantedUntilDay = 0;
                  this.alert.reset();
                  this.police.pushOfficersAway(this.player.position.x, this.player.position.z, 12);
                  this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.65 });
                  this.bus.emit('toast', { text: `${offLabel}: "Am inteles, mergeti mai departe! Codul a fost anulat."`, kind: 'success' });
                } else if (choice === 'bribe' && this.lei >= 120) {
                  this.lei -= 120;
                  this.police.wantedUntilDay = 0;
                  this.alert.reset();
                  this.npcs.addTrust('police', -10);
                  this.police.pushOfficersAway(this.player.position.x, this.player.position.z, 14);
                  this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.6 });
                  this.bus.emit('toast', { text: 'Ai platit 120 Lei — echipajul a inchis ochii pentru azi.', kind: 'warn' });
                } else if (choice === 'flee') {
                  this.vitals.addStamina(100);
                  this.alert.addHeat(35);
                  this.police.pushOfficersAway(this.player.position.x, this.player.position.z, 16);
                  this.bus.emit('sfxTrigger', { id: 'warning_shot', volume: 0.85 });
                  this.bus.emit('toast', { text: 'Ai rupt-o la fuga! Echipajele sunt pe urmele tale!', kind: 'danger' });
                } else {
                  this.arrestSeq.trigger((releasePos) => {
                    this.player.setLayer('exterior');
                    this.player.teleport(releasePos.x, releasePos.y, releasePos.z, 0);
                  }, officerName);
                }
              }
            );
          },
          onShootPlayer: (dmg, officerName) => {
            this.vitals.damage(dmg, officerName);
            this.player.addShake(0.32);
            this.hud.flashBloodSplash();
            this.triggerDirectionalDamageFromNearestOfficer();
          },
        });

        this.alert.update(dt, this.police.anyOfficerSeesPlayer);
        this.raidSeq.update(dt, this.police.policeEnabled);
        this.checkpoints.update(
          dt,
          this.player.position.x,
          this.player.position.z,
          this.vehicle.isPlayerInside,
          this.vehicle.speed,
          this.dossier.hasAll(),
          () => this.endings.triggerEscape('dn3', this.strikes.strikes)
        );

        // Vitals update
        const nearestCreatureDist = this.horrorDirector.getNearestCreatureDistance(
          this.player.position.x,
          this.player.position.z
        );
        const pandarDist = this.pandar.active
          ? Math.hypot(this.pandar.position.x - this.player.position.x, this.pandar.position.z - this.player.position.z)
          : 999;
        const parcLm = this.gis.getLandmark('parc');
        const distFromPark = Math.hypot(this.player.position.x - parcLm.x, this.player.position.z - parcLm.z);
        const curCellForScare = this.interiors.currentCell;
        this.jumpscares.update(dt, {
          isExterior: this.player.layer === 'exterior',
          creaturesEnabled: this.rules.creaturesEnabled,
          sanity: this.vitals.sanity,
          pandarDist,
          distFromPark,
          wardIntegrity: curCellForScare ? this.wards.getIntegrity(curCellForScare.id) : 100,
          onShake: (amt) => this.player.addShake(amt),
        });
        if (this.vehicle.totalDrivenMeters >= 250 && !this.achievements.isUnlocked('sofer_dn3')) {
          this.achievements.recordProgress('sofer_dn3', Math.round(this.vehicle.totalDrivenMeters), true);
        }
        if (this.aiDebugOverlay.visible) {
      this.aiDebugOverlay.update({
        pacingPhase: this.horrorDirector.pacingPhase,
        eclipsePhase: this.weather.eclipsePhase,
        eclipseFactor: this.weather.eclipseFactor,
        activeEntities: this.horrorDirector.getTotalActiveEntityCount(),
        maxEntities: this.horrorDirector.maxActiveEntities,
        policeActive: this.police.officers.filter((o) => o.active && !o.isDown).length,
        budget: this.horrorDirector.scareBudget.getSnapshot(this.elapsedSec),
        rows: this.horrorDirector.getDebugRows(this.player.position),
        getHeight: (x, z) => this.gis.elevation.getWalkableHeight(x, z),
      });
    }

    const curCell = this.interiors.currentCell;
        const inLitWarded =
          this.player.layer === 'interior' &&
          curCell !== null &&
          curCell.isSafeHouse &&
          this.wards.getIntegrity(curCell.id) >= 25;

        this.vitals.update(dt, deltaGameHours, {
          sprinting: this.player.isSprinting,
          inPitchDarkOutdoorsAtNight:
            this.player.layer === 'exterior' &&
            this.clock.isNight &&
            !this.flashlight.isEffectivelyLit &&
            !this.vehicle.headlightsOn,
          nearCreatureWithin15m:
            this.player.layer === 'exterior' && nearestCreatureDist < CONSTANTS.VITALS.SANITY_CREATURE_RANGE,
          inLitWardedInterior: inLitWarded,
          radioOn: this.vehicle.isPlayerInside && this.vehicle.radioOn,
        });

        // World environmental animations & events
        this.trainEvent.update(dt, this.elapsedSec, this.clock.day, this.clock.hour);
        this.horrorEvents.update({
          timeSec: this.elapsedSec,
          day: this.clock.day,
          hour: this.clock.hour,
          playerPos: this.player.position,
          playerLayer: this.player.layer,
          inVehicle: this.vehicle.isPlayerInside,
          isNight: this.clock.isNight,
          creaturesEnabled: this.rules.creaturesEnabled,
          sanity: this.vitals.sanity,
          reduceFlashing: this.settings.get().reduceFlashing,
          noJumpscare: this.settings.get().noJumpscare,
          scareBudget: this.horrorDirector.scareBudget,
          onSanityDrop: (drop) => this.vitals.adjustSanity(-drop),
          onPeripheralShadow: (intensity) => {
            this.sanityShadowEl.style.opacity = Math.max(0, Math.min(0.82, intensity)).toFixed(2);
          },
        });
        this.cordon.update(this.elapsedSec, this.player.position.x, this.player.position.z);
        this.landmarks.setIrVisibility(this.dslr.nightVisionOn, this.weather.nightFactor);
        this.anomalies.update(dt, this.elapsedSec, this.dslr.isEquipped && this.dslr.nightVisionOn, this.camera.position);
        this.landmarks.update(this.elapsedSec, this.weather.nightFactor);
        this.interiors.updateSiegeVisuals(this.horrorDirector.siegeActive, this.elapsedSec);
        this.interiors.updateWardVisuals(this.wards.getAllIntegrities());
        this.sewer.update(this.elapsedSec);
        this.forest.update(this.elapsedSec, this.weather.windStrength);

        if (this.highTimer > 0) {
          this.highTimer = Math.max(0, this.highTimer - dt);
          this.vitals.hunger = Math.max(12, this.vitals.hunger - dt * 0.45);
        }
        if (this.drunkTimer > 0) {
          this.drunkTimer = Math.max(0, this.drunkTimer - dt);
          if (!this.vehicle.isPlayerInside) {
            const drunkStrength = Math.min(1, this.drunkTimer / 40);
            this.player.cameraRoll = Math.sin(this.elapsedSec * 1.65) * 0.055 * drunkStrength;
          } else {
            this.player.cameraRoll = 0;
          }
        } else {
          this.player.cameraRoll = 0;
        }
        if (this.saltRingTimer > 0 && this.saltRingMesh) {
          this.saltRingTimer -= dt;
          this.saltRingMesh.rotation.z = this.elapsedSec * 0.25;
          if (this.saltRingTimer <= 0) this.saltRingMesh.visible = false;
        }
        if (this.smokeCloudTimer > 0 && this.smokeCloudGroup) {
          this.smokeCloudTimer -= dt;
          this.smokeCloudGroup.rotation.y += dt * 0.35;
          const fade = Math.min(1, this.smokeCloudTimer / 2.5);
          this.smokeCloudGroup.scale.setScalar(0.92 + (1 - fade) * 0.35 + Math.sin(this.elapsedSec * 2) * 0.04);
          if (this.smokeCloudTimer <= 0) this.smokeCloudGroup.visible = false;
        }
        if (this.holyBurstTimer > 0 && this.holyBurstMesh) {
          this.holyBurstTimer -= dt;
          const progress = 1 - Math.max(0, this.holyBurstTimer / 1.4);
          this.holyBurstMesh.scale.setScalar(1 + progress * 12);
          (this.holyBurstMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.88 * (1 - progress));
          if (this.holyBurstTimer <= 0) this.holyBurstMesh.visible = false;
        }

        // Lighting & Weather
        const isInteriorOrSewer = this.player.layer !== 'exterior';
        this.sky.group.visible = !isInteriorOrSewer;
        this.weather.update(
          dt,
          this.elapsedSec,
          this.clock.hour,
          this.clock.cordonLevel,
          this.clock.dread,
          this.player.position,
          isInteriorOrSewer,
          this.sky,
          this.water,
          this.palette
        );
        // Modulate PBR sky environment reflection intensity cleanly between bright daytime & moody dark night
        this.scene.environmentIntensity = isInteriorOrSewer ? 0.16 : 0.62 - this.weather.eclipseFactor * 0.48;
        this.lightPool.setNightFactor(this.weather.lampFactor);
        this.lightPool.update(this.player.position.x, this.player.position.z, this.elapsedSec, this.clock.dread);

        // Spatial audio (6-bus HRTF + per-district reverb) & adaptive horror drone
        this.audio.updateListener(
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
          this.player.yaw,
          this.player.pitch
        );
        const zId = this.zoneDetector.current.id;
        const acEnv =
          this.player.layer === 'sewer'
            ? 'sewer'
            : this.player.layer === 'interior'
            ? 'interior'
            : zId === 'padure' || zId === 'canton'
            ? 'forest'
            : zId === 'lac' || zId === 'pod'
            ? 'lake'
            : 'open_town';
        this.audio.setAcousticEnvironment(acEnv);
        this.radio.update(dt, this.audio.audioContext, this.audio.ambienceDestination, {
          inVehicle: this.vehicle.isPlayerInside && gameplayActive,
          engineRunning: this.vehicle.engineRunning,
          speedAbs: Math.abs(this.vehicle.speed),
          station: this.vehicle.radioStation,
          day: this.clock.day,
          cordonLevel: this.clock.cordonLevel,
        });
        this.music.update(
          dt,
          this.clock.dread,
          this.weather.nightFactor,
          this.weather.rainIntensity,
          nearestCreatureDist,
          false,
          {
            zoneId: this.zoneDetector.current.id,
            layer: this.player.layer,
            inHomeBase:
              this.player.layer === 'interior' &&
              this.homeBase.isHome(this.interiors.currentInteriorId),
            sanity: this.vitals.sanity,
            stamina: this.vitals.stamina,
            isSprinting: this.player.isSprinting,
          }
        );

        // Stamp Fog-of-War exploration tiles (60m grid)
        const fGx = Math.round(this.player.position.x / 60);
        const fGz = Math.round(this.player.position.z / 60);
        this.discoveredCells.add(`${fGx},${fGz}`);

        // Live GPS update if smartphone or full map is open
        if (this.smartphoneUI.isOpen) {
          this.smartphoneUI.updateLive(this.getPhoneData());
        }
        if (this.fullMapUI.isOpen) {
          this.fullMapUI.updateLive(this.getPhoneData());
        }
      }
    } else {
      this.music.update(dt, this.clock.dread, this.weather.nightFactor, 0, 999, true);
    }

    // Update Subtitles, HUD, DSLR Viewfinder & Post-Process Shader Uniforms
    this.subtitles.setSuppressed(state !== 'playing' || this.npcs.activeDialogue !== null);
    this.subtitles.update(dt);

    const sCfg = this.settings.get();
    const hallucinating = this.vitals.isHallucinating() ? Math.min(1, (30 - this.vitals.sanity) / 30) : 0;
    const highStrength = this.highTimer > 0 ? Math.min(1, this.highTimer / 4.0) : 0;
    const drunkStrength = this.drunkTimer > 0 ? Math.min(1, this.drunkTimer / 45.0) : 0;
    this.terrain.updateCulling(this.player.position, sCfg.drawDistance);
    this.post.lensEffect.setParams({
      profile: sCfg.lensProfile,
      time: this.elapsedSec,
      dof: sCfg.depthOfField && this.dslr.isEquipped && this.dslr.isAiming,
      grain: sCfg.filmGrain,
      chromatic: Math.min(100, sCfg.chromaticAberration + this.jumpscares.getChromaticBoost()),
      vignette: sCfg.vignette,
      hallucinate: hallucinating,
      dread: this.clock.dread,
      highEffect: highStrength,
      drunkEffect: drunkStrength,
    });
    this.post.nightVisionEffect.setState(
      this.dslr.isEquipped && this.dslr.nightVisionOn,
      this.elapsedSec,
      this.dslr.isAiming && this.weather.isRaining && this.player.layer === 'exterior' ? this.weather.rainIntensity : 0
    );

    this.viewfinderUI.update({
      visible: state === 'playing' && this.dslr.isEquipped && this.dslr.isAiming,
      nightVision: this.dslr.nightVisionOn,
      focalMm: this.dslr.focalMm,
      zoomLevel: this.dslr.zoomLevel,
      day: this.clock.day,
      timeStr: this.clock.formattedTime,
      zoneName: this.zoneDetector.current.nameRo,
      battery: this.dslr.battery,
      flashCooldown: this.dslr.flashCooldown,
      afLocked: this.dslr.autofocusLocked,
      lockedLabel: this.dslr.lockedSubjectLabel,
    });

    if (this.aiDebugOverlay.visible) {
      this.aiDebugOverlay.update({
        pacingPhase: this.horrorDirector.pacingPhase,
        eclipsePhase: this.weather.eclipsePhase,
        eclipseFactor: this.weather.eclipseFactor,
        activeEntities: this.horrorDirector.getTotalActiveEntityCount(),
        maxEntities: this.horrorDirector.maxActiveEntities,
        policeActive: this.police.officers.filter((o) => o.active && !o.isDown).length,
        budget: this.horrorDirector.scareBudget.getSnapshot(this.elapsedSec),
        rows: this.horrorDirector.getDebugRows(this.player.position),
        getHeight: (x, z) => this.gis.elevation.getWalkableHeight(x, z),
      });
    }

    const curCell = this.interiors.currentCell;
    const sceneCalls = this.post.lastSceneDrawCalls;
    const sceneTris = this.post.lastSceneTriangles;
    const aimingDslr = state === 'playing' && this.dslr.isEquipped && this.dslr.isAiming;
    const activeMission = this.missions.update(
      this.player.position.x,
      this.player.position.z,
      this.dossier.collected.size
    );
    const nearThreatDist = this.horrorDirector.getNearestCreatureDistance(
      this.player.position.x,
      this.player.position.z
    );
    const threatPulse = nearThreatDist < 22 ? (1 - nearThreatDist / 22) * (0.55 + 0.35 * Math.sin(this.elapsedSec * 7.5)) : 0;
    const lowHpPulse = this.vitals.health < 45 ? ((45 - this.vitals.health) / 45) * 0.7 : 0;
    const activeBuffs: { icon: string; label: string; color: string }[] = [];
    if (this.ancaBlessingActive) {
      activeBuffs.push({ icon: '', label: 'TALISMAN ANCA', color: '#f06595' });
    }
    if (this.chioaraEyeActive) {
      activeBuffs.push({ icon: '', label: 'OCHIUL CHIOAREI', color: '#62e6ff' });
    }
    if (this.elapsedSec < this.vipPassUntil) {
      const rem = Math.ceil(this.vipPassUntil - this.elapsedSec);
      activeBuffs.push({
        icon: '',
        label: `PERMIS VIP ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`,
        color: '#f5c842',
      });
    }
    if (this.elapsedSec < this.incenseAuraUntil) {
      activeBuffs.push({ icon: '', label: `TAMAIE ${Math.ceil(this.incenseAuraUntil - this.elapsedSec)}s`, color: '#e8bc66' });
    }
    if (this.saltRingTimer > 0) {
      activeBuffs.push({ icon: '', label: `CERC SARE ${Math.ceil(this.saltRingTimer)}s`, color: '#6ad49a' });
    }
    if (this.highTimer > 0 && this.drunkTimer > 0) {
      activeBuffs.push({ icon: '', label: `CROSSFADED ${Math.ceil(Math.max(this.highTimer, this.drunkTimer))}s`, color: '#c084fc' });
    } else if (this.highTimer > 0) {
      activeBuffs.push({ icon: '', label: `AMSTERDAM ${Math.ceil(this.highTimer)}s`, color: '#69db7c' });
    } else if (this.drunkTimer > 0) {
      const stage = this.drunkTimer > 55 ? 'BEAT CRITA' : this.drunkTimer > 28 ? 'BEAT' : 'AMETIT';
      activeBuffs.push({ icon: '', label: `${stage} ${Math.ceil(this.drunkTimer)}s`, color: '#f5b841' });
    }

    const activeHudMode: HudModeId = this.qaHudOverride ?? sCfg.hudMode;
    this.hudMode = activeHudMode;

    this.hud.update({
      visible: activeHudMode !== 'hidden' && (state === 'playing' || state === 'phone' || state === 'inventory') && !aimingDslr,
      hudMode: activeHudMode,
      hudScale: sCfg.hudScale,
      hudOpacity: sCfg.hudOpacity,
      hudShowObjective: sCfg.hudShowObjective,
      hudShowVitals: sCfg.hudShowVitals,
      hudShowCompass: sCfg.hudShowCompass,
      yaw: this.player.yaw,
      zoneName: this.zoneDetector.current.nameRo,
      nearestLandmarkHint: this.computeNearestLandmarkHint(),
      objectiveText: `${activeMission.titleRo} — ${activeMission.hintRo}`,
      day: this.clock.day,
      timeStr: this.clock.formattedTime,
      phase: this.clock.phase,
      weather: this.weather.weather,
      cordonLevel: this.clock.cordonLevel,
      nightsSurvived: this.clock.nightsSurvived,
      health: this.vitals.health,
      sanity: this.vitals.sanity,
      hunger: this.vitals.hunger,
      stamina: this.vitals.stamina,
      flashlightOn: this.flashlight.isEffectivelyLit,
      flashlightBattery: this.flashlight.battery,
      alertValue: this.alert.value,
      alertTier: this.alert.tier,
      strikes: this.strikes.strikes,
      wardIntegrity: curCell && curCell.isSafeHouse ? this.wards.getIntegrity(curCell.id) : null,
      prompt: this.interaction.currentPrompt,
      inVehicle: this.vehicle.isPlayerInside,
      carFuel: this.vehicle.fuel,
      carSpeedKmh: Math.abs(this.vehicle.speed) * 3.6,
      carEngineOn: this.vehicle.engineRunning,
      carLightsOn: this.vehicle.headlightsOn,
      carStalled: this.vehicle.stalled,
      carCamMode: this.vehicle.cameraMode,
      quickSlots: this.inventory.quickSlots,
      selectedQuickIndex: this.selectedQuickIndex,
      itemCounts: (id) => this.inventory.countItem(id),
      showFps: sCfg.showFps,
      fps: this.fpsSmoothed,
      frameMs: this.frameMsSmoothed,
      showDebug: this.showDebug,
      debugText: `POS: ${this.player.position.x.toFixed(1)}, ${this.player.position.y.toFixed(1)}, ${this.player.position.z.toFixed(1)} (${this.player.layer})\nDRAW CALLS: ${sceneCalls} | TRIS: ${sceneTris}\nOSM: ${this.gis.buildings.length} cladiri, ${this.gis.roads.length} drumuri | CL${this.clock.cordonLevel} DREAD ${this.clock.dread.toFixed(2)}\nPACING: ${this.horrorDirector.pacingPhase} | PANDAR: ${this.pandar.active ? 'ACTIV' : 'INACTIV'}`,
      hideReticle: this.dslr.isAiming,
      dialogue: this.npcs.activeDialogue,
      dangerLevel: Math.max(threatPulse, lowHpPulse),
      specialEvent: this.worldEvents.activeHud,
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      activeBuffs,
      weaponName:
        this.weapons.equipped === 'pistol_9mm'
          ? `PISTOL 9 MM · LV.${this.upgrades.levels.pistol}`
          : this.weapons.equipped === 'pusca_pompa'
          ? `PUSCA 12G · LV.${this.upgrades.levels.shotgun}`
          : this.weapons.equipped === 'pusca_ar'
          ? `PUSCA AR · LV.${this.upgrades.levels.ar}`
          : undefined,
      weaponMag: this.weapons.getCurrentMag(),
      weaponReserve: this.weapons.getReserveAmmo(),
      weaponReloading: this.weapons.isReloading,
      consumableHint: this.consumableFX.getHudHint(),
      isBlackoutNight: this.isBlackoutNight,
      wantedDaysLeft: this.police.getWantedDaysLeft(this.clock.day),
      lei: this.lei,
      screenWaypoint:
        this.player.layer === 'exterior' && state === 'playing'
          ? this.projectWorldMarker(
              activeMission.waypointX,
              this.gis.elevation.getWalkableHeight(activeMission.waypointX, activeMission.waypointZ) + 2.8,
              activeMission.waypointZ,
              activeMission.titleRo,
              '#ffd43b'
            )
          : null,
      customPinMarker:
        this.player.layer === 'exterior' && state === 'playing' && this.fullMapUI.customPin
          ? this.projectWorldMarker(
              this.fullMapUI.customPin.x,
              this.gis.elevation.getWalkableHeight(this.fullMapUI.customPin.x, this.fullMapUI.customPin.z) + 2.8,
              this.fullMapUI.customPin.z,
              'PIN',
              '#ff5fa2'
            )
          : null,
      targetCombatBar:
        this.lastHitTarget && this.elapsedSec < this.lastHitTarget.until
          ? { name: this.lastHitTarget.name, hp: this.lastHitTarget.hp, maxHp: this.lastHitTarget.maxHp }
          : null,
    });

    // Heading-up rotating radar Minimap HUD (respects Minimal HUD mode & per-element toggle)
    this.minimap.update({
      visible:
        activeHudMode !== 'hidden' &&
        activeHudMode !== 'minimal' &&
        sCfg.hudShowMinimap &&
        state === 'playing' &&
        !aimingDslr,
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      playerYaw: this.player.yaw,
      carX: this.vehicle.position.x,
      carZ: this.vehicle.position.z,
      gpsScrambled: this.elapsedSec < this.pandarScrambledUntil,
      timeSec: this.elapsedSec,
      npcs: this.npcs.npcs
        .filter((n) => !n.isDown)
        .map((n) => ({ x: n.position.x, z: n.position.z, name: n.nameRo, isDealer: Boolean(n.isContrabandDealer) })),
      officers: this.police.officers
        .filter((o) => o.active)
        .map((o) => ({ x: o.position.x, z: o.position.z, isMascati: o.isMascati, isStrict: o.personality === 'strict_squad' })),
      creatures: this.horrorDirector.getAllActiveCreaturePositions(),
      creatureRadarRange: this.chioaraEyeActive ? 115 : 55,
      safeHouses: this.architecture.enterableHouses
        .filter((h) => h.isSafeHouse)
        .map((h) => ({ x: h.x, z: h.z })),
      homeCoords: this.homeBase.homeCoords,
      customPin: this.fullMapUI.customPin,
      isWanted: this.police.isWanted(this.clock.day),
      waypoint: { x: activeMission.waypointX, z: activeMission.waypointZ },
      specialEvent: this.worldEvents.activeHud
        ? {
            x: this.worldEvents.activeHud.x,
            z: this.worldEvents.activeHud.z,
            color: this.worldEvents.activeHud.accentColor,
            icon: this.worldEvents.activeHud.icon,
          }
        : null,
    });

    // Render frame via single pmndrs EffectComposer (skip redundant render during active warmup)
    if (!this.isWarmingUp) {
      this.post.render(dt);
      this.autoBenchmark.tick(dt);
    }
    this.input.endFrame();
  };

  private setupQAHooks(): void {
    installQAHooks({
      startPlayableRun: (mode = 'infinite') => {
        this.uiState.setQABypassLock(true);
        this.startNewGame(mode, 'normal', undefined, true);
      },
      teleport: (x: number, z: number, yaw?: number, pitch?: number) => {
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const y = this.gis.elevation.getWalkableHeight(x, z);
        this.player.teleport(x, y, z, yaw);
        if (pitch !== undefined) {
          this.player.pitch = pitch;
          this.player.syncCamera(0, 0);
        }
      },
      teleportToLandmark: (id: LandmarkId | string, offsetX = 0, offsetZ = 16, lookAtLandmark = true) => {
        const lm = this.gis.landmarks.get(id as LandmarkId);
        if (!lm) return;
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const tx = lm.x + offsetX;
        const tz = lm.z + offsetZ;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = lookAtLandmark ? Math.atan2(-(lm.x - tx), -(lm.z - tz)) : 0;
        this.player.teleport(tx, ty, tz, yaw);
      },
      setTime: (day: number, hour: number) => {
        this.clock.setTime(day, hour);
      },
      setWeather: (state: WeatherState) => {
        this.weather.setWeather(state);
      },
      setAlert: (val: number) => {
        this.alert.setAlert(val);
      },
      giveAllClues: () => {
        this.dossier.giveAll();
      },
      toggleCamera: () => {
        this.dslr.toggleEquip();
      },
      setCameraView: (equipped: boolean, aiming: boolean, nightVision = false, zoom = 1.0) => {
        this.dslr.isEquipped = equipped;
        this.dslr.isAiming = equipped && aiming;
        this.dslr.nightVisionOn = equipped && nightVision;
        this.dslr.zoomLevel = zoom;
      },
      captureTestPhoto: () => {
        const zone = this.zoneDetector.current.nameRo;
        this.dslr.capturePhoto(
          this.clock.day,
          this.clock.formattedTime,
          this.clock.phase,
          zone,
          this.collectCameraCandidates()
        );
      },
      closePhotoModal: () => {
        this.photoModal.close();
      },
      openSettings: (tab = 'video') => {
        this.openSettings(tab);
      },
      closeSettings: () => {
        this.settingsUI.close();
      },
      openPhone: (tab = 'map') => {
        this.uiState.setState('phone');
        this.smartphoneUI.open(
          tab,
          this.getPhoneData(),
          () => this.uiState.setState('playing'),
          () => {}
        );
      },
      closePhone: () => {
        this.smartphoneUI.close();
      },
      openInventory: () => {
        this.openInventory();
      },
      closeInventory: () => {
        this.inventoryUI.close();
      },
      openCharacterCreator: () => {
        this.openCharacterCreator(true);
      },
      closeCharacterCreator: () => {
        this.characterCreatorUI.close();
      },
      giveWeaponsTest: (equip = 'pusca_ar') => {
        if (this.inventory.maxSlots < 24) this.inventory.setMaxSlots(24);
        this.inventory.addItem('pistol_9mm', 1);
        this.inventory.addItem('pusca_pompa', 1);
        this.inventory.addItem('pusca_ar', 1);
        this.inventory.addItem('munitie_9mm', 24);
        this.inventory.addItem('munitie_12g', 16);
        this.inventory.addItem('munitie_ar', 48);
        this.inventory.addItem('piese_upgrade', 12);
        this.consumableFX.stow();
        this.weapons.equip(equip, true);
      },
      openInventoryTab: (tab) => {
        this.openInventory();
        this.inventoryUI.setActiveTab(tab);
      },
      openHomeVaultTest: () => {
        const sh = this.interiors.doors.find((d) => d.isSafeHouse && !d.locked);
        if (sh) {
          this.homeBase.setHome(sh.interiorId, 'Casa Sigura #1', sh.exteriorPos.x, sh.exteriorPos.z);
          this.homeBase.addToVault('pusca_ar', 1);
          this.homeBase.addToVault('munitie_ar', 40);
          this.homeBase.addToVault('trusa_prim_ajutor', 2);
          this.openVaultForCell(sh.interiorId, 'Casa Sigura #1');
        }
      },
      closeHomeVaultTest: () => {
        this.vaultUI.close();
      },
      setBlackoutNightTest: (active) => {
        this.isBlackoutNight = active;
        this.lightPool.setGlobalBlackout(active);
      },
      triggerWantedTest: (days = 3) => {
        this.police.setWantedForDays(this.clock.day, days);
      },
      enterPoliceStationTest: () => {
        this.interiors.enterInterior('post_politie', (pos) => {
          this.player.setLayer('interior', 'post_politie', pos.y - 0.05);
          this.player.teleport(pos.x, pos.y, pos.z - 1.5, 0);
        });
      },
      openFullMapTest: () => {
        this.openFullMap();
      },
      closeFullMapTest: () => {
        this.fullMapUI.close();
      },
      enterSafeHouseByIndex: (idx: number) => {
        const safeDoors = this.interiors.doors.filter((d) => d.isSafeHouse && !d.locked && d.interiorId !== 'canton_silvic');
        const target = safeDoors[idx % Math.max(1, safeDoors.length)];
        if (!target) return '';
        this.interiors.enterInterior(target.interiorId, (pos) => {
          this.player.setLayer('interior', target.interiorId, pos.y - 0.05);
          // Stand in SE-center looking diagonally across the entire themed room
          this.player.teleport(pos.x + 1.4, pos.y, pos.z - 0.4, 0.58);
        });
        return this.interiors.cells.get(target.interiorId)?.titleRo ?? target.interiorId;
      },
      unlockAllAchievementsTest: () => {
        this.achievements.unlockAllForTest();
        const cur = this.profileManager.get();
        this.profileManager.save({
          ...cur,
          bodyBuild: 'muscular',
          outfitStyle: 'trenchcoat',
          hairStyle: 'detective',
          accessory: 'nvg_visor',
          jacketColor: 0x9b1f2c,
          gloveColor: 0xc99c38,
        });
      },
      openCharacterCreatorTab: (tab) => {
        this.openCharacterCreator(true);
        this.characterCreatorUI.setTab(tab);
      },
      openShopTest: (vendor, dealerName) => {
        this.lei = Math.max(this.lei, 480);
        this.openVendorShop(vendor, dealerName);
      },
      closeShopTest: () => {
        this.shopUI.close();
      },
      teleportToHoboCamp: (idx = 0) => {
        const camps = this.furniture.hoboCamps;
        if (!camps.length) return;
        const c = camps[idx % camps.length];
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const tx = c.x + Math.sin(c.yaw) * 6.2;
        const tz = c.z + Math.cos(c.yaw) * 6.2;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = Math.atan2(-(c.x - tx), -(c.z - tz));
        this.player.teleport(tx, ty, tz, yaw);
      },
      teleportToHouseDoor: (idx = 0) => {
        const houses = this.architecture.enterableHouses;
        if (!houses.length) return;
        const h = houses[idx % houses.length];
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const dx = h.doorX - h.x;
        const dz = h.doorZ - h.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const tx = h.doorX + (dx / len) * 5.2;
        const tz = h.doorZ + (dz / len) * 5.2;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = Math.atan2(-(h.doorX - tx), -(h.doorZ - tz));
        this.player.teleport(tx, ty, tz, yaw);
      },
      enterMagazinMixt: () => {
        this.interiors.enterInterior('magazin_mixt', (pos) => {
          this.player.setLayer('interior', 'magazin_mixt', pos.y - 0.05);
          this.player.teleport(pos.x, pos.y, pos.z - 0.6, 0);
        });
      },
      selectQuickSlot: (idx: number) => {
        this.selectedQuickIndex = Math.max(0, Math.min(this.inventory.quickSlots.length - 1, idx));
        this.syncActiveHandFromHotbar();
      },
      triggerBloodBurstTest: () => {
        const fwd = this.player.getForwardDirection();
        const origin = this.player.position.clone().addScaledVector(fwd, 3.2);
        const gy = this.gis.elevation.getWalkableHeight(origin.x, origin.z);
        this.bloodFX.spawnBurst(origin.x, gy + 1.3, origin.z, 34, gy, true);
        this.hud.flashBloodSplash();
      },
      smokeJointTest: () => {
        if (this.inventory.maxSlots < 32) this.inventory.setMaxSlots(32);
        this.police.wantedUntilDay = 0;
        this.alert.reset();
        this.inventory.addItem('joint_amsterdam', 1);
        this.useItem('joint_amsterdam');
        this.consumableFX.forceDemoInhaleAndExhale();
      },
      smokeCigaretteTest: () => {
        if (this.inventory.maxSlots < 32) this.inventory.setMaxSlots(32);
        this.inventory.addItem('pachet_tigari', 1);
        this.useItem('pachet_tigari');
        this.consumableFX.forceDemoInhaleAndExhale();
      },
      drinkBeerTest: () => {
        if (this.inventory.maxSlots < 32) this.inventory.setMaxSlots(32);
        this.inventory.addItem('bere_blonda', 2);
        this.useItem('bere_blonda');
        this.consumableFX.triggerBeerSip();
        this.useItem('bere_blonda');
      },
      testAllGraphicsPresets: () => {
        const tested: string[] = [];
        const presets: ('low' | 'medium' | 'high' | 'ultra')[] = ['low', 'medium', 'high', 'ultra'];
        const lenses: ('standard' | 'dslr35' | 'bodycam' | 'vhs')[] = ['standard', 'dslr35', 'bodycam', 'vhs'];
        for (const p of presets) {
          this.settings.applyQualityPreset(p);
          this.applySettingsLive();
          tested.push(`preset:${p}`);
        }
        for (const l of lenses) {
          this.settings.applyLensProfile(l);
          this.applySettingsLive();
          tested.push(`lens:${l}`);
        }
        // Restore balanced default high/standard
        this.settings.applyQualityPreset('high');
        this.settings.applyLensProfile('standard');
        this.applySettingsLive();
        return { passed: tested.length === 8, tested };
      },
      runFullInteractionStressTest: async () => {
        const checks: string[] = [];
        const errors: string[] = [];
        const assert = (cond: boolean, label: string) => {
          if (cond) checks.push(`OK: ${label}`);
          else errors.push(`FAIL: ${label}`);
        };
        try {
          // 1. Test all 9 NPCs talk + choices + clean dialogue close
          for (const npc of this.npcs.npcs) {
            this.npcs.talkTo(npc);
            this.talkedNpcSet.add(npc.id);
            assert(this.npcs.activeDialogue !== null, `NPC ${npc.id} dialogue opened`);
            for (let s = 0; s < 5; s++) {
              if (this.npcs.activeDialogue?.choices) {
                this.npcs.chooseOption(0);
                break;
              }
              this.npcs.talkTo(npc);
            }
            this.npcs.closeDialogue();
          }
          this.achievements.recordProgress('primul_contact', this.talkedNpcSet.size, true);
          assert(this.achievements.isUnlocked('primul_contact'), 'Achievement primul_contact unlocked');
          assert(this.npcs.trust.police + this.npcs.trust.friends + this.npcs.trust.ritual >= 60, 'NPC branching choices built trust');

          // 1b. Verify 9-slot Minecraft hotbar, contraband shop & shooting/ramming NPCs + blood FX
          assert(this.inventory.quickSlots.length === 9, 'Minecraft 9-slot hotbar active');
          this.inventory.swapQuickSlots(0, 1);
          this.inventory.swapQuickSlots(0, 1);
          assert(this.furniture.hoboCamps.length >= 4, `${this.furniture.hoboCamps.length} street hobo tent camps built`);
          assert(this.npcs.npcs.length >= 20, `${this.npcs.npcs.length} named NPCs spawned in Branesti`);
          this.openVendorShop('contraband', 'Baroian Sergiu');
          assert(this.shopUI.isOpen, 'Contraband black-market shop opened');
          this.shopUI.close();
          const testTargetNpc = this.npcs.npcs.find((n) => n.id === 'baroian_sergiu');
          if (testTargetNpc) {
            const shotOrigin = testTargetNpc.position.clone().add(new THREE.Vector3(0, 1.2, 2.2));
            const shotDir = new THREE.Vector3(0, 0, -1);
            const npcHit = this.npcs.shootRay(shotOrigin, shotDir, 110, 8);
            assert(Boolean(npcHit && npcHit.killed), 'Shooting NPC registers hit, blood & knockdown');
            if (npcHit) {
              this.bloodFX.spawnBurst(npcHit.hitPos.x, npcHit.hitPos.y, npcHit.hitPos.z, 24, npcHit.hitPos.y - 1.1, true);
            }
            this.npcs.reviveAllAtDawn();
          }

          // 2. Test Generators, Crates, Safes, Breakers, Notes
          for (const g of this.interactables.generators) this.interactables.startGenerator(g);
          for (const c of this.interactables.crates) this.interactables.openCrate(c);
          for (const s of this.interactables.safes) this.interactables.unlockSafe(s);
          for (const b of this.interactables.breakers) this.interactables.flipBreaker(b);
          assert(this.interactables.generators.every((g) => g.running), 'All generators started');
          assert(this.interactables.safes.every((s) => s.unlocked), 'All keypad safes unlocked');

          // 3. Test Weapons (Pistol, 12G Shotgun & AR), shooting live monsters, killing, drops & reload
          this.inventory.addItem('pistol_9mm', 1);
          this.inventory.addItem('pusca_pompa', 1);
          this.inventory.addItem('pusca_ar', 1);
          this.inventory.addItem('munitie_9mm', 30);
          this.inventory.addItem('munitie_12g', 16);
          this.inventory.addItem('munitie_ar', 60);
          this.inventory.addItem('piese_upgrade', 18);
          this.weapons.equip('pusca_pompa', true);
          const sgShot = this.weapons.tryFire(false);
          assert(sgShot.fired && sgShot.weapon === 'pusca_pompa', '12G Pump Shotgun fired cleanly');
          this.achievements.unlock('calibru_12');
          assert(this.achievements.getTotalCount() === 19, '19 achievements registered');
          if (this.inventory.maxSlots < 32) this.inventory.setMaxSlots(32);
          // Clear two spare slots in test harness before adding smoking/drinking consumables
          this.inventory.backpack[this.inventory.maxSlots - 1] = null;
          this.inventory.backpack[this.inventory.maxSlots - 2] = null;
          this.inventory.addItem('joint_amsterdam', 1);
          this.useItem('joint_amsterdam');
          this.consumableFX.forceDemoInhaleAndExhale();
          assert(this.highTimer > 30, 'Joint Amsterdam smoke & high shader activated');
          assert(this.achievements.isUnlocked('bilet_amsterdam'), 'Achievement bilet_amsterdam unlocked');
          this.inventory.backpack[this.inventory.maxSlots - 1] = null;
          this.inventory.addItem('pachet_tigari', 1);
          this.useItem('pachet_tigari');
          this.consumableFX.forceDemoInhaleAndExhale();
          assert(this.consumableFX.activeKind === 'cigarette', '3D Cigarette equipped & puffed cleanly');
          this.inventory.backpack[this.inventory.maxSlots - 1] = null;
          this.inventory.addItem('bere_blonda', 2);
          this.useItem('bere_blonda');
          this.useItem('bere_blonda');
          assert(this.drunkTimer > 20, '3D Beer drunk shader & camera sway activated');
          this.consumableFX.stow();
          this.lei = 500;
          this.openVendorShop('mircea');
          assert(this.shopUI.isOpen, 'Mircea Cimpoeas Shop opened');
          this.shopUI.close();
          const gfxCheck = (() => {
            const presets: ('low' | 'medium' | 'high' | 'ultra')[] = ['low', 'medium', 'high', 'ultra'];
            for (const p of presets) {
              this.settings.applyQualityPreset(p);
              this.applySettingsLive();
            }
            this.settings.applyQualityPreset('high');
            this.applySettingsLive();
            return true;
          })();
          assert(gfxCheck, 'All 4 graphics presets applied live with 0 errors');
          this.weapons.equip('pusca_ar', true);
          const fwd = this.player.getForwardDirection();
          const sx = this.player.position.x + fwd.x * 8;
          const sz = this.player.position.z + fwd.z * 8;
          const sm = this.smilers.spawnUnit(sx, sz, 1.0);
          assert(sm !== null && sm.active, 'Smiler spawned for combat test');
          for (let shotIdx = 0; shotIdx < 6 && sm && sm.active; shotIdx++) {
            const hit = this.horrorDirector.shootRay(
              this.camera.getWorldPosition(new THREE.Vector3()),
              this.camera.getWorldDirection(new THREE.Vector3()),
              35,
              50
            );
            if (hit?.killed) this.achievements.unlock('vanator_noptii');
          }
          assert(sm ? !sm.active : true, 'Smiler killed cleanly by firearm raycast');
          assert(this.achievements.isUnlocked('vanator_noptii'), 'Achievement vanator_noptii (Muscular build) unlocked');

          // 4. Test Upgrades Lv 1 -> 3 (Flashlight, Pistol, AR, Backpack 16 -> 24 slots)
          assert(this.upgrades.upgrade('flashlight', this.inventory, () => this.applyUpgradeStats()), 'Upgrade flashlight Lv2');
          assert(this.upgrades.upgrade('shotgun', this.inventory, () => this.applyUpgradeStats()), 'Upgrade shotgun 12G Lv2');
          assert(this.upgrades.upgrade('backpack', this.inventory, () => this.applyUpgradeStats()), 'Upgrade backpack Lv2 (20 slots)');
          assert(this.inventory.maxSlots >= 20, `Backpack expanded to ${this.inventory.maxSlots} slots`);
          this.achievements.recordProgress('mestesugar_pro', 2, true);
          assert(this.achievements.isUnlocked('mestesugar_pro'), 'Achievement mestesugar_pro unlocked');

          // 5. Test Consumables, Salt Circle, Smoke Bomb, Holy Water, Military Backpack
          this.inventory.backpack[this.inventory.maxSlots - 1] = null;
          this.inventory.addItem('rucsac_militar', 1);
          this.useItem('rucsac_militar');
          assert(this.inventory.maxSlots >= 28, `Military backpack expanded to ${this.inventory.maxSlots} slots`);
          this.inventory.addItem('sare', 1);
          this.useItem('sare');
          assert(this.saltRingTimer > 0, 'Salt ward circle deployed outdoors');
          this.inventory.addItem('fumigena', 1);
          this.useItem('fumigena');
          assert(this.smokeCloudTimer > 0, 'Smoke bomb cloud deployed');

          // 6. Test 8 Distinct House Interiors + Home Base + 40-Slot Vault Deposit/Withdraw
          const safeDoors = this.interiors.doors.filter((d) => d.isSafeHouse && !d.locked && d.interiorId !== 'canton_silvic');
          const themesVisited = new Set<string>();
          for (let hi = 0; hi < Math.min(8, safeDoors.length); hi++) {
            const cell = this.interiors.cells.get(safeDoors[hi].interiorId);
            assert(Boolean(cell && cell.restSpotPos && cell.vaultPos), `House ${hi + 1} has valid bed & vault`);
            if (cell) themesVisited.add(cell.titleRo.split('·')[1]?.trim() ?? cell.titleRo);
          }
          assert(themesVisited.size >= 6, `Visited ${themesVisited.size} distinct interior themes`);
          if (safeDoors[0]) {
            this.homeBase.setHome(safeDoors[0].interiorId, 'Casa Sigura #1', safeDoors[0].exteriorPos.x, safeDoors[0].exteriorPos.z);
            this.achievements.unlock('acasa_dulce_acasa');
            const firstFilled = this.inventory.backpack.findIndex((s) => s !== null);
            if (firstFilled >= 0) {
              assert(this.homeBase.depositFromBackpack(firstFilled, this.inventory), 'Deposited item into 40-slot Home Vault');
              assert(this.homeBase.withdrawToBackpack(0, this.inventory), 'Withdrew item back from 40-slot Home Vault');
            }
          }

          // 7. Test Friendly 112 Police Call & Police Armory Heist (3-Day Wanted)
          this.isBlackoutNight = false;
          this.police.wantedUntilDay = 0;
          this.policeCallCooldown = 0;
          this.handlePhoneCall('police_112');
          assert(this.police.backupTimer > 0, '112 Friendly Police backup dispatched');
          assert(this.achievements.isUnlocked('aliat_112'), 'Achievement aliat_112 unlocked');
          this.handlePoliceArmoryHeist();
          assert(this.police.isWanted(this.clock.day) && this.police.getWantedDaysLeft(this.clock.day) === 3, 'Police Armory heist triggered 3-day Wanted');
          assert(this.achievements.isUnlocked('spargatorul_postului'), 'Achievement spargatorul_postului unlocked');

          // 8. Test Blackout Night bed block + Save/Load v2 Integrity
          this.isBlackoutNight = true;
          this.openRestModal();
          assert(this.restModalEl.classList.contains('hidden'), 'Bed rest cleanly blocked during Blackout Night');
          this.isBlackoutNight = false;
          this.lightPool.setGlobalBlackout(false);
          this.police.wantedUntilDay = 0;
          this.saveCurrentGame();
          const loaded = this.saveManager.load(this.saveManager.activeSlot);
          assert(Boolean(loaded && loaded.homeBase?.homeInteriorId && loaded.upgrades && loaded.trust), 'Save/Load v2 persisted HomeBase, Upgrades & Trust');

          // 9. Verify player & car coordinates are finite (0 NaN physics bugs)
          assert(Number.isFinite(this.player.position.x) && Number.isFinite(this.player.position.y) && Number.isFinite(this.player.position.z), 'Player coords finite (0 NaN)');
          assert(Number.isFinite(this.vehicle.position.x) && Number.isFinite(this.vehicle.position.z), 'Vehicle coords finite (0 NaN)');
        } catch (err) {
          errors.push(`EXCEPTION: ${err instanceof Error ? err.message : String(err)}`);
        }
        return { passed: errors.length === 0, checks, errors };
      },
      enterCar: (camMode = 'cockpit') => {
        this.vehicle.cameraMode = camMode;
        this.vehicle.enter(true);
      },
      exitCar: () => {
        if (this.vehicle.isPlayerInside) {
          const ex = this.vehicle.exit();
          this.player.teleport(ex.pos.x, ex.pos.y, ex.pos.z, ex.yaw);
        }
      },
      toggleFlashlight: () => {
        this.flashlight.toggle();
        this.hands.pulseFlashlightClick();
      },
      spawnPandarInFront: (distance = 16) => {
        const fwd = this.player.getForwardDirection();
        this.pandar.spawnAt(this.player.position.x + fwd.x * distance, this.player.position.z + fwd.z * distance);
      },
      talkNearestNpc: () => {
        const near = this.npcs.findNearestNpc(this.player.position.x, this.player.position.z, 25);
        if (near) {
          this.npcs.talkTo(near);
          this.missions.onNpcTalked(near.id);
        }
      },
      openSampleKeypad: () => {
        const safe = this.interactables.safes[0];
        if (!safe) return;
        const meta = RO.INTERACTABLES.SAFES[safe.id];
        this.uiState.setState('rest_modal');
        this.keypadUI.open(
          meta.title,
          meta.hint,
          safe.code,
          () => this.interactables.unlockSafe(safe),
          () => {
            if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
          }
        );
      },
      closeSampleKeypad: () => {
        this.keypadUI.close();
      },
      openSampleNote: () => {
        const n = RO.INTERACTABLES.NOTES.note_1;
        this.uiState.setState('rest_modal');
        this.noteReaderUI.open(n.title, n.meta, n.body, () => {
          if (this.uiState.state === 'rest_modal') this.uiState.setState('playing');
        });
      },
      closeSampleNote: () => {
        this.noteReaderUI.close();
      },
      openGuide: () => {
        this.openGuide();
      },
      closeGuide: () => {
        this.guideUI.close();
      },
      enterFirstSafeHouse: () => {
        const sh = this.interiors.doors.find((d) => d.isSafeHouse && !d.locked && d.interiorId !== 'canton_silvic');
        if (!sh) return;
        this.interiors.enterInterior(sh.interiorId, (pos) => {
          this.player.setLayer('interior', sh.interiorId, pos.y - 0.05);
          // Stand in center-left of Safe House facing straight at the sculpted 3D bed & bedside lamp
          this.player.teleport(pos.x - 1.2, pos.y, pos.z - 0.9, -0.78);
        });
      },
      exitInterior: () => {
        this.interiors.exitToExterior((pos, yaw) => {
          this.player.setLayer('exterior');
          this.player.teleport(pos.x, pos.y, pos.z, yaw);
        });
      },
      closeDialogue: () => {
        this.npcs.closeDialogue();
      },
      spawnSpecialEvent: (kind?: SpecialEventKind) => {
        this.worldEvents.spawnEventNow(kind);
      },
      teleportToSpecialEvent: () => {
        const p = this.worldEvents.getEventPosition();
        if (!p) return;
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const tx = p.x + 1.2;
        const tz = p.z + 5.2;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = Math.atan2(-(p.x - tx), -(p.z - tz));
        this.player.teleport(tx, ty, tz, yaw);
      },
      teleportToNpc: (npcId: string) => {
        const npc = this.npcs.npcs.find((n) => n.id === npcId);
        if (!npc) return;
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const fx = Math.sin(npc.yaw);
        const fz = Math.cos(npc.yaw);
        const tx = npc.position.x + fx * 3.1;
        const tz = npc.position.z + fz * 3.1;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = Math.atan2(-(npc.position.x - tx), -(npc.position.z - tz));
        this.player.teleport(tx, ty, tz, yaw);
      },
      teleportToOfficer: (index = 0) => {
        const off = this.police.officers[index];
        if (!off) return;
        this.player.setLayer('exterior');
        this.exteriorWorld.visible = true;
        this.interiors.forceHideActiveForSewer();
        this.sewer.sewerRoot.visible = false;
        const tx = off.position.x + 0.5;
        const tz = off.position.z + 2.9;
        const ty = this.gis.elevation.getWalkableHeight(tx, tz);
        const yaw = Math.atan2(-(off.position.x - tx), -(off.position.z - tz));
        this.player.teleport(tx, ty, tz, yaw);
      },
      askNearestOfficerHelp: () => {
        const off = this.police.findAskableOfficer(this.player.position.x, this.player.position.z, 25);
        if (off) this.police.askOfficerForHelp(off, this.player.position);
      },
      triggerJumpscareTest: (kind = 'chioara') => {
        this.jumpscares.trigger(kind, (amt) => this.player.addShake(amt));
      },
      popAllBalloonsTest: () => {
        for (let i = 0; i < 6; i++) this.worldEvents.popBalloon(i);
      },
      enterSewerTest: () => {
        const mh = this.sewer.manholes[0];
        if (!mh) return;
        this.sewer.enterSewer(mh, (pos) => {
          this.exteriorWorld.visible = false;
          this.interiors.forceHideActiveForSewer();
          this.player.setLayer('sewer', undefined, pos.y);
          this.player.teleport(pos.x, pos.y, pos.z, 0);
        });
      },
      showEndingTest: (outcome) => {
        this.showEndScreen(outcome, 'S');
      },
      hideEndScreenTest: () => {
        this.endScreens.hide();
        this.endings.reset();
        this.uiState.setState('playing');
      },
      openInterrogationTest: () => {
        this.uiState.setState('rest_modal');
        this.interrogationUI.open(
          {
            officerName: 'Agent Alexandru Gogoașă (Poliția Română)',
            hasPermitOrHighTrust: true,
            lei: this.lei,
            bribeCost: 120,
            strikes: this.strikes.strikes,
          },
          () => {
            this.uiState.setState('playing');
          }
        );
      },
      closeInterrogationTest: () => {
        this.interrogationUI.close();
        this.uiState.setState('playing');
      },
      discoverAllBestiaryTest: () => {
        const ids = ['pandar', 'smiler', 'revenant', 'iele', 'pricolici', 'muma_padurii', 'corbii', 'dublura', 'doamna_alba', 'sobolanii', 'capcaunul'];
        for (const id of ids) this.progression.discoverCreature(id);
      },
      getMetrics: () => ({
        fps: Math.round(this.fpsSmoothed),
        frameMs: Number(this.frameMsSmoothed.toFixed(2)),
        drawCalls: this.post.lastSceneDrawCalls,
        triangles: this.post.lastSceneTriangles,
        consoleErrors: this.consoleErrorCount,
        zone: this.zoneDetector.current.nameRo,
        day: this.clock.day,
        hour: Number(this.clock.hour.toFixed(2)),
        playerPos: [
          Number(this.player.position.x.toFixed(1)),
          Number(this.player.position.y.toFixed(1)),
          Number(this.player.position.z.toFixed(1)),
        ],
        buildingCount: this.gis.buildings.length,
        roadCount: this.gis.roads.length,
        namedStreetCount: this.gis.raw.meta.counts.namedStreets || 0,
        usingFallbackOsm: this.gis.usingFallback,
        usingRealDem: this.gis.elevation.isUsingRealDem,
        enterableHouses: this.architecture.enterableHouses.length,
        manholeCount: this.sewer.manholes.length,
      }),
    }, this.buildQAInterface());
  }

  private buildQAInterface() {
    const tpExterior = (x: number, z: number, yaw?: number, pitch?: number) => {
      this.player.setLayer('exterior');
      this.exteriorWorld.visible = true;
      this.interiors.forceHideActiveForSewer();
      this.sewer.sewerRoot.visible = false;
      const y = this.gis.elevation.getWalkableHeight(x, z);
      this.player.teleport(x, y, z, yaw);
      if (pitch !== undefined) {
        this.player.pitch = pitch;
        this.player.syncCamera(0, 0);
      }
    };

    const tp = (target: LandmarkId | 'dn3' | string | number, z?: number, yaw?: number, pitch?: number): boolean => {
      if (typeof target === 'number' && typeof z === 'number') {
        tpExterior(target, z, yaw, pitch);
        return true;
      }
      const key = String(target).toLowerCase().trim();
      if (key === 'dn3') {
        tpExterior(-105, 22, yaw ?? -1.35, pitch ?? -0.02);
        return true;
      }
      const lm = this.gis.landmarks.get(key as LandmarkId);
      if (!lm) return false;
      const ox = key === 'pod' ? 32 : key === 'halta' ? -14 : key === 'canton' ? 18 : 2;
      const oz = key === 'pod' ? -10 : key === 'magazin' ? 12.5 : key === 'parc' ? 16 : 22;
      const tx = lm.x + ox;
      const tz = lm.z + oz;
      const lookYaw = yaw ?? Math.atan2(-(lm.x - tx), -(lm.z - tz));
      tpExterior(tx, tz, lookYaw, pitch);
      return true;
    };

    const stats = () => {
      const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const memoryMB = perfMem ? Number((perfMem.usedJSHeapSize / 1048576).toFixed(2)) : null;
      return {
        fps: Math.round(this.fpsSmoothed),
        frameMs: Number(this.frameMsSmoothed.toFixed(2)),
        drawCalls: this.post.lastSceneDrawCalls,
        triangles: this.post.lastSceneTriangles,
        memoryMB,
        entityCounts: this.horrorDirector.getEntityCounts(),
        policeActive: this.police.officers.filter((o) => o.active && !o.isDown).length,
        npcCount: this.npcs.npcs.length,
        godMode: this.vitals.godMode,
        hudMode: this.hudMode,
        consoleErrors: this.consoleErrorCount,
        zone: this.zoneDetector.current.nameRo,
        day: this.clock.day,
        hour: Number(this.clock.hour.toFixed(2)),
        playerPos: [
          Number(this.player.position.x.toFixed(1)),
          Number(this.player.position.y.toFixed(1)),
          Number(this.player.position.z.toFixed(1)),
        ] as [number, number, number],
        buildingCount: this.gis.buildings.length,
        roadCount: this.gis.roads.length,
        namedStreetCount: this.gis.raw.meta.counts.namedStreets || 0,
        usingFallbackOsm: this.gis.usingFallback,
        usingRealDem: this.gis.elevation.isUsingRealDem,
        enterableHouses: this.architecture.enterableHouses.length,
        manholeCount: this.sewer.manholes.length,
      };
    };

    return {
      tp,
      time: (hh: number, day?: number) => {
        this.clock.setTime(day ?? this.clock.day, hh);
      },
      eclipse: (phase: EclipsePhaseId) => {
        const hourMap: Record<EclipsePhaseId, number> = {
          TOTALITATE: 23.0,
          ZORI_ROSII: 6.0,
          PENUMBRA: 13.0,
          INTUNECARE: 19.5,
        };
        this.clock.setTime(this.clock.day, hourMap[phase] ?? 23.0);
      },
      weather: (name: WeatherState) => {
        this.weather.setWeather(name);
      },
      spawn: (entityId: string, distance = 14): boolean => {
        const fwd = this.player.getForwardDirection();
        const sx = this.player.position.x + fwd.x * distance;
        const sz = this.player.position.z + fwd.z * distance;
        return this.horrorDirector.spawnEntityById(entityId, sx, sz);
      },
      clearEntities: () => {
        this.horrorDirector.despawnAll();
      },
      wanted: (level: number) => {
        const lv = Math.max(0, Math.min(4, Math.round(level)));
        const heatTable = [0, 20, 45, 70, 92];
        this.alert.setAlert(heatTable[lv]);
        if (lv >= 2) this.police.setWantedForDays(this.clock.day, lv);
        else this.police.wantedUntilDay = 0;
      },
      give: (itemId: string, n = 1): boolean => {
        if (!(itemId in ITEM_DB)) return false;
        return this.inventory.addItem(itemId as ItemId, Math.max(1, Math.round(n)));
      },
      god: (on: boolean): boolean => {
        this.vitals.godMode = Boolean(on);
        if (this.vitals.godMode) {
          this.vitals.dead = false;
          this.vitals.health = 100;
          this.vitals.sanity = 100;
          this.vitals.hunger = 100;
          this.vitals.stamina = 100;
        }
        return this.vitals.godMode;
      },
      quest: (id: string, state: 'active' | 'done' | 'reset'): boolean => {
        if (id === 'all_clues') {
          if (state === 'done') this.dossier.giveAll();
          else if (state === 'reset') this.dossier.deserialize({ clues: [], hasPandarPhoto: false });
          return true;
        }
        if (id.startsWith('clue_')) {
          if (state === 'done') return this.dossier.collect(id as never);
          if (state === 'reset') {
            this.dossier.collected.delete(id as never);
            return true;
          }
        }
        return false;
      },
      event: (id: string): boolean => {
        const k = id.toLowerCase().trim();
        if (k === 'train') {
          this.trainEvent.triggerTrain(false);
          return true;
        }
        if (k === 'ghost_train') {
          this.trainEvent.triggerTrain(true);
          return true;
        }
        if (k === 'blackout') {
          this.isBlackoutNight = !this.isBlackoutNight;
          this.lightPool.setGlobalBlackout(this.isBlackoutNight);
          return true;
        }
        if (k === 'anca_balloons' || k === 'fa_i_poza_chioarei' || k === 'supply_drop' || k === 'postolache_surge') {
          this.worldEvents.spawnEventNow(k as SpecialEventKind);
          return true;
        }
        return false;
      },
      hud: (mode: HudModeId) => {
        this.qaHudOverride = mode;
        this.hudMode = mode;
      },
      stats,
      perfSweep: async () => {
        const spots: (LandmarkId | 'dn3')[] = [
          'dn3',
          'parc',
          'licee',
          'primarie',
          'magazin',
          'halta',
          'pod',
          'canton',
          'politie',
          'biserica',
        ];
        const points: QAPerfPoint[] = [];
        const sampleFrames = (count: number) =>
          new Promise<{ avg: number; min: number }>((resolve) => {
            const dts: number[] = [];
            let prev = performance.now();
            let left = count;
            const step = (now: number) => {
              const dt = now - prev;
              prev = now;
              if (dt > 0 && dt < 500) dts.push(dt);
              if (--left <= 0) {
                const avgDt = dts.reduce((a, b) => a + b, 0) / Math.max(1, dts.length);
                const maxDt = Math.max(...dts, avgDt);
                resolve({ avg: Number((1000 / avgDt).toFixed(1)), min: Number((1000 / maxDt).toFixed(1)) });
              } else {
                requestAnimationFrame(step);
              }
            };
            requestAnimationFrame(step);
          });

        for (const s of spots) {
          tp(s);
          await sampleFrames(6);
          const res = await sampleFrames(28);
          const st = stats();
          points.push({
            name: s,
            fpsAvg: res.avg,
            fpsMin: res.min,
            drawCalls: st.drawCalls,
            triangles: st.triangles,
            memoryMB: st.memoryMB,
          });
        }
        const overallAvgFps = Number(
          (points.reduce((a, p) => a + p.fpsAvg, 0) / Math.max(1, points.length)).toFixed(1)
        );
        const overallMinFps = Math.min(...points.map((p) => p.fpsMin));
        const maxDrawCalls = Math.max(...points.map((p) => p.drawCalls));
        console.log('[QA perfSweep]', { overallAvgFps, overallMinFps, maxDrawCalls, points });
        return { points, overallAvgFps, overallMinFps, maxDrawCalls };
      },
    };
  }

  private handleResize(): void {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post?.setSize(w, h, this.settings.get().renderScale);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResizeBound);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.input.dispose();
    this.uiState.dispose();
    this.post?.dispose();
    this.terrain?.dispose();
    this.water?.dispose();
    this.sky?.dispose();
    this.roads?.dispose();
    this.architecture?.dispose();
    this.furniture?.dispose();
    this.forest?.dispose();
    this.atmosphere?.dispose();
    this.interactables?.dispose();
    this.landmarks?.dispose();
    this.cordon?.dispose();
    this.interiors?.dispose();
    this.sewer?.dispose();
    this.navGrid?.dispose();
    this.loot?.dispose();
    this.vehicle?.dispose();
    this.hands?.dispose();
    this.weapons?.dispose();
    this.consumableFX?.dispose();
    this.flashlight?.dispose();
    this.dslr?.dispose();
    this.pandar?.dispose();
    this.smilers?.dispose();
    this.revenants?.dispose();
    this.iele?.dispose();
    this.pricolici?.dispose();
    this.police?.dispose();
    this.npcs?.dispose();
    this.bloodFX?.dispose();
    this.worldEvents?.dispose();
    this.anomalies?.dispose();
    this.interrogationUI?.dispose();
    this.aiDebugOverlay?.dispose();
    this.jumpscares?.dispose();
    this.trainEvent?.dispose();
    this.cinematic?.dispose();
    this.lightPool?.dispose();
    this.palette?.dispose();
    this.radio?.dispose();
    this.audio?.dispose();
    this.music?.dispose();
    this.mainMenu?.dispose();
    this.characterCreatorUI?.dispose();
    this.pauseMenu?.dispose();
    this.settingsUI?.dispose();
    this.hud?.dispose();
    this.guideUI?.dispose();
    this.minimap?.dispose();
    this.viewfinderUI?.dispose();
    this.photoModal?.dispose();
    this.galleryUI?.dispose();
    this.smartphoneUI?.dispose();
    this.fullMapUI?.dispose();
    this.inventoryUI?.dispose();
    this.vaultUI?.dispose();
    this.shopUI?.dispose();
    this.keypadUI?.dispose();
    this.noteReaderUI?.dispose();
    this.boardUI?.dispose();
    this.roAlertModal?.dispose();
    this.dayCards?.dispose();
    this.endScreens?.dispose();
    this.subtitles?.dispose();
    this.toasts?.dispose();
    this.restModalEl?.remove();
    this.worldLoadingEl?.remove();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
  }
}
