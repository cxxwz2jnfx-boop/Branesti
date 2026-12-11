import type { DifficultyId, GameModeId } from './Constants';

export interface GameRulesConfig {
  mode: GameModeId;
  difficulty: DifficultyId;
  infiniteDays: boolean;
  lethalRupturaAtDay8: boolean;
  creaturesEnabled: boolean;
  policeEnabled: boolean;
  unlimitedBatteries: boolean;
  showAllLandmarksOnMap: boolean;
  carStartsStalled: boolean;
  allowTimeControlAnywhere: boolean;
  pauseInQuickMenusDefault: boolean;
  spawnCountScale: number;
  perceptionRangeScale: number;
  vitalsDrainScale: number;
  alertGainScale: number;
  wardDecayScale: number;
}

export function createGameRules(
  mode: GameModeId = 'infinite',
  difficulty: DifficultyId = 'normal',
  exploreOverrides?: { creaturesEnabled?: boolean; policeEnabled?: boolean }
): GameRulesConfig {
  const diffMultipliers: Record<
    DifficultyId,
    {
      spawn: number;
      perception: number;
      vitals: number;
      alert: number;
      ward: number;
      pauseQuick: boolean;
    }
  > = {
    story: {
      spawn: 0.65,
      perception: 0.78,
      vitals: 0.6,
      alert: 0.7,
      ward: 0.65,
      pauseQuick: true,
    },
    normal: {
      spawn: 1.0,
      perception: 1.0,
      vitals: 1.0,
      alert: 1.0,
      ward: 1.0,
      pauseQuick: false,
    },
    nightmare: {
      spawn: 1.35,
      perception: 1.25,
      vitals: 1.35,
      alert: 1.3,
      ward: 1.35,
      pauseQuick: false,
    },
  };

  const d = diffMultipliers[difficulty];

  if (mode === 'campaign') {
    return {
      mode,
      difficulty,
      infiniteDays: false,
      lethalRupturaAtDay8: true,
      creaturesEnabled: true,
      policeEnabled: true,
      unlimitedBatteries: false,
      showAllLandmarksOnMap: false,
      carStartsStalled: true,
      allowTimeControlAnywhere: false,
      pauseInQuickMenusDefault: d.pauseQuick,
      spawnCountScale: d.spawn,
      perceptionRangeScale: d.perception,
      vitalsDrainScale: d.vitals,
      alertGainScale: d.alert,
      wardDecayScale: d.ward,
    };
  }

  if (mode === 'explore') {
    return {
      mode,
      difficulty,
      infiniteDays: true,
      lethalRupturaAtDay8: false,
      creaturesEnabled: exploreOverrides?.creaturesEnabled ?? false,
      policeEnabled: exploreOverrides?.policeEnabled ?? false,
      unlimitedBatteries: true,
      showAllLandmarksOnMap: true,
      carStartsStalled: false,
      allowTimeControlAnywhere: true,
      pauseInQuickMenusDefault: true,
      spawnCountScale: d.spawn,
      perceptionRangeScale: d.perception,
      vitalsDrainScale: 0,
      alertGainScale: d.alert,
      wardDecayScale: 0,
    };
  }

  // Default: Survival - endless days
  return {
    mode: 'infinite',
    difficulty,
    infiniteDays: true,
    lethalRupturaAtDay8: false,
    creaturesEnabled: true,
    policeEnabled: true,
    unlimitedBatteries: false,
    showAllLandmarksOnMap: false,
    carStartsStalled: false,
    allowTimeControlAnywhere: false,
    pauseInQuickMenusDefault: d.pauseQuick,
    spawnCountScale: d.spawn,
    perceptionRangeScale: d.perception,
    vitalsDrainScale: d.vitals,
    alertGainScale: d.alert,
    wardDecayScale: d.ward,
  };
}
