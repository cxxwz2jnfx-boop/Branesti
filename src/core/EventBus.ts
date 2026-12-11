import type { DayPhase, WeatherState } from '../config/Constants';

export interface NoiseEvent {
  x: number;
  y: number;
  z: number;
  radius: number;
  source: 'player' | 'vehicle' | 'door' | 'crowbar' | 'lure' | 'police' | 'creature' | 'train' | 'gunshot';
  isInterior?: boolean;
}

export interface PhotoCapturedEvent {
  id: string;
  dataUrl: string;
  subjectTag: string;
  zoneName: string;
  day: number;
  timeStr: string;
  focalMm: number;
  iso: number;
  nightVision: boolean;
  detectedEntity?: string;
  detectedClueId?: string;
  detectedLandmarkId?: string;
  timestamp: number;
}

export interface GameEventMap {
  // Time & weather
  dayStarted: { day: number; cordonLevel: number };
  duskStarted: { day: number };
  nightStarted: { day: number };
  dawnStarted: { day: number; nightsSurvived: number };
  midnight: { day: number; isRuptura: boolean };
  morning: { day: number; nightsSurvived: number };
  phaseChanged: { phase: DayPhase; day: number; hour: number };
  weatherChanged: { weather: WeatherState };
  rupturaDue: { day: number; cordonLevel: number; lethal: boolean };
  rupturaEnded: { day: number };

  // World & zone
  zoneChanged: { zoneId: string; zoneName: string };
  interiorChanged: { interiorId: string | null; isSafeHouse: boolean; isSewer: boolean };
  manholeUsed: { manholeId: string; x: number; z: number; enteringSewer: boolean };

  // Perception & audio
  noiseEmitted: NoiseEvent;
  sfxTrigger: { id: string; x?: number; y?: number; z?: number; volume?: number };
  subtitle: { text: string; duration?: number; speaker?: string };
  toast: { text: string; kind?: 'info' | 'warn' | 'danger' | 'success' };

  // Player & items
  playerDamaged: { amount: number; source: string };
  playerDied: { reason: string };
  playerFainted: { hoursLost: number };
  vitalsChanged: { health: number; sanity: number; hunger: number; stamina: number };
  inventoryChanged: Record<string, never>;
  wardChanged: { interiorId: string; integrity: number };
  siegeStarted: { interiorId: string; entityType: string };
  siegeBreached: { interiorId: string };

  // Camera
  cameraToggled: { equipped: boolean };
  cameraAimChanged: { aiming: boolean; nightVision: boolean; focalMm: number };
  cameraFlashFired: { x: number; y: number; z: number; dirX: number; dirY: number; dirZ: number; nightVision: boolean };
  photoCaptured: PhotoCapturedEvent;

  // Law & creatures
  alertChanged: { value: number; tier: number };
  strikeChanged: { strikes: number };
  playerArrested: { strikes: number; confiscatedCount: number };
  policeEngagedCreature: { x: number; z: number; creatureType: string };
  pandarProximity: { distance: number; x: number; z: number };

  // Dossier & endings
  clueCollected: { clueId: string; totalCollected: number };
  escapeTriggered: { route: 'dn3' | 'outfall' };
  gameEnded: {
    outcome: 'death' | 'arrest' | 'ruptura_police' | 'ruptura_entity' | 'ending_truth' | 'ending_blind';
    rank?: 'S' | 'A' | 'B';
  };

  // Settings & UI
  settingsChanged: Record<string, never>;
  uiStateChanged: { state: UIState };
}

export type UIState =
  | 'loading'
  | 'main_menu'
  | 'playing'
  | 'paused'
  | 'ro_alert'
  | 'day_card'
  | 'photo_review'
  | 'gallery'
  | 'settings'
  | 'phone'
  | 'inventory'
  | 'rest_modal'
  | 'board'
  | 'cinematic'
  | 'end_screen';

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<unknown>>>();

  public on<K extends keyof GameEventMap>(event: K, fn: Listener<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<unknown>);
    return () => this.off(event, fn);
  }

  public off<K extends keyof GameEventMap>(event: K, fn: Listener<GameEventMap[K]>): void {
    this.listeners.get(event)?.delete(fn as Listener<unknown>);
  }

  public emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      (fn as Listener<GameEventMap[K]>)(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}
