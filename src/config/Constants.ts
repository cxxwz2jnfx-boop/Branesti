/**
 * Canonical Rules Sheet - Single source of truth for all tunable constants.
 * 1 unit = 1 meter; +X east, -Z north, +Y up.
 */
export const CONSTANTS = {
  WORLD: {
    HALF_EXTENT: 460,
    CORE_HALF_EXTENT: 360,
    MAP_SCALE: 0.44, // Compact nocturnal horror district (fast 60 FPS, zero wasted emptiness)
    CHUNK_SIZE: 128,
    WATER_LEVEL: -1.6,
    DEEP_WATER_BLOCK_Y: -2.1,
    LAKE_BED_Y: -3.8,
    SEWER_Y: -300,
    INTERIOR_Y: -1000,
    DEFAULT_SEED: 20260711,
  },

  TIME: {
    DEFAULT_DAY_LENGTH_MIN: 24, // 24 real minutes per 24 in-game hours (1 real min = 1 in-game hour)
    DAY_LENGTH_OPTIONS: [12, 18, 24, 36, 48] as const,
    START_DAY: 1,
    START_HOUR: 21.0, // Starts approaching Totality in quarantined Branesti
    PHASE_DAWN_START: 4.0, // 04:00-08:00 Zori Rosii
    MORNING_SURVIVED_HOUR: 6.0, // 06:00 nightsSurvived++ & autosave
    PHASE_DAY_START: 8.0, // 08:00-16:00 Penumbra
    PHASE_DUSK_START: 16.0, // 16:00-22:00 Intunecare
    PHASE_NIGHT_START: 22.0, // 22:00-04:00 Totalitate
    CURFEW_START: 22.0,
    CURFEW_END: 6.0,
    SIREN_HOUR: 17.75, // 17:45 evening warning siren
    LAMPS_ON_HOUR: 18.5,
    BELLS_HOUR: 3.0,
    MORNING_SHIFT_HOUR: 6.5, // 06:30 Schimbul de Dimineata
    MAX_DT: 1 / 20,
    MAX_CORDON_LEVEL: 6,
    ESCALATION_INTERVAL_DAYS: 7,
  },

  PLAYER: {
    WALK_SPEED: 3.4,
    SPRINT_SPEED: 6.1,
    CROUCH_SPEED: 1.8,
    JUMP_IMPULSE: 4.8,
    GRAVITY: -15.0,
    STAMINA_DRAIN_PER_SEC: 18.0,
    STAMINA_REGEN_PER_SEC: 14.0,
    STAMINA_REGEN_DELAY: 1.2,
    EYE_HEIGHT_STAND: 1.65,
    EYE_HEIGHT_CROUCH: 1.05,
    CAPSULE_RADIUS: 0.35,
    CAPSULE_HEIGHT_STAND: 1.7,
    CAPSULE_HEIGHT_CROUCH: 1.1,
    STEP_HEIGHT: 0.35,
    SPRINT_FOV_BONUS: 4.0,
    INTERACT_DISTANCE: 2.6,
    NOISE_CROUCH: 2.5,
    NOISE_WALK: 8.0,
    NOISE_SPRINT: 22.0,
    NOISE_LANDING: 12.0,
    NOISE_DOOR_OPEN: 9.0,
    NOISE_DOOR_SLAM: 18.0,
    NOISE_CROWBAR: 24.0,
    NOISE_MANHOLE: 15.0,
    RAIN_NOISE_MULT: 0.7,
  },

  FLASHLIGHT: {
    DISTANCE: 38,
    ANGLE_RAD: (36 * Math.PI) / 180,
    PENUMBRA: 0.45,
    DRAIN_PER_SEC: 1 / 6, // 1.0% per 6 s (~10 real min)
    LOW_BATTERY_THRESHOLD: 15,
    DETECTION_RANGE_BONUS: 18,
  },

  VEHICLE: {
    PLATE: 'IF 07 BRN',
    START_FUEL: 45,
    FUEL_DRAIN_PER_METER: 1 / 120,
    MAX_SPEED: 22.0, // ~79 km/h on DN3
    MAX_REVERSE_SPEED: 7.5,
    ACCEL: 12.5,
    BRAKE_DECEL: 20.0,
    DRAG: 2.2,
    STEER_RATE: 2.25,
    NOISE_ENGINE: 38,
    NOISE_HORN: 75,
  },

  CAMERA_DSLR: {
    EQUIP_LERP_TIME: 0.28,
    MIN_MM: 24,
    MAX_MM: 120,
    MIN_ZOOM: 1.0,
    MAX_ZOOM: 4.5,
    IR_DRAIN_PER_SEC: 1 / 4.5, // 1% per 4.5 s
    FLASH_DURATION_SEC: 0.12,
    FLASH_COOLDOWN_SEC: 8.0,
    FLASH_STUN_RANGE: 22.0,
    FLASH_STUN_PANDAR_SEC: 3.5,
    FLASH_STUN_SMILER_SEC: 1.5,
  },

  VITALS: {
    MAX: 100,
    HUNGER_DRAIN_PER_GAME_HOUR: 1.4,
    HUNGER_SPRINT_EXTRA_PER_GAME_HOUR: 0.5,
    STARVATION_HEALTH_DRAIN_PER_SEC: 0.1, // 1 per 10 s
    SANITY_DARK_OUTDOOR_DRAIN_PER_SEC: 0.8,
    SANITY_CREATURE_DRAIN_PER_SEC: 2.5,
    SANITY_CREATURE_RANGE: 15.0,
    SANITY_HORROR_EVENT_DROP: 12.0,
    SANITY_LIT_WARDED_RECOVER_PER_SEC: 1.2,
    SANITY_HALLUCINATION_THRESHOLD: 30,
    FAINT_TIME_SKIP_HOURS: 2.0,
    FAINT_HEALTH_PENALTY: 15,
    REST_HUNGER_COST: 8,
    REST_HEALTH_GAIN: 25,
    REST_SANITY_GAIN: 20,
  },

  WARDS: {
    NIGHTLY_DECAY: 12,
    CL5_DECAY_MULT: 1.25,
    SAFE_REST_MIN_INTEGRITY: 80,
    SAFE_REST_CLEAR_RADIUS: 25,
    HOLD_APPLY_SEC: 2.0,
  },

  ALERT: {
    MAX: 100,
    TIER_SUSPECT: 15,
    TIER_WANTED: 40,
    TIER_MASCATI: 65,
    TIER_RAID: 85,
    CURFEW_SPOTTED_ADD: 25,
    CHECKPOINT_BREACH_ADD: 40,
    PRYING_SEEN_ADD: 30,
    DECAY_DELAY_SEC: 25,
    DECAY_PER_SEC: 1.5,
    MAX_STRIKES: 3,
    STRIKE_DECAY_DAYS: 5,
  },

  PERCEPTION: {
    VISION_DAY: 28,
    VISION_DARK: 14,
    VISION_FLASHLIGHT_BONUS: 18,
    VISION_FOG_CAP: 60,
    SPAWN_MIN_DIST: 45,
  },

  PANDAR: {
    HEIGHT: 2.45,
    BLACKOUT_RADIUS: 45,
    CAMP_MANHOLE_SEC: 90,
    WALK_SPEED: 3.1,
    STALK_SPEED: 4.9,
  },

  AUDIO: {
    INDOOR_LOWPASS_HZ: 850,
    OUTDOOR_LOWPASS_HZ: 18000,
  },
} as const;

