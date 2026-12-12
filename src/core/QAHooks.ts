import type { WeatherState } from '../config/Constants';
import type { LandmarkId } from '../gis/BranestiGIS';

export type EclipsePhaseId = 'TOTALITATE' | 'ZORI_ROSII' | 'PENUMBRA' | 'INTUNECARE';
export type HudModeId = 'minimal' | 'standard' | 'complet' | 'hidden';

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

export interface QAStats extends QAMetrics {
  memoryMB: number | null;
  entityCounts: Record<string, number>;
  policeActive: number;
  npcCount: number;
  godMode: boolean;
  hudMode: HudModeId;
}

export interface QAPerfPoint {
  name: string;
  fpsAvg: number;
  fpsMin: number;
  drawCalls: number;
  triangles: number;
  memoryMB: number | null;
}

export interface QAPerfSweepResult {
  points: QAPerfPoint[];
  overallAvgFps: number;
  overallMinFps: number;
  maxDrawCalls: number;
}

export interface QAInterface {
  tp: (target: LandmarkId | 'dn3' | string | number, z?: number, yaw?: number, pitch?: number) => boolean;
  time: (hh: number, day?: number) => void;
  eclipse: (phase: EclipsePhaseId) => void;
  weather: (name: WeatherState) => void;
  spawn: (entityId: string, distance?: number) => boolean;
  clearEntities: () => void;
  wanted: (level: number) => void;
  give: (itemId: string, n?: number) => boolean;
  god: (on: boolean) => boolean;
  quest: (id: string, state: 'active' | 'done' | 'reset') => boolean;
  event: (id: string) => boolean;
  hud: (mode: HudModeId) => void;
  stats: () => QAStats;
  perfSweep: () => Promise<QAPerfSweepResult>;
}

export interface BranestiQAInterface {
  startPlayableRun: (mode?: 'infinite' | 'explore') => void;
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
  openSettings: (tab?: 'video' | 'dslr' | 'lens' | 'audio' | 'gameplay' | 'hud' | 'controls' | 'accessibility') => void;
  closeSettings: () => void;
  openPhone: (tab?: 'map' | 'dossier' | 'gallery' | 'calls' | 'quests' | 'codex') => void;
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
  enterSewerTest: () => void;
  showEndingTest: (outcome: 'ending_truth' | 'ending_blind' | 'ending_police' | 'ending_ritual' | 'ending_friends') => void;
  hideEndScreenTest: () => void;
  openInterrogationTest: () => void;
  closeInterrogationTest: () => void;
  discoverAllBestiaryTest: () => void;
  getMetrics: () => QAMetrics;
}

declare global {
  interface Window {
    __QA__?: QAInterface;
    __BRANESTI_QA__?: BranestiQAInterface;
  }
}

export function isQAEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const isDev = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  if (isDev) return true;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('qa') === '1';
  } catch {
    return false;
  }
}

export function installQAHooks(legacyApi: BranestiQAInterface, qaApi?: QAInterface): void {
  if (!isQAEnabled()) return;
  window.__BRANESTI_QA__ = legacyApi;
  if (qaApi) {
    window.__QA__ = qaApi;
  }
}
