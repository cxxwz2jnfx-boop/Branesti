import type { WeatherState } from '../config/Constants';
import type { RupturaBranch } from '../gameplay/CinematicDirector';
import type { LandmarkId } from '../gis/BranestiGIS';

export interface QAMetrics {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  consoleErrors: number;
  zone: string;
  day: number;
  hour: number;
  playerPos: [number, number, number];
  buildingCount: number;
  roadCount: number;
  namedStreetCount: number;
  usingFallbackOsm: boolean;
  usingRealDem: boolean;
  enterableHouses: number;
  manholeCount: number;
}

export interface BranestiQAInterface {
  startPlayableRun: (mode?: 'infinite' | 'campaign' | 'explore') => void;
  teleport: (x: number, z: number, yaw?: number, pitch?: number) => void;
  teleportToLandmark: (id: LandmarkId | string, offsetX?: number, offsetZ?: number, lookAtLandmark?: boolean) => void;
  setTime: (day: number, hour: number) => void;
  setWeather: (state: WeatherState) => void;
  setAlert: (val: number) => void;
  giveAllClues: () => void;
  toggleCamera: () => void;
  setCameraView: (equipped: boolean, aiming: boolean, nightVision?: boolean, zoom?: number) => void;
  captureTestPhoto: () => void;
  closePhotoModal: () => void;
  openSettings: (tab?: 'video' | 'dslr' | 'audio') => void;
  closeSettings: () => void;
  openPhone: (tab?: 'map' | 'dossier' | 'gallery' | 'calls') => void;
  closePhone: () => void;
  openInventory: () => void;
  closeInventory: () => void;
  openCharacterCreator: () => void;
  closeCharacterCreator: () => void;
  giveWeaponsTest: (equip?: 'pistol_9mm' | 'pusca_pompa' | 'pusca_ar') => void;
  openInventoryTab: (tab: 'backpack' | 'upgrades' | 'crafting' | 'milestones') => void;
  openHomeVaultTest: () => void;
  closeHomeVaultTest: () => void;
  setBlackoutNightTest: (active: boolean) => void;
  triggerWantedTest: (days?: number) => void;
  enterPoliceStationTest: () => void;
  openFullMapTest: () => void;
  closeFullMapTest: () => void;
  enterSafeHouseByIndex: (idx: number) => string;
  unlockAllAchievementsTest: () => void;
  openCharacterCreatorTab: (tab: 'customize' | 'achievements') => void;
  openShopTest: (vendor: 'mircea' | 'connect_r' | 'contraband', dealerName?: string) => void;
  closeShopTest: () => void;
  teleportToHoboCamp: (idx?: number) => void;
  teleportToHouseDoor: (idx?: number) => void;
  enterMagazinMixt: () => void;
  selectQuickSlot: (idx: number) => void;
  triggerBloodBurstTest: () => void;
  smokeJointTest: () => void;
  smokeCigaretteTest: () => void;
  drinkBeerTest: () => void;
  testAllGraphicsPresets: () => { passed: boolean; tested: string[] };
  runFullInteractionStressTest: () => Promise<{ passed: boolean; checks: string[]; errors: string[] }>;
  enterCar: (camMode?: 'cockpit' | 'chase') => void;
  exitCar: () => void;
  toggleFlashlight: () => void;
  spawnPandarInFront: (distance?: number) => void;
  talkNearestNpc: () => void;
  openSampleKeypad: () => void;
  closeSampleKeypad: () => void;
  openSampleNote: () => void;
  closeSampleNote: () => void;
  openGuide: () => void;
  closeGuide: () => void;
  enterFirstSafeHouse: () => void;
  exitInterior: () => void;
  closeDialogue: () => void;
  spawnSpecialEvent: (kind?: 'anca_balloons' | 'fa_i_poza_chioarei' | 'supply_drop' | 'postolache_surge') => void;
  teleportToSpecialEvent: () => void;
  teleportToNpc: (npcId: string) => void;
  teleportToOfficer: (index?: number) => void;
  askNearestOfficerHelp: () => void;
  triggerJumpscareTest: (kind?: 'pandar' | 'chioara') => void;
  popAllBalloonsTest: () => void;
  triggerRuptura: (branch: RupturaBranch) => void;
  getMetrics: () => QAMetrics;
}

declare global {
  interface Window {
    __BRANESTI_QA__?: BranestiQAInterface;
  }
}

export function installQAHooks(api: BranestiQAInterface): void {
  window.__BRANESTI_QA__ = api;
}