export type WeatherState =
  | 'senin'
  | 'innorat'
  | 'ceata'
  | 'ploaie'
  | 'furtuna'
  | 'ceata_rosie';

export type DayPhase = 'ZI' | 'AMURG' | 'NOAPTE' | 'ZORI';

export type GameModeId = 'infinite' | 'explore';
export type DifficultyId = 'story' | 'normal' | 'nightmare';
export type LensProfileId = 'standard' | 'dslr35' | 'bodycam' | 'vhs';
export type QualityPresetId = 'low' | 'medium' | 'high' | 'ultra' | 'custom';

export function computeCordonLevel(day: number): number {
  const safeDay = Math.max(1, Math.floor(day));
  return Math.min(CONSTANTS.TIME.MAX_CORDON_LEVEL, 1 + Math.floor((safeDay - 1) / 7));
}

export function isCordonEscalationDay(day: number): boolean {
  const safeDay = Math.floor(day);
  return safeDay > 1 && (safeDay - 1) % CONSTANTS.TIME.ESCALATION_INTERVAL_DAYS === 0;
}

export function computeDread(cordonLevel: number, nightsSurvived: number): number {
  const raw = 0.1 + 0.14 * (cordonLevel - 1) + 0.005 * nightsSurvived;
  return Math.max(0, Math.min(1, raw));
}
